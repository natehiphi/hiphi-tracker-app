# Next Up 2, Big Picture, one's own (R-451, PERSONAL.md): what the page opens with for whom and why; every part on, off and moved, "As it was" and Undo; what is remembered, and that only one setting is written;
# each number against the list behind it; nothing that is at risk left out without a word; on five widths. On the practice copy, and on the live code path against tests/fake_supa.py.
#   python3 tests/nextup2_own_picture.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, pathlib, datetime
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import nextup2_live as L
from nextup2_live import Page, ok, by, BASE, SHOTS
from nextup2_picture import WIDER, OVER, READY, stages, at, fence
T = {}
def test(f): T[f.__name__] = f; return f
V = 'main>.view:not([hidden])'; PHONE = (390, 844); SMALL = (360, 740)
ALL = ['approve', 'with', 'who', 'legs', 'coms', 'hearings', 'asks', 'issues', 'moved']
PARTS = "() => [...document.querySelectorAll('main>.view:not([hidden]) [data-part]')].map(e => e.dataset.part)"
OWN = "async f => { const O = await import('/nextup2/picture_own.js'), C = await import('/nextup2/count.js'); return new Function('O', 'C', 'A', 'return ' + f)(O, C, window.__nextup.APP); }"
# the words one sees without scrolling; the numbers inside the marks are a picture
SEEN = "() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n = 0; while (w.nextNode()) { const t = w.currentNode, e = t.parentElement; if (!t.textContent.trim() || !e.checkVisibility() || e.closest('.sr, script, style, #say, .picture-marks')) continue; const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect(); if (b.width < 2 || b.top >= innerHeight || b.bottom <= 0) continue; n += t.textContent.trim().split(/\\s+/).length; } return n; }"
# every line that leads to a whole list: the number in it, and the number of rows there
LISTS = """async () => { const { LIST } = await import('/nextup2/list.js'), out = []; for (const e of document.querySelectorAll('main>.view:not([hidden]) :is(.picture-door, .picture-g, .picture-more)')) { const h = e.getAttribute('href'), t = (e.querySelector('.picture-n') || e).innerText.replace(/\\s+/g, ' ').trim(), n = +(t.match(/\\d+/) || [])[0];
  if (!h || !/^#(bills|bills\\/issues|bills\\/testimony|week|legislators|committees)\\?/.test(h)) { if (h !== '#next-up/all' && !e.dataset.do) out.push([t, h, 'leads nowhere']); continue; } const [id, q] = h.slice(1).split('?'), k = LIST.rows(id, Object.fromEntries(new URLSearchParams(q))).length; out.push([t, h, Number.isNaN(n) ? (k ? 'ok' : 'empty') : n === k ? 'ok' : k]); } return out; }"""
ROWS = "() => [...document.querySelectorAll('main>.view:not([hidden]) :is([data-part]:not([data-part=who]), .picture-risk) :is(.picture-li, .picture-rows)')].map(e => e.children.length)"

class Copy:
    """the practice copy, as one of the people in it, with no address open but our own and the three the page needs"""
    def __init__(self, p, who='KR', size=(1440, 900), h='#picture'):
        w, y = size; self.b = p.chromium.launch(); c = self.b.new_context(viewport={'width': w, 'height': y}, has_touch=w < 1000, is_mobile=w < 1000, reduced_motion='reduce'); fence(c); self.pg = c.new_page(); self.pg.set_default_timeout(20000); self.errs = []
        self.pg.on('pageerror', lambda e: self.errs.append(str(e))); self.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}{h}'); self.ready()
    def ready(self): self.pg.wait_for_function(READY, timeout=60000); self.pg.evaluate("() => { window.__t = performance.now(); }"); self.pg.wait_for_function("() => performance.now() - window.__t > 1000 && document.querySelector('main>.view:not([hidden]) h1')")
    def js(self, f, a=None): return self.pg.evaluate(f, a)
    def own(self, f): return self.js(OWN, f)
    def text(self, s=V): return ' '.join(self.pg.inner_text(s).replace('\xa0', ' ').split())
    def parts(self): return self.js(PARTS)
    def till(self, f, a=None):
        try: self.pg.wait_for_function(f, arg=a, timeout=15000); return True
        except Exception: return False
    def order(self, l): return self.till("l => [...document.querySelectorAll('main>.view:not([hidden]) [data-part]')].map(e => e.dataset.part).sort().join() === l", ','.join(sorted(l)))
    def panel(self): self.pg.locator(f'{V} .picown-open').click(); self.pg.wait_for_selector('#leaf .picown')
    def rows(self): return self.js("() => [...document.querySelectorAll('#leaf [data-part]')].filter(e => e.querySelector('[role=switch][aria-checked=true]')).map(e => e.dataset.part)")
    def calm(self): self.js("() => { window.__t = performance.now(); }"); self.pg.wait_for_function('() => performance.now() - window.__t > 900')      # a second press in the same moment is held (APP.saves)
    def flip(self, k): self.calm(); self.pg.locator(f'#leaf [data-do=picture-part][data-a={k}]').click()
    def move(self, k, way): self.calm(); self.pg.locator(f'#leaf [data-do=picture-move][data-a={k}][data-b={way}]').click(force=True)
    def told(self, words): return self.till("w => { const e = document.querySelector('#undo'); return !e.hidden && e.textContent.replace(/\\u00a0/g, ' ').includes(w); }", words)
    def undo(self): self.calm(); self.pg.locator('#undo button', has_text='Undo').click()
    def all_on(self, who):
        """every part on the page, as if somebody had switched each of them on"""
        self.js("async ([w, l]) => { const D = await import('/nextup2/data2.js'); await D.setOwn('picture', o => ({ ...(o || {}), [w]: l }), ''); window.__nextup.M.refresh('own'); }", [who, ALL]); self.js("w => window.__nextup.APP.set({ q: { who: w } })", who)
    def shot(self, n):
        if SHOTS: self.pg.screenshot(path=f'{SHOTS}/{n}.png')
    def done(self, tag): ok(not self.errs, f'{tag}: no script error', self.errs); self.b.close()

# who, what it opens with, why, and its parts on a laptop in the order of the two columns: the left one first
WHO = [('KR', 'all', 'runs', ['asks', 'who', 'moved'], '6 of our 75 bills are at risk'), ('NT', 'all', 'runs', ['asks', 'who', 'moved'], '6 of our 75 bills are at risk'), ('KV', 'me', 'work', ['legs', 'with', 'moved'], '1 of your 7 bills is at risk'),
  ('JN', 'me', 'work', ['approve', 'legs', 'with', 'moved'], 'None of your 4 bills is at risk'), ('LR', 'me', 'work', ['legs', 'with', 'moved'], '1 of your 7 bills is at risk'), ('SY', 'coalitions', 'coalition', ['moved', 'hearings'], '1 of your coalition’s 6 bills is at risk')]
@test
def opens(p):
    for who, view, why, parts, head in WHO:
        t = Copy(p, who); x = t.own('[O.start(), O.view(), O.offers(), C.atRisk(C.ours()).length, C.atRisk(C.ours(O.view())).length]'); ok(x[0] == {'who': view, 'why': why} and x[1] == view, f'{who}: opens with {view}, because of {why}', x); ok(t.parts() == parts, f'{who}: its parts, in their order', t.parts())
        h = t.text(f'{V} h1'); ok(h == head, f'{who}: the sentence speaks of what is shown', h); on = t.pg.locator(f'{V} .picture-whose [aria-pressed=true]').get_attribute('data-a'); ok(on == view, f'{who}: and the choice on top says whose', on)
        s = t.text(); more = x[3] - x[4]; say = f'{more} more of the team’s' if x[4] else f'{more} of the team’s other bills'; ok(view == 'all' or say in s, f'{who}: {more} at risk for others are said', s[:500]); n = t.js(SEEN); ok(n <= 220, f'{who}: no more than 220 words in view', n); t.shot(f'opens-{who}'); t.done(who)

@test
def nothing_yet(p):
    """live, somebody new: no bills, no work, no coalition. The team's page, and one line that says why"""
    def new(rec): L.plain(rec); me = rec.me['id']; rec.me['prefs'] = {}; rec.data['bill_assignments'][:] = [a for a in rec.data['bill_assignments'] if a['advocate_id'] != me]; [rec.data.get(k, []).clear() for k in ('bill_follows', 'bill_followers', 'bill_todos')]; rec.data['testimony_drafts'][:] = [d for d in rec.data['testimony_drafts'] if me not in (d.get('submitted_by'), d.get('approved_by'))]
    t = Page(p, setup=new, march=True, at='#picture'); t.pg.wait_for_selector(f'{V} h1'); s = t.text(V); x = t.pg.evaluate(OWN, '[O.start(), O.view(), O.offers()]'); ok(x[0] == {'who': 'all', 'why': 'nothing'} and x[1] == 'all', 'somebody new: everyone’s page', x); ok('You have no bills yet, so this is the whole team’s.' in s, 'somebody new: one plain line says why', s[:300]); ok(not t.rec.writes_to('advocates', 'PATCH'), 'looking saves nothing'); t.done('somebody new')

@test
def numbers(p):
    """every part switched on, for each of the three: each number is the length of its list, no part has more than five rows, and everything at risk is there or named"""
    for who, views in (('KR', ['all', 'me']), ('KV', ['me']), ('JN', ['me', 'all']), ('SY', ['coalitions', 'all'])):
        t = Copy(p, who)
        for v in views:
            t.all_on(v); want = [k for k in ALL if k != 'approve' or who in ('KR', 'JN')]; t.order(want); ok(sorted(t.parts()) == sorted(want), f'{who} {v}: every part is there', t.parts()); l = t.js(LISTS); ok(len(l) > 3 and all(x[2] == 'ok' for x in l), f'{who} {v}: each of {len(l)} ways leads to a list of that length', [x for x in l if x[2] != 'ok']); r = t.js(ROWS); ok(r and max(r) <= 5, f'{who} {v}: five rows at the most', r)
            s = t.text(); ok('undefined' not in s and 'NaN' not in s and '. .' not in s, f'{who} {v}: its words are whole', s[:400]); t.shot(f'all-on-{who}-{v}')
            if v == 'all': continue
            b = t.pg.locator(f'{V} [data-do=leaf][data-b="others|{v}"]'); n = int(b.locator('xpath=ancestor-or-self::*[contains(@class, "u-empty") or contains(@class, "picture-others")]').first.inner_text().split()[0]); b.click(); t.pg.wait_for_selector('#leaf li[data-n]'); there = t.js("() => [...document.querySelectorAll('#leaf li[data-n]')].map(e => e.dataset.n)")
            a = t.own(f"[C.atRisk(C.ours()).map(x => x.b.number), C.atRisk(C.ours('{v}')).map(x => x.b.number)]"); ok(len(there) == n and sorted(there + a[1]) == sorted(a[0]), f'{who} {v}: what is at risk here and what is at risk for others are together all of it', [n, there, a]); t.js("() => window.__nextup.APP.close(true)")
        t.done(f'{who}, numbers')

@test
def change(p):
    t = Copy(p, 'KV'); was = ['with', 'legs', 'moved']; t.panel(); ok(t.rows() == was, 'the panel has the parts in their order', t.rows()); ok(t.pg.locator('#leaf [data-do=picture-was]').count() == 0, 'nothing is changed yet, so nothing can be put back'); ok('Always here' in t.text('#leaf [data-part=risk]') and not t.pg.locator('#leaf [data-part=risk] button').count(), 'At risk cannot be switched off')
    for k in ('who', 'coms', 'hearings', 'asks', 'issues'):
        t.flip(k); good = t.told('is on your page'); ok(good and t.order(was + [k]) and t.rows() == was + [k], f'{k}: on, at once, as the last', [t.parts(), t.rows(), t.text('#undo')]); ok(t.js("() => document.activeElement?.dataset.a") == k, f'{k}: the keyboard stays on its switch', t.js("() => document.activeElement?.outerHTML.slice(0, 120)"))
        t.undo(); ok(t.order(was) and t.till("l => [...document.querySelectorAll('#leaf [data-part]')].filter(e => e.querySelector('[aria-checked=true]')).map(e => e.dataset.part).join() === l", ','.join(was)), f'{k}: Undo takes it away again', [t.parts(), t.rows()])
    for k in was: t.flip(k); ok(t.told('is off your page') and t.order([x for x in was if x != k]), f'{k}: off', t.parts()); t.undo(); ok(t.order(was) and t.rows() == was, f'{k}: Undo brings it back to its place', t.rows())
    side = "() => [...document.querySelectorAll('main>.view:not([hidden]) .picture-two>div')].map(d => [...d.querySelectorAll('[data-part]')].map(e => e.dataset.part).join())"; ok(t.js(side) == ['legs', 'with,moved'], 'the parts stand right, left, right', t.js(side))
    t.move('legs', 'up'); ok(t.told('“Legislators to talk to” is higher up now') and t.till("() => document.querySelector('main>.view:not([hidden]) .picture-two>div:last-child [data-part]').dataset.part === 'legs'") and t.rows() == ['legs', 'with', 'moved'], 'up: one seat up, and seen', [t.rows(), t.js(side)]); ok(t.js("() => { const e = document.activeElement; return [e?.dataset.do, e?.dataset.a]; }") == ['picture-move', 'legs'], 'up: the keyboard stays on that part')
    n = t.rows(); t.move('legs', 'up'); ok(t.rows() == n, 'up, as the first already: nothing happens', t.rows()); t.move('legs', 'down'); ok(t.told('further down') and t.rows() == was, 'down: back again', t.rows())
    t.flip('coms'); t.told('on your page'); t.move('coms', 'up'); t.told('higher up'); t.calm(); t.pg.locator('#leaf [data-do=picture-opens][data-a=all]').click(); ok(t.told('Big Picture opens with everyone’s bills') and t.till("() => document.querySelector('main>.view:not([hidden]) h1').textContent.includes('of our 75')"), 'it opens with everyone’s: the page turns at once', t.text(f'{V} h1')); ok(t.rows() == ['who', 'asks', 'moved'], 'and the panel shows the parts of that page', t.rows())
    t.undo(); ok(t.till("() => document.querySelector('main>.view:not([hidden]) h1').textContent.includes('of your 7')") and t.rows() == ['with', 'legs', 'coms', 'moved'], 'Undo: your own again, with its own parts', [t.text(f'{V} h1'), t.rows()])
    t.calm(); t.pg.locator('#leaf [data-do=picture-was]').click(); ok(t.told('Big Picture is as it was') and t.order(was) and t.rows() == was and not t.pg.locator('#leaf [data-do=picture-was]').count(), 'As it was: the usual page, and nothing is left to put back', [t.rows(), t.parts()]); t.undo(); ok(t.order(was + ['coms']), 'As it was has Undo too', t.parts()); t.shot('panel'); t.done('change')

@test
def remembered(p):
    """on the practice copy: the choice on top and the parts are there again after a reload, and a link that says whose goes before them"""
    t = Copy(p, 'KV'); n = t.js('() => history.length'); t.pg.locator(f'{V} [data-do=picture-who][data-a=all]').click(); ok(t.till("() => document.querySelector('main>.view:not([hidden]) h1').textContent.includes('of our 75')") and t.js('() => history.length') == n, 'Everyone: at once, and no step for Back', t.text(f'{V} h1')); ok(not t.pg.locator('#undo').is_visible(), 'a look is not a change: no line about it')
    t.till("async () => true"); t.panel(); t.flip('who'); t.told('is off your page'); t.js("() => window.__nextup.APP.close(true)"); t.js("() => { location.hash = '#next-up'; }"); t.pg.wait_for_selector('#v-next-up:not([hidden])'); t.pg.reload(); t.ready(); t.js("() => { location.hash = '#picture'; }"); t.pg.wait_for_selector('#v-picture:not([hidden]) h1'); ok('of our 75' in t.text(f'{V} h1') and t.parts() == ['moved', 'asks'], 'after a reload: everyone’s, without the part that was switched off', [t.text(f'{V} h1'), t.parts()])
    t.js("() => { location.hash = '#picture?who=me'; }"); ok(t.till("() => document.querySelector('main>.view:not([hidden]) h1').textContent.includes('of your 7')") and sorted(t.parts()) == ['legs', 'moved', 'with'], 'a link that says whose opens that, and its parts were not touched', t.parts()); ok(t.own('O.opens()') == 'all', 'and a link changes nothing that is kept'); t.done('remembered')

@test
def one_key(p):
    """live: one setting is written and the others stay; an older choice of a part that is gone is passed over; a save that fails says so and the page stands as before"""
    kept = {'palette': 'sea', 'coalitions': 'all', 'memo': {'audience': 'team'}, 'picture': {'who': 'nobody', 'all': ['gone', 'who', 'who', 'moved', 'constructor']}}
    def setup(rec): rec.me['prefs'] = {**kept}
    t = Page(p, setup=setup, march=True, at='#picture'); pg = t.pg; pg.wait_for_selector(f'{V} h1'); parts = lambda: pg.evaluate(PARTS); sent = lambda: [x['body'] for x in t.rec.writes_to('advocates', 'PATCH')]; ok(sorted(parts()) == ['moved', 'who'], 'a part that is gone, or is named twice, is passed over', parts())
    calm = lambda: pg.wait_for_timeout(1000); calm(); pg.locator(f'{V} .picown-open').click(); pg.wait_for_selector('#leaf .picown'); calm(); pg.locator('#leaf [data-do=picture-part][data-a=coms]').click(); pg.wait_for_function("() => document.querySelector('main>.view:not([hidden]) [data-part=coms]')"); w = sent(); rest = {k: v for k, v in kept.items() if k != 'picture'}
    ok(len(w) == 1 and set(w[0]) == {'prefs'} and {k: v for k, v in w[0]['prefs'].items() if k != 'picture'} == rest and w[0]['prefs']['picture']['all'] == ['who', 'moved', 'coms'], 'live: one write, of the one setting, and the others stay as they were', w)
    calm(); pg.locator('#undo button', has_text='Undo').click(); pg.wait_for_function("() => !document.querySelector('main>.view:not([hidden]) [data-part=coms]')"); w = sent(); ok(len(w) == 2 and w[1]['prefs'] == kept, 'live: Undo writes back exactly what stood there', w[-1]); calm(); pg.locator('#leaf [data-do=picture-was]').click(); pg.wait_for_function("() => document.querySelector('main>.view:not([hidden]) [data-part=asks]')"); w = sent(); ok(len(w) == 3 and w[2]['prefs'] == {**rest, 'picture': {}}, 'live: As it was leaves an empty setting, and nothing else', w[-1])
    pg.evaluate("() => window.__nextup.APP.close(true)"); calm(); pg.locator(f'{V} [data-do=picture-who][data-a=me]').click(); pg.wait_for_function("() => document.querySelector('main>.view:not([hidden]) [data-do=picture-who][data-a=me]').getAttribute('aria-pressed') === 'true'"); pg.wait_for_timeout(900); w = sent(); ok(len(w) == 4 and w[3]['prefs'] == {**rest, 'picture': {'who': 'me'}}, 'live: Yours is remembered with one write', w[-1]); ok(not [x for x in t.rec.writes if x['path'].split('?')[0].split('/')[-1] != 'advocates'], 'live: nothing else is written', t.rec.writes)
    no = lambda r: r.fulfill(status=500, content_type='application/json', body='{"message":"no answer"}') if r.request.method == 'PATCH' else r.fallback(); pg.route('**/rest/v1/advocates*', no); calm(); pg.locator(f'{V} .picown-open').click(); pg.wait_for_selector('#leaf .picown'); was = parts(); calm(); pg.locator('#leaf [data-do=picture-part][data-a=issues]').click(); pg.wait_for_function("() => document.querySelector('#undo.bad:not([hidden])')"); ok('did not go through' in t.text('#undo') and parts() == was and pg.locator('#leaf [data-do=picture-part][data-a=issues]').get_attribute('aria-checked') == 'false', 'live: a save that fails is said plainly, and the page is as before', [t.text('#undo'), parts()]); t.done('one key', allow=('500', 'no answer'))

@test
def seasons(p):
    """out of session: what speaks of hearings is not there, the panel says when it comes back, and nothing is lost of the choice"""
    for tag, on, k, words in (('governor', at((2026, 6, 1)), dict(governor=4, enacted=3), 'wait for the Governor'), ('final talks', at((2026, 4, 21)), dict(conference=5, governor=2, enacted=1), 'in conference')):
        t = Page(p, setup=lambda rec: (stages(rec, **k), rec.data['hearings'].clear(), rec.data['testimony_drafts'].clear(), rec.me.__setitem__('prefs', {'picture': {'who': 'all', 'all': ['asks', 'who', 'legs', 'moved']}})), on=on, at='#picture'); pg = t.pg; pg.wait_for_selector(f'{V} h1'); s = t.text(V); l = pg.evaluate(PARTS)
        ok(words in s and sorted(l) == ['moved', 'who'], f'{tag}: the words of the season, and no part about hearings', [s[:200], l]); pg.wait_for_timeout(1000); pg.locator(f'{V} .picown-open').click(); pg.wait_for_selector('#leaf .picown'); ok(all('Shows during the session' in t.text(f'#leaf [data-part={x}]') for x in ('asks', 'legs', 'coms', 'hearings', 'issues')) and 'session' not in t.text('#leaf [data-part=who]'), f'{tag}: the panel says when they come', t.text('#leaf')[:500]); ok(not t.rec.writes, f'{tag}: nothing is written'); t.shot(f'season-{tag}'); t.done(tag)

@test
def sizes(p):
    for size in ((1440, 900), (1280, 720), (1024, 768), PHONE, SMALL):
        w = size[0]
        for who, v in (('KV', 'me'), ('SY', 'coalitions'), ('NT', 'all')):
            t = Copy(p, who, size); t.js("() => document.fonts.ready"); x = [t.js(WIDER), t.js(OVER)]; ok(not x[0] and not x[1], f'{w} {who}: as it opens, nothing hangs out at the side and nothing lies on something else', x); t.shot(f'{w}-{who}')
            if who == 'SY': t.done(f'{w} {who}'); continue
            t.all_on(v); t.order([k for k in ALL if k != 'approve']); x = [t.js(WIDER), t.js(OVER)]; ok(not x[0] and not x[1], f'{w} {who}: with every part on', x); t.shot(f'{w}-{who}-all-on')
            if w < 1000: y = t.js("() => [...document.querySelectorAll('main>.view:not([hidden]) :is([data-part], .picture-end)')].map(e => [e.dataset.part || 'end', Math.round(e.getBoundingClientRect().left)])"); ok([a for a, _ in y] == [k for k in ALL if k != 'approve'] + ['end'] and len({a for _, a in y}) == 1, f'{w} {who}: one under another in their order, and Change this page at the foot', y)
            t.panel(); x = t.js("() => [...document.querySelectorAll('#leaf .picown :is(button, b, span)')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < 0); }).map(e => e.textContent)"); ok(not x, f'{w} {who}: the panel fits', x); m = t.js("() => Math.min(...[...document.querySelectorAll('#leaf .picown button')].map(e => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)))"); ok(m >= (44 if w < 1000 else 32), f'{w} {who}: every button is large enough', m); t.shot(f'{w}-{who}-panel'); t.done(f'{w} {who}')

@test
def old_ways(p):
    """Find and Help lead to the team's page whoever asks, and a day of one's own keeps whose page it is"""
    t = Copy(p, 'KV', h='#next-up'); r = t.js("async () => { const E = await import('/nextup2/everyday.js'); return ['what moved since friday', 'who has what', 'who has the most to do', 'what changed'].map(q => E.question(q)?.to); }"); ok(all('who=all' in (x or '') for x in r), 'the questions about the team open everyone’s', r)
    t.js("() => { location.hash = '#picture?who=all'; }"); t.pg.wait_for_selector('#v-picture:not([hidden]) .moved'); t.js("() => window.__nextup.APP.leaf('moved-day', '')"); t.pg.wait_for_selector('#moved-date'); t.pg.fill('#moved-date', '2026-03-02'); t.pg.locator('#leaf .u-send').click(); ok(t.till("() => window.__nextup.APP.at.q.since === '2026-03-02'") and t.js('() => window.__nextup.APP.at.q.who') == 'all', 'since a day: still everyone’s', t.js('() => window.__nextup.APP.at.q')); t.done('old ways')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if L.ONLY and k not in L.ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
