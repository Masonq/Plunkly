# Animate a hero with Kie.ai (Kling 2.6 image-to-video). Runs on the server, where the Kie key lives.
# Results go to /opt/rubezh/dist/kie/ (served by nginx, not tracked in git). The key is never printed.
import glob, json, os, re, sqlite3, sys, time, urllib.request

OUT = '/opt/rubezh/dist/kie'
os.makedirs(OUT, exist_ok=True)
HERO = sys.argv[1] if len(sys.argv) > 1 else 'knight'
IMG = f'https://raw.githubusercontent.com/Masonq/Plunkly/rubezh/public/art/kie_src/{HERO}.png'
LOCK = ' The camera is completely static and locked off: no zoom, no pan, no camera movement. The character stays in the same spot in the center of the frame. The flat solid green background stays perfectly flat and unchanged. Clash of Clans style 3D cartoon character animation, smooth and fluid motion.'
CLIPS = {
    'knight': {
        'attack': 'The cartoon knight raises his sword high and swings a powerful diagonal slash forward to the right, the shield stays up, then he returns to exactly his starting ready stance.' + LOCK,
        'idle': 'The cartoon knight stands in his ready combat stance, breathing calmly, a gentle idle sway, the blue plume bobs slightly, he does not walk or turn.' + LOCK,
    },
}
state = {'hero': HERO, 'clips': {}, 'started': time.strftime('%H:%M:%S')}


def save():
    json.dump(state, open(OUT + '/status.json', 'w'), ensure_ascii=False, indent=1)


def find_key():
    for p in ['/opt/nova/.env', '/opt/kadro/.env', *glob.glob('/opt/*/.env')]:
        try:
            for line in open(p):
                m = re.match(r'\s*KIE_KEY\s*=\s*(\S+)', line)
                if m and len(m.group(1)) > 10: return m.group(1).strip('"\'')
        except Exception: pass
    dbs = glob.glob('/opt/**/*.db', recursive=True) + glob.glob('/opt/**/*.sqlite*', recursive=True) + glob.glob('/var/lib/**/kadro*/**/*.db', recursive=True)
    for db in dbs:
        try:
            c = sqlite3.connect(db)
            for (t,) in c.execute("select name from sqlite_master where type='table'"):
                cols = [r[1] for r in c.execute(f'pragma table_info("{t}")')]
                if 'key' in cols and 'value' in cols:
                    r = c.execute(f'select value from "{t}" where key in ("kie_key","KIE_KEY")').fetchone()
                    if r and r[0] and len(str(r[0])) > 10: return str(r[0]).strip('"')
        except Exception: pass
    return None


KEY = find_key()


def api(path, data=None):
    r = urllib.request.Request('https://api.kie.ai/api/v1/jobs/' + path, data=json.dumps(data).encode() if data is not None else None,
                               headers={'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(r, timeout=90))


def main():
    if not KEY:
        state['error'] = 'Ключ Kie не найден на сервере'; save(); return
    tasks = {}
    for name, prompt in CLIPS[HERO].items():
        try:
            j = api('createTask', {'model': 'kling-2.6/image-to-video', 'input': {'prompt': prompt, 'image_urls': [IMG], 'duration': '5', 'sound': False}})
            tid = (j.get('data') or {}).get('taskId')
            state['clips'][name] = {'state': 'queued' if tid else 'error', 'msg': '' if tid else str(j.get('msg'))[:300]}
            if tid: tasks[name] = tid
        except Exception as e:
            state['clips'][name] = {'state': 'error', 'msg': str(e)[:300]}
        save()
    t0 = time.time()
    while tasks and time.time() - t0 < 1500:
        time.sleep(10)
        for name, tid in list(tasks.items()):
            try:
                d = api('recordInfo?taskId=' + tid).get('data') or {}
            except Exception as e:
                state['clips'][name]['msg'] = str(e)[:200]; continue
            st = d.get('state'); state['clips'][name]['state'] = st
            if st == 'success':
                url = json.loads(d.get('resultJson') or '{}').get('resultUrls', [None])[0]
                dst = f'{OUT}/{HERO}_{name}.mp4'
                urllib.request.urlretrieve(url, dst)
                state['clips'][name].update(file=os.path.basename(dst), cost=d.get('costTime'))
                del tasks[name]
            elif st == 'fail':
                state['clips'][name]['msg'] = str(d.get('failMsg'))[:300]; del tasks[name]
        save()
    state['done'] = time.strftime('%H:%M:%S'); save()


main()
