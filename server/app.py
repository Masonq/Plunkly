"""Last Bastion leaderboard API. Players are identified by Telegram WebApp initData (HMAC-checked with BOT_TOKEN)."""
import hashlib, hmac, json, os, sqlite3, time
from urllib.parse import parse_qsl
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

BOT_TOKEN = os.environ.get('BOT_TOKEN', '')
DB = os.environ.get('LB_DB', os.path.join(os.path.dirname(__file__), 'lb.db'))
app = FastAPI()

def db():
    c = sqlite3.connect(DB); c.row_factory = sqlite3.Row
    c.executescript('''
      create table if not exists users(id integer primary key, name text, username text, photo text, seen integer);
      create table if not exists scores(uid integer, kind text, period text, value integer, extra text, ts integer, primary key(uid, kind, period));
      create table if not exists friends(a integer, b integer, primary key(a, b));
    ''')
    return c

def verify(init_data: str):
    if not BOT_TOKEN: raise HTTPException(503, 'no token')
    data = dict(parse_qsl(init_data, keep_blank_values=True)); h = data.pop('hash', '')
    check = '\n'.join(f'{k}={v}' for k, v in sorted(data.items()))
    secret = hmac.new(b'WebAppData', BOT_TOKEN.encode(), hashlib.sha256).digest()
    if not hmac.compare_digest(hmac.new(secret, check.encode(), hashlib.sha256).hexdigest(), h): raise HTTPException(401, 'bad initData')
    if time.time() - int(data.get('auth_date', 0)) > 7 * 86400: raise HTTPException(401, 'expired')
    u = json.loads(data.get('user', '{}'))
    if not u.get('id'): raise HTTPException(401, 'no user')
    return u, data.get('start_param', '')

def touch(c, u):
    name = ' '.join(x for x in [u.get('first_name'), u.get('last_name')] if x) or u.get('username') or 'Игрок'
    c.execute('insert into users(id,name,username,photo,seen) values(?,?,?,?,?) on conflict(id) do update set name=excluded.name, username=excluded.username, photo=excluded.photo, seen=excluded.seen',
              (u['id'], name[:40], u.get('username'), u.get('photo_url'), int(time.time())))

LIMITS = {'campaign': 300 * 1000 + 100, 'endless': 100000, 'daily': 10 ** 7, 'bossrush': 10 ** 7}

class Score(BaseModel):
    init: str
    kind: str
    period: str = 'all'
    value: int
    extra: str = ''

@app.post('/api/score')
def score(s: Score):
    u, _ = verify(s.init)
    if s.kind not in LIMITS or not (0 <= s.value <= LIMITS[s.kind]): raise HTTPException(400, 'bad score')
    c = db(); touch(c, u)
    c.execute('insert into scores values(?,?,?,?,?,?) on conflict(uid,kind,period) do update set value=max(value, excluded.value), extra=case when excluded.value>value then excluded.extra else extra end, ts=case when excluded.value>value then excluded.ts else ts end',
              (u['id'], s.kind, s.period[:16], s.value, s.extra[:200], int(time.time())))
    c.commit(); return {'ok': True}

class Hello(BaseModel):
    init: str

@app.post('/api/hello')
def hello(h: Hello):
    u, sp = verify(h.init); c = db(); touch(c, u)
    if sp.startswith('ref_'):
        try:
            other = int(sp[4:])
            if other != u['id']: c.execute('insert or ignore into friends values(?,?)', (u['id'], other)); c.execute('insert or ignore into friends values(?,?)', (other, u['id']))
        except ValueError: pass
    c.commit(); return {'ok': True, 'id': u['id']}

class Top(BaseModel):
    init: str = ''
    kind: str
    period: str = 'all'
    friends: bool = False

@app.post('/api/top')
def top(t: Top):
    me = None
    if t.init:
        try: me = verify(t.init)[0]['id']
        except HTTPException: me = None
    c = db(); args = [t.kind, t.period]; q = 'select s.uid, s.value, s.extra, u.name, u.username, u.photo from scores s join users u on u.id=s.uid where s.kind=? and s.period=?'
    if t.friends and me: q += ' and (s.uid=? or s.uid in (select b from friends where a=?))'; args += [me, me]
    rows = [dict(r) for r in c.execute(q + ' order by s.value desc, s.ts asc limit 100', args)]
    mine = None
    if me:
        r = c.execute('select value from scores where uid=? and kind=? and period=?', (me, t.kind, t.period)).fetchone()
        if r:
            rank = c.execute('select count(*)+1 from scores where kind=? and period=? and value>?', (t.kind, t.period, r['value'])).fetchone()[0]
            mine = {'value': r['value'], 'rank': rank}
    return {'rows': rows, 'me': me, 'mine': mine}

@app.get('/api/ping')
def ping(): return {'ok': True, 'token': bool(BOT_TOKEN)}

# ---------- Telegram bot: /start reply with a Play button + menu button (long polling, no extra deps) ----------
import threading, urllib.request
GAME_URL = os.environ.get('GAME_URL', 'https://rubezh.89-208-113-147.sslip.io/')

def tg(method, **params):
    req = urllib.request.Request(f'https://api.telegram.org/bot{BOT_TOKEN}/{method}', data=json.dumps(params).encode(), headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=40) as r: return json.loads(r.read())

def start_text(name):
    return (f'⚔️ <b>{name}, нежить идёт на замок!</b>\n\n'
            'Last Bastion — tower defense со слиянием героев:\n'
            '• нанимай героев и сливай одинаковых — они становятся сильнее\n'
            '• 100 уровней, боссы, бесконечный режим и испытание дня\n'
            '• сундуки с героями четырёх редкостей\n'
            '• рейтинг среди всех игроков и друзей\n\n'
            'Жми «Играть» 👇')

def bot_loop():
    if not BOT_TOKEN: return
    try:
        tg('deleteWebhook')
        tg('setChatMenuButton', menu_button={'type': 'web_app', 'text': 'Играть', 'web_app': {'url': GAME_URL}})
        tg('setMyCommands', commands=[{'command': 'start', 'description': 'Играть в Last Bastion'}])
        tg('setMyDescription', description='Tower defense со слиянием героев: 100 уровней, боссы, сундуки с героями и рейтинг друзей. Жми «Старт»!')
        tg('setMyShortDescription', short_description='Tower defense со слиянием героев прямо в Telegram')
    except Exception as e: print('bot setup', e, flush=True)
    off = 0
    while True:
        try:
            res = tg('getUpdates', offset=off, timeout=30, allowed_updates=['message'])
            for up in res.get('result', []):
                off = up['update_id'] + 1
                m = up.get('message') or {}
                if not m.get('text', '').startswith('/start'): continue
                arg = m['text'].split(maxsplit=1)[1] if ' ' in m['text'] else ''
                url = GAME_URL + (f'?ref={arg[4:]}' if arg.startswith('ref_') else '')
                name = (m.get('from') or {}).get('first_name') or 'Капитан'
                tg('sendMessage', chat_id=m['chat']['id'], text=start_text(name), parse_mode='HTML',
                   reply_markup={'inline_keyboard': [[{'text': '▶️ Играть', 'web_app': {'url': url}}]]})
        except Exception as e:
            print('bot', e, flush=True); time.sleep(5)

@app.on_event('startup')
def _start_bot():
    threading.Thread(target=bot_loop, daemon=True).start()
