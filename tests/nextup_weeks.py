# The practice weeks in the browser (R-440): the week starts, moves on, keeps what people did; the plain practice copy is as it was; two people on one shared record.
#   python3 tests/nextup_weeks.py [--only=week,mates,shared,newbills]        the parts can run side by side. It starts its own server (tools/practice_share.mjs) on a free port. The data itself: node tests/nextup_weeks_test.mjs
# It covers nextup-weeks.html, nextup/weeks.js, nextup/world.js, nextup/mates.js, nextup/surprises.js, nextup/weeks.css and demo/weeks.json (tools/tests_for.mjs reads this line).
import json, os, socket, subprocess, sys, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); s = socket.socket(); s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]; s.close(); B = f'http://127.0.0.1:{PORT}/'; res = []
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  {str(note)[:600]}' if not c else ''), flush=True)
READY = "document.documentElement.dataset.ready === '1' && !document.documentElement.dataset.moving && !!window.__nextup?.M?.me()"; M = 'window.__nextup.M'
def post(p, x): return json.load(urllib.request.urlopen(urllib.request.Request(B + p, json.dumps(x).encode(), {'content-type': 'application/json'})))
errs = []; ONLY = [x for a in sys.argv[1:] if a.startswith('--only=') for x in a[7:].split(',')]
def page(b, **k):
    pg = b.new_context(viewport={'width': 1280, 'height': 800}, **k).new_page(); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append(str(e))); return pg
def go(pg, u): pg.goto(B + u); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(300)
def on(pg, words): pg.evaluate('window.old = 1'); pg.click(f'#wk button:has-text("{words}")'); pg.wait_for_function('!window.old && ' + READY, timeout=20000); pg.wait_for_timeout(300)
clock = lambda pg: pg.evaluate("[document.querySelector('#wk b').innerText, new Date().toLocaleString('sv', { timeZone: 'Pacific/Honolulu' }).slice(0, 13)]")
PRINT = f"JSON.stringify([new Date().toISOString().slice(0, 16), {M}.bills().map(b => [b.number, b.stage, b.code, b.position, b.leads, b.name]), {M}.hearings().map(h => [h.id, h.bills, h.cancelled]), {M}.state().jobs.map(j => [j.id, j.kind, j.bill, j.ids, j.cap && Math.round(j.cap)]), document.querySelector('#page').innerText.replace(/\\d+ minutes?/g, '')])"
SEND = f"(() => {{ const j = {M}.nextUp().find(j => j.kind === 'write' && j.d); return j && [j.id, j.bill, j.d.id]; }})()"
STATUS = "id => import('/staff6/data.js').then(({ S }) => (Object.values(S.drafts).flat().find(d => d.id === id) || {}).status)"
def send(pg):
    """write testimony the way a person does: open it in Next Up, press the button that sends it on"""
    j = pg.evaluate(SEND); pg.evaluate(f"id => window.__nextup.APP.go('next-up', id)", j[0]); pg.wait_for_timeout(600); pg.locator('#v-next-up button:has-text("Send to")').first.click(); pg.wait_for_timeout(1600); return j
def week(b):
    fresh = page(b); go(fresh, 'nextup.html?demo=1&as=KR'); before = fresh.evaluate(PRINT); ok(before[2:18] == '2026-03-16T19:00' and not fresh.locator('#wk').count(), 'the plain practice copy opens on Mon 16 March, 9 AM, without the week line', before[:40])
    pg = page(b); pg.goto(B + 'nextup-weeks.html'); pg.wait_for_selector('.wk-pick form'); ok(pg.locator('.wk-pick input[name=week]').count() == 3, 'without a week: a page with the three weeks')
    for w, d in (('2026-01-26', 'Mon 26 Jan'), ('2026-02-09', 'Mon 9 Feb'), ('2026-03-02', 'Mon 2 Mar')): go(pg, f'nextup-weeks.html?week={w}&as=LR'); c = clock(pg); ok(c[0].startswith(d) and c[0].endswith('9 AM') and c[1] == f'{w} 09', f'{w}: starts on its Monday at 9', c)
    ok('demo=1' in pg.url, 'it is always the practice copy, also when the address does not say so', pg.url)
    # one person, one tab
    go(pg, 'nextup-weeks.html?week=2026-02-09&as=LR&mates=0'); j = send(pg); ok(pg.evaluate(STATUS, j[2]) == 'review', 'Lauren sends testimony on', j); on(pg, 'Go to noon'); c = clock(pg); ok(c[1] == '2026-02-09 12' and pg.evaluate(STATUS, j[2]) == 'review', 'at noon it is still sent', c); on(pg, 'Next day'); c = clock(pg); ok(c[1] == '2026-02-10 09' and pg.evaluate(STATUS, j[2]) == 'review', 'and on the next day', c)
    pg.reload(); pg.wait_for_function(READY); ok(clock(pg)[1] == '2026-02-10 09' and pg.evaluate(STATUS, j[2]) == 'review', 'and after a reload'); go(pg, 'nextup-weeks.html?demo=1&as=KR&mates=0'); ok(clock(pg)[1] == '2026-02-10 09' and any(x == j[2] for x in pg.evaluate(f"{M}.nextUp().filter(j => j.kind === 'approve').map(j => j.d.id)")), 'as Kris, in the same week, it waits for a yes')
    future = pg.evaluate("import('/staff6/data.js').then(({ S }) => { const n = Date.now(); return [S.hearings.filter(h => Date.parse(h.notice_posted_at) > n).length, S.recentEvents.filter(e => Date.parse(e.occurred_at) > n).length, S.bills.filter(b => b.last_action_date > '2026-02-10').length]; })"); ok(future == [0, 0, 0], 'the page holds nothing from later', future)
    go(pg, 'nextup.html?demo=1&as=KR'); after = pg.evaluate(PRINT); ok(after == before, 'in the same tab the plain practice copy is as it was', [i for i in range(0, min(len(before), len(after))) if before[i] != after[i]][:1]); go(pg, 'nextup-weeks.html?week=2026-02-09&as=LR'); ok(clock(pg)[1] == '2026-02-10 09' and pg.evaluate(STATUS, j[2]) == 'review', 'and the week is where it was left'); pg.click('#me'); pg.wait_for_timeout(400); pg.click('#leaf a:has-text("Choose another practice week")'); pg.wait_for_selector('.wk-goon'); pg.click('.wk-goon'); pg.wait_for_function(READY); ok(clock(pg)[1] == '2026-02-10 09', 'the start page can be reached, and Go on returns to the week', clock(pg))
    pg.evaluate("window.old = 1; window.__nextup.APP.verbs.startover()"); pg.wait_for_function('!window.old && ' + READY); ok(clock(pg)[1] == '2026-02-09 09' and pg.evaluate(STATUS, j[2]) == 'draft', 'Start again: Monday, with nothing done', clock(pg))
    for i in range(4): on(pg, 'Next day')
    on(pg, 'Go to noon'); on(pg, 'Go to 3 PM'); ok(clock(pg)[1] == '2026-02-13 15' and pg.locator('#wk button').all_inner_texts() == ['See how the week went'], 'Friday 3 PM is the last stop: one button, for the summary', clock(pg))
    ph = page(b, has_touch=True, is_mobile=True); ph.set_viewport_size({'width': 360, 'height': 740}); go(ph, 'nextup-weeks.html?week=2026-03-02&as=KR'); r = ph.evaluate("[document.documentElement.scrollWidth, document.querySelector('#wk').offsetHeight, document.querySelector('nav').getBoundingClientRect().bottom <= innerHeight, Math.min(...[...document.querySelectorAll('#wk button')].map(e => e.offsetHeight))]"); ok(r[0] <= 360 and r[1] <= 92 and r[2] and r[3] >= 44, 'phone: one line and who is away, thumb-high buttons, the menu in sight', r)
def mates(b):
    # the teammates the app plays, and what reaches a person from outside
    DID = "JSON.parse(sessionStorage.getItem('weeks_did') || '[]')"; ROWS = "import('/staff6/data.js').then(({ S }) => Object.values(S.drafts).flat().filter(d => d.id.startsWith('wk-')).map(d => { const i = x => (S.advocates.find(a => a.id === x) || {}).initials; return [d.id, d.status, i(d.submitted_by), d.submitted_at, i(d.approved_by), i(d.second_approved_by), i(d.filed_by), (S.assignments[d.bill_id] || []).map(i).join()]; }))"
    def played(week, who, clicks):
        x = page(b); go(x, f'nextup-weeks.html?week={week}&as={who}')
        for w in clicks: on(x, w)
        return x
    one = played('2026-02-09', 'LR', ['Next day']); did, rows = one.evaluate(DID), one.evaluate(ROWS); kinds = {d[2] for d in did}; ok(clock(one)[1] == '2026-02-10 09' and {'write', 'approve', 'second', 'file'} <= kinds and {d[0] for d in did} == {0, 1, 2}, 'alone: the teammates write, approve, look again and file, at every stop on the way', kinds)
    ok(all(d[1] != 'LR' for d in did) and all(r[1] == 'draft' and not r[2] for r in rows if r[7] == 'LR') and one.evaluate(M + '.me()') == 'Lauren', 'and they leave Lauren’s own to Lauren', [r for r in rows if r[7] == 'LR'])
    ok(all(r[2] != r[4] and r[4] != r[5] for r in rows if r[4]) and not [d for d in did if d[2] == 'no'], 'nobody approves their own or looks twice, and nothing they try is refused', [d for d in did if d[2] == 'no'][:3])
    ok(all('2026-02-09T19' <= r[3] < '2026-02-10T03:30' for r in rows if r[3]), 'they work in the day, never at night', [r[3] for r in rows if r[3]][:5]); two = played('2026-02-09', 'LR', ['Next day']); ok(two.evaluate(DID) == did, 'the same week played the same way goes the same way')
    mar = played('2026-03-02', 'KR', []); ok('Nate is away all week' in mar.inner_text('.wk-said'), 'March: in the morning the week line says that Nate is away'); on(mar, 'Go to noon'); ok(not mar.locator('.wk-said').count(), 'and at noon it has nothing more to say'); on(mar, 'Go to 3 PM'); ok('HB 2233' in mar.inner_text('.wk-said') and 'Made up for practice' in mar.inner_text('.wk-said'), 'the lead hears of the bill that turned around'); on(mar, 'Next day'); ok(all(d[1] != 'NT' for d in mar.evaluate(DID)) and all(not r[2] for r in mar.evaluate(ROWS) if r[7] == 'NT'), 'nothing is done in Nate’s name, and his testimony waits', mar.evaluate(DID)[:3])
    jm = played('2026-03-02', 'JM', ['Go to noon', 'Go to 3 PM']); ok(not jm.locator('.wk-said').count(), 'nobody else is told'); on(jm, 'Next day'); ok(any(d[1] == 'KR' and d[2] == 'turned' for d in jm.evaluate(DID)) and jm.evaluate(f"{M}.bill('HB 2233').position") == -1, 'Kris, played, writes it on the bill and changes our side')
def shared(b):
    # two people, one record
    post('practice/t1/new', {'week': '2026-02-09'}); kv, kr = page(b), page(b); go(kv, 'nextup-weeks.html?shared=t1&as=LR'); go(kr, 'nextup-weeks.html?shared=t1&as=KR'); ok(not kv.locator('#wk button').count(), 'shared: nobody moves the day on alone')
    j = send(kv); wait = f"id => {M}.nextUp().some(j => j.kind === 'approve' && j.d.id === id)"
    try: kr.wait_for_function(wait, arg=j[2], timeout=8000); ok(True, 'shared: what Lauren sends is on Kris’s list without a reload')
    except Exception as e: ok(False, 'shared: what Lauren sends is on Kris’s list without a reload', e)
    kr.evaluate("id => window.__nextup.APP.go('next-up', id)", j[0]); kr.wait_for_timeout(600); kr.locator('#v-next-up button:has-text("Approve")').first.click(); kr.wait_for_timeout(3500); st = kr.evaluate(STATUS, j[2]); ok(st in ('second_review', 'approved') and kv.evaluate(STATUS, j[2]) == st, 'and Kris’s yes is on Lauren’s page', [st, kv.evaluate(STATUS, j[2])])
    kv.evaluate('window.old = 1'); post('practice/t1/stop', {'stop': 1}); kv.wait_for_function('!window.old && ' + READY, timeout=15000); kv.wait_for_timeout(500); ok(clock(kv)[1] == '2026-02-09 12' and kv.evaluate(STATUS, j[2]) == st, 'the day moves on for everybody, and it is still approved', clock(kv))
    post('practice/t2/new', {'week': '2026-03-02'}); nt = page(b); go(nt, 'nextup-weeks.html?shared=t2&as=NT'); ok(nt.evaluate(M + '.me()') == 'Nate', 'on a shared record the page of somebody who is away opens too')
    js = page(b); go(js, 'nextup-weeks.html?shared=t1&as=JS'); ok(js.evaluate(STATUS, j[2]) == st, 'somebody who comes later finds it so'); rec = json.load(urllib.request.urlopen(B + 'practice/t1')); ok([s['who'] for s in rec['steps']][:1] == ['Lauren'] and 'Kris' in [s['who'] for s in rec['steps']], 'the record says who did what', [s['who'] for s in rec['steps']])
def newbills(b):
    # a new bill one person puts on the list is on everybody's, at once and after the day moves on; nobody's page takes it off the record
    post('practice/t3/new', {'week': '2026-01-26'}); nt, kr, sy = page(b), page(b), page(b); [go(x, f'nextup-weeks.html?shared=t3&as={w}') for x, w in ((nt, 'NT'), (kr, 'KR'), (sy, 'SY'))]
    LEFT = 'window.__nextup.APP.toSort'; kr.wait_for_function(LEFT + ' > 5'); nt.wait_for_function(LEFT + ' > 2'); was, mine = kr.evaluate(LEFT), nt.evaluate(LEFT); nt.locator('button:has-text("new bills to sort")').first.click(); nt.wait_for_timeout(900)
    for words in ('Monitor it', 'Monitor it', 'Not for us'): nt.locator(f'#leaf button:has-text("{words}")').first.click(); nt.wait_for_timeout(1500)
    rec = lambda: json.load(urllib.request.urlopen(B + 'practice/t3'))['steps']; ids = nt.evaluate("import('/nextup/keep.js').then(m => Object.keys(m.store.added))"); ok(len(ids) == 2, 'Nate monitors two new bills and says no to one', ids)
    HAS = f"ids => ids.filter(i => {M}.bills().some(b => b.id === i && b.position === 'm')).length"; kr.wait_for_timeout(2500); ok(kr.evaluate(HAS, ids) == 2 and sy.evaluate(HAS, ids) == 2, 'they are on Kris’s and Saya’s list without a reload', [kr.evaluate(HAS, ids), sy.evaluate(HAS, ids)])
    ok(kr.evaluate(LEFT) == was, 'Nate sorted bills of his own issues: what Kris has to sort is as it was', [was, kr.evaluate(LEFT)])      # everyone sorts their own (R-440)
    twelve = kr.evaluate("import('/nextup/keep.js').then(m => Object.values(m.store.queue).map(l => l.length))"); ok(sorted(twelve) == sorted([12, mine]), 'each has their own list for the day, a dozen at most, and Nate’s first save leaves Kris’s alone', twelve)
    for x in (nt, kr, sy): x.evaluate('window.old = 1')
    post('practice/t3/stop', {'stop': 1})
    for x in (nt, kr, sy): x.wait_for_function('!window.old && ' + READY, timeout=20000)
    kr.wait_for_timeout(1500); gone = [(s['who'], c['p'][2]) for s in rec() for c in s['changes'] if c.get('gone') and c['p'][1:2] == ['bills'] and len(c['p']) == 3]; ok(not gone, 'the day moves on: nobody’s page takes them off the record', gone[:4]); ok([x.evaluate(HAS, ids) for x in (nt, kr, sy)] == [2, 2, 2], 'and everybody still has them')
srv = subprocess.Popen(['node', os.path.join(ROOT, 'tools', 'practice_share.mjs'), str(PORT), tempfile.mkdtemp()], stdout=subprocess.PIPE); srv.stdout.readline()
try:
    with sync_playwright() as p:
        b = p.chromium.launch(**({'channel': os.environ['CHANNEL']} if os.environ.get('CHANNEL') else {}))
        for f in (week, mates, shared, newbills):
            if not ONLY or f.__name__ in ONLY: f(b)
        ok(not errs, 'no script error', ' | '.join(errs[:4])); b.close()
finally: srv.terminate()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
