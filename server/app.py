"""Last Bastion leaderboard API. Players are identified by Telegram WebApp initData (HMAC-checked with BOT_TOKEN)."""
import hashlib, hmac, json, os, sqlite3, time
from urllib.parse import parse_qsl
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

BOT_TOKEN = os.environ.get('BOT_TOKEN', '')
VERSION = '12-09.10'
DB = os.environ.get('LB_DB', os.path.join(os.path.dirname(__file__), 'lb.db'))
app = FastAPI()

def db():
    c = sqlite3.connect(DB, timeout=15, isolation_level=None, check_same_thread=False); c.row_factory = sqlite3.Row; c.execute('pragma journal_mode=wal')
    c.executescript('''
      create table if not exists users(id integer primary key, name text, username text, photo text, seen integer);
      create table if not exists scores(uid integer, kind text, period text, value integer, extra text, ts integer, primary key(uid, kind, period));
      create table if not exists friends(a integer, b integer, primary key(a, b));
      create table if not exists events(id integer primary key autoincrement, uid integer, ts integer, type text, data text);
      create index if not exists ev_uid on events(uid, ts);
      create index if not exists ev_ts on events(ts);
      create table if not exists grants(id integer primary key autoincrement, uid integer, payload text, note text, created integer, applied integer);
      create table if not exists promos(code text primary key, payload text, max_uses integer, used integer default 0, expires integer, created integer, note text);
      create table if not exists promo_uses(code text, uid integer, ts integer, primary key(code, uid));
      create table if not exists admins(uid integer primary key);
      create table if not exists sessions(token text primary key, uid integer, exp integer);
      create table if not exists broadcasts(id integer primary key autoincrement, text text, target text, created integer, total integer default 0, sent integer default 0, failed integer default 0, status text);
      create table if not exists daily(day text, uid integer, primary key(day, uid));
    ''')
    cols = {r[1] for r in c.execute('pragma table_info(users)')}
    for col, ty in [('created', 'integer'), ('snap', 'text'), ('coins', 'integer default 0'), ('gems', 'integer default 0'), ('keys', 'integer default 0'), ('level', 'integer default 0'),
                    ('stars', 'integer default 0'), ('heroes', 'integer default 0'), ('banned', 'integer default 0'), ('bot', 'integer default 0'), ('blocked', 'integer default 0'), ('lang', 'text'), ('reset', 'integer default 0')]:
        if col not in cols: c.execute(f'alter table users add column {col} {ty}')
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
    now = int(time.time())
    c.execute('insert into users(id,name,username,photo,seen,created,lang) values(?,?,?,?,?,?,?) on conflict(id) do update set name=excluded.name, username=excluded.username, photo=excluded.photo, seen=excluded.seen, lang=excluded.lang',
              (u['id'], name[:40], u.get('username'), u.get('photo_url'), now, now, u.get('language_code')))
    c.execute('insert or ignore into daily values(?,?)', (time.strftime('%Y-%m-%d', time.gmtime(now)), u['id']))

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
    if c.execute('select banned from users where id=?', (u['id'],)).fetchone()['banned']: return {'ok': True}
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
    gr = [{'id': r['id'], **json.loads(r['payload'])} for r in c.execute('select id, payload from grants where uid=? and applied is null', (u['id'],))]
    rs = c.execute('select reset from users where id=?', (u['id'],)).fetchone()['reset']
    c.commit(); return {'ok': True, 'id': u['id'], 'grants': gr, 'reset': bool(rs)}

class Sync(BaseModel):
    init: str
    snap: dict = {}
    events: list = []
    ack: list = []
    reset_done: bool = False

@app.post('/api/sync')
def sync(b: Sync):
    u, _ = verify(b.init); c = db(); touch(c, u); sn = b.snap or {}; now = int(time.time())
    if sn:
        n = lambda k: int(sn.get(k) or 0)
        c.execute('update users set snap=?, coins=?, gems=?, keys=?, level=?, stars=?, heroes=? where id=?',
                  (json.dumps(sn)[:6000], n('coins'), n('gems'), n('keys'), n('level'), n('stars'), n('heroes'), u['id']))
    for e in (b.events or [])[:40]:
        if isinstance(e, dict) and e.get('t'): c.execute('insert into events(uid,ts,type,data) values(?,?,?,?)', (u['id'], int(e.get('ts') or now), str(e['t'])[:24], json.dumps(e.get('d') or {})[:500]))
    for gid in (b.ack or [])[:50]: c.execute('update grants set applied=? where id=? and uid=?', (now, int(gid), u['id']))
    if b.reset_done: c.execute('update users set reset=0 where id=?', (u['id'],))
    c.commit(); return {'ok': True}

class Promo(BaseModel):
    init: str
    code: str

@app.post('/api/promo')
def promo(b: Promo):
    u, _ = verify(b.init); c = db(); touch(c, u); code = b.code.strip().upper()[:32]; now = int(time.time())
    p = c.execute('select * from promos where code=?', (code,)).fetchone()
    if not p: return {'ok': False, 'err': 'Такого кода нет'}
    if p['expires'] and p['expires'] < now: return {'ok': False, 'err': 'Срок кода истёк'}
    if p['max_uses'] and p['used'] >= p['max_uses']: return {'ok': False, 'err': 'Код уже использован максимальное число раз'}
    if c.execute('select 1 from promo_uses where code=? and uid=?', (code, u['id'])).fetchone(): return {'ok': False, 'err': 'Ты уже активировал этот код'}
    c.execute('insert into promo_uses values(?,?,?)', (code, u['id'], now)); c.execute('update promos set used=used+1 where code=?', (code,))
    c.execute('insert into events(uid,ts,type,data) values(?,?,?,?)', (u['id'], now, 'promo', json.dumps({'code': code})))
    c.commit(); return {'ok': True, 'reward': json.loads(p['payload'])}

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
    q += ' and s.uid not in (select id from users where banned=1)'
    rows = [dict(r) for r in c.execute(q + ' order by s.value desc, s.ts asc limit 100', args)]
    mine = None
    if me:
        r = c.execute('select value from scores where uid=? and kind=? and period=?', (me, t.kind, t.period)).fetchone()
        if r:
            rank = c.execute('select count(*)+1 from scores where kind=? and period=? and value>?', (t.kind, t.period, r['value'])).fetchone()[0]
            mine = {'value': r['value'], 'rank': rank}
    return {'rows': rows, 'me': me, 'mine': mine}

@app.get('/api/ping')
def ping(): return {'ok': True, 'token': bool(BOT_TOKEN), 'v': VERSION, 'admins': db().execute('select count(*) from admins').fetchone()[0]}

# ======================= ADMIN / CRM =======================
import secrets
from fastapi import Request, Response, Cookie
from fastapi.responses import RedirectResponse

def adm(c, tok):
    if not tok: raise HTTPException(401, 'login')
    r = c.execute('select uid from sessions where token=? and exp>?', (tok, int(time.time()))).fetchone()
    if not r or not c.execute('select 1 from admins where uid=?', (r['uid'],)).fetchone(): raise HTTPException(401, 'login')
    return r['uid']

@app.get('/api/admin/login')
def admin_login(t: str):
    c = db(); r = c.execute('select uid from sessions where token=? and exp>?', ('L' + t, int(time.time()))).fetchone()
    if not r: return Response('Ссылка устарела. Отправь боту /admin ещё раз.', media_type='text/plain; charset=utf-8', status_code=401)
    c.execute('delete from sessions where token=?', ('L' + t,)); tok = secrets.token_urlsafe(32)
    c.execute('insert into sessions values(?,?,?)', (tok, r['uid'], int(time.time()) + 30 * 86400)); c.commit()
    resp = RedirectResponse('/api/admin/ui', 302); resp.set_cookie('lb_adm', tok, max_age=30 * 86400, httponly=True, secure=True, samesite='none', path='/'); return resp

class TgIn(BaseModel):
    init: str

@app.post('/api/admin/tglogin')
def admin_tglogin(b: TgIn):
    u, _ = verify(b.init); c = db()
    if not c.execute('select 1 from admins where uid=?', (u['id'],)).fetchone(): raise HTTPException(403, 'not admin')
    tok = secrets.token_urlsafe(32); c.execute('insert into sessions values(?,?,?)', (tok, u['id'], int(time.time()) + 30 * 86400))
    resp = Response('{"ok":true}', media_type='application/json'); resp.set_cookie('lb_adm', tok, max_age=30 * 86400, httponly=True, secure=True, samesite='none', path='/'); return resp

from fastapi.responses import HTMLResponse
@app.get('/api/admin/ui')
def admin_ui():                       # served by the API itself, so the static-site fallback can never swap it for the game
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'admin', 'index.html')
    return HTMLResponse(open(f, encoding='utf-8').read(), headers={'Cache-Control': 'no-store, no-cache, must-revalidate', 'Pragma': 'no-cache'})

@app.get('/api/admin/me')
def admin_me(lb_adm: str = Cookie(None)):
    c = db(); uid = adm(c, lb_adm); u = c.execute('select name from users where id=?', (uid,)).fetchone(); return {'uid': uid, 'name': u['name'] if u else str(uid)}

def day(ts): return time.strftime('%Y-%m-%d', time.gmtime(ts))

@app.get('/api/admin/stats')
def admin_stats(lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm); now = int(time.time()); d0 = day(now)
    one = lambda q, *a: c.execute(q, a).fetchone()[0] or 0
    days = [day(now - i * 86400) for i in range(29, -1, -1)]
    reg = {r[0]: r[1] for r in c.execute("select strftime('%Y-%m-%d', created, 'unixepoch'), count(*) from users where created>? group by 1", (now - 31 * 86400,))}
    act = {r[0]: r[1] for r in c.execute('select day, count(*) from daily where day>=? group by day', (days[0],))}
    lv = [dict(r) for r in c.execute('select (level/10)*10 b, count(*) n from users group by b order by b')]
    ev = [dict(r) for r in c.execute('select type, count(*) n from events where ts>? group by type order by n desc', (now - 7 * 86400,))]
    # D1 retention over last 14 days
    ret = []
    for d in days[-15:-1]:
        coh = [r[0] for r in c.execute("select id from users where strftime('%Y-%m-%d', created, 'unixepoch')=?", (d,))]
        nd = day(time.mktime(time.strptime(d, '%Y-%m-%d')) + 86400 + 43200)
        back = one(f"select count(*) from daily where day=? and uid in ({','.join('?' * len(coh)) or 'null'})", nd, *coh) if coh else 0
        ret.append({'day': d, 'n': len(coh), 'd1': back})
    return {
        'total': one('select count(*) from users'), 'today_new': reg.get(d0, 0), 'dau': act.get(d0, 0),
        'wau': one('select count(distinct uid) from daily where day>=?', days[-7]), 'mau': one('select count(distinct uid) from daily where day>=?', days[0]),
        'bot': one('select count(*) from users where bot=1 and blocked=0'), 'banned': one('select count(*) from users where banned=1'),
        'avg_level': round(c.execute('select avg(level) from users where level>0').fetchone()[0] or 0, 1),
        'gems': one('select sum(gems) from users'), 'coins': one('select sum(coins) from users'),
        'wins7': one("select count(*) from events where type='win' and ts>?", now - 7 * 86400), 'chests7': one("select count(*) from events where type='chest' and ts>?", now - 7 * 86400),
        'buys7': one("select count(*) from events where type='buy' and ts>?", now - 7 * 86400),
        'series': [{'day': d, 'reg': reg.get(d, 0), 'act': act.get(d, 0)} for d in days], 'levels': lv, 'events': ev, 'ret': ret,
    }

@app.get('/api/admin/users')
def admin_users(q: str = '', sort: str = 'seen', page: int = 0, filt: str = '', lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm)
    order = {'seen': 'seen desc', 'created': 'created desc', 'level': 'level desc', 'stars': 'stars desc', 'gems': 'gems desc', 'coins': 'coins desc', 'name': 'name'}.get(sort, 'seen desc')
    w, a = [], []
    if q: w.append('(name like ? or username like ? or cast(id as text)=?)'); a += [f'%{q}%', f'%{q.lstrip("@")}%', q]
    if filt == 'banned': w.append('banned=1')
    if filt == 'bot': w.append('bot=1')
    if filt == 'today': w.append('seen>?'); a.append(int(time.time()) - 86400)
    wh = (' where ' + ' and '.join(w)) if w else ''
    n = c.execute('select count(*) from users' + wh, a).fetchone()[0]
    rows = [dict(r) for r in c.execute(f'select id,name,username,photo,seen,created,coins,gems,keys,level,stars,heroes,banned,bot,blocked,lang from users{wh} order by {order} limit 50 offset ?', a + [page * 50])]
    return {'n': n, 'rows': rows}

@app.get('/api/admin/user/{uid}')
def admin_user(uid: int, lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm); u = c.execute('select * from users where id=?', (uid,)).fetchone()
    if not u: raise HTTPException(404)
    u = dict(u); u['snap'] = json.loads(u['snap'] or '{}')
    return {'user': u, 'events': [dict(r) for r in c.execute('select ts,type,data from events where uid=? order by id desc limit 80', (uid,))],
            'grants': [dict(r) for r in c.execute('select * from grants where uid=? order by id desc limit 30', (uid,))],
            'scores': [dict(r) for r in c.execute('select kind,period,value,ts from scores where uid=? order by ts desc', (uid,))],
            'promos': [dict(r) for r in c.execute('select code,ts from promo_uses where uid=? order by ts desc', (uid,))],
            'friends': c.execute('select count(*) from friends where a=?', (uid,)).fetchone()[0]}

class GrantIn(BaseModel):
    uid: int = 0
    all: bool = False
    gems: int = 0
    coins: int = 0
    keys: int = 0
    chest: str = ''
    note: str = ''

@app.post('/api/admin/grant')
def admin_grant(g: GrantIn, lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm); pay = {k: v for k, v in {'gems': g.gems, 'coins': g.coins, 'keys': g.keys, 'chest': g.chest, 'note': g.note}.items() if v}
    if not any(k in pay for k in ('gems', 'coins', 'keys', 'chest')): raise HTTPException(400, 'пусто')
    ids = [r[0] for r in c.execute('select id from users')] if g.all else [g.uid]
    for i in ids: c.execute('insert into grants(uid,payload,note,created) values(?,?,?,?)', (i, json.dumps(pay), g.note, int(time.time())))
    c.commit(); return {'ok': True, 'n': len(ids)}

class Flag(BaseModel):
    on: bool = True

@app.post('/api/admin/user/{uid}/ban')
def admin_ban(uid: int, f: Flag, lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm); c.execute('update users set banned=? where id=?', (1 if f.on else 0, uid)); c.commit(); return {'ok': True}

@app.post('/api/admin/user/{uid}/reset')
def admin_reset(uid: int, lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm); c.execute('update users set reset=1 where id=?', (uid,)); c.execute('delete from scores where uid=?', (uid,)); c.commit(); return {'ok': True}

class Msg(BaseModel):
    uid: int = 0
    text: str
    target: str = 'all'

@app.post('/api/admin/message')
def admin_message(m: Msg, lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm)
    try: tg('sendMessage', chat_id=m.uid, text=m.text, parse_mode='HTML', reply_markup={'inline_keyboard': [[{'text': 'Играть', 'web_app': {'url': GAME_URL}}]]}); return {'ok': True}
    except Exception as e: return {'ok': False, 'err': str(e)[:200]}

@app.post('/api/admin/broadcast')
def admin_broadcast(m: Msg, lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm); now = int(time.time())
    q = 'select id from users where bot=1 and blocked=0' + (' and seen>?' if m.target.startswith('active') else '')
    ids = [r[0] for r in c.execute(q, ((now - int(m.target[6:] or 7) * 86400),) if m.target.startswith('active') else ())]
    cur = c.execute('insert into broadcasts(text,target,created,total,status) values(?,?,?,?,?)', (m.text, m.target, now, len(ids), 'идёт')); bid = cur.lastrowid; c.commit()
    def run():
        cc = db(); ok = bad = 0
        for i in ids:
            try: tg('sendMessage', chat_id=i, text=m.text, parse_mode='HTML', reply_markup={'inline_keyboard': [[{'text': 'Играть', 'web_app': {'url': GAME_URL}}]]}); ok += 1
            except Exception as e:
                bad += 1
                if '403' in str(e): cc.execute('update users set blocked=1 where id=?', (i,))
            if (ok + bad) % 20 == 0: cc.execute('update broadcasts set sent=?, failed=? where id=?', (ok, bad, bid)); cc.commit()
            time.sleep(.05)
        cc.execute("update broadcasts set sent=?, failed=?, status='готово' where id=?", (ok, bad, bid)); cc.commit()
    threading.Thread(target=run, daemon=True).start(); return {'ok': True, 'total': len(ids)}

@app.get('/api/admin/broadcasts')
def admin_broadcasts(lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm); return {'rows': [dict(r) for r in c.execute('select * from broadcasts order by id desc limit 30')], 'audience': c.execute('select count(*) from users where bot=1 and blocked=0').fetchone()[0]}

class PromoIn(BaseModel):
    code: str
    gems: int = 0
    coins: int = 0
    keys: int = 0
    chest: str = ''
    max_uses: int = 0
    days: int = 0
    note: str = ''

@app.get('/api/admin/promos')
def admin_promos(lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm); return {'rows': [dict(r) for r in c.execute('select * from promos order by created desc')]}

@app.post('/api/admin/promos')
def admin_promo_add(p: PromoIn, lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm); code = p.code.strip().upper()[:32]
    if not code: raise HTTPException(400, 'нет кода')
    pay = {k: v for k, v in {'gems': p.gems, 'coins': p.coins, 'keys': p.keys, 'chest': p.chest}.items() if v}
    c.execute('insert or replace into promos(code,payload,max_uses,used,expires,created,note) values(?,?,?,coalesce((select used from promos where code=?),0),?,?,?)',
              (code, json.dumps(pay), p.max_uses, code, int(time.time()) + p.days * 86400 if p.days else 0, int(time.time()), p.note)); c.commit(); return {'ok': True}

@app.delete('/api/admin/promos/{code}')
def admin_promo_del(code: str, lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm); c.execute('delete from promos where code=?', (code,)); c.commit(); return {'ok': True}

@app.get('/api/admin/scores')
def admin_scores(kind: str = 'campaign', period: str = 'all', lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm)
    if period == 'last': r = c.execute('select period from scores where kind=? order by ts desc limit 1', (kind,)).fetchone(); period = r[0] if r else 'all'
    return {'period': period, 'periods': [r[0] for r in c.execute('select distinct period from scores where kind=? order by period desc limit 20', (kind,))],
            'rows': [dict(r) for r in c.execute('select s.uid,s.value,s.extra,s.ts,u.name,u.username,u.banned from scores s join users u on u.id=s.uid where kind=? and period=? order by value desc limit 200', (kind, period))]}

@app.delete('/api/admin/scores/{uid}')
def admin_score_del(uid: int, kind: str, period: str, lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm); c.execute('delete from scores where uid=? and kind=? and period=?', (uid, kind, period)); c.commit(); return {'ok': True}

@app.get('/api/admin/events')
def admin_events(type: str = '', lb_adm: str = Cookie(None)):
    c = db(); adm(c, lb_adm); w, a = ('where e.type=?', [type]) if type else ('', [])
    return {'rows': [dict(r) for r in c.execute(f'select e.uid,e.ts,e.type,e.data,u.name from events e left join users u on u.id=e.uid {w} order by e.id desc limit 200', a)],
            'types': [r[0] for r in c.execute('select distinct type from events')]}

# ---------- Telegram bot: /start reply with a Play button + menu button (long polling, no extra deps) ----------
import threading, urllib.request
GAME_URL = os.environ.get('GAME_URL', 'https://rubezh.89-208-113-147.sslip.io/')

def tg(method, **params):
    req = urllib.request.Request(f'https://api.telegram.org/bot{BOT_TOKEN}/{method}', data=json.dumps(params).encode(), headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=40) as r: return json.loads(r.read())

def set_avatar(path):
    b = '----lb' + secrets.token_hex(8); data = open(path, 'rb').read()
    body = (f'--{b}\r\nContent-Disposition: form-data; name="photo"\r\n\r\n' + json.dumps({'type': 'static', 'photo': 'attach://av'}) + f'\r\n--{b}\r\nContent-Disposition: form-data; name="av"; filename="av.jpg"\r\nContent-Type: image/jpeg\r\n\r\n').encode() + data + f'\r\n--{b}--\r\n'.encode()
    req = urllib.request.Request(f'https://api.telegram.org/bot{BOT_TOKEN}/setMyProfilePhoto', data=body, headers={'Content-Type': f'multipart/form-data; boundary={b}'})
    try:
        with urllib.request.urlopen(req, timeout=40) as r: return json.loads(r.read())
    except Exception as e: return {'ok': False, 'err': str(e)}

BOT_DESC = {
    'ru': ('🏰 Last Bastion — тактическая tower defense прямо в Telegram.\n\n'
           'Орды нежити штурмуют твой замок. Расставляй героев у дороги, сливай двух одинаковых в одного — вдвое сильнее — и держи оборону.\n\n'
           '⚔️ 14 героев: рыцари, маги, драконы, фениксы\n🗺 100 уровней и 10 миров с боссами\n🎁 Сундуки с героями четырёх редкостей\n'
           '♾ Бесконечный режим, испытание дня, босс-раш\n🏆 Рейтинг игроков и друзей\n\nБез скачивания. Бой — пара минут. Жми «Старт» 👇'),
    'en': ('🏰 Last Bastion — tactical tower defense right inside Telegram.\n\n'
           'Undead hordes storm your castle. Place heroes along the road, merge two identical ones into one twice as strong, and hold the line.\n\n'
           '⚔️ 14 heroes: knights, mages, dragons, phoenixes\n🗺 100 levels and 10 worlds with bosses\n🎁 Chests with heroes of four rarities\n'
           '♾ Endless mode, daily challenge, boss rush\n🏆 Global and friends leaderboards\n\nNo download. A battle takes a couple of minutes. Tap «Start» 👇')}
BOT_SHORT = {'ru': 'Tower defense в Telegram: сливай героев, отбивай нежить, проходи 100 уровней. Без скачивания.',
             'en': 'Tower defense in Telegram: merge heroes, fight off the undead, beat 100 levels. No download.'}
RU_CODES = ('ru', 'uk', 'be', 'kk', 'ky', 'uz', 'tg', 'hy', 'az', 'ka')
lang_of = lambda code: 'ru' if (code or '')[:2] in RU_CODES else 'en'
PLAY = {'ru': 'Играть', 'en': 'Play'}

def start_text(name, lang='ru'):
    if lang == 'en':
        return (f'<b>{name}, the castle is under siege!</b>\n\n'
                'The undead come in waves, and only you can hold the walls.\n\n'
                '<b>How to play</b>\n— hire heroes and place them by the road\n— merge two identical ones: the hero becomes twice as strong\n— win and open chests with new heroes\n\n'
                '<b>Inside</b>\n— 14 heroes of four rarities\n— 100 levels, 10 worlds and bosses\n— endless mode and daily challenge\n— global and friends leaderboards\n\n'
                'Your first battle takes less than two minutes.')
    return (f'<b>{name}, замок в осаде!</b>\n\n'
            'Нежить идёт волнами, и удержать стены можешь только ты.\n\n'
            '<b>Как играть</b>\n— нанимай героев и ставь их у дороги\n— сливай двух одинаковых: герой становится вдвое сильнее\n— побеждай и открывай сундуки с новыми героями\n\n'
            '<b>Что внутри</b>\n— 14 героев четырёх редкостей\n— 100 уровней, 10 миров и боссы\n— бесконечный режим и испытание дня\n— рейтинг игроков и друзей\n\n'
            'Первый бой займёт меньше двух минут.')

def bot_loop():
    if not BOT_TOKEN: return
    try:
        tg('deleteWebhook')
        tg('setChatMenuButton', menu_button={'type': 'web_app', 'text': 'Play', 'web_app': {'url': GAME_URL + '?v=' + VERSION}})
        tg('setMyCommands', commands=[{'command': 'start', 'description': 'Play Last Bastion'}])
        tg('setMyDescription', description=BOT_DESC['en']); tg('setMyShortDescription', short_description=BOT_SHORT['en'])
        for lc in RU_CODES[:3]:
            tg('setMyCommands', commands=[{'command': 'start', 'description': 'Играть в Last Bastion'}], language_code=lc)
            tg('setMyDescription', description=BOT_DESC['ru'], language_code=lc); tg('setMyShortDescription', short_description=BOT_SHORT['ru'], language_code=lc)
        tg('setMyName', name='Last Bastion: Tower Defense')
        for (aid,) in db().execute('select uid from admins').fetchall():
            try: tg('setChatMenuButton', chat_id=aid, menu_button={'type': 'web_app', 'text': 'Админка', 'web_app': {'url': f'{GAME_URL}api/admin/ui'}})
            except Exception as e: print('menu', e, flush=True)
        av = os.path.join(os.path.dirname(__file__), 'avatar.jpg'); mark = os.path.join(os.path.dirname(DB), '.avatar')
        if os.path.exists(av):
            h = hashlib.md5(open(av, 'rb').read()).hexdigest()
            if not os.path.exists(mark) or open(mark).read() != h:
                r = set_avatar(av); print('avatar', r, flush=True)
                if r.get('ok'): open(mark, 'w').write(h)
    except Exception as e: print('bot setup', e, flush=True)
    off = 0
    while True:
        try:
            res = tg('getUpdates', offset=off, timeout=30, allowed_updates=['message'])
            for up in res.get('result', []):
                off = up['update_id'] + 1
                m = up.get('message') or {}
                fr = m.get('from') or {}; txt = m.get('text', '')
                if fr.get('id'):
                    c = db(); now = int(time.time()); name = ' '.join(x for x in [fr.get('first_name'), fr.get('last_name')] if x) or fr.get('username') or 'Игрок'
                    c.execute('insert into users(id,name,username,seen,created,bot,lang) values(?,?,?,?,?,1,?) on conflict(id) do update set bot=1, blocked=0', (fr['id'], name[:40], fr.get('username'), now, now, fr.get('language_code'))); c.commit()
                if txt.startswith('/admin'):
                    c = db()
                    if not c.execute('select 1 from admins').fetchone(): c.execute('insert into admins values(?)', (fr['id'],)); c.commit()
                    if c.execute('select 1 from admins where uid=?', (fr['id'],)).fetchone():
                        try: tg('setChatMenuButton', chat_id=fr['id'], menu_button={'type': 'web_app', 'text': 'Админка', 'web_app': {'url': f'{GAME_URL}api/admin/ui'}})
                        except Exception as e: print('menu', e, flush=True)
                        t = secrets.token_urlsafe(24); c.execute('insert into sessions values(?,?,?)', ('L' + t, fr['id'], int(time.time()) + 600)); c.commit()
                        tg('sendMessage', chat_id=m['chat']['id'], text='<b>Админ-панель Last Bastion</b>\n\nВнутри Telegram — первая кнопка. Для браузера на компьютере — вторая, ссылка одноразовая и действует 10 минут.', parse_mode='HTML', reply_markup={'inline_keyboard': [[{'text': 'Открыть админ-панель', 'web_app': {'url': f'{GAME_URL}api/admin/ui?v={int(time.time())}'}}], [{'text': 'Ссылка для браузера', 'url': f'{GAME_URL}api/admin/login?t={t}'}]]})
                    continue
                if not txt.startswith('/start'): continue
                arg = m['text'].split(maxsplit=1)[1] if ' ' in m['text'] else ''
                url = GAME_URL + f'?v={VERSION}' + (f'&ref={arg[4:]}' if arg.startswith('ref_') else '')
                lg = lang_of(fr.get('language_code')); name = fr.get('first_name') or ('Капитан' if lg == 'ru' else 'Captain')
                is_adm = db().execute('select 1 from admins where uid=?', (m['chat']['id'],)).fetchone()
                if not is_adm:
                    try: tg('setChatMenuButton', chat_id=m['chat']['id'], menu_button={'type': 'web_app', 'text': PLAY[lg], 'web_app': {'url': GAME_URL + '?v=' + VERSION}})
                    except Exception: pass
                kb = {'inline_keyboard': [[{'text': PLAY[lg], 'web_app': {'url': url}}]] + ([[{'text': 'Админ-панель', 'web_app': {'url': f'{GAME_URL}api/admin/ui'}}]] if is_adm else [])}
                try: tg('sendPhoto', chat_id=m['chat']['id'], photo=f'{GAME_URL}art/ui/bot_banner.jpg?v={VERSION}', caption=start_text(name, lg), parse_mode='HTML', reply_markup=kb)
                except Exception as e: print('photo', e, flush=True); tg('sendMessage', chat_id=m['chat']['id'], text=start_text(name, lg), parse_mode='HTML', reply_markup=kb)
        except Exception as e:
            print('bot', e, flush=True); time.sleep(5)

@app.on_event('startup')
def _start_bot():
    threading.Thread(target=bot_loop, daemon=True).start()
