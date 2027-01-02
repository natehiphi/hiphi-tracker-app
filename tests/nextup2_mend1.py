# Next Up 2, what the reviewers found on the first page, Big Picture and the lists (R-451): one check for each thing that was broken or confusing. On the practice copy.
#   python3 tests/nextup2_mend1.py [base] [--only=name,name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, re, pathlib
from playwright.sync_api import sync_playwright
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
minutes = lambda s: (lambda h, m, x: (int(h) % 12 + (12 if x == 'PM' else 0)) * 60 + int(m))(*re.match(r'(\d+):(\d+) (AM|PM)', s).groups())

@test
def keys_change_the_job(p):
    """J and K open the next and the last job of the list: they only moved a frame around the page before"""
    t = Copy(p); want = t.js("() => { const M = window.__nextup.M; return M.mine(M.me()).filter(j => M.dayOf(M.due(j).t) <= 0 || j.late).map(j => j.bill); }"); first = t.text(f'{O} .head'); t.pg.keyboard.press('j'); t.job('HB 1562'); t.calm(); t.pg.keyboard.press('j'); t.job('HB 1523'); t.calm(); t.pg.keyboard.press('k'); t.job('HB 1562'); t.calm(); t.pg.keyboard.press('k'); t.job('SB 3025')
    ok(t.text(f'{O} .head') == first and len(want) >= 3, 'J, J, K, K: back where it began', [first, want]); ok(t.pg.locator('#undo [data-do=undo]:visible').count() == 0, 'J and K save nothing'); t.done('keys')

@test
def a_finished_job_says_what_is_next(p):
    for size in (LAPTOP, PHONE):
        t = Copy(p, size=size); w = size[0]; t.pg.click(f'{O} [data-do=finish]'); t.pg.wait_for_selector('#v-next-up .nx-then'); s = t.text('#v-next-up .filed'); ok(s.startswith('Filed Next: fix the testimony, HB 1562'), f'{w}: it names the next job', s); t.shot(f'moment-{w}')
        t.job('HB 1562'); ok('SB 3025 filed' in t.text('#undo') and 'Undo' in t.text('#undo'), f'{w}: and Undo stays', t.text('#undo')); t.done(f'moment, {w}')

@test
def approve_too_soon_says_so(p):
    """An approval that has just opened takes no press. It says so now, at the button and at the key."""
    t = Copy(p); t.pg.click('#v-next-up .nx-card .cover:has-text("Approve")'); t.job('HB 1523'); t.js("() => document.querySelector('#v-next-up .open .btn.main').click()"); t.till("() => /Not approved yet/.test(document.querySelector('#undo').innerText)")
    ok(t.js("() => window.__nextup.M.mine(window.__nextup.M.me()).some(j => j.bill === 'HB 1523' && !j.done)"), 'too soon: nothing was approved, and it is said'); t.calm(); t.pg.click(f'{O} .btn.main'); t.pg.wait_for_selector('#v-next-up [data-do=nx-next]'); ok(True, 'the next press approves it'); t.done('too soon')

@test
def the_yellow_line(p):
    """The alarm names what is most urgent, for whoever runs the team too; the rest stands behind it"""
    for who in ('KR', 'NT'):
        t = Copy(p, who); ok(t.text('#v-next-up .nx-yellow') == 'Patti: testimony for SB 3234, 30 minutes left', f'{who}: 30 minutes come before an hour', t.text('#v-next-up .nx-yellow')); t.pg.click('#v-next-up .nx-yellow'); s = t.leaf('Patti has SB 3234'); ok('Also late' in s and 'SB 3076' in s, f'{who}: who else is behind', s[-300:])
        h = [r['height'] for r in t.js("() => [...document.querySelectorAll('#leaf .wy-do .btn')].map(e => { const r = e.getBoundingClientRect(); return { top: r.top, height: r.height }; })")]; y = t.js("() => [...document.querySelectorAll('#leaf .wy-do .btn')].map(e => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2))"); ok(len(y) >= 2 and max(y) - min(y) <= 1, f'{who}: its buttons stand on one line', [y, h]); t.done(f'yellow, {who}')

@test
def one_order(p):
    """the team's day is a timetable, by the clock alone; the list of all is in the order things are done: what closes within two hours, what is late, then the clock; each with its reason in words"""
    t = Copy(p, at='#picture/team'); t.go('#picture/team', '.team-rows'); r = t.js("() => [...document.querySelectorAll('#v-picture-team .team-rows li')].map(e => e.innerText.replace(/\\s+/g, ' '))"); n = [re.search(r'[HS]B \d+', x)[0] for x in r]
    at = [minutes(x) for x in r]; ok(n[:3] == ['SB 3234', 'SB 3025', 'HB 1523'] and at == sorted(at), 'the team’s day: by the clock', r); of = dict(zip(n, r)); ok('1 hour left' in of['SB 3025'] and 'Late, still accepted until 1:10 PM' in of['HB 1562'] and 'Late by our own day, the Capitol’s deadline is 2:00 PM' in of['SB 3076'], 'the reason stands in the row', r[:5]); t.shot('team')
    t.go('#next-up/all', '.wy'); l = t.js("() => [...document.querySelectorAll('.view:not([hidden]) .wy-t')].map(e => e.innerText.replace(/\\s+/g, ' ').trim())"); w = t.text(f'{V} .wy'); ok(l[:3] == ['10:00 AM', 'Late', '11:00 AM'] and 'HB 1562. Late, still accepted until 1:10 PM' in w, 'all with you: a late one says so after its name', [l[:5], w[:400]]); ok(t.js("() => [...document.querySelectorAll('.view:not([hidden]) .wy-t')].every(e => e.scrollWidth <= e.clientWidth + 1)"), 'and no time runs into the words beside it'); t.done('order')

@test
def yours_is_part_of_everyone(p):
    """Moved: no kind counts more for Yours than for Everyone, but for what concerns only you"""
    t = Copy(p); r = t.js("async () => { const m = await import('/nextup2/moved.js'), C = await import('/nextup2/count.js'), M = window.__nextup.M, y = M.state().year, a = new Set(C.every(y, 'all').map(b => b.number)), o = C.every(y, 'me').filter(b => !a.has(b.number)).map(b => b.number); return { over: o, n: C.every(y, 'me').length, all: a.size, has: !!m }; }"); ok(r['n'] > 0 and not r['over'] and r['all'] > r['n'], 'Yours is inside Everyone', r)
    got = {}
    for who in ('all', 'me'): t.go('#picture/yours' if who == 'me' else '#picture?who=all', '.moved'); got[who] = int(re.search(r'(\d+) hearings posted', t.text(f'{V} .moved'))[1])
    ok(got['me'] <= got['all'], 'hearings posted: not more for one than for all', got); t.done('moved')

@test
def numbers_say_whose(p):
    """10 jobs on 12 bills; whose the rest of a count is; a teammate has one number on every page"""
    t = Copy(p); t.go('#next-up/all', '.wy'); s = t.text(); ok('10 with you' in s and '10 jobs on 12 bills' in s, 'with you: jobs and bills', s[:200])
    t.go('#bills/testimony', 'h1'); h = t.text(f'{V} h1'); m = re.match(r'Your testimony: (\d+) to finish, (\d+) of them by you$', h); n = t.js("() => { const l = window.__nextup.M.letters('mine'); return [l.length, l.filter(x => window.__nextup.M.has(x.job)).length]; }"); ok(m and [int(m[1]), int(m[2])] == n, 'testimony: how many of them are yours to do', [h, n])
    t.go('#ahead?who=me', '.ah-line'); s = t.text(f'{V} .ah-line:has-text("due this week")'); ok(re.search(r'^\d+ due this week \d+ with you', s), 'this week: how many of them are with you', s)
    t.go('#picture?who=all', '.picture-who'); jobs = dict(t.js("() => [...document.querySelectorAll('.picture-who li a')].map(a => [a.dataset.p, +a.querySelector('.picture-count').innerText])")); r = t.js("n => n.map(p => window.__nextup.M.jobCount(p))", list(jobs)); ok(list(jobs.values()) == r, 'who has what: the number of each is the same everywhere', [jobs, r]); t.done('numbers')

@test
def lists_say_what_they_hold(p):
    t = Copy(p); t.go('#bills?who=all&hearing=noask', 'h1'); s = t.text(f'{V} h1'); ok('nobody has asked for yet' in s, 'the title says why these', s)
    t.go('#bills?who=all&words=food', 'h1'); s = t.text(); b = t.pg.locator(f'{V} .li-rest', has_text='about food'); ok('“food” in them' in s, 'a word: the title says it is in the bills', s[:200]); n = int(re.search(r'See the (\d+) about', b.inner_text())[1]); b.click(); t.till("() => /subject=/.test(location.hash)"); t.calm(); t.till("n => document.querySelectorAll('#v-bills .li-r').length === n", n); ok(True, f'and the way to all {n} of the subject'); t.done('lists')

@test
def write_to_a_teammate(p):
    """from their page, and from Find: it asks which bill, and the box stands open with the name in it; nothing is sent"""
    for size in (LAPTOP, PHONE):
        t = Copy(p, size=size); w = size[0]; t.go('#teammate/js', 'h1'); t.pg.click(f'{V} button:has-text("Write to Jess")'); s = t.leaf('Write to Jess'); ok('Which bill' in s and 'Another bill' in s, f'{w}: which bill', s[:300]); t.shot(f'write-{w}'); n = t.pg.locator('#leaf .u-rows li').first.get_attribute('data-n'); t.pg.locator('#leaf .u-rows button').first.click()
        t.till("h => location.hash.startsWith(h)", f'#bill/{n.replace(" ", "")}/messages'); t.till("() => [...document.querySelectorAll('.view:not([hidden]) textarea')].some(e => e.offsetParent && e.value === '@Jess ')"); ok(t.pg.locator('#undo [data-do=undo]:visible').count() == 0, f'{w}: the box holds the name, and nothing went out'); t.done(f'write, {w}')
    t = Copy(p); q = t.js("async () => { const e = await import('/nextup2/everyday.js'); return ['write to Jess', 'message Kevin', 'send a message', 'write the testimony', 'email Patti'].map(s => e.question(s)); }"); ok(q[0]['to'] == '#teammate/js' and q[1]['to'] == '#teammate/kv' and q[2]['to'] == '#team' and not (q[3] or {}).get('title', '').startswith('Write to') and q[4]['title'] == 'Write to Patti', 'Find: write to somebody', q); t.done('find')

@test
def colours_have_words(p):
    """no mark is told apart by its colour alone"""
    t = Copy(p); t.go('#picture?who=all', '.picture-jobs'); c = t.js("() => [...new Set([...document.querySelectorAll('.picture-jobs i')].map(e => getComputedStyle(e).backgroundColor))]"); ok(len(c) == 1, 'who has what: one colour, and late is said in words', c); s = t.text(f'{V} .picture-who'); ok('1 late' in s, 'late in words', s)
    t.go('#week?who=all&due=1', '.wk-due1'); c = t.js("() => [...new Set([...document.querySelectorAll('.wk-due1')].map(e => getComputedStyle(e).getPropertyValue('--c').trim()))]"); ok(len(c) == 1, 'what is due: one quiet stripe', c); t.go('#ahead', '.ah-line'); c = t.js("() => [...new Set([...document.querySelectorAll('.ah-line')].map(e => getComputedStyle(e, '::before').backgroundColor))]"); ok(len(c) == 1, 'ahead: one quiet stripe', c); t.done('colours')

@test
def the_bars_are_as_long_as_their_numbers(p):
    t = Copy(p, size=PHONE, at='#picture'); t.go('#picture?who=all', '.picture-g'); r = t.js("() => [...document.querySelectorAll('.blocks .picture-g')].filter(e => e.offsetParent && e.querySelector('b')).map(e => [+e.querySelector('b').innerText, parseFloat(getComputedStyle(e, '::after').width)])"); k = [w / n for n, w in r if n > 5]; ok(len(r) == 3 and max(k) / min(k) < 1.12, 'phone: 49, 19 and 7 in proportion', r); t.shot('bars'); t.done('bars')

@test
def the_words_of_a_teammate(p):
    """an address breaks before its @; both chairs of a joint hearing are named when they are asked; one order of the positions"""
    t = Copy(p, 'KV'); t.pg.click('#v-next-up .nx-card .cover:has-text("No answer")'); t.pg.wait_for_selector(f'{O} .reach wbr', state='attached'); r = t.js("() => [...document.querySelectorAll('#v-next-up .open .reach wbr')].map(e => e.nextSibling?.textContent.startsWith('@') && getComputedStyle(e.parentElement).wordBreak !== 'break-all')"); ok(r and all(r), 'an address breaks before its @', r); t.done('address')
    t = Copy(p); c = t.js("() => { const M = window.__nextup.M; return M.chairsTo(M.bill('HB 1991')).map(l => l.name); }"); t.pg.click('#v-next-up .nx-all'); t.leaf('10 with you'); t.pg.click('#leaf .wy button:has-text("HB 1991")'); t.job('HB 1991'); t.calm(); t.pg.click(f'{O} [data-do=finish]'); t.till("() => /asked/.test(document.querySelector('#undo').innerText)"); s = t.text('#undo'); ok(len(c) == 2 and all(n in s for n in c), 'asked: both chairs are named', [c, s]); t.done('chairs')

@test
def filed_says_when(p):
    """who filed it and when: on the week, and on the page of the hearing"""
    t = Copy(p); t.go('#week?who=all', '.wk-letter'); l = [x for x in t.js("() => [...document.querySelectorAll('.wk-letter')].map(e => e.innerText.replace(/\\s+/g, ' ').trim())") if 'filed by' in x]; ok(l and all(re.search(r'\d+:\d\d [AP]M$|\d+( \w+)?$', x) for x in l), 'week: each filed one has its time', l)
    h = t.js("() => [...document.querySelectorAll('#v-week .wk-hear')].find(e => /filed by/.test(e.innerText)).dataset.hearing"); t.js("h => { location.hash = `#hearing/${h}`; }", h); t.till("() => /Testimony filed by [^.]*\\d+:\\d\\d.[AP]M/.test(document.querySelector('.view:not([hidden])').innerText)"); ok(True, 'the hearing: the same'); t.done('filed')

@test
def what_scrolls_goes_under_the_title(p):
    t = Copy(p); t.pg.click('#v-next-up .nx-all'); t.leaf('10 with you'); t.js("() => { document.querySelector('#leaf .leaf-body').scrollTop = 80; }"); r = t.js("() => { const h = document.querySelector('#leaf .leaf-head').getBoundingClientRect(), x = document.querySelector('#leaf-title').getBoundingClientRect(); return [x.bottom, h.bottom]; }"); ok(r[1] - r[0] >= 6, 'the title keeps the tails of its letters', r); t.shot('scrolled'); t.done('title')

@test
def one_frame(p):
    """one frame around what has the focus, and it does not run through the words"""
    t = Copy(p); t.js("() => document.querySelector('#v-next-up .nx-card .cover').focus()"); t.pg.keyboard.press('Shift+Tab'); t.pg.keyboard.press('Tab'); r = t.js("() => { const c = document.activeElement, k = c.closest('.nx-card'), s = (e, p) => { const g = getComputedStyle(e, p); return g.outlineStyle !== 'none' && parseFloat(g.outlineWidth) > 0 ? 1 : 0; }; return c.matches('.cover:focus-visible') ? [s(c), s(c, '::after'), s(k), s(k, '::before')] : null; }"); ok(r and sum(r) == 1, 'one frame', r); t.shot('focus'); t.done('focus')

with sync_playwright() as p:
    for n, f in T.items():
        if ONLY and not any(o in n for o in ONLY): continue
        try: f(p)
        except Exception as e: ok(False, f'{n}: ran to its end', repr(e))
print(f'{len(RES)} checks, {RES.count(False)} failed'); sys.exit(0 if all(RES) else 1)
