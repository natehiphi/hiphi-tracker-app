# Next Up 2 (R-451): yours first, everywhere (nextup2/whose.js). Nate, 1 January 2027: every page opens with the bills a person leads or follows; the team's is a press, or something somebody chose for themselves.
# The practice copy on its Monday 16 March (?demo=1&as=..), and the live code path against the fake database for what is saved (helpers from nextup2_live.py).
#   python3 tests/nextup2_whose.py [base] [--only=name,name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, pathlib, re, json
from urllib.parse import urlparse
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
exec((HERE / 'nextup2_live.py').read_text().split('\nPAIR = ')[0])      # Page, ok and the fake database; its tests are not run
T = {}
def test(f): T[f.__name__] = f; return f
LISTS = ('bills', 'bills/issues', 'bills/testimony', 'week', 'ahead', 'legislators', 'committees')      # Big Picture has a test of its own; what it opens with is asked of whose.js here
ALL = ('picture', 'bills', 'issues', 'testimony', 'week', 'ahead', 'legislators', 'committees')
WHO = ('KR', 'JN', 'JS', 'KV', 'SY', 'LR', 'NT')
OURS = ('127.0.0.1', 'localhost', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com')
view = lambda v: f"#v-{v.replace('/', '-')}"

class Practice:
    def __init__(s, p, who, at='#bills', w=1440, h=900):
        s.b = p.chromium.launch(); s.w = w; phone = w < 1000; s.c = s.b.new_context(viewport={'width': w, 'height': h}, has_touch=phone, is_mobile=phone); s.c.route('**/*', lambda r: r.continue_() if urlparse(r.request.url).hostname in OURS else r.abort())
        s.errs = []; s.pg = s.c.new_page(); s.pg.set_default_timeout(15000); s.pg.on('pageerror', lambda e: s.errs.append(str(e))); s.open(who, at)
    def open(s, who, at='#bills'):
        """another visit: the page is opened anew, in the same browser"""
        s.pg.goto('about:blank'); s.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}{at}'); s.ready()
    def ready(s): s.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=60000)
    def js(s, x, a=None): return s.pg.evaluate(x, a)
    def until(s, x, a=None, what=''):
        try: s.pg.wait_for_function(x, arg=a, timeout=15000); return True
        except Exception: ok(False, what or x, s.js("() => location.hash + ' ' + (document.querySelector('.view:not([hidden]) h1')?.textContent || '')")); return False
    def press(s, sel):
        """a press once the page takes presses again: after a save or an Undo it rests for a moment, so that a double press cannot do two things"""
        s.until('() => !window.__nextup.APP.resting()', what='the page rests no longer'); s.pg.locator(sel).first.click()
    def go(s, v):
        s.js("h => { location.hash = h; }", '#' + v); s.until("([s, v]) => window.__nextup.APP.at.v === v && document.querySelector(s + ' .li-who') && !document.querySelector(s).hidden", [view(v.split('?')[0]), v.split('?')[0]], f'{v} opens')
    def on(s, v): return s.js("s => document.querySelector(s + ' .li-who [aria-pressed=true]')?.textContent.replace(/ ?\\d+$/, '') || document.querySelector(s + ' .li-who')?.textContent.trim() || ''", view(v))
    def quiet(s, v): return s.js("s => document.querySelector(s + ' .whose-always')?.textContent || ''", view(v))
    def everyone(s, v): s.press(f"{view(v)} .li-who button[data-a=all]"); s.until("s => document.querySelector(s + ' .li-who button[data-a=all]')?.getAttribute('aria-pressed') === 'true'", view(v), f'{v}: everyone’s is shown')
    def yours(s, v): s.press(f"{view(v)} .li-who button[data-a=me]"); s.until("s => document.querySelector(s + ' .li-who button[data-a=me]')?.getAttribute('aria-pressed') === 'true'", view(v), f'{v}: yours is shown')
    def own(s): return s.js("async () => (await import('/nextup2/data2.js')).own('own_views') ?? null")
    def opens(s): return s.js("async l => { const W = await import('/nextup2/whose.js'); return l.map(W.opensWith); }", list(ALL))
    def shot(s, name):
        if SHOTS: s.pg.screenshot(path=f'{SHOTS}/{name}-{s.w}.png')
    def done(s, tag): ok(not s.errs, f'{tag}: no script error', s.errs[:3]); s.b.close()

@test
def yours_first(p):
    """every page with the switch opens with one's own, for everybody, and never silently with everybody's"""
    for who in WHO:
        t = Practice(p, who, '#next-up'); ok(t.own() is None, f'{who}: nothing was chosen yet', t.own()); helps = t.js("async () => { const d = (await import('/nextup2/list.js')).LIST.def('bills'); return !!d.offers('coalitions'); }"); own = t.js("async () => (await import('/nextup2/count.js')).ours('me').length"); first = 'Your coalitions' if helps and not own else 'Yours'
        said = []
        for v in LISTS:
            t.go(v); a, n, h = t.on(v), t.quiet(v), t.js("s => document.querySelector(s + ' h1').textContent", view(v)); said.append([v, a, h])
            ok(a == (first if v in ('bills', 'week') else 'Yours') and not n and 'veryone' not in h and not re.match(r'All \d', h), f'{who}, {v}: opens with {first if v in ("bills", "week") else "Yours"}, and no second button stands there', [a, n, h])
        ok(t.opens()[0] == ('coalitions' if first != 'Yours' else 'me'), f'{who}: Big Picture is told the same', t.opens())
        if not own and not helps:
            for v in LISTS:
                t.go(v); e = t.js("s => document.querySelector(s).textContent.replace(/\\s+/g, ' ')", view(v))
                if v in ('week', 'bills/testimony') and 'lead or follow no bills' not in e: ok(re.search(r'Your (1|testimony)', e), f'{who}, {v}: the work they do have stands there', e[:200]); continue
                ok('You lead or follow no bills yet' in e and 'See everyone’s' in e and ('Find bills to follow' in e or v == 'bills'), f'{who}, {v}: nothing of their own is said in a sentence, with the ways on', e[:300]); t.shot(f'none-{who}-{v.replace("/", "-")}')
            t.go('committees'); t.pg.get_by_text('See everyone’s').locator('visible=true').first.click(); t.until("() => document.querySelector('#v-committees .li-who [data-a=all]').getAttribute('aria-pressed') === 'true'", what=f'{who}: See everyone’s does that'); ok(t.js("() => document.querySelectorAll('#v-committees .li-r').length") > 5, f'{who}: and there they are')
        t.done(who)

@test
def whose_bills(p):
    """your bills are the ones you lead or follow, and nothing else: on every page, and in Help"""
    for who in WHO:
        t = Practice(p, who); r = t.js("""async () => { const M = window.__nextup.M, L = await import('/nextup2/list.js'), C = await import('/nextup2/count.js'), me = M.meId(), y = M.state().year, { S } = await import('/staff6/data.js');
          const leads = b => (S.assignments[b.id] || []).includes(me), follows = b => S.follows.has(b.id), own = b => leads(b) || follows(b), keys = l => l.map(b => b.number).sort();
          const all = M.bills().filter(b => b.year === y), list = L.rows('bills', { who: 'me', also: 'watch,stopped,muted' });
          const coming = M.coming('mine'), asked = coming.days.flatMap(d => d.ask.map(x => x.bill || x)).map(b => b.number || b);
          return { rule: all.filter(b => M.yoursBill(b) !== own(b)).map(b => b.number), list: keys(list.map(x => x.b || x)).filter(n => !own(M.bill(n))), count: C.ours('me').filter(b => !own(b)).length, left: C.ours().filter(b => own(b) && !C.muted(b) && !C.ours('me').includes(b)).map(b => b.number), n: C.ours('me').length, jobs: [...new Set(M.mine(M.me()).map(j => j.bill))].filter(n => !own(M.bill(n))) }; }""")
        ok(not r['rule'] and not r['list'] and not r['count'] and not r['left'], f'{who}: {r["n"]} bills, exactly those led or followed', r)
        if r['jobs']:
            n = r['jobs'][0]; t.go('bills?who=me'); ok(not t.js("n => [...document.querySelectorAll('#v-bills .li-r')].some(e => e.dataset.key === n)", n), f'{who}: {n}, where they only have work, is not among their bills')
            s = t.js("n => window.__nextup.M.mine(window.__nextup.M.me()).some(j => j.bill === n)", n); ok(s, f'{who}: the work on it is still with them')
            fol = t.js("""async n => { const M = window.__nextup.M, { S } = await import('/staff6/data.js'), C = await import('/nextup2/count.js'), b = M.bill(n), was = C.ours('me').length; S.follows.add(b.id); M.refresh('own'); await new Promise(r => setTimeout(r, 50)); return [was, C.ours('me').length, M.yoursBill(M.bill(n)), M.state().year === b.year && C.ours().some(x => x.number === n)]; }""", n)
            ok(fol[2] and (fol[1] == fol[0] + 1 or not fol[3]), f'{who}: followed, it is theirs', fol)
        t.done(who)
    t = Practice(p, 'KR', '#me/help'); t.pg.get_by_text('What counts as yours').locator('visible=true').first.click(); t.until("() => /A bill is yours when/.test(document.querySelector('.view:not([hidden])').innerText + document.querySelector('#leaf').innerText)", what='Help: What counts as yours opens'); ok('A bill is yours when you lead it or follow it, and only then' in ' '.join(t.js("() => document.querySelector('.view:not([hidden])').innerText + document.querySelector('#leaf').innerText").split()), 'Help says the same'); t.done('Help')

@test
def one_visit(p):
    """Everyone holds while one is here, on that page alone, and not the next time. An address that says whose shows exactly that"""
    t = Practice(p, 'KR')
    for v in LISTS:
        t.go(v); t.everyone(v); t.js("h => { location.hash = h; }", '#me'); t.until("() => window.__nextup.APP.at.v === 'me'"); t.go(v); ok(t.on(v) == 'Everyone', f'{v}: still everyone’s, come back to it', t.on(v)); ok(t.quiet(v) == 'Always open with everyone’s', f'{v}: and the quiet button offers to keep it', t.quiet(v))
    ok(t.own() is None, 'looking is not choosing: nothing is kept', t.own())
    for v in LISTS: t.open('KR', '#' + v); t.go(v); ok(t.on(v) == 'Yours', f'{v}: the next visit opens with yours', t.on(v))
    # looked through everybody's with a filter on: that filter goes with everybody's
    t.go('bills'); t.everyone('bills'); t.pg.locator('#v-bills .li-chip', has_text='Need one').click(); t.until("() => /hearing=need/.test(location.hash)"); t.open('KR'); h = t.js("() => document.querySelector('#li-title').textContent"); ok(h.startswith('Your 30 bills') and t.on('bills') == 'Yours', 'a filter asked of everybody’s does not come back on yours', h)
    for a, want in (('bills?who=all&hearing=need', 'Everyone'), ('bills?who=me', 'Yours'), ('ahead?who=all', 'Everyone'), ('week?who=all', 'Everyone'), ('legislators?who=all', 'Everyone')):
        v = a.split('?')[0]; t.open('KR', '#' + a); t.go(a); ok(t.on(v) == want, f'#{a} shows {want}', t.on(v)); t.js("() => { location.hash = '#me'; }"); t.until("() => window.__nextup.APP.at.v === 'me'"); t.go(v); ok(t.on(v) == 'Yours', f'{v}: and by itself it still opens with yours', t.on(v))
    # a search on the page goes through everybody's, and asks nobody to keep that
    t.open('JN', '#legislators'); t.go('legislators'); t.pg.locator('#v-legislators .people-find input, #v-legislators input').first.press_sequentially('chang', delay=20); t.until("() => document.querySelectorAll('#v-legislators .li-r').length > 0", what='a search finds somebody on an empty page'); ok(not t.quiet('legislators'), 'and no button to always open so'); t.done('one visit')

@test
def always(p):
    """one press keeps it for that page, Undo takes it back, the other way round is there when one looks at yours, and it is there after a reload"""
    for who, w, h in (('KR', 1440, 900), ('JN', 390, 844)):
        t = Practice(p, who, '#bills', w, h)
        for v in ('bills', 'ahead', 'week', 'legislators'):
            q = v.split('/')[-1]; tag = f'{who} {w}, {v}'; t.go(v); t.everyone(v); before = t.own(); t.press(f'{view(v)} .whose-always'); t.until("s => !document.querySelector(s + ' .whose-always')", view(v), f'{tag}: the button goes with its press')
            ok((t.own() or {}).get('opens', {}).get(q) == 'all' and t.on(v) == 'Everyone', f'{tag}: kept, for this page', t.own()); ok(re.search(r'opens with everyone’s from now on', t.pg.inner_text('#undo')) is not None, f'{tag}: it says so, with an Undo', t.pg.inner_text('#undo'))
            t.press('#undo [data-do=undo]'); t.until("async b => { const o = (await import('/nextup2/data2.js')).own('own_views') ?? null; return JSON.stringify(o?.opens || {}) === JSON.stringify(b?.opens || {}); }", before, f'{tag}: Undo takes it back')
            t.go(v); t.until("s => document.querySelector(s + ' .whose-always')", view(v), f'{tag}: and the button is back'); t.press(f'{view(v)} .whose-always'); t.until("s => !document.querySelector(s + ' .whose-always')", view(v)); t.shot(f'always-{who}-{v}')
        t.pg.reload(); t.ready()
        for v in ('bills', 'ahead', 'week', 'legislators'): t.js("() => { location.hash = '#me'; }"); t.until("() => window.__nextup.APP.at.v === 'me'"); t.go(v); ok(t.on(v) == 'Everyone' and not t.quiet(v), f'{who} {w}, {v}: everyone’s after a reload, and nothing more is asked', [t.on(v), t.quiet(v)])
        t.go('committees'); ok(t.on('committees') == 'Yours', f'{who} {w}: a page that was not chosen still opens with yours', t.on('committees'))
        t.go('bills'); t.yours('bills'); ok(t.quiet('bills') == 'Always open with yours', f'{who} {w}: looking at yours, the way back stands there', t.quiet('bills')); t.press('#v-bills .whose-always'); t.until("() => !document.querySelector('#v-bills .whose-always')"); ok('bills' not in t.own()['opens'], f'{who} {w}: as it was, and nothing is kept for it', t.own()); t.done(f'always {who}')

@test
def my_views(p):
    """the panel: every page in one press, or one by one; the same as the button; Undo; found in the search"""
    for who, w, h in (('JS', 1440, 900), ('SY', 390, 844)):
        t = Practice(p, who, '#committees', w, h); kind = t.js("async () => !!(await import('/nextup2/list.js')).LIST.def('bills').offers('coalitions')"); usual = t.opens()
        t.js("() => window.__nextup.APP.leaf('my-views')"); t.until("() => document.querySelector('#leaf .whose')"); t.shot(f'my-views-{who}'); marks = lambda: t.js("() => [...document.querySelectorAll('#leaf .whose li [aria-pressed=true]')].map(e => e.dataset.b)"); press = lambda a, b: t.press(f'#leaf .whose [data-do=whose-set][data-a="{a}"][data-b="{b}"]')
        ok(marks() == usual, f'{who}: each page stands on what it opens with', [marks(), usual]); three = t.js("() => [...document.querySelectorAll('#leaf .whose li')].filter(e => e.querySelectorAll('button').length === 3).length"); ok(three == (3 if kind else 0), f'{who}: coalitions are a choice on Big Picture, Bills and Week, for who helps one', three)
        press('every', 'all'); t.until("() => document.querySelectorAll('#leaf .whose li [data-b=all][aria-pressed=true]').length === 8", what=f'{who}: one press, all eight pages'); ok(t.opens() == ['all'] * 8 and t.js("() => !!document.activeElement.closest('#leaf .whose')"), f'{who}: kept, and the keyboard stays where it was', t.own())
        t.press('#undo [data-do=undo], #leaf [data-do=undo]'); t.until("n => document.querySelectorAll('#leaf .whose li [data-b=all][aria-pressed=true]').length === n", usual.count('all'), f'{who}: one Undo takes all of it back'); ok(t.opens() == usual, f'{who}: as it was', t.opens())
        press('week', 'all'); t.until("() => document.querySelector('#leaf .whose [data-a=week][data-b=all]').getAttribute('aria-pressed') === 'true'"); ok(t.own()['opens'] == {'week': 'all'} and not t.js("() => document.querySelector('#leaf .whose .u-chip[aria-pressed=true]')"), f'{who}: one page alone; then neither of the two on top is pressed', t.own())
        t.pg.keyboard.press('Escape'); t.go('week'); ok(t.on('week') == 'Everyone', f'{who}: the page opens so at once', t.on('week')); t.js("() => window.__nextup.APP.leaf('my-views')"); t.until("() => document.querySelector('#leaf .whose')"); press('every', 'me'); t.until("n => document.querySelectorAll('#leaf .whose li [data-b=all][aria-pressed=true]').length === n", usual.count('all')); ok(t.opens() == usual, f'{who}: Your bills, for every page', t.opens()); t.done(f'my views {who}')
    t = Practice(p, 'KR'); l = t.js("async () => (await import('/nextup2/find.js')).find('my views').flatMap(x => x.rows || x.items || [x]).map(x => x.id || x.title)") if t.js("async () => typeof (await import('/nextup2/find.js')).find === 'function'") else None
    t.pg.keyboard.press('/'); t.pg.keyboard.type('my views', delay=20); t.until("() => /My views/.test(document.body.innerText)", what='My views is found by its name'); t.pg.get_by_text('My views', exact=True).locator('visible=true').first.click(); t.until("() => document.querySelector('#leaf .whose')", what='and it opens'); t.done('found')

@test
def saved(p):
    """live: one press is one write to the person's own settings, under own_views alone; the other app's saved lists and every other setting stay as they are, and so does what else own_views holds"""
    VIEWS = [{'id': 'v1', 'name': 'Mine, no hearing', 'f': {'scope': 'mine'}}]; WAS = {'views': VIEWS, 'palette': 'sea', 'own_views': {'picture': {'who': 'me', 'order': ['a', 'b']}}}
    def setup(rec): rec.me['prefs'] = json.loads(json.dumps(WAS))
    t = Page(p, march=True, setup=setup, at='#bills'); pg = t.pg; writes = lambda: [w for w in t.rec.writes if w['path'] == '/rest/v1/advocates' and 'prefs' in (w.get('body') or {})]
    def settle(x, a=None):
        try: pg.wait_for_function(x, arg=a, timeout=20000)
        except Exception: ok(False, f'waited for {x[:80]}', t.said())
    click = lambda sel: (settle('() => !window.__nextup.APP.resting()'), pg.locator(sel).first.click())
    settle("() => document.querySelector('#v-bills .li-who [data-a=all]')"); click('#v-bills .li-who [data-a=all]'); settle("() => document.querySelector('#v-bills .whose-always')"); ok(not writes(), 'looking writes nothing', writes())
    click('#v-bills .whose-always'); settle("() => !document.querySelector('#v-bills .whose-always') && !document.querySelector('#undo').hidden"); w = writes(); ok(len(w) == 1 and w[0]['body']['prefs'] == {**WAS, 'own_views': {**WAS['own_views'], 'opens': {'bills': 'all'}}} and list(w[0]['body']) == ['prefs'], 'one write: own_views.opens, and everything else as it was', w)
    ok(w and w[0]['body']['prefs']['views'] == VIEWS, 'the lists saved in the other app are untouched'); click('#undo [data-do=undo]'); settle("() => document.querySelector('#v-bills .whose-always')"); w = writes(); ok(len(w) == 2 and w[1]['body']['prefs'] == WAS and t.rec.me['prefs'] == WAS, 'Undo writes back exactly what was there', w[1:])
    pg.evaluate("() => window.__nextup.APP.leaf('my-views')"); settle("() => document.querySelector('#leaf .whose')"); click('#leaf .whose [data-a=every][data-b=all]'); settle("() => document.querySelectorAll('#leaf .whose li [data-b=all][aria-pressed=true]').length === 8"); w = writes()
    ok(len(w) == 3 and w[2]['body']['prefs'] == {**WAS, 'own_views': {**WAS['own_views'], 'opens': {x: 'all' for x in ALL}}}, 'every page in one write', w[2:]); pg.reload(); settle("() => document.documentElement.dataset.ready === '1'"); pg.evaluate("() => { location.hash = '#committees'; }"); settle("() => document.querySelector('#v-committees .li-who [data-a=all]')?.getAttribute('aria-pressed') === 'true'"); ok(len(writes()) == 3, 'after a reload the page opens as chosen, and that writes nothing', len(writes())); t.done('saved')
    # refused: said, and nothing is different
    t = Page(p, march=True, setup=setup, at='#bills'); pg = t.pg; settle("() => document.querySelector('#v-bills .li-who [data-a=all]')"); pg.locator('#v-bills .li-who [data-a=all]').click(); settle("() => document.querySelector('#v-bills .whose-always')"); pg.route('**/rest/v1/advocates*', lambda r: r.fulfill(status=500, headers=fake_supa.CORS, content_type='application/json', body='{"message":"no answer"}') if r.request.method == 'PATCH' else r.fallback())
    click('#v-bills .whose-always'); settle("() => !document.querySelector('#undo').hidden"); pg.wait_for_function("async () => !((await import('/nextup2/data2.js')).own('own_views')?.opens)", timeout=15000); ok('opens with' not in t.said() and pg.locator('#v-bills .whose-always').count() == 1, 'a save that fails is said, and the button is still there', t.said()); t.done('refused', allow=('500', 'Failed to load', 'no answer'))

@test
def first_page(p):
    """Next Up lists no work of the whole team for anybody, an admin included, and no page's code knows a person's name"""
    t = Practice(p, 'NT', '#next-up'); s = ' '.join(t.js("() => document.querySelector('#v-next-up').innerText").split()); n = t.js("() => { const M = window.__nextup.M; return [M.nextUp().length, M.nextUp().every(j => j.ids.includes(M.meId()))]; }"); ok(n[1], 'an admin’s jobs are the admin’s', n); rows = t.js("() => [...document.querySelectorAll('#v-next-up .nx-one, #v-next-up .nx-side [data-j]')].length"); ok(rows <= 3, 'and the page is no list of the team’s', [rows, s[:300]]); t.shot('next-up-NT'); t.done('first page')
    code = (HERE.parent / 'nextup2/whose.js').read_text(); ok(not re.search(r'\b(Jess|Jaylen|Kris|Nate|Kevin|Patti|James|Saya|Lauren)\b', re.sub(r'//.*|/\*[\s\S]*?\*/', '', code)), 'whose.js names nobody')

with sync_playwright() as p:
    for name, f in T.items():
        if ONLY and name not in ONLY.split(','): continue
        print('--', name, flush=True)
        try: f(p)
        except Exception as e: ok(False, f'{name} ran to the end', repr(e))
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
