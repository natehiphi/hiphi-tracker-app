# The practice weeks in the browser (R-440): the week starts, moves on, keeps what people did; the plain practice copy is as it was; two people on one shared record.
#   python3 tests/nextup_weeks.py [--only=week,mates,shared,newbills,away,rules,pairs,nobody,later,replay,found,asof]        the parts can run side by side. It starts its own server (tools/practice_share.mjs) on a free port. The data itself: node tests/nextup_weeks_test.mjs
# It covers nextup-weeks.html, nextup/weeks.js, nextup/world.js, nextup/mates.js, nextup/surprises.js, nextup/away.js, nextup/awayui.js, nextup/weeks.css and demo/weeks.json (tools/tests_for.mjs reads this line).
import json, os, signal, socket, subprocess, sys, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); s = socket.socket(); s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]; s.close(); B = f'http://127.0.0.1:{PORT}/'; res = []
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  {str(note)[:600]}' if not c else ''), flush=True)
READY = "document.documentElement.dataset.ready === '1' && !document.documentElement.dataset.moving && !!window.__nextup?.M?.me()"; M = 'window.__nextup.M'
def post(p, x): return json.load(urllib.request.urlopen(urllib.request.Request(B + p, json.dumps(x).encode(), {'content-type': 'application/json'})))
SHOTS = next((a[8:] for a in sys.argv[1:] if a.startswith('--shots=')), None); errs = []; ONLY = [x for a in sys.argv[1:] if a.startswith('--only=') for x in a[7:].split(',')]
def page(b, **k):
    pg = b.new_context(viewport={'width': 1280, 'height': 800}, **k).new_page(); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append(str(e))); return pg
def go(pg, u): pg.goto(B + u); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(300)
def on(pg, words): pg.evaluate('window.old = 1'); pg.click(f'#wk button:has-text("{words}")'); pg.wait_for_function('!window.old && ' + READY, timeout=20000); pg.wait_for_timeout(300)
clock = lambda pg: pg.evaluate("[document.querySelector('#wk b').innerText, new Date().toLocaleString('sv', { timeZone: 'Pacific/Honolulu' }).slice(0, 13)]")
PRINT = f"JSON.stringify([new Date().toISOString().slice(0, 16), {M}.bills().map(b => [b.number, b.stage, b.code, b.position, b.leads, b.name]), {M}.hearings().map(h => [h.id, h.bills, h.cancelled]), {M}.state().jobs.map(j => [j.id, j.kind, j.bill, j.ids, j.cap && Math.round(j.cap)]), document.querySelector('#page').innerText.replace(/\\d+ minutes?/g, '')])"
SEND = f"(() => {{ const j = {M}.nextUp().find(j => j.kind === 'write' && j.d); return j && [j.id, j.bill, j.d.id]; }})()"
STATUS = "id => import('/staff6/data.js').then(({ S }) => (Object.values(S.drafts).flat().find(d => d.id === id) || {}).status)"
# A laptop's margin has a short card for what is told (R-440): all of it, and its OK, are in the panel the card opens. A phone says it where it stands.
def told(pg):
    if not pg.locator('#v-next-up .nx-awayshort').count(): return pg.inner_text('#v-next-up .nx-awaynotes')
    pg.locator('#v-next-up .nx-awayshort').first.click(); pg.wait_for_timeout(900); t = pg.inner_text('#leaf'); pg.keyboard.press('Escape'); pg.wait_for_timeout(600); return t
def read_ok(pg):
    if pg.locator('#v-next-up .nx-awayshort').count(): pg.locator('#v-next-up .nx-awayshort').first.click(); pg.wait_for_timeout(900); pg.click('#leaf button:has-text("OK")', timeout=4000)
    else: pg.click('#v-next-up .nx-awaynotes button:has-text("OK")', timeout=4000)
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
    outage(b)
def outage(b):
    # The record's server goes away for some seconds and comes back: nothing anybody did is lost, nothing is there twice, and the page says which it is. A server of its own, so it can be stopped.
    k = socket.socket(); k.bind(('127.0.0.1', 0)); port = k.getsockname()[1]; k.close(); A = f'http://127.0.0.1:{port}/'; d = tempfile.mkdtemp(); run = []; opened = []; before = len(errs)
    def up():
        x = subprocess.Popen(['node', os.path.join(ROOT, 'tools', 'practice_share.mjs'), str(port), d], stdout=subprocess.PIPE); x.stdout.readline(); run.append(x)
    def down(): run[-1].terminate(); run[-1].wait()
    def send_to(p, x): return json.load(urllib.request.urlopen(urllib.request.Request(A + p, x if isinstance(x, bytes) else json.dumps(x).encode())))
    def steps(): return json.load(urllib.request.urlopen(A + 'practice/o1', timeout=5))['steps']
    def marks(key): return [c['p'][1] for x in steps() for c in x['changes'] if c['p'][0] == key and len(c['p']) > 1]
    def until(f, secs=12):
        end = time.time() + secs
        while time.time() < end:
            if f(): return True
            time.sleep(.25)
        return bool(f())
    def mark(pg, key, *names, size=1):      # as the app writes: the whole thing again with something more in it, of which only the new is sent
        for n in names: pg.evaluate("([k, n, size]) => sessionStorage.setItem(k, JSON.stringify({ ...JSON.parse(sessionStorage.getItem(k) || '{}'), [n]: 'x'.repeat(size) }))", [key, n, size]); pg.wait_for_timeout(150)
    said = lambda pg: ' '.join(pg.locator('#wk .wk-unsent').all_inner_texts())
    def open_as(who):
        pg = page(b); opened.append(pg); pg.goto(A + f'nextup-weeks.html?shared=o1&as={who}'); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(300); return pg
    try:
        up(); send_to('practice/o1/new', {'week': '2026-02-09'}); lr, kr = open_as('LR'), open_as('KR')
        # much work in little time, the server well: every one of them arrives (the browser stopped taking them after 64 KB whose answers were never read)
        big = [f'b{i}' for i in range(8)]; mark(lr, 't_big', *big, size=15000); ok(until(lambda: marks('t_big') == big, 4) and not said(lr), 'shared: eight large sends one after another all arrive', [marks('t_big'), said(lr)])
        down(); j = send(lr); mark(lr, 't_lr', 'one', 'two', 'three'); mark(kr, 't_kr', 'uno', 'dos'); lr.wait_for_timeout(4000)
        ok('Not sent yet' in said(lr) and 'What you sent before is safe' in said(lr) and 'Not sent yet' in said(kr), 'the server gone: each page says what of theirs is not sent', [said(lr), said(kr)])
        if SHOTS:
            for w, h in ((1280, 800), (390, 844)): lr.set_viewport_size({'width': w, 'height': h}); lr.wait_for_timeout(300); lr.screenshot(path=f'{SHOTS}/unsent-{w}.png')
            lr.set_viewport_size({'width': 1280, 'height': 800})
        up(); came = until(lambda: marks('t_lr') == ['one', 'two', 'three'] and marks('t_kr') == ['uno', 'dos'])
        ok(came and until(lambda: not said(lr) and not said(kr), 6), 'the server back: both arrive by themselves, in order and once, and the notices go', [marks('t_lr'), marks('t_kr'), said(lr), said(kr)])
        try: kr.wait_for_function(f"id => {M}.nextUp().some(j => j.kind === 'approve' && j.d.id === id)", arg=j[2], timeout=8000); ok(True, 'and what Lauren sent meanwhile is on Kris’s list')
        except Exception as e: ok(False, 'and what Lauren sent meanwhile is on Kris’s list', e)
        # reloaded before it had gone: it goes then
        down(); mark(lr, 't_re', 'kept'); lr.wait_for_timeout(2500); up(); lr.reload(); lr.wait_for_function(READY, timeout=20000); ok(until(lambda: marks('t_re') == ['kept'], 4), 'a reload does not drop what had not gone', marks('t_re'))
        # the server has it but the page never hears so: sent again, kept once
        lost = []
        def once(route):
            if route.request.method != 'POST' or lost: return route.continue_()
            route.fetch(); lost.append(1); route.abort()
        lr.route('**/practice/o1', once); mark(lr, 't_tw', 'once'); lr.wait_for_timeout(2500); lr.unroute('**/practice/o1'); ok(lost and marks('t_tw') == ['once'] and not said(lr), 'an answer that got lost: the step is there once', [lost, marks('t_tw'), said(lr)])
        # a server that is there and does not answer
        run[-1].send_signal(signal.SIGSTOP); mark(kr, 't_st', 'slow'); kr.wait_for_timeout(9500); t = said(kr); run[-1].send_signal(signal.SIGCONT)
        ok('Not sent yet' in t and until(lambda: marks('t_st') == ['slow'] and not said(kr)) and (kr.wait_for_timeout(2000) or marks('t_st') == ['slow']), 'a server that stops answering is said, and afterwards the step is there once', [t, marks('t_st'), said(kr)])
        try: send_to('practice/o1', {'stop': 99, 'changes': []})
        except urllib.error.HTTPError: pass
        log = os.path.join(d, 'o1.log'); ok(os.path.exists(log) and '400 step' in open(log).read(), 'what the server refuses has its reason in a log beside the record')
    finally:
        for x in run: x.send_signal(signal.SIGCONT)
        for x in opened: x.context.close()      # still open, they went on asking a stopped server, and the errors came after these were cleaned
        for x in run: x.terminate()
        errs[before:] = [e for e in errs[before:] if 'net::ERR_' not in e]      # the browser's own lines about the server that was taken away
def newbills(b):
    # a new bill one person puts on the list is on everybody's, at once and after the day moves on; nobody's page takes it off the record
    post('practice/t3/new', {'week': '2026-01-26'}); nt, kr, sy = page(b), page(b), page(b); [go(x, f'nextup-weeks.html?shared=t3&as={w}') for x, w in ((nt, 'NT'), (kr, 'KR'), (sy, 'SY'))]
    LEFT = 'window.__nextup.APP.toSort'; kr.wait_for_function(LEFT + ' > 5'); nt.wait_for_function(LEFT + ' > 2'); was, mine = kr.evaluate(LEFT), nt.evaluate(LEFT); nt.locator('#v-next-up [data-do=leaf][data-a=sort]:visible').first.click(); nt.wait_for_timeout(900)
    for words in ('Monitor it', 'Monitor it', 'Not for us'): nt.locator(f'#leaf button:has-text("{words}")').first.click(); nt.wait_for_timeout(1500)
    rec = lambda: json.load(urllib.request.urlopen(B + 'practice/t3'))['steps']; ids = nt.evaluate("import('/nextup/keep.js').then(m => Object.keys(m.store.added))"); ok(len(ids) == 2, 'Nate monitors two new bills and says no to one', ids)
    HAS = f"ids => ids.filter(i => {M}.bills().some(b => b.id === i && b.position === 'm')).length"; kr.wait_for_timeout(2500); ok(kr.evaluate(HAS, ids) == 2 and sy.evaluate(HAS, ids) == 2, 'they are on Kris’s and Saya’s list without a reload', [kr.evaluate(HAS, ids), sy.evaluate(HAS, ids)])
    ok(kr.evaluate(LEFT) == was, 'Nate sorted bills of his own issues: what Kris has to sort is as it was', [was, kr.evaluate(LEFT)])      # everyone sorts their own (R-440)
    twelve = kr.evaluate("import('/nextup/keep.js').then(m => Object.values(m.store.queue).map(l => l.length))"); ok(sorted(twelve) == sorted([12, mine]), 'each has their own list for the day, a dozen at most, and Nate’s first save leaves Kris’s alone', twelve)
    for x in (nt, kr, sy): x.evaluate('window.old = 1')
    post('practice/t3/stop', {'stop': 1})
    for x in (nt, kr, sy): x.wait_for_function('!window.old && ' + READY, timeout=20000)
    kr.wait_for_timeout(1500); gone = [(s['who'], c['p'][2]) for s in rec() for c in s['changes'] if c.get('gone') and c['p'][1:2] == ['bills'] and len(c['p']) == 3]; ok(not gone, 'the day moves on: nobody’s page takes them off the record', gone[:4]); ok([x.evaluate(HAS, ids) for x in (nt, kr, sy)] == [2, 2, 2], 'and everybody still has them')
def away(b):
    # "I am away until" (nextup/away.js): the work moves to whom you choose, says for whom, is seen by everybody, and comes back
    post('practice/t4/new', {'week': '2026-02-09'}); lr = page(b); go(lr, 'nextup-weeks.html?shared=t4&as=LR')
    ids = lambda pg, n: pg.evaluate(f"{M}.idOf('{n}')"); LR = ids(lr, 'Lauren')
    OPEN = f"p => {M}.state().jobs.filter(j => !j.done && !j.soon && j.ids.includes(p)).map(j => j.id + '|' + j.kind).sort()"; had = lr.evaluate(OPEN, LR)
    who = lr.evaluate(f"(() => {{ const M = {M}, j = M.nextUp().find(j => j.kind === 'write' && j.d && j.b.leadIds.length === 1); return j && [j.id, j.bill, j.d.id]; }})()"); ok(had and who, 'Lauren has testimony of her own to write', [len(had), who])
    lr.click('#me'); lr.wait_for_timeout(500); lr.click('#leaf button:has-text("I am away until")'); lr.wait_for_timeout(400)
    to = lr.input_value('#away-to'); JS_ID = lr.evaluate(f"{M}.idOf('James')"); lr.select_option('#away-to', JS_ID); lr.wait_for_timeout(500); lr.select_option('#away-until', index=2); lr.wait_for_timeout(500)
    pre = lr.inner_text('#leaf .nx-awaypre'); ok('to James.' in pre and 'testimon' in pre and lr.evaluate(OPEN, LR) == had, 'before the press the page says what goes to whom, and nothing has moved yet', pre)
    lr.screenshot(path=f'{SHOTS}/me-form-1280.png') if SHOTS else None
    lr.click('#leaf button.btn.main:has-text("I am away")'); lr.wait_for_timeout(900); ok(lr.evaluate(OPEN, LR) == [] and 'You are away until' in lr.inner_text('#leaf .nx-awaybox'), 'one press: nothing is with Lauren, and the page says until when', [lr.evaluate(OPEN, LR)[:3]])
    lr.click('#undo button:has-text("Undo")'); lr.wait_for_timeout(900); ok(lr.evaluate(OPEN, LR) == had, 'Undo: it is all with Lauren again', len(lr.evaluate(OPEN, LR)))
    lr.click('#leaf button:has-text("I am away until")'); lr.wait_for_timeout(300); lr.select_option('#away-to', JS_ID); lr.select_option('#away-until', index=2); lr.wait_for_timeout(300); lr.click('#leaf button.btn.main:has-text("I am away")'); lr.wait_for_timeout(900)
    lr.keyboard.press('Escape'); lr.wait_for_timeout(500); ok('You are away until' in lr.inner_text('#v-next-up') and lr.locator('#v-next-up button:has-text("I am back")').count() == 1, 'her own Next Up says she is away, with "I am back"')
    js = page(b); JINI = lr.evaluate(f"{M}.personOf('James').initials"); go(js, f'nextup-weeks.html?shared=t4&as={JINI}'); got = js.evaluate(f"p => {M}.state().jobs.filter(j => !j.done && j.for === p).map(j => [j.bill, j.kind, j.ids])", LR)
    ok(got and any(x[0] == who[1] and JS_ID in x[2] for x in got) and all(LR not in x[2] for x in got), 'on a shared record the work is on James’s page, marked for whom', got[:4])
    note = told(js); ok('Lauren is away until' in note and 'of theirs now' in note, 'and one line says that he has it now', note)
    js.evaluate("id => window.__nextup.APP.go('next-up', id)", who[0]); js.wait_for_timeout(900); t = js.inner_text('#v-next-up .job.open'); ok('For Lauren, back Thursday' in t and who[1] in t, 'the job says for whom and when they are back', t[:300])
    ok('No testimony this time' not in t, '"No testimony this time" stays with the bill’s lead', t[-300:])
    js.screenshot(path=f'{SHOTS}/standin-1280.png') if SHOTS else None
    read_ok(js); js.wait_for_timeout(600); ok(not js.inner_text('#v-next-up .side').count('of theirs now'), 'the line is said once')
    js.locator('#v-next-up .job.open button:has-text("Send to")').first.click(); js.wait_for_timeout(2000); ok(js.evaluate(STATUS, who[2]) == 'review', 'James writes and sends it as Lauren could')
    kr = page(b); go(kr, 'nextup-weeks.html?shared=t4&as=KR'); kr.evaluate("window.__nextup.APP.open('bill', '%s')" % who[1]); kr.wait_for_timeout(900); bill = kr.inner_text('#page'); ok('Lauren is away until' in bill, 'a bill she leads says that she is away', bill[:400])
    kr.screenshot(path=f'{SHOTS}/bill-1280.png') if SHOTS else None
    kr.evaluate("window.__nextup.APP.leaf('team')"); kr.wait_for_timeout(900); team = kr.inner_text('#leaf'); ok('Away until' in team and 'James has their work' in team, 'and so does Team', team[:600]); kr.screenshot(path=f'{SHOTS}/team-1280.png') if SHOTS else None
    lr.wait_for_timeout(2500); lr.click('#v-next-up button:has-text("I am back")'); lr.wait_for_timeout(1200); back = told(lr); ok('While you were away' in back and f'James sent {who[1]} for approval' in back and 'yours again' in back, '"I am back": what was done, in one short list', back)
    now = lr.evaluate(OPEN, LR); ok(now and all(x in had for x in now) and len(now) >= len(had) - 2, 'and what is still open is hers again', [len(had), len(now)]); lr.screenshot(path=f'{SHOTS}/back-1280.png') if SHOTS else None
    read_ok(lr); lr.wait_for_timeout(600); ok('While you were away' not in lr.inner_text('#v-next-up'), 'the list goes once it is read')
    # somebody out without warning, and an approver who is away
    post('practice/t5/new', {'week': '2026-02-09'}); a, c = page(b), page(b); go(a, 'nextup-weeks.html?shared=t5&as=LR'); KR = ids(a, 'Kris'); JS2 = ids(a, 'James'); j = send(a); APPROVES = f"id => {M}.state().jobs.find(j => j.d?.id === id && j.kind === 'approve')?.ids"
    ok(a.evaluate(APPROVES, j[2]) == [KR], 'what Lauren sends waits for Kris', a.evaluate(APPROVES, j[2]))
    NT = ids(a, 'Nate'); out_form(a, 'Kris', JS2); say = a.inner_text('#leaf .nx-awaypre'); ok('James cannot approve testimony, so approvals go to Nate.' in say, 'the form says the approvals go past James, and to whom', say); out_press(a, 'Kris')
    ok(a.evaluate(APPROVES, j[2]) == [NT] and 'Set by you' in a.inner_text('#leaf'), 'a teammate says "Kris is out": the approval does not wait for Kris, and it says who set it', [a.evaluate(APPROVES, j[2])])
    go(c, f'nextup-weeks.html?shared=t5&as={JINI}'); ok(not c.evaluate(f"id => {M}.state().jobs.some(j => j.kind === 'approve' && j.d?.id === id && j.ids.includes({M}.idOf('James')))", j[2]), 'James is not shown a button that would be refused')
    nt = page(b); go(nt, 'nextup-weeks.html?shared=t5&as=NT')
    open_it = lambda: (nt.evaluate("id => window.__nextup.APP.go('next-up', id)", j[2]), nt.wait_for_timeout(900))
    open_it(); nt.locator('#v-next-up .job.open button:has-text("Ask for a change")').click(); nt.wait_for_timeout(500); nt.fill('#nx-words', 'Say who it helps.'); nt.locator('#v-next-up button:has-text("Send back to")').click(); nt.wait_for_timeout(2500); st = nt.evaluate(STATUS, j[2]); ok(st == 'draft', 'the stand-in presses Ask for a change and it takes', st)
    a.keyboard.press('Escape'); a.wait_for_timeout(1500); a.evaluate("id => window.__nextup.APP.go('next-up', id)", j[0]); a.wait_for_timeout(900); a.locator('#v-next-up .job.open button:has-text("Send to")').first.click(); a.wait_for_timeout(2500)
    open_it(); nt.locator('#v-next-up .job.open .acts button:has-text("Approve")').click(); nt.wait_for_timeout(2000); st = nt.evaluate(STATUS, j[2]); ok(st in ('second_review', 'approved'), 'and Approve takes', st)
    wr = c.evaluate(f"(() => {{ const M = {M}, j = M.state().jobs.find(j => !j.done && j.kind === 'write' && j.d && j.ids.includes(M.idOf('James'))); return j && [j.id, M.approver(j)]; }})()"); ok(wr and 'Kris' not in wr[1] and wr[1] != 'James', 'nobody is told to send it to somebody away, or to themself', wr)
    c.evaluate('window.old = 1'); post('practice/t5/stop', {'stop': 3}); c.wait_for_function('!window.old && ' + READY, timeout=20000); ok(c.evaluate(f"import('/nextup/away.js').then(m => m.isAway('{KR}'))") is False, 'on the day Kris is back, with nothing to press', clock(c))
    ph = page(b, has_touch=True, is_mobile=True); ph.set_viewport_size({'width': 390, 'height': 780}); post('practice/t6/new', {'week': '2026-02-09'}); go(ph, 'nextup-weeks.html?shared=t6&as=LR'); ph.click('#me'); ph.wait_for_timeout(500); ph.click('#leaf button:has-text("I am away until")'); ph.wait_for_timeout(500); ph.select_option('#away-to', JS2); ph.wait_for_timeout(500)
    ph.screenshot(path=f'{SHOTS}/me-form-390.png') if SHOTS else None
    ok(ph.evaluate("Math.min(...[...document.querySelectorAll('#leaf .nx-awaybox select, #leaf .nx-awaybox button')].map(e => e.offsetHeight))") >= 44 and ph.evaluate("document.documentElement.scrollWidth") <= 390, 'phone: the form fits and is thumb-high')
    ph.click('#leaf button.btn.main:has-text("I am away")'); ph.wait_for_timeout(900); ph.keyboard.press('Escape'); ph.wait_for_timeout(500); ph.screenshot(path=f'{SHOTS}/away-self-390.png') if SHOTS else None
    p2 = page(b, has_touch=True, is_mobile=True); p2.set_viewport_size({'width': 390, 'height': 780}); w = ph.evaluate(f"import('/nextup/away.js').then(m => m.awayOf({M}.idOf('Lauren'))?.to)"); ini = ph.evaluate(f"id => {M}.personOf({M}.nameOfId(id))?.initials", w) if w else 'JM'; go(p2, f'nextup-weeks.html?shared=t6&as={ini}'); p2.screenshot(path=f'{SHOTS}/standin-390.png') if SHOTS else None
    x = page(b); go(x, 'nextup.html?demo=0'.replace('?demo=0', '?demo=1&as=KR')); ok(x.locator('.nx-awaynote').count() == 0, 'with nobody away, Next Up says nothing about it')
# who gets the work, asked of the rule itself with a record made up for the question (nothing is kept)
STAND = """async ([ids, who, to, by, kind, leads, may]) => { const AW = await import('/nextup/away.js'), { store } = await import('/nextup/keep.js'), { S } = await import('/staff6/data.js'), had = store.away, f = (S.followersBy ||= {});
  store.away = { [who]: { until: '2099-01-01', to, by, did: {} } }; f.made = [to || ids.at(-1), S.advocates.find(a => !a.is_admin && !a.can_approve && !a.is_reviewer && a.is_active !== false && a.id !== who).id];
  try { const r = AW.stand(ids, { b: { id: 'made', leadIds: leads }, kind, d: { submitted_by: 'somebody' }, may }); return r && r.ids; } finally { store.away = had; delete f.made; } }"""
# the list of many, row by row: what stands outside its row, and whether the words for somebody away move anything or lie over anything
ROWS = """() => [...document.querySelectorAll('#v-next-up .nx-row')].map(r => { const box = e => e.getBoundingClientRect(), f = r.querySelector('.nx-for'), words = [r.querySelector('h2'), r.querySelector('.name')], at = () => words.map(e => Math.round(box(e).top - box(r).top));
  const out = [...r.querySelectorAll('.in *')].filter(e => { const q = box(e); return q.height && (q.top < box(r).top - 1 || q.bottom > box(r).bottom + 1); }).length; if (!f) return { out, for: 0 };
  const q = box(f), with_ = at(); f.style.display = 'none'; const without = at(); f.style.display = '';
  return { out, for: 1, moved: String(with_) !== String(without), high: Math.round(q.height), outside: q.top < box(r).top - 1 || q.bottom > box(r).bottom + 1, over: words.some(e => { const z = box(e); return q.left < z.right - 1 && q.right > z.left + 1 && q.top < z.bottom - 1 && q.bottom > z.top + 1; }) }; })"""
# the open job: how far the clock stands under "Also waiting", and how far its last press sticks out of it
CLEAR = """() => { const j = document.querySelector('#v-next-up .job.open'), m = j.querySelector('.head .nx-mates'), c = j.querySelector('.doing .time svg'), b = e => e.getBoundingClientRect(), last = [...j.querySelectorAll('.doing button')].at(-1);
  return m && c && j.querySelector('.head .nx-for') ? { under: Math.round(b(c).top - b(m).bottom), cut: Math.round(b(last).bottom - b(j).bottom) } : null; }"""
def out_form(pg, who, to):
    pg.evaluate(f"window.__nextup.APP.leaf('person', '{who}')"); pg.wait_for_timeout(900); pg.click(f'#leaf button:has-text("{who} is out")'); pg.wait_for_timeout(400); pg.select_option('#away-to', to); pg.select_option('#away-until', index=0); pg.wait_for_timeout(400)
def out_press(pg, who): pg.click(f'#leaf button.btn.main:has-text("{who} is out")'); pg.wait_for_timeout(1000)
def rules(b):
    # what a reviewer found (26 Dec): an approval nobody could give, rows printed over one another, an admin's bills handed to anybody, two leads, near the deadline
    post('practice/t7/new', {'week': '2026-02-09'}); a = page(b); go(a, 'nextup-weeks.html?shared=t7&as=LR')
    LR, KV, KR, NT, JS, JL, JM = [a.evaluate(f"{M}.idOf('{n}')") for n in ('Lauren', 'Kevin', 'Kris', 'Nate', 'Jess', 'Jaylen', 'James')]
    q = lambda *x: a.evaluate(STAND, list(x))
    got = q([LR, KV], LR, JM, LR, 'write', [LR, KV], []); ok(sorted(got) == sorted([KV, JM]), 'two leads: the person chosen gets it too, beside the other lead', got)
    got = q([KR, JL, JS], KR, NT, KR, 'approve', [KR], [NT, KR, JL, JS]); ok(sorted(got) == sorted([JL, JS, NT]), 'near the deadline the approval stays with the person chosen as well as the second lookers', got)
    got = q([KR], KR, JM, KR, 'approve', [LR], [NT, KR]); ok(got == [NT], 'an approval goes only to somebody who can give it, not to whoever was chosen', got)
    got = q([NT], NT, KV, LR, 'write', [NT], []); ok(got and all(x in (KR, JL, JS) for x in got), 'somebody else cannot hand a bill the admin leads alone to just anybody', got)
    got = q([NT], NT, '', LR, 'write', [NT], []); ok(got and all(x in (KR, JL, JS) for x in got), 'nor does it fall to just anybody when nobody is chosen', got)
    got = q([NT], NT, KV, NT, 'write', [NT], []); ok(got == [KV], 'the admin’s own choice stands', got)
    out_form(a, 'Nate', ''); names = a.eval_on_selector_all('#away-to option', "l => l.map(o => o.textContent.split(',')[0])"); say = a.inner_text('#leaf .nx-awaypre')
    ok('Kevin' not in names and {'Kris', 'Jess', 'Jaylen'} <= set(names) and 'leads alone' in say, '"Nate is out" offers only whoever can take over his bills, and says why', [names, say])
    a.click('#leaf .nx-awaycancel'); a.wait_for_timeout(400); a.keyboard.press('Escape'); a.wait_for_timeout(600); a.click('#me'); a.wait_for_timeout(500); a.click('#leaf button:has-text("I am away until")'); a.wait_for_timeout(400); a.select_option('#away-to', ''); a.wait_for_timeout(400)
    say = a.inner_text('#leaf .nx-awaypre'); ok('somebody already on the bill, or to Kris if there is no one' in say, 'with nobody chosen the form says what really happens', say)
    a.click('#leaf .nx-awaycancel'); a.wait_for_timeout(400); a.keyboard.press('Escape'); a.wait_for_timeout(600)
    out_form(a, 'Kris', JS); out_press(a, 'Kris'); js = page(b); go(js, 'nextup-weeks.html?shared=t7&as=JS')
    for w, h in ((1280, 800), (1366, 768), (1440, 900)):
        js.set_viewport_size({'width': w, 'height': h}); js.wait_for_timeout(900)
        r = js.evaluate(ROWS); ok(len(r) >= 4 and any(x['for'] for x in r) and not any(x['out'] for x in r), f'{w}: each row in the list keeps its words inside it', r)
        c = js.evaluate(CLEAR); ok(c and c['under'] >= 0 and c['cut'] <= 0, f'{w}: on the open job "Also waiting" is clear of the clock, and its last button is still in it', c)
        js.click('#v-next-up .nx-later'); js.wait_for_timeout(900); r = js.evaluate(ROWS); f = [x for x in r if x['for']]      # every line, which is when they are shortest
        bad = [x for x in f if x['moved'] or x['outside'] or x['over'] or x['high'] > 20]; ok(len(r) >= 5 and f and not bad, f'{w}: with every line shown, "For Kris" is one line under the time and pushes nothing', [len(r), len(f), bad[:3]])
        js.click('#v-next-up .nx-later'); js.wait_for_timeout(600)
        js.screenshot(path=f'{SHOTS}/rows-{w}.png') if SHOTS else None
# a second review (26 Dec): two leads with one or both away, and both approvers away
JOB = "([n, k]) => { const M = window.__nextup.M, j = M.state().jobs.find(j => !j.done && j.bill === n && j.kind === k); return j ? j.ids.map(x => M.nameOfId(x)).sort().join() : ''; }"
def pairs(b):
    post('practice/t8/new', {'week': '2026-02-09'}); kv, lr, jm = page(b), page(b), page(b); [go(x, f'nextup-weeks.html?shared=t8&as={w}') for x, w in ((kv, 'KV'), (lr, 'LR'), (jm, 'JM'))]
    ids = {n: kv.evaluate(f"{M}.idOf('{n}')") for n in ('Lauren', 'Kevin', 'James')}; n = 'SB 3234'
    kv.evaluate("import('/nextup/act.js').then(A => window.__nextup.APP.change(() => A.lead('SB 3234', 'Kevin'), { stay: true }))"); kv.wait_for_timeout(1200)
    def out(pg, who, to='James'): out_form(pg, who, ids[to]); out_press(pg, who); pg.keyboard.press('Escape'); pg.wait_for_timeout(2500)
    def back(pg, who): pg.evaluate(f"window.__nextup.APP.leaf('person', '{who}')"); pg.wait_for_timeout(900); pg.click(f'#leaf button:has-text("{who} is back")'); pg.wait_for_timeout(900); pg.keyboard.press('Escape'); pg.wait_for_timeout(2500)
    def show(pg):
        pg.evaluate("n => window.__nextup.APP.go('next-up', window.__nextup.M.state().jobs.find(j => !j.done && j.bill === n).id)", n); pg.wait_for_timeout(900); return pg.inner_text('#v-next-up .job.open')
    def press(pg, words): show(pg); pg.locator(f'#v-next-up .job.open button:has-text("{words}")').first.click(); pg.wait_for_timeout(2500)
    who = lambda pg: pg.evaluate(JOB, [n, 'write'])
    ok(who(kv) == 'Kevin,Lauren', 'two leads have one testimony', who(kv)); out(kv, 'Lauren')
    t = show(kv); side = kv.inner_text('#v-next-up'); ok(who(kv) == 'James,Kevin' and 'For Lauren' not in t and 'of theirs now' not in side, 'the lead who already had it is not told it is Lauren’s', [who(kv), t[:300]])
    t = show(jm); ok('For Lauren' in t and 'Whoever opens it first has it' in t, 'the person chosen is, and both may open it', t[-300:])
    press(jm, 'Open the testimony'); t = show(jm); ok(who(jm) == 'James' and who(kv) == 'James' and 'For Lauren' in t, 'opening it takes it off the other lead’s list, and it still says for whom', [who(jm), who(kv), t[:200]])
    back(kv, 'Lauren'); ok(who(kv) == 'Kevin,Lauren' and who(jm) == 'Kevin,Lauren', 'she is back: it is for both leads to open again', [who(kv), who(jm)])
    out(kv, 'Lauren'); press(kv, 'Open the testimony'); back(jm, 'Lauren'); ok(who(kv) == 'Kevin', 'what the other lead opened himself stays theirs', who(kv))
    post('practice/t9/new', {'week': '2026-02-09'}); [go(x, f'nextup-weeks.html?shared=t9&as={w}') for x, w in ((kv, 'KV'), (lr, 'LR'), (jm, 'JM'))]
    kv.evaluate("import('/nextup/act.js').then(A => window.__nextup.APP.change(() => A.lead('SB 3234', 'Kevin'), { stay: true }))"); kv.wait_for_timeout(1200)
    out(lr, 'Kevin'); out(jm, 'Lauren'); ok(who(jm) == 'James', 'both leads away: the person chosen has it', who(jm)); press(jm, 'Send to')
    did = jm.evaluate("ids => import('/nextup/away.js').then(m => ids.map(p => Object.values(m.records()[p].did).filter(x => x.bill === 'SB 3234').length))", [ids['Lauren'], ids['Kevin']]); ok(did == [1, 1], 'what was done is written down for each of them', did)
    back(jm, 'Kevin'); kv.wait_for_timeout(1500); note = told(kv); ok(f'James sent {n} for approval' in note, 'so the second one back is told too', note)
def nobody(b):
    post('practice/t10/new', {'week': '2026-02-09'}); a = page(b); go(a, 'nextup-weeks.html?shared=t10&as=LR')
    KR, NT, LR = [a.evaluate(f"{M}.idOf('{n}')") for n in ('Kris', 'Nate', 'Lauren')]; j = a.evaluate(SEND)
    line = lambda pg: (pg.evaluate("id => window.__nextup.APP.go('next-up', id)", j[0]), pg.wait_for_timeout(900), pg.inner_text('#v-next-up .job.open'))[2]
    out_form(a, 'Nate', ''); out_press(a, 'Nate'); a.keyboard.press('Escape'); a.wait_for_timeout(600); ok('nobody can approve' not in line(a) and 'can approve in the last six hours' not in line(a), 'with one approver here, nothing is said')
    out_form(a, 'Kris', ''); say = a.inner_text('#leaf .nx-awaypre'); ok('to Nate' not in say and 'go to Nate' not in say, 'the form never names somebody who is away as getting the work', say)
    out_press(a, 'Kris'); box = a.inner_text('#leaf .nx-awaybox'); a.keyboard.press('Escape'); a.wait_for_timeout(900)
    left = a.evaluate(f"ids => {M}.state().jobs.filter(j => !j.done && !j.soon && !/approve|second/.test(j.kind) && j.ids.length && j.ids.every(x => ids.includes(x))).map(j => j.bill + ' ' + j.kind)", [KR, NT]); ok(not left, 'Kris and Nate both away, nobody chosen: their work goes to somebody who is here', left[:6])
    ok('Kris and Nate are away until' in box and ('Jess or Jaylen' in box or 'Jaylen or Jess' in box), 'the away box says who is missing for approvals and who still can', box)
    t = line(a); ok('Kris and Nate are away until' in t and 'can approve in the last six hours before the deadline' in t and 'Send to Kris' in t, 'and so does the testimony, above the press', t[:700])
    a.screenshot(path=f'{SHOTS}/nobody-1280.png') if SHOTS else None
    a.locator('#v-next-up .job.open button:has-text("Send to")').first.click(); a.wait_for_timeout(2500)
    post('practice/t11/new', {'week': '2026-02-09'}); go(a, 'nextup-weeks.html?shared=t11&as=LR'); j = send(a)
    out_form(a, 'Nate', ''); out_press(a, 'Nate'); a.keyboard.press('Escape'); a.wait_for_timeout(600); out_form(a, 'Kris', ''); say = a.inner_text('#leaf .nx-awaypre'); ok('1 approval waits for Kris, nobody here has it.' in say, 'the form says what stays because nobody here can take it', say)
    out_press(a, 'Kris'); box = a.inner_text('#leaf .nx-awaybox'); ok('1 approval waits for Kris, nobody here has it' in box and 'Nothing of theirs' not in box, 'and Kris’s page does not say that nothing is waiting', box)
# a third review (26 Dec): what is told on return, "Do it yourself" while away, the second look with both away, the names, one notice, and a button under the band
def later(b):
    def act(pg, code): pg.evaluate("async () => { const A = await import('/nextup/act.js'), M = window.__nextup.M, APP = window.__nextup.APP; await APP.change(() => " + code + ", { stay: true }); }"); pg.wait_for_timeout(2500)
    def top(pg, n, kind): pg.evaluate("([n, k]) => window.__nextup.APP.go('next-up', window.__nextup.M.state().jobs.find(j => !j.done && j.bill === n && j.kind === k).id)", [n, kind]); pg.wait_for_timeout(900); return pg.inner_text('#v-next-up .job.open')
    def leaf(pg, *a): pg.keyboard.press('Escape'); pg.wait_for_timeout(500); pg.evaluate("a => window.__nextup.APP.leaf(...a)", list(a)); pg.wait_for_timeout(900); return pg.inner_text('#leaf')
    def billpage(pg, n): pg.evaluate("n => window.__nextup.APP.open('bill', n)", n); pg.wait_for_timeout(1200); return pg.inner_text('#page')
    def away_say(pg, who, to): leaf(pg, 'person', who); pg.click(f'#leaf button:has-text("{who} is out")', timeout=4000); pg.wait_for_timeout(400); pg.select_option('#away-to', to); pg.select_option('#away-until', index=2); pg.wait_for_timeout(300); out_press(pg, who); pg.keyboard.press('Escape'); pg.wait_for_timeout(2500)
    def backnote(pg): pg.keyboard.press('Escape'); pg.wait_for_timeout(500); pg.evaluate("window.__nextup.APP.go('next-up')"); pg.wait_for_timeout(600); pg.click('#v-next-up button:has-text("I am back")'); pg.wait_for_timeout(1500); return told(pg)
    def undo(pg): pg.locator('#undo button:has-text("Undo"), #v-next-up .past button:has-text("Undo")').first.click(); pg.wait_for_timeout(2500)
    # somebody with no job and no bill of theirs: the band lay over the button
    for w, h in ((1280, 800), (390, 780)):
        post(f'practice/u{w}/new', {'week': '2026-02-09'}); x = page(b); x.set_viewport_size({'width': w, 'height': h}); go(x, f'nextup-weeks.html?shared=u{w}&as=LR'); leaf(x, 'person', 'Jess')
        try: x.click('#leaf button:has-text("Jess is out")', timeout=4000); x.wait_for_timeout(500); got = x.locator('#leaf #away-to').count() == 1
        except Exception as e: got = str(e)[-300:]
        ok(got is True, f'{w}: "Jess is out" can be pressed with a real click', got); x.screenshot(path=f'{SHOTS}/jess-{w}.png') if SHOTS else None; x.context.close()
    post('practice/u1/new', {'week': '2026-02-09'}); lr, kr, js, jm = page(b), page(b), page(b), page(b)
    go(lr, 'nextup-weeks.html?shared=u1&as=LR'); LR, JM, KV = [lr.evaluate(f"{M}.idOf('{n}')") for n in ('Lauren', 'James', 'Kevin')]; j = send(lr); n = j[1]
    # both second lookers away
    go(kr, 'nextup-weeks.html?shared=u1&as=KR'); away_say(kr, 'Jess', ''); away_say(kr, 'Jaylen', '')
    t = top(kr, n, 'approve'); ok('Jess' in t and 'are away until' in t and 'nobody can give the second look' in t, 'both second lookers away: the first approval says so before the press', t[-500:])
    kr.locator('#v-next-up .job.open .acts button:has-text("Approve")').first.click(); kr.wait_for_timeout(2000); t = kr.inner_text('#v-next-up'); cut = kr.eval_on_selector('#v-next-up [data-do=nx-next]', 'e => e.scrollHeight - e.clientHeight'); bare = kr.evaluate("(() => { const n = document.querySelector('#v-next-up .nx-held .say .nx-note'), b = document.querySelector('#v-next-up [data-do=nx-next]'); n.style.display = 'none'; const x = [b.scrollHeight - b.clientHeight, b.offsetHeight]; n.style.display = ''; return [x, [b.scrollHeight - b.clientHeight, b.offsetHeight]]; })()"); print('NEXT BUTTON without and with the line', cut, bare); ok('It waits for a second look' in t and 'takes a second look next' not in t, 'and after it nobody is said to take it next', t[:500]); kr.screenshot(path=f'{SHOTS}/second-kris.png') if SHOTS else None
    lr.wait_for_timeout(1500); t = billpage(lr, n); ok('would take a second look, but both are away' in t and 'nobody can give the second look' in t, 'the writer reads it on the bill', t[:700]); lr.screenshot(path=f'{SHOTS}/second-bill-1280.png') if SHOTS else None
    lr.set_viewport_size({'width': 390, 'height': 780}); lr.wait_for_timeout(900); lr.screenshot(path=f'{SHOTS}/second-bill-390.png') if SHOTS else None; lr.set_viewport_size({'width': 1280, 'height': 800}); lr.wait_for_timeout(600)
    t = leaf(kr, 'team'); ok('would take a second look, but both are away' in t, 'and on Team', t[:700])
    for who in ('Jess', 'Jaylen'): leaf(kr, 'person', who); kr.click(f'#leaf button:has-text("{who} is back")'); kr.wait_for_timeout(2500)
    go(js, 'nextup-weeks.html?shared=u1&as=JS'); top(js, n, 'second'); js.locator('#v-next-up .job.open .acts button.btn.main').first.click(); js.wait_for_timeout(2500); ok(js.evaluate(STATUS, j[2]) == 'approved', 'Jess, back, gives the second look', js.evaluate(STATUS, j[2]))
    # Lauren out, James has her work: she is not offered what would only go back to him
    away_say(kr, 'Lauren', JM); go(lr, 'nextup-weeks.html?shared=u1&as=LR'); t = lr.inner_text('#v-next-up'); ok('James has it' in t and 'Do it yourself' not in t and 'press “I am back” first' in t, 'away: her Next Up does not offer "Do it yourself", it points to "I am back"', t[:600]); lr.screenshot(path=f'{SHOTS}/self-out-1280.png') if SHOTS else None
    lr.set_viewport_size({'width': 390, 'height': 780}); lr.wait_for_timeout(900); lr.screenshot(path=f'{SHOTS}/self-out-390.png') if SHOTS else None; lr.set_viewport_size({'width': 1280, 'height': 800}); lr.wait_for_timeout(600)
    t = billpage(lr, n); ok('Do it yourself' not in t and 'press “I am back” first' in t, 'nor does the bill’s page', t[:600])
    job = lr.evaluate(f"n => {M}.state().jobs.find(j => !j.done && j.bill === n && j.kind === 'file').id", n); lr.evaluate("id => window.__nextup.APP.verbs.takeover(id)", job); lr.wait_for_timeout(2000); w = lr.evaluate(JOB, [n, 'file']); said = lr.inner_text('body'); ok(w == 'James' and f'{n} is with you now' not in said and 'press “I am back” first. Nothing was changed' in said, 'and a press that gets there anyway says that nothing changed', [w])
    # the names to choose from
    kv = page(b); go(kv, 'nextup-weeks.html?shared=u1&as=KV'); mine = kv.evaluate(f"{M}.nextUp().find(j => j.kind === 'write' && j.d)?.id"); kv.evaluate("id => window.__nextup.APP.go('next-up', id)", mine); kv.wait_for_timeout(900); kv.locator('#v-next-up .job.open button:has-text("Give to someone")').click(); kv.wait_for_timeout(700)
    t = kv.locator('#v-next-up .names .man:has-text("Lauren")').inner_text(); ok('Away, goes to James' in t, '"Give to someone" says that Lauren is away and who has their work', t); kv.screenshot(path=f'{SHOTS}/give-1280.png') if SHOTS else None
    CUT = "e => [...e.querySelectorAll('span, span *')].some(x => x.scrollWidth > e.clientWidth + 1) || e.scrollWidth > e.clientWidth + 1"; ok(not kv.eval_on_selector('#v-next-up .names .man:has-text("Lauren")', CUT), 'and its words are not cut off')
    kv.set_viewport_size({'width': 390, 'height': 780}); kv.wait_for_timeout(900); kv.screenshot(path=f'{SHOTS}/give-390.png') if SHOTS else None; ok(kv.evaluate("document.documentElement.scrollWidth") <= 390, 'phone: the names still fit')
    # both answers to "Did it go in?", as they are told on return
    jm.goto('about:blank'); post('practice/u1/stop', {'stop': 6}); go(jm, 'nextup-weeks.html?shared=u1&as=JM')
    t = top(jm, n, 'check'); jm.locator('#v-next-up .job.open .acts button.btn.main').first.click(); jm.wait_for_timeout(2500); go(lr, 'nextup-weeks.html?shared=u1&as=LR'); t = backnote(lr); ok(f'James said {n} went in' in t and 'did not go in' not in t, '"Yes, it went in" is told as that', t)
    undo(lr); undo(jm); top(jm, n, 'check'); jm.locator('#v-next-up .job.open .acts button.btn.second').first.click(); jm.wait_for_timeout(2500); lr.wait_for_timeout(1500); t = backnote(lr); ok(f'James said {n} did not go in' in t, 'and "No" as that', t)
    # our side, the leads and a hand-off: told, and never denied
    post('practice/u2/new', {'week': '2026-02-09'}); go(kr, 'nextup-weeks.html?shared=u2&as=KR'); away_say(kr, 'Lauren', JM); go(jm, 'nextup-weeks.html?shared=u2&as=JM'); n = jm.evaluate(f"p => {M}.state().jobs.find(j => !j.done && j.for === p && j.kind === 'write').bill", LR)
    act(jm, f"A.position('{n}', 1)"); act(jm, f"A.give(M.state().jobs.find(j => !j.done && j.bill === '{n}' && j.kind === 'write').id, 'Kevin')"); act(jm, f"A.lead('{n}', 'Kevin', true)")
    go(lr, 'nextup-weeks.html?shared=u2&as=LR'); t = backnote(lr)
    ok(f'James chose “Support” on {n}' in t and f'James gave {n} to Kevin' in t and f'James changed who leads {n} to Kevin' in t, 'our side, the hand-off and the new lead are each told', t)
    ok('Nothing was done' not in t and 'What else is still open is yours again' in t, 'and nothing on the screen says otherwise', t); lr.screenshot(path=f'{SHOTS}/back-handed.png') if SHOTS else None
    seen = lr.eval_on_selector('#v-next-up .nx-awaynotes', "e => { const b = e.querySelector('button').getBoundingClientRect(), q = e.getBoundingClientRect(); return [b.top >= q.top - 1 && b.bottom <= q.bottom + 1, e.scrollHeight - e.clientHeight]; }"); ok(seen[0], '1280x800: the card for a long list is in sight', seen)
    post('practice/u3/new', {'week': '2026-02-09'}); go(kr, 'nextup-weeks.html?shared=u3&as=KR'); away_say(kr, 'Lauren', JM); go(lr, 'nextup-weeks.html?shared=u3&as=LR'); t = backnote(lr); ok('Nothing was done' not in t and 'What is still open is yours again' in t, 'with nothing written down the list claims nothing', t)
    # two people away at once: one notice, all of it in sight, counted as the big number is
    post('practice/u4/new', {'week': '2026-02-09'}); go(kr, 'nextup-weeks.html?shared=u4&as=KR'); away_say(kr, 'Kevin', JM); away_say(kr, 'Lauren', JM); go(jm, 'nextup-weeks.html?shared=u4&as=JM')
    boxes = jm.locator('#v-next-up .nx-awaynotes .nx-awaynote'); t = told(jm); fit = jm.eval_on_selector('#v-next-up .nx-awaynotes', 'e => [e.scrollHeight, e.clientHeight]')
    ok(boxes.count() == 1 and 'Kevin' in t and 'Lauren' in t and fit[0] <= fit[1] + 1, '1280x800: both are in one notice, all of its card in sight', [boxes.count(), fit, t]); jm.screenshot(path=f'{SHOTS}/two-1280.png') if SHOTS else None
    said = sum(int(x) for x in __import__('re').findall(r'(\d+) (?:asks?|testimon\w+|approvals?|choices?)', t)); big = int(jm.inner_text('#v-next-up .nx-count b'))
    ok(0 < said <= big, 'the notice counts no more than the number above it', [said, big, t])
    jm.set_viewport_size({'width': 390, 'height': 780}); jm.wait_for_timeout(900); jm.screenshot(path=f'{SHOTS}/two-390.png') if SHOTS else None; jm.set_viewport_size({'width': 1280, 'height': 800}); jm.wait_for_timeout(600)
    read_ok(jm); jm.wait_for_timeout(900); ok('of theirs now' not in jm.inner_text('#v-next-up'), 'one OK reads it for both')
# a played week with three people suddenly out (26 Dec): who is named to approve and to file, the hearings, what is told on return, "Change", Team, the card that waits
def replay(b):
    def q(pg, js, *a): return pg.evaluate(js, *a)
    def act(pg, code): pg.evaluate("async () => { const A = await import('/nextup/act.js'), M = window.__nextup.M, APP = window.__nextup.APP; await APP.change(() => " + code + ", { stay: true }); }"); pg.wait_for_timeout(2500)
    def leaf(pg, *a): pg.keyboard.press('Escape'); pg.wait_for_timeout(500); pg.evaluate("a => window.__nextup.APP.leaf(...a)", list(a)); pg.wait_for_timeout(900); return pg.inner_text('#leaf')
    def home(pg): pg.keyboard.press('Escape'); pg.wait_for_timeout(500); pg.evaluate("window.__nextup.APP.go('next-up')"); pg.wait_for_timeout(900); return pg.inner_text('#v-next-up')
    def shot(pg, name):
        if not SHOTS: return
        pg.screenshot(path=f'{SHOTS}/{name}-1280.png'); pg.set_viewport_size({'width': 390, 'height': 780}); pg.wait_for_timeout(700); pg.screenshot(path=f'{SHOTS}/{name}-390.png'); pg.set_viewport_size({'width': 1280, 'height': 800}); pg.wait_for_timeout(500)
    def form(pg, who, to):      # your own name, or a teammate's page: fill in, do not press
        pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
        if who: leaf(pg, 'person', who); pg.click(f'#leaf button:has-text("Say that {who} is out")', timeout=5000)
        else: pg.click('#me'); pg.wait_for_timeout(500); pg.click('#leaf button:has-text("I am away until")', timeout=5000)
        pg.wait_for_timeout(400); pg.select_option('#away-to', to); pg.select_option('#away-until', index=2); pg.wait_for_timeout(500); return pg.inner_text('#leaf .nx-awaypre')
    def press(pg, who=''): pg.click(f'#leaf button.btn.main:has-text("{who + " is out" if who else "I am away"}")'); pg.wait_for_timeout(1500); pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)
    def step(fn, what):
        try: fn()
        except Exception as e: ok(False, what, str(e)[-400:])
    post('practice/r1/new', {'week': '2026-02-09'}); lr, kr, jm, js = page(b), page(b), page(b), page(b); go(lr, 'nextup-weeks.html?shared=r1&as=LR')
    LR, JM, KV, KR, NT, JL, JS = [q(lr, f"{M}.idOf('{n}')") for n in ('Lauren', 'James', 'Kevin', 'Kris', 'Nate', 'Jaylen', 'Jess')]
    got = q(lr, STAND, [[KR, JL, JS], KR, '', KR, 'approve', [LR], [NT, KR, JL, JS]]); ok(got and sorted(got) == sorted([JL, JS, NT]), 'near the deadline, an approver away: the other approver keeps the approval beside the second lookers', got)
    j = send(lr); n, d = j[1], j[2]
    other = q(lr, f"n => {{ const h = {M}.hearings().find(h => h.bills.some(x => x !== n && {M}.bill(x).leads.includes('Lauren'))); return h && [h.id, h.bills[0]]; }}", n)
    act(lr, f"A.going(M.hearing('{other[0]}'), true)")
    say = form(lr, '', JM)
    ok('to James to file once it is approved' in say, 'the form counts testimony that waits for approval: who files it', say)
    ok('Hearings while you are away:' in say and n in say and other[1] in say and 'Nobody has said they are going' in say, 'the form names the hearings they said they would go to, and of bills they lead alone', say)
    ok(q(lr, "[...document.querySelectorAll('#away-to option')].some(o => /^James, \\d+ to do$/.test(o.textContent))"), 'each name says how much they have already')
    shot(lr, 'form'); press(lr)
    def change():
        t = home(lr); lr.click('#v-next-up button:has-text("Change")', timeout=5000); lr.wait_for_timeout(700)
        got = [lr.input_value('#leaf #away-to'), lr.locator('#leaf .nx-awaypre').inner_text()]; ok(got[0] == JM and 'to James' in got[1], '"Change" opens the same form filled in, and still says what goes to whom', got)
        lr.click('#leaf .nx-awaybox .nx-awaycancel'); lr.wait_for_timeout(400); lr.keyboard.press('Escape'); lr.wait_for_timeout(600)
    step(change, '"Change" beside "I am back"')
    go(kr, 'nextup-weeks.html?shared=r1&as=KR')
    got = q(kr, f"d => {M}.filesNext({M}.state().jobs.find(j => j.d?.id === d && j.kind === 'approve'))", d); ok(got == 'James', 'who files it next is whoever will really have it', got)
    t = leaf(kr, 'team'); ok('Away: Lauren until' in t and '(James)' in t, 'Team says at its top who is away, until when, and who has their work', t[:300]); shot(kr, 'team')
    t = leaf(kr, 'hearing', other[0]); ok('Lauren said they would go, and is away until' in t, 'somebody away does not count as going to a hearing', t); shot(kr, 'hearing')
    go(jm, 'nextup-weeks.html?shared=r1&as=JM'); home(jm); jm.click('#v-next-up .nx-awayshort'); jm.wait_for_timeout(900); t = jm.inner_text('#leaf'); ok('Hearings, nobody going:' in t and n in jm.inner_text('#leaf .nx-hears'), 'the stand-in is told of the hearings nobody is going to', t[:900]); shot(jm, 'standin'); jm.keyboard.press('Escape'); jm.wait_for_timeout(600)
    kr.keyboard.press('Escape'); kr.wait_for_timeout(500); kr.evaluate("([n]) => window.__nextup.APP.go('next-up', window.__nextup.M.state().jobs.find(j => !j.done && j.bill === n && j.kind === 'approve').id)", [n]); kr.wait_for_timeout(900); kr.locator('#v-next-up .job.open .acts button:has-text("Approve")').first.click(); kr.wait_for_timeout(2500)
    go(js, 'nextup-weeks.html?shared=r1&as=JS'); js.evaluate("([n]) => window.__nextup.APP.go('next-up', window.__nextup.M.state().jobs.find(j => !j.done && j.bill === n && j.kind === 'second').id)", [n]); js.wait_for_timeout(900); js.locator('#v-next-up .job.open .acts button.btn.main').first.click(); js.wait_for_timeout(2500)
    lr.goto('about:blank'); post('practice/r1/stop', {'stop': 6}); go(lr, 'nextup-weeks.html?shared=r1&as=LR'); home(lr); lr.click('#v-next-up button:has-text("I am back")'); lr.wait_for_timeout(2000)
    CHECK = f"d => {M}.state().jobs.find(j => !j.done && j.d?.id === d && j.kind === 'check')?.ids"
    got = q(lr, CHECK, d); ok(got and sorted(got) == sorted([LR, JM]), '"Did it go in?" is asked of the one who had it to file and of the owner who is back', got)
    lr.evaluate("d => window.__nextup.APP.go('next-up', window.__nextup.M.state().jobs.find(j => !j.done && j.d?.id === d && j.kind === 'check').id)", d); lr.wait_for_timeout(1200); t = lr.inner_text('#v-next-up'); ok('approved it' in t and 'It was with James to file' in t, 'and says who approved it and who had it to file', t[:900]); shot(lr, 'check')
    go(jm, 'nextup-weeks.html?shared=r1&as=JM'); jm.evaluate("d => window.__nextup.APP.go('next-up', window.__nextup.M.state().jobs.find(j => !j.done && j.d?.id === d && j.kind === 'check').id)", d); jm.wait_for_timeout(1200); jm.locator('#v-next-up .job.open .acts button.btn.main').first.click(); jm.wait_for_timeout(2500)
    lr.wait_for_timeout(1500); home(lr); t = told(lr); ok(f'Filed: {n} by James' in t, 'the list on return says how the testimony of their bills ended', t[:900]); shot(lr, 'back')
    go(kr, 'nextup-weeks.html?shared=r1&as=KR'); t = leaf(kr, 'person', 'Lauren'); ok('Back since' in t and 'James had their work' in t and 'Say that Lauren is out' in t, 'for a little while their page says they are back and who had their work', t[:500]); shot(kr, 'person')
    # nobody approves it: the list says that first. And "Change" keeps what was done.
    post('practice/r2/new', {'week': '2026-02-09'}); go(lr, 'nextup-weeks.html?shared=r2&as=LR'); j = send(lr); n = j[1]; form(lr, '', JM); press(lr)
    def resave():
        was = q(lr, f"p => {{ const r = JSON.stringify(window.__nextup.M.state() && 0); return import('/nextup/away.js').then(m => [m.records()[p].from, m.records()[p].by]); }}", LR); 
        home(lr); lr.click('#v-next-up button:has-text("Change")', timeout=5000); lr.wait_for_timeout(600); lr.select_option('#leaf #away-to', KV); lr.wait_for_timeout(500); lr.click('#leaf button.btn.main:has-text("I am away")'); lr.wait_for_timeout(1500)
        now = q(lr, "p => import('/nextup/away.js').then(m => [m.records()[p].from, m.records()[p].by, m.records()[p].to])", LR); ok(now[:2] == was and now[2] == KV, 'a changed choice is the same absence', [was, now])
    step(resave, '"Change" and save')
    go(kr, 'nextup-weeks.html?shared=r2&as=NT'); form(kr, 'Kris', JM); press(kr, 'Kris')
    got = q(kr, f"""() => {{ const M = {M}, j = M.state().jobs.find(j => !j.done && j.kind === 'write' && j.h); return M.goesTo({{ ...j, h: {{ ...j.h, testimony_deadline: new Date(Date.now() + 3600e3).toISOString() }} }}, M.idOf('Lauren')); }}""")
    ok(sorted(got) == ['Jaylen', 'Jess', 'Nate'], 'the Send button near the deadline names everybody who will really have it', got)
    lr.goto('about:blank'); post('practice/r2/stop', {'stop': 6}); go(lr, 'nextup-weeks.html?shared=r2&as=LR'); home(lr); lr.click('#v-next-up button:has-text("I am back")'); lr.wait_for_timeout(2000); t = told(lr)
    ok('No testimony went in:' in t and n in t and '(waited for approval)' in t and 'Nothing was done' not in t, 'what did not go in is said on return', t)
    # one person holds several due at the same hour: the card that waits names them all
    post('practice/r3/new', {'week': '2026-02-09'}); post('practice/r3/stop', {'stop': 6}); kv = page(b); go(kv, 'nextup-weeks.html?shared=r3&as=KV'); form(kv, '', LR); press(kv); t = home(kv)
    ok('Due at the same time' in t and sum(x in t for x in ('HB 1563', 'HB 1573', 'HB 2256')) == 3, 'the waiting card names all that are due at the same hour', t[:900]); shot(kv, 'card')
# a fifth review (26 Dec): the stand-in's notice on a laptop, a stand-in who leaves too, what is told on return, the other pickers, and a choice who is away
# is all of it on the screen, not cut by a box around it, and on top where it would be pressed
WHOLE = "e => { const r = e.getBoundingClientRect(), q = (e.closest('.nx-awaynotes, .leaf-body') || document.body).getBoundingClientRect(), x = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [r.height >= 40 && e.scrollHeight <= e.clientHeight + 1 && r.top >= q.top - 1 && r.bottom <= q.bottom + 1 && r.bottom <= innerHeight && !!x && e.contains(x), Math.round(r.top), Math.round(r.bottom), e.scrollHeight - e.clientHeight]; }"
def found(b):
    def leaf(pg, *a): pg.keyboard.press('Escape'); pg.wait_for_timeout(500); pg.evaluate("a => window.__nextup.APP.leaf(...a)", list(a)); pg.wait_for_timeout(900); return pg.inner_text('#leaf')
    def home(pg): pg.keyboard.press('Escape'); pg.wait_for_timeout(500); pg.evaluate("window.__nextup.APP.go('next-up')"); pg.wait_for_timeout(900); return pg.inner_text('#v-next-up')
    def top(pg, n, kind): pg.keyboard.press('Escape'); pg.wait_for_timeout(500); pg.evaluate("([n, k]) => window.__nextup.APP.go('next-up', window.__nextup.M.state().jobs.find(j => !j.done && j.bill === n && j.kind === k).id)", [n, kind]); pg.wait_for_timeout(900)
    def say(pg, who, to, day=2):
        leaf(pg, 'person', who); pg.click(f'#leaf button:has-text("{who} is out")', timeout=5000); pg.wait_for_timeout(400); pg.select_option('#away-to', to); pg.select_option('#away-until', index=day); pg.wait_for_timeout(400); out_press(pg, who); pg.keyboard.press('Escape'); pg.wait_for_timeout(2500)
    def me_away(pg, to): pg.keyboard.press('Escape'); pg.wait_for_timeout(500); pg.click('#me'); pg.wait_for_timeout(500); pg.click('#leaf button:has-text("I am away until")', timeout=5000); pg.wait_for_timeout(400); pg.select_option('#away-to', to); pg.select_option('#away-until', index=2); pg.wait_for_timeout(400); pg.click('#leaf button.btn.main:has-text("I am away")'); pg.wait_for_timeout(1500); pg.keyboard.press('Escape'); pg.wait_for_timeout(2500)
    def im_back(pg): home(pg); pg.click('#v-next-up button:has-text("I am back")'); pg.wait_for_timeout(2500)
    notes = lambda pg: (home(pg), told(pg))[1]
    def step(fn, what):
        had = list(b.contexts)
        try: fn()
        except Exception as e: ok(False, what, str(e)[-500:])
        for c in b.contexts:
            if c not in had: c.close()      # a page left open goes on asking for news, and a dozen of them slow a small Mac
    def rec(name, who, stop=0):
        post(f'practice/{name}/new', {'week': '2026-02-09', 'stop': stop}); pg = page(b); go(pg, f'nextup-weeks.html?shared={name}&as={who}'); return pg
    def also(name, who): pg = page(b); go(pg, f'nextup-weeks.html?shared={name}&as={who}'); return pg
    ident = lambda pg, n: pg.evaluate(f"{M}.idOf('{n}')")
    def notice():
        nt = rec('f1', 'NT', 3); JM = ident(nt, 'James'); say(nt, 'Lauren', JM, 3); say(nt, 'Kevin', JM, 6); jm = also('f1', 'JM')
        for people in ('two', 'three'):
            if people == 'three': say(nt, 'Patti', JM, 1); jm.wait_for_timeout(2500); home(jm)
            for w, h in ((1280, 800), (1366, 768), (1440, 900)):
                jm.set_viewport_size({'width': w, 'height': h}); jm.wait_for_timeout(900); r = jm.eval_on_selector('#v-next-up .nx-awayshort', WHOLE); ok(r[0], f'{w}x{h}, {people} away on different days: the stand-in’s card is wholly in sight', r)
                jm.screenshot(path=f'{SHOTS}/notice-{people}-{w}.png') if SHOTS else None
                jm.click('#v-next-up .nx-awayshort'); jm.wait_for_timeout(900); r = jm.eval_on_selector('#leaf [data-do=away-saw]', WHOLE); t = jm.inner_text('#leaf'); ok(r[0] and 'Lauren' in t and 'Kevin' in t, f'{w}x{h}, {people}: the panel says it all, with its OK in sight', [r, t[:300]])
                jm.keyboard.press('Escape'); jm.wait_for_timeout(600)
        jm.set_viewport_size({'width': 390, 'height': 780}); jm.wait_for_timeout(900); jm.screenshot(path=f'{SHOTS}/notice-three-390.png') if SHOTS else None; ok(jm.evaluate("document.documentElement.scrollWidth") <= 390, 'phone: the notice fits')
        jm.set_viewport_size({'width': 1280, 'height': 800}); jm.wait_for_timeout(900); read_ok(jm); jm.wait_for_timeout(900); ok(not jm.locator('.nx-awayshort, [data-do=away-saw]:visible').count() and jm.locator('#leaf:not([hidden])').count() == 0, 'and one press reads it and shuts the panel')
    step(notice, 'the stand-in’s notice on a laptop')
    def gone_too():
        kr = rec('f2', 'KR'); say(kr, 'Lauren', ident(kr, 'James')); jm = also('f2', 'JM'); me_away(jm, ''); t = notes(jm)
        ok('You are away until' in t and 'comes to you' not in t and 'of theirs now' not in t, 'a stand-in who leaves before OK is not told that work still comes to them', t)
        im_back(jm); t = notes(jm); ok('Lauren is away until' in t, 'and is told again once back', t)
    step(gone_too, 'a stand-in who goes away too')
    def after_filed():
        kr = rec('f3', 'KR'); lr = also('f3', 'LR'); j = send(lr); n = j[1]; say(kr, 'Lauren', ident(kr, 'James')); im_back(lr)
        top(kr, n, 'approve'); kr.locator('#v-next-up .job.open .acts button:has-text("Approve")').first.click(); kr.wait_for_timeout(2500); js = also('f3', 'JS'); top(js, n, 'second'); js.locator('#v-next-up .job.open .acts button.btn.main').first.click(); js.wait_for_timeout(2500)
        lr.wait_for_timeout(1500); top(lr, n, 'file'); lr.locator('#v-next-up .job.open button:has-text("Mark as filed")').first.click(); lr.wait_for_timeout(2500); t = notes(lr)
        ok(lr.evaluate(STATUS, j[2]) == 'filed' and 'While you were away' in t and 'Filed:' not in t, 'what she files after her return is not told as done while she was away', t)
    step(after_filed, 'filing after the return')
    def after_heard(name, approve):
        kr = rec(name, 'KR'); lr = also(name, 'LR'); j = send(lr); n = j[1]; say(kr, 'Lauren', ident(kr, 'James')); im_back(lr)
        if approve:
            top(kr, n, 'approve'); kr.locator('#v-next-up .job.open .acts button:has-text("Approve")').first.click(); kr.wait_for_timeout(2500); js = also(name, 'JS'); top(js, n, 'second'); js.locator('#v-next-up .job.open .acts button.btn.main').first.click(); js.wait_for_timeout(2500)
        lr.goto('about:blank'); post(f'practice/{name}/stop', {'stop': 6}); go(lr, f'nextup-weeks.html?shared={name}&as=LR'); t = notes(lr); came = lr.evaluate(f"n => {M}.hearingsOf(n).every(h => h.at <= {M}.NOW()) || {M}.wentWithout(n).length > 0 || {M}.state().jobs.some(j => !j.done && j.bill === n && j.kind === 'check')", n)
        ok(came and 'While you were away' in t and 'No testimony went in' not in t and 'Nobody has said it went in' not in t, f'{"approved" if approve else "sent"}: a hearing after the return is not told as missed while she was away', [came, t])
    step(lambda: after_heard('f4', True), 'a hearing after the return'); step(lambda: after_heard('f8', False), 'a hearing after the return, not approved')
    def pickers():
        kr = rec('f5', 'KR'); lr = also('f5', 'LR'); j = send(lr); n = j[1]; JM = ident(kr, 'James'); say(kr, 'Kevin', JM); say(kr, 'Jess', ''); say(kr, 'Saya', '')
        free = kr.evaluate(f"{M}.bills().find(b => b.position != null && b.position !== 'm' && b.leads.length === 1 && b.leads[0] === 'Lauren' && b.stage !== 'stopped' && b.number !== '{n}').number")
        kr.evaluate("n => import('/nextup/act.js').then(A => window.__nextup.APP.change(() => A.unlead(n, 'Lauren'), { stay: true }))", free); kr.wait_for_timeout(1500)      # a bill with no lead: none has that in these weeks
        def tiles(where, verb):
            got = {x.split('\n')[0]: x for x in kr.locator(f'{where} [data-do={verb}]').all_inner_texts()}; ok(all('Away until' in got.get(w, '') for w in ('Kevin', 'Jess', 'Saya')) and 'Away' not in got.get('Jaylen', 'Away') and (verb != 'newlead' or 'No bills' in got['Jaylen']), f'{verb}: the lead picker says who is away', got)
        leaf(kr, 'nolead'); tiles('#leaf', 'newlead'); kr.screenshot(path=f'{SHOTS}/nolead-1280.png') if SHOTS else None
        kr.keyboard.press('Escape'); kr.wait_for_timeout(500); kr.evaluate("n => window.__nextup.APP.open('bill', n)", free); kr.wait_for_timeout(1200)
        if not kr.locator('#page [data-do=togglelead]').count(): kr.click('#page [data-key=lead]', timeout=4000); kr.wait_for_timeout(900)
        tiles('#page', 'togglelead')
        lr.wait_for_timeout(1500); lr.evaluate("n => window.__nextup.APP.open('bill', n)", n); lr.wait_for_timeout(1200); lr.click('#page button:has-text("Somebody else files it")', timeout=5000); lr.wait_for_timeout(900); t = lr.locator('#page [data-do=filenext]:has-text("Kevin")').inner_text(); ok('Away, goes to James' in t, '"Somebody else files it" says that Kevin is away', t)
        lr.screenshot(path=f'{SHOTS}/filenext-1280.png') if SHOTS else None
        lr.locator('#page [data-do=filenext]:has-text("Kevin")').click(); lr.wait_for_timeout(1500); t = lr.inner_text('body'); ok(f'James files {n} when it is approved, for Kevin' in t and f'Kevin files {n}' not in t, 'and after choosing them the line names who will really file it', [l for l in t.split('\n') if 'files' in l][:5])
    step(pickers, 'the pickers say who is away')
    def both():
        kr = rec('f6', 'KR'); JM = ident(kr, 'James'); say(kr, 'Lauren', JM); say(kr, 'James', ''); lr = also('f6', 'LR')
        home(lr); lr.click('#v-next-up button:has-text("Change")', timeout=5000); lr.wait_for_timeout(700); got = [lr.input_value('#leaf #away-to'), lr.locator('#leaf .nx-awaypre').inner_text()]
        ok(got[0] == '' and 'goes to James' not in got[1] and 'go to James' not in got[1], '"Change" with the chosen one away: it shows nobody and promises them nothing', got)
        lr.click('#leaf .nx-awaybox .nx-awaycancel'); lr.wait_for_timeout(400); lr.keyboard.press('Escape'); lr.wait_for_timeout(600); im_back(lr); kr.wait_for_timeout(1500); t = leaf(kr, 'person', 'Lauren')
        ok('Back since' in t and 'James had their work' not in t, 'and afterwards nobody who was away is said to have had it', t[:400])
    step(both, 'the chosen stand-in away too')
    def own():
        nt = rec('f7', 'NT'); KV = ident(nt, 'Kevin'); me_away(nt, KV); kr = also('f7', 'KR'); leaf(kr, 'person', 'Nate'); kr.click('#leaf button:has-text("Change")', timeout=5000); kr.wait_for_timeout(700); got = kr.input_value('#leaf #away-to')
        ok(got == KV, '"Change" on an admin’s own choice shows that name, also to somebody who could not have chosen it', got)
    step(own, 'an admin’s own choice under "Change"')
    # a sixth review (26 Dec)
    SIZES = ((1280, 800), (1366, 768))
    def card(pg, what, words, press='away-seen'):
        for w, h in SIZES:
            pg.set_viewport_size({'width': w, 'height': h}); home(pg); late = pg.locator('#v-next-up .nx-urgent').count(); r = pg.eval_on_selector('#v-next-up .nx-awayshort', WHOLE); ok(late == 1 and r[0], f'{w}x{h}, {what}, with a late card under it: all of the card is in sight', [late, r]); pg.screenshot(path=f'{SHOTS}/card-{press}-{w}.png') if SHOTS else None
            pg.click('#v-next-up .nx-awayshort'); pg.wait_for_timeout(900); t = pg.inner_text('#leaf'); r = pg.eval_on_selector(f'#leaf [data-do={press}]', "e => { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.top >= 0 && r.bottom <= innerHeight, r.top, r.bottom]; }"); ok(words in t and r[0], f'{w}x{h}: the panel says it, and OK can be pressed', [t[:300], r]); pg.screenshot(path=f'{SHOTS}/panel-{press}-{w}.png') if SHOTS else None
            pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    def squeezed():
        nt = rec('g1', 'NT'); JN = ident(nt, 'Jaylen'); say(nt, 'Kevin', '', 3); say(nt, 'Patti', '', 3); say(nt, 'Kris', JN, 3); jn = also('g1', 'JN'); card(jn, 'the stand-in', 'Kris', 'away-saw')
        kr = also('g1', 'KR')
        for w, h in SIZES:
            kr.set_viewport_size({'width': w, 'height': h}); home(kr); got = [kr.eval_on_selector(f'#v-next-up .nx-awaybox {x}', WHOLE.replace('>= 40', '>= 20')) for x in ('b', '[data-do=away-back]', '[data-do=away-change]')]; ok(all(g[0] for g in got), f'{w}x{h}: your own notice, “I am back” and “Change” are in sight', got); kr.screenshot(path=f'{SHOTS}/own-{w}.png') if SHOTS else None
        kr.click('#v-next-up [data-do=away-change]'); kr.wait_for_timeout(700); r = kr.eval_on_selector('#leaf .nx-awaybox', 'e => [e.clientWidth, e.clientHeight]'); ok(r[0] > 400 and r[1] > 300, '“Change”: the form opens under your name, where it has room, not in the margin', r); kr.screenshot(path=f'{SHOTS}/own-form.png') if SHOTS else None
        kr.goto('about:blank'); post('practice/g1/stop', {'stop': 12}); go(kr, 'nextup-weeks.html?shared=g1&as=KR'); card(kr, 'on return', 'No testimony went in:')
        kr.set_viewport_size({'width': 390, 'height': 780}); home(kr); ok(not kr.locator('.nx-awayshort').count() and 'No testimony went in:' in kr.inner_text('#v-next-up .nx-awaynotes'), 'a phone says it all where it stands'); kr.screenshot(path=f'{SHOTS}/return-390.png') if SHOTS else None
    step(squeezed, 'the notices on a laptop in a real week')
    def by_name():
        kr = rec('g2', 'KR'); lr = also('g2', 'LR'); j = send(lr); n = j[1]; JM = ident(kr, 'James')
        lr.evaluate("n => window.__nextup.APP.open('bill', n)", n); lr.wait_for_timeout(1200); lr.click('#page button:has-text("Somebody else files it")', timeout=5000); lr.wait_for_timeout(900); lr.locator('#page [data-do=filenext]:has-text("Julie")').click(); lr.wait_for_timeout(1500)
        say(kr, 'Julie', JM); top(kr, n, 'approve'); kr.locator('#v-next-up .job.open .acts button:has-text("Approve")').first.click(); kr.wait_for_timeout(2500); js = also('g2', 'JS'); top(js, n, 'second'); js.locator('#v-next-up .job.open .acts button.btn.main').first.click(); js.wait_for_timeout(2500)
        lr.goto('about:blank'); post('practice/g2/stop', {'stop': 6}); go(lr, 'nextup-weeks.html?shared=g2&as=LR'); got = lr.evaluate(f"n => {{ const M = {M}, j = M.state().jobs.find(j => !j.done && j.bill === n && j.kind === 'check'); return j && [(j.hadIt || []).map(M.nameOfId), j.ids.map(M.nameOfId)]; }}", n)
        ok(got and got[0] == ['James'] and 'James' in got[1], 'handed by name to somebody away: “Did it go in?” asks the stand-in who had it', got)
        lr.goto('about:blank'); post('practice/g2/stop', {'stop': 12}); go(lr, 'nextup-weeks.html?shared=g2&as=LR'); got = lr.evaluate(f"n => {{ const M = {M}, j = M.state().jobs.find(j => !j.done && j.bill === n && j.kind === 'check'); return j && [(j.hadIt || []).map(M.nameOfId), j.ids.map(M.nameOfId), M.isAway(M.idOf('Julie'))]; }}", n)
        ok(got and got[0] == ['James'] and 'James' in got[1] and got[2] is False, 'and still when whoever it was handed to is back: it was the stand-in who had it', got)
    step(by_name, 'filing handed by name to somebody away')
    def nobody_going():
        kr = rec('g3', 'KR'); lr = also('g3', 'LR'); kv = also('g3', 'KV'); ROWS = "() => import('/nextup/other.js').then(o => (o.groups().find(g => g.key === 'going')?.rows || []).map(r => r.id))"; h = lr.evaluate(ROWS)[0]
        kv.evaluate("id => import('/nextup/act.js').then(A => window.__nextup.APP.change(() => A.going(window.__nextup.M.hearing(id), true), { stay: true }))", h); lr.wait_for_timeout(2500); ok(h not in lr.evaluate(ROWS), 'somebody says they will go: the line leaves the lead’s list', h)
        say(kr, 'Kevin', '', 6); lr.wait_for_timeout(2500); ok(h in lr.evaluate(ROWS), 'they are away until after it: the line is back', [h, lr.evaluate(ROWS)])
    step(nobody_going, 'somebody away does not count as going')
    def two_days():
        kr = rec('g4', 'KR'); lr = also('g4', 'LR'); j = send(lr); n = j[1]; say(kr, 'Jess', '', 0); say(kr, 'Jaylen', '', 3); top(kr, n, 'approve'); t = kr.inner_text('#v-next-up .nx-nobody')
        ok('Jaylen and Jess are away. Jess is back tomorrow; nobody can give the second look before then' in t.replace('Jess and Jaylen', 'Jaylen and Jess'), 'back on different days: only the first one back is named, for the second look', t)
        k5 = rec('g5', 'KR'); say(k5, 'Nate', '', 3); nt = also('g5', 'NT'); say(nt, 'Kris', '', 0); lr2 = also('g5', 'LR'); n = lr2.evaluate(SEND)[1]; top(lr2, n, 'write'); t = lr2.inner_text('#v-next-up .nx-nobody')
        ok('are away. Kris is back tomorrow. ' in t and 'can approve in the last six hours before the deadline' in t and 'away until' not in t, 'and for an approval', t)
    step(two_days, 'back on different days')
# who had it when it was heard, asked of the rule itself: a made-up check, with absences set the way the page sets them (kept only in this test's own record)
HAD = """async ([how, LR, JM, KV]) => { const AW = await import('/nextup/away.js'), { store } = await import('/nextup/keep.js'), time = await import('/nextup/time.js'), kept = store.away, wait = () => new Promise(ok => setTimeout(ok, 40));
  store.away = {}; try { AW.set(LR, '2099-01-01', JM); if (how === 'stand-in back') AW.set(JM, '2099-01-01', ''); await wait(); const start = time.now(); await wait();
    if (how === 'stand-in goes too') AW.set(JM, '2099-01-01', KV); if (how === 'stand-in back') AW.end(JM); if (how === 'change') AW.set(LR, '2099-01-01', KV); if (how === 'back and out again') { AW.end(LR); await wait(); AW.set(LR, '2099-01-01', KV); }
    const j = { kind: 'check', id: 'made', start, ids: [LR], may: [], d: { id: 'made', submitted_by: LR }, b: { id: 'made', leadIds: [LR] } }; AW.cover(j); return (j.hadIt || []); } finally { store.away = kept; } }"""
# the lowest of the "Also waiting" numbers, against the highest thing under the head: the white card stands beside .doing, not in it
UNDER = """() => { const j = document.querySelector('#v-next-up .job.open'), m = j?.querySelector('.head .nx-mates'); if (!m || !j.querySelector('.head .nx-for')) return null; const b = e => e.getBoundingClientRect(), low = Math.max(...[...m.querySelectorAll('button')].map(e => b(e).bottom)),
  top = Math.min(...[...j.querySelectorAll(':scope > .in > :not(.head), :scope > .in > :not(.head) *')].map(b).filter(q => q.height && q.width).map(q => q.top)), last = [...j.querySelectorAll('.doing button')].at(-1); return { bills: m.querySelectorAll('button').length, gap: Math.round(top - low), cut: Math.round(b(last).bottom - b(j).bottom) }; }"""
# how far the words of the foot reach above or below its own card
SPILL = """() => { const f = document.querySelector('#v-next-up .others'); if (!f) return null; const c = f.getBoundingClientRect(), l = [...f.querySelectorAll('.cover b, .cover span')].map(e => e.getBoundingClientRect()); return Math.round(Math.max(...l.map(q => Math.max(c.top - q.top, q.bottom - c.bottom)))); }"""
def asof(b):
    # a fourth review (26 Dec): who is named after the hearing, an approval with everybody away, the numbers on the card, pages left open
    def fresh(name, who, stop=0): post(f'practice/{name}/new', {'week': '2026-02-09', 'stop': stop}); pg = page(b); go(pg, f'nextup-weeks.html?shared={name}&as={who}'); return pg
    def shut(): [c.close() for c in list(b.contexts)]
    def who_had():
        a = fresh('s1', 'LR'); LR, JM, KV, KR = [a.evaluate(f"{M}.idOf('{n}')") for n in ('Lauren', 'James', 'Kevin', 'Kris')]
        for how, want, what in (('stand-in goes too', JM, 'the stand-in goes away afterwards: still theirs'), ('stand-in back', KR, 'the stand-in was away then and is back: whoever really had it'), ('change', JM, '"Change" afterwards: the one chosen then'), ('back and out again', JM, 'back early and out again: the one chosen then')):
            got = a.evaluate(HAD, [how, LR, JM, KV]); ok(got == [want], 'did it go in? ' + what, got)
    def sent():
        mr = fresh('s2', 'MR'); out_form(mr, 'Kris', ''); out_press(mr, 'Kris'); out_form(mr, 'Nate', ''); out_press(mr, 'Nate'); mr.keyboard.press('Escape'); mr.wait_for_timeout(500)
        said = lambda t: 'away' in t and 'Jaylen' in t and 'Jess' in t and 'last six hours' in t
        mr.evaluate(f"window.__nextup.APP.go('next-up', {M}.state().jobs.find(j => !j.done && j.bill === 'HB 1898' && j.kind === 'write').id)"); mr.wait_for_timeout(800); mr.locator('#v-next-up .job.open button:has-text("Send to")').first.click(); mr.wait_for_timeout(3000)
        t = mr.inner_text('#v-next-up'); ok(said(t), 'sent with both approvers away: Next Up still says who can approve', t[-600:]); mr.screenshot(path=f'{SHOTS}/sent-1280.png') if SHOTS else None
        for w, h in ((1280, 800), (390, 780)):
            mr.set_viewport_size({'width': w, 'height': h}); mr.wait_for_timeout(900); u = mr.evaluate(SPILL); ok(u is not None and u <= 1, f'{w}x{h}: those words stay on their own card', u); mr.screenshot(path=f'{SHOTS}/sent-{w}.png', full_page=w < 500) if SHOTS else None
        mr.set_viewport_size({'width': 1280, 'height': 800}); mr.wait_for_timeout(900)
        mr.evaluate("window.__nextup.APP.open('bill', 'HB 1898')"); mr.wait_for_timeout(1200); t = mr.inner_text('#page'); ok(said(t) and 'would approve it, but' in t and 'Nudge' not in t, 'and the bill, with no Nudge to somebody away', t[:700])
        mr.screenshot(path=f'{SHOTS}/sentbill-1280.png') if SHOTS else None
        mr.evaluate("window.__nextup.APP.leaf('team')"); mr.wait_for_timeout(900)
        if mr.locator('#leaf button:has-text("Show all")').count(): mr.click('#leaf button:has-text("Show all")'); mr.wait_for_timeout(600)
        t = mr.inner_text('#leaf'); ok('would approve it, but' in t and said(t) and 'Nudge Kris' not in t, 'and Team’s Today line', t[:900])
    def laptop():
        nt = fresh('s3', 'NT'); lr = page(b); go(lr, 'nextup-weeks.html?shared=s3&as=LR'); out_form(nt, 'Kevin', nt.evaluate(f"{M}.idOf('Lauren')")); out_press(nt, 'Kevin'); lr.wait_for_timeout(2500)
        ids = lr.evaluate(f"{M}.state().jobs.filter(j => !j.done && !j.soon && j.for && j.ids.includes({M}.meId())).map(j => j.id)"); found = None
        for i in ids:
            lr.evaluate("id => window.__nextup.APP.go('next-up', id)", i); lr.wait_for_timeout(700); u = lr.evaluate(UNDER)
            if u and (not found or u['bills'] > found[1]): found = (i, u['bills'])
        ok(found and found[1] >= 4, 'a stand-in’s ask with several bills', [found, ids])
        for w, h in ((1280, 800), (1366, 768), (1440, 900)):
            lr.set_viewport_size({'width': w, 'height': h}); lr.wait_for_timeout(900); u = lr.evaluate(UNDER); ok(u and u['gap'] >= 4 and u['cut'] <= 0, f'{w}x{h}: the bill numbers stand clear of the card, its last press in sight', u)
            lr.screenshot(path=f'{SHOTS}/mates-{w}.png') if SHOTS else None
    def idle():
        a = fresh('s4', 'LR'); more = [page(b), page(b)]; [go(x, f'nextup-weeks.html?shared=s4&as={w}') for x, w in zip(more, ('KR', 'JM'))]; a.wait_for_timeout(5000)
        n = lambda: len(json.load(urllib.request.urlopen(B + 'practice/s4'))['steps']); one = n(); a.wait_for_timeout(6000); two = n(); ok(one == two, 'three pages left open do not keep each other busy', [one, two])
    for fn in (who_had, sent, laptop, idle):
        try: fn()
        except Exception as e: ok(False, fn.__name__, str(e)[-500:])
        shut()
srv = subprocess.Popen(['node', os.path.join(ROOT, 'tools', 'practice_share.mjs'), str(PORT), tempfile.mkdtemp()], stdout=subprocess.PIPE); srv.stdout.readline()
try:
    with sync_playwright() as p:
        b = p.chromium.launch(**({'channel': os.environ['CHANNEL']} if os.environ.get('CHANNEL') else {}))
        for f in (week, mates, shared, newbills, away, rules, pairs, nobody, later, replay, found, asof):
            if not ONLY or f.__name__ in ONLY: f(b)
        ok(not errs, 'no script error', ' | '.join(errs[:4])); b.close()
finally: srv.terminate()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
