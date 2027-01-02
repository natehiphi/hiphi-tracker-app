# Next Up 2, Big Picture, one's own (R-451, PERSONAL.md): it opens with the person's own bills for everybody, the admins too, and never with the team's in their place; Everyone is a press that holds for the visit;
# every part on, off and moved, "As it was" and Undo; what is remembered, and that only one setting is written; each number against the list behind it; nothing at risk left out without a word; on five widths.
# On the practice copy, and on the live code path against tests/fake_supa.py.
#   python3 tests/nextup2_own_picture.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, pathlib, datetime, json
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
OWN = "async f => { const O = await import('/nextup2/picture_own.js'), C = await import('/nextup2/count.js'), D = await import('/nextup2/data2.js'); return new Function('O', 'C', 'D', 'M', 'return ' + f)(O, C, D, window.__nextup.M); }"
# the words one sees without scrolling; the numbers inside the marks are a picture
SEEN = "() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n = 0; while (w.nextNode()) { const t = w.currentNode, e = t.parentElement; if (!t.textContent.trim() || !e.checkVisibility() || e.closest('.sr, script, style, #say, .picture-marks')) continue; const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect(); if (b.width < 2 || b.top >= innerHeight || b.bottom <= 0) continue; n += t.textContent.trim().split(/\\s+/).length; } return n; }"
# every line that leads to a whole list: the number in it, and the number of rows there
LISTS = """async () => { const { LIST } = await import('/nextup2/list.js'), WHOSE = (await import('/nextup2/picture_own.js')).view(), out = []; for (const e of document.querySelectorAll('main>.view:not([hidden]) :is(.picture-door, .picture-g, .picture-more)')) { const h = e.getAttribute('href'), t = (e.querySelector('.picture-n') || e).innerText.replace(/\\s+/g, ' ').trim(), n = +(t.match(/\\d+/) || [])[0];
  if (!h || !/^#(bills|bills\\/issues|bills\\/testimony|week|legislators|committees)\\?/.test(h)) { if (h === `#ahead?who=${WHOSE === 'me' ? 'me' : 'all'}`) out.push([t, h, 'ok']); else if (h !== '#next-up/all' && !e.dataset.do) out.push([t, h, 'leads nowhere']); continue; } const [id, q] = h.slice(1).split('?'), k = LIST.rows(id, Object.fromEntries(new URLSearchParams(q))).length; out.push([t, h, Number.isNaN(n) ? (k ? 'ok' : 'empty') : n === k ? 'ok' : k]); } return out; }"""
ROWS = "() => [...document.querySelectorAll('main>.view:not([hidden]) :is([data-part]:not([data-part=who]), .picture-risk) :is(.picture-li, .picture-rows)')].map(e => e.children.length)"

class Copy:
    """the practice copy, as one of the people in it, with no address open but our own and the three the page needs"""
    def __init__(self, p, who='KR', size=(1440, 900), h='#picture'):
        w, y = size; self.b = p.chromium.launch(); c = self.b.new_context(viewport={'width': w, 'height': y}, has_touch=w < 1000, is_mobile=w < 1000, reduced_motion='reduce'); fence(c); self.pg = c.new_page(); self.pg.set_default_timeout(20000); self.errs = []
        self.pg.on('pageerror', lambda e: self.errs.append(str(e))); self.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}{h}', wait_until='commit'); self.ready()
    def ready(self): self.pg.wait_for_function(READY, timeout=60000); self.calm(); self.pg.wait_for_function("() => document.querySelector('main>.view:not([hidden]) h1')")
    def js(self, f, a=None): return self.pg.evaluate(f, a)
    def own(self, f): return self.js(OWN, f)
    def text(self, s=V): return ' '.join(self.pg.inner_text(s).replace('\xa0', ' ').split())
    def head(self): return self.text(f'{V} h1')
    def parts(self): return self.js(PARTS)
    def whose(self): return self.pg.locator(f'{V} .picture-whose [aria-pressed=true]').get_attribute('data-a')
    def till(self, f, a=None):
        try: self.pg.wait_for_function(f, arg=a, timeout=15000); return True
        except Exception: return False
    def heads(self, words): return self.till("w => document.querySelector('main>.view:not([hidden]) h1')?.textContent.replace(/\\u00a0/g, ' ').includes(w)", words)
    def order(self, l): return self.till("l => [...document.querySelectorAll('main>.view:not([hidden]) [data-part]')].map(e => e.dataset.part).sort().join() === l", ','.join(sorted(l)))
    def panel(self): self.pg.locator(f'{V} .picown-open').click(); self.pg.wait_for_selector('#leaf .picown')
    def rows(self): return self.js("() => [...document.querySelectorAll('#leaf [data-part]')].filter(e => e.querySelector('[role=switch][aria-checked=true]')).map(e => e.dataset.part)")
    def calm(self): self.js("() => { window.__t = performance.now(); }"); self.pg.wait_for_function('() => performance.now() - window.__t > 900')      # a second press in the same moment is held (APP.saves), and so is one in the page's first
    def who(self, k): self.calm(); self.pg.locator(f'{V} [data-do=picture-who][data-a={k}]').first.click()
    def flip(self, k): self.calm(); self.pg.locator(f'#leaf [data-do=picture-part][data-a={k}]').click()
    def move(self, k, way): self.calm(); self.pg.locator(f'#leaf [data-do=picture-move][data-a={k}][data-b={way}]').click(force=True)
    def told(self, words): return self.till("w => { const e = document.querySelector('#undo'); return !e.hidden && e.textContent.replace(/\\u00a0/g, ' ').includes(w); }", words)
    def undo(self): self.calm(); self.pg.locator('#undo button', has_text='Undo').click()
    def shut(self): self.js("() => window.__nextup.APP.close(true)")
    def go(self, h): self.js("h => { location.hash = h; }", h)
    def anew(self, h='#picture'): self.pg.goto('about:blank'); self.pg.goto(f'{BASE}/nextup2.html?demo=1&as={self.me}{h}', wait_until='commit'); self.ready()
    def all_on(self, who):
        """every part on the page, as if somebody had switched each of them on"""
        self.js("async ([w, l]) => { const D = await import('/nextup2/data2.js'); await D.setOwn('own_views', o => ({ ...(o || {}), picture: { ...(o?.picture || {}), [w]: l } }), ''); window.__nextup.M.refresh('own'); }", [who, ALL]); self.js("w => window.__nextup.APP.set({ q: { who: w } })", who)
    def shot(self, n):
        if SHOTS: self.pg.screenshot(path=f'{SHOTS}/{n}.png')
    def done(self, tag): ok(not self.errs, f'{tag}: no script error', self.errs); self.b.close()
def copy(p, who='KR', size=(1440, 900), h='#picture'): t = Copy(p, who, size, h); t.me = who; return t

# who, whose bills it opens with, its parts on a laptop (the left side first), and the sentence. The practice copy stands still on Monday 16 March. Kris and Nate run the team's work and open with their own like everybody;
# Jaylen leads and follows nothing and has approvals to give; Saya helps one coalition
WHO = [('KR', 'me', ['approve', 'legs', 'with', 'moved'], '2 of your 30 bills are at risk'), ('NT', 'me', ['legs', 'with', 'moved'], 'None of your 10 bills is at risk'), ('KV', 'me', ['legs', 'with', 'moved'], '1 of your 6 bills is at risk'),
  ('LR', 'me', ['legs', 'with', 'moved'], '1 of your 7 bills is at risk'), ('JN', 'me', ['approve', 'with'], 'You lead or follow no bills yet'), ('SY', 'coalitions', ['hearings', 'moved'], '1 of your coalition’s 6 bills is at risk')]
@test
def opens(p):
    for who, view, parts, head in WHO:
        t = copy(p, who); x = t.own('[O.view(), C.atRisk(C.ours()).length, C.atRisk(C.ours(O.view())).length, C.ours("me").filter(b => !b.leads.includes(M.me()) && !M.follows(b)).length]'); ok(x[0] == view and t.whose() == view, f'{who}: opens with {view}, and the choice on top says so', [x, t.whose()]); ok(x[3] == 0, f'{who}: every one of these bills is led or followed', x[3])
        ok(t.parts() == parts, f'{who}: the parts, in their order', t.parts()); ok(t.head() == head, f'{who}: the sentence speaks of what is shown', t.head()); s = t.text(); more = x[1] - x[2]
        say = f'{more} more of the team’s' if x[2] else f'{more} of the team’s bills are at risk' if who == 'JN' else f'{more} of the team’s other bills are at risk'; ok(say in s, f'{who}: {more} at risk for others are said', s[:600]); ok('Always open with' not in s, f'{who}: nothing to keep while it is as it always is'); n = t.js(SEEN); ok(n <= 220, f'{who}: no more than 220 words in view', n); t.shot(f'opens-{who}'); t.done(who)

@test
def nothing_yet(p):
    """live, somebody new: no bills, no work, no coalition. One plain line and two ways on, and not the team's page; then somebody whose only bill has stopped"""
    def new(rec): L.plain(rec); me = rec.me['id']; rec.me['prefs'] = {}; rec.data['bill_assignments'][:] = [a for a in rec.data['bill_assignments'] if a['advocate_id'] != me]; [rec.data.get(k, []).clear() for k in ('bill_follows', 'bill_followers', 'bill_todos')]; rec.data['testimony_drafts'][:] = [d for d in rec.data['testimony_drafts'] if me not in (d.get('submitted_by'), d.get('approved_by'))]
    t = Page(p, setup=new, march=True, at='#picture'); pg = t.pg; pg.wait_for_selector(f'{V} h1'); s = t.text(V); ok('You lead or follow no bills yet' in s and '75 bills' not in s and not pg.locator(f'{V} :is(.picture-of, .picture-who, .picture-rows, .moved)').count(), 'somebody new: one plain line, and nothing of the team’s in its place', s[:400]); ok(re_risk(s), 'somebody new: what is at risk for the team is one quiet line', s[:400]); t.shot('nothing-yet')
    pg.wait_for_timeout(1000); pg.locator(f'{V} .picture-ways button', has_text='See the whole team’s').click(); ok(soon(pg, "() => document.querySelector('main>.view:not([hidden]) h1').textContent.includes('of our')"), 'the whole team’s is one press away'); pg.wait_for_timeout(900); pg.locator(f'{V} [data-do=picture-who][data-a=me]').click(); pg.wait_for_selector(f'{V} .picture-ways'); pg.wait_for_timeout(900); pg.locator(f'{V} .picture-ways button', has_text='Find bills to follow').click(); ok(soon(pg, "() => location.hash.startsWith('#bills?who=all')"), 'and so are the bills to follow', pg.evaluate('location.hash')); ok(not t.rec.writes, 'looking saves nothing', t.rec.writes); t.done('somebody new')
    def over(rec): new(rec); b = L.fresh(rec); b['stage'] = 'dead'; L.lead(rec, b, rec.me['id'])
    t = Page(p, setup=over, march=True, at='#picture'); t.pg.wait_for_selector(f'{V} h1'); s = t.text(V); ok('No bill of yours is moving right now' in s and 'no bills yet' not in s, 'a bill that has stopped is not the same as none', s[:300]); t.done('stopped')
def re_risk(s): import re; return bool(re.search(r'\d+ of the team’s bills (is|are) at risk', s.replace('\xa0', ' ')))
def soon(pg, f):
    try: pg.wait_for_function(f, timeout=15000); return True
    except Exception: return False

@test
def visit(p):
    """Everyone is a press: at once, no step for Back, nothing saved; it holds while the app stays open, and the next visit opens with one's own again. The quiet button beside it keeps it"""
    t = copy(p, 'KV'); own = lambda: t.own("JSON.stringify(D.own('own_views') ?? null)"); n = t.js('() => history.length'); t.who('all'); ok(t.heads('of our 75') and t.js('() => history.length') == n and t.whose() == 'all', 'Everyone: at once, and no step for Back', t.head()); ok(own() == 'null' and not t.pg.locator('#undo').is_visible(), 'a look is not a change: nothing is saved, and nothing said about it', own()); ok(t.order(['who', 'moved']), 'Everyone is the page as it was: who has what, and what moved', t.parts()); n = t.js(SEEN); ok(n <= 220, 'Everyone: no more than 220 words in view', n); t.shot('everyone')
    t.go('#bills'); t.pg.wait_for_selector('#v-bills:not([hidden])'); t.go('#picture'); t.pg.wait_for_selector('#v-picture:not([hidden]) h1'); ok(t.heads('of our 75'), 'it holds for this visit', t.head()); t.anew(); ok('of your 6' in t.head() and t.whose() == 'me', 'the next visit opens with one’s own again', t.head())
    t.go('#picture?who=all'); ok(t.heads('of our 75') and own() == 'null', 'a link that says whose opens exactly that, and keeps nothing', t.head()); t.anew(); t.who('all'); t.heads('of our 75'); always = lambda w: t.pg.locator(f'{V} button', has_text=f'Always open with {w}'); ok(always('everyone’s').count() == 1, 'beside it stands the button that keeps it'); t.calm(); always('everyone’s').click(); ok(t.till("() => !document.querySelector('#undo').hidden") and always('everyone’s').count() == 0, 'kept: said, and the button is gone', t.text('#undo')); t.anew(); ok('of our 75' in t.head(), 'the next visit opens with everyone’s', t.head())
    t.who('me'); ok(t.heads('of your 6') and always('yours').count() == 1, 'on one’s own stands the way back', t.text()[:300]); t.calm(); always('yours').click(); t.till("() => !document.querySelector('#undo').hidden"); t.anew(); ok('of your 6' in t.head(), 'and then it opens with one’s own again', t.head()); t.done('visit')

@test
def numbers(p):
    """every part switched on, for each of the three: each number is the length of its list, no part has more than five rows, and everything at risk is there or named"""
    for who, views in (('KR', ['all', 'me']), ('KV', ['me']), ('JN', ['all']), ('SY', ['coalitions', 'all'])):
        t = copy(p, who)
        for v in views:
            t.all_on(v); want = [k for k in ALL if k != 'approve' or who in ('KR', 'JN')]; t.order(want); ok(sorted(t.parts()) == sorted(want), f'{who} {v}: every part is there', t.parts()); l = t.js(LISTS); ok(len(l) > 3 and all(x[2] == 'ok' for x in l), f'{who} {v}: each of {len(l)} ways leads to a list of that length', [x for x in l if x[2] != 'ok']); r = t.js(ROWS); ok(r and max(r) <= 5, f'{who} {v}: five rows at the most', r)
            s = t.text(); ok('undefined' not in s and 'NaN' not in s and '. .' not in s, f'{who} {v}: its words are whole', s[:400]); t.shot(f'all-on-{who}-{v}')
            if v == 'all': continue
            b = t.pg.locator(f'{V} .picture-others'); n = int(b.inner_text().split()[0]); b.click(); t.pg.wait_for_selector('#leaf li[data-n]'); there = t.js("() => [...document.querySelectorAll('#leaf li[data-n]')].map(e => e.dataset.n)")
            a = t.own(f"[C.atRisk(C.ours()).map(x => x.b.number), C.atRisk(C.ours('{v}')).map(x => x.b.number)]"); ok(len(there) == n and sorted(there + a[1]) == sorted(a[0]), f'{who} {v}: what is at risk here and what is at risk for others are together all of it', [n, there, a]); t.shut()
        t.done(f'{who}, numbers')

@test
def change(p):
    """a part always stands on the same side of a laptop's page, so the panel has the two sides; up and down change places with what stands over or under it there"""
    t = copy(p, 'KV'); was = ['legs', 'with', 'moved']; t.panel(); ok(t.rows() == was, 'the panel has the parts as they stand: the left side, then the right', t.rows()); ok(t.pg.locator('#leaf [data-do=picture-was]').count() == 0, 'nothing is changed yet, so nothing can be put back'); ok('Always here' in t.text('#leaf [data-part=risk]') and not t.pg.locator('#leaf [data-part=risk] button').count(), 'At risk cannot be switched off')
    same = lambda l: t.till("l => [...document.querySelectorAll('main>.view:not([hidden]) [data-part]')].map(e => e.dataset.part).join() === l && [...document.querySelectorAll('#leaf [data-part]')].filter(e => e.querySelector('[role=switch][aria-checked=true]')).map(e => e.dataset.part).join() === l", ','.join(l))
    for k, l in (('hearings', ['legs', 'hearings', 'with', 'moved']), ('asks', ['legs', 'asks', 'with', 'moved']), ('who', was + ['who']), ('coms', was + ['coms']), ('issues', was + ['issues'])):
        t.flip(k); ok(t.told('is on your page') and same(l), f'{k}: on, at once, as the last of its side', [t.parts(), t.rows(), t.text('#undo')]); ok(t.js("() => document.activeElement?.dataset.a") == k, f'{k}: the keyboard stays on its switch', t.js("() => document.activeElement?.outerHTML.slice(0, 120)")); t.undo(); ok(same(was), f'{k}: Undo takes it away again', [t.parts(), t.rows()])
    for k in was: t.flip(k); ok(t.told('is off your page') and same([x for x in was if x != k]), f'{k}: off, and the others stay where they are', t.parts()); t.undo(); ok(same(was), f'{k}: Undo brings it back to its place', t.rows())
    end = lambda k, way: t.pg.locator(f'#leaf [data-do=picture-move][data-a={k}][data-b={way}]').get_attribute('aria-disabled') == 'true'; ok(end('legs', 'up') and end('legs', 'down') and end('with', 'up') and not end('with', 'down'), 'an arrow with nowhere to go says so')
    t.move('moved', 'up'); ok(t.told('“What moved” is higher up now') and same(['legs', 'moved', 'with']), 'up: seen at once, on the page and in the panel', [t.rows(), t.parts()]); ok(t.js("() => { const e = document.activeElement; return [e?.dataset.do, e?.dataset.a]; }") == ['picture-move', 'moved'], 'up: the keyboard stays on that part')
    t.move('moved', 'up'); ok(same(['legs', 'moved', 'with']), 'up, as the first already: nothing happens', t.rows()); t.move('moved', 'down'); ok(t.told('further down') and same(was), 'down: back again', t.rows())
    t.flip('coms'); t.told('on your page'); t.move('coms', 'up'); t.told('higher up'); mine = ['legs', 'with', 'coms', 'moved']; ok(same(mine), 'a part of one’s own choice, where one wants it', t.rows()); t.shut(); t.who('all'); t.heads('of our 75'); t.panel(); ok(t.rows() == ['who', 'moved'], 'Everyone has its own parts, untouched by this', t.rows())
    t.flip('asks'); ok(t.told('is on your page') and same(['asks', 'who', 'moved']), 'and can be arranged for itself', t.parts()); t.shut(); t.who('me'); ok(t.heads('of your 6') and t.order(mine), 'one’s own is as one left it', t.parts()); t.panel()
    t.calm(); t.pg.locator('#leaf [data-do=picture-was]').click(); ok(t.told('The page is as it was') and same(was) and not t.pg.locator('#leaf [data-do=picture-was]').count(), 'As it was: the usual page, and nothing is left to put back', [t.rows(), t.parts()]); ok(t.own("D.own('own_views').picture") == {'all': ['who', 'moved', 'asks']}, 'As it was: of the page in sight only', t.own("D.own('own_views')")); t.undo(); ok(same(mine), 'As it was has Undo too', t.parts()); t.shot('panel')
    t.calm(); t.pg.locator('#leaf .picown-views').click(); ok(t.till("() => document.querySelector('#leaf').textContent.includes('My views') && !document.querySelector('#leaf .picown')"), 'the way to My views', t.text('#leaf')[:200]); t.done('change')
    t = copy(p, 'KV', PHONE); t.panel(); ok(t.rows() == ['with', 'legs', 'moved'], 'on a phone: one under another, and the panel has that order', t.rows()); t.move('legs', 'up'); ok(t.told('higher up') and same(['legs', 'with', 'moved']), 'on a phone: up, past the next one', [t.rows(), t.parts()]); t.done('change on a phone')

@test
def remembered(p):
    """on the practice copy: the parts are there again after a reload, each page's own"""
    t = copy(p, 'KV'); t.panel(); t.flip('with'); t.told('is off your page'); t.flip('issues'); t.told('is on your page'); t.shut(); t.anew(); ok(t.order(['legs', 'moved', 'issues']) and 'of your 6' in t.head(), 'after a reload: one’s own, with the parts as one left them', [t.head(), t.parts()]); t.who('all'); ok(t.heads('of our 75') and t.order(['who', 'moved']), 'and everyone’s as it was', t.parts())
    t.go('#picture/yours'); t.pg.wait_for_selector('#v-picture-yours:not([hidden]) h1'); ok(t.heads('of your 6') and t.order(['legs', 'moved', 'issues']), 'the old address of one’s own shows the same page', t.parts()); t.done('remembered')

@test
def one_key(p):
    """live: one setting is written and the others stay, also what other pages keep in it; a part that is gone is passed over; a save that fails says so and the page stands as before"""
    other = {'opens': {'picture': 'all', 'week': 'all'}, 'later': 1}; kept = {'palette': 'sea', 'coalitions': 'all', 'memo': {'audience': 'team'}, 'views': [{'name': 'Food', 'q': {'issue': 'food'}}], 'own_views': {**other, 'picture': {'all': ['gone', 'who', 'who', 'moved', 'constructor']}}}
    def setup(rec): rec.me['prefs'] = json.loads(json.dumps(kept))
    t = Page(p, setup=setup, march=True, at='#picture'); pg = t.pg; pg.wait_for_selector(f'{V} h1'); parts = lambda: pg.evaluate(PARTS); sent = lambda: [x['body'] for x in t.rec.writes_to('advocates', 'PATCH')]; rest = {k: v for k, v in kept.items() if k != 'own_views'}; has = lambda k, yes=True: pg.wait_for_function("([k, yes]) => !!document.querySelector(`main>.view:not([hidden]) [data-part=${k}]`) === yes", arg=[k, yes])
    ok(sorted(parts()) == ['moved', 'who'] and not t.rec.writes, 'a part that is gone, or is named twice, is passed over, and looking writes nothing', parts())
    calm = lambda: pg.wait_for_timeout(1000); calm(); pg.locator(f'{V} .picown-open').click(); pg.wait_for_selector('#leaf .picown'); calm(); pg.locator('#leaf [data-do=picture-part][data-a=coms]').click(); has('coms'); w = sent()
    ok(len(w) == 1 and set(w[0]) == {'prefs'} and w[0]['prefs'] == {**rest, 'own_views': {**other, 'picture': {'all': ['who', 'moved', 'coms']}}}, 'live: one write, of the one setting; the others, and what other pages keep in it, stay', w)
    calm(); pg.locator('#undo button', has_text='Undo').click(); has('coms', False); w = sent(); ok(len(w) == 2 and w[1]['prefs'] == kept, 'live: Undo writes back exactly what stood there', w[-1]); calm(); pg.locator('#leaf [data-do=picture-part][data-a=with]').click(); has('with'); calm(); pg.locator('#leaf [data-do=picture-was]').click(); has('with', False); w = sent(); ok(len(w) == 4 and w[3]['prefs'] == {**rest, 'own_views': other}, 'live: As it was takes away only the parts of this page', w[-1])
    pg.evaluate("() => window.__nextup.APP.close(true)"); calm(); pg.locator(f'{V} [data-do=picture-who][data-a=me]').click(); pg.wait_for_function("() => document.querySelector('main>.view:not([hidden]) [data-do=picture-who][data-a=me]').getAttribute('aria-pressed') === 'true'"); pg.wait_for_timeout(900); ok(len(sent()) == 4, 'live: Yours or Everyone is a look, and writes nothing', sent()[4:])
    no = lambda r: r.fulfill(status=500, content_type='application/json', body='{"message":"no answer"}') if r.request.method == 'PATCH' else r.fallback(); pg.route('**/rest/v1/advocates*', no); calm(); pg.locator(f'{V} .picown-open').click(); pg.wait_for_selector('#leaf .picown'); was = parts(); calm(); pg.locator('#leaf [data-do=picture-part][data-a=who]').click(); pg.wait_for_function("() => document.querySelector('#undo.bad:not([hidden])')"); ok('did not go through' in t.text('#undo') and parts() == was and pg.locator('#leaf [data-do=picture-part][data-a=who]').get_attribute('aria-checked') == 'false', 'live: a save that fails is said plainly, and the page is as before', [t.text('#undo'), parts()]); pg.unroute('**/rest/v1/advocates*', no)
    ok({x['path'].split('?')[0].split('/')[-1] for x in t.rec.writes} == {'advocates'}, 'live: nothing else is written', t.rec.writes); t.done('one key', allow=('500', 'no answer'))

@test
def seasons(p):
    """out of session: what speaks of hearings is not there, the panel says when it comes back, and nothing is lost of the choice"""
    parts = ['asks', 'who', 'legs', 'moved']
    for tag, on, k, words in (('governor', at((2026, 6, 1)), dict(governor=4, enacted=3), 'for the Governor'), ('final talks', at((2026, 4, 21)), dict(conference=5, governor=2, enacted=1), 'in conference')):
        t = Page(p, setup=lambda rec: (stages(rec, **k), rec.data['hearings'].clear(), rec.data['testimony_drafts'].clear(), rec.me.__setitem__('prefs', {'own_views': {'picture': {'me': parts, 'all': parts}}})), on=on, at='#picture?who=all'); pg = t.pg; pg.wait_for_selector(f'{V} h1'); s = t.text(V); l = pg.evaluate(PARTS)
        ok(words in s and sorted(l) == ['moved', 'who'], f'{tag}: the words of the season, and no part about hearings', [s[:200], l]); pg.wait_for_timeout(1000); pg.locator(f'{V} .picown-open').click(); pg.wait_for_selector('#leaf .picown'); ok(all('Shows during the session' in t.text(f'#leaf [data-part={x}]') for x in ('asks', 'legs', 'coms', 'hearings', 'issues')) and 'session' not in t.text('#leaf [data-part=who]'), f'{tag}: the panel says when they come', t.text('#leaf')[:500]); ok(not t.rec.writes, f'{tag}: nothing is written')
        pg.evaluate("() => window.__nextup.APP.close(true)"); pg.wait_for_function("() => document.querySelector('#leaf').hidden"); pg.wait_for_timeout(300); pg.evaluate("() => { location.hash = '#picture/yours'; }"); pg.wait_for_selector('#v-picture-yours:not([hidden]) h1', timeout=20000); s = t.text(V); ok(s.startswith('None of your bills') and 'undefined' not in s, f'{tag}: one’s own speaks of one’s own', s[:300]); t.shot(f'season-{tag}'); t.done(tag)

@test
def sizes(p):
    fits = lambda t: (t.js("() => document.fonts.ready.then(() => 1)"), t.js("() => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)))"), [t.js(WIDER), t.js(OVER)])[-1]
    for group in (((1440, 900), (1280, 720), (1024, 768)), (PHONE, SMALL)):
        for who, v in (('KV', 'me'), ('NT', 'all'), ('JN', 'me'), ('SY', 'coalitions')):
            t = copy(p, who, group[0], f'#picture?who={v}')
            for on in (False, True) if who in ('KV', 'NT') else (False,):
                if on: t.all_on(v); t.order([k for k in ALL if k != 'approve'])
                for w, h in group:
                    t.pg.set_viewport_size({'width': w, 'height': h}); x = fits(t); ok(not x[0] and not x[1], f'{w} {who}: nothing hangs out at the side and nothing lies on something else{", with every part on" if on else ""}', x); t.shot(f'{w}-{who}{"-all-on" if on else ""}')
                    if on and w < 1000: y = t.js("() => [...document.querySelectorAll('main>.view:not([hidden]) :is([data-part], .picture-end)')].map(e => [e.dataset.part || 'end', Math.round(e.getBoundingClientRect().left)])"); ok([a for a, _ in y] == [k for k in ALL if k != 'approve'] + ['end'] and len({a for _, a in y}) == 1, f'{w} {who}: one under another in their order, and Change this page at the foot', y)
            if who in ('KV', 'NT'):
                t.panel(); t.calm()
                for w, h in group:
                    t.pg.set_viewport_size({'width': w, 'height': h}); fits(t); x = t.js("() => [...document.querySelectorAll('#leaf .picown :is(button, b, span)')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < 0); }).map(e => e.textContent)"); ok(not x, f'{w} {who}: the panel fits', x); m = t.js("() => Math.min(...[...document.querySelectorAll('#leaf .picown button')].map(e => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)))"); ok(m >= (44 if w < 1000 else 32), f'{w} {who}: every button is large enough', m); t.shot(f'{w}-{who}-panel')
            t.done(f'{group[0][0]} {who}')

@test
def old_ways(p):
    """Find answers what is about the team with the team's page and what moved with one's own; a day of one's own keeps whose page it is"""
    t = copy(p, 'KV', h='#next-up'); r = t.js("async () => { const E = await import('/nextup2/everyday.js'); return ['who has what', 'who has the most to do', 'what moved since friday', 'what changed'].map(q => E.question(q)?.to); }"); ok(all('who=all' in x for x in r[:2]) and all(x.startswith('#picture?since=') for x in r[2:]), 'who has what is everyone’s; what moved opens as the page opens', r)
    t.go('#picture?since=day'); t.pg.wait_for_selector('#v-picture:not([hidden]) .moved'); ok('of your 6' in t.head(), 'what moved lately: of one’s own bills', t.head())
    t.go('#picture?who=all'); t.heads('of our 75'); t.js("() => window.__nextup.APP.leaf('moved-day', '')"); t.pg.wait_for_selector('#moved-date'); t.pg.fill('#moved-date', '2026-03-02'); t.pg.locator('#leaf .u-send').click(); ok(t.till("() => window.__nextup.APP.at.q.since === '2026-03-02'") and t.js('() => window.__nextup.APP.at.q.who') == 'all', 'since a day: still everyone’s', t.js('() => window.__nextup.APP.at.q')); t.done('old ways')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if L.ONLY and k not in L.ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
