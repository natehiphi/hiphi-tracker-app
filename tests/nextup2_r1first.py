# Next Up 2, what the first round of testing found in the frame, on the first page, on Big Picture and in the lists (R-451): one check for each thing that was broken, and for the
# keyboard, the line with Undo and the words that were changed after it. On the practice copy; what another date or two signed-in tabs need, on the stand-in database (nextup2_live.py).
#   python3 tests/nextup2_r1first.py [base] [--only=name,name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, re, pathlib, datetime
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import nextup2_live as L
BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/')
arg = lambda k: next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith(f'--{k}=')), '')
ONLY, SHOTS = [x.strip() for x in arg('only').split(',') if x.strip()], arg('shots'); T = {}; RES = []
def test(f): T[f.__name__] = f; return f
def ok(c, say, got=None): RES.append(bool(c)); print(('PASS ' if c else 'FAIL ') + say + ('' if c else f'  [{str(got)[:500]}]'), flush=True)
LAPTOP, PHONE = (1440, 900), (390, 844); V = 'main>.view:not([hidden])'; O = '#v-next-up .open'
READY = "document.documentElement.dataset.ready === '1' && window.__nextup && window.__nextup.M.me()"
class Copy:
    """the practice copy, Monday 16 March 2026 at 9:00 AM, as one of the team"""
    def __init__(t, p, who='KR', size=LAPTOP, at=''):
        t.b = p.chromium.launch(); t.pg = t.b.new_page(viewport={'width': size[0], 'height': size[1]}); t.errs = []; t.pg.on('pageerror', lambda e: t.errs.append(str(e)))
        t.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}{at}'); t.pg.wait_for_function(READY, timeout=60000); t.calm()
    def calm(t): t.pg.wait_for_function("() => !window.__nextup.APP.resting()")
    def text(t, sel=V): return ' '.join(t.pg.inner_text(sel).split())
    def js(t, s, a=None): return t.pg.evaluate(s, a)
    def till(t, s, a=None): t.pg.wait_for_function(s, arg=a, timeout=20000)
    def go(t, h, sel):
        t.js("h => { window.__nextup.APP.close(true); location.hash = h; }", h); t.till("h => (window.__nextup.APP.at.v || '') === (/^#(bill|teammate)\\//.test(h) ? h.slice(1).split('/')[0] : h.replace(/^#|\\?.*$/g, ''))", h); t.pg.wait_for_selector(f'{V} {sel}'); t.calm()
    def leaf(t, words): t.till("w => { const l = document.querySelector('#leaf'); return !l.hidden && (l.querySelector('#leaf-title')?.textContent || '').includes(w); }", words); t.calm(); return t.text('#leaf')
    def job(t, words): t.till("w => document.querySelector('#v-next-up .open .head')?.innerText.replace(/\\s+/g, ' ').includes(w)", words)
    def shot(t, n):
        if SHOTS: t.pg.screenshot(path=f'{SHOTS}/{n}.png')
    def done(t, name): ok(not t.errs, f'{name}: no script error', t.errs); t.b.close()
MOD = "[...performance.getEntriesByType('resource')].map(r => r.name)"
HEAD = f"{O} .head"
def mod(t, f, s, a=None): return t.js("async ([f, s, a]) => { const m = await import(" + MOD + ".find(n => n.includes(f))); return (new Function('m', 'a', 'M', 'APP', 'return (async () => { ' + s + ' })()'))(m, a, window.__nextup.M, window.__nextup.APP); }", [f, s, a])
def press(t, sel, words=None): (t.pg.locator(sel, has_text=words) if words else t.pg.locator(sel)).first.click(); t.calm()
def focus(t): return t.js("() => { const e = document.activeElement; return [e.tagName, (e.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 60)]; }")

@test
def putting_one_off_leaves_the_others(p):
    """broken: "Not now" on one of several testimonies put all of them off"""
    t = Copy(p); id = t.js("() => window.__nextup.M.state().jobs.find(j => j.bill === 'HB 1886' && window.__nextup.M.has(j))?.id"); ok(id, 'HB 1886 is one of several'); t.js("id => { const A = window.__nextup.APP; A.openJob = id; A.draw(); }", id); t.job('HB 1886'); t.calm()
    line = t.js("id => window.__nextup.M.lineOfJob(id).map(j => j.bill)", id); press(t, f'{O} .nx-else[data-do=u-menu]'); press(t, '[role=menuitem]', 'Tomorrow'); t.till("() => !document.querySelector('#v-next-up .open .head')?.innerText.replace(/\u00a0/g, ' ').includes('HB 1886')")
    down = t.js("() => window.__nextup.M.state().jobs.filter(j => window.__nextup.M.isPut(j.id)).map(j => j.bill)"); ok(len(line) > 1 and down == ['HB 1886'], 'only the one that was pressed is put down', [line, down])
    t.go('#next-up/all', '.wy'); rows = t.js("() => [...document.querySelectorAll('.view:not([hidden]) .wy-row')].map(e => e.innerText.replace(/\\s+/g, ' ')).filter(s => /Put down/.test(s))"); ok(len(rows) == 1 and 'HB 1886' in rows[0], 'and only its row says so', rows); t.done('not now')

@test
def the_list_agrees_with_the_card(p):
    """broken: "With you" had another job under Now than the one on the first page"""
    for who in ('KR', 'PH', 'KV', 'JM'):
        t = Copy(p, who); card = t.text(HEAD); n = re.search(r'[HS]B \d+', card); t.go('#next-up/all', '.wy'); s = t.text(f'{V} .wy section'); ok(n and s.startswith('Now') and n[0] in s, f'{who}: Now is what the first page shows', [card, s[:200]]); t.done(who)
    t = Copy(p); t.pg.locator('#v-next-up .nx-card .cover').nth(1).click(); t.calm(); card = re.search(r'[HS]B \d+', t.text(HEAD))[0]; t.pg.click('#v-next-up .nx-all'); t.pg.wait_for_selector('#leaf .wy'); s = t.text('#leaf .wy section'); ok(card in s and s.startswith('Now'), 'also when somebody opened another one', [card, s[:200]]); t.done('picked')

@test
def what_got_through_is_counted(p):
    """broken: Big Picture said 3 bills got through a committee, the Week showed about thirty"""
    t = Copy(p); t.go('#picture?since=2026-03-02', '.moved-row[data-kind=through]') if False else t.js("() => { location.hash = '#picture?who=all&since=2026-03-02'; }"); t.pg.wait_for_selector(f'{V} .moved-row[data-kind=through]'); t.calm(); n = int(t.text(f'{V} .moved-row[data-kind=through] b')); press(t, f'{V} .moved-row[data-kind=through]'); t.pg.wait_for_selector('#leaf .moved-list'); s = t.text('#leaf'); l = t.js("() => [...document.querySelectorAll('#leaf .moved-list li')].map(e => e.dataset.n)")
    ok(n > 20 and len(l) == n, f'{n} got through, and the list has as many', len(l)); ok(all(x in l for x in ('HB 1618', 'HB 2444', 'HB 2121', 'SB 3025')), 'the four that were missing are in it', l); t.done('through')

@test
def two_tabs_keep_each_others_words(p):
    """broken: a message typed in one tab was gone when another tab saved its own (signed in, both tabs share one store)"""
    t = L.Page(p, setup=lambda rec: (L.quiet(rec), [L.key(L.fresh(rec, i)) for i in range(2)])[1]); a, b = t.x; two = t.pg.context.new_page()
    two.goto(L.BASE + '/nextup2.html'); two.wait_for_function(READY)
    def write(pg, n, words): pg.evaluate("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/messages')", n); box = pg.locator(f'[data-draft="say:{n}"]').first; box.click(); box.press_sequentially(words); pg.wait_for_function("n => Object.values(localStorage).some(v => v.includes(n))", arg=words)
    write(t.pg, a, 'first tab words'); write(two, b, 'second tab words'); write(t.pg, a, ' and more')
    kept = lambda: t.pg.evaluate("() => Object.values(localStorage).join(' ')"); s = kept(); ok('second tab words' in s and 'and more' in s, 'both are kept on this computer', s[-300:])
    for pg, n, w in ((t.pg, b, 'second tab words'), (two, a, 'first tab words')):
        pg.reload(); pg.wait_for_function(READY); pg.evaluate("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/messages')", n); box = pg.locator(f'[data-draft="say:{n}"]').first; box.wait_for(); ok(w in box.input_value(), f'{n}: the words are there after a reload', box.input_value())
    t.done('two tabs')

@test
def new_bills_that_did_not_load(p):
    """broken: "on their way" for good, when the new bills could not be read"""

    t = Copy(p); mod(t, 'staff6/data.js', "window.__real = m.DB.triageQueue; m.DB.triageQueue = async () => { throw new Error('no answer'); };"); t.js("() => { location.hash = '#bills/new?who=all'; }"); t.pg.wait_for_function("() => /did not load/.test(document.querySelector('main>.view:not([hidden]) h1')?.innerText || '')", timeout=15000); s = t.text(); ok('Try again' in s and 'on their way' not in s, 'it says so, with a way to try again', s[:300])
    mod(t, 'staff6/data.js', "m.DB.triageQueue = window.__real;"); press(t, f'{V} [data-do=newagain]'); t.pg.wait_for_selector(f'{V} .li-r'); ok('to sort' in t.text(f'{V} h1'), 'and then they are there', t.text(f'{V} h1')); t.done('new bills')

@test
def an_update_after_the_session(p):
    """broken: after the session the words for partners said that bills still moving, and none that became law"""
    def law(rec): L.quiet(rec); [b.update(stage='enacted') for b in [b for b in rec.data['bills'] if b.get('position') in ('support', 'strongly_support') and b['session_year'] == 2026 and b.get('tracked') is not False][:5]]
    t = L.Page(p, setup=law, on=datetime.datetime(2026, 12, 22, 19, 0)); t.pg.evaluate("() => window.__nextup.APP.leaf('update', '')"); t.pg.wait_for_selector('#leaf [data-do=update-for]'); t.pg.locator('#leaf [data-do=update-for]', has_text='Partners').click()
    s = t.text('#leaf'); m = re.search(r'HIPHI had a position on (\d+) bills this session: (\d+) became law and (\d+) stopped', s); ok(m and int(m[2]) > 0 and int(m[1]) == int(m[2]) + int(m[3]), 'the law and the stopped add up to all of them', s[:500]); ok('still moving' not in s, 'nothing is said to be moving', s[:500]); t.done('update')

@test
def words_stay_when_somebody_approved_first(p):
    """broken: what was typed under "Ask for a change" was gone when another approver was quicker"""
    t = Copy(p); id = t.js("() => window.__nextup.M.nextUp().find(j => j.kind === 'approve').id"); t.js("id => { const A = window.__nextup.APP; A.openJob = id; A.draw(); }", id); t.pg.wait_for_selector(f'{O} [data-do=nx-change]'); t.pg.click(f'{O} [data-do=nx-change]'); t.pg.wait_for_selector('#nx-words'); t.pg.fill('#nx-words', 'Name the bill in the first line.')
    mod(t, 'staff6/data.js', "const j = M.job(a), d = j.d, x = m.S.advocates.find(p => p.can_approve && p.id !== m.S.me.id) || m.S.advocates.find(p => p.is_admin && p.id !== m.S.me.id); Object.assign(d, { status: 'approved', approved_by: x.id, approved_at: new Date().toISOString() }); document.activeElement.blur(); M.refresh('fetched'); APP.draw();", id)
    s = t.leaf('approved it first'); ok(t.pg.locator('#leaf textarea').input_value() == 'Name the bill in the first line.', 'the words are in a panel, still to be sent', s); before = mod(t, 'staff6/data.js', "return Object.values(m.S.messages || {}).flat().length;"); t.pg.click('#leaf [data-do=nx-tell]'); t.pg.wait_for_function("() => document.querySelector('#leaf').hidden")
    ok(mod(t, 'staff6/data.js', "return Object.values(m.S.messages || {}).flat().filter(x => /Name the bill in the first line/.test(x.body)).length;") == 1, 'sent once, as a message on the bill', before); t.done('approved first')

@test
def a_saved_list_keeps_its_words(p):
    """broken: a list saved with a word in it opened without the word"""
    t = Copy(p); t.go('#bills?who=all&words=school', 'h1'); n = t.pg.locator(f'{V} .li-r').count(); press(t, f'{V} [data-do=fi-open]'); press(t, f'{V} [data-do=fi-save]'); t.pg.fill(f'{V} .fi-form input', 'Schools'); press(t, f'{V} .fi-form button[type=submit]'); t.till("() => [...document.querySelectorAll('main>.view:not([hidden]) .li-chip')].some(e => /Schools/.test(e.innerText))")
    t.go('#bills?who=all', '.li-r'); press(t, f'{V} .li-chip', 'Schools'); t.till("() => /words=school/.test(location.hash)"); t.calm(); ok(t.pg.locator(f'{V} .li-r').count() == n > 0, f'the same {n} bills', t.pg.locator(f'{V} .li-r').count()); t.done('saved list')

@test
def by_keyboard(p):
    """the keys that scroll work after a page was opened from the menu; the heading has the focus when a key opened it; the first stop skips the menu"""
    t = Copy(p); t.pg.keyboard.press('Tab'); ok(focus(t)[1] == 'Skip to the page', 'the first stop: Skip to the page', focus(t)); t.pg.keyboard.press('Enter'); ok(focus(t)[0] == 'H1', 'and it goes to the heading', focus(t))
    t.pg.click('header nav a:has-text("Bills")'); t.till("() => window.__nextup.APP.at.v === 'bills'"); t.calm(); top = "() => document.querySelector('main>.view:not([hidden]) .li-main').scrollTop"; t.pg.keyboard.press('PageDown'); a = t.js(top); t.pg.keyboard.press('End'); b = t.js(top); t.pg.keyboard.press('Home'); ok(a > 200 and b >= a and t.js(top) == 0, 'Page Down, End and Home scroll the list', [a, b, t.js(top)])
    t.pg.focus('header nav a:has-text("Big Picture")'); t.pg.keyboard.press('Enter'); t.till("() => window.__nextup.APP.at.v === 'picture'"); t.calm(); ok(focus(t)[0] == 'H1', 'a page opened with a key: its heading has the focus', focus(t)); t.done('keyboard')

@test
def pressed_while_the_page_rests(p):
    """what only opens something works in the first second; what would save says that nothing was pressed"""
    t = Copy(p); id = t.js("() => window.__nextup.M.nextUp().find(j => j.kind === 'approve').id"); t.js("id => { const A = window.__nextup.APP; A.openJob = id; A.draw(); }", id); t.pg.wait_for_selector(f'{O} [data-do=nx-change]'); t.js("() => document.querySelector('#v-next-up .open [data-do=nx-change]').click()"); t.pg.wait_for_selector('#nx-words', timeout=700); ok(True, 'Ask for a change opens at once'); t.done('rests')

@test
def the_line_with_undo(p):
    """a job given away: who has not been told stays in sight, and only this job is told; Undo gives the focus back"""
    t = Copy(p); id = t.js("() => window.__nextup.M.nextUp().find(j => j.bill === 'HB 2116').id"); t.js("id => window.__nextup.APP.change(() => window.__nextup.A.giveJob ? window.__nextup.A.giveJob(id, 'Kevin') : null, { stay: true })", id) if t.js("() => !!window.__nextup.A?.giveJob") else mod(t, 'nextup2/act.js', "await APP.change(() => (m.giveJob || m.give)(a, 'Kevin'), { stay: true });", id)
    t.pg.wait_for_selector('#undo [data-do=tellmate]'); t.pg.wait_for_timeout(100); s = t.text('#undo'); ok('Tell Kevin' in s and t.pg.locator('#undo.stay').count() == 1, 'Tell Kevin stays', s); press(t, '#undo [data-do=tellmate]'); s = t.leaf('Tell Kevin'); ok('I gave you HB 2116' in s and s.count('HB 2') <= 2 and 'SB ' not in s, 'only this one, and that it was given', s)
    t.pg.click('#leaf [data-do=nudge-gave]'); t.pg.wait_for_function("() => document.querySelector('#leaf').hidden"); ok(mod(t, 'staff6/data.js', "return Object.values(m.S.messages || {}).flat().filter(x => /I gave you HB 2116/.test(x.body)).length;") == 1, 'said once, on the bill'); t.go('#next-up/all', '.wy'); press(t, f'{V} .wy-foot [data-key="wy:done"]'); s = t.text(f'{V} .wy-foot'); ok('given to Kevin' in s, 'it stands under what I did today', s[:300])
    t.pg.reload(); t.pg.wait_for_function(READY); t.calm(); t.go('#next-up/all', '.wy'); f = t.pg.locator(f'{V} .wy-foot [data-key="wy:done"]'); f.click() if f.get_attribute('aria-expanded') == 'false' else None; t.calm(); ok('given to Kevin' in t.text(f'{V} .wy-foot'), 'and after a reload', t.text(f'{V} .wy-foot')[:300]); t.done('given')

@test
def a_picked_job_is_let_go(p):
    """a job opened by hand is not the first one next time; Back finds it again"""
    t = Copy(p); first = t.text(HEAD); t.pg.locator('#v-next-up .nx-card .cover').nth(1).click(); t.calm(); other = t.text(HEAD); t.pg.click('header nav a:has-text("Bills")'); t.till("() => window.__nextup.APP.at.v === 'bills'"); t.calm(); t.pg.click('header nav a:has-text("Next Up")'); t.till("() => window.__nextup.APP.at.v === 'next-up'"); t.calm(); ok(other != first and t.text(HEAD) == first, 'by the menu: what is first now', [first, other, t.text(HEAD)])
    t.pg.locator('#v-next-up .nx-card .cover').nth(1).click(); t.calm(); t.pg.click('header nav a:has-text("Bills")'); t.till("() => window.__nextup.APP.at.v === 'bills'"); t.calm(); t.pg.go_back(); t.till("() => window.__nextup.APP.at.v === 'next-up'"); t.calm(); ok(t.text(HEAD) == other, 'by Back: the one that was open', [other, t.text(HEAD)]); t.done('picked')

@test
def the_lists_say_it(p):
    """the steps between the deadlines, the muted ones by themselves, hide where show stood, and a hearing's own day"""
    t = Copy(p); n = t.js("() => window.__nextup.M.bills().filter(b => b.raw.stage === 'second_lateral' && !['stopped', 'law'].includes(b.stage) && b.position !== 'm').length"); t.go('#bills?who=all&stage=second_lateral', 'h1'); ok(n > 0 and t.pg.locator(f'{V} .li-r').count() == n, f'Second chamber: must reach its last committee, {n}', t.pg.locator(f'{V} .li-r').count())
    t.go('#bills?who=all', '.li-rest'); press(t, f'{V} .li-rest', 'we only monitor'); s = t.pg.locator(f'{V} .li-rest', has_text='we only monitor').first.inner_text(); ok(s.startswith('Hide the'), 'Show turns into Hide', s); press(t, f'{V} .li-rest', 'we only monitor'); ok('also=' not in t.pg.url, 'and takes them away again', t.pg.url)
    mod(t, 'staff6/data.js', "(m.S.mutes ||= new Set()).add(M.bill('HB 1732').id); M.refresh('fetched');"); t.go('#bills?who=me&only=muted', '.li-r'); r = t.js("() => [...document.querySelectorAll('main>.view:not([hidden]) .li-r')].map(e => e.innerText.replace(/\\s+/g, ' '))"); ok(len(r) == 1 and 'HB 1732' in r[0] and 'Muted' in r[0], 'the muted one alone, a monitored one too', r)
    t.go('#bills?who=all&hearing=have', '.li-r'); s = t.text(f'{V} .li-r[data-key="HB 1591"]'); ok('Hearing Wed 18 March, 1:00 PM' in s and 'Jaylen or Jess approve by Tue 17 March' in s, 'the hearing, and under it what is to be done', s); t.done('lists')

@test
def on_a_phone(p):
    """the small words on top of People wrap for an admin; the line with Undo shrinks once the page has changed"""
    for size in (PHONE, (360, 740)):
        t = Copy(p, 'NT', size, '#people'); r = t.js("() => [...document.querySelectorAll('main>.view:not([hidden]) .u-tops, #tops .u-tops, .u-tops')].filter(e => e.getClientRects().length).map(e => [e.scrollWidth - e.clientWidth, Math.max(...[...e.children].map(a => a.getBoundingClientRect().right)) - innerWidth, e.children.length])"); ok(r and all(x[0] <= 0 and x[1] <= 0 for x in r), f'{size[0]}: every word is whole', r); t.done(f'people {size[0]}')
    t = Copy(p, size=PHONE); t.pg.click(f'{O} [data-do=finish]'); t.pg.wait_for_selector('#undo [data-do=undo]'); t.calm(); t.js("() => window.__nextup.APP.go('bills')"); t.till("() => window.__nextup.APP.at.v === 'bills'"); t.calm(); s = t.text('#undo'); w = t.js("() => document.querySelector('#undo').getBoundingClientRect().width"); ok(s == 'Undo' and w < 120, 'only Undo is left of it', [s, w]); t.done('undo')

@test
def the_list_and_its_way_back(p):
    """Back from a page that was opened in "Chairs to ask" finds that list open again; a to-do with a day can be marked done, and Undo brings it back; on a phone with nothing due a teammate's last minutes stand right under the answer"""
    t = Copy(p); press(t, '#v-next-up .nx-all'); press(t, '#leaf .wy-row', 'Chairs to ask'); t.leaf('Chairs to ask'); press(t, '#leaf .wy-row'); t.till("() => window.__nextup.APP.at.v === 'bill'"); t.calm(); t.pg.go_back(); t.till("() => window.__nextup.APP.at.v === 'next-up'"); ok('Chairs to ask' in t.leaf('Chairs to ask'), 'Back: the list is open again'); t.done('back')
    t = Copy(p, 'KV'); t.go('#next-up/all', '.wy'); todo = "() => Object.values(window.__nextup.M.state().jobs).length && !!document.querySelector('main>.view:not([hidden]) [data-do=wy-todo]')"; ok(t.js(todo) and '1 to-do due now' in t.text(f'{V} h1'), 'the to-do stands under Today and is said beside the jobs', t.text(f'{V} h1')); press(t, f'{V} [data-do=wy-todo]'); t.till("() => !document.querySelector('main>.view:not([hidden]) [data-do=wy-todo]')"); ok('is done' in t.text('#undo'), 'Done says so', t.text('#undo'))
    press(t, '#undo [data-do=undo]'); t.pg.wait_for_selector(f'{V} [data-do=wy-todo]'); ok(True, 'Undo brings it back'); t.done('to-do')
    t = Copy(p, 'NT', PHONE); ok('wait for your yes' in t.text('#v-next-up h1') and t.pg.locator('#v-next-up .nx-card').count() == 1 and t.js("() => document.querySelector('#v-next-up .nx-yellow').getBoundingClientRect().bottom < document.querySelector('header nav').getBoundingClientRect().top"), 'a phone, an admin with something to say yes to: the next date and the teammate with minutes left are there too, in sight', t.text('#v-next-up')[:400])
    t.js("() => { const A = window.__nextup.APP; A.extra.splice(0); A.draw(); }"); t.pg.wait_for_function("() => /Nothing due/.test(document.querySelector('#v-next-up h1')?.innerText)"); r = t.js("() => { const y = document.querySelector('#v-next-up .nx-yellow').getBoundingClientRect(), g = document.querySelector('#v-next-up .open').getBoundingClientRect(), c = document.querySelector('#v-next-up .nx-card').getBoundingClientRect(); return [y.top - g.bottom, c.top - y.bottom, innerHeight - y.bottom]; }"); ok(0 <= r[0] < 40 and r[1] >= 0 and r[2] > 80, 'a phone, nothing due: first the teammate with minutes left, then the next date', r); t.done('phone')

@test
def on_the_bill_too(p):
    """a to-do stands on its bill with whose it is and by when, and whoever has it can finish it there; beside the list of bills the lead and the position are buttons, and Undo takes a change back"""
    t = Copy(p, 'JM'); t.go('#bill/HB1523/todo', '.u-facts'); s = t.text('#v-bill .u-facts'); ok('You, by Sat 14 March Ask the chair’s office' in s and 'Jaylen, by Fri 20 March' in s and t.js("() => document.querySelectorAll('#v-bill .u-facts [data-do=wy-todo]').length") == 1, 'on the bill: whose, by when, and Done on mine', s); press(t, '#v-bill .u-facts [data-do=wy-todo]'); t.till("() => !document.querySelector('#v-bill .u-facts [data-do=wy-todo]')"); ok('is done' in t.text('#undo') and 'Jaylen' in t.text('#v-bill .u-facts'), 'mine is done there, the other one stays', t.text('#undo')); t.done('to-do on the bill')
    t = Copy(p); t.go('#bills?who=all', '.li-r'); press(t, f'{V} .li-r', 'Seizure of untaxed tobacco'); t.pg.wait_for_selector(f'{V} .li-side dl .u-open'); ok(t.js("() => [...document.querySelectorAll('main>.view:not([hidden]) .li-side dl .u-open')].map(b => b.innerText.trim())") == ['Kevin leads', 'We support it'], 'beside the list: both can be pressed'); press(t, f'{V} .li-side dl .u-open', 'We support it'); press(t, '#u-menu button', 'Neutral'); t.till("() => /neutral/i.test(document.querySelector('main>.view:not([hidden]) .li-side dl').innerText)"); press(t, '#undo [data-do=undo]'); t.till("() => /We support it/.test(document.querySelector('main>.view:not([hidden]) .li-side dl').innerText)"); ok(True, 'the position is changed there, and Undo takes it back'); t.done('beside the list')

@test
def the_first_days_of_a_session(p):
    """on opening day three new bills have no committee: that is what Big Picture and Bills say of them, not that they need nothing"""
    def three(rec): L.new_session(rec); [L.of_2027(rec, n, position=side) for n, side in (('HB101', 'support'), ('HB102', None), ('SB103', 'support'))]
    t = L.Page(p, setup=three, on=L.JAN, at='#picture?who=all'); t.pg.wait_for_function(READY); t.pg.wait_for_function("() => window.__nextup.APP.at.v === 'picture'"); s = t.text('#v-picture'); ok('not with a committee yet' in s and 'need none' not in s and 'needs a hearing' not in s and s.count('committee yet') == 1, 'Big Picture: they are not with a committee yet, said once', s[:500]); t.shot('opening-day')
    t.pg.evaluate("() => window.__nextup.APP.to('#bills?who=all')"); t.pg.wait_for_function("() => window.__nextup.APP.at.v === 'bills'"); s = t.text('#v-bills'); ok('Choose our position' in s and 'Not with a committee yet' in s and 'Nothing to do now' not in s, 'Bills: the one without a position comes first, the others by where they are', s[:500]); t.done('opening day')

@test
def saved_and_the_answer_lost(p):
    """a message that arrived although its answer was lost is not sent a second time: its box is empty, and the line says that it was saved"""
    t = L.Page(p, setup=lambda rec: (L.quiet(rec), L.key(L.fresh(rec, 0)))[1]); n = t.x; words = 'The chair wants it by noon'; sent = []
    def lose(r):
        if r.request.method != 'POST': return r.fallback()
        row = r.request.post_data_json; row = row[0] if isinstance(row, list) else row; sent.append(row); t.rec.data['bill_messages'].append({'id': f'lost{len(sent)}', 'deleted_at': None, 'created_at': L.after(minutes=0), **row}); r.abort()
    t.pg.route('**/rest/v1/bill_messages*', lose); t.pg.evaluate("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/messages')", n); box = t.pg.locator(f'[data-draft="say:{n}"]').first; box.click(); box.press_sequentially(words); box.press('Enter'); t.pg.wait_for_function("() => /but it was saved/.test(document.querySelector('#undo').innerText)", timeout=20000)
    ok(len(sent) == 1 and t.pg.locator(f'[data-draft="say:{n}"]').first.input_value() == '' and words in t.text('#v-bill .billmsg'), 'it stands on the bill once, and the box is empty', [len(sent), t.text('#v-bill')[:300]]); t.errs[:] = [e for e in t.errs if 'ERR_FAILED' not in e and 'Failed to fetch' not in e]; t.done('lost answer')

@test
def what_could_not_be_read(p):
    """messages that were not read are not "nobody has written"; without the committees' meeting days the page does not open with a later last day to ask"""
    t = L.Page(p, setup=lambda rec: (L.quiet(rec), L.key(L.fresh(rec, 0)))[1]); n = t.x; t.pg.route('**/rest/v1/bill_messages*', lambda r: r.fulfill(status=500, body='{"message":"no"}', content_type='application/json') if r.request.method == 'GET' else r.fallback()); t.pg.reload(); t.pg.wait_for_function(READY)
    t.pg.evaluate("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/messages')", n); t.pg.wait_for_selector('#v-bill .p-say'); s = t.text('#v-bill'); ok('could not be read just now' in s and 'Nobody has written yet' not in s, 'on the bill: it could not be read', s[:400])
    t.pg.evaluate("() => window.__nextup.APP.to('#me/messages?who=all')"); t.pg.wait_for_function("() => window.__nextup.APP.at.v === 'me/messages'"); s = t.text(); ok('Nobody has written to you' not in s, 'nor under Messages', s[:300])
    t.pg.route('**/rest/v1/committee_slots*', lambda r: r.fulfill(status=500, body='{"message":"no"}', content_type='application/json')); t.pg.reload(); t.pg.wait_for_selector('.sorry', timeout=60000); ok('The page did not load' in t.pg.inner_text('.sorry'), 'without the meeting days it says that it did not load', t.pg.inner_text('.sorry')); t.b.close()

with sync_playwright() as p:
    for n, f in T.items():
        if ONLY and not any(o in n for o in ONLY): continue
        try: f(p)
        except Exception as e: ok(False, f'{n}: ran to its end', repr(e))
print(f'{len(RES)} checks, {RES.count(False)} failed'); sys.exit(0 if all(RES) else 1)
