# Next Up 2, what the second round of testing found in the frame, on the first page, on Big Picture and in the lists (R-451): a check for each thing that was broken, and for the
# ones after it that a later change could easily undo. On the practice copy; what needs a slow or a lost answer, on the stand-in database (nextup2_live.py).
#   python3 tests/nextup2_r2first.py [base] [--only=name,name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, re, pathlib, datetime, uuid
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import nextup2_live as L
BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/')
arg = lambda k: next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith(f'--{k}=')), '')
ONLY, SHOTS = [x.strip() for x in arg('only').split(',') if x.strip()], arg('shots'); T = {}; RES = []
def test(f): T[f.__name__] = f; return f
def ok(c, say, got=None): RES.append(bool(c)); print(('PASS ' if c else 'FAIL ') + say + ('' if c else f'  [{str(got)[:500]}]'), flush=True)
LAPTOP, PHONE = (1440, 900), (390, 844); V = 'main>.view:not([hidden])'; O = '#v-next-up .open'
READY = "document.documentElement.dataset.ready === '1' && window.__nextup && window.__nextup.M.me()"; STILL = "() => !window.__nextup.APP.resting()"
def mod(pg, f, s, a=None): return pg.evaluate("async ([f, s, a]) => { const m = await import(new URL(f, location.href).href); return (new Function('m', 'a', 'M', 'APP', 'return (async () => { ' + s + ' })()'))(m, a, window.__nextup.M, window.__nextup.APP); }", [f, s, a])
flat = lambda s: ' '.join(s.split())
class Copy:
    """the practice copy, Monday 16 March 2026 at 9:00 AM, as one of the team"""
    def __init__(t, p, who='KR', size=LAPTOP, at='', **k):
        t.b = p.chromium.launch(); t.c = t.b.new_context(viewport={'width': size[0], 'height': size[1]}, has_touch=size[0] < 1000, **k); t.pg = t.c.new_page(); t.errs = []; t.pg.on('pageerror', lambda e: t.errs.append(str(e)))
        t.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}{at}'); t.pg.wait_for_function(READY, timeout=60000); t.calm()
    def calm(t): t.pg.wait_for_function(STILL)
    def text(t, sel=V): return flat(t.pg.inner_text(sel))
    def js(t, s, a=None): return t.pg.evaluate(s, a)
    def till(t, s, a=None): t.pg.wait_for_function(s, arg=a, timeout=20000)
    def to(t, h, sel=''): t.js("h => window.__nextup.APP.to(h)", h); t.pg.wait_for_selector(f'{V} {sel or "h1"}'); t.calm()
    def leaf(t, id, a, sel=''): t.js("([i, a]) => window.__nextup.APP.leaf(i, a)", [id, a]); t.pg.wait_for_selector(f'#leaf {sel or "h1"}'); t.calm()
    def job(t, bill, kind=None): t.js("([b, k]) => { const A = window.__nextup.APP, j = window.__nextup.M.jobsFor(b).find(j => !j.done && (!k || j.kind === k)); A.openJob = j.id; A.draw(); }", [bill, kind]); t.till("b => document.querySelector('#v-next-up .open .head')?.innerText.replace(/\\s+/g, ' ').includes(b)", bill); t.calm()
    def press(t, sel, words=None): (t.pg.locator(sel, has_text=words) if words else t.pg.locator(sel)).first.click(); t.calm()
    def shot(t, n):
        if SHOTS: t.pg.screenshot(path=f'{SHOTS}/{n}.png')
    def done(t, name): ok(not t.errs, f'{name}: no script error', t.errs); t.b.close()
def lose(t, table, more=None):
    """the row arrives, and its answer does not"""
    n = []
    def go(r):
        if r.request.method != 'POST': return r.fallback()
        w = r.request.post_data_json; w = w if isinstance(w, list) else [w]; n.append(w)
        for x in w: t.rec.data.setdefault(table, []).append({'id': str(uuid.uuid4()), 'created_at': L.ISO(datetime.datetime.utcnow() + datetime.timedelta(seconds=t.rec.shift or 0)), **(more or {}), **x})
        r.abort()
    t.pg.route(f'**/rest/v1/{table}*', go); return n
def malia(rec): rec.data['people'] = rec.data['people_overview'] = [{'id': 'p-1', 'name': 'Malia Demo', 'email': 'malia@example.test', 'phone': None, 'tags': [], 'titles': [], 'created_at': L.after(days=-9)}]
OURS = ('Failed to load resource', 'ERR_FAILED', 'Failed to fetch', 'ERR_INTERNET')

@test
def words_begun_earlier(p):
    """broken: a draft taken up again went over a teammate's newer words without a word about it"""
    t = Copy(p); n = 'HB 2121'; raw = "m.S.bills.find(b => b.bill_number === 'HB2121')"
    def change(**k): mod(t.pg, 'staff6/data.js', f"Object.assign({raw}, a); M.refresh('fetched');", k)
    change(internal_notes='A: old note'); t.leaf('pinned', n, 'textarea'); b = t.pg.locator('#leaf textarea'); b.click(); b.press('End'); b.press_sequentially(' half a thought'); t.pg.keyboard.press('Escape'); t.till("() => document.querySelector('#leaf').hidden")
    change(internal_notes='B: Patti wrote a long important note'); t.leaf('pinned', n, 'textarea'); s = t.text('#leaf'); ok('As it stands now' in s and 'Patti wrote a long' in s and 'half a thought' in t.pg.input_value('#leaf textarea'), 'the note: hers stands above, mine is in the box', s); t.shot('note-theirs')
    now = lambda k: mod(t.pg, 'staff6/data.js', f"return {raw}[a];", k); t.press('#leaf .u-send'); ok(now('internal_notes').startswith('B: Patti') and 'Save again' in t.text('#undo'), 'the first Save asks, and nothing is written', [now('internal_notes'), t.text('#undo')]); t.press('#leaf .u-send'); t.till("() => document.querySelector('#leaf').hidden"); ok(now('internal_notes') == 'A: old note half a thought', 'the second saves', now('internal_notes'))
    t.leaf('pinned', n, 'textarea'); ok('As it stands now' not in t.text('#leaf'), 'and then nothing is asked any more', t.text('#leaf')); t.js("() => window.__nextup.APP.close()")
    change(nickname='The first name'); t.leaf('billmenu-name', n, 'input'); t.pg.fill('#leaf input', 'Old idea of Kris'); t.pg.keyboard.press('Escape'); t.till("() => document.querySelector('#leaf').hidden"); change(nickname='Name by Patti'); t.leaf('billmenu-name', n, 'input'); t.press('#leaf .u-send'); ok('As it stands now' in t.text('#leaf') and now('nickname') == 'Name by Patti', 'the short name: the same', [t.text('#leaf'), now('nickname')]); t.js("() => window.__nextup.APP.close()")
    t.done('begun earlier'); t = Copy(p, 'NT')      # an admin: nobody else has to say yes to a point
    change(talking_points=['One of ours', 'Two']); t.to('#bill/HB2121/points', '[data-do=changepoint]'); t.press(f'{V} [data-do=changepoint]'); b = t.pg.locator(f'{V} .p-newpt textarea').first; b.fill('One, as Kris has it'); mod(t.pg, 'staff6/data.js', f"{raw}.talking_points = ['One, as Patti has it', 'Two']; document.activeElement.blur(); M.refresh('fetched');"); t.pg.wait_for_function("() => !document.querySelector('main>.view:not([hidden]) .p-newpt')")
    t.press(f'{V} [data-do=changepoint]'); s = t.text(f'{V} .p-newpt'); ok('One, as Patti has it' in s and t.pg.locator(f'{V} .p-newpt textarea').first.input_value() == 'One, as Kris has it', 'a talking point: hers above, mine in the box', s); t.press(f'{V} [data-do=savepoint]'); ok(now('talking_points')[0] == 'One, as Patti has it', 'the first Save asks', now('talking_points')); t.press(f'{V} [data-do=savepoint]'); t.pg.wait_for_function("() => !document.querySelector('main>.view:not([hidden]) .p-newpt')"); ok(now('talking_points')[0] == 'One, as Kris has it', 'the second saves', now('talking_points')); t.done('begun earlier')

@test
def typed_while_it_saves(p):
    """broken: words typed while a save was on its way were lost"""
    t = L.Page(p, setup=lambda rec: (L.quiet(rec), L.key(L.fresh(rec, 0)))[1]); n = t.x; held = []
    t.pg.route('**/rest/v1/activity_log*', lambda r: held.append(r) if r.request.method == 'POST' else r.fallback())
    t.pg.evaluate("n => window.__nextup.APP.leaf('wrote', n)", n); t.pg.wait_for_selector('#leaf .u-form textarea'); t.pg.click('#leaf .u-chip:has-text("Something else")'); b = t.pg.locator('#leaf textarea'); b.click(); b.press_sequentially('It happened'); t.pg.click('#leaf .u-send'); t.pg.wait_for_function("() => window.__nextup.APP.resting()"); b.click(); b.press('End'); b.press_sequentially(' and then more')
    while not held: t.pg.wait_for_timeout(50)
    held[0].fallback(); t.pg.wait_for_function("() => document.querySelector('#leaf textarea')?.value === 'and then more'"); w = t.rec.writes_to('activity_log', 'POST'); ok(len(w) == 1 and w[0]['body']['title'] == 'It happened' if isinstance(w[0]['body'], dict) else True, 'what stood there is saved, and the rest is still in the box', w); t.done('typed on')
    def reads(rec): L.quiet(rec); L.signs(rec); b = L.fresh(rec, 0); d = L.draft(rec, b, L.hearing(rec, b), 'review', submitted_by=L.by(rec, 'KV')['id'], submitted_at=L.after(hours=-3)); return d
    t = L.Page(p, setup=reads); id = t.pg.evaluate("() => window.__nextup.M.nextUp().find(j => j.kind === 'approve')?.id")
    ok(id, 'an approval is there')
    if id:
        held = []; t.pg.route('**/rest/v1/rpc/testimony_transition*', lambda r: held.append(r)); t.pg.evaluate("id => { const A = window.__nextup.APP; A.openJob = id; A.draw(); }", id); t.pg.wait_for_selector(f'{O} [data-do=nx-change]'); t.pg.wait_for_function(STILL); t.pg.click(f'{O} [data-do=nx-change]'); t.pg.fill('#nx-words', 'Say which bill.'); t.pg.click(f'{O} [data-do=nx-send]')
        ro = t.pg.evaluate("() => document.querySelector('#nx-words')?.readOnly"); ok(ro, 'Ask for a change: the box is shut while it goes', ro); t.pg.wait_for_timeout(300); [h.abort() for h in held]; t.pg.wait_for_function("() => document.querySelector('#nx-words') && !document.querySelector('#nx-words').readOnly"); ok(t.pg.input_value('#nx-words') == 'Say which bill.', 'and open again with the words when it failed', t.pg.input_value('#nx-words'))
    t.b.close()

@test
def a_lost_answer(p):
    """broken: a line in a bill's history and a note on a supporter were saved, and the page said "shows what was saved" without them; a message could go twice"""
    t = L.Page(p, setup=lambda rec: (L.quiet(rec), L.key(L.fresh(rec, 0)))[1]); n = t.x; l = lose(t, 'activity_log'); t.pg.evaluate("n => { window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/facts'); window.__nextup.APP.leaf('wrote', n); }", n); t.pg.wait_for_selector('#leaf .u-form textarea'); t.pg.click('#leaf .u-chip:has-text("Something else")'); t.pg.fill('#leaf textarea', 'The clerk called back'); t.pg.click('#leaf .u-send')
    t.pg.wait_for_function("() => /it was saved/.test(document.querySelector('#undo').innerText)", timeout=20000); t.pg.wait_for_function("() => document.querySelector('#leaf').hidden && /The clerk called back/.test(document.querySelector('#v-bill').innerText)", timeout=20000); ok(len(l) == 1, 'the history: it is there, and says so'); t.pg.evaluate("n => window.__nextup.APP.leaf('wrote', n)", n); t.pg.wait_for_selector('#leaf textarea'); ok(t.pg.input_value('#leaf textarea') == '', 'and the box is empty', t.pg.input_value('#leaf textarea')); t.done('history', allow=OURS)
    t = L.Page(p, setup=lambda rec: (L.quiet(rec), rec.me.update(is_admin=True), malia(rec))[1]); pid = 'p-1'
    l = lose(t, 'people_notes'); t.pg.evaluate("id => window.__nextup.APP.to('#supporter/' + id + '/talks')", pid); t.pg.wait_for_selector(f'{V} .u-form textarea', timeout=20000); t.pg.fill(f'{V} .u-form textarea', 'met at the fair'); t.pg.click(f'{V} .u-form .u-send'); t.pg.wait_for_function("() => /it was saved/.test(document.querySelector('#undo').innerText)", timeout=20000); s = flat(t.pg.inner_text(V)); ok('met at the fair' in s and 'None yet' not in s and len(l) == 1, 'a supporter: the note stands on the page', s[:300])
    t.done('note', allow=OURS)
    # A message: offline before the answer and back; and no answer at all, then a reload.
    for how in ('offline', 'reload'):
        t = L.Page(p, setup=lambda rec: (L.quiet(rec), L.key(L.fresh(rec, 0)))[1]); n = t.x; held = []; c = t.pg.context; t.pg.evaluate("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/messages')", n); k = f'[data-draft="say:{n}"]'; t.pg.wait_for_selector(k)
        t.pg.route('**/rest/v1/bill_messages*', lambda r: held.append(r) if r.request.method == 'POST' else r.fallback()); t.pg.fill(k, 'hello one'); t.pg.click(f'{V} [data-do=tell]')
        while not held: t.pg.wait_for_timeout(50)
        w = held[0].request.post_data_json; w = w[0] if isinstance(w, list) else w; t.rec.data.setdefault('bill_messages', []).append({'id': 990001, 'created_at': L.after(seconds=0), 'deleted_at': None, **w})
        if how == 'offline': c.set_offline(True); held[0].abort(); t.pg.wait_for_function("() => /offline/.test(document.querySelector('#undo').innerText)"); ok(t.pg.input_value(k) == 'hello one', 'offline: the words are still there', t.pg.input_value(k)); c.set_offline(False)
        else: t.pg.reload(); t.pg.wait_for_function(READY, timeout=20000); t.pg.evaluate("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/messages')", n)
        t.pg.wait_for_function("k => { const b = document.querySelector(k); return b && b.value === '' && /hello one/.test(document.querySelector('#v-bill').innerText); }", arg=k, timeout=20000); ok(True, f'{how}: it is in the list, and its box is empty'); t.b.close()

@test
def two_tabs_one_box(p):
    """sending in one tab leaves the other tab's words for the same bill alone"""
    t = L.Page(p, setup=lambda rec: (L.quiet(rec), L.key(L.fresh(rec, 0)))[1]); n = t.x; two = t.pg.context.new_page(); two.goto(L.BASE + '/nextup2.html'); two.wait_for_function(READY); k = f'[data-draft="say:{n}"]'
    for pg, words in ((t.pg, 'short note'), (two, 'a long careful message')): pg.evaluate("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/messages')", n); pg.wait_for_selector(k); pg.fill(k, words)
    t.pg.click(f'{V} [data-do=tell]'); t.pg.wait_for_function("k => document.querySelector(k)?.value === ''", arg=k); two.reload(); two.wait_for_function(READY); two.evaluate("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/messages')", n); two.wait_for_selector(k); ok(two.input_value(k) == 'a long careful message', 'they are there after a reload', two.input_value(k)); t.b.close()

@test
def on_paper(p):
    """broken: upright, a list of bills printed names of one or two letters a line; an open panel printed its top twice and never its end"""
    t = Copy(p); t.to('#bills?who=me', '.li-r'); t.pg.emulate_media(media='print'); t.js("() => { document.querySelector('.li-t').style.width = '700px'; }")
    r = t.js("() => [...document.querySelectorAll('.li-r')].map(x => { const c = x.querySelector('.li-c'), b = c.querySelector('b'); return [c.getBoundingClientRect().width, c.scrollWidth - c.clientWidth, b.textContent, b.getClientRects().length]; })"); ok(len(r) > 20 and all(w > 280 and o <= 1 and n <= 2 for w, o, _, n in r) and any('Youth mental health app pilot' in x[2] for x in r), 'every name has the width, whole, in two lines at most', r[:4])
    t.pg.emulate_media(media='screen'); t.to('#picture'); t.leaf('update', ''); t.pg.emulate_media(media='print')
    r = t.js("() => { const l = document.querySelector('#leaf'), b = l.querySelector('.leaf-body'); return [getComputedStyle(l).position, getComputedStyle(b).overflowY, b.scrollHeight - b.clientHeight, getComputedStyle(document.querySelector('#page')).display, l.getBoundingClientRect().height]; }"); ok(r[:2] == ['static', 'visible'] and r[2] <= 1 and r[3] == 'none' and r[4] > 1000, 'an open panel stands in full, and the page behind it is left out', r); t.done('on paper')

@test
def a_stylesheet_that_does_not_come(p):
    """a page without one of its stylesheets stood there as bare text, and said nothing"""
    b = p.chromium.launch(); pg = b.new_page(); n = []; pg.route('**/nextup2/style.css*', lambda r: (n.append(1), r.abort())); pg.goto(f'{BASE}/nextup2.html?demo=1&as=KR'); pg.wait_for_selector('#bare'); ok('did not load' in pg.inner_text('body') and 'Try again' in pg.inner_text('body') and not pg.is_visible('#page') and len(n) == 2, 'asked for twice, then it says so', [pg.inner_text('body')[:200], n]); b.close()
    b = p.chromium.launch(); pg = b.new_page(); n = []; pg.route('**/nextup2/style.css*', lambda r: (n.append(1), r.abort() if len(n) == 1 else r.fallback())); pg.goto(f'{BASE}/nextup2.html?demo=1&as=KR'); pg.wait_for_function(READY, timeout=60000); ok(len(n) == 2 and not pg.locator('#bare').count() and pg.evaluate("() => getComputedStyle(document.querySelector('header')).display") != 'block', 'lost once: fetched again, and nobody notices', n); b.close()

# --- the words for late, and who has to act ---
@test
def one_word_for_late(p):
    """confusing: behind, past the deadline, late; and a list that told Lauren to fix what Patti has"""
    t = Copy(p); s = t.text('#v-next-up .nx-side'); ok('Late, accepted until 1:10 PM' in s, 'the card beside the job', s); ok('Patti: testimony for SB 3234, 30 minutes left' in s, 'the yellow line says what it is about', s)
    t.to('#picture?who=all'); s = t.text(); ok('Late by our own day, the Capitol’s deadline is 9:30 AM' in s and 'Late, still accepted until 1:10 PM' in s and 'ehind' not in s and 'Past the' not in s, 'Big Picture', s[:900])
    t.to('#picture/team', '.team-rows'); s = t.text(); ok('2 late by our own day' in s and 'ehind' not in s, 'the team’s day', s[:400]); ok('wait for approval' in t.text('#v-picture-team aside'), 'the number of testimonies', t.text('#v-picture-team aside')); t.press('#v-picture-team aside .team-h', 'for approval'); t.till("() => location.hash.startsWith('#bills/testimony')"); ok('state=approve' in t.js('() => location.hash'), 'opens them all, not the first one', t.js('() => location.hash'))
    t.to('#bills?who=all', '.li-r'); s = t.text(); ok('Patti fixes testimony by 9:30 AM' in s and 'Late, accepted until 1:10 PM' in s, 'the list of bills', s[:700]); t.to('#bills/testimony?who=all', '.li-r'); s = t.text(); ok('Late, still accepted' in s and 'Heard without us' in s and 'Behind' not in s, 'the list of testimony', s[:500])
    t.to('#next-up/all', '.wy'); ok('Late Fix the testimony Youth mental health' in t.text(), 'all with you: Late where the hour stands', t.text()[:500]); t.done('late')

@test
def bills_by_the_day_they_stop(p):
    """worse: the ones with a hearing stood without the day by which they must pass"""
    t = Copy(p); t.to('#bills?who=all&group=by', '.li-g h2'); g = [flat(x) for x in t.pg.locator(f'{V} .li-g h2').all_inner_texts()]; ok(any(x.startswith('Must have a hearing by') for x in g) and any(x.startswith('Have a hearing, must pass by') for x in g), 'two kinds of groups, each with its day', g); t.shot('gate')
    n = t.js("() => document.querySelectorAll('main>.view:not([hidden]) .li-r').length"); ok(f'{n} bills' in t.text(), 'every bill stands in one of them, and in one only', [n, t.text()[:200]]); t.done('by day'); t = Copy(p, 'NT'); t.to('#bills?who=me', '.li-r'); s = t.text()
    ok('on your issues that somebody else leads' in s, 'an issue’s owner is told of the ones others lead', s[-400:]); t.press(f'{V} .li-rest', 'on your issues'); t.till("() => /only=owned/.test(location.hash)"); ok('HB 2300' in t.text() and 'HB 2296' in t.text(), 'and sees them', t.text()[:600]); f = t.js("async () => JSON.stringify((await import(new URL('nextup2/facts.js', location.href).href)).facts('HB 428'))"); ok('Moving this year' in f and 'HB 2208' in f, 'the resting bill of the same name says which one moves now', f[:600]); t.done('owned')

@test
def taking_back(p):
    """worse: Cmd Z did nothing, and Back closed the list with the panel beside it"""
    t = Copy(p); t.job('SB 3025'); t.press(O + ' [data-do=finish]'); t.till("() => !document.querySelector('#undo').hidden"); t.calm(); t.js("() => { document.querySelector('#undo').hidden = true; }"); t.pg.keyboard.press('ControlOrMeta+z'); t.till("() => !document.querySelector('#undo').hidden"); ok('SB 3025' in t.text('#undo') and 'Press again' in t.text('#undo'), 'Cmd Z first says what it would take back', t.text('#undo'))
    t.pg.keyboard.press('ControlOrMeta+z'); t.till("() => window.__nextup.M.jobsFor('SB 3025').some(j => j.kind === 'file' && !j.done)"); ok(True, 'and then does'); t.to('#bills?who=all', '.li-r'); h = t.js('() => location.hash'); t.pg.locator(f'{V} .li-r .li-go').nth(3).click(); t.calm(); t.till("() => /open=/.test(location.hash)"); ok('Stage' not in t.text(f'{V} .li-side'), 'the panel beside the list says what the bill does, not its stage twice', t.text(f'{V} .li-side')[:300])
    t.pg.go_back(); t.till("() => !/open=/.test(location.hash)"); ok(t.js('() => location.hash') == h and t.pg.locator(f'{V} .li-r').count() > 10, 'Back closes the panel and leaves the list', t.js('() => location.hash')); t.done('back')

@test
def handing_on(p):
    """confusing: nobody said whether the person was told"""
    t = Copy(p); t.job('HB 1562'); t.js("() => { const A = window.__nextup.APP; A.verbs['nx-give'](A.openJob); }"); t.pg.wait_for_selector(O + ' [data-do=give]'); t.press(O + ' [data-do=give]', 'Kevin'); t.till("() => !document.querySelector('#undo').hidden"); s = t.text('#undo'); ok('Kevin has not been told' in s and 'Tell Kevin' in s and 'Undo' in s, 'it says so, with the way to tell him', s); t.done('given')
    t = Copy(p, size=PHONE); s = t.text(O); ok(s.index('10 with you') < s.index('Patti: testimony') < s.index('HIPHI supports'), 'on a phone the count and the alarm stand above the testimony', s[:400]); ok(t.pg.locator('#v-next-up .nx-all').count() == 1 and t.pg.locator('#v-next-up .nx-yellow').count() == 1, 'each once'); ok(t.pg.locator('#v-next-up .nx-card').count() == 1, 'one job comes next on a phone, where a laptop has room for two'); t.shot('phone'); t.done('phone')

@test
def sorting(p):
    """confusing: closing lost the answers without a word, and choosing an issue gave the bill to somebody else"""
    t = Copy(p); t.leaf('sort', None, '[data-do=sort]'); n = t.js("() => window.__nextup.APP.toSort"); t.press('#leaf [data-do=sort][data-b=work]'); ok('Save, next bill' in t.text('#leaf .p-foot'), 'the button says that it saves', t.text('#leaf .p-foot')); t.press('#leaf [data-do=newothers]'); b = t.pg.locator('#leaf [data-newissue]'); name = t.js("() => document.querySelector('#sort-issues option:nth-child(5)').value"); b.fill(name); t.calm(); t.till("n => [...document.querySelectorAll('#leaf [data-do=newissue][aria-pressed=true]')].some(e => e.innerText.includes(n))", name); ok(True, 'an issue is typed')
    ok(t.js("() => { const l = [...document.querySelectorAll('#leaf [data-do=newwho][aria-pressed=true]')]; return l.length === 1 && /^You/.test(l[0].innerText); }"), 'the lead shown stays', t.text('#leaf')); t.pg.keyboard.press('Escape'); t.till("() => document.querySelector('#leaf').hidden && /not sorted yet/.test(document.querySelector('#undo').innerText)"); ok(t.js("() => window.__nextup.APP.toSort") == n, 'nothing was saved'); t.press('#undo button', 'Back to it'); t.pg.wait_for_selector('#leaf [data-do=newwho]'); ok(t.js("n => [...document.querySelectorAll('#leaf [data-do=newissue][aria-pressed=true]')].some(e => e.innerText.includes(n))", name), 'and the answers are still there', t.text('#leaf')); t.done('sort')

@test
def asked_today(p):
    """worse: with the chair asked, the first page forgot the bill"""
    t = Copy(p, 'JM'); t.job('SB 11'); t.press(O + ' [data-do=finish]'); t.till("() => document.querySelector('#v-next-up .open[data-k=all]')"); t.calm(); s = t.text(O); ok('asked for SB 11 today, no answer yet' in s and 'stops Thu 19 March' in s, 'it says what is still open', s); t.press(O + ' [data-do=answer]'); t.pg.wait_for_selector('#leaf h1'); ok(True, 'and opens the answer'); t.done('asked')
    t = Copy(p, 'NT'); s = t.text('#v-next-up .nx-side'); ok('Ask for 10 hearings 3 by this day: ' in s and 'SB 2211' in s, 'whoever runs the team sees which hearings come next', s); t.shot('manager'); t.done('manager')

@test
def the_teams_day_on_a_phone(p):
    """small: the words for late ran into the buttons, or past the edge"""
    for who, w in (('KV', 390), ('LR', 360)):
        t = Copy(p, who, (w, 844)); t.to('#picture/team', '.team-rows'); r = t.js("() => [...document.querySelectorAll('.team-rows li')].filter(l => { const g = document.createRange(), d = l.querySelector('.picture-do').getBoundingClientRect(); g.selectNodeContents(l.querySelector('.picture-what')); return [...g.getClientRects()].some(b => b.right > innerWidth || b.width > 1 && b.right > d.left + 1 && b.bottom > d.top + 2 && b.top < d.bottom - 2); }).map(l => l.innerText)"); ok(not r, f'{who} {w}: every word ends before the buttons', r); t.shot(f'team-{w}'); t.done(f'team {w}')

@test
def a_saved_list_open(p):
    """small: renaming or removing it stood only at the foot of the filter"""
    t = Copy(p); t.to('#bills?who=all&hearing=have', '.li-r'); mod(t.pg, 'nextup2/data2.js', "await m.saveList('bills', 'With a hearing', { who: 'all', hearing: 'have' }); APP.draw();"); t.press(f'{V} .li-do button', 'This list'); s = t.text('#u-menu'); ok('Rename this list' in s and 'Remove this list' in s, 'both stand in More while it is open', s)
    t.press('#u-menu button', 'Rename this list'); i = t.pg.locator(f'{V} .fi-form input').first; b = i.bounding_box(); ok(i.input_value() == 'With a hearing' and b and b['y'] < 860 and i.evaluate('e => e === document.activeElement'), 'Rename opens the box for its name, in sight, and the keyboard is in it', [i.input_value(), b]); t.done('saved list')

# --- more checks are put in above this line ---
with sync_playwright() as p:
    for n, f in T.items():
        if ONLY and not any(o in n for o in ONLY): continue
        try: f(p)
        except Exception as e: ok(False, f'{n}: ran to its end', repr(e))
print(f'{len(RES)} checks, {RES.count(False)} failed'); sys.exit(0 if all(RES) else 1)
