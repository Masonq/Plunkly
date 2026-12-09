# Batch art generation with Kie.ai. Runs on the server, where the Kie key lives (the key is never printed).
#   python3 kie_anim.py all            -> every job in JOBS below that is not done yet
#   python3 kie_anim.py knight archer  -> only those names
# Videos: Kling 2.6 image-to-video (5 s, no sound). Maps: nano-banana-pro restyle that keeps the layout.
# Results land in /opt/rubezh/dist/kie/ (served by nginx, untracked by git) with status.json.
import glob, json, os, re, sqlite3, sys, time, urllib.request

OUT = '/opt/rubezh/dist/kie'
os.makedirs(OUT, exist_ok=True)
SRC = 'https://raw.githubusercontent.com/Masonq/Plunkly/rubezh/public/art/kie_src/'
LOCK = (' The camera is completely static and locked off: no zoom, no pan, no camera movement. The character stays in the same spot in the'
        ' center of the frame and does not leave it. The flat solid green background stays perfectly flat and unchanged.'
        ' Clash of Clans style 3D cartoon character animation, smooth and fluid motion.')
IDLE = ' stands in a ready stance, breathing calmly with a gentle idle sway; it does not walk, turn or attack.'
WALK = ' walks forward in place as if on a treadmill, a smooth loopable walk cycle; the body does not travel across the frame.'
MAPSTYLE = ('Redraw this exact image as a bright polished mobile game map in the style of Clash of Clans by Supercell. Keep EXACTLY the same composition:'
            ' the same serpentine road with the same bends at the same positions and the same width, the same round stone tower platforms, bridges,'
            ' waterfalls, the gate at the top and the castle gate at the bottom, all at the same places. Soft 3D cartoon render, glossy, soft lighting, clean shapes, no characters, no text.')
V, I = 'video', 'image'
JOBS = {
    'knight': {'idle': (V, 'The cartoon knight' + IDLE), 'attack': (V, 'The cartoon knight raises his sword high and swings a powerful slash forward to the right, then returns to exactly his starting stance.')},
    'archer': {'idle': (V, 'The cartoon elf archer girl' + IDLE), 'attack': (V, 'The cartoon elf archer girl draws the bowstring back to her cheek and shoots an arrow to the right, the bow snaps, then she quickly returns to exactly her starting stance.')},
    'pyro': {'idle': (V, 'The cartoon fire wizard' + IDLE + ' The little flame above his palm flickers.'), 'attack': (V, 'The cartoon fire wizard conjures a big fireball between his hands and hurls it forward to the right, then returns to exactly his starting stance.')},
    'storm': {'idle': (V, 'The cartoon storm wizard' + IDLE + ' Small sparks crackle on the crystal.'), 'attack': (V, 'The cartoon storm wizard raises his staff, lightning crackles around the crystal, then he points the staff forward to the right shooting a bolt of blue lightning, then returns to exactly his starting stance.')},
    'necro': {'idle': (V, 'The cartoon necromancer' + IDLE + ' The green flame on the skull staff flickers.'), 'attack': (V, 'The cartoon necromancer raises the skull staff, green magic swirls, then he thrusts his hand forward to the right releasing a glowing green ghost skull, then returns to exactly his starting stance.')},
    'dragon': {'idle': (V, 'The cute cartoon baby dragon hovers in place flapping its wings in a smooth loop; it does not fly away or turn.'), 'attack': (V, 'The cute cartoon baby dragon, hovering in place, takes a breath and breathes a stream of fire forward to the right, then closes its mouth and keeps hovering in its starting pose.')},
    'ghoul': {'walk': (V, 'The cartoon ghoul zombie' + WALK + ' Arms swing loosely.')},
    'skeleton': {'walk': (V, 'The cartoon skeleton warrior' + WALK)},
    'shieldskel': {'walk': (V, 'The cartoon armored skeleton guard' + WALK + ' The shield stays in front.')},
    'bat': {'walk': (V, 'The cartoon bat flaps its wings and hovers in place, a smooth loopable flying cycle; it does not travel across the frame.')},
    'ogre': {'walk': (V, 'The huge cartoon ogre' + WALK + ' Heavy stomping steps, the club rests on the shoulder.')},
    'wraith': {'walk': (V, 'The cartoon wraith floats in place, gently bobbing, its cloak tail and sleeves ripple in a smooth loop; it does not travel across the frame.')},
    'colossus': {'walk': (V, 'The giant cartoon bone colossus' + WALK + ' Heavy slow stomping steps.')},
    'ashqueen': {'walk': (V, 'The cartoon fire queen hovers in place, her wings of fire flap slowly and her dress of flames flows, a smooth loop; she does not travel across the frame.')},
    'map': {'green': (I, MAPSTYLE + ' Season: sunny summer, lush green grass, blue water, warm torches.'),
            'snow': (I, MAPSTYLE + ' Season: deep winter, everything covered in fresh snow, frozen blue waterfalls, icy rocks, snowy pine trees.'),
            'lava': (I, MAPSTYLE + ' Season: volcanic, dark basalt rocks and ash, the waterfalls are glowing lava falls, rivers of lava, burnt trees, ember glow.')},
}
names = sys.argv[1:] or ['all']
if 'all' in names: names = list(JOBS)
STATUS = OUT + '/status.json'
try: state = json.load(open(STATUS))
except Exception: state = {}
state.setdefault('jobs', {}); state['started'] = time.strftime('%H:%M:%S'); state.pop('done', None); state.pop('error', None)


def save(): json.dump(state, open(STATUS, 'w'), ensure_ascii=False, indent=1)


def find_key():
    for p in ['/opt/nova/.env', '/opt/kadro/.env', *glob.glob('/opt/*/.env')]:
        try:
            for line in open(p):
                m = re.match(r'\s*KIE_KEY\s*=\s*(\S+)', line)
                if m and len(m.group(1)) > 10: return m.group(1).strip('"\'')
        except Exception: pass
    for db in glob.glob('/opt/**/*.db', recursive=True) + glob.glob('/opt/**/*.sqlite*', recursive=True):
        try:
            c = sqlite3.connect(db)
            for (t,) in c.execute("select name from sqlite_master where type='table'"):
                cols = [r[1] for r in c.execute(f'pragma table_info("{t}")')]
                if 'key' in cols and 'value' in cols:
                    r = c.execute(f'select value from "{t}" where key in ("kie_key","KIE_KEY")').fetchone()
                    if r and r[0] and len(str(r[0])) > 10: return str(r[0]).strip('"')
        except Exception: pass


KEY = find_key()


def api(path, data=None):
    r = urllib.request.Request('https://api.kie.ai/api/v1/jobs/' + path, data=json.dumps(data).encode() if data is not None else None,
                               headers={'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(r, timeout=90))


def main():
    if not KEY: state['error'] = 'Ключ Kie не найден на сервере'; save(); return
    tasks = {}
    for n in names:
        for clip, (kind, prompt) in JOBS[n].items():
            jid = f'{n}_{clip}'; ext = 'mp4' if kind == V else 'png'
            if os.path.exists(f'{OUT}/{jid}.{ext}'): state['jobs'][jid] = {'state': 'success', 'file': f'{jid}.{ext}'}; continue
            if kind == V:
                body = {'model': 'kling-2.6/image-to-video', 'input': {'prompt': prompt + LOCK, 'image_urls': [SRC + n + '.png'], 'duration': '5', 'sound': False}}
            else:
                body = {'model': 'nano-banana-pro', 'input': {'prompt': prompt, 'image_input': [SRC + 'map.png'], 'aspect_ratio': '2:3', 'resolution': '2K', 'output_format': 'png'}}
            for attempt in range(3):
                try:
                    j = api('createTask', body); tid = (j.get('data') or {}).get('taskId')
                    if tid: tasks[jid] = (tid, ext); state['jobs'][jid] = {'state': 'queued'}; break
                    state['jobs'][jid] = {'state': 'error', 'msg': str(j.get('msg'))[:300]}
                except Exception as e:
                    state['jobs'][jid] = {'state': 'error', 'msg': str(e)[:300]}
                time.sleep(3)
            save()
    t0 = time.time()
    while tasks and time.time() - t0 < 2400:
        time.sleep(12)
        for jid, (tid, ext) in list(tasks.items()):
            try: d = api('recordInfo?taskId=' + tid).get('data') or {}
            except Exception as e: state['jobs'][jid]['msg'] = str(e)[:200]; continue
            st = d.get('state'); state['jobs'][jid]['state'] = st
            if st == 'success':
                url = (json.loads(d.get('resultJson') or '{}').get('resultUrls') or [None])[0]
                try: urllib.request.urlretrieve(url, f'{OUT}/{jid}.{ext}'); state['jobs'][jid]['file'] = f'{jid}.{ext}'
                except Exception as e: state['jobs'][jid] = {'state': 'error', 'msg': 'download: ' + str(e)[:200]}
                del tasks[jid]
            elif st == 'fail':
                state['jobs'][jid]['msg'] = str(d.get('failMsg'))[:300]; del tasks[jid]
        save()
    state['done'] = time.strftime('%H:%M:%S'); save()


main()
