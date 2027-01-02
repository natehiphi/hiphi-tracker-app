# Next Up 2 (R-451): the list and the filter that every page with many of something uses (nextup2/list.js, filter.js), shown with the bills at #bills. Practice copy, Monday 16 March.
# Chips, filters, address, sort, groups, picking, Previous and Next, Back to the same row, keyboard, phone, and how long a press takes.
#   python3 tests/nextup2_list.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, re, json
from playwright.sync_api import sync_playwright
BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/')
opt = lambda k, d=None: next((a.split('=', 1)[1] for a in sys.argv if a.startswith(f'--{k}=')), d); SHOTS, ONLY = opt('shots'), opt('only')
res, T = [], {}
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  {str(note)[:900]}' if not c else ''), flush=True)
def test(f): T[f.__name__] = f; return f

class Page:
    def __init__(s, p, w=1440, h=900, at='#bills', who='KR'):
        s.b = p.chromium.launch(); s.w = w; phone = w < 1000; s.c = s.b.new_context(viewport={'width': w, 'height': h}, has_touch=phone, is_mobile=phone, accept_downloads=True); s.pg = s.c.new_page(); s.errs = []
        s.pg.on('pageerror', lambda e: s.errs.append(str(e))); s.pg.on('console', lambda m: s.errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        s.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}{at}'); s.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=30000); s.wait(500)
    def wait(s, ms=350): s.pg.wait_for_timeout(ms)
    def go(s, h): s.pg.evaluate('h => { location.hash = h; }', h); s.wait(500)
    def js(s, x, a=None): return s.pg.evaluate(x, a)
    def click(s, sel, **k): s.pg.locator(sel).first.click(**k); s.wait()
    def keys(s): return s.js("() => [...document.querySelectorAll('.view:not([hidden]) .li-r')].map(e => e.dataset.key)")
    def title(s): return s.js("() => document.querySelector('#li-title').textContent")
    def q(s): return s.js("() => Object.fromEntries(new URLSearchParams(location.hash.split('?')[1] || ''))")
    def n(s, q): return s.js("async q => (await import('/nextup2/list.js')).rows('bills', q).length", q)
    def chip(s, w): return s.pg.locator('.li-chip', has_text=re.compile('^' + re.escape(w))).first
    def shot(s, name):
        if SHOTS: s.pg.screenshot(path=f'{SHOTS}/{name}-{s.w}.png')
    def side(s): return s.js("() => [document.documentElement.scrollWidth <= innerWidth, ...[...document.querySelectorAll('#v-bills button, #v-bills a, .fi button, .fi input')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.textContent.slice(0, 30))]")
    def done(s, tag): ok(not s.errs, f'{tag}: no script error', s.errs[:3]); s.b.close()

@test
def numbers_and_chips(p):
    """a number on a chip is the list it opens, with the other filters on; chosen filters stand dark with a cross"""
    t = Page(p, at='#bills?who=all'); ok(t.title() == 'Everyone’s 75 bills', 'everyone: the title says whose and how many', t.title())
    c = t.js("async () => { const C = await import('/nextup2/count.js'); return { risk: C.atRisk().length, have: C.have().length, need: C.need().length, all: C.ours().length, me: C.ours('me').length, gates: C.byGate().map(g => [g.gate.id, g.list.length]) }; }")
    ok([t.n({'who': 'all'}), t.n({'who': 'me'}), t.n({'who': 'all', 'risk': '1'}), t.n({'who': 'all', 'hearing': 'have'}), t.n({'who': 'all', 'hearing': 'need'})] == [c['all'], c['me'], c['risk'], c['have'], c['need']], 'the lists hold what count.js counts', c)
    ok(all(t.n({'who': 'all', 'by': g}) == n for g, n in c['gates']), 'and by the day a bill stops', c['gates'])
    for w, n in (('At risk', 6), ('Have a hearing', 19), ('Need one', 49)):
        ok(t.chip(w).locator('em').inner_text() == str(n), f'chip {w}: {n}', t.chip(w).inner_text()); t.chip(w).click(); t.wait()
        ok(len(t.keys()) == n and t.chip(w).get_attribute('aria-pressed') == 'true' and str(n) in t.title(), f'chip {w} opens exactly that list', [len(t.keys()), t.title()]); t.chip(w).click(); t.wait(); ok(t.q() == {'who': 'all'}, f'chip {w} pressed again: off', t.q())
    t.chip('Need one').click(); t.wait(); t.click('.li-filter'); t.click('.fi-name[data-a=issue]'); one = t.pg.locator('.fi-box .fi-one').first; name, n = one.locator('span').inner_text(), int(one.locator('em').inner_text()); one.click(); t.wait()
    ok(len(t.keys()) == n and t.q()['hearing'] == 'need' and t.q().get('issue'), f'two questions at once: {name}, {n} that need a hearing', [len(t.keys()), t.q()]); ok(name.lower()[:8] in t.title().lower() or len(name) > 34, 'the title says both', t.title())
    ok(t.chip('Have a hearing').locator('em').inner_text() == str(t.n({**t.q(), 'hearing': 'have'})), 'the other chips count with the issue on'); t.shot('chips')
    t.pg.locator('.li-chip', has_text=name).click(); t.wait(); ok('issue' not in t.q() and t.q()['hearing'] == 'need', 'the cross takes one off', t.q()); t.click('.fi-one'); t.click('.li-chips .li-clear'); ok(t.q() == {'who': 'all'} and len(t.keys()) == 75, 'Clear takes all off and leaves whose', t.q()); t.done('chips')

@test
def filters(p):
    """every filter: each choice gives as many rows as it says, and none stands there with nothing"""
    t = Page(p, at='#bills?who=all'); t.click('.li-filter'); t.click('.fi-name[data-a="bills:rare"]'); keys = t.js("() => [...document.querySelectorAll('.fi-name[data-do=fi-fold]')].map(e => e.dataset.a)")
    ok(set(keys) >= {'issue', 'hearing', 'lead', 'side', 'stage', 'committee', 'testimony', 'coalition', 'risk', 'by', 'chamber', 'priority', 'sponsor', 'only', 'also'}, 'the filters are all there', keys); seen = 0
    for k in keys:
        t.js("k => document.querySelector(`.fi-name[data-a=${k}]`).click()", k); t.wait(60); l = t.js("async k => { const L = (await import('/nextup2/list.js')), q = L.q('bills'), all = L.rows('bills', q).length; return [...document.querySelectorAll('.fi-box .fi-one')].map(e => [e.dataset.b, e.querySelector('em').textContent, L.rows('bills', { ...q, [k]: e.dataset.b }).length, all]); }", k)
        bad = [x for x in l if (int(x[1][1:]) != x[2] - x[3] if x[1][0] == '+' else int(x[1]) != x[2]) or x[1] in ('0', '+0')]; seen += len(l); ok(l and not bad, f'filter {k}: {len(l)} choices, each as many as it says', bad[:3]); 
    ok(seen > 60, 'many choices were tried', seen)
    t.js("document.querySelector('.fi-name[data-a=committee]').click()"); t.wait(100); t.pg.locator('.fi-box input').fill('hea'); t.wait(); l = t.js("() => [...document.querySelectorAll('.fi-box .fi-one span')].map(e => e.textContent)"); ok(l and all('hea' in x.lower() for x in l) and t.js("() => document.activeElement.matches('.fi-box input') && document.activeElement.value") == 'hea', 'a long list is narrowed by typing, and the hand stays in the box', l)
    t.click('.fi-box .fi-one'); a = len(t.keys()); t.pg.locator('.fi-box input').fill(''); t.wait(); t.pg.locator('.fi-box .fi-one[aria-pressed=false]').first.click(); t.wait(); ok(len(t.keys()) > a and ',' in t.q()['committee'], 'two of one kind: any of them', [a, len(t.keys()), t.q()])
    t.click('.li-side .li-clear, .li-side [data-do=li-clear]'); t.pg.locator('[data-words=words]').press_sequentially('school', delay=30); t.wait(500); ok(t.q().get('words') == 'school' and 0 < len(t.keys()) < 40 and t.js("() => document.activeElement.value") == 'school', 'words are typed, the list follows', [t.q(), len(t.keys())])
    t.go('#bills?who=all&stage=stopped'); ok(t.n({'who': 'all', 'stage': 'stopped'}) > 0 and t.pg.locator('.li-chip', has_text='Stopped').count() == 1, 'asked for by its stage, a stopped bill shows', t.title())
    t.go('#bills?who=all&issue=no-such-issue'); ok(not t.keys() and 'No bill is like that' in t.js("() => document.querySelector('.li-t').textContent"), 'nothing like that: it says so'); t.click('.li-none button'); ok(len(t.keys()) == 75, 'and one press takes the filters off'); t.done('filters')

@test
def bills_page(p):
    """what the old page of Bills gave and must not be lost: by the day it stops, by lead, by issue, a whole subject, what is left out; and the ways in from other pages open what they say"""
    t = Page(p, at='#bills?who=all&group=by'); heads = lambda: t.js("() => [...document.querySelectorAll('#v-bills .li-main :is(h2,h3)')].map(e => e.textContent.trim())")
    h = [x for x in heads() if x.startswith('Must have a hearing by')]; ok(len(h) >= 2 and 'Mon 30 March' in ' '.join(h) and all('(' in x for x in h), 'by the day it stops: the last day for a hearing, and the deadline by its name', heads())
    ok(sum(int(re.search(r'(\d+)$', x).group(1)) for x in h) == 49, 'and together they are the 49 that need one', h)
    t.go('#bills?who=all&group=lead'); ok(any('Patti' in x for x in heads()), 'by lead', heads()[:6]); t.go('#bills?who=all&group=issue'); ok(len(heads()) > 8, 'by issue', len(heads()))
    n = t.js("async () => { const M = await import('/nextup2/m.js'), C = await import('/nextup2/count.js'); const c = M.subjects().map(c => [c.key, c.name, C.ours().filter(b => M.inSubject(b, c.key)).length]).sort((a, b) => b[2] - a[2])[0]; return c; }")
    t.go(f'#bills?who=all&subject={n[0]}'); ok(len(t.keys()) == n[2] and str(n[2]) in t.title(), f'a whole subject ({n[1]}): as many as there are', [n, len(t.keys()), t.title()])
    t.go('#bills?who=all'); foot = t.pg.locator('#v-bills .li-rest'); ok(foot.count() == 2, 'the foot says what is left out', foot.all_inner_texts()); more = int(re.search(r'\d+', foot.first.inner_text()).group()); foot.first.click(); t.wait(500)
    ok(t.q().get('also') == 'watch' and t.n(t.q()) == 75 + more, f'and shows exactly the {more} we only monitor', [t.q(), t.n(t.q())]); t.shot('bills-foot')
    # Ahead's deadlines count what they open
    t.go('#ahead'); t.pg.locator('#v-ahead .li-who button', has_text='Everyone').click(); t.wait(500); g = t.pg.locator('#v-ahead [data-do=togate]', has_text='stop here without a hearing').first; n = int(re.search(r'(\d+) of our bills stop', g.inner_text()).group(1)); g.click(); t.wait(600)
    ok(t.js("() => location.hash.startsWith('#bills?')") and len(t.keys()) == n, f"a deadline on Ahead opens the {n} it says", [t.js('() => location.hash'), len(t.keys()), t.title()])
    # Testimony is a page of its own: whose it is stands in the address, and Back returns to the list as it was
    t.click('#v-bills .u-tops a:has-text("Testimony")'); t.wait(400); ok(t.js("() => location.hash") == '#bills/testimony' and t.pg.locator('#v-bills-testimony h1').count() == 1, 'Testimony, beside Bills', t.js('() => location.hash'))
    t.click('#v-bills-testimony .li-who button:has-text("Everyone")'); t.wait(300); ok(t.q() == {'who': 'all'} and t.pg.locator('#v-bills-testimony .li-who [aria-pressed=true]').inner_text() == 'Everyone', 'everyone’s is in the address', t.q())
    t.js('() => history.back()'); t.wait(600); ok(t.js("() => location.hash.startsWith('#bills')") and t.pg.locator('#v-bills').is_visible(), 'Back: the list again', t.js('() => location.hash'))
    # On a laptop a press opens the bill beside the list, a second one its page; Back is the list with the bill still beside it
    k = t.keys()[2]; row = f'#v-bills .li-r[data-key="{k}"] .li-go'; t.click(row); ok(t.q().get('open') == k and t.pg.locator('#v-bills .li-beside').is_visible(), 'a press: beside the list', t.q()); t.click(row); t.wait(500); ok(t.js('() => location.hash') == '#bill/' + k.replace(' ', ''), 'pressed again: its page', t.js('() => location.hash'))
    t.js('() => history.back()'); t.wait(600); ok(t.js("() => location.hash.startsWith('#bills')") and t.q().get('open') == k, 'Back: the list, with that bill beside it', t.js('() => location.hash')); t.click('#v-bills .li-beside [data-do=li-side], #v-bills [data-do=li-side]')
    # A link with Cmd or Ctrl is the browser's: a new tab, and this one stays
    at = t.js('() => location.hash')
    with t.c.expect_page(timeout=8000) as w: t.pg.locator('#v-bills .u-tops a', has_text='Issues').click(modifiers=['ControlOrMeta'])
    w.value.wait_for_url('**#bills/issues', timeout=20000); ok('#bills/issues' in w.value.url and t.js('() => location.hash') == at, 'Cmd or Ctrl on a word on top: a new tab', w.value.url); w.value.close(); t.done('bills')

@test
def muted(p):
    t = Page(p); a = t.js("async () => { const { S } = await import('/staff6/data.js'), L = await import('/nextup2/list.js'), M = window.__nextup.M, n = L.rows('bills', { who: 'me' }), b = n[0]; S.mutes.add(b.id); M.refresh('own'); await new Promise(r => setTimeout(r, 100)); const C = await import('/nextup2/count.js'); return [n.length, L.rows('bills', { who: 'me' }).length, C.ours('me').length, L.rows('bills', { who: 'me', also: 'muted' }).length, L.rows('bills', { who: 'all' }).length]; }")
    ok(a[1] == a[2] == a[0] - 1 and a[3] == a[0] and a[4] == 75, 'a muted bill leaves yours and its number, and comes back when it is asked for; the team’s list keeps it', a); t.done('muted')

@test
def address(p):
    """an address opens exactly what it says; without one a list opens as it was left, for as long as the visit lasts"""
    t = Page(p); ok(t.title().startswith('Your 30 bills'), 'the first time: yours, the ones Kris leads (34 until R-451 counted those where Kris only has work)', t.title()); ok(t.js("() => document.querySelector('.li-who [data-a=all] em').textContent") == '75', 'and the number of everyone’s stands beside it')
    t.click('.li-who [data-a=all]'); t.chip('Need one').click(); t.wait(); ok(t.q() == {'who': 'all', 'hearing': 'need'}, 'what was chosen is the address', t.q()); h = t.js('() => location.hash'); l = t.keys()
    t.go('#week'); t.go('#bills'); ok(t.keys() == l, 'opened again without one: as it was left', t.title()); t.go('#week'); t.go('#bills?who=me&risk=1'); r = t.js("async () => { const C = await import('/nextup2/count.js'); return C.atRisk(C.ours('me')).length; }"); ok(len(t.keys()) == r > 0 and 'at risk' in t.title(), 'a link opens what it says', [r, t.title()])
    t.go('#week'); t.go('#bills'); ok(t.keys() == l, 'and does not change how the list is left', t.title()); t.pg.reload(); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'"); t.wait(500); ok(t.title() == 'Your 30 bills', 'the next visit opens with yours, without what was filtered among everybody’s', t.title())
    t.b.close(); t = Page(p, at=h); ok(t.keys() == l, 'the same address in another browser: the same list'); t.go('#bills?hearing=need'); ok(len(t.keys()) == t.n({'who': 'me', 'hearing': 'need'}) == 18, 'an address that does not say whose is yours, like the page itself', t.title()); t.done('address')

@test
def sorting_and_groups(p):
    t = Page(p, at='#bills?who=all'); g = "() => [...document.querySelectorAll('.li-g h2')].map(e => [e.firstChild.textContent.trim(), +e.querySelector('em').textContent])"
    l = t.js(g); ok(l[0] == ['At risk', 6] and sum(x[1] for x in l) == 75, 'unfiltered: in groups, what must happen first on top', l); first = t.keys()
    sort = "() => { const h = document.querySelector('.li-h [aria-sort]'); return h && [h.textContent, h.getAttribute('aria-sort')]; }"
    t.click('[data-do=li-sort][data-a=bill]'); k = t.keys(); num = [(x.split()[0], int(x.split()[1])) for x in k]; ok(num == sorted(num) and len(k) == 75 and not t.js(g) and t.js(sort) == ['Bill', 'ascending'], 'a column’s name: sorted by number as a number, one list', [k[:4], t.js(sort)])
    t.click('[data-do=li-sort][data-a=bill]'); ok(t.keys() == k[::-1] and t.q()['sort'] == '-bill', 'pressed again: the other way round', t.keys()[:3]); t.click('[data-do=li-sort][data-a=bill]'); ok(t.keys() == first and 'sort' not in t.q(), 'a third time: the groups come back')
    for d in ('', '-'): t.go(f'#bills?who=all&sort={d}lead'); ok(t.js("() => [...document.querySelectorAll('.li-r')].slice(-1)[0].textContent").count('No lead'), f'empty ones stand last, sort {d}lead')
    t.go('#bills?who=all'); t.pg.locator('.li-do .btn', has_text='This list').click(); t.pg.get_by_text('Sort and columns').click(); t.wait(); t.shot('look'); t.click('[data-do=li-group][data-a=lead]'); l = t.js(g); ok(l[0][0] == 'No lead' and l[1][0] == 'You' and sum(x[1] for x in l) == 75, 'grouped by who leads', l)
    t.click('[data-do=li-col][data-a=committee]'); ok(t.q()['cols'] == 'committee', 'a column more', t.q()); t.click('.li-side [data-a=""]'); ok('Senate' in t.js("() => document.querySelector('.li-t').textContent") and t.js("() => document.documentElement.scrollWidth <= innerWidth"), 'it stands in the table'); t.shot('columns')
    # What was just changed keeps its place until the list is sorted, filtered or opened again.
    t.go('#bills?who=all&sort=lead'); a = t.keys(); t.js("async n => { const A = await import('/nextup2/act.js'); await window.__nextup.APP.change(() => A.lead(n, 'Kris'), { stay: true }); }", a[0]); t.wait(); ok(t.keys() == a, 'after a change no row jumps', [a[:3], t.keys()[:3]]); t.go('#week'); t.go('#bills?who=all&sort=lead'); ok(sorted(t.keys()) == sorted(a), 'opened again it holds the same bills'); t.done('sorting')

@test
def beside_and_back(p):
    """laptop: a row opens beside the list; its page and Back return to the same row; Previous and Next walk the whole list"""
    t = Page(p, at='#bills?who=all&hearing=need'); k = t.keys(); t.click(f'.li-r[data-key="{k[4]}"] .li-go'); ok(t.q()['open'] == k[4] and k[4] in t.js("() => document.querySelector('.li-side').textContent") and t.js("() => document.querySelector('.li-sidetop').textContent").startswith('5 of 49'), 'a press opens it beside the list', t.q()); t.shot('beside')
    t.click('.li-side [data-do=li-next][data-a="1"]'); ok(t.q()['open'] == k[5] and t.js("() => document.querySelector('.li-r.open').dataset.key") == k[5], 'Next, and the row is marked', t.q()); t.click('.li-side [data-do=li-next][data-a="-1"]'); ok(t.q()['open'] == k[4], 'Previous')
    t.click('.li-page'); ok(t.js('() => location.hash') == '#bill/' + k[4].replace(' ', ''), 'the full page', t.js('() => location.hash')); s = t.js("async k => { const L = (await import('/nextup2/list.js')); return [L.step('bills', k[4], 1), L.step('bills', k[4], -1), L.step('bills', k[0], -1), L.step('bills', k[48], 1), L.step('bills', 'HB 1', 1), L.where('bills', k[4])]; }", k)
    ok(s[:5] == [k[5], k[3], None, None, None] and s[5]['n'] == 5 and s[5]['of'] == 49 and 'need a hearing' in s[5]['title'], 'the page can walk the list it came from', s); t.pg.go_back(); t.wait(600); ok(t.keys() == k and t.q().get('open') == k[4], 'Back: the same list, the same row open', t.q())
    t.click('.li-side [data-do=li-side]'); ok(t.pg.locator('.li-side').is_hidden() and 'open' not in t.q(), 'Close')
    t.go('#bills?who=all&sort=bill'); b = t.pg.locator('.view:not([hidden]) .li-main'); b.evaluate('e => { e.scrollTop = 2200; }'); t.wait(); r = t.js("() => { const m = document.querySelector('.view:not([hidden]) .li-main').getBoundingClientRect(); return [...document.querySelectorAll('.li-r')].find(e => e.getBoundingClientRect().top > m.top + 200).dataset.key; }")
    t.js("k => window.__nextup.APP.verbs['li-open'](k)", r); t.wait(600); ok(r.replace(' ', '') in t.js('() => location.hash'), 'a row far down opens its page'); t.pg.go_back(); t.wait(600); y = b.evaluate('e => e.scrollTop'); ok(abs(y - 2200) < 30, 'Back: the same place in the list', y); t.done('beside')

@test
def picking(p):
    t = Page(p, at='#bills?who=all&hearing=need'); k = t.keys(); row = lambda i: t.pg.locator(f'.li-r[data-key="{k[i]}"]'); picked = lambda: t.js("async () => (await import('/nextup2/list.js')).picked('bills')"); bar = lambda: t.js("() => { const b = document.querySelector('#u-bar'); return b && !b.hidden ? b.textContent : ''; }")
    ok(row(1).locator('.li-box').evaluate('e => getComputedStyle(e).opacity') == '0', 'no boxes until one points at a row'); row(1).hover(); t.wait(100); ok(row(1).locator('.li-box').evaluate('e => getComputedStyle(e).opacity') == '1', 'the row under the pointer shows its box')
    row(1).locator('.li-box').click(); t.wait(); ok(picked() == [k[1]] and bar().startswith('1 picked'), 'one is picked, the bar says so', bar()); row(4).locator('.li-box').click(modifiers=['Shift']); t.wait(); ok(picked() == k[1:5] and '4 picked' in bar(), 'with Shift, the ones in between too', picked()); t.shot('picking')
    row(7).locator('.li-go').click(); t.wait(); ok(picked() == k[1:5] + [k[7]] and 'open' not in t.q(), 'while picking a press on a row picks it', picked()); t.chip('Have a hearing').click(); t.wait(); ok('5 not in this list' in bar(), 'a filter keeps what was picked and says so', bar()); t.chip('Need one').click(); t.wait()
    t.pg.get_by_text('Pick all 49').click(); t.wait(); ok(len(picked()) == 49 and 'Pick all' not in bar(), 'Pick all takes the whole list, not only what is in sight', bar()); t.pg.keyboard.press('Escape'); t.wait(); ok(not picked() and not bar(), 'Esc lets go')
    t.pg.locator('.li-do .btn', has_text='This list').click(); t.pg.get_by_text('Pick several').click(); t.wait(); ok(row(20).locator('.li-box').evaluate('e => getComputedStyle(e).opacity') == '1' and 'you want' in bar(), 'More, Pick several: every row shows its box', bar())
    f = t.js("ks => ks.filter(n => { const M = window.__nextup.M, b = M.bill(n); return !M.isLead(b) && !M.follows(b); }).slice(0, 3)", k); [t.pg.locator(f'.li-r[data-key="{x}"] .li-box').click() for x in f]; t.wait(); t.pg.locator('#u-bar button', has_text='Follow').first.click(); t.wait(500); fol = lambda: t.js("l => l.filter(n => window.__nextup.M.follows(window.__nextup.M.bill(n)))", f)
    ok(fol() == f, 'one press does it for all three', fol()); t.pg.locator('#undo [data-do=undo]').click(); t.wait(600); ok(fol() == [], 'one Undo takes all three back', fol()); t.go('#week'); ok(not bar() and not picked(), 'on another page the picks are gone, and the bar'); t.done('picking')

@test
def keyboard(p):
    t = Page(p, at='#bills?who=all&hearing=need'); k = t.keys(); at = lambda: t.js("() => document.activeElement.closest('.li-r')?.dataset.key"); key = lambda x: (t.pg.keyboard.press(x), t.wait(250))
    key('j'); key('j'); ok(at() == k[1], 'J twice: the second row', at()); key('k'); ok(at() == k[0], 'K: back up'); ok(t.js("() => getComputedStyle(document.activeElement, '::after').outlineStyle") == 'solid', 'one sees where the keyboard is')
    key(' '); ok(t.q().get('open') == k[0], 'Space opens it beside'); key('j'); ok(t.q().get('open') == k[1] and at() == k[1], 'J takes the open one along', t.q()); key(' '); ok('open' not in t.q() and at() == k[1], 'Space closes it, the row keeps the keyboard', at())
    key('x'); ok(t.js("async () => (await import('/nextup2/list.js')).picked('bills')") == [k[1]], 'X picks'); key('Escape'); t.pg.locator(f'.li-r[data-key="{k[1]}"] .li-go').focus(); key('Enter'); t.wait(300); ok(k[1].replace(' ', '') in t.js('() => location.hash'), 'Enter opens the page', t.js('() => location.hash'))
    t.pg.go_back(); t.wait(600); ok(at() == k[1], 'Back: the keyboard is on the same row', at()); t.click('.li-filter'); ok(t.js("() => !!document.activeElement.closest('.li-side')"), 'the filter takes the keyboard'); key('Escape'); ok(t.pg.locator('.li-side').is_hidden() and t.js("() => document.activeElement.classList.contains('li-filter')"), 'Esc closes it and gives it back', t.js("() => document.activeElement.className"))
    with t.c.expect_page() as x: t.pg.locator(f'.li-r[data-key="{k[2]}"] .li-go').click(modifiers=['ControlOrMeta'])
    x.value.wait_for_url(re.compile('#bill/'), timeout=15000)
    ok(k[2].replace(' ', '') in x.value.url and 'open' not in t.q(), 'with Cmd a row is a link: a new tab', x.value.url); t.done('keyboard')

@test
def saved_and_sheet(p):
    t = Page(p, at='#bills?who=all&hearing=need&lead=nobody'); n = len(t.keys()); t.click('.li-filter'); t.click('.fi-save'); t.pg.locator('.fi-form input').first.fill('Nobody asks'); t.pg.locator('.fi-form button', has_text='Save').first.click(); t.wait(500); c = t.pg.locator('.li-chip', has_text='Nobody asks'); ok(c.count() == 1 and c.get_attribute('aria-pressed') == 'true', 'a saved list is a chip, and it is on'); t.shot('saved')
    c.click(); t.wait(); ok(len(t.keys()) == 75, 'pressed: the usual list'); c.click(); t.wait(); ok(len(t.keys()) == n and t.q() == {'who': 'all', 'hearing': 'need', 'lead': 'nobody'}, 'pressed again: that list', t.q())
    t.pg.reload(); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'"); t.wait(500); ok(c.count() == 1, 'it is there after a reload'); t.click('.li-filter'); t.click('.fi-name[data-a=":lists"]'); t.click('.fi-drop'); t.wait(400); ok(c.count() == 0, 'Remove takes it away')
    t.go('#bills?who=all'); x = t.js("async () => { const L = await import('/nextup2/list.js'), a = L.sheet('bills'), b = L.sheet('bills', ['HB 2444']); return [a.rows.length, a.rows[0], a.csv.charCodeAt(0), a.text.split('\\n').length, b.rows.length, b.rows[1].slice(0, 4), a.csv.split('\\r\\n').length]; }")
    ok(x[0] == x[3] == x[6] == 76 and x[2] == 0xfeff and x[1][:2] == ['Bill', 'Name'] and x[4] == 2 and x[5][0] == 'HB 2444', 'the whole list as a spreadsheet, or only the picked', x)
    t.pg.locator('.li-do .btn', has_text='This list').click()
    with t.pg.expect_download() as d: t.pg.get_by_text('Download a spreadsheet').click()
    ok(d.value.suggested_filename == 'hiphi-bills.csv', 'it is a file', d.value.suggested_filename); t.done('saved')

@test
def phone(p):
    for w, h in ((390, 844), (360, 740)):
        t = Page(p, w, h, at='#bills?who=me&hearing=need'); tag = f'phone {w}'; ok(t.side() == [True], f'{tag}: nothing hangs out at the side', t.side()); t.go('#bills?who=all&hearing=need'); k = t.keys(); ok(t.side() == [True] and len(k) >= 40, f'{tag}: everyone’s too', t.side()); t.shot('phone')
        small = "s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < 43.5).map(e => e.textContent.trim().slice(0, 30))"; ok(not t.js(small, '#v-bills button, .li-go'), f'{tag}: a thumb’s height', t.js(small, '#v-bills button, .li-go'))
        t.click('.li-filter'); t.wait(500); ok(t.pg.locator('#leaf .fi').is_visible() and t.pg.locator('.fi-show').inner_text() == 'Show 49 bills', f'{tag}: the filter is a page, its button says how many', t.pg.locator('.fi-show').inner_text()); ok(not t.js(small, '#leaf .fi button, .fi-show'), f'{tag}: a thumb’s height there', t.js(small, '#leaf .fi button'))
        t.click('#leaf .fi-name[data-a=lead]'); o = t.pg.locator('#leaf .fi-one').nth(1); n = o.locator('em').inner_text(); o.click(); t.wait(); ok(t.pg.locator('.fi-show').inner_text().startswith(f'Show {n} '), f'{tag}: a choice, and the button counts again', [n, t.pg.locator('.fi-show').inner_text()]); t.shot('phone-filter'); ok(t.side() == [True], f'{tag}: nothing hangs out there', t.side())
        t.click('.fi-show'); t.wait(600); ok(t.pg.locator('#leaf').is_hidden() and len(t.keys()) == int(n) and t.q().get('lead'), f'{tag}: Show opens the list', [len(t.keys()), n]); t.click('.li-filter'); t.wait(400); t.pg.go_back(); t.wait(600); ok(t.pg.locator('#leaf').is_hidden() and t.js("() => location.hash").startswith('#bills'), f'{tag}: Back closes the filter and stays on the list')
        t.go('#bills?who=all&hearing=need'); r = t.pg.locator('.li-r').nth(9); r.scroll_into_view_if_needed(); key = r.get_attribute('data-key'); r.locator('.li-go').tap(); t.wait(600); ok(key.replace(' ', '') in t.js('() => location.hash'), f'{tag}: a row opens its page', t.js('() => location.hash')); t.pg.go_back(); t.wait(600); ok(t.pg.locator(f'.li-r[data-key="{key}"]').evaluate('e => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }'), f'{tag}: Back, the same row is in sight')
        t.js("() => { document.querySelector('.view:not([hidden]) .li-main').scrollTop = 0; }"); t.wait(100); b = t.pg.locator('.li-r').nth(1).bounding_box(); x = {'pointerType': 'touch', 'clientX': b['x'] + 90, 'clientY': b['y'] + 20, 'bubbles': True}; e = t.pg.locator('.li-r').nth(1).locator('.li-go'); e.dispatch_event('pointerdown', x); t.wait(650); e.dispatch_event('pointerup', x); e.dispatch_event('click', {'detail': 1}); t.wait()
        ok(t.js("async () => (await import('/nextup2/list.js')).picked('bills')") == [k[1]] and t.js('() => location.hash').startswith('#bills'), f'{tag}: press and hold picks it and does not open it'); t.pg.locator('.li-r').nth(2).locator('.li-go').tap(); t.wait(); ok(len(t.js("async () => (await import('/nextup2/list.js')).picked('bills')")) == 2, f'{tag}: then a press picks the next'); t.shot('phone-picking'); t.done(tag)

@test
def small_windows(p):
    for w, h in ((1280, 720), (1024, 768)):
        t = Page(p, w, h, at='#bills?who=all'); t.click('.li-filter'); t.click('.fi-name[data-a=position], .fi-name[data-a=side]'); ok(t.js("() => [...document.querySelectorAll('.li-go')].slice(0, 8).every(e => e.getBoundingClientRect().width > 180)"), f'{w}: the names keep their room beside the filter'); t.shot('window'); t.done(f'window {w}')

@test
def fast(p):
    """no press takes longer than 100 ms with 250 rows, nor with 3,000"""
    MEASURE = """async ([id, f]) => { const go = new Function('d', 'V', f), t = performance.now(); go(document, window.__nextup.APP.verbs); document.body.offsetHeight; return performance.now() - t; }"""
    def tell(t, id, what, f, most=100): best = min(t.js(MEASURE, [id, f]) for _ in range(1)); ok(best < most, f'{id}: {what} {best:.0f} ms', best); t.wait(450)
    t = Page(p, at='#bills?who=all&also=watch,stopped'); n = t.n({'who': 'all', 'also': 'watch,stopped'}); ok(n > 700, f'{n} bills', n)
    t.go('#bills?who=all&also=watch'); n = t.n({'who': 'all', 'also': 'watch'}); 
    big = "async n => { const L = await import('/nextup2/list.js'), d = L.def('bills'); d.was ||= d.rows; const all = d.was(), l = all.filter(b => b.stage !== 'stopped' && b.stage !== 'law'); for (const b of all) { if (l.length >= n) break; if (!l.includes(b)) l.push(b); } d.rows = () => l; }"
    t.js(big, 250); t.go('#bills?who=all&also=watch,stopped'); ok(t.n({'who': 'all', 'also': 'watch,stopped'}) == 250, '250 rows')
    for what, f in (('Need one', "V['li-chip']('2')"), ('off again', "V['li-chip']('2')"), ('sort by lead', "V['li-sort']('lead')"), ('the other way', "V['li-sort']('lead')"), ('Filter opens', "V['fi-open']('bills')"), ('its 90 issues', "V['fi-fold']('issue')"), ('an issue', "d.querySelector('.fi-one').click()"), ('Clear', "V['li-clear']()"), ('the committees', "V['fi-fold']('committee')"), ('Close', "V['li-side']('')"), ('Yours', "V['li-who']('me')"), ('Everyone', "V['li-who']('all')"), ('a row beside', "V['li-row'](d.querySelectorAll('.li-r')[3].dataset.key, null, null, { detail: 1 })"), ('Next', "V['li-next']('1')"), ('Close it', "V['li-side']('')"), ('a box', "V['li-pick'](d.querySelectorAll('.li-r')[2].dataset.key)"), ('pick all', "V['li-all']()"), ('Done', "V['li-done']()")): tell(t, 'bills', what, f)
    # 3,000 made-up people, as the supporters' page will have them.
    t.js("""async () => { const { LIST } = await import('/nextup2/list.js'), { APP } = window.__nextup, isl = ['Oʻahu', 'Maui', 'Kauaʻi', 'Hawaiʻi Island'], l = Array.from({ length: 3000 }, (_, i) => ({ id: `p${i}`, name: `Person ${(i * 7919) % 3000}`, island: isl[i % 4], since: i % 400, tag: `t${i % 60}` }));
      LIST.define('people3', { page: 'bills', noun: ['supporter', 'supporters'], rows: () => l, key: r => r.id, whose: { me: r => r.since < 10 }, title: (q, n) => `${n} supporters`, order: 'name', cols: [{ key: 'name', name: 'Name', cell: r => r.name, sort: r => r.name, phone: 1 }, { key: 'island', name: 'Island', width: 160, cell: r => r.island, sort: r => r.island, phone: 2 }],
        filters: [{ key: 'words', name: 'Words', words: true, test: (r, v) => r.name.includes(v) }, { key: 'island', name: 'Island', many: true, options: () => isl.map(x => [x, x]), test: (r, v) => r.island === v }, { key: 'tag', name: 'Subject', many: true, options: () => Array.from({ length: 60 }, (_, i) => [`t${i}`, `Subject ${i}`]), test: (r, v) => r.tag === v }], chips: [{ say: 'Maui', q: { island: 'Maui' } }], open: r => ['to', '#week'], pick: [{ say: 'x', press: ['hush'] }], none: () => ['None', '', null] });
      const v = APP.views['bills']; v.was = v.draw; v.draw = el => LIST.draw(el, 'people3'); }"""); t.go('#week'); t.go('#bills?who=all'); ok(t.title() == '3000 supporters', '3,000 rows', t.title()); drawn = len(t.keys()); ok(drawn <= 360, 'only what is near is drawn', drawn)
    for what, f in (('Maui', "V['li-chip']('0')"), ('off again', "V['li-chip']('0')"), ('sort by island', "V['li-sort']('island')"), ('Filter opens', "V['fi-open']('people3')"), ('its subjects', "V['fi-fold']('tag')"), ('a subject', "d.querySelector('.fi-one').click()"), ('Clear', "V['li-clear']()"), ('pick all 3,000', "V['li-all']()"), ('Done', "V['li-done']()")): tell(t, '3,000', what, f)
    b = t.pg.locator('.view:not([hidden]) .li-main')
    for _ in range(12): b.evaluate('e => { e.scrollTop = e.scrollHeight; }'); t.wait(60)
    ok(len(t.keys()) > drawn + 300, 'more come as one scrolls', len(t.keys())); t.done('fast')

if __name__ == '__main__':
    with sync_playwright() as p:
        for n, f in T.items():
            if ONLY and n not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{n} broke off', repr(e)[:700])
    print(f'{sum(res)} of {len(res)} passed'); sys.exit(0 if res and all(res) else 1)
