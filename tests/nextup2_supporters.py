# Next Up 2 (R-451): the supporters (nextup2/supporters.js). The list and a person's page on the practice copy of Monday 16 March, whose people are made up; then every save on the stand-in
# database: what is sent is what Staff v6 sends, Undo takes it back, and a save that fails changes nothing and says so. And what no page may do with them: nothing of a supporter in the address,
# the title, the console, a file's name or the browser's own store; no street address; no yes set by us; no name for anybody who is not an admin.
#   python3 tests/nextup2_supporters.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, datetime, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from fake_supa import install, RPC, Refused, ROOT
BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/')
opt = lambda k, d=None: next((a.split('=', 1)[1] for a in sys.argv if a.startswith(f'--{k}=')), d); SHOTS, ONLY = opt('shots'), opt('only')
READY = "document.documentElement.dataset.ready === '1'"; SIZES = ((1440, 900), (1280, 720), (1024, 768), (390, 844), (360, 740))
SNAP = json.load(open(ROOT / 'demo' / 'snapshot.json')); NATE = next(a['id'] for a in SNAP['advocates'] if a['initials'] == 'NT')
res, T = [], {}
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  {str(note)[:900]}' if not c else ''), flush=True)
def test(f): T[f.__name__] = f; return f

# ---------- the database's own answers, as far as these pages meet them (migrations 049, 090, 190) ----------
def who(rec, id): return next((p for p in rec.data['people'] if p['id'] == id), None)
def fits_mail(e): return '@' in e and '.' in e.split('@')[-1]
def blank(rec, **k): return {**{x: None for x in SNAP['people'][0] if x not in ('timeline', 'address')}, 'interests': [], 'tags': [], 'bill_ids': [], 'list_ids': [], 'bill_stances': {}, 'has_account': False, 'action_optin': False, 'actions': 0, 'testimonies': 0, 'emails_sent': 0, 'created_at': '2026-03-16T19:00:00+00:00', 'last_active': '2026-03-16T19:00:00+00:00', **k}
def keep(rec, rows): rec.data['people'][:] = rows
def bulk_tag(b, rec):
    for i in b['p_ids']: p = who(rec, i); p['tags'] = sorted({*p['tags'], b['p_tag']}) if b['p_add'] else [t for t in p['tags'] if t != b['p_tag']]
    return len(b['p_ids'])
def bulk_follow(b, rec): rec.data['people_followups'] += [{'id': 7000 + n, 'person_id': i, 'advocate_id': b['p_advocate'], 'what': b['p_what'], 'due': b['p_due'], 'done_at': None, 'created_by': rec.me['id']} for n, i in enumerate(b['p_ids'])]; return len(b['p_ids'])
def add(b, rec):
    p = b['p']; e = p['email'].strip().lower(); had = next((x for x in rec.data['people'] if x['email'] == e), None)
    if not fits_mail(e): raise Refused('Enter an email address, like name@example.com.', '22023')
    if not had: had = blank(rec, id=f'new-{len(rec.data["people"])}', email=e, name=p['name'], phone=p['phone'], source='manual', created_by=rec.me['id']); rec.data['people'].insert(0, had)
    return {'ok': True, 'id': had['id']} if rec.me['is_admin'] else {'ok': True}
def bring(b, rec):
    for r in b['p_rows']:
        if any(x['email'] == r['email'].lower() for x in rec.data['people']): raise Refused('null value in column "tags" violates not-null constraint', '23502')      # as 049 does for somebody without tags: the page must not send them here
        rec.data['people'].append(blank(rec, id=f'imp-{r["email"]}', email=r['email'].lower(), name=r['name'], phone=r['phone'], tags=r['tags'], interests=r['interests'], action_alerts=r['action_alerts'], source='import', source_note=b['p_source_note']))
    return [{'added': len(b['p_rows']), 'updated': 0, 'skipped': 0}]
def join(b, rec):
    k, d = who(rec, b['p_keep']), who(rec, b['p_drop']); [x.update(person_id=k['id']) for t in ('people_followups', 'people_notes') for x in rec.data.get(t, []) if x['person_id'] == d['id']]
    k['tags'] = sorted({*k['tags'], *d['tags']}); k['phone'] = k['phone'] or d['phone']; keep(rec, [p for p in rec.data['people'] if p['id'] != d['id']])
def past(b, rec): return next((p['timeline'] for p in SNAP['people'] if p['id'] == b['p_person']), [])
REAL = {'people_bulk_tag': bulk_tag, 'people_bulk_followup': bulk_follow, 'add_supporter': add, 'import_people': bring, 'merge_people': join, 'person_timeline': past,
        'address_suggest': lambda b, rec: [{'label': '1 Sample Street, Honolulu', 'lat': 21.3, 'lon': -157.8}], 'districts_at': lambda b, rec: [{'sd': 12, 'hd': 24}]}
RPC.update(REAL)
def broken(b, rec): raise Refused('canceling statement due to statement timeout', '57014')
class down:
    def __init__(s, *f): s.f = f
    def __enter__(s): [RPC.__setitem__(f, broken) for f in s.f]
    def __exit__(s, *a): [RPC.__setitem__(f, REAL[f]) for f in s.f]
def people(rec):
    """thirty made-up supporters. One table under two names: what is written to `people` is read back from `people_overview`"""
    rows = [{k: v for k, v in p.items() if k not in ('timeline', 'address')} for p in SNAP['people'][:30]]; rec.data['people'] = rec.data['people_overview'] = rows
    rec.data['people_followups'].append({'id': 9100, 'person_id': 'demo-p2', 'advocate_id': NATE, 'what': 'Thank her for coming', 'due': '2026-03-16', 'created_by': NATE, 'created_at': '2026-03-10T19:00:00+00:00', 'done_at': None})
    rec.data['people_notes'] = [{'id': 1, 'person_id': 'demo-p2', 'advocate_id': NATE, 'body': 'Met at the fair', 'created_at': '2026-03-01T19:00:00+00:00'}]
SECRETS = [w for p in SNAP['people'][:30] for w in (p['email'], p['phone'], p['name']) if w]

class Page:
    """the practice copy as somebody, or with live= the real app on the stand-in database (a function that sets its rows)"""
    def __init__(s, p, at='', me='NT', w=1440, h=900, live=None, email='nate@example.test', on=datetime.datetime(2026, 3, 16, 19, 0)):
        s.b = p.chromium.launch(); s.w = w; phone = w < 1000; s.c = s.b.new_context(viewport={'width': w, 'height': h}, has_touch=phone, is_mobile=phone, accept_downloads=True); s.pg = s.c.new_page(); s.errs = []; s.heard = []; s.rec = None
        s.pg.on('pageerror', lambda e: s.errs.append(str(e))); s.pg.on('console', lambda m: s.heard.append(m.text)); s.pg.on('console', lambda m: s.errs.append(m.text) if m.type == 'error' and not any(x in m.text for x in ('Failed to load resource', 'refused')) else None)
        if live: s.pg.clock.install(time=on.replace(tzinfo=datetime.timezone.utc)); s.rec = install(s.c, me_email=email); live(s.rec)
        s.pg.goto(f'{BASE}/nextup2.html{"" if live else f"?demo=1&as={me}"}{at}'); s.pg.wait_for_function(READY, timeout=60000); s.settled()
    # The app takes no press in the moment after something moved. Whoever reads before pressing never meets it; a test waits until it is over.
    def settled(s): s.pg.wait_for_timeout(750); s.js("() => Promise.all(document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => 0)))")
    def js(s, x, a=None): return s.pg.evaluate(x, a)
    def until(s, x, a=None, why='', t=20000):
        try: s.pg.wait_for_function(x, arg=a, timeout=t); return True
        except Exception: ok(False, f'waited for {why or x[:80]}', s.said() + ' | ' + s.text('body')[:300]); return False
    def see(s, sel, has=None):
        l = s.pg.locator(sel, has_text=has) if has else s.pg.locator(sel)
        try: l.first.wait_for(state='visible', timeout=20000); return True
        except Exception: ok(False, f'waited for {sel} {has or ""}', s.said()); return False
    def go(s, h, sel='main>.view:not([hidden]) h1'): s.js('h => { window.__nextup.APP.close(true); location.hash = h; }', h); s.until("h => location.hash === h", h, h); s.see(sel); s.settled()
    def leaf(s, *a): s.js("a => window.__nextup.APP.leaf(...a)", list(a)); s.see('#leaf h1, #leaf h2, #leaf-title'); s.settled()
    def press(s, sel, has=None): s.see(sel, has); (s.pg.locator(sel, has_text=has) if has else s.pg.locator(sel)).first.click(); s.settled()
    def do(s, verb, a=None, box=''): s.press(f'{box} [data-do="{verb}"]' + (f'[data-a="{a}"]' if a is not None else ''))
    def fill(s, key, v, box=''): s.see(f'{box} [data-key="{key}"]'); s.pg.locator(f'{box} [data-key="{key}"]').first.fill(v)
    def chip(s, key, words): s.press(f'[data-form] [data-key="{key}"] button', words)
    def send(s, box=''): s.press(f'{box} .u-send')
    def text(s, sel): return s.js("s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => e.innerText).join(' ').replace(/\\s+/g, ' ').trim()", sel)
    def said(s): return s.js("() => ['#undo', '#say'].map(x => document.querySelector(x)?.innerText || '').join(' ').replace(/\\s+/g, ' ')")
    def told(s, w): return s.until("w => ['#undo', '#say'].some(x => (document.querySelector(x)?.innerText || '').replace(/\\s+/g, ' ').includes(w))", w, f'"{w}"')
    def undo(s, w): s.told(w); s.press('#undo [data-do=undo]')
    def sent(s, table, method=None): return [(w['method'], w['query'], w['body']) for w in s.rec.writes_to(table, method)]
    def rpc(s, f): return [x['body'] for x in s.rec.rpc_calls(f)]
    def fail(s, table, *methods):
        """from now on these saves are refused, with the row in the details as PostgREST does"""
        def no(route): route.fulfill(status=500, headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}, body=json.dumps({'code': 'XX000', 'message': 'refused for the test', 'details': 'Key (email)=(secret.person@example.org)'})) if route.request.method in methods else route.fallback()
        s.c.route(f'**/rest/v1/{table}*', no); return lambda: s.c.unroute(f'**/rest/v1/{table}*', no)
    def shot(s, name):
        if SHOTS: s.pg.screenshot(path=f'{SHOTS}/{name}-{s.w}.png')
    def fits(s, tag, box='main>.view:not([hidden])'):
        r = s.js("""b => { const seen = e => e.getClientRects().length && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), phone = innerWidth < 1000, box = document.querySelector(b), all = [...box.querySelectorAll('button,a,select,input:not(.sr),textarea,summary')].filter(seen), least = phone ? 43.5 : 31.5;
          return { wide: document.documentElement.scrollWidth - innerWidth, out: all.filter(e => { const r = e.getBoundingClientRect(); return !e.closest('.u-tops') && (r.right > innerWidth + 1 || r.left < -1); }).map(e => (e.innerText || e.ariaLabel || e.tagName).slice(0, 40)),
            low: all.filter(e => !e.closest('.li-r,.li-h') && e.getBoundingClientRect().height < least).map(e => `${(e.innerText || '').slice(0, 30) || e.ariaLabel} ${Math.round(e.getBoundingClientRect().height)}`) }; }""", box)
        ok(r['wide'] <= 0 and not r['out'] and not r['low'], f'{tag}: nothing beside the screen, every control big enough', r)
    def quiet(s, tag, *more):
        """nothing of a supporter where it does not belong"""
        left = s.js("() => [location.href, document.title, JSON.stringify(history.state), ...[localStorage, sessionStorage].flatMap(b => Object.values({ ...b }))].join(' ')") + ' '.join(s.heard); found = [w for w in (*SECRETS, *more) if w in left]
        ok(not found, f'{tag}: nothing of a supporter in the address, the title, the console or the browser’s store', found[:4])
    def done(s, tag):
        ok(not s.errs, f'{tag}: no script error', s.errs[:3])
        if s.rec: ok(not s.rec.blocked and not s.rec.unknown, f'{tag}: no request the stand-in does not know', [s.rec.blocked[:2], s.rec.unknown[:2]])
        s.b.close()
def keys(t): return t.js("() => [...document.querySelectorAll('.li-r')].map(e => e.dataset.key)")
def follow(t, id): return next((f for f in t.rec.data['people_followups'] if f['id'] == id), None)

# ---------- what one sees ----------
@test
def the_list(p):
    t = Page(p, '#supporters'); t.see('.li-r'); ok(t.text('#li-title') == '90 supporters, 2 to follow up with', 'the title says it', t.text('#li-title')); ok(keys(t)[:2] == ['demo-p3', 'demo-p6'] and 'Wed 18 March Call about testifying' in t.text('.li-r[data-key="demo-p3"]'), 'what has to be followed up stands on top, the soonest first', keys(t)[:3])
    ok('Street addresses are not kept here' in t.js("() => document.querySelector('.li-foot').textContent"), 'the foot says who sees it'); t.shot('list')
    t.pg.locator('#supporters-q').press_sequentially('malia demo', delay=20); t.until("() => document.querySelectorAll('.li-r').length < 5", why='the words narrow the list'); ok(keys(t) == ['demo-p3'] and t.text('#li-title') == '1 supporter found', 'found by name', [keys(t), t.text('#li-title')]); ok(t.js("() => document.activeElement.id") == 'supporters-q', 'the hand stays in the box'); ok('malia' not in t.js("() => (location.href + document.title + JSON.stringify(history.state)).toLowerCase()"), 'the words are not in the address')
    t.pg.locator('#supporters-q').fill('5550102'); t.until("() => document.querySelectorAll('.li-r').length === 1", why='found by phone number'); ok(keys(t) == ['demo-p3'], 'found by phone number', keys(t)); t.pg.locator('#supporters-q').fill('zzz'); t.see('.li-none', 'Nobody of that name'); t.do('supporters-clear'); t.until("() => document.querySelector('#li-title').innerText.startsWith('90 ')", why='all of them again')
    n = t.js("async () => { const { S } = await import('/staff6/data.js'); return S.people.filter(p => p.tags.includes('donor') && p.island === 'Oʻahu').length; }"); t.go('#supporters?tag=donor&island=Oʻahu'.replace('Oʻahu', '%CA%BB'.join(['O', 'ahu'])), '.li-r'); ok(len(keys(t)) == n and n > 0, 'filtered by tag and island', [len(keys(t)), n])
    t.quiet('the list'); t.done('the list')
    for w, h in SIZES: t = Page(p, '#supporters', w=w, h=h); t.see('.li-r'); t.fits(f'list {w}'); t.shot('list'); t.done(f'list {w}')

@test
def a_person(p):
    for w, h in SIZES:
        t = Page(p, '#supporter/demo-p3', w=w, h=h); t.see('.ln-page'); ok(t.text('.ln-head h1') == 'Malia Demo' and 'Call about testifying in person' in t.text('.supporters-job'), f'{w}: who it is and what to do', t.text('.ln-head')); ok(t.pg.title().startswith('A supporter') and 'Malia' not in t.pg.title(), f'{w}: the title names nobody', t.pg.title()); t.fits(f'person {w}'); t.shot('person')
        for l in ('talks', 'follow', 'facts', 'agreed', 'history'): t.go(f'#supporter/demo-p3/{l}', '.ln-open'); t.fits(f'{l} {w}'); t.shot(f'person-{l}')
        t.done(f'person {w}')
    t = Page(p, '#supporter/demo-p1/agreed'); x = t.text('.ln-open'); ok('Our emails Said yes' in x and 'by first name and island' in x and 'spring 2025 list.csv' in x and 'Only they can change' in x, 'what they agreed to, as they gave it', x); ok(t.js("() => !document.querySelector('.ln-open').querySelector('button,input,select')"), 'and no press that sets it'); t.quiet('a person'); t.done('agreed')

@test
def words_on_top(p):
    """an admin's phone has five parts under People: all five words in sight, none cut at the edge, and each leads to its page"""
    for w, h in ((390, 844), (360, 740)):
        t = Page(p, '#supporters', w=w, h=h); t.see('.li-r'); r = t.js("() => [...document.querySelectorAll('.u-tops')].filter(e => e.getBoundingClientRect().height).map(e => ({ wide: e.scrollWidth - e.clientWidth, cut: [...e.querySelectorAll('a,button')].filter(b => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }).map(b => b.innerText), words: [...e.querySelectorAll('a,button')].map(b => b.innerText) }))")
        ok(len(r) == 1 and r[0]['wide'] <= 0 and not r[0]['cut'] and r[0]['words'] == ['Legislators', 'Committees', 'Team', 'Coalitions', 'Supporters'], f'{w}: the words on top fit', r); t.press('.view:not([hidden]) .u-tops a[href="#committees"]', 'Committees'); ok(t.js('() => location.hash') == '#committees', f'{w}: and lead to the other parts of People', t.js('() => location.hash')); t.done(f'tops-{w}')

@test
def not_for_everybody(p):
    t = Page(p, '#supporters', me='KR'); ok('Only admins see the supporters' in t.text('main') and not keys(t), 'one plain line', t.text('main')[:300]); t.go('#supporter/demo-p3'); ok('Only admins see the supporters' in t.text('main') and not any(s in t.text('body') for s in SECRETS), 'also at a person’s address', t.text('main')[:300]); ok('Supporters' not in t.text('.u-tops'), 'and it is not among the pages of People')
    ok(t.js("() => !window.__nextup.APP.extra.flatMap(f => f()).some(x => /^supporters/.test(x.id))"), 'no follow-up on their first page')
    for a in (['supporters-off', 'demo-p3'], ['supporters-edit', 'demo-p3'], ['supporters-in'], ['supporters-groups'], ['supporters-out', '']): t.js("a => window.__nextup.APP.leaf(...a)", a); t.settled(); ok(not any(s in t.text('#leaf') for s in SECRETS) and 'not here any more' in t.text('#leaf'), f'{a[0]} opens for nobody else', t.text('#leaf')[:200]); t.js("() => window.__nextup.APP.close(true)")
    t.done('not for everybody')
    def kris(rec): people(rec); rec.me['is_admin'] = False
    t = Page(p, '#supporters', live=kris, email='kris@example.test'); ok('Only admins see the supporters' in t.text('main'), 'the same on the real tracker'); ok(t.js("async () => { const { S } = await import('/staff6/data.js'); return !S.peopleLoaded && !S.people.length; }"), 'the list is not even asked for')
    t.do('leaf', 'supporters-add'); t.fill('email', SNAP['people'][1]['email']); t.fill('name', 'Somebody Invented'); t.send(); t.told('The admins have them now'); a = t.said(); ok(t.rpc('add_supporter') == [{'p': {'email': SNAP['people'][1]['email'], 'name': 'Somebody Invented', 'phone': None}}], 'what is sent is what v6 sends', t.rpc('add_supporter'))
    t.do('leaf', 'supporters-add'); t.fill('email', 'brand.new@example.org'); t.send(); t.told('The admins have them now'); ok(t.said().strip() == a.strip(), 'the answer is the same, whether they were there before or not', [a, t.said()]); t.done('somebody else adds one')

# ---------- follow-ups and notes ----------
@test
def follow_ups(p):
    t = Page(p, '#supporters', live=people); t.see('.li-r'); ok(t.text('#li-title') == '30 supporters, 3 to follow up with', 'the stand-in’s own', t.text('#li-title')); ok(keys(t)[0] == 'demo-p2' and 'Today Thank her' in t.text('.li-r[data-key="demo-p2"]'), 'due today stands first')
    x = t.js("() => window.__nextup.APP.extra.flatMap(f => f()).filter(x => /^supporters/.test(x.id))"); ok(len(x) == 1 and x[0]['title'] == 'Follow up with Malia Mock' and x[0]['press'] == ['to', '#supporter/demo-p2'], 'due today, it is a job on the first page of who took it', x)
    t.go('#supporter/demo-p2'); t.press('.supporters-job button'); t.told('Followed up with'); w = t.sent('people_followups'); ok(len(w) == 1 and w[0][0] == 'PATCH' and '9100' in str(w[0][1]) and list(w[0][2]) == ['done_at'] and w[0][2]['done_at'], 'done: what v6 sends', w); ok('Nothing' in t.text('.ln-list') and not t.js("() => !!document.querySelector('.supporters-job')"), 'and it is off the page')
    ok(t.js("() => !window.__nextup.APP.extra.flatMap(f => f()).some(x => /^supporters/.test(x.id))"), 'and off the first page'); t.undo('Followed up with'); t.see('.supporters-job', 'Thank her'); ok(follow(t, 9100)['done_at'] is None and t.sent('people_followups')[-1][2] == {'done_at': None} and len(t.rec.data['people_followups']) == 3, 'Undo opens the same one again', t.sent('people_followups')[-1])
    go = t.fail('people_followups', 'PATCH', 'POST', 'DELETE'); t.press('.supporters-job button'); t.told('did not go through'); ok('Thank her' in t.text('.supporters-job') and follow(t, 9100)['done_at'] is None, 'a save that fails leaves it open', t.said())
    t.go('#supporter/demo-p2/follow', '.ln-open'); t.do('leaf', 'supporters-follow', '.ln-open'); t.fill('what', 'Send the flyer'); t.fill('due', '2026-03-20'); t.send('#leaf'); t.told('did not go through'); ok(t.js("() => document.querySelector('#leaf [data-key=what]').value") == 'Send the flyer', 'what was typed is still there'); go()
    t.send('#leaf'); t.told('You follow up with Malia Mock by Fri 20 March'); w = t.sent('people_followups', 'POST')[-1][2]; w = w[0] if isinstance(w, list) else w; ok(w == {'person_id': 'demo-p2', 'advocate_id': NATE, 'what': 'Send the flyer', 'due': '2026-03-20', 'created_by': NATE}, 'a new one: what v6 sends', w)
    ok('Send the flyer' in t.text('.ln-open'), 'and it is on the page'); t.undo('You follow up'); ok(len(t.rec.data['people_followups']) == 3 and 'Send the flyer' not in t.text('.ln-open'), 'Undo takes it away', len(t.rec.data['people_followups'])); t.quiet('follow-ups', 'secret.person@example.org'); t.done('follow-ups')

@test
def notes(p):
    t = Page(p, '#supporter/demo-p2/talks', live=people); t.see('.supporters-l', 'Met at the fair'); t.fill('body', 'Can drive on Tuesdays'); go = t.fail('people_notes', 'POST'); t.send('.ln-open'); t.told('did not go through'); ok(t.js("() => document.querySelector('.ln-open textarea').value") == 'Can drive on Tuesdays', 'the note that failed is still in the box'); go()
    t.send('.ln-open'); t.told('Your note on Malia Mock is saved'); w = t.sent('people_notes', 'POST')[-1][2]; w = w[0] if isinstance(w, list) else w; ok(w == {'person_id': 'demo-p2', 'advocate_id': NATE, 'body': 'Can drive on Tuesdays'}, 'what v6 sends', w); ok('Can drive on Tuesdays' in t.text('.supporters-l') and t.js("() => document.querySelector('.ln-open textarea').value") == '', 'it stands there, and the box is empty')
    t.undo('Your note on'); ok('Tuesdays' not in t.text('.ln-open') and len(t.rec.data['people_notes']) == 1, 'Undo takes it back'); t.do('leaf', 'supporters-note-off', '.ln-open'); t.send('#leaf'); t.told('Your note is removed'); ok(t.sent('people_notes', 'DELETE') and not t.rec.data['people_notes'], 'an old note goes after a question', t.sent('people_notes', 'DELETE')); t.quiet('notes', 'Tuesdays'); t.done('notes')

# ---------- several ----------
@test
def several(p):
    t = Page(p, '#supporters', live=people); t.see('.li-r'); had = [x['id'] for x in t.rec.data['people'] if 'media' in x['tags']]; some = [had[0], *[x['id'] for x in t.rec.data['people'] if 'media' not in x['tags']][:2]]
    def pick(): t.js("""l => { const APP = window.__nextup.APP; APP.verbs['li-several']('supporters'); l.forEach(k => { if (!document.querySelector(`.li-r[data-key="${k}"]`).classList.contains('on')) APP.verbs['li-pick'](k, null, null, {}); }); }""", some); t.settled()
    pick(); t.press('#u-bar button', 'Tag'); t.pg.locator('#leaf select[data-key=tag]').select_option('media');
    with down('people_bulk_tag'): t.send('#leaf'); t.told('did not go through')
    t.send('#leaf'); t.told('“media” is on 2 supporters. 1 had it already'); w = t.rpc('people_bulk_tag')[-1]; ok(set(w) == {'p_ids', 'p_tag', 'p_add'} and w['p_tag'] == 'media' and w['p_add'] is True and sorted(w['p_ids']) == sorted(some[1:]), 'a tag for several: v6’s function and fields, for those who lack it', w)
    t.undo('“media” is on'); ok([x['id'] for x in t.rec.data['people'] if 'media' in x['tags']] == had, 'Undo leaves it on whoever had it before'); pick(); t.press('#u-bar button', 'follow-up'); t.fill('what', 'Invite to the training', '#leaf'); t.fill('due', '2026-04-01', '#leaf')
    with down('people_bulk_followup'): t.send('#leaf'); t.told('did not go through')
    n = len(t.rec.data['people_followups']); t.send('#leaf'); t.told('up with 3 supporters by Wed 1 April'); w = t.rpc('people_bulk_followup')[-1]; ok({**w, 'p_ids': sorted(w['p_ids'])} == {'p_ids': sorted(some), 'p_advocate': NATE, 'p_what': 'Invite to the training', 'p_due': '2026-04-01'}, 'a follow-up for several: what v6 sends', w); ok(len(t.rec.data['people_followups']) == n + 3, 'three more')
    t.undo('up with 3 supporters'); ok(len(t.rec.data['people_followups']) == n, 'Undo takes the three away, and only them', len(t.rec.data['people_followups'])); t.quiet('several'); t.done('several')

# ---------- one person ----------
@test
def changing(p):
    t = Page(p, '#supporter/demo-p1', live=people); a = lambda: who(t.rec, 'demo-p1'); t.leaf('supporters-edit', 'demo-p1'); ok('May be quoted' not in t.text('#leaf') and 'mail' in t.text('#leaf .u-note'), 'being quoted is not ours to set', t.text('#leaf')[-300:]); t.fill('phone', '808-555-0199'); t.fill('new', 'speaker'); t.chip('interests', 'Volunteer')
    go = t.fail('people', 'PATCH'); t.send('#leaf'); t.told('did not go through'); ok(a()['phone'] is None, 'a save that fails changes nothing'); go(); t.send('#leaf'); t.told('Ana Sample is changed'); w = t.sent('people', 'PATCH')[-1][2]; ok({k: v for k, v in w.items() if k != 'updated_at'} == {'phone': '808-555-0199', 'tags': ['media', 'speaker'], 'interests': ['quote', 'volunteer']} and 'updated_at' in w, 'only what is different is sent, in v6’s fields, and the yes to being quoted stays', w)
    t.undo('Ana Sample is changed'); ok(a()['phone'] is None and a()['tags'] == ['media'] and a()['interests'] == ['quote'], 'Undo puts it back', a()); t.leaf('supporters-edit', 'demo-p1'); t.fill('name', 'Ana S.'); a()['name'] = 'Ana Changed'; t.send('#leaf'); t.told('Somebody else has just changed this'); ok(a()['name'] == 'Ana Changed', 'a teammate who was first is not written over')
    t.js("() => window.__nextup.APP.close(true)"); t.settled(); t.leaf('supporters-lives', 'demo-p1'); t.pg.locator('#supporters-addr').fill('1 Sample Street'); t.press('.supporters-place button[type=submit]'); t.press('.supporters-places button'); t.until("() => document.querySelector('#leaf select[data-key=house]').value === '24'", why='the districts of that address'); t.send('#leaf'); t.told('lives in Oʻahu, House 24, Senate 12'); w = t.sent('people', 'PATCH')[-1][2]; ok({k: v for k, v in w.items() if k != 'updated_at'} == {'house_district': 24, 'senate_district': 12, 'island': 'Oʻahu'}, 'the districts are sent, the address is not', w)
    ok('Sample Street' not in json.dumps([x['body'] for x in t.rec.writes]) and 'Sample Street' not in t.text('body'), 'and it is nowhere on the page'); t.undo('lives in'); ok(a()['house_district'] == 2 and a()['island'] == 'Hawaiʻi', 'Undo puts the old ones back', a()); t.quiet('changing', 'Sample Street', 'Ana Changed'); t.done('changing')

@test
def new_and_gone(p):
    t = Page(p, '#supporters', live=people); t.see('.li-r'); t.do('leaf', 'supporters-add'); t.fill('email', 'not an address'); t.send('#leaf'); t.told('not an email address yet'); t.fill('email', 'Kai.Invented@example.org'); t.fill('name', 'Kai Invented')
    with down('add_supporter'): t.send('#leaf'); t.told('did not go through')
    t.send('#leaf'); t.told('Kai Invented is in Supporters'); ok(t.rpc('add_supporter')[-1] == {'p': {'email': 'Kai.Invented@example.org', 'name': 'Kai Invented', 'phone': None}}, 'somebody new: what v6 sends', t.rpc('add_supporter')[-1]); t.until("() => location.hash.startsWith('#supporter/new-')", why='their page'); ok('Has not said yes' in t.js("() => document.querySelector('.ln-page').innerText") or 'No yes to our emails' in t.text('.ln-list'), 'nobody said yes for them', t.text('.ln-list')); t.undo('is in Supporters'); ok(len(t.rec.data['people']) == 30, 'Undo takes them out again', len(t.rec.data['people']))
    t.go('#supporters', '.li-r'); t.do('leaf', 'supporters-add'); t.fill('email', SNAP['people'][1]['email']); t.send('#leaf'); t.told('is in Supporters already'); t.js("() => window.__nextup.APP.close(true)"); t.go('#supporter/demo-p2'); t.see('.ln-list', 'note'); t.leaf('supporters-off', 'demo-p2'); ok('1 note and 1 follow-up will go too' in t.text('#leaf') and 'cannot be brought back' in t.text('#leaf'), 'removing says what goes', t.text('#leaf')); go = t.fail('people', 'DELETE'); t.send('#leaf'); t.told('did not go through'); ok(who(t.rec, 'demo-p2'), 'a removal that fails removes nobody'); go()
    t.send('#leaf'); t.told('Malia Mock is removed'); w = t.sent('people', 'DELETE'); ok(len(w) >= 1 and 'demo-p2' in str(w[-1][1]) and not who(t.rec, 'demo-p2'), 'what v6 sends', w); t.until("() => location.hash.startsWith('#supporters')", why='the list again'); t.go('#supporter/demo-p2'); ok('Not in Supporters any more' in t.text('main'), 'an old link says so'); t.quiet('new and gone', 'Kai', 'invented'); t.done('new and gone')

@test
def joining(p):
    def two(rec): people(rec); x = who(rec, 'demo-p4'); x.update(name='Malia Mock', unsubscribed_at='2026-02-01T19:00:00+00:00', action_optin=False); who(rec, 'demo-p5').update(name='Malia Mock', unsubscribed_at=None)
    t = Page(p, '#supporter/demo-p2', live=two); t.leaf('supporters-join', 'demo-p2'); ok(t.text('.supporters-twins').count('Malia Mock') == 2, 'whoever has the same name is offered first', t.text('.supporters-twins')); t.do('supporters-twin', 'demo-p4'); ok('said no to our emails' in t.text('#leaf') and not t.js("() => !!document.querySelector('#leaf .u-send')"), 'a no to our emails cannot be lost by joining', t.text('#leaf'))
    t.do('supporters-twin', ''); t.do('supporters-twin', 'demo-p5'); ok('cannot be taken back' in t.text('#leaf') and SNAP['people'][4]['email'] in t.text('#leaf .u-note'), 'it says which address goes', t.text('#leaf'))
    with down('merge_people'): t.send('#leaf'); t.told('did not go through'); ok(who(t.rec, 'demo-p5'), 'a join that fails joins nothing')
    t.send('#leaf'); t.told('is one entry now'); ok(t.rpc('merge_people')[-1] == {'p_keep': 'demo-p2', 'p_drop': 'demo-p5'} and not who(t.rec, 'demo-p5'), 'what v6 sends', t.rpc('merge_people')); t.quiet('joining'); t.done('joining')

# ---------- groups, a file in, a file out ----------
@test
def groups(p):
    t = Page(p, '#supporters?island=Maui&acted=yes', live=people); t.see('.li-head'); n = len(t.rec.data['people_segments']); t.do('leaf', 'supporters-groups'); t.fill('name', 'Maui writers', '#leaf'); go = t.fail('people_segments', 'POST'); t.send('#leaf'); t.told('did not go through'); go(); t.send('#leaf'); t.told('“Maui writers” is saved'); w = t.sent('people_segments', 'POST')[-1][2]; w = w[0] if isinstance(w, list) else w
    ok(w == {'name': 'Maui writers', 'filter': {'islands': ['Maui'], 'acted': True}, 'created_by': NATE}, 'a group: what v6 sends', w); ok('Group: Maui writers' in t.text('.supporters-tools'), 'the page says which group it is', t.text('.supporters-tools')); t.undo('is saved'); ok(len(t.rec.data['people_segments']) == n, 'Undo takes it away')
    g = next(x for x in t.rec.data['people_segments'] if x['name'] == 'Oʻahu testifiers'); m = len([x for x in t.rec.data['people'] if x['island'] == 'Oʻahu' and 'testify' in x['interests']]); t.do('leaf', 'supporters-groups'); ok(f'{m} supporter' in t.text('.supporters-groups') and 'would testify at a hearing' in t.text('.supporters-groups'), 'how many are in it, and who', t.text('.supporters-groups')); t.do('supporters-group', g['id']); ok(len(keys(t)) == m, 'opened, the list is as long', [len(keys(t)), m])
    t.leaf('supporters-group-off', g['id']); ok('Emails that were written to this group go with it' in t.text('#leaf'), 'removing says what goes'); t.send('#leaf'); t.told('is removed'); ok(len(t.sent('people_segments', 'DELETE')) == 2 and not any(x['id'] == g['id'] for x in t.rec.data['people_segments']), 'and it goes'); t.quiet('groups'); t.done('groups')

ROWS = 'email,name,phone,tags,address,opt in\nANA.SAMPLE@example.com,Ana Other,808-555-0177,media,1 Sample Street,yes\nmalia.mock@example.com,Malia Mock,,,,\nlono.invented@example.org,"Invented, Lono",,speaker; farmer,2 Sample Street,yes\nbroken,Nobody,,,,\nlono.invented@example.org,Again,,,,\n\nbad@nowhere,Bad,,,,\n'
@test
def a_file_in(p):
    def bare(rec): people(rec); who(rec, 'demo-p2').update(email='malia.mock@example.com')
    t = Page(p, '#supporters', live=bare); t.see('.li-r'); t.leaf('supporters-in'); t.pg.set_input_files('#supporters-file', files=[{'name': 'spring fair.csv', 'mimeType': 'text/csv', 'buffer': ROWS.encode()}]); t.see('#leaf', '1 new supporter'); t.settled(); x = t.text('#leaf')
    ok(all(w in x for w in ('Nothing is saved yet', '1 will be added', 'Invented, Lono', '1 here already will get something new', 'phone 808-555-0177', '1 here already, with nothing new', '3 left out', 'Line 5 “broken” is not an email address', 'Line 6 The same email address as line 4', 'Line 8', 'only they can say so')), 'what will happen stands there first', x); ok('Sample Street' not in x and 'Ana Other' not in x and not t.rec.writes and not t.rpc('import_people'), 'no street address, no name written over, nothing saved yet', x); t.shot('import')
    with down('import_people'): t.send('#leaf'); t.told('did not go through'); ok(who(t.rec, 'demo-p1')['phone'] is None, 'an import that fails changes nobody')
    t.send('#leaf'); t.told('1 supporter added, 1 supporter changed'); w = t.rpc('import_people')[-1]; ok(w == {'p_rows': [{'email': 'lono.invented@example.org', 'name': 'Invented, Lono', 'phone': None, 'tags': ['speaker', 'farmer'], 'interests': [], 'action_alerts': None}], 'p_source_note': 'spring fair.csv'}, 'v6’s function and fields, and nobody’s yes', w); w = t.sent('people', 'PATCH')[-1][2]; ok({k for k in w} == {'phone', 'updated_at'}, 'whoever was here gets only what was empty', w)
    t.undo('1 supporter added'); ok(len(t.rec.data['people']) == 30 and who(t.rec, 'demo-p1')['phone'] is None, 'Undo takes both back', [len(t.rec.data['people']), who(t.rec, 'demo-p1')['phone']]); t.quiet('a file in', 'lono', 'Sample Street'); t.done('a file in')

@test
def a_file_out(p):
    t = Page(p, '#supporters?tag=donor'); t.see('.li-r'); n = len(keys(t)); t.press('.li-do [data-do=u-menu]'); t.press('#u-menu [role=menuitem]', 'Download'); ok(f'Download {n} supporters' in t.text('#leaf') and 'phone numbers' in t.text('#leaf'), 'it says what is in the file first', t.text('#leaf'))
    with t.pg.expect_download() as d: t.do('supporters-file', None, '#leaf')
    f = d.value; x = open(f.path(), encoding='utf-8-sig', newline='').read(); ok(f.suggested_filename == 'hiphi-supporters.csv', 'the file’s name names nobody', f.suggested_filename); ok(x.count('\r\n') == n and '"Email"' in x.splitlines()[0] and 'ddress' not in x.splitlines()[0], 'one line for each, and no column for a street address', x[:300]); t.done('a file out')

@test
def no_answer(p):
    """round 2: a request that is never answered is given up after 20 seconds, said, and asked again on a press"""
    held = []; hang = lambda r: held.append(r); t = Page(p, live=people, at=''); t.c.route('**/rest/v1/people_overview*', hang); t.js("() => { location.hash = '#supporters'; }"); t.until("() => /Getting the list/.test(document.querySelector('#v-supporters').innerText)", why='the list on its way'); t.pg.clock.fast_forward(21000)
    t.see('#v-supporters h1', 'The supporters did not load'); ok(held, 'no answer: it was asked for'); n = len(held); t.settled(); t.press('#v-supporters [data-do=supporters-load]'); t.until("() => /Getting the list/.test(document.querySelector('#v-supporters').innerText)", why='asking again'); ok(len(held) > n, 'no answer: Try again asks anew', [n, len(held)])
    t.pg.clock.fast_forward(21000); t.see('#v-supporters h1', 'The supporters did not load'); t.c.unroute('**/rest/v1/people_overview*', hang); t.settled(); t.press('#v-supporters [data-do=supporters-load]'); t.see('.li-r'); ok(len(keys(t)) > 5, 'no answer: once there is one, the list is there', len(keys(t))); t.quiet('no answer'); [r.abort() for r in held]; t.b.close()

if __name__ == '__main__':
    with sync_playwright() as p:
        for n, f in T.items():
            if ONLY and n not in ONLY.split(','): continue
            print(f'-- {n}', flush=True)
            try: f(p)
            except Exception as e: ok(False, f'{n}: {type(e).__name__}', str(e)[:700])
    bad = res.count(False); print(f'{len(res) - bad} of {len(res)} passed'); sys.exit(1 if bad or not res else 0)
