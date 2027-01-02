# Next Up 2, the menu and "yours first" (R-438, Nate 23 Dec 2026; the places of R-451): the menu on laptop and phone, More with every entry it has (Nate, 1 Jan 2027), the committees page, old addresses, no way left to the older app,
# a day's requests for hearings folded in Week, and whose late work Next Up shows. The live code path against tests/fake_supa.py, and the practice copy.
#   python3 tests/nextup2_more.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, re, pathlib
from urllib.parse import urlparse
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import nextup2_live as L
from nextup2_live import Page, ok, quiet, fresh, lead, hearing, draft, by, plain, BASE, SHOTS
ROOT = pathlib.Path(__file__).resolve().parent.parent
T = {}
def test(f): T[f.__name__] = f; return f
# every link to the older app, and every word of its name, in what can be seen or read out
OLD = """() => [...document.querySelectorAll('a[href]')].filter(a => /staff\\d|index\\.html/.test(a.getAttribute('href'))).map(a => a.getAttribute('href'))
  .concat((document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).join(' ')).match(/staff\\s*v\\s*\\d/gi) || [])"""
CURRENT = "() => [...document.querySelectorAll('header>nav>[aria-current]')].map(a => a.textContent.trim())"
PEOPLE = lambda w: 'More' if w < 1000 else 'People'      # on a phone People is reached through More
NAV = "() => [...document.querySelectorAll('header>nav>:is(a,button)')].filter(a => a.getClientRects().length).map(a => a.textContent.trim())"
go = lambda t, h: (t.pg.evaluate("h => { window.__nextup.APP.close(true); location.hash = h; }", h), t.pg.wait_for_timeout(600))
def small(t, s): return t.pg.evaluate("s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < 43.5).map(e => e.textContent.trim().slice(0, 40))", s)

@test
def menu(p):
    """Team is gone (R-451), and More adds a way and moves nothing (Nate, 1 Jan 2027). Where things stand: Legislators and Committees under People, Ahead beside Week, the words and dates in Help, the panels for whoever may use them under the name, the team's day in Big Picture"""
    for w, h in ((1440, 900), (1280, 800), (390, 844), (360, 740)):
        t = Page(p, w, h, march=True); tag = f'menu {w}'; pg = t.pg; phone = w < 1000
        names = pg.evaluate(NAV); ok(names == ['Next Up', 'Big Picture', 'Week', 'Bills', *([] if phone else ['People']), 'More'], f'{tag}: the five places and More, on a phone five in all', names)
        ok(not pg.locator('header [data-a=team]').count(), f'{tag}: no Team in the menu'); ok(not small(t, 'header>nav>*'), f'{tag}: a thumb’s height', small(t, 'header>nav>*'))
        for v in ('legislators', 'committees'):
            if phone: pg.click('header>nav>[data-of=find]'); pg.wait_for_timeout(400); pg.click(f'#v-find [data-a={v}]')
            else: pg.click('header>nav>[data-of=people]'); pg.wait_for_timeout(400); pg.click(f'.u-tops a[href="#{v}"]:visible')
            pg.wait_for_timeout(600); ok(pg.evaluate('location.hash') == f'#{v}' and pg.locator(f'#v-{v}').is_visible() and pg.evaluate(CURRENT) == [PEOPLE(w)], f'{tag}: {v} opens, {PEOPLE(w)} is marked', [pg.evaluate('location.hash'), pg.evaluate(CURRENT)])
            t.shot(f'{v}-{w}'); ok(not pg.evaluate(OLD), f'{tag}: {v}, no way to the older app', pg.evaluate(OLD))
        go(t, '#next-up'); pg.click('#me'); pg.wait_for_timeout(600); items = pg.eval_on_selector_all('#leaf .p-line b', 'l => l.map(a => a.textContent)'); ok(items == ['Messages', 'Alerts', 'Colors', 'Getting started', 'Help and keys', 'Add somebody you met', 'Started and sent', 'Setup'], f'{tag}: under the name, what is for them', items); t.shot(f'name-{w}'); ok(not small(t, '#leaf .p-line'), f'{tag}: a thumb’s height there too', small(t, '#leaf .p-line'))
        inside = pg.evaluate("() => { const r = document.querySelector('#leaf').getBoundingClientRect(); return [r.left >= 0, r.right <= innerWidth, r.top >= 0, r.bottom <= innerHeight, document.documentElement.scrollWidth <= innerWidth]; }"); ok(all(inside), f'{tag}: it is wholly on the screen', inside)
        pg.click('#leaf [data-do=go][data-a="me/help"]'); pg.wait_for_timeout(600); s = t.text('#v-me-help'); ok('Crossover' in s and 'Write testimony and get it filed' in s and 'Undo what you just did' in s, f'{tag}: Help has the words, the dates, how to, and the keys', s[:300]); ok(not pg.evaluate(OLD), f'{tag}: help, no way to the older app', pg.evaluate(OLD))
        go(t, '#next-up'); pg.click('#me'); pg.wait_for_timeout(500); pg.keyboard.press('Escape'); pg.wait_for_timeout(500); ok(not pg.locator('#leaf').is_visible() and pg.evaluate('document.activeElement.id') == 'me', f'{tag}: Escape closes it and focus goes back')
        go(t, '#picture?who=all'); ok('The team’s day' in t.text('#v-picture') and pg.evaluate(CURRENT) == ['Big Picture'], f'{tag}: the team’s day is in Big Picture', t.text('#v-picture')[:200])
        go(t, '#week'); ok(pg.evaluate(CURRENT) == ['Week'], f'{tag}: Week is marked on Week', pg.evaluate(CURRENT)); pg.click(':is(#tops, .view:not([hidden])) .u-tops a[href="#ahead"]'); pg.wait_for_timeout(500); ok(pg.locator('#v-ahead').is_visible() and pg.evaluate(CURRENT) == ['Week'], f'{tag}: Ahead stands beside it', pg.evaluate(CURRENT))
        if w > 1000: pg.keyboard.press('5'); pg.wait_for_timeout(300); ok(pg.locator('#v-legislators').is_visible(), f'{tag}: the key 5 is People'); pg.keyboard.press('4'); pg.wait_for_timeout(400); ok(pg.evaluate('window.__nextup.APP.view') == 'bills', f'{tag}: the key 4 is Bills')
        t.done(tag)

# ---------- More (Nate, 1 January 2027) ----------
# Every entry, where it has to lead, and who sees it. Written down here by hand and not read from moremenu.js, so that an entry that is lost, renamed or leads astray is found.
ALL, ADMIN, YES = 'everybody', 'admins', 'whoever may approve'
ENTRIES = [('People', [('Legislators', 'legislators', ALL), ('Committees', 'committees', ALL), ('Team', 'team', ALL), ('Coalitions', 'coalitions', ALL), ('Supporters', 'supporters', ADMIN)]),
  ('Work', [('Issues', 'bills/issues', ALL), ('Testimony', 'bills/testimony', ALL), ('New to sort', 'bills/new', ALL), ('Ahead', 'ahead', ALL), ('What moved', '>What moved', ALL), ('Write an update', '>Write an update', ALL), ('Write down a talk', '>', ALL), ('Put hearings in my calendar', '>Put hearings in my calendar', ALL)]),
  ('You', [('Messages', 'me/messages', ALL), ('My views', '>My views', ALL), ('Alerts', 'me/alerts', ALL), ('I am away', '>away', 'the practice copy'), ('Colors', '>Colors', ALL), ('Getting started', '>Getting started', ALL), ('Help and keys', 'me/help', ALL), ('Positions to publish', '>Positions to publish', YES), ('Setup', 'setup', ADMIN)])]
VIEWS = (ROOT / 'nextup2/whose.js').exists()      # the panel My views is whose.js's. Where that is not there yet, the practice copy gets a stand-in, so that the room it takes is measured; the real path shows that nothing is offered that is not there
def offered(admin, approves, practice=True): return [[g, [e for e in l if (VIEWS or practice or e[0] != 'My views') and (e[2] == ALL or admin and e[2] in (ADMIN, YES if practice else ADMIN) or approves and practice and e[2] == YES or practice and e[2] == 'the practice copy')]] for g, l in ENTRIES]
GOT = """() => [...document.querySelectorAll('.mm-group')].filter(g => g.getClientRects().length).map(g => [g.querySelector('p, h2').textContent, [...g.querySelectorAll('[data-more]')].map(e => { const b = e.querySelector('b').cloneNode(true); b.querySelectorAll('em').forEach(x => x.remove()); return b.textContent.trim(); })])"""
HOSTS = ('127.0.0.1', 'localhost', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com')
class Copy:
    """the practice copy, as somebody; every address but our own and the letters' is refused"""
    def __init__(self, b, who='KR', w=1440, h=900, at='#next-up'):
        self.c = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); self.c.route('**/*', lambda r: r.continue_() if urlparse(r.request.url).hostname in HOSTS or r.request.url.startswith(('data:', 'blob:')) else r.abort())
        self.pg = self.c.new_page(); self.pg.set_default_timeout(20000); self.errs = []; self.w, self.h, self.phone = w, h, w < 1000
        self.pg.on('pageerror', lambda e: self.errs.append(str(e))); self.pg.on('console', lambda m: self.errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)
        self.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}{at}'); self.till("document.documentElement.dataset.ready === '1' && !!window.__nextup?.M.me()"); self.pg.evaluate("Promise.all([400, 600, 700, 800].map(w => document.fonts.load(w + ' 20px Commissioner')))"); self.calm()
        if not VIEWS: self.js("() => { window.__nextup.APP.places['my-views'] = () => ({ title: 'My views', html: '<p>A stand-in</p>' }); if (window.__nextup.APP.at.v === 'find') window.__nextup.APP.draw(); }")
    def till(self, js, a=None): self.pg.wait_for_function(js, arg=a, timeout=30000)
    def calm(self): self.till("() => !window.__nextup.APP.resting() && !document.getAnimations().some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity)")
    def js(self, s, a=None): return self.pg.evaluate(s, a)
    def more(self):
        if self.pg.locator('#mm').is_visible(): self.pg.keyboard.press('Escape')      # still open from the step before: a second press on the word would shut it
        self.js("() => { const A = window.__nextup.APP; A.close(true); A.go('next-up'); }"); self.calm()
        if self.phone: self.pg.click('header>nav>[data-of=find]'); self.till("window.__nextup.APP.at.v === 'find' && !!document.querySelector('#v-find [data-more]')")
        else: self.pg.click('#more'); self.till("!!document.querySelector('#mm:not([hidden]) [data-more]')")
        self.calm()
    def shot(self, name):
        if SHOTS: self.pg.screenshot(path=f'{SHOTS}/{name}.png')
    def done(self, tag): ok(not self.errs, f'{tag}: no script error', ' | '.join(self.errs)); self.c.close()

@test
def more_entries(p):
    """each entry is offered to whoever may use it, to nobody else, and opens its place"""
    b = p.chromium.launch()
    for who, admin, yes in (('KR', False, True), ('KV', False, False), ('SY', False, False), ('NT', True, False)):
        for w, h in ((1440, 900), (390, 844)):
            t = Copy(b, who, w, h); tag = f'more {who} {w}'; t.more(); want = offered(admin, yes); got = t.js(GOT); ok(got == [[g, [e[0] for e in l]] for g, l in want], f'{tag}: three groups, Legislators and Committees first, and nothing that is not for them', got); t.shot(f'more-{who}-{w}')
            if t.phone: ok(t.pg.locator('#find-box').is_visible() and t.js("() => document.querySelector('#find-box').getBoundingClientRect().bottom < document.querySelector('#v-find [data-more]').getBoundingClientRect().top"), f'{tag}: the box to find anything stands on top')
            for g, l in want:
                for say, to, _ in l:
                    t.more(); t.pg.locator('.mm-group:visible [data-more]', has_text=say).first.click(); page = not to.startswith('>')
                    try:
                        if page: t.till("v => window.__nextup.APP.at.v === v && !!document.querySelector('main>.view:not([hidden]) h1')", to)
                        elif to == '>away': t.till("!!document.querySelector('#leaf:not([hidden]) #away-to')")
                        else: t.till("s => { const h = document.querySelector('#leaf:not([hidden]) #leaf-title'); return !!h && !!h.textContent.trim() && h.textContent.includes(s); }", to[1:])
                        good = True
                    except Exception: good = False
                    ok(good and not t.pg.locator('#mm').is_visible(), f'{tag}: {say} opens its place, and More is shut', t.js("() => [location.hash, document.querySelector('#leaf-title')?.textContent]"))
            t.done(tag)
    b.close()

@test
def more_words(p):
    """a name and at most six plain words; a number only where something waits, and the one it has elsewhere"""
    b = p.chromium.launch(); t = Copy(b, 'KR'); t.more(); l = t.js("() => [...document.querySelectorAll('#mm .mm-what')].map(e => e.textContent.trim())"); ok(all(0 < len(x.split()) <= 6 for x in l), 'more: what each is for, in six words at most', [x for x in l if not 0 < len(x.split()) <= 6])
    n = dict(t.js("() => [...document.querySelectorAll('#mm [data-more]')].filter(e => e.querySelector('em')).map(e => [e.dataset.more, parseInt(e.querySelector('em').textContent)])")); ok(set(n) == {'bills/new', 'me/messages', 'positions'}, 'more: a number where something waits, nowhere else', n); ok(str(n['me/messages']) == t.pg.inner_text('#word b'), 'more: as many messages as the mark beside the name', n)
    t.pg.click('#mm [data-more="bills/new"]'); t.till("window.__nextup.APP.at.v === 'bills/new'"); ok(t.js("() => +document.querySelector('.view:not([hidden]) .u-tops [aria-current] span').textContent") == n['bills/new'], 'more: as many new bills as on their page', n)
    t.more(); t.pg.click('#mm [data-more=positions]'); t.till("!document.querySelector('#leaf').hidden"); ok(t.js("window.__nextup.APP.toPublish()") == n['positions'], 'more: as many positions as wait', n); t.done('more, numbers')
    # on the real tracker what is still switched off is not offered, and looking saves nothing
    def plain_one(rec): quiet(rec); plain(rec)
    for tag, setup, admin in (('an admin', quiet, True), ('no admin', plain_one, False)):
        for w, h in ((1440, 900), (390, 844)):
            x = Page(p, w, h, setup=setup, march=True); x.pg.click('#more' if w > 999 else 'header>nav>[data-of=find]'); x.pg.wait_for_selector('.mm-group:visible'); x.pg.wait_for_timeout(300); got = x.pg.evaluate(GOT); ok(got == [[g, [e[0] for e in l]] for g, l in offered(admin, False, practice=False)], f'more, the real tracker, {tag} {w}: only what is there for them', got)
            ok(not x.rec.writes, f'more, the real tracker, {tag} {w}: looking saves nothing', x.rec.writes); x.done(f'more, the real tracker, {tag} {w}')
    b.close()

@test
def more_moved(p):
    """What moved opens with one's own bills (Nate, 1 Jan 2027); the team's is one press further, and said plainly where somebody has none"""
    b = p.chromium.launch(); ROWS = "() => [...document.querySelectorAll('#leaf li[data-n]')].map(e => e.dataset.n)"; OWN = "() => { const M = window.__nextup.M; return M.bills().filter(b => M.yoursBill(b)).map(b => b.number); }"
    for w, h in ((1440, 900), (390, 844)):
        for who in ('KR', 'SY'):
            t = Copy(b, who, w, h); pg = t.pg; tag = f'more, what moved, {who} {w}'; mine = set(t.js(OWN)); t.more(); pg.click('[data-more=moved]:visible'); t.till("document.querySelector('#leaf:not([hidden]) #leaf-title')?.textContent === 'All that moved'"); t.calm(); got = set(t.js(ROWS)); t.shot(f'more-moved-{who}-{w}')
            if who == 'SY': ok(not mine and not got and 'You lead or follow no bills yet' in t.pg.inner_text('#leaf'), f'{tag}: nothing of her own, and it says so', [mine, got])
            else: ok(got and got <= mine and 'Your bills, since' in pg.inner_text('#leaf'), f'{tag}: only bills of their own, and it says so', sorted(got - mine))
            say = pg.inner_text('#leaf .moved-team'); pg.click('#leaf .moved-team'); t.till("document.querySelector('#leaf')?.innerText.includes('Everyone’s bills, since')"); t.calm(); l = t.js(ROWS); ok(len(l) == int(re.search(r'\d+', say)[0]) and set(l) > got and not pg.locator('#leaf .moved-team').count(), f'{tag}: one press further the team’s, as many as it said', [say, len(l)])
            pg.fill('#leaf [data-moved]', 'zzzz'); t.till("!document.querySelector('#leaf li[data-n]')"); pg.click('#leaf [data-do=back]:visible'); t.calm()
            if who == 'KR': t.till("document.querySelector('#leaf')?.innerText.includes('Your bills, since')"); pg.fill('#leaf [data-moved]', ''); t.till("n => document.querySelectorAll('#leaf li[data-n]').length >= n", len(got)); ok(set(t.js(ROWS)) == got, f'{tag}: after Back the search looks through their own again', len(t.js(ROWS)))
            t.done(tag)
    b.close()

@test
def more_keyboard(p):
    b = p.chromium.launch(); t = Copy(b, 'KR'); pg = t.pg; on = lambda: t.js("() => [document.activeElement.dataset.more || document.activeElement.id, !document.querySelector('#mm')?.hidden && !!document.querySelector('#mm'), document.querySelector('#more').getAttribute('aria-expanded')]")
    pg.focus('#more'); pg.keyboard.press('Enter'); ok(on() == ['legislators', True, 'true'], 'more, keys: Enter opens it, on its first entry', on())
    for k, want in (('ArrowDown', 'committees'), ('ArrowRight', 'bills/testimony'), ('ArrowRight', 'my-views'), ('ArrowRight', 'committees'), ('ArrowLeft', 'my-views'), ('End', 'positions'), ('ArrowDown', 'legislators'), ('ArrowUp', 'positions'), ('Home', 'legislators')): pg.keyboard.press(k); ok(on()[0] == want, f'more, keys: {k} goes to {want}', on())
    pg.keyboard.press('3'); ok(on()[1] and t.js('window.__nextup.APP.at.v') == 'next-up', 'more, keys: the single keys are silent while it is open')
    pg.keyboard.press('Escape'); ok(on() == ['more', False, 'false'], 'more, keys: Esc shuts it, and its word has the focus again', on())
    pg.keyboard.press('ArrowDown'); ok(on()[:2] == ['legislators', True], 'more, keys: the arrow down opens it too', on()); pg.keyboard.press('Tab'); ok(not on()[1] and on()[0] == 'find-box', 'more, keys: Tab shuts it and goes on from its word', on()); pg.keyboard.press('Escape')
    pg.focus('#more'); pg.keyboard.press('ArrowLeft'); ok(t.js('document.activeElement.dataset.of') == 'people', 'more, keys: the arrows walk along the menu with it', on()); pg.keyboard.press('ArrowRight'); ok(on()[0] == 'more' and not on()[1], 'more, keys: and only Enter opens it', on())
    t.calm(); pg.keyboard.press('Enter'); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); t.till("window.__nextup.APP.at.v === 'committees'"); t.till("document.activeElement.tagName === 'H1'"); ok(not on()[1], 'more, keys: Enter chooses, and the page’s heading has the focus', on())
    t.more(); pg.mouse.click(20, 700); ok(not on()[1], 'more: a press outside shuts it', on()); t.more(); pg.click('#more'); ok(not on()[1], 'more: a second press on the word too', on())
    t.more(); pg.click('#me'); t.till("!document.querySelector('#leaf').hidden"); ok(not on()[1], 'more: the press that shuts it also does what it is for', on()); pg.keyboard.press('Escape'); t.till("document.querySelector('#leaf').hidden"); t.calm()
    # the app's own line at the foot comes with a resize that it makes up (the connection was lost): More stays. A window that really changes shuts it
    t.more(); t.js("window.__nextup.APP.offline(true, 'at 9:00 AM')"); pg.wait_for_selector('#undo.stay'); ok(on()[1], 'more: a line at the foot does not shut it', on()); t.js('window.__nextup.APP.offline(false)'); ok(on()[1], 'more: nor does the connection that is back', on())
    t.js("dispatchEvent(new PopStateEvent('popstate', { state: history.state }))"); ok(on()[1], 'more: nor does the step that a closed panel takes back a moment later', on())
    pg.set_viewport_size({'width': 1300, 'height': 900}); t.till("document.querySelector('#mm').hidden"); ok(on()[2] == 'false', 'more: a window that changes shuts it', on()); pg.set_viewport_size({'width': 1440, 'height': 900}); t.calm()
    # what opens from it is a panel like any other: closed, the focus is back at the word
    t.more(); pg.click('#mm [data-more=colours]'); t.till("!document.querySelector('#leaf').hidden"); pg.keyboard.press('Escape'); t.till("document.querySelector('#leaf').hidden"); ok(on()[0] == 'more', 'more: a panel opened from it gives the focus back to the word', on())
    href = t.js("() => Object.fromEntries([...document.querySelectorAll('#mm a[data-more]')].map(a => [a.dataset.more, a.getAttribute('href')]))"); ok(href.get('committees') == '#committees' and href.get('bills/issues') == '#bills/issues' and '#' not in href.values(), 'more: pages are links with an address of their own', href); t.done('more, keys'); b.close()

ROOM = """() => { const l = [...document.querySelectorAll('header>*, header>nav>*')].filter(e => e.getClientRects().length && e.tagName !== 'NAV').map(e => [e.textContent.trim().slice(0, 14) || e.id, e.getBoundingClientRect()]).sort((a, b) => a[1].left - b[1].left), f = document.querySelector('#find-box'), s = getComputedStyle(f), c = document.createElement('canvas').getContext('2d'); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  return { over: l.filter((x, i) => i && x[1].left < l[i - 1][1].right - .5).map(x => x[0]), nav: new Set([...document.querySelectorAll('header>nav>*')].filter(e => e.getClientRects().length).map(e => Math.round(e.getBoundingClientRect().top))).size, high: Math.max(...[...document.querySelectorAll('header>nav>*')].map(e => e.getBoundingClientRect().height)), type: Math.min(...[...document.querySelectorAll('header>nav>*')].map(e => parseFloat(getComputedStyle(e).fontSize))), wide: document.documentElement.scrollWidth - innerWidth, last: l[l.length - 1][1].right <= innerWidth, cut: c.measureText(f.placeholder).width - (f.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)) }; }"""
@test
def more_fits(p):
    """one line at every width, My Plan included, without small print; the panel is whole on the screen; on a phone a thumb's height"""
    b = p.chromium.launch()
    for who in ('NT', 'CC', 'KR'):
        for w, h in ((1440, 900), (1366, 768), (1280, 720), (1200, 800), (1024, 768)):
            t = Copy(b, who, w, h); tag = f'more fits, {who} at {w}x{h}'; names = t.js(NAV); ok(names == ['Next Up', 'Big Picture', 'Week', 'Bills', 'People', *(['My Plan'] if who != 'KR' else []), 'More'], f'{tag}: My Plan where it was, More after it', names)
            r = t.js(ROOM); ok(not r['over'] and r['nav'] == 1 and r['high'] <= 48 and r['type'] >= 18 and r['wide'] <= 0 and r['last'], f'{tag}: one line, nothing over anything', r); ok(r['cut'] <= 0, f'{tag}: the words in the box are whole', r)
            t.more(); x = t.js("() => { const m = document.querySelector('#mm'), r = m.getBoundingClientRect(), w = document.querySelector('#more').getBoundingClientRect(), l = [...m.querySelectorAll('[data-more]')], big = l.slice(0, 2), size = e => parseFloat(getComputedStyle(e.querySelector('b')).fontSize); return { in: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.top >= w.bottom, under: r.left <= w.left && r.right >= w.right, whole: m.scrollHeight <= m.clientHeight + 1, cols: new Set([...m.children].map(e => Math.round(e.getBoundingClientRect().top))).size, low: l.filter(e => e.getBoundingClientRect().height < 32).length, large: big.every(e => size(e) > size(l[2])), print: Math.min(...[...m.querySelectorAll('.mm-what')].map(e => parseFloat(getComputedStyle(e).fontSize))) }; }")
            ok(x['in'] and x['under'] and x['whole'] and x['cols'] == 1 and not x['low'] and x['large'] and x['print'] >= 16, f'{tag}: the panel is whole, under its word, the first two stand out', x); t.shot(f'more-fits-{who}-{w}'); t.done(tag)
    for who in ('NT', 'CC'):
        for w, h in ((390, 844), (360, 740)):
            t = Copy(b, who, w, h); tag = f'more fits, {who} at {w}x{h}'; names = t.js(NAV); ok(names == ['Next Up', 'Big Picture', 'Week', 'Bills', 'More'], f'{tag}: the bar has five', names); t.more(); ok(t.js(CURRENT) == ['More'], f'{tag}: More is marked', t.js(CURRENT))
            x = t.js("() => { const l = [...document.querySelectorAll('#v-find [data-more]')].map(e => [e.textContent, e.getBoundingClientRect()]); return { low: l.filter(([, r]) => r.height < 44).map(x => x[0]), out: l.filter(([, r]) => r.left < 0 || r.right > innerWidth).map(x => x[0]), wide: document.documentElement.scrollWidth - innerWidth, alone: [...document.querySelectorAll('#v-find [data-more] em')].filter(e => { const g = document.createRange(), t = e.previousSibling; g.selectNodeContents(t); return Math.abs(g.getBoundingClientRect().top - e.getBoundingClientRect().top) > 12; }).length }; }"); ok(not x['low'] and not x['out'] and x['wide'] <= 0 and not x['alone'], f'{tag}: a thumb’s height, nothing hangs out, no number on a line by itself', x); t.shot(f'more-fits-{who}-{w}'); t.done(tag)
    b.close()

@test
def more_old_addresses(p):
    """#find and #find?q= go on working, on both"""
    b = p.chromium.launch()
    for w, h in ((1440, 900), (390, 844)):
        t = Copy(b, 'KR', w, h, '#find'); ok(t.js('window.__nextup.APP.at.v') == 'find' and t.pg.locator('#v-find [data-more=committees]').is_visible(), f'#find {w}: the page with the groups'); ok(t.pg.title() == ('More, HIPHI' if t.phone else 'Find, HIPHI'), f'#find {w}: its name', t.pg.title())
        if t.phone:
            t.pg.click('#find-box'); t.pg.keyboard.type('lunch'); t.till("location.hash === '#find?q=lunch' && !!document.querySelector('#find-list:not([hidden]) [role=option]')"); ok(True, f'#find {w}: one types and has the answers')
            t.pg.click('.find-x'); t.till("location.hash === '#find'"); t.pg.click('#v-find [data-more="me/alerts"]'); t.till("window.__nextup.APP.at.v === 'me/alerts'"); t.calm(); s = t.pg.inner_text('#v-me-alerts .ln-back').strip(); ok(s == 'More', f'#find {w}: the way back from Alerts says where it leads', s); t.pg.click('#v-me-alerts .ln-back'); t.till("window.__nextup.APP.at.v === 'find'")
        t.done(f'#find {w}'); t = Copy(b, 'KR', w, h, '#find?q=lunch'); t.till("() => document.querySelector('#find-box').value === 'lunch' && !!document.querySelector('#find-list:not([hidden]) [role=option]')"); ok(True, f'#find?q=lunch {w}: the answers stand there'); t.done(f'#find?q= {w}')
    b.close()

@test
def sign_in(p):
    """signed out there is no menu: nothing of the frame may run into its absence"""
    b = p.chromium.launch(); c = b.new_context(); L.install(c, me_email='nate@example.test'); c.add_init_script('localStorage.clear()'); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE + '/nextup2.html', wait_until='load'); pg.wait_for_timeout(1500)
    pg.evaluate("() => { const i = document.querySelector('input'); if (i) i.focus(); document.body.click(); }"); pg.keyboard.press('Escape'); pg.wait_for_timeout(300); ok(not errs, 'sign-in or signed in: no script error from the menu', errs); b.close()

@test
def addresses(p):
    t = Page(p, march=True); pg = t.pg; l = pg.evaluate("() => { const M = window.__nextup.M, x = M.legs()[0]; return [x.id, M.slug(x.name.replace(/^\\S+ /, '')), x.name]; }")
    for h, v, said in [('#legislators', 'legislators', 'legislators'), ('#/legislators', 'legislators', 'legislators'), ('#/lawmakers', 'legislators', 'legislators'), ('#committees', 'committees', 'committees'), ('#/committees', 'committees', 'committees'), (f'#legislator/{l[1]}', 'legislator', l[2]), (f'#legislator/{l[0]}', 'legislator', l[2]), (f'#/legislator/{l[0]}', 'legislator', l[2])]:
        go(t, '#next-up'); go(t, h); s = t.text('.view:not([hidden])'); ok(pg.evaluate('window.__nextup.APP.view') == v and said.lower() in s.lower() and pg.evaluate(CURRENT) == ['People'], f'address {h} opens {v}', [pg.evaluate('window.__nextup.APP.view'), s[:120]])
    t.done('addresses')

@test
def committees_yours_first(p):
    def setup(rec): quiet(rec); b = fresh(rec); b.update(stage='first_decking'); lead(rec, b, rec.me['id']); return b
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=setup, march=True, at='#committees'); pg = t.pg
        # Since R-451 the committees are a list: yours by itself first, the hearing beside each is one with a bill of yours, and a press goes on to the committee's page.
        rows = "() => [...document.querySelectorAll('#v-committees .li-r')].map(r => [r.dataset.key, r.innerText])"; pg.wait_for_function("document.querySelector('#v-committees .li-r')")
        want = pg.evaluate("() => { const M = window.__nextup.M, mine = M.bills().filter(b => b.stage === 'second' && (M.isLead(b) || M.follows(b))); return M.committees().filter(c => c.members.length && mine.some(b => b.at.includes(c.code))).map(c => c.code); }"); got = pg.evaluate(rows); ok(want and sorted(k for k, _ in got) == sorted(want), f'committees {w}: opens on yours', [want, got])
        own = pg.evaluate("""ks => { const M = window.__nextup.M, mine = b => M.isLead(b) || M.follows(b); return ks.map(c => { const h = M.hearings().filter(h => h.by.includes(c) && h.bills.some(n => M.bill(n) && M.bill(n).position !== 'm' && mine(M.bill(n)))).sort((a, b) => a.at - b.at)[0]; return [c, h ? M.when(h.at) : '']; }); }""", [k for k, _ in got]); ok(all(x in dict(map(tuple, got))[c].replace('\u00a0', ' ') for c, x in own), f'committees {w}: beside your bills, the hearing is one of yours', [own, got])
        go(t, '#committees?who=all'); pg.wait_for_function("document.querySelectorAll('#v-committees .li-g').length > 1"); g = pg.eval_on_selector_all('#v-committees .li-g h2', "l => l.map(h => h.firstChild.textContent.trim())"); all_ = [k for k, _ in pg.evaluate(rows)]; ok(g[0] == 'With your bills' and sorted(all_[:len(want)]) == sorted(want) and len(all_) > len(want), f'committees {w}: among all of them yours first, under their own heading', [g, all_])
        go(t, f'#committee/{want[0]}'); s = t.text('#v-committee'); ok('members' in s and 'Our bills there' in s and pg.evaluate(CURRENT) == [PEOPLE(w)], f'committees {w}: its page opens', s[:200]); ok(pg.locator('#v-committee .people-members li').count() > 2, f'committees {w}: with its members')
        go(t, '#legislators?who=all&group=island'); pg.wait_for_function("document.querySelectorAll('#v-legislators .li-g').length > 1"); c = pg.eval_on_selector_all('#v-legislators .li-g h2', "l => l.map(h => h.firstChild.textContent.trim())"); ok('Oʻahu' in c and 'Kauaʻi' in c, f'committees {w}: Legislators can be read by island too', c); t.done(f'committees {w}')

@test
def no_old_app(p):
    mine = 'nextup2.html nextup2/app.js nextup2/main.js nextup2/links.js nextup2/me.js nextup2/setup.js nextup2/alerts.js nextup2/signin.js nextup2/help.js nextup2/people.js nextup2/week.js nextup2/ahead.js nextup2/next.js'.split()
    bad = [(f, i + 1) for f in mine for i, l in enumerate((ROOT / f).read_text().split('\n')) if re.search(r'Staff(\s|\\u00a0|&nbsp;)v\d|staff\d\.html', l) and not l.startswith(('export const six', '//'))]
    ok(not bad, 'source: no link and no words to the older app in these files', bad)
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, march=True); pg = t.pg
        for v in ('#next-up', '#week', '#ahead', '#legislators', '#committees', '#nowhere'): go(t, v); ok(not pg.evaluate(OLD), f'old {w} {v}', pg.evaluate(OLD))
        for k in ('me', 'team', 'help'): pg.evaluate("k => { const A = window.__nextup.APP; A.close(true); A.leaf(k); }", k); pg.wait_for_timeout(500); ok(not pg.evaluate(OLD), f'old {w} panel {k}', pg.evaluate(OLD)); t.shot(f'panel-{k}-{w}')
        pg.evaluate("() => { const A = window.__nextup.APP; A.close(true); A.leaf('me'); }"); pg.wait_for_timeout(500); s = t.text('#leaf'); ok('Sign out' in s and 'Alerts' in s and 'Every alert' not in s and 'practice copy' in s, f'old {w}: under your name, alerts, practice and sign out', s[:400]); t.done(f'old {w}')
    b = p.chromium.launch(); pg = b.new_page(); pg.route('**/demo/**', lambda r: r.abort()); pg.goto(BASE + '/nextup2.html?demo=1'); pg.wait_for_selector('.sorry', timeout=20000); s = pg.inner_text('.sorry')
    ok('did not load' in s and pg.locator('.sorry button', has_text='Try again').count() == 1 and not pg.locator('.sorry a').count(), 'the failure page offers Try again and no other app', s); b.close()

# ---------- Week ----------
DAYS = """([scope, k]) => { const M = window.__nextup.M, out = [0, 0, 0, 0, 0].map(() => [0, 0]); M.week(scope, k).forEach(e => { if ((e.follow || []).length) return; const a = e.type === 'job' ? !e.job.done && M.asking(e.job) : e.type === 'capitol' && !e.asked && M.asking(e.job); if (a) { out[e.day][0]++; if (M.has(e.job)) out[e.day][1]++; } }); return out; }"""
SAID = "() => [...document.querySelectorAll('#v-week .wk-asks')].map(e => [e.dataset.a.split('|')[1], e.textContent.replace(/\\s+/g, ' ').trim(), e.getAttribute('aria-expanded')])"
def want(n, y, scope): return rf"^{n} (hearings|hearing|votes|vote|hearings and votes) to ask for" + (rf", {y} yours$" if scope == 'all' and y else '$')

@test
def week_fold(p):
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, march=True, at='#week'); pg = t.pg; folded_any = 0
        for k in (0, 1):
            for scope in ('all', 'mine'):
                pg.evaluate("h => window.__nextup.APP.to(h)", f"#week?who={'me' if scope == 'mine' else 'all'}&due=1" + ('&week=2026-03-23' if k else '')); pg.wait_for_timeout(900)      # what is due stands in Week when it is asked for
                n = pg.evaluate(DAYS, [scope, k]); said = {int(d): s for d, s, _ in pg.evaluate(SAID)}; need = {d for d, (a, _) in enumerate(n) if a > (1 if scope == 'all' else 3)}
                ok(set(said) == need and all(re.match(want(n[d][0], n[d][1], scope), said[d]) for d in said), f'week {w} {scope} {k}: a line for each day with many, with the right counts', [n, said])
                folded_any += len(said)
                if scope == 'all' and said:
                    t.shot(f'week-{w}-{k}'); before = pg.locator('#v-week .wk-due1:not(.wk-fold)').count(); d = max(said, key=lambda d: n[d][0]); line = pg.locator(f'#v-week .wk-asks[data-a$="|{d}|asks"]'); line.click(); pg.wait_for_timeout(500)
                    ok(pg.locator('#v-week .wk-due1:not(.wk-fold)').count() == before + n[d][0] and line.get_attribute('aria-expanded') == 'true' and pg.evaluate("document.activeElement.classList.contains('wk-asks')"), f'week {w} {k}: unfolds in place into that many', [before, pg.locator('#v-week .wk-due1:not(.wk-fold)').count(), n[d]])
                    t.shot(f'week-{w}-{k}-open'); line.click(); pg.wait_for_timeout(500); ok(pg.locator('#v-week .wk-due1:not(.wk-fold)').count() == before, f'week {w} {k}: and folds again')
        ok(folded_any > 0, f'week {w}: there was something to fold'); ok(not small(t, '#v-week .wk-asks'), f'week {w}: a thumb’s height'); t.done(f'week {w}')

# ---------- Next Up: whose late work ----------
def late(rec, follow=False, mine=False, days=0.3):
    """a teammate's letter that is behind, on a bill that is not yours; and a bill nobody leads with a hearing"""
    quiet(rec); plain(rec); kv = by(rec, 'KV')['id']; b, c = fresh(rec), fresh(rec, 1); lead(rec, b, kv, *([rec.me['id']] if mine else [])); draft(rec, b, hearing(rec, b, days=days, due=1), 'draft', submitted_by=kv)
    if follow: rec.data['bill_follows'] = [{'advocate_id': rec.me['id'], 'bill_id': b['id']}]
    lead(rec, c); hearing(rec, c, days=9); return b
LATE = "() => window.__nextup.M.behind().map(j => j.bill)"
@test
def whose_late(p):
    num = lambda b: f"{b['bill_number'][:2]} {int(b['bill_number'][2:])}"
    for tag, kw, shown, admin in [('not yours', {}, False, False), ('you follow', {'follow': True}, False, False), ('you lead with them', {'mine': True}, None, False), ('you approve', {}, False, 'approver'), ('you approve, under two hours', {'days': 0.07}, True, 'approver'), ('not yours, under two hours', {'days': 0.07}, False, False), ('an admin, while somebody else approves', {}, False, True)]:
        def setup(rec, kw=kw, admin=admin):
            b = late(rec, **kw)
            if admin == 'approver': rec.me.update(can_approve=True)
            elif admin: rec.me.update(is_admin=True)
            return b
        t = Page(p, setup=setup, march=True); b = t.x; n = num(b); s = t.text()      # at nine in the morning: "within two hours" is of the same day
        ok(n in t.pg.evaluate(LATE), f'late, {tag}: the letter is behind', t.pg.evaluate(LATE))
        seen = n in ' '.join(t.pg.locator('#v-next-up .nx-yellow').all_inner_texts()).replace('\xa0', ' ')      # since R-451: only when the Capitol closes within two hours, and you may help. Before that it stands on Big Picture, for everybody
        if shown is not None: ok(seen == shown, f"late, {tag}: {'said' if shown else 'not said'} in Next Up", s[:400])
        t.pg.evaluate("window.__nextup.APP.to('#picture?who=all')"); t.pg.wait_for_selector('#v-picture h1'); t.pg.wait_for_timeout(400); ok(n in t.text('#v-picture').replace('\xa0', ' '), f'late, {tag}: Big Picture has it at risk, for everybody', t.text('#v-picture')[:300]); t.pg.evaluate("window.__nextup.APP.go('next-up')"); t.pg.wait_for_timeout(300)
        # a bill nobody leads is a job, "Choose a lead", for whoever approves; an admin gets it only when nobody does (R-439)
        lists = t.pg.evaluate("() => window.__nextup.M.nextUp().some(j => j.kind === 'assign')")
        ok(lists == (admin == 'approver'), f"late, {tag}: choosing who leads the bill nobody leads is {'' if admin == 'approver' else 'not '}on your list", s[:400])
        t.pg.evaluate("window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(600); ok(t.pg.evaluate("location.hash") == '#picture/team' and t.pg.locator('.team-rows li').count() > 0, f'late, {tag}: the team’s day still has the whole list', t.text('#page')[:300]); t.done(f'late {tag}')

@test
def ahead_yours(p):
    t = Page(p, march=True, at='#ahead'); r = t.pg.evaluate("() => { const M = window.__nextup.M; return [...document.querySelectorAll('#v-ahead [data-do=leaf][data-a=bill]')].map(e => e.dataset.b).filter(n => { const b = M.bill(n); return !(M.mineToo(n) || M.follows(b) || M.isLead(b)); }); }")
    ok(t.pg.locator('#v-ahead .li-who [data-a=me]').get_attribute('aria-pressed') == 'true' and not r, 'Ahead opens on Yours with nothing of anybody else’s', r); t.done('ahead')

@test
def practice_copy(p):
    for who in ('NT', 'KV', 'KR'):
        for w, h in ((1440, 900), (390, 844)):
            b = p.chromium.launch(); pg = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000).new_page(); errs = []
            pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}'); pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000); pg.wait_for_timeout(500)
            shot = lambda n: SHOTS and pg.screenshot(path=f'{SHOTS}/demo-{who}-{n}-{w}.png'); shot('next-up')
            bad = pg.evaluate("() => { const M = window.__nextup.M, f = document.querySelector('#v-next-up .nx-loud'), s = f ? f.innerText : ''; return M.behind().filter(j => !(M.canTake(j) && j.cap - M.now() <= 2) && !M.has(j) && !M.isLead(j.b) && !M.follows(j.b) && j.by !== M.me() && !(M.canApprove() && (!M.admin() || j.ids.some(id => M.personOf(M.nameOfId(id))?.can_approve))) && s.includes(j.bill)).map(j => j.bill); }"); ok(not bad, f'{who} {w}: no late work of others that does not touch you, except in its last two hours for whoever may help', bad)
            ok(('with no lead' in pg.inner_text('#v-next-up')) <= pg.evaluate('window.__nextup.M.admin()'), f'{who} {w}: no lead only for admins')
            pg.click('#me'); pg.wait_for_timeout(500); shot('name'); pg.keyboard.press('Escape')
            pg.evaluate("location.hash = '#committees'"); pg.wait_for_timeout(600); shot('committees')
            pg.evaluate("location.hash = '#week'"); pg.wait_for_timeout(500); pg.evaluate("window.__nextup.APP.to('#week?who=all&due=1&week=2026-03-23')"); pg.wait_for_timeout(900); ok(pg.locator('#v-week .wk-asks').count() > 0, f'{who} {w}: Week for Everyone folds the requests'); shot('week-all')
            ok(not pg.evaluate(OLD), f'{who} {w}: no way to the older app', pg.evaluate(OLD)); ok(not errs, f'{who} {w}: no script error', errs); b.close()

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if L.ONLY and k not in L.ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
