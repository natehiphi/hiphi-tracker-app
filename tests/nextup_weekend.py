# The practice weeks' two ends (R-440, step 5): the start page, and how the week went.
#   python3 tests/nextup_weekend.py        it starts its own server (tools/practice_share.mjs) on a free port. SHOTS=<folder> also writes screenshots there.
# It covers nextup-weeks.html, nextup/weeks.js, nextup/summary.js and nextup/weeks.css (tools/tests_for.mjs reads this line).
import json, os, socket, subprocess, tempfile, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); s = socket.socket(); s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]; s.close(); B = f'http://127.0.0.1:{PORT}/'; res = []; SHOTS = os.environ.get('SHOTS')
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  {str(note)[:900]}' if not c else ''), flush=True)
READY = "document.documentElement.dataset.ready === '1' && !document.documentElement.dataset.moving && !!window.__nextup?.M?.me()"
errs = []
def page(b, w=1280, h=800, **k):
    pg = b.new_context(viewport={'width': w, 'height': h}, **k).new_page(); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append(str(e))); return pg
def go(pg, u): pg.goto(B + u); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(300)
def on(pg, words): pg.evaluate('window.old = 1'); pg.click(f'#wk button:has-text("{words}")'); pg.wait_for_function('!window.old && ' + READY, timeout=25000); pg.wait_for_timeout(200)
def start(pg, u): pg.goto(B + u); pg.wait_for_selector('.wk-pick form'); pg.evaluate('document.fonts.ready.then(() => 1)'); pg.wait_for_timeout(200)
def shot(pg, name, full=False):
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, name + '.png'), full_page=full)
wide = lambda pg: pg.evaluate("document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#wk-sum, .wk-pick')].every(e => e.scrollWidth <= e.clientWidth)")
def pure(b):
    # made-up rows: a week of Mon 9 to Fri 13 February; one testimony of each kind
    pg = page(b); start(pg, 'nextup-weeks.html')
    r = pg.evaluate("""async () => { const { tally } = await import('/nextup/summary.js'); const t = s => `2026-02-${s}:00-10:00`, stops = ['09T09', '10T09', '11T09', '12T09', '13T15'].map(s => Date.parse(t(s)));
      const H = (id, at, due, x) => ({ id, scheduled_at: t(at), testimony_deadline: due && t(due), status: 'scheduled', notice_posted_at: t('08T09'), ...x });
      const hearings = [H('a', '11T14', '10T14'), H('b', '11T14', null), H('c', '12T14', '11T14'), H('d', '12T14', '11T14', { status: 'cancelled' }), H('e', '12T14', '11T14', { notice_posted_at: t('12T09') }), H('f', '18T14', '17T14'), H('g', '12T14', '11T14'), H('h', '11T14', '10T14'), H('i', '12T14', '11T14'), H('old', '09T08', '08T08')];
      const D = (id, x) => ({ id, bill_id: id === 'i' ? 'mon' : 'x' + id, committee: 'HLT', hearing_id: id, status: 'draft', ...x });
      const drafts = [D('a', { status: 'filed', filed_at: t('10T10') }), D('b', { status: 'filed', filed_at: t('10T15') }), D('c', { status: 'review', submitted_at: t('10T09') }), D('d'), D('e'), D('f'), D('g', { none: true }), D('h', { status: 'filed', filed_at: t('08T10') }), D('i'), D('old')];
      const bills = Object.fromEntries(drafts.map(d => [d.bill_id, { position: d.id === 'i' ? 'm' : 1, leadIds: d.id === 'e' ? ['kv'] : ['me'] }]));
      const lists = { 0: [['c', 'write', ['me']]], 1: [['c', 'approve', ['kr']], ['a', 'file', ['me']]], 3: [['c', 'late', ['kr']]] };
      return tally({ stops, drafts, hearings, bills, lists, me: 'me' }).rows; }""")
    by = {x['id']: x for x in r}
    ok({k: v['how'] for k, v in by.items()} == {'a': 'ontime', 'b': 'late', 'c': 'missed', 'd': 'off', 'e': 'missed', 'f': 'ahead', 'g': 'none'}, 'made-up rows: on time, late, missed, called off, posted late, ahead, none; filed before the week, only monitored and already over are left out', {k: v['how'] for k, v in by.items()})
    ok(by['b']['due'] == by['b']['at'] - 864e5, 'with no deadline posted it is 24 hours before the hearing', by['b'])
    c = by['c']; ok(c['phase'] == 'approve' and c['on'] == ['kr'] and c['first'] is not None and c['mine'], 'missed: first on your list, and where it lay when the deadline passed', c)
    ok(by['e']['posted'] and not c['posted'] and not by['e']['mine'], 'a hearing posted after its deadline is said so, and a teammate’s testimony is not yours', by['e'])
def startpage(b):
    pg = page(b); start(pg, 'nextup-weeks.html'); r = pg.evaluate("[document.querySelectorAll('h1').length, [...document.querySelectorAll('input[name=week]')].length, [...document.querySelectorAll('input[name=as] + span')].map(e => e.textContent), document.querySelectorAll('input:checked').length, !!document.querySelector('.wk-goon'), document.querySelector('.wk-pick').innerText]")
    ok(r[0] == 1 and r[1] == 3 and len(r[2]) == 12 and r[2][0] == 'James' and 'May' in r[2] and r[3] == 0 and not r[4], 'the start page: three weeks, twelve first names, nothing picked', r[:5])
    ok('app plays your teammates' in r[5] and 'nothing is sent' in r[5].lower() and 'made up' in r[5], 'it says how it works')
    shot(pg, 'start-1280'); pg.click('.wk-pick button'); ok(pg.inner_text('.wk-need') == 'Pick a week and who you are.', 'Start with nothing picked says what is missing')
    pg.click('text=The heaviest week'); nt = pg.locator('input[name=as][value=NT]'); ok(nt.is_disabled() and 'Nate is away all of this week' in pg.inner_text('.wk-away'), 'March: Nate cannot be picked, and it says why')
    pg.click('text=The first big deadline'); ok(not nt.is_disabled() and not pg.locator('.wk-away').is_visible(), 'in another week Nate can'); pg.click('.wk-who >> text=Lauren'); pg.click('.wk-pick button'); pg.wait_for_function(READY, timeout=20000); ok('week=2026-02-09' in pg.url and 'as=LR' in pg.url and pg.evaluate('window.__nextup.M.me()') == 'Lauren', 'pick a week, pick who you are, start', pg.url)
    start(pg, 'nextup-weeks.html'); t = pg.inner_text('.wk-goon'); ok('Go on with the first big deadline' in t and 'Mon 9 Feb, 9 AM, Lauren’s page' in t and pg.locator('.wk-goon + form .wk-main').count() == 0, 'with a week under way, Go on comes first and says where it stands', t); shot(pg, 'start-goon-1280')
    pg.click('.wk-goon'); pg.wait_for_function(READY, timeout=20000); ok(pg.evaluate('window.__nextup.M.me()') == 'Lauren', 'and goes there')
    start(pg, 'nextup-weeks.html?week=2026-03-02'); ok(pg.evaluate("document.querySelector('input[name=week]:checked').value") == '2026-03-02' and pg.locator('input[name=as]:checked').count() == 0, 'an address with a week and no person asks who you are')
    start(pg, 'nextup-weeks.html?week=2026-03-02&as=NT'); ok(pg.locator('input[name=as][value=NT]').is_disabled(), 'an address that asks for Nate in March asks again')
    start(pg, 'nextup-weeks.html?week=2026-02-09&mates=0'); pg.click('.wk-who >> text=Kris'); pg.click('.wk-pick button'); pg.wait_for_function(READY, timeout=20000); ok('mates=0' in pg.url and 'as=KR' in pg.url, 'mates=0 is carried along', pg.url)
    for w, h in ((390, 844), (360, 740), (1280, 800), (1440, 900)):
        x = page(b, w, h, **({'has_touch': True, 'is_mobile': True} if w < 500 else {})); start(x, 'nextup-weeks.html'); low = x.evaluate("Math.min(...[...document.querySelectorAll('.wk-pick label>span, .wk-pick button')].map(e => e.offsetHeight))"); ok(wide(x) and low >= 44, f'{w}x{h}: no sideways scroll, everything thumb-high', low)
        if w == 390: shot(x, 'start-390'); shot(x, 'start-390-full', True)
def summary(b):
    pg = page(b); go(pg, 'nextup-weeks.html?week=2026-02-09&as=KR')
    for i in range(4): on(pg, 'Next day')
    on(pg, 'Go to noon'); on(pg, 'Go to 3 PM')
    lists = pg.evaluate("JSON.parse(sessionStorage.getItem('weeks_lists'))"); ok(sorted(map(int, lists)) == list(range(15)) and len(pg.evaluate("JSON.parse(sessionStorage.getItem('weeks_did'))")) > 20, 'a list was kept for every stop', sorted(lists))
    stamps = pg.evaluate("import('/staff6/data.js').then(({ S }) => Object.values(S.drafts).flat().filter(d => d.id.startsWith('wk-') && d.filed_at).map(d => d.filed_at))"); ok(stamps and all('2026-02-09' <= x[:10] <= '2026-02-14' for x in stamps), 'what was filed carries the practice week’s times', stamps[:4])
    for w, h in ((1280, 800), (390, 844)):      # one week played; the phone is the same page made narrow
        names = str(w); pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(300)
        btn = pg.locator('#wk [data-sum]'); ok(btn.count() == 1 and btn.bounding_box()['height'] >= (44 if w < 500 else 36), f'{names}: the last stop has the button'); shot(pg, f'last-stop-{names}'); btn.click(); pg.wait_for_selector('#wk-sum h1')
        r = pg.evaluate("[document.activeElement.tagName, [...document.querySelectorAll('h1')].filter(e => e.checkVisibility({ visibilityProperty: true })).length, document.querySelector('#page').inert, document.querySelector('#wk-sum').innerText]"); t = r[3]
        ok(r[0] == 'H1' and r[1] == 1 and r[2], f'{names}: it opens with the focus on its one heading', r[:3]); ok(all(x in t for x in ('How the week went', 'Kris’s page', 'The whole team', 'Still ahead', 'went in on time')) and '&' not in t, f'{names}: what it says', t)
        ok(wide(pg), f'{names}: no sideways scroll'); shot(pg, f'summary-{names}')
        pg.keyboard.press('Escape'); pg.wait_for_selector('#wk-sum', state='detached'); ok(pg.evaluate("document.activeElement.hasAttribute('data-sum') && !document.querySelector('#page').inert"), f'{names}: Escape goes back, with the focus on the button')
        btn.click(); pg.wait_for_selector('#wk-sum'); pg.go_back(); pg.wait_for_selector('#wk-sum', state='detached'); ok(True, f'{names}: so does Back'); btn.click(); pg.wait_for_selector('#wk-sum'); pg.click('#wk-sum [data-back]'); pg.wait_for_selector('#wk-sum', state='detached'); ok(True, f'{names}: and its own button')
        # every kind of row, on the real page: some of the week's own testimony is set to each
        kinds = pg.evaluate("""async () => { const [{ S }, { tally }] = await Promise.all([import('/staff6/data.js'), import('/nextup/summary.js')]), M = window.__nextup.M, me = S.me.id, H = window.HIPHI_WEEK.hearings, st = window.HIPHI_WEEK.stops;
          const mine = new Set(M.state().bills.filter(b => b.leadIds.includes(me)).map(b => b.id)), l = Object.values(S.drafts).flat().filter(d => d.id.startsWith('wk-') && mine.has(d.bill_id)).map(d => [d, H.find(h => h.id === d.hearing_id)]).filter(([, h]) => h && h.status !== 'cancelled' && Date.parse(h.scheduled_at) - 864e5 > st[1] && Date.parse(h.scheduled_at) - 864e5 < st.at(-1));
          const set = (p, status, filed) => Object.assign(p[0], { status, filed_at: filed, filed_by: filed && me, submitted_at: null, approved_at: null }), due = p => Date.parse(p[1].testimony_deadline || p[1].scheduled_at) - (p[1].testimony_deadline ? 0 : 864e5), iso = t => new Date(t).toISOString();
          if (l.length < 4) return l.length; set(l[0], 'filed', iso(due(l[0]) - 36e5)); set(l[1], 'filed', iso(due(l[1]) + 36e5)); set(l[2], 'draft', null); l[3][1].status = 'cancelled'; set(l[3], 'draft', null); return l.length; }""")
        btn.click(); pg.wait_for_selector('#wk-sum h1'); got = pg.evaluate("[...new Set([...document.querySelectorAll('#wk-sum li')].map(e => e.dataset.how))]"); t = pg.inner_text('#wk-sum')
        ok({'ontime', 'late', 'missed', 'off'} <= set(got), f'{names}: rows on time, late, missed and called off', [kinds, got]); ok(('It was not written yet' in t or 'It was not approved yet' in t or 'It still needed' in t or 'It was approved, and not filed' in t) and ('You first saw it' in t or 'never on your list' in t) and 'due this week' in t and 'The hearing was called off.' in t, f'{names}: late and missed say when it was on your screen and whose list it lay on')
        ok(wide(pg), f'{names}: no sideways scroll with the rows'); shot(pg, f'summary-rows-{names}')
        if SHOTS: pg.set_viewport_size({'width': w, 'height': min(7000, pg.evaluate("document.querySelector('#wk-sum').scrollHeight"))}); pg.wait_for_timeout(300); shot(pg, f'summary-rows-{names}-full'); pg.set_viewport_size({'width': w, 'height': h})
        if w > 500: pg.click('#wk-sum [data-back]'); pg.wait_for_selector('#wk-sum', state='detached')
    pg.click('#wk-sum [data-another]'); pg.wait_for_selector('.wk-pick form'); ok(pg.locator('.wk-goon').count() == 1 and pg.evaluate("document.querySelector('input[name=as]:checked').value") == 'KR', 'Play another week: the start page, with you picked')
    pg.click('.wk-goon'); pg.wait_for_function(READY, timeout=20000); pg.click('#wk [data-sum]'); pg.wait_for_selector('#wk-sum h1'); pg.evaluate('window.old = 1'); pg.click('#wk-sum [data-again]'); pg.wait_for_function('!window.old && ' + READY, timeout=20000); ok(pg.inner_text('#wk b').startswith('Mon 9 Feb') and not pg.evaluate("sessionStorage.getItem('weeks_did')"), 'Play this week again: Monday, with a clean record', pg.inner_text('#wk b'))
srv = subprocess.Popen(['node', os.path.join(ROOT, 'tools', 'practice_share.mjs'), str(PORT), tempfile.mkdtemp()], stdout=subprocess.PIPE); srv.stdout.readline()
try:
    with sync_playwright() as p:
        b = p.chromium.launch(**({'channel': os.environ['CHANNEL']} if os.environ.get('CHANNEL') else {}))
        pure(b); startpage(b); summary(b)
        ok(not errs, 'no script error', ' | '.join(errs[:4])); b.close()
finally: srv.terminate()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
