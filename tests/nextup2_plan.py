# My Plan (R-443): a coalition coordinator's plan for the month, in Next Up. Mostly the practice copy, as the made-up coordinator (?demo=1&as=CC), where the clock is
# 16 March 2026 and the plan opens on April. It proves that picking, taking out, Undo, numbers and ideas of their own keep what was chosen, that the page says so when a
# save or a read fails, that it prints on one page, and that nobody else has it. The live tests run the real tracker's path against a stand-in for its tables, with made-up
# ideas: each press sends the one right write, and only for a person who is marked. No request reaches a real Supabase host.
#   python3 tests/nextup2_plan.py [base] [--only=a,b]      base defaults to http://127.0.0.1:8833
import sys, os, re, json, uuid, datetime, pathlib, time, subprocess, hashlib, pickle, tempfile
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright, Locator, Page
import nextup2_live as L
from fake_supa import CORS

BASE = L.BASE
def ok(c, m, note=''):
    """and a failure is written as a note on GitHub's run too: its logs need a sign-in, its notes do not"""
    L.ok(c, m, note)
    if not c and os.environ.get('GITHUB_ACTIONS'): print(f'::error title={pathlib.Path(sys.argv[0]).stem}::' + f'{m}  {note}'[:500].replace('%', '%25').replace('\r', ' ').replace('\n', ' '), flush=True)
ONLY = next((a[7:].split(',') for a in sys.argv if a.startswith('--only=')), None)
T = {}
def test(f): T[f.__name__] = f; return f

WIDE, PHONE = (1440, 900), (390, 844)
KEEP = "const k = await import(new URL('nextup2/keep.js', location.href).href), S = (await import(new URL('staff6/data.js', location.href).href)).S;"

FONTS, SHELF = {}, pathlib.Path(tempfile.gettempdir()) / 'nextup_test_fonts'
def kept_font(route):
    """the fonts are fetched once and then answered from memory or from the shelf, which every part of this file shares: fetched for every page they are most of the run's time, one slow
    answer holds a page past its limit, and the measures need the real ones"""
    u = route.request.url; f = SHELF / hashlib.sha1(u.encode()).hexdigest()
    try:
        if u not in FONTS and f.exists() and time.time() - f.stat().st_mtime < 86400: FONTS[u] = pickle.loads(f.read_bytes())
        for n in range(3):
            if u in FONTS: break
            try:
                r = route.fetch(timeout=5000)
                if not r.ok: continue
                FONTS[u] = (r.status, r.headers, r.body()); SHELF.mkdir(exist_ok=True); t = f.with_suffix(f'.{os.getpid()}'); t.write_bytes(pickle.dumps(FONTS[u])); t.replace(f)
            except Exception:
                if n == 2: raise
        st, h, body = FONTS[u]; route.fulfill(status=st, headers=h, body=body)
    except Exception:
        try: route.fallback()
        except Exception: pass

# For 1.2 seconds the page takes no press on the same spot for another button that has just come to lie there (a double press, plan.js). A person who means the other button has looked first, so a click here waits as
# long, once it is scrolled to where it will be pressed (trial). The same button twice stays as quick as it is written, and so does pg.mouse.click, with which the double presses are tested
_click, _dbl, _last = Locator.click, Locator.dblclick, {'t': 0, 'x': 0, 'y': 0, 'k': None, 'seen': True}
def click(self, press=_click, **k):
    if k.get('trial') or k.get('force'): return press(self, **k)
    self.hover(**{x: k[x] for x in ('position', 'timeout') if x in k})      # always first to where it will be pressed: measured before that, the next click was compared with a place nobody had pressed. Not a click with trial: the page hears that one, and took the real one for the second half of a double click
    try: x = self.evaluate("e => { const c = e.closest('[data-do]') || e, r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return { x, y, k: [c.dataset.do, c.dataset.a, c.dataset.b, c.dataset.do ? '' : c.outerHTML].join('|'), seen: x > 0 && y > 0 && x < innerWidth && y < innerHeight, control: !!e.closest('[data-do],a[href],button,label,input[type=checkbox]'), switch: c.matches('[aria-pressed],[aria-expanded]') }; }", timeout=k.get('timeout', 4000))
    except Exception: return press(self, **k)
    left = 1.3 - (time.time() - _last['t'])
    if left > 0 and x['k'] != _last['k'] and (not _last['seen'] or abs(x['x'] - _last['x']) < 60 and abs(x['y'] - _last['y']) < 60): self.page.wait_for_timeout(int(left * 1000))
    if x['switch'] and x['k'] == _last['k'] and left > .75: self.page.wait_for_timeout(int((left - .75) * 1000))      # on, and off again, are two presses only half a second apart
    press(self, **k)
    if x['control']: _last.update(x, t=time.time())      # as the page counts: a click on plain text, a heading, does not end the hold
Locator.click = click; Locator.dblclick = lambda self, **k: click(self, _dbl, **k); Page.click = lambda self, s, **k: self.locator(s).first.click(**k)

class B:
    """one browser for a test; open() gives a fresh page (its own tab storage) at a size"""
    def __init__(self, p): self.b = p.chromium.launch(); self.errs = []; self.pg = None; self.c = None
    def open(self, size=WIDE, as_='CC', frag='#plan', before=None, wait=True):
        w, h = size
        if self.c: self.c.close()
        self.c = self.b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000)
        self.c.route(re.compile(r'^https?://[^/]*supabase\.(co|in)(/|$)'), lambda r: r.abort())
        self.c.route(re.compile(r'^https://fonts\.(googleapis|gstatic)\.com/'), kept_font)
        pg = self.pg = self.c.new_page(); pg.set_default_timeout(4000); self.wide = w >= 1000
        pg.on('pageerror', lambda e: self.errs.append(str(e))); pg.on('console', lambda m: self.errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)
        if before: before(pg)
        pg.goto(BASE + '/nextup2.html?demo=1' + (f'&as={as_}' if as_ else '') + frag, wait_until='load', timeout=20000); self.ready(wait and frag == '#plan')
        return pg
    def ready(self, rows=True):
        self.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000)
        if rows: self.pg.wait_for_selector('#v-plan .pl-row')
        self.pg.evaluate('document.fonts.ready.then(() => 1)'); self.pg.wait_for_timeout(150)
    def reload(self, rows=True): self.pg.reload(wait_until='load'); self.ready(rows)
    def press(self, s, wait=150): self.pg.locator(s).first.click(); self.pg.wait_for_timeout(wait)
    def next(self, wait=200): self.press('#v-plan .pl-foot .btn' if self.wide else '#v-plan .pl-bar .btn', wait)
    def stage(self, i): self.press(f'#v-plan .pl-tabs [data-a="{i}"]' if not self.wide else f'#v-plan .pl-side [data-do=planstage][data-a="{i}"]')
    def ids(self): return self.pg.eval_on_selector_all('#v-plan .pl-row', 'l => l.map(x => x.dataset.id)')
    def pick(self, i, wait=100): self.press(f'[data-do=planpick][data-a="{i}"]', wait)
    def pressed(self, i): return self.pg.get_attribute(f'[data-do=planpick][data-a="{i}"]', 'aria-pressed') == 'true'
    def num(self, i, scope='#v-plan'): return self.pg.locator(f'{scope} input.pl-n[data-a="{i}"]')
    def rows(self): return self.pg.evaluate(f"async () => {{ {KEEP} return k.store.plans[S.me.id] || []; }}")
    def row(self, idea, month='2026-04-01'): return next((r for r in self.rows() if (r['idea_id'] or r['id']) == idea and r['month'] == month), None)
    def focus(self): return self.pg.evaluate("() => { const a = document.activeElement; return !a || a === document.body ? 'BODY' : [a.tagName, a.dataset.do || a.id || '', a.dataset.a || ''].join(' ').trim(); }")
    def text(self, s): return ' '.join(self.pg.inner_text(s).split()) if self.pg.locator(s).count() else ''
    def seen(self, s): return self.pg.evaluate("s => [...document.querySelectorAll(s)].some(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')", s)
    def done(self, tag, allow=()):
        bad = [e for e in self.errs if not any(a in e for a in allow)]; ok(not bad, f'{tag}: no page or console error', ' | '.join(bad[:4])); self.b.close()

# a sheet slides in from 24 px to the right, and until it is there it is wider than itself: half a second after the press it was still on its way on a slow machine (GitHub, 26 December). So it is measured when it has arrived, however long that takes
WIDER_LEAF = "async () => { const l = [...document.querySelectorAll('#leaf, #leaf .leaf-body')]; await Promise.all(l.flatMap(e => e.getAnimations()).map(a => a.finished.catch(() => {}))); return l.some(e => e.scrollWidth > e.clientWidth + 1); }"
INSIDE = "s => { const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length); if (!e) return ['none']; const r = e.getBoundingClientRect(); return r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 ? [] : [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom), innerWidth, innerHeight]; }"
def heights(b): return b.pg.eval_on_selector_all('#v-plan .pl-row', 'l => l.map(x => Math.round(x.getBoundingClientRect().height * 10) / 10)')

@test
def choosing(p):
    b = B(p)
    for size in (WIDE, (1024, 768), PHONE):
        pg = b.open(size); tag = f'choosing {size[0]}'
        for i, k in enumerate('GRE'):
            if i: b.stage(i)
            six = [f'{k}{n}' for n in range(1, 7)]; ok(b.ids() == six, f'{tag} stage {i + 1}: six ideas first', b.ids())
            b.press('[data-do=planmore]'); ok(b.ids() == six + [f'{k}7', f'{k}8'] and b.focus() == f'BUTTON planpick {k}7', f'{tag} stage {i + 1}: See 2 more shows eight, focus on the first new one', [b.ids(), b.focus()])
            b.press('[data-do=planmore]'); ok(b.ids() == six, f'{tag} stage {i + 1}: Show fewer returns to six', b.ids())
        b.stage(0); b.press('[data-do=planmore]'); b.pick('G7'); b.press('[data-do=planmore]'); ok(b.ids() == [f'G{n}' for n in range(1, 8)] and b.pressed('G7'), f'{tag}: a picked idea beyond the six stays shown', b.ids())
        ok(all(t in b.text('[data-id="G7"]') for t in ['Builds:']), f'{tag}: a picked row names its goal', b.text('[data-id="G7"]'))
        ok('Builds:' not in b.text('[data-id="G4"]'), f'{tag}: an unpicked row does not', b.text('[data-id="G4"]'))
        b.press('[data-do=planhow][data-a=G4]'); ok('Builds: partners' in b.text('#pl-how'), f'{tag}: an unpicked idea names its goal in the how-to', b.text('#pl-how')[:120]); b.press('[data-do=planhow][data-a=G4]')
        for i in ('G5', 'G1', 'G4'): b.pick(i)
        ok([b.pressed(f'G{n}') for n in range(1, 8)] == [True, False, False, True, True, False, True], f'{tag}: picks in any order, aria-pressed follows', [b.pressed(f'G{n}') for n in range(1, 8)])
        # Nate, 24 Dec, "Hide them": how many picks and how many goals they build stand nowhere while choosing; the goals and their dots do
        n = lambda: re.findall(r'\d+ ?picks?\b|\d+ of \d+', b.pg.inner_text('#v-plan')); on = lambda: b.pg.locator('#v-plan .pl-goals:visible li.on > span').evaluate_all("l => l.map(x => { const c = x.cloneNode(true); c.querySelectorAll('.sr').forEach(y => y.remove()); return c.textContent.replace(/\\s+/g, ' ').trim(); })")
        ok(not n() and on() == ['100 sign-ups', '4 partners'], f'{tag}: 4 picks: no count, and the goals they build have their dots', [n(), on()])
        b.pick('G4'); ok(not n() and on() == ['100 sign-ups'], f'{tag}: one taken out: the same', [n(), on()])
        see = b.pg.locator('#v-plan .pl-see:has-text("See my plan")' if b.wide else '#v-plan .pl-bar .pl-peek'); ok(see.is_visible() and see.inner_text().strip() == 'See my plan', f'{tag}: the way to the whole plan says so', see.count()); see.click(); b.pg.wait_for_timeout(500)
        ok(all(t in b.text('#leaf') for t in ('Speak at a library book club', 'Ask five friends')), f'{tag}: and opens it', b.text('#leaf')[:200]); b.pg.keyboard.press('Escape'); b.pg.wait_for_timeout(400)
    for size in (WIDE, (1280, 720), (1366, 650)):
        pg = b.open(size); tag = f'row height {size[0]}x{size[1]}'
        for i, k in enumerate('GRE'):
            if i: b.stage(i)
            a = heights(b)
            for n in range(1, 7): b.pick(f'{k}{n}', 60)
            pg.wait_for_timeout(350); z = heights(b); ok(len(a) == 6 and len(z) == 6 and all(abs(x - y) <= 1 for x, y in zip(a, z)), f'{tag} stage {i + 1}: a row is as high picked as not', f'not picked {a}, picked {z}')
    b.done('choosing')

@test
def colour(p):
    """the open stage is the colour of its own tab, on a laptop and on a phone, however the person got there; the end is green"""
    t = B(p); C = '''() => { const c = e => getComputedStyle(e).backgroundColor, side = [...document.querySelectorAll('#v-plan .pl-side .fld')], tabs = [...document.querySelectorAll('#v-plan .pl-tabs button')], on = side.findIndex(f => f.querySelector('[aria-current]')), main = document.querySelector('#v-plan .pl-main>.g');
      return { on, main: c(main), side: side.map(f => c(f.querySelector('.g'))), tabs: tabs.map(b => b.getAttribute('aria-current') ? '' : c(b)), ink: getComputedStyle(document.querySelector('#v-plan .pl-main h1')).color, edge: main.getBoundingClientRect().right - (side[on] ? side[on].querySelector('.g').getBoundingClientRect().left : 0),
        rows: Math.max(0, ...[...document.querySelectorAll('#v-plan .pl-row')].map(r => r.getBoundingClientRect().right)), tab: side[on] ? side[on].querySelector('.g').getBoundingClientRect().left : 0 }; }'''
    for size in (WIDE, (1100, 760), PHONE):
        t.open(size); at = f'{size[0]}: '
        for i in (0, 2, 1, 0):
            t.stage(i); t.pg.wait_for_timeout(350); c = t.pg.evaluate(C)
            ok(c['on'] == i and c['main'] == c['side'][i], at + f'stage {i + 1} is the colour of its tab', str(c)); ok(sum(x == c['main'] for x in c['side']) == 1, at + f'stage {i + 1}: no other tab has that colour', str(c['side']))
            if size[0] < 1000: ok(all(b == s for b, s in zip(c['tabs'], c['side']) if b), at + f'stage {i + 1}: each short tab has its own stage\'s colour', str(c))
            else: ok(c['edge'] > 0 and c['rows'] <= c['tab'] + 1, at + f'stage {i + 1}: the tab lies on the edge and clear of the rows', str(c))
        t.next(); t.pg.wait_for_timeout(350); c = t.pg.evaluate(C); ok(c['on'] == 1 and c['main'] == c['side'][1], at + 'Next changes the colour too', str(c))
        t.next(); t.next(); t.pg.wait_for_timeout(350); c = t.pg.evaluate(C); ok(c['main'] not in c['side'], at + 'the end has a colour of its own', str(c))
    t.open(WIDE); t.stage(2); t.reload(); t.pg.wait_for_timeout(350); c = t.pg.evaluate(C); ok(c['on'] == 2 and c['main'] == c['side'][2], 'opened again where it was left, in that stage\'s colour', str(c)); t.done('colour')

@test
def undo(p):
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.open(size); tag = f'undo {size[0]}'
        b.pick('G1'); ok(b.focus() != 'BODY', f'{tag}: focus after a pick', b.focus()); b.num('G1').press_sequentially('two a week'); pg.wait_for_timeout(100)
        b.pick('G1', 300); ok(not b.pressed('G1') and b.seen('#undo [data-do=undo]'), f'{tag}: taken out, Undo is offered'); ok(b.focus() != 'BODY', f'{tag}: focus after un-pick', b.focus())
        b.press('#undo [data-do=undo]', 700); ok(b.pressed('G1') and b.num('G1').input_value() == 'two a week' and b.row('G1')['removed_at'] is None, f'{tag}: Undo brings the pick and its number back', [b.pressed('G1'), b.row('G1')]); ok(b.focus() != 'BODY', f'{tag}: focus after Undo', b.focus())
        b.pick('G1', 500); b.pick('G1', 300); ok(b.pressed('G1') and b.num('G1').input_value() == 'two a week' and b.row('G1')['amount'] == 'two a week', f'{tag}: the number is kept through un-pick and pick again', b.row('G1'))
        b.pick('G2', 500); b.pick('G2', 500); pg.keyboard.press('Control+z' if size == WIDE else 'Meta+z'); pg.wait_for_timeout(700)
        ok(b.pressed('G2') and b.row('G2')['removed_at'] is None, f'{tag}: Ctrl or Cmd+Z does what Undo does', [b.pressed('G2'), b.focus()]); ok(b.focus() != 'BODY', f'{tag}: focus after Ctrl+Z', b.focus())
        b.press('[data-do=planown]'); ok(b.focus().startswith('INPUT pl-own'), f'{tag}: the own-idea box takes the keyboard', b.focus()); pg.keyboard.type('Knock on doors'); b.press('[data-do=planadd]', 800); ok(b.focus() != 'BODY', f'{tag}: focus after adding an own idea', b.focus())
        b.next(); ok(b.focus().startswith('H1'), f'{tag}: focus after Next is the heading', b.focus())
        b.press('[data-do=planmonth][data-a="1"]', 250); ok(b.focus().startswith('BUTTON planmonth'), f'{tag}: focus after month after', b.focus()); b.press('[data-do=planmonth][data-a="-1"]', 250); ok(b.focus() != 'BODY', f'{tag}: focus after month before', b.focus())
        n = len([r for r in b.rows() if not r['removed_at']]); b.press('[data-do=planclear]', 300); ok(all(r['removed_at'] for r in b.rows()) and b.focus().startswith('BUTTON undo'), f'{tag}: Clear takes all out, the keyboard is on Undo', [b.focus(), len(b.rows())])
        b.press('#undo [data-do=undo]', 800); ok(len([r for r in b.rows() if not r['removed_at']]) == n == 3, f'{tag}: Undo brings the whole month back', [n, b.rows()]); ok(b.focus() != 'BODY', f'{tag}: focus after undoing Clear', b.focus())
    b.done('undo')

@test
def own_idea(p):
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.open(size); tag = f'own {size[0]}'; title = '<b>x</b> ʻokina at the market'
        b.press('[data-do=planown]'); b.press('[data-do=planadd]'); ok(len(b.ids()) == 6 and not b.rows(), f'{tag}: an empty title adds nothing', b.rows())
        pg.fill('#pl-own', title); pg.select_option('#pl-owng', 'leaders'); b.press('[data-do=planadd]', 300)
        r = next((x for x in b.rows() if x['own_title']), None); ok(r and r['own_title'] == title and r['own_builds'] == 'leaders' and r['own_stage'] == 'g', f'{tag}: added by the button with its goal', b.rows())
        if not r: continue
        row = f'#v-plan .pl-row[data-id="{r["id"]}"]'; ok(pg.inner_text(row + ' .pl-pick b') == title and not pg.locator(row + ' .pl-pick b b').count() and 'Builds: leaders' in b.text(row), f'{tag}: shown as text, with its goal', b.text(row))
        b.press('[data-do=planown]'); pg.locator('#pl-own').press_sequentially('a' * 100); n = len(pg.input_value('#pl-own')); ok(n == 90, f'{tag}: limited to 90 characters', n); pg.press('#pl-own', 'Enter'); pg.wait_for_timeout(300)
        ok([len(x['own_title']) for x in b.rows() if x['own_title']] == [len(title), 90], f'{tag}: added by Enter', [x['own_title'] for x in b.rows()])
        b.pick(r['id'], 400); ok(pg.locator(row).count() == 1 and not b.pressed(r['id']) and b.row(r['id'])['removed_at'], f'{tag}: pressing it takes it out, and it stays in the list'); b.press('#undo [data-do=undo]', 700); ok(b.pressed(r['id']) and b.row(r['id'])['removed_at'] is None, f'{tag}: Undo brings it back', b.row(r['id']))
    b.done('own idea')

@test
def number(p):
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.open(size); tag = f'number {size[0]}'
        b.pick('G1'); b.pick('G2'); b.num('G1').press_sequentially('3 sheets a month', delay=20); early = b.row('G1')['amount']
        ok(pg.locator('#v-plan [data-number="G1"]').text_content() == '3 sheets a month', f'{tag}: the words stand beside the stage as typed', pg.locator('#v-plan [data-number="G1"]').text_content())
        pg.wait_for_timeout(1000); ok(early == '' and b.row('G1')['amount'] == '3 sheets a month', f'{tag}: saved after the person stops typing', [early, b.row('G1')['amount']])
        b.num('G2').press_sequentially('every week'); b.num('G2').evaluate('e => e.blur()'); pg.wait_for_timeout(80); ok(b.row('G2')['amount'] == 'every week', f'{tag}: saved on leaving the box', b.row('G2'))
        ok(b.num('G2').get_attribute('maxlength') == '40', f'{tag}: maxlength 40'); b.num('G2').fill(''); b.num('G2').press_sequentially('z' * 50); ok(len(b.num('G2').input_value()) == 40, f'{tag}: 40 characters and no more', len(b.num('G2').input_value())); pg.wait_for_timeout(900)
        b.reload(); ok(b.pressed('G1') and b.pressed('G2') and b.num('G1').input_value() == '3 sheets a month' and b.num('G2').input_value() == 'z' * 40, f'{tag}: all there after a reload', [b.pressed('G1'), b.rows()])
        # a number alone says what it is, wherever the plan is read, and is saved and edited as it was typed
        b.num('G1').fill('2'); b.num('G1').evaluate('e => e.blur()'); pg.wait_for_timeout(900); ok(b.row('G1')['amount'] == '2' and b.num('G1').input_value() == '2 times' and pg.locator('#v-plan [data-number="G1"]').text_content() == '2 times', f'{tag}: a 2 is read as 2 times, and saved as 2', [b.row('G1')['amount'], b.num('G1').input_value()])
        b.num('G1').click(); ok(b.num('G1').input_value() == '2', f'{tag}: in the box again, it is the 2 they typed', b.num('G1').input_value()); pg.keyboard.press('ArrowRight'); pg.keyboard.type('0 people'); b.num('G1').evaluate('e => e.blur()'); pg.wait_for_timeout(900); ok(b.row('G1')['amount'] == '20 people' == b.num('G1').input_value(), f'{tag}: words are left as they are', b.row('G1')['amount'])
        b.num('G1').fill('1'); b.num('G1').evaluate('e => e.blur()'); pg.wait_for_timeout(900); b.reload(); ok(b.num('G1').input_value() == '1 time' and b.row('G1')['amount'] == '1', f'{tag}: and the same after a reload', b.num('G1').input_value())
        b.num('G1').fill(''); b.num('G1').evaluate('e => e.blur()'); pg.wait_for_timeout(300); r = b.num('G1').evaluate("e => { const c = document.createElement('canvas').getContext('2d'), s = getComputedStyle(e); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return [c.measureText(e.placeholder).width, e.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)]; }"); ok(r[0] <= r[1], f'{tag}: the whole question fits in the box', r)      # not clientWidth: a newer Chrome leaves the padding out of it
    b.done('number')

@test
def months(p):
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.open(size); tag = f'months {size[0]}'; m = lambda: b.text('#v-plan .pl-month b')
        ok(m() == 'April 2026', f'{tag}: opens on April 2026', m()); b.pick('G2'); b.press('[data-do=planmonth][data-a="1"]', 250)
        ok(m() == 'May 2026' and not pg.locator('#v-plan .pl-row.on').count(), f'{tag}: the next month starts empty', m())
        b.press('[data-do=planmonth][data-a="-1"]', 250); ok(m() == 'April 2026' and b.pressed('G2'), f'{tag}: going back keeps the picks', m())
        b.press('[data-do=planmonth][data-a="1"]', 250); b.reload(); ok(m() == 'May 2026', f'{tag}: the month open last opens after a reload', m())
    b.done('months')

@test
def double_click(p):
    """a double click on an idea picked it and took it out again (two testers of 26 December). What switches on and off counts it once, and a press of its own half a second later is one"""
    b = B(p); on = lambda: b.pg.locator(f'{PK}[aria-pressed=true]').count(); PK = '#v-plan .pl-list .pl-pick'; mid = lambda q: (q['x'] + q['width'] / 2, q['y'] + q['height'] / 2)
    for size in (PHONE, WIDE):
        pg = b.open(size); tag = f'double click {size[0]}'; x = pg.locator(PK).first; x.scroll_into_view_if_needed(); at = mid(x.bounding_box())
        # judged by the page's own clock: on a slow machine a press that is sent after 0.2 s may arrive after half a second, and is then a press of its own (GitHub, 26 December)
        pg.evaluate("() => { window.__up = []; addEventListener('pointerup', e => __up.push(e.timeStamp), true); }")
        for want, name in ((1, 'picked'), (0, 'taken out')):
            for wait in (200, 200, 100, 100, 30, 30, 0, 0):      # closer together on a slow machine, until they arrive within half a second
                was = on(); pg.mouse.click(*at); pg.wait_for_timeout(wait) if wait else None; pg.mouse.click(*at); pg.wait_for_timeout(900); gap = round(pg.evaluate('__up.at(-1) - __up.at(-2)')); now = on()
                if gap < 480: break
                if now != was: pg.mouse.click(*at); pg.wait_for_timeout(900)
            ok(gap < 480 and was != want and now == want, f'{tag}: two presses that reach the page within half a second are one: {name}', [gap, was, now]); pg.wait_for_timeout(600)
        for n in (1, 0, 1): pg.mouse.click(*at); pg.wait_for_timeout(650); ok(on() == n, f'{tag}: a press of its own a moment later counts', on())
        x.focus(); pg.keyboard.press('Enter'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300); ok(on() == 1, f'{tag}: the keyboard is two presses', on())
        how = pg.locator('#v-plan .pl-list [data-do=planhow]').first; how.scroll_into_view_if_needed(); pg.mouse.dblclick(*mid(how.bounding_box()), delay=30); pg.wait_for_timeout(400); ok(pg.locator('#v-plan [data-do=planhow][aria-expanded=true]').count() == 1, f'{tag}: How to, double clicked, is open')
        # words left in the box are replaced by what is typed next, and are there still when nothing is typed
        b.press('#v-plan [data-do=planown]', 250); pg.keyboard.type('Garden workday'); b.press('#v-plan [data-do=planown]', 250); b.press('#v-plan [data-do=planown]', 250); ok(pg.input_value('#pl-own') == 'Garden workday' and pg.evaluate('getSelection().toString() || document.activeElement.value.slice(document.activeElement.selectionStart, document.activeElement.selectionEnd)') == 'Garden workday', f'{tag}: my own idea: the words are kept, and marked', pg.input_value('#pl-own'))
        pg.keyboard.type('Garden workday'); ok(pg.input_value('#pl-own') == 'Garden workday', f'{tag}: typed again they stand there once', pg.input_value('#pl-own'))
    b.done('double click')

@test
def finish(p):
    b = B(p)
    for size in (WIDE, PHONE, (1366, 650)):
        pg = b.open(size); tag = f'finish {size[0]}x{size[1]}'
        def must(where):
            s = '#v-plan .pl-rail .pl-must' if b.wide else '#v-plan .pl-main .pl-must'
            ok(b.seen(s) and 'welcome sign-ups fast' in b.text(s), f'{tag}: the must-do is shown, {where}', b.text(s))
            if b.wide: r = pg.evaluate(INSIDE, s); ok(not r, f'{tag}: the must-do is inside the window, {where}', r)
        for i in range(3): must(f'stage {i + 1}'); b.next()
        h = b.text('#v-plan h1'); ok(h == 'Your April is still open.', f'{tag}: with no picks, three times Next', h); must('finish, no picks')
        b.reload(); ok(b.text('#v-plan h1') == 'Get new sign-ups', f'{tag}: a month with no picks opens on the first stage again', b.text('#v-plan h1'))
        for i in range(3): b.next()
        pr = pg.evaluate("() => [...document.querySelectorAll('#v-plan button')].filter(x => x.getClientRects().length && /print/i.test(x.textContent)).map(x => x.textContent)"); ok(not pr, f'{tag}: no print button with no picks', pr)
        b.stage(0); b.pick('G1'); b.pick('G4')
        for i in range(3): b.next()
        h = b.text('#v-plan h1'); c = b.text('#v-plan .pl-main .pl-chips'); ok(h == 'You built your April.' and '100 sign-ups 1 pick' in c and '4 partners 1 pick' in c and '20 testifiers Nothing yet' in c, f'{tag}: finished, with the goals', [h, c]); must('finish')
        ok(b.wide or not b.seen('#v-plan .pl-bar'), f'{tag}: the finish has one way to the whole plan, not two')
        b.reload(rows=False); ok(b.text('#v-plan h1') == 'You built your April.', f'{tag}: a finished month opens as finished', b.text('#v-plan h1'))
        b.press('[data-do=planmonth][data-a="1"]', 250); h = b.text('#v-plan h1'); b.press('[data-do=planmonth][data-a="-1"]', 250); ok(h == 'Get new sign-ups' and b.text('#v-plan h1') == 'You built your April.', f'{tag}: the next month starts at the first stage, and April is still finished', [h, b.text('#v-plan h1')])
        b.stage(1); b.reload(); ok(b.text('#v-plan h1') == 'Get them ready to act', f'{tag}: a reload stays on the stage', b.text('#v-plan h1'))
    b.done('finish')

@test
def panel(p):
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.open(size); tag = f'panel {size[0]}'; b.c.grant_permissions(['clipboard-read', 'clipboard-write'])
        for i in ('G1', 'G2', 'G3', 'G4'): b.pick(i)
        def see():
            if b.wide: b.press('[data-do=plansee]', 500)
            else:
                while b.pg.locator('#v-plan .pl-bar .btn').is_visible(): b.next()
                b.press('#v-plan .pl-main [data-do=plansee]', 500)
        see(); ok(b.text('#leaf-title') == 'Coordinator’s April plan', f'{tag}: the panel is titled', b.text('#leaf-title'))
        b.num('G2', '#leaf').press_sequentially('six a month'); b.press('#leaf [data-do=close]', 600)
        if not b.wide: b.stage(0)
        ok(b.row('G2')['amount'] == 'six a month' and b.num('G2').input_value() == 'six a month', f'{tag}: a number typed in the panel is saved and on the page', [b.row('G2'), b.num('G2').input_value()])
        see(); b.press('#leaf [data-do=plancopy]', 300); s = pg.evaluate('navigator.clipboard.readText()')
        want = ['Coordinator’s April plan (2026)', 'The one must-do: welcome sign-ups fast.', '- Speak at a library book club', '- Ask a canoe club for ten minutes (six a month) [builds: sign-ups]', '- Have coffee with a neighborhood leader [builds: partners]', '100 sign-ups: 3 picks', 'Get them ready to act']
        ok(all(w in s for w in want), f'{tag}: Copy as text holds the picks, numbers, goals and the must-do', [w for w in want if w not in s] + [s[:200]])
        pg.evaluate("() => { navigator.clipboard.writeText = () => Promise.reject(new Error('no')); }"); b.press('#leaf [data-do=plancopy]', 300)
        t = pg.evaluate("() => { const t = document.querySelector('#pl-text'); return t ? [t.value, document.activeElement === t, t.selectionStart, t.selectionEnd] : null; }")
        ok(t and t[1] and t[2] == 0 and t[3] == len(t[0].encode('utf-16-le')) // 2 and 'Ask a canoe club for ten minutes (six a month)' in t[0], f'{tag}: a refused copy shows the words, selected', t and t[1:])
        allw = pg.evaluate("() => document.body.textContent + ' ' + [...document.querySelectorAll('[aria-label],[placeholder],textarea')].map(e => (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('placeholder') || '') + ' ' + (e.value || '')).join(' ')") + s
        ok('organizer' not in allw.lower(), f'{tag}: no "organizer" in the page, the panel or the copy')
        for left in (3, 2, 1, 0):
            b.press('#leaf .pl-x', 200); f = b.focus(); first = pg.eval_on_selector_all('#leaf .pl-x', 'l => l.length ? l[0].dataset.a : null')
            ok(pg.locator('#leaf .pl-x').count() == left and (f == f'BUTTON plandrop {first}' if left else f.startswith('H') and 'leaf-title' in f), f'{tag}: removed, {left} left, focus on the next remove button (or the title)', [f, first])
    b.done('panel')

def set_rows(b, rows):
    b.pg.evaluate(f"async rows => {{ {KEEP} k.store.plans[S.me.id] = rows; k.saveStore(); }}", rows)
def a_row(i, idea=None, stage=None, title=None, amount=''):
    return {'id': f'00000000-0000-4000-8000-{i:012d}', 'month': '2026-04-01', 'idea_id': idea, 'own_stage': stage, 'own_title': title, 'own_builds': 'leaders' if title else None, 'amount': amount, 'removed_at': None, 'created_at': f'2026-03-16T00:00:{i:02d}.000Z'}

@test
def paper(p):
    b = B(p); pg = b.open(WIDE)
    listed = [f'{k}{n}' for k in 'GRE' for n in range(1, 9)]; long = lambda i: (f'My own long idea number {i} for the neighbors down the road and across the stream ' + 'and on ' * 3)[:85]
    for total in (4, 12, 22):
        if total < 22: rows = [a_row(i, idea=x, amount='two a week') for i, x in enumerate(listed[::2][:total])]
        else: rows = [a_row(i, idea=x, amount=('about forty of them every other week ok?' + ' ' * 9)[:40]) for i, x in enumerate(listed[:19])] + [a_row(40 + i, stage=k, title=long(i), amount='n' * 40) for i, k in enumerate('gre')]
        set_rows(b, rows); b.reload(); n = pg.locator('#pl-paper li').count(); ok(n == total, f'paper {total}: every pick is on the paper', n)
        pdf = pg.pdf(format='Letter', print_background=True); pages = len(re.findall(rb'/Type\s*/Page\b', pdf)); ok(pages == 1, f'paper {total}: exactly one Letter page', pages)
    pg.evaluate("() => { location.hash = '#next-up'; }"); pg.wait_for_timeout(500); pg.emulate_media(media='print')
    d = pg.evaluate("() => [getComputedStyle(document.querySelector('#pl-paper')).display, getComputedStyle(document.querySelector('#page')).display]"); ok(d[0] == 'none' and d[1] != 'none', 'paper: Next Up prints as it did', d)
    b.done('paper')

# the how-to, against what can be seen: the scroller, cut off by the bottom bar where that is shown
BOX = """() => { const q = s => document.querySelector('#v-plan ' + s), box = q('#pl-how'), phone = innerWidth < 1000, c = phone ? q('.pl') : q('.pl-list'), bar = q('.pl-bar');
  const r = box.getBoundingClientRect(), v = c.getBoundingClientRect(), top = Math.max(v.top, 0), foot = Math.min(v.bottom, innerHeight, bar.getClientRects().length ? bar.getBoundingClientRect().top : 1e9);
  const good = r.height <= foot - top - 20 ? r.top >= top - 1 && r.bottom <= foot + 1 : r.top >= top - 1 && r.top < foot - 40;
  return good ? [] : ['box', Math.round(r.top), Math.round(r.bottom), 'room', Math.round(top), Math.round(foot)]; }"""
SMALL = "() => [...document.querySelectorAll('#v-plan :is(button, input, select)')].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < 43.5).map(e => [e.dataset.do || e.id || e.dataset.plan, Math.round(e.getBoundingClientRect().height * 10) / 10])"
WIDER = "() => [document.documentElement, ...document.querySelectorAll('#v-plan, #v-plan .pl, #v-plan .pl-list, #v-plan .pl-side, #v-plan .pl-rail')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => [e.className || e.tagName, e.scrollWidth, e.clientWidth])"

@test
def in_view(p):
    b = B(p)
    for size in (PHONE, (360, 640), (1024, 700)):
        pg = b.open(size); tag = f'in view {size[0]}x{size[1]}'
        for i in ('G1', 'G6'):
            b.press(f'[data-do=planhow][data-a={i}]', 450); r = pg.evaluate(BOX); ok(not r, f'{tag}: the how-to of {i} is in what can be seen', r); ok(not pg.evaluate(WIDER), f'{tag}: {i} open, no sideways scroll', pg.evaluate(WIDER))
            if not b.wide: ok(not pg.evaluate(SMALL), f'{tag}: {i} open, everything is a thumb high', pg.evaluate(SMALL))
            b.press(f'[data-do=planhow][data-a={i}]', 250)
        if not b.wide:
            b.pick('G1', 200)
            for i in ('G2', 'G6'):
                b.num('G1').click(); pg.keyboard.type('5'); pg.wait_for_timeout(100); ok(not b.seen('#v-plan .pl-bar'), f'{tag}: the bar is away while typing')
                b.press(f'[data-do=planhow][data-a={i}]', 750); r = pg.evaluate(BOX); ok(b.seen('#v-plan .pl-bar') and not r, f'{tag}: right after typing, the how-to of {i} is above the bar', r); b.press(f'[data-do=planhow][data-a={i}]', 250)
        b.press('[data-do=planmore]', 250)
        for n in range(1, 9):
            if not b.pressed(f'G{n}'): b.pick(f'G{n}', 80)
        r = pg.evaluate(INSIDE, '#v-plan .pl-foot .btn' if b.wide else '#v-plan .pl-bar .btn'); ok(not r, f'{tag}: Next is inside the window with 8 picks', r); ok(not pg.evaluate(WIDER), f'{tag}: 8 picks, no sideways scroll', pg.evaluate(WIDER))
        b.press('[data-do=planown]', 250)
        if not b.wide: ok(not pg.evaluate(SMALL), f'{tag}: 8 picks and the own-idea form, everything is a thumb high', pg.evaluate(SMALL))
    b.done('in view')

def tab_to(b, sel, most=80, back=False):
    for _ in range(most):
        if b.pg.evaluate("s => !!document.activeElement && document.activeElement.matches(s)", sel): return True
        b.pg.keyboard.press('Shift+Tab' if back else 'Tab')
    return False
RING = "() => getComputedStyle(document.activeElement).outlineStyle"

@test
def keyboard(p):
    b = B(p); pg = b.open(WIDE)
    def reach(sel, what, back=False):
        got = tab_to(b, sel, back=back); ok(got and pg.evaluate(RING) == 'solid', f'keyboard: {what} is reached, with a focus ring', [got, b.focus(), pg.evaluate(RING)])
    pg.focus('#v-plan h1'); reach('[data-do=planpick][data-a=G1]', 'the first idea'); pg.keyboard.press('Space'); pg.wait_for_timeout(200); ok(b.pressed('G1'), 'keyboard: Space picks it', b.focus())
    reach('#v-plan input.pl-n[data-a=G1]', 'its number'); pg.keyboard.type('twice'); reach('[data-do=planhow][data-a=G1]', 'its How to'); pg.wait_for_timeout(100); ok(b.row('G1')['amount'] == 'twice', 'keyboard: the number is saved on Tab', b.row('G1'))
    pg.keyboard.press('Enter'); pg.wait_for_timeout(250); ok(pg.locator('#pl-how').count() == 1, 'keyboard: Enter opens the how-to'); pg.keyboard.press('Enter'); pg.wait_for_timeout(250); ok(not pg.locator('#pl-how').count(), 'keyboard: Enter closes it', b.focus())
    for i in range(3): reach('#v-plan .pl-foot .btn', f'the way on, stage {i + 1}'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    ok(b.text('#v-plan h1') == 'You built your April.' and b.focus().startswith('H1'), 'keyboard: finished', [b.text('#v-plan h1'), b.focus()])
    for who, five in (('CC', True), ('NT', True), ('KV', False)):
        pg = b.open(WIDE, who, '#next-up'); pg.keyboard.press('6'); pg.wait_for_timeout(400)
        if five:
            ok(pg.evaluate('location.hash') == '#plan' and pg.locator('#v-plan').is_visible(), f'keyboard {who}: 6 opens My Plan', pg.evaluate('location.hash')); pg.keyboard.press('5'); pg.wait_for_timeout(300); ok(pg.evaluate('location.hash') == '#legislators', f'keyboard {who}: 5 opens People', pg.evaluate('location.hash'))
        else: ok(pg.evaluate('location.hash') == '#next-up' and not pg.locator('#v-plan').is_visible(), f'keyboard {who}: 6 does nothing', pg.evaluate('location.hash'))
    b.done('keyboard')

@test
def failed_save(p):
    b = B(p)
    BREAK = f"async () => {{ {KEEP} window.__save ||= k.plans.save; k.plans.save = () => Promise.reject(new TypeError('Failed to fetch')); }}"
    MEND = f"async () => {{ {KEEP} k.plans.save = window.__save; dispatchEvent(new Event('online')); }}"
    # a server that answers with an error: nothing was saved, and the page says so
    BREAK = BREAK.replace("new TypeError('Failed to fetch')", "{ code: '500', message: 'no answer' }")
    for size in (WIDE, PHONE):
        pg = b.open(size); tag = f'failed save {size[0]}'; bad = lambda: b.text('#undo.bad')
        pg.evaluate(BREAK); b.pick('G1', 500); ok(not b.pressed('G1') and 'did not go through' in bad(), f'{tag}: a pick goes back and the page says so', [b.pressed('G1'), bad()])
        pg.evaluate(MEND); b.pick('G2', 400); pg.evaluate(BREAK); b.pick('G2', 500); ok(b.pressed('G2') and 'did not go through' in bad() and b.row('G2')['removed_at'] is None, f'{tag}: an un-pick goes back to picked', [b.pressed('G2'), bad()])
        b.num('G2').press_sequentially('ten a month'); pg.wait_for_timeout(1100); ok(b.num('G2').input_value() == 'ten a month' and b.row('G2')['amount'] == '' and 'did not go through' in bad(), f'{tag}: a number keeps its words when the save fails', [b.num('G2').input_value(), b.row('G2'), bad()])
        pg.evaluate(MEND); pg.wait_for_timeout(1200); ok(b.row('G2')['amount'] == 'ten a month', f'{tag}: saved once it works again', b.row('G2'))
    # the save arrives and only its answer is lost: the app's line then says the page shows what was saved, so it has to
    pg = b.open(WIDE); pg.evaluate(f"async () => {{ {KEEP} const save = k.plans.save; k.plans.save = async (r, c) => {{ await save(r, c); throw new TypeError('Failed to fetch'); }}; }}")
    b.pick('G3', 900); said = b.text('#undo.bad'); saved = bool(b.row('G3') and not b.row('G3')['removed_at'])
    ok('shows what was saved' not in said or b.pressed('G3') == saved, 'lost answer: the page shows what was saved, as its line says', f'saved {saved}, shown as picked {b.pressed("G3")}, line: {said}')
    for size in (WIDE, PHONE):
        tag = f'failed read {size[0]}'; block = lambda pg: pg.route('**/nextup2/plan-sample.js', lambda r: r.abort())
        pg = b.open(size, before=block, wait=False); pg.wait_for_timeout(700)
        ok(b.text('#v-plan h1') == 'Your plan could not be read.' and b.seen('#v-plan [data-do=planagain]'), f'{tag}: says so, with Try again', b.text('#v-plan h1'))
        b.press('nav>[href="#next-up"]', 500); ok(b.seen('#v-next-up h1') and not b.seen('#v-plan h1'), f'{tag}: Next Up still works', b.text('#v-next-up')[:80]); b.press('[href="#plan"]:visible', 900); ok(pg.locator('#v-plan .pl-row').count() == 6, f'{tag}: the front page read it again by itself, so it is here', b.text('#v-plan h1'))
        pg = b.open(size, before=block, wait=False); pg.wait_for_timeout(700); asked = []; pg.on('request', lambda r: asked.append(r.url) if 'plan-sample' in r.url else None)
        pg.unroute('**/nextup2/plan-sample.js'); b.press('[data-do=planagain]', 1000); ok(pg.locator('#v-plan .pl-row').count() == 6, f'{tag}: Try again works once the file can be had', [b.text('#v-plan h1'), pg.locator('#v-plan .pl-row').count(), 'the file was asked for again' if asked else 'the file was not asked for again'])
        # the button itself, with a read that fails and then works. Where the front page asks for the plan as well (planFront) it is there before this page is opened, so that is off here, as it is on the real tracker
        quiet = lambda pg: pg.route('**/nextup2/can.js', lambda r: (lambda a: r.fulfill(response=a, body=a.text().replace('planFront: DEMO', 'planFront: false')))(r.fetch()))
        pg = b.open(size, frag='#next-up', before=quiet); pg.evaluate(f"async () => {{ {KEEP} const read = k.plans.read; window.__mend = () => {{ k.plans.read = read; }}; k.plans.read = () => Promise.reject(new TypeError('Failed to fetch')); }}")
        b.press('[href="#plan"]:visible', 500); first = b.text('#v-plan h1'); pg.evaluate('__mend()'); b.press('[data-do=planagain]', 700); ok(first == 'Your plan could not be read.' and pg.locator('#v-plan .pl-row').count() == 6, f'{tag}: Try again reads the plan', [first, b.text('#v-plan h1')])
    b.done('failed save', ('Failed to fetch', 'ERR_FAILED', 'dynamically imported module', 'no answer', '[object Object]', 'Object'))

@test
def second_device(p):
    b = B(p); pg = b.open(WIDE)
    b.pick('G1', 300); rows = b.rows(); rows[0]['amount'] = 'five a week'; set_rows(b, rows)
    b.pick('G1', 400); r = b.row('G1'); ok(r['removed_at'] and r['amount'] == 'five a week', 'second device: taking it out here leaves the number changed there', r)
    set_rows(b, b.rows() + [a_row(7, idea='G2', amount='theirs')]); b.pick('G2', 400)
    l = [r for r in b.rows() if r['idea_id'] == 'G2' and r['month'] == '2026-04-01']; ok(len(l) == 1 and l[0]['amount'] == 'theirs' and l[0]['removed_at'] is None, 'second device: the same idea picked on both is one row', l)
    # the plan is read again between taking out and Undo: Undo still means the row that is on the page
    b.pick('G2', 300); pg.evaluate("() => window.__nextup.APP.views.plan.again()"); pg.wait_for_timeout(200); gone = not b.pressed('G2'); b.press('#undo [data-do=undo]', 700)
    ok(gone and b.pressed('G2') and b.row('G2')['removed_at'] is None and b.num('G2').input_value() == 'theirs', 'second device: Undo works after the plan was read again', [gone, b.pressed('G2'), b.row('G2')])
    b.done('second device')

NAV = "() => [...document.querySelectorAll('header>nav>:is(a,button)')].filter(a => a.getClientRects().length).map(a => a.textContent.trim())"
MENU = "() => [...document.querySelectorAll('#leaf .p-line b')].map(a => a.textContent)"      # what stands under your name
FIVE, BAR = ['Next Up', 'Big Picture', 'Week', 'Bills', 'People'], ['Next Up', 'Big Picture', 'Week', 'Bills', 'More']

@test
def who(p):
    b = B(p)
    for size in (WIDE, PHONE):
        for who in ('CC', 'NT'):
            pg = b.open(size, who, '#next-up'); tag = f'who {who} {size[0]}'; names = pg.evaluate(NAV)
            want = FIVE + ['My Plan', 'More'] if b.wide else BAR
            ok(names == want, f'{tag}: the menu has My Plan as its sixth word, the phone’s bar keeps its five', names); row = pg.evaluate("() => [...document.querySelectorAll(':is(#tops, .view:not([hidden])) .u-tops a')].map(a => a.textContent.trim())"); ok(row == ([] if b.wide else ['Next Up', 'My Plan']), f'{tag}: on a phone it stands beside Next Up', row)
            if not b.wide and who == 'CC':
                b.press(':is(#tops, .view:not([hidden])) .u-tops a[href="#plan"]', 500); ok(pg.locator('#v-plan').is_visible(), f'{tag}: and opens there'); b.press('header>nav>[data-of=week]', 500); b.press(':is(#tops, .view:not([hidden])) .u-tops a[href="#ahead"]', 500)
                cur = pg.evaluate("() => [...document.querySelectorAll('header>nav>[aria-current]')].map(a => a.textContent.trim())"); ok(pg.locator('#v-ahead').is_visible() and cur == ['Week'], f'{tag}: Ahead opens beside Week, with Week marked', cur); b.press('header>nav>[data-of=next-up]', 500)
            b.pg.keyboard.press('Escape'); b.press('#me', 600); items = pg.evaluate(MENU); ok(('Coordinators’ plans' in items) == (who == 'NT'), f'{tag}: only an admin has Coordinators’ plans under their name', items)
        for who in (None, 'KV', 'KR', 'JN'):
            pg = b.open(size, who, '#plan', wait=False); pg.wait_for_timeout(300); tag = f'who {who or "plain"} {size[0]}'
            names = pg.evaluate(NAV); ok(names == (FIVE + ['More'] if b.wide else BAR), f'{tag}: the menu has its five places and More', names)
            ok(pg.locator('#v-next-up').is_visible() and not pg.locator('#v-plan').is_visible(), f'{tag}: #plan opens Next Up')
            b.press('#me', 600); items = pg.evaluate(MENU); ok([i for i in items if i not in ('Positions to publish', 'Add somebody you met', 'Started and sent', 'Setup')] == ['Messages', 'Alerts', 'Colors', 'Getting started', 'Help and keys'], f'{tag}: under the name, what is for them', items)
    b.done('who')

# The made-up coordinator is on nobody else's list, so whoever left their page for Kris's day had no way back (the testers of 26 December). An admin is on the list and keeps both ways.
AWAY = "() => [...document.querySelectorAll('a[href*=\"as=\"]')].map(a => a.getAttribute('href')).filter(h => !h.includes('as=' + new URLSearchParams(location.search).get('as')))"
@test
def way_back(p):
    b = B(p)
    for size in (WIDE, PHONE):
        for who in ('CC', 'NT'):
            pg = b.open(size, who, '#next-up'); tag = f'way_back {who} {size[0]}'
            pg.evaluate("() => { const A = window.__nextup.APP; A.views.plan.waits = () => null; A.redraw(); }"); pg.wait_for_timeout(300)      # nothing of the plan waits any more
            l = pg.evaluate(AWAY); ok(not l, f'{tag}: the front page leads to nobody else: without a name of their own on the list there would be no way back', l)
            if who == 'CC':
                ok(b.text('#v-next-up .nx-try') == 'Open My Plan', f'{tag}: My Plan is offered in its place', b.text('#v-next-up .nx-try'))
            b.press('#me', 600); l = pg.evaluate(AWAY); ok(bool(l) == (who == 'NT'), f'{tag}: their own page too', l[:3]); pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
            if who == 'CC':
                b.press('#v-next-up .nx-try a', 500); ok(pg.locator('#v-plan').is_visible() and 'as=CC' in pg.url, f'{tag}: and it opens My Plan', pg.url)
    b.done('way_back')

def no_plan(b, pg, asked, tag):
    ok(not pg.locator('header>nav>[href="#plan"]').is_visible() and pg.locator('#v-next-up').is_visible() and not pg.locator('#v-plan').is_visible(), f'{tag}: no link, and #plan opens Next Up')
    ok(not asked, f'{tag}: plan-sample.js is never asked for', asked)

@test
def switch_off(p):
    b = B(p); asked = []; swapped = []
    def before(pg):
        def off(route):
            r = route.fetch(); s = r.text(); swapped.append('plan: true' in s); route.fulfill(response=r, body=s.replace('plan: true', 'plan: false'))
        pg.route('**/nextup2/can.js', off); pg.on('request', lambda r: asked.append(r.url) if 'plan-sample' in r.url else None)
    for who in ('NT', 'CC'):
        pg = b.open(WIDE, who, '#plan', before=before, wait=False); pg.wait_for_timeout(400); tag = f'switch off {who}'
        ok(swapped and all(swapped), f'{tag}: the switch was turned off for the test', swapped); no_plan(b, pg, asked, tag)
        pg.keyboard.press('6'); pg.wait_for_timeout(300); ok(pg.locator('#v-next-up').is_visible() and not pg.locator('#v-plan').is_visible(), f'{tag}: the key 6 does nothing', pg.evaluate('location.hash'))
    b.done('switch off')

@test
def reading(p):
    """an admin reads the coordinators' plans, and changes nothing there"""
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.open(size, 'NT', '#next-up'); tag = f'reading {size[0]}'; b.press('#me', 600); b.press('#leaf [data-do=moreplans]', 700)
        s = b.text('#leaf'); ok(b.text('#leaf-title') == 'Coordinators’ April plans' and 'April 2026' in s and s.count('No picks yet') == 6 and s.count('April is the month they are building now.') == 1, f'{tag}: opens on April, says that is the month they are building, and six have not begun (R6-4)', s)
        b.press('#leaf [data-do=plansmonth][data-a="-1"]', 300); s = b.text('#leaf'); ok(b.text('#leaf-title') == 'Coordinators’ March plans' and 'building now' not in s and 'Coordinator Picks in Sign-ups and Act. None yet in Get ready.' in s and 'Coordinator 3 No picks yet' in s and pg.locator('#leaf .p-row').count() == 14, f'{tag}: the coordinators by name, and whether anything is picked', s); ok(not pg.evaluate(WIDER_LEAF), f'{tag}: fourteen of them, and nothing runs over the side'); ok(not re.search(r'\d', s.replace('March 2026', '').replace('Coordinator', '')) or not re.search(r'\d+ (of|picks?|stages?)|%', s), f'{tag}: no count of anything', s)
        b.press('#leaf .p-row >> nth=2', 500); s = b.text('#leaf'); ok(b.text('#leaf-title') == 'Coordinator 3’s March plan' and 'No picks yet. They build it themselves' in s, f'{tag}: somebody who has not picked anything', s); b.press('#leaf [data-do=back]', 500)
        b.press('#leaf .p-row >> nth=3', 500); s = b.text('#leaf'); ok('Drive the aunties' in s and 'whenever there is a hearing' in s and not pg.evaluate(WIDER_LEAF), f'{tag}: a long idea of their own fits', s); b.press('#leaf [data-do=back]', 500)
        ok(pg.locator('#leaf [data-do=back]').count() == 1, f'{tag}: Back leads to your name again')
        b.press('#leaf .p-row', 600); s = b.text('#leaf'); ok(b.text('#leaf-title') == 'Coordinator’s March plan' and 'March 2026' in s and all(w in s for w in ('1. Get new sign-ups', 'Speak at a library book club', '2 a month', 'Talk with my hula sisters', 'Their own idea', '3. Help them act', '1 a week')), f'{tag}: the plan as they built it', s)
        can = pg.eval_on_selector_all('#leaf :is(input, textarea, select, button, a)', 'l => l.map(x => x.dataset.do || x.tagName)'); ok(sorted(can) == ['back', 'close', 'planprint', 'plansmonth', 'plansmonth'], f'{tag}: nothing in it can be changed', can)
        ok(not re.search(r'\d+ (of|picks?|goals?)\b|organizer', s.lower()), f'{tag}: nothing in it is counted up', s); ok(not pg.evaluate(WIDER_LEAF), f'{tag}: nothing runs over the side')
        small = pg.eval_on_selector_all('#leaf button', 'l => l.map(x => x.getBoundingClientRect()).filter(r => r.height < 43.5 || r.width < 43.5).length'); ok(not small, f'{tag}: every button is a thumb’s height', small)
        b.press('#leaf [data-do=plansmonth][data-a="1"]', 300); ok(b.text('#leaf-title') == 'Coordinator’s April plan' and 'April 2026' in b.text('#leaf') and 'Speak at a library' in b.text('#leaf') and b.focus() == 'BUTTON plansmonth 1', f'{tag}: the next month, and the keyboard stays on the arrow', [b.text('#leaf'), b.focus()])
        b.press('#leaf [data-do=plansmonth][data-a="1"]', 300); s = b.text('#leaf'); ok('May 2026' in s and 'No picks yet.' in s and 'Get new sign-ups' not in s, f'{tag}: a month with nothing says so', s)
        [b.press('#leaf [data-do=plansmonth][data-a="-1"]', 200) for _ in range(3)]; s = b.text('#leaf'); ok('February 2026 No picks.' in s, f'{tag}: a month that is over does not say yet', s); b.press('#leaf [data-do=back]', 500); ok(b.text('#leaf-title') == 'Coordinators’ March plans' and 'March 2026' in b.text('#leaf'), f'{tag}: Back is the list, in the month it was in (R3-4)', b.text('#leaf'))
        b.press('#leaf [data-do=close]', 600); ok(not pg.locator('#leaf').is_visible() and not b.rows(), f'{tag}: closed, and nothing was written', b.rows())
        # what the made-up coordinator picks in this tab is what is read
        pg.evaluate(f"async () => {{ {KEEP} const at = '2026-03-01T00:00:00Z', r = (idea_id, x) => ({{ id: idea_id, month: '2026-04-01', idea_id, own_stage: null, own_title: null, own_builds: null, amount: '', removed_at: null, created_at: at, ...x }}); k.store.plans['00000000-0000-4000-8000-0000000000cc'] = [r('G3', {{ amount: 'one <b>table</b>' }}), r('G2', {{ removed_at: at, amount: 'taken out' }})]; }}")
        b.press('#me', 600); b.press('#leaf [data-do=moreplans]', 700); b.press('#leaf .p-row', 500); s = b.text('#leaf')
        ok('Sign people up at a craft fair' in s and 'one <b>table</b>' in s and 'canoe' not in s and 'taken out' not in s, f'{tag}: their words as written, and nothing they took out again', s)
    # the coordinator is told who reads it
    for size in (WIDE, PHONE):
        pg = b.open(size); b.pick('G1'); [b.next() for _ in range(3)]; s = b.text('#v-plan .pl-lead'); ok('Nate, an admin, can read your plan' in s, f'reading: a coordinator is told, at the end of {size[0]}', s)
    b.done('reading')

# ---------- what the first round of testing found (24 Dec 2026), one test each ----------
TOP = "() => { const e = document.querySelector('#v-plan .pl'); return Math.round(e.scrollTop); }"
def write_own(b, words, n=''):
    b.press('#v-plan [data-do=planown]', 200); b.pg.fill('#pl-own', words); b.press('#v-plan [data-do=planadd]', 400); i = next(r['id'] for r in b.rows() if r['own_title'] == words)
    if n: b.num(i).fill(n); b.pg.evaluate("() => document.activeElement.blur()"); b.pg.wait_for_timeout(900)
    return i

@test
def own_stays(p):
    """R1-4: an idea of their own is never lost by one press"""
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.open(size); tag = f'own stays {size[0]}'; i = write_own(b, 'Talk with my hula sisters', '2 a month'); at = f'#v-plan .pl-row[data-id="{i}"]'
        b.pick(i, 300); ok(pg.locator(at).count() == 1 and not b.pressed(i) and 'Talk with my hula sisters' in b.text(at) and b.row(i)['removed_at'], f'{tag}: taken out, it stays in the list, not picked', b.text(at))
        pg.evaluate("() => { document.querySelector('#undo').hidden = true; }"); b.reload(); ok(pg.locator(at).count() == 1 and not b.pressed(i), f'{tag}: and after Undo is gone and the page is opened again', b.ids())
        b.pick(i, 300); ok(b.pressed(i) and b.num(i).input_value() == '2 a month' and len([r for r in b.rows() if r['own_title']]) == 1, f'{tag}: one press brings it back, with its number', [b.pressed(i), b.row(i)])
        # one that is really not wanted
        b.pick(i, 300); b.press(at + ' [data-do=planforget]', 400); ok(pg.locator(at).count() == 0 and '” is deleted' in b.text('#undo') and pg.locator(at).count() == 0, f'{tag}: Delete takes it off the list', b.text('#undo'))
        b.press('#undo [data-do=undo]', 500); ok(pg.locator(at).count() == 1 and not b.pressed(i), f'{tag}: Undo puts it back on the list, as it was', b.ids()); b.press(at + ' [data-do=planforget]', 400); b.reload(); ok(pg.locator(at).count() == 0 and i not in b.text('#v-plan'), f'{tag}: deleted, it stays away')
        # Clear the month leaves the words too
        j = write_own(b, 'Tea with the neighbors', 'one'); b.press('#v-plan [data-do=planclear]:visible', 400); ok(pg.locator(f'#v-plan .pl-row[data-id="{j}"]').count() == 1 and not b.pressed(j), f'{tag}: a cleared month keeps their words in the list', b.ids())
        ok('Tea with' not in b.text('#v-plan .pl-side') and not pg.evaluate("() => document.querySelector('#pl-paper').textContent.includes('Tea with')"), f'{tag}: but not in the plan')
    b.done('own stays')

@test
def list_still(p):
    """R1-5: taking out a row never moves the list, so a second press is on the same idea"""
    b = B(p)
    for size in (PHONE, (360, 640), WIDE):
        for stage in (0, 2):
            pg = b.open(size); b.stage(stage) if stage else None; k = 'GRE'[stage]; b.press('#v-plan [data-do=planmore]:visible', 300); b.pick(f'{k}8'); i = write_own(b, 'Their own, at the very end', 'two'); b.reload(); tag = f'list still {size[0]} {k}'
            for what, x in (('one from See more', f'{k}8'), ('their own', i)):
                e = pg.locator(f'#v-plan [data-do=planpick][data-a="{x}"]'); e.evaluate("e => e.scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(150); y = e.bounding_box(); t = pg.evaluate(TOP); q = (y['x'] + 60, y['y'] + y['height'] / 2); pg.mouse.click(*q); pg.wait_for_timeout(350); z = e.bounding_box() if e.count() else None
                hit = pg.evaluate("q => document.elementFromPoint(...q)?.closest('.pl-row')?.dataset.id", list(q)); ok(z and abs(z['y'] - y['y']) < 3 and hit == x, f'{tag}: {what} stays under the finger', [y, z, t, pg.evaluate(TOP), hit])
                pg.mouse.click(*q); pg.wait_for_timeout(700); pg.mouse.click(*q) if not b.pressed(x) else None; pg.wait_for_timeout(300); l = [r['idea_id'] or r['id'] for r in b.rows() if not r['removed_at']]; ok(sorted(l) == sorted([f'{k}8', i]), f'{tag}: and pressed again it is {what}, nothing else', l)
    b.done('list still')

@test
def small_things(p):
    b = B(p)
    # R1-1: the narrowest phones
    for who, frag in (('CC', '#plan'), ('CC', '#next-up'), ('CC', '#bills'), ('NT', '#next-up')):
        pg = b.open((320, 640), who, frag); w = pg.evaluate("() => [document.documentElement.clientWidth, Math.round(Math.max(...[...document.querySelectorAll('header, header *, main, #v-plan .pl-row, #v-plan .pl-bar .btn, #v-plan .fld')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect().right)))]"); ok(w[1] <= w[0], f'small things: 320 wide, {who} {frag}: nothing past the edge', w)
    # R1-2: a long number in the panel
    long = 'two tables a week, and one every Sunday!'; assert len(long) == 40
    for size in (WIDE, PHONE):
        pg = b.open(size); b.pick('G1'); b.num('G1').fill(long); b.pick('G2'); b.num('G2').fill('daily'); pg.evaluate("() => document.activeElement.blur()"); pg.wait_for_timeout(900)
        if b.wide: b.press('[data-do=plansee]', 500)
        else: [b.next() for _ in range(3)]; b.press('#v-plan .pl-main [data-do=plansee]', 500)
        w = pg.eval_on_selector_all('#leaf .pl-n', 'l => l.map(e => [e.value.length, e.scrollWidth, e.clientWidth])'); ok(len(w) == 2 and all(x[1] <= x[2] for x in w), f'small things: {size[0]}: all of a long number is seen in the panel', w)
    # R1-6: what the practice copy says of the saving
    pg = b.open(WIDE); b.pick('G1'); [b.next() for _ in range(3)]; s = b.text('#v-plan .pl-lead'); ok('stays in this tab only' in s and 'and saved' not in s, 'small things: the practice copy does not say that a plan is saved', s)
    # R1-7, R1-8
    pg = b.open(WIDE); b.pick('G1'); ok(b.text('#v-plan .pl-lead').startswith('Today is March 16. Build your April: tap any you like.'), 'small things: April is next month, and it says what today is', b.text('#v-plan .pl-lead')); ok(b.num('G1').get_attribute('placeholder') == 'How many times?' and 'How many times' in b.num('G1').get_attribute('aria-label'), 'small things: the box says what it is for')
    s = pg.evaluate("() => document.querySelector('#page').textContent"); ok('${' not in s and 'April builds this' in s, 'small things: a screen reader hears words, not code', s[s.find('${') - 60:][:120])
    # R1-9: what is heard
    said = lambda: pg.evaluate("() => document.querySelector('#say').textContent").strip(); b.pick('G1', 300); ok(said().startswith('Taken out: Speak at a library book club. To undo, press'), 'small things: taking out is heard, and how to undo it', said())
    pg.keyboard.press('Meta+z' if sys.platform == 'darwin' else 'Control+z'); pg.wait_for_timeout(500); ok(b.pressed('G1'), 'small things: and that key does it'); b.c.grant_permissions(['clipboard-read', 'clipboard-write']); b.press('[data-do=plansee]', 500); b.press('#leaf [data-do=plancopy]', 300); ok(said() == 'Copied', 'small things: Copied is heard', said())
    # R1-10: an idea of their own, by keyboard alone
    pg = b.open(WIDE); pg.locator('#v-plan [data-do=planown]').focus(); pg.keyboard.press('Enter'); pg.wait_for_timeout(200); pg.keyboard.type('Rice and beans'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200); ok(not pg.locator('#pl-own').count() and b.focus() == 'BUTTON planown', 'small things: Escape closes the box', b.focus())
    pg.keyboard.press('Enter'); pg.wait_for_timeout(200); ok(pg.input_value('#pl-own') == 'Rice and beans', 'small things: its words are kept'); pg.keyboard.press('Enter'); pg.wait_for_timeout(400); pg.keyboard.type('4 a year'); pg.wait_for_timeout(1000); r = next((r for r in b.rows() if r['own_title']), {}); ok(r.get('amount') == '4 a year', 'small things: added, and the number can be typed at once', r)
    # R1-11: in the panel the next one down takes the keyboard
    [b.pick(i) for i in ('G1', 'G2', 'G3')]; b.press('[data-do=plansee]', 500); pg.locator('#leaf .pl-x').nth(1).focus(); pg.keyboard.press('Enter'); pg.wait_for_timeout(1000); ok(b.focus() == 'BUTTON plandrop G3', 'small things: taken out in the panel by keyboard, the next one has it', b.focus())
    # R1-12: a laptop at twice the size
    pg = b.open((720, 450)); y = pg.evaluate("() => [document.querySelector('#v-plan .pl-row').getBoundingClientRect().bottom, document.querySelector('#v-plan .pl-bar').getBoundingClientRect().top]"); ok(y[0] <= y[1] and pg.locator('#v-plan .pl-main .pl-lead').is_visible(), 'small things: at twice the size the first idea is in sight, and what to do', y); ok('welcome sign-ups fast' in b.text('#v-plan .pl-main .pl-must'), 'small things: and the must-do')
    b.done('small things')

@test
def slow_start(p):
    """R1-3: while the page is on its way it says so, on a phone set to reduce motion too"""
    b = p.chromium.launch(); held = []
    for motion in ('no-preference', 'reduce'):
        c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, reduced_motion=motion); pg = c.new_page(); pg.route('**/nextup2/main.js*', lambda r: held.append(r)); pg.goto(BASE + '/nextup2.html?demo=1&as=CC#plan', wait_until='commit'); pg.wait_for_function("() => document.querySelector('#wait') && document.styleSheets.length > 12", timeout=8000)
        try: pg.wait_for_function("() => getComputedStyle(document.querySelector('#wait')).opacity === '1'", timeout=4000)
        except Exception: pass
        s = pg.evaluate("() => { const w = document.querySelector('#wait'), r = w.getBoundingClientRect(); return [w.textContent, getComputedStyle(w).opacity, r.width > 0 && r.top >= 0 && r.bottom < innerHeight]; }"); ok(s[0] and s[1] == '1' and s[2], f'slow start, motion {motion}: the page says it is on its way', s); held.pop().continue_()
        pg.wait_for_selector('#v-plan .pl-row', timeout=8000); ok(not pg.locator('#wait').is_visible(), f'slow start, motion {motion}: and stops saying so when it is there'); c.close()
    b.close()

@test
def bars_return(p):
    """seen once in round 1: a second press, while the keyboard goes and the menu comes back, opened Week"""
    b = B(p); pg = b.open(PHONE); b.pick('G5'); b.num('G5').click(); pg.wait_for_timeout(200); box = pg.locator('nav>[href="#week"]').evaluate("e => { const n = e.closest('nav'), d = n.style.display; n.style.display = 'grid'; const r = e.getBoundingClientRect(); n.style.display = d; return [r.x + r.width / 2, r.y + r.height / 2]; }")
    ok(not pg.locator('header>nav').is_visible(), 'bars return: the menu is away while somebody types'); pg.evaluate("() => document.activeElement.blur()"); pg.wait_for_function("() => !document.documentElement.classList.contains('typing')", timeout=3000); w = pg.evaluate("() => { const r = document.querySelector('nav>[href=\"#week\"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }"); pg.mouse.click(*w); pg.wait_for_timeout(200)
    ok(pg.locator('#v-plan').is_visible(), 'bars return: a press as it comes back does nothing', pg.evaluate('location.hash')); pg.wait_for_timeout(500); pg.mouse.click(*w); pg.wait_for_timeout(400); ok(pg.locator('#v-week').is_visible(), 'bars return: a moment later it is a menu again'); b.done('bars return')

CHIPS = """() => [...document.querySelectorAll('#leaf .p-row')].map(r => [...r.querySelectorAll('.pl-in>span')].map(x => ({ on: x.classList.contains('on'), tick: !!x.querySelector('svg'), c: getComputedStyle(x).backgroundColor, x: Math.round(x.getBoundingClientRect().left), y: Math.round(x.getBoundingClientRect().top), w: getComputedStyle(x).fontWeight })))"""
@test
def reading_stages(p):
    """Nate, 24 Dec: the list shows which stages each coordinator has picks in. No count, and nothing that says one of them is behind"""
    b = B(p)
    for size in (WIDE, PHONE, (320, 640)):
        pg = b.open(size, 'NT', '#next-up'); tag = f'reading stages {size[0]}'; b.press('#me', 600); b.press('#leaf [data-do=moreplans]', 700); l = pg.evaluate(CHIPS); on = [''.join('x' if c['on'] else '.' for c in r) for r in l]
        ok(on == ['x.x', 'xx.', '', 'x..', 'xx.', '', '', 'x.x', '', '', '.x.', 'xxx', '', '.x.'], f'{tag}: none, one, two and all three stages, in April', on); ok(all(c['on'] == c['tick'] for r in l for c in r), f'{tag}: a pick is told by a tick too, not by colour alone')
        full = [c['c'] for c in l[11]]; ok(len(set(full)) == 3 and all(c['c'] == (full[i] if c['on'] else 'rgba(0, 0, 0, 0)') for r in l for i, c in enumerate(r)), f'{tag}: each stage has its own colour, and one without a pick has none', full)
        ok(all(max(x) - min(x) <= 2 for x in zip(*[[c['x'] for c in r] for r in l if r])) and all(len({c['y'] for c in r}) == 1 for r in l if r), f'{tag}: they stand under one another down the list', [[(c['x'], c['y']) for c in r] for r in l if r][:4]); ok(not pg.evaluate(WIDER_LEAF), f'{tag}: nothing runs over the side')
        b.press('#leaf [data-do=plansmonth][data-a="-1"]', 300); on = [''.join('x' if c['on'] else '.' for c in r) for r in pg.evaluate(CHIPS)]; ok(on[1] == 'xxx' and on[3] == 'x.x' and on[5] == '.x.', f'{tag}: another month, other stages', on)
    b.done('reading stages')

@test
def reading_from_mine(p):
    """R2-2: an admin who is on their own My Plan finds the coordinators' plans from there; nobody else is offered it"""
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.open(size, 'NT'); tag = f'reading from mine {size[0]}'; link = '#v-plan [data-do=readplans]'; ok(pg.locator(link).count() == 1 and not pg.locator('#v-plan [data-do=planclear]').count(), f'{tag}: the link is there before anything is picked, by itself'); b.press(link, 700)
        ok(b.text('#leaf-title') == 'Coordinators’ April plans' and pg.locator('#leaf .p-row').count() == 14 and b.text('#v-plan .pl-month b') == 'April 2026', f'{tag}: it opens their plans, on the month of the page behind it', [b.text('#leaf-title'), b.text('#v-plan .pl-month b')])
        b.press('#leaf [data-do=close]', 600); ok(b.focus().startswith('BUTTON readplans'), f'{tag}: closed, the keyboard is back on the link', b.focus()); b.pick('G1', 300); ok(pg.locator(link).count() == 1 and pg.locator('#v-plan [data-do=planclear]').count() == 1 and not pg.evaluate(WIDER), f'{tag}: and it stays beside Clear April'); h = pg.locator(link).bounding_box()['height']; ok(h >= 43.5, f'{tag}: a thumb’s height', h)
        b.press('[data-do=planmonth][data-a="-1"]', 300); b.press(link, 700); ok(b.text('#leaf-title') == 'Coordinators’ March plans', f'{tag}: from March, on March', b.text('#leaf-title')); b.press('#leaf [data-do=close]', 600)
        b.open(size, 'CC'); b.pick('G1'); ok(not b.pg.locator(link).count(), f'{tag}: a coordinator is not offered it')
    b.done('reading from mine')

BACK = '#v-plan [data-do=planback]'
def five(b):
    """five picks: four of the list's, two with a number, and an idea of their own"""
    for i in ('G1', 'G2'): b.pick(i)
    b.num('G1').fill('2 a month'); write_own(b, 'Talk with my aunties', 'one'); b.stage(1); b.pick('R1'); b.stage(2); b.pick('E1'); b.stage(0); return b.rows()
def out(b): return sorted((r['idea_id'] or r['own_title'], r['amount']) for r in b.rows() if not r['removed_at'])
ALL = sorted([('G1', '2 a month'), ('G2', ''), ('Talk with my aunties', 'one'), ('R1', ''), ('E1', '')])

@test
def cleared_month(p):
    """R2-4: a cleared month can be brought back, whatever was pressed since, until as much is picked anew"""
    b = B(p)
    for size in ((1366, 768), PHONE):
        pg = b.open(size); tag = f'cleared month {size[0]}'; five(b); ok(out(b) == ALL and not pg.locator(BACK).count(), f'{tag}: nothing is offered while nothing was cleared', out(b))
        b.press('#v-plan [data-do=planclear]', 300); ok(b.text(BACK) == 'Bring back my 5 picks' and not out(b), f'{tag}: cleared, it offers the five', b.text(BACK)); r = pg.locator(BACK).bounding_box(); ok(r['height'] >= 43.5 and not pg.evaluate(WIDER), f'{tag}: a thumb’s height', r)
        # what the tester did: one picked and taken out, then Undo, then the keyboard's
        b.pick('G4', 250); b.pick('G4', 250); b.press('#undo [data-do=undo]', 500); pg.keyboard.press('Meta+z'); pg.wait_for_timeout(150); ok(b.text(BACK) == 'Bring back my 5 picks', f'{tag}: one picked, taken out, Undo, and the keyboard’s first press, which only says what the next one takes back: still offered', [out(b), b.text(BACK)])
        b.press(BACK, 500); ok(out(b) == sorted(ALL + ([('G4', '')] if b.pressed('G4') else [])) and not pg.locator(BACK).count(), f'{tag}: pressed, all five are back, with their numbers', out(b)); ok('5 picks are back' in b.text('#undo') and b.focus().startswith('H1'), f'{tag}: it says so, and the keyboard is on the page', [b.text('#undo'), b.focus()])
        # a reload, and the browser's Back and Forward
        if b.pressed('G4'): b.pick('G4')
        b.press('#v-plan [data-do=planclear]', 300); b.reload(); ok(b.text(BACK) == 'Bring back my 5 picks', f'{tag}: after a reload', b.text(BACK)); pg.goto(BASE + '/nextup2.html?demo=1&as=CC#next-up', wait_until='load'); b.ready(False); pg.go_back(wait_until='load'); pg.wait_for_timeout(600); ok(b.text(BACK) == 'Bring back my 5 picks', f'{tag}: after Back', b.text(BACK))
        # one of the five picked again and taken out: it is one of the five still
        b.pick('G1', 200); ok(b.text(BACK) == 'Bring back my 4 picks', f'{tag}: one picked again, it offers the other four', b.text(BACK)); b.pick('G1', 200); ok(b.text(BACK) == 'Bring back my 5 picks', f'{tag}: and taken out, all five', b.text(BACK))
        # until as much is picked anew; and at the end only while nothing is
        for i in ('G3', 'G4', 'G5', 'G6'): b.pick(i, 60)
        ok(b.text(BACK) == 'Bring back my 5 picks', f'{tag}: four new ones, still offered'); [b.next() for _ in range(3)]; ok('You built' in b.text('#v-plan h1') and not pg.locator(BACK).count(), f'{tag}: a new plan that is finished is not asked about'); b.stage(0); b.stage(1); b.pick('R2'); ok(not pg.locator(BACK).count(), f'{tag}: as much picked anew, no more', b.text(BACK))
        # another month has nothing to do with it
        b.press('#v-plan [data-do=planmonth][data-a="1"]', 300); ok(not pg.locator(BACK).count(), f'{tag}: not in another month'); pg.evaluate("() => { sessionStorage.clear(); }")
        pg = b.open(size); b.pick('G1'); b.pick('G2'); b.pick('G1'); b.pick('G2'); ok(not pg.locator(BACK).count(), f'{tag}: taken out one by one, they stand in the list and nothing is offered'); [b.next() for _ in range(3)]; ok(not pg.locator(BACK).count(), f'{tag}: nor at the end')
        b.stage(0); b.pick('G3'); b.pick('G1'); b.pick('G2'); b.pick('G2'); [b.next() for _ in range(3)]; b.press('#v-plan [data-do=planclear]', 300); ok('still open' in b.text('#v-plan h1') and b.text('#v-plan .pl-main ' + BACK[8:]) == 'Bring back my 2 picks', f'{tag}: cleared at the end: the two that were cleared, not what was taken out before', [b.text('#v-plan h1'), b.text(BACK)]); b.press(BACK, 400); ok(sorted(x for x, _ in out(b)) == ['G1', 'G3'], f'{tag}: and those two come back', out(b))
    b.done('cleared month')

@test
def cleared_twice(p):
    """R2-4, what a reviewer found: a small set, all but one of it picked again, and one clear after another"""
    b = B(p); pg = b.open((1366, 768)); clear = '#v-plan [data-do=planclear]'; offers = lambda: pg.eval_on_selector_all(BACK, 'l => l.map(x => x.textContent)'); on = lambda: sorted(x for x, _ in out(b))
    b.pick('G1'); b.pick('G2'); b.press(clear, 250); ok(offers() == ['Bring back my 2 picks'], 'cleared twice: two', offers()); b.pick('G1'); b.pick('G1'); ok(offers() == ['Bring back my 2 picks'], 'cleared twice: one of two picked again and taken out: still two', offers()); b.reload(); ok(offers() == ['Bring back my 2 picks'], 'cleared twice: and after a reload', offers()); b.press(BACK, 300); ok(on() == ['G1', 'G2'], 'cleared twice: both are back', on())
    for i in ('G3', 'G4', 'G5'): b.pick(i)
    b.press(clear, 250)
    for i in ('G1', 'G2', 'G3', 'G4'): b.pick(i)
    for i in ('G1', 'G2', 'G3', 'G4'): b.pick(i)
    ok(offers() == ['Bring back my 5 picks'], 'cleared twice: four of five picked again and taken out one by one: still five', offers())
    b.pick('G6'); b.press(clear, 250); ok(offers() == ['Bring back my pick', 'Bring back my 5 picks'], 'cleared twice: one new one cleared after it: both can be had', offers()); b.press(BACK, 300); ok(on() == ['G6'] and 'Your pick is back' in b.text('#undo') and offers() == ['Bring back my 5 picks'], 'cleared twice: the one', [on(), offers()]); b.press(BACK, 300); ok(on() == [f'G{n}' for n in range(1, 7)] and not offers(), 'cleared twice: and the five beside it', [on(), offers()])
    [b.pick(f'G{n}') for n in (6, 5, 4)]; b.press(clear, 250); ok(offers() == ['Bring back my 3 picks'], 'cleared twice: what was taken out one by one before is not in it', offers()); b.press(BACK, 300); ok(on() == ['G1', 'G2', 'G3'], 'cleared twice: it is what was cleared last', on())
    i = write_own(b, 'Talk with my aunties'); [b.pick(x) for x in ('G1', 'G2', 'G3')]; b.press(clear, 250); ok(offers()[0] == 'Bring back my pick', 'cleared twice: an own idea by itself', offers()); b.press(f'#v-plan [data-do=planforget][data-a="{i}"]', 300); ok('Bring back my pick' not in offers(), 'cleared twice: deleted for good, it is not offered', offers()); b.press('#undo [data-do=undo]', 600); ok(offers()[0] == 'Bring back my pick', 'cleared twice: the delete undone, it is', offers())
    b.done('cleared twice')

@test
def who_to_ask(p):
    """who to ask, how many and by when stand above the steps, before anything more is pressed, and what to expect is with what to say; an idea that has none of it shows none"""
    b = B(p); box = lambda: b.text('#pl-how'); whole = '#pl-how [data-do=planwhole]'
    for size in (WIDE, (320, 568)):
        pg = b.open(size); tag = f'who to ask {size[0]}'
        b.press('[data-do=planhow][data-a=G1]'); s = box(); ok('Who to ask: Whoever runs the club' in s and s.index('At their next meeting') < s.index('Who to ask:') < s.index('How many: One club, and a card for each reader.') < s.index('Ask the person who runs it') and 'What to expect' not in s, f'{tag}: by when, who, how many, and then the steps', s)
        b.press(whole); s = box(); ok(s.index('What to say') < s.index('What to expect Some will say no.') < s.index('Done when') and s.count('Who to ask:') == 1, f'{tag}: what to expect comes after what to say', s); ok(not pg.evaluate(WIDER), f'{tag}: nothing past the edge')
        b.press('[data-do=planhow][data-a=G1]'); b.stage(1); b.press('[data-do=planhow][data-a=R1]'); b.press(whole); s = box(); ok('Who to ask: Everybody you met this month.' in s and 'How many: Ten guests' in s and 'What to expect' not in s, f'{tag}: an idea with nothing to expect has no empty line', s)
    l = b.pg.evaluate("import('./nextup2/plan-sample.js').then(async m => { const x = Object.values(m).find(v => v?.ideas || typeof v === 'function') , p = typeof x === 'function' ? await x() : x; return p.ideas.filter(i => !i.how.who || !i.how.many || !i.how.when).map(i => i.id).concat([p.ideas.length]); })"); ok(len(l) == 1 and l[0] > 30, 'who to ask: every sample says who, how many and by when', l); b.done('who to ask')
    t = Live(p, Tables(marked=True)); t.press('#v-plan [data-do=planhow][data-a=G1]', 300); t.press('#pl-how [data-do=planwhole]', 300); s = t.text('#pl-how'); ok('What to say' in s and 'Who to ask' not in s and 'How many' not in s, 'who to ask: an idea on the real list that has none of it shows no empty line', s); t.done('who to ask, live')

@test
def signed_out(p):
    """the sign-in page takes the line about what was just done away, and what watches its height may still be called after that: here it always is, as a newer browser does now and then (very likely what made sign_in in nextup2_more.py red now and then, 24 December; not proven)"""
    for w, h in (WIDE, PHONE):
        b = p.chromium.launch(); c = b.new_context(viewport={'width': w, 'height': h}); L.install(c, me_email='nate@example.test'); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script("localStorage.clear(); window.watching = []; window.ResizeObserver = class extends ResizeObserver { constructor(f) { super(f); window.watching.push(f); } };")
        pg.goto(BASE + '/nextup2.html', wait_until='load'); pg.wait_for_selector('input[type=email]', timeout=20000); pg.wait_for_timeout(300)
        n = pg.evaluate("() => { for (const f of window.watching) setTimeout(() => f([]), 0); return [window.watching.length, !!document.querySelector('#undo')]; }"); pg.wait_for_timeout(300)
        ok(n[0] > 0 and not n[1], f'signed out {w}: it is watched, and the line is gone', n); ok(not errs, f'signed out {w}: no script error', errs); ok(pg.locator('input[type=email]').is_visible(), f'signed out {w}: the page to sign in stands'); b.close()

@test
def headings(p):
    """a long list stands under headings that open one at a time; an idea with no heading, as on the real list today, stands as before"""
    b = B(p); M_ = '#v-plan [data-do=planmore]'; H = '#v-plan [data-do=plangroup]'; six = [f'G{n}' for n in range(1, 7)]
    for size in ((1366, 768), PHONE, (320, 568)):
        pg = b.open(size); tag = f'headings {size[0]}'; heads = lambda: [re.sub(r'\s+', ' ', x).strip() for x in pg.locator('#v-plan .pl-group').all_inner_texts()]; at = lambda n: pg.locator(H).nth(n)
        ok(not heads() and b.ids() == six and b.text(M_) == 'See 8 more', f'{tag}: none before the rest is asked for', [heads(), b.text(M_)])
        b.press(M_); ok(b.ids() == six + ['G7', 'G8'] and heads() == ['Groups that meet every week 3 ideas', 'Out and about 3 ideas'], f'{tag}: two more, and two closed headings', [b.ids(), heads()])
        at(0).scroll_into_view_if_needed(); y = at(0).bounding_box(); at(0).click(); pg.wait_for_timeout(300); z = at(0).bounding_box()
        ok(b.ids() == six + ['G7', 'G8', 'G9', 'G10', 'G11'] and abs(y['y'] - z['y']) < 2 and y['height'] >= 44 and at(0).get_attribute('aria-expanded') == 'true' and pg.evaluate("document.activeElement.dataset.do") == 'plangroup', f'{tag}: one opens in its place, under the finger', [b.ids(), y, z])
        at(1).click(); pg.wait_for_timeout(300); b.pick('G13'); at(1).click(); pg.wait_for_timeout(300); ok(b.ids()[-1] == 'G13' and 'G12' not in b.ids() and b.pressed('G13'), f'{tag}: closed again, what is picked under it stays in sight', b.ids())
        b.press(M_); ok(b.ids() == six + ['G13'] and not heads() and b.text(M_) == 'See 7 more', f'{tag}: Show fewer leaves the six and the pick', [b.ids(), heads(), b.text(M_)])
        b.press(M_); ok(b.ids() == six + ['G7', 'G8', 'G13'] and at(0).get_attribute('aria-expanded') == 'false', f'{tag}: asked for again, the headings are closed', b.ids())
        i = write_own(b, 'Talk with my aunties'); ok(heads()[-1] == 'My own ideas' and b.ids()[-1] == i, f'{tag}: an own idea does not read as part of the last heading', [heads(), b.ids()])
        b.stage(2); b.press(M_); ok(not heads() and len(b.ids()) == 8, f'{tag}: a stage without headings is as it was', heads()); ok(not pg.evaluate(WIDER), f'{tag}: nothing past the edge')
    b.done('headings')

@test
def more_count(p):
    """R2-5: "See 2 more" says how many are hidden, and no more"""
    b = B(p); M_ = '#v-plan [data-do=planmore]'
    for size in ((1366, 768), PHONE):
        b.open(size); b.stage(2); tag = f'more count {size[0]}'; b.press(M_); b.pick('E7'); b.press(M_); ok(b.text(M_) == 'See 1 more' and b.ids()[-1] == 'E7', f'{tag}: one of the two is picked, one is hidden', b.text(M_)); b.press(M_); ok(len(b.ids()) == 8 and b.text(M_) == 'Show fewer', f'{tag}: and it shows', b.ids())
        b.pick('E8'); ok(not b.pg.locator(M_).count() and len(b.ids()) == 8, f'{tag}: both picked: there is nothing to hide or show', b.text(M_)); b.pick('E8'); ok(b.text(M_) == 'Show fewer' and len(b.ids()) == 8, f'{tag}: one taken out stays where it is'); b.press(M_); ok(b.text(M_) == 'See 1 more', f'{tag}: until it is asked away', b.text(M_))
    b.done('more count')

@test
def undo_seen(p):
    """R2-6: what Undo brings back can be seen"""
    b = B(p); SEEN = "i => { const r = [...document.querySelectorAll('#v-plan .pl-row')].find(x => x.dataset.id === i)?.getBoundingClientRect(), c = document.querySelector(innerWidth < 1000 ? '#v-plan .pl' : '#v-plan .pl-list').getBoundingClientRect(); return !!r && r.top >= c.top - 1 && r.bottom <= Math.min(c.bottom, innerHeight) + 1; }"
    for size in ((1366, 650), PHONE):
        pg = b.open(size); tag = f'undo seen {size[0]}'; [write_own(b, f'My idea number {n}') for n in range(1, 4)]; i = next(r['id'] for r in b.rows() if r['own_title'] == 'My idea number 3'); b.pick(i, 200); b.press(f'#v-plan [data-do=planforget][data-a="{i}"]', 300); pg.evaluate("() => document.querySelectorAll('#v-plan .pl, #v-plan .pl-list').forEach(x => { x.scrollTop = 0; })")
        b.press('#undo [data-do=undo]', 700); ok(pg.evaluate(SEEN, i) and b.focus() == f'BUTTON planpick {i}', f'{tag}: a deleted idea is back, in sight, with the keyboard on it', b.focus())
        b.press(f'#v-plan [data-do=planforget][data-a="{i}"]', 300); b.stage(1); b.press('#undo [data-do=undo]', 700); ok(pg.evaluate(SEEN, i) and b.text('#v-plan h1') == 'Get new sign-ups', f'{tag}: from another stage, in its own', b.text('#v-plan h1'))
    b.done('undo seen')

@test
def same_goals(p):
    """R2-7: a goal is called the same on the page, on paper and in the copied text"""
    b = B(p); pg = b.open(WIDE); b.pick('G1'); page = pg.eval_on_selector_all('#v-plan .pl-rail .pl-goals li', "l => l.map(x => { const s = x.querySelector('span').cloneNode(true); s.querySelector('.sr')?.remove(); return s.textContent; })"); paper = pg.eval_on_selector_all('#pl-paper .pl-five b', 'l => l.map(x => x.textContent)')
    pg.evaluate("() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__copied = t; } } }); }"); b.press('#v-plan [data-do=plansee] >> visible=true', 500); chips = pg.eval_on_selector_all('#leaf .pl-chips b', 'l => l.map(x => x.textContent)'); b.press('#leaf [data-do=plancopy]', 300); t = pg.evaluate('window.__copied'); text = re.findall(r'^- (.+): (?:\d+ picks?|nothing yet)$', t, re.M)
    ok(len(page) == 5 and page == paper == chips == text, 'same goals: page, panel, paper and text', [page, paper, chips, text]); b.done('same goals')

# ---------- what the third round found (24 Dec 2026) ----------
ON_TOP = "s => { const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length); if (!e) return 'none'; const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e.contains(t) ? '' : `${Math.round(r.top)} under ${t && (t.id || t.className || t.tagName)}`; }"
@test
def clear_seen(p):
    """R3-1: right after Clear, the way back can be seen, whatever page it was cleared from"""
    b = B(p)
    for size in ((360, 740), PHONE, (320, 568), (1366, 768), (1024, 768)):
        for at in (0, 1, 2, 3):
            pg = b.open(size); five(b); tag = f'clear seen {size[0]}, page {at + 1}'
            if at == 3: b.stage(2); b.next()
            elif at: b.stage(at)
            b.press('#v-plan [data-do=planclear]', 400); x = pg.evaluate(ON_TOP, BACK); ok(not x and b.focus().startswith('BUTTON undo'), f'{tag}: it can be seen and pressed, beside Undo', [x, b.focus()]); b.press(BACK, 300); ok(len(out(b)) == 5, f'{tag}: and it works', [x[0] for x in out(b)])
    b.done('clear seen')

FIX = '#v-plan #pl-fix'
@test
def reword(p):
    """R3-2: an idea of their own can be worded anew, with its number and its goal"""
    b = B(p)
    for size in ((1366, 768), PHONE, (320, 640)):
        pg = b.open(size); tag = f'reword {size[0]}'; b.pick('G1'); i = write_own(b, 'Talk with my anties', 'one a week'); edit = f'#v-plan [data-do=planedit][data-a="{i}"]'; ok(pg.locator('#v-plan .pl-row [data-do=planedit]').count() == 1 and b.text(edit) == 'Edit', f'{tag}: Edit stands at an idea of their own, and at no other')
        b.press(edit, 250); ok(pg.input_value(FIX) == 'Talk with my anties' and b.focus().startswith('INPUT pl-fix') and not pg.evaluate(WIDER), f'{tag}: its words are in a box', [pg.input_value(FIX), b.focus()]); small = pg.eval_on_selector_all('#v-plan .pl-fix :is(input,select,button)', 'l => l.map(e => e.getBoundingClientRect()).filter(r => r.height < 43.5 || r.width < 43.5).length'); ok(not small, f'{tag}: each part a thumb’s height', small)
        n = len(b.rows()); pg.keyboard.press('Escape'); pg.wait_for_timeout(200); ok(not pg.locator(FIX).count() and b.focus() == f'BUTTON planedit {i}' and b.pressed(i), f'{tag}: Escape leaves it as it was', b.focus()); b.press(edit, 200); pg.fill(FIX, 'Something else'); b.press('#v-plan .pl-fix .link', 200); ok(len(b.rows()) == n and 'anties' in b.text(f'[data-id="{i}"]'), f'{tag}: so does Cancel', b.text(f'[data-id="{i}"]'))
        b.press(edit, 200); ok(pg.input_value(FIX) == 'Talk with my anties', f'{tag}: opened again, it is what is saved'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200); ok(len(b.rows()) == n and not pg.locator(FIX).count(), f'{tag}: nothing changed, nothing is written'); b.press(edit, 200); pg.fill(FIX, '  '); pg.keyboard.press('Enter'); pg.wait_for_timeout(200); ok(pg.locator(FIX).count() == 1 and b.pressed('G1'), f'{tag}: an idea without words is not saved')
        pg.fill(FIX, 'Talk with my <b>aunties</b>'); pg.select_option('#pl-fixg', 'leaders'); b.press('#v-plan .pl-fix .btn', 400); r = [x for x in b.rows() if x['own_title'] and not x['removed_at']]; ok(len(r) == 1 and r[0]['own_title'] == 'Talk with my <b>aunties</b>' and r[0]['amount'] == 'one a week' and r[0]['own_builds'] == 'leaders' and r[0]['month'] == '2026-04-01', f'{tag}: saved, with its number and the goal it was given', r)
        k = r[0]['id']; ok(b.num(k).input_value() == 'one a week' and b.pressed(k) and 'anties' not in b.text('#v-plan .pl-list') and 'Builds: leaders' in b.text(f'[data-id="{k}"]') and '<b>aunties</b>' in b.text('#v-plan .pl-side'), f'{tag}: on the page there is the new one only', b.text(f'[data-id="{k}"]')); ok(b.focus() == f'BUTTON planedit {k}' and not pg.evaluate(ON_TOP, f'#v-plan [data-do=planedit][data-a="{k}"]'), f'{tag}: in sight, with the keyboard on it', b.focus())
        b.reload(); ok(b.pressed(k) and 'anties' not in b.text('#v-plan .pl-list'), f'{tag}: and after a reload'); b.press('#v-plan [data-do=planclear]', 300); b.press(BACK, 300); ok(sorted(x for x, _ in out(b)) == ['G1', 'Talk with my <b>aunties</b>'], f'{tag}: cleared and brought back, the old words do not come back', out(b))
        b.press(f'#v-plan [data-do=planedit][data-a="{k}"]', 200); b.stage(1); b.stage(0); ok(not pg.locator(FIX).count(), f'{tag}: another stage closes the box')
    b.done('reword')

@test
def undo_line(p):
    """R3-3: the line that says an idea is deleted names it, so that it is not taken for the next one that is added; and its Undo stays"""
    b = B(p)
    for size in ((1366, 768), PHONE):
        pg = b.open(size); tag = f'undo line {size[0]}'; i = write_own(b, 'Talk with my anties'); b.pick(i, 200); b.press(f'#v-plan [data-do=planforget][data-a="{i}"]', 300); ok('“Talk with my anties” is deleted' in b.text('#undo') and pg.locator('#undo').is_visible(), f'{tag}: deleted, by its words', b.text('#undo')); k = write_own(b, 'Talk with my aunties'); ok('“Talk with my anties” is deleted Undo' in b.text('#undo'), f'{tag}: a new one is added: the line is still about the old one', b.text('#undo')); b.press('#undo [data-do=undo]', 500)
        t = [r['own_title'] for r in b.rows() if r['removed_at'] is None or r['removed_at'] > '2001']; ok(sorted(t) == ['Talk with my anties', 'Talk with my aunties'], f'{tag}: Undo brings the old one back, and leaves the new one', t); w = 'A very long idea of my own about the neighbors down the road and across the stream, too'; k = write_own(b, w); b.pick(k, 200); b.press(f'#v-plan [data-do=planforget][data-a="{k}"]', 300); ok('…” is deleted' in b.text('#undo') and not pg.evaluate(WIDER) and not pg.evaluate(ON_TOP, '#undo [data-do=undo]'), f'{tag}: a long one is cut short, and fits', b.text('#undo'))
    b.done('undo line')

@test
def goals_add_up(p):
    """R3-5: a pick that names no goal is said beside the goals: on the finish, in the panel, on paper and in the text"""
    b = B(p)
    for size in ((1366, 768), PHONE):
        pg = b.open(size); tag = f'goals add up {size[0]}'; [b.pick(i) for i in ('G1', 'G2', 'G4')]; [b.next() for _ in range(3)]; ok('Other' not in b.text('#v-plan .pl-chips'), f'{tag}: every pick has a goal: nothing more is said', b.text('#v-plan .pl-chips')); b.stage(0); write_own(b, 'Talk with my aunties'); pg.wait_for_timeout(900); [b.next() for _ in range(3)]
        add = lambda s: sum(int(x) for x in re.findall(r'(\d+) picks?', s)); s = b.text('#v-plan .pl-chips'); ok('Other 1 pick' in s and add(s) == 4, f'{tag}: the finish: four picks add up to four', s); s = ' '.join(pg.eval_on_selector_all('#pl-paper .pl-five div', 'l => l.map(x => [...x.children].map(y => y.textContent).join(" "))')); ok('Other 1 pick' in s and add(s) == 4, f'{tag}: the paper', s)
        b.press('#v-plan .pl-foot [data-do=plansee]', 500); s = b.text('#leaf .pl-chips'); ok('Other 1 pick' in s and add(s) == 4 and not pg.evaluate(WIDER_LEAF), f'{tag}: the panel', s); pg.evaluate("() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__copied = t; } } }); }"); b.press('#leaf [data-do=plancopy]', 300); s = pg.evaluate('window.__copied'); ok(s.endswith('- Other: 1 pick') and add(s.split('The goals this builds:')[1]) == 4, f'{tag}: the text', s[-200:])
    b.done('goals add up')

@test
def readers(p):
    """R3-6: who can read the plan, by name, from the first page on"""
    b = B(p); WHO = 'Nate, an admin, can read your plan, to help you.'
    for size in (WIDE, PHONE):
        b.open(size); tag = f'readers {size[0]}'
        for i in range(3): b.stage(i); ok(b.text('#v-plan .pl-side').count(WHO) == 1 and 'In this practice copy nobody else can' in b.text('#v-plan .pl-side'), f'{tag}: said beside stage {i + 1}', b.text('#v-plan .pl-side')[-120:])
        b.stage(0); b.pick('G1'); [b.next() for _ in range(3)]; ok(WHO in b.text('#v-plan .pl-lead') and WHO not in b.text('#v-plan .pl-side'), f'{tag}: and once at the end', b.text('#v-plan .pl-lead')); b.open(size, 'NT'); ok('can read your plan' not in b.text('#v-plan'), f'{tag}: the only admin is not told of themselves')
    b.done('readers')

# ---------- what the fourth round found (24 Dec 2026) ----------
ON_PAPER = "() => [...document.body.children].filter(e => !/^(SCRIPT|STYLE)$/.test(e.tagName) && getComputedStyle(e).display !== 'none').map(e => [e.id, e.innerText.replace(/\\s+/g, ' ').trim()])"
def on_paper(pg):
    """what the browser's own Print gives: the parts of the page that are on it, and how many sheets"""
    pg.emulate_media(media='print'); l = pg.evaluate(ON_PAPER); pg.emulate_media(media='null'); pdf = pg.pdf(format='Letter', print_background=True); return l, len(re.findall(rb'/Type\s*/Page\b', pdf))
def one(l, id, *words): return len(l) == 1 and l[0][0] == id and all(w in l[0][1] for w in words)
@test
def paper_theirs(p):
    """R4-1: with a coordinator's plan open, Print gives that plan, whichever way it was opened; with the list open, the list; and never the admin's own"""
    b = B(p)
    for size in (WIDE, (1366, 768), PHONE):
        for way in ('My Plan', 'My Plan with a pick', 'More'):
            tag = f'paper theirs {size[0]}, from {way}'
            if way == 'More': pg = b.open(size, 'NT', '#next-up'); before = on_paper(pg)[0]; b.press('#me', 600); b.press('#leaf [data-do=moreplans]', 700)
            else:
                pg = b.open(size, 'NT')
                if way != 'My Plan': b.pick('G3')
                b.press('#v-plan [data-do=readplans]', 700)
            l, n = on_paper(pg); ok(one(l, 'pl-read', 'Coordinators’ April plans 2026', 'Coordinator 4') and n == 1, f'{tag}: the list, on one page', [l, n]); ok('Nate' not in l[0][1] and 'Nothing picked here yet' not in l[0][1] and not re.search(r'\d+ (of|picks?|stages?)|%', l[0][1]), f'{tag}: nothing of the admin’s own on it, and no count', l)
            row = pg.locator('#leaf .p-row').filter(has=pg.locator('.pl-in .on')).first; who = row.locator('.p-name').inner_text(); row.click(); pg.wait_for_timeout(500); seen = pg.eval_on_selector_all('#leaf .pl-lines b:not(.pl-said)', 'l => l.map(x => x.textContent.replace(/\\s+/g, " "))'); amounts = pg.eval_on_selector_all('#leaf .pl-said', 'l => l.map(x => x.textContent)')
            l, n = on_paper(pg); ok(seen and one(l, 'pl-read', f'{who}’s April plan 2026', 'The one must-do', *seen, *amounts) and n == 1, f'{tag}: one plan is that person’s sheet, with their name and every pick', [who, seen, l, n]); ok('Nate' not in l[0][1] and ('Sign people up at a craft fair' in seen or 'Sign people up at a craft fair' not in l[0][1]), f'{tag}: and not the admin’s', l)
            b.press('#leaf [data-do=plansmonth][data-a="1"]', 300); l, n = on_paper(pg); ok(one(l, 'pl-read', f'{who}’s May plan 2026', 'No picks yet.') and n == 1, f'{tag}: another month, that month', [l, n])
            b.press('#leaf [data-do=back]', 500); l, n = on_paper(pg); ok(one(l, 'pl-read', 'Coordinators’ April plans'), f'{tag}: Back, and it is the list again', l)
            b.press('#leaf [data-do=close]', 600); l, n = on_paper(pg); ok(l == before if way == 'More' else one(l, 'pl-paper', 'Nate’s April plan', *(['Sign people up at a craft fair'] if way != 'My Plan' else [])) and n == 1, f'{tag}: closed, it is the page behind it, as before', [l, n])
    # a very full month of theirs stays on one page
    pg = b.open((1366, 768)); listed = [f'{k}{n}' for k in 'GRE' for n in range(1, 9)]; set_rows(b, [a_row(i, idea=x, amount='about forty of them every other week ok?') for i, x in enumerate(listed[:19])] + [a_row(40 + i, stage=k, title=('A long idea of my own for the neighbors down the road and across the stream, too, number ' + str(i))[:90], amount='n' * 40) for i, k in enumerate('gre')])
    pg.goto(BASE + '/nextup2.html?demo=1&as=NT#plan', wait_until='load'); b.ready(); b.press('#v-plan [data-do=readplans]', 700); pg.emulate_media(media='print'); x = pg.evaluate("() => new Set([...document.querySelectorAll('#pl-read li')].map(e => Math.round(e.getBoundingClientRect().left))).size"); pg.emulate_media(media='null'); ok(x == 1, 'paper theirs: the list is one under the other', x)
    pg.locator('#leaf .p-row').first.click(); pg.wait_for_timeout(500); l, n = on_paper(pg); ok(one(l, 'pl-read', 'Coordinator’s April plan') and n == 1 and pg.locator('#pl-read li').count() == 22, 'paper theirs: twenty-two picks with long words are one page', [n, pg.locator('#pl-read li').count()])
    b.done('paper theirs')

@test
def small_four(p):
    """R4-2 to R4-5"""
    b = B(p); line = lambda: b.text('#undo') if b.pg.locator('#undo').is_visible() else ''
    for size in ((1366, 768), PHONE, (320, 640)):
        pg = b.open(size); tag = f'small four {size[0]}'; i = write_own(b, 'Talk with my aunties', 'two a month'); b.press(f'[data-do=planedit][data-a="{i}"]', 200); pg.select_option('#pl-fixg', 'leaders'); b.press('#v-plan .pl-fix .btn', 400); i = next(r['id'] for r in b.rows() if r['own_title'] and not r['removed_at'])
        b.pick(i, 300); s = b.text(f'#v-plan [data-id="{i}"]'); ok('Builds: leaders. Two a month' in s and not pg.evaluate(WIDER), f'{tag}: R4-3: taken out, it keeps its goal and its number in sight', s); ok('Taken out: ' in line(), f'{tag}: with Undo', line()); b.pick(i, 300); ok(not line() and b.pressed(i) and b.num(i).input_value() == 'two a month', f'{tag}: R4-4: put back by hand, the message goes', line()); pg.locator('#v-plan h1').first.click(); pg.keyboard.press('Control+z'); pg.wait_for_timeout(300); ok(b.pressed(i) and line() in ('', 'There is nothing to take back'), f'{tag}: and the keyboard’s Undo has nothing left of it', line())
        b.pick('G1'); b.pick('G2'); b.pick('G2', 300); b.pick('G1', 300); b.pick('G2', 300); ok('Taken out: Speak at a library book club' in line(), f'{tag}: another one’s message stays, and says whose it is', line()); b.press('#undo [data-do=undo]', 500); ok(b.pressed('G1') and b.pressed('G2'), f'{tag}: and its Undo works', b.rows())
        b.press('#v-plan [data-do=planclear]', 400); b.press(BACK, 400); ok('Your 3 picks are back' in line(), f'{tag}: a month is back', line()); b.press('#v-plan [data-do=planmonth][data-a="1"]', 300); ok(not line(), f'{tag}: R4-4: the message does not come along to the next month', line()); b.press('#v-plan [data-do=planmonth][data-a="-1"]', 300)
        b.press('#v-plan [data-do=planclear]', 400); b.pick('G1', 300); ok('April is cleared' in line(), f'{tag}: a cleared month with one of three put back keeps its Undo', line()); b.press('#undo [data-do=undo]', 500); ok(len(out(b)) == 3, f'{tag}: which brings the rest', out(b))
        s = b.text('#v-plan .pl-readers'); ok(s == 'When this is real, Nate, an admin, can read your plan, to help you. In this practice copy nobody else can.', f'{tag}: R4-2: what the practice copy says of itself is the same everywhere', s)
    for size in (PHONE, (320, 640), (1366, 768), (1024, 700), (740, 360)):
        pg = b.open(size, 'NT'); tag = f'small four {size[0]}'; x = pg.evaluate(ON_TOP, '#v-plan [data-do=readplans]'); ok(not x and pg.locator('#v-plan [data-do=readplans]').count() == 1 and not pg.evaluate(WIDER), f'{tag}: R4-5: the link to the coordinators’ plans is in sight when the page opens', x)
        if size == (740, 360): x = [round(pg.locator(s).first.bounding_box()['y']) for s in ('#v-plan .pl-month', '#v-plan [data-do=readplans]')]; ok(abs(x[0] - x[1]) < 6, f'{tag}: on a phone held sideways, beside the month', x)
    b.done('small four')

# ---------- what the fifth round found (24 Dec 2026) ----------
SCROLLED = "() => { const e = document.querySelector('#leaf .leaf-body'); return [Math.round(e.scrollTop), Math.round(e.scrollHeight - e.clientHeight)]; }"
# what in the panel lies under the message, as far as it can be seen at all; and whether the way back in the message can be pressed
COVERED = """() => { const u = document.querySelector('#undo'); if (u.hidden) return ['no message']; const m = u.getBoundingClientRect(), f = document.querySelector('#leaf'), b = { top: document.querySelector('#leaf .leaf-body').getBoundingClientRect().top, bottom: Math.min(document.querySelector('#leaf .leaf-body').getBoundingClientRect().bottom, f.getBoundingClientRect().top + f.clientTop + f.clientHeight) };
  const l = [...document.querySelectorAll('#leaf .leaf-body :is(button, input, textarea, li b, li span)')].filter(e => { const r = e.getBoundingClientRect(), foot = Math.min(r.bottom, b.bottom, innerHeight), top = Math.max(r.top, b.top); return foot > top + 1 && foot > m.top + 1 && top < m.bottom - 1 && r.right > m.left && r.left < m.right; }).map(e => e.getAttribute('aria-label') || e.textContent);
  const o = u.querySelector('button'), r = o.getBoundingClientRect(); if (!o.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) l.push('Undo cannot be pressed'); if (m.bottom > innerHeight + 1) l.push('below the edge'); return l; }"""
@test
def panel_keys(p):
    """R5-1: a panel of My Plan scrolls from the keyboard as soon as it is open"""
    b = B(p)
    for size, who in (((1366, 768), 'NT'), ((1366, 768), 'CC'), ((1024, 600), 'NT')):
        pg = b.open(size, who); tag = f'panel keys {size[0]}, {who}'; key = lambda k: (pg.keyboard.press(k), pg.wait_for_timeout(120), pg.evaluate(SCROLLED)[0])[2]
        if who == 'CC': [b.pick(i) for i in ('G1', 'G2', 'G3', 'G4', 'G5', 'G6')]; b.press('#v-plan [data-do=plansee]:visible', 600)
        else: b.press('#v-plan [data-do=readplans]', 600); pg.locator('#leaf .p-row', has_text='Coordinator 12').click(); pg.wait_for_timeout(500)
        end = pg.evaluate(SCROLLED)[1]; ok(end > 60 and 'leaf-title' in b.focus(), f'{tag}: longer than the panel, with the keyboard on its heading', [end, b.focus()])
        x = [key(k) for k in ('ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space', 'Shift+Space', 'End', 'Home')]; ok(0 < x[0] <= 60 and x[1] == 0 and x[2] > x[0] and x[3] == 0 and x[4] == x[2] and x[5] == 0 and x[6] >= end - 1 and x[7] == 0, f'{tag}: Down, Up, Page Down, Page Up, Space, Shift and Space, End and Home', x)
        ok('leaf-title' in b.focus(), f'{tag}: and the keyboard stays where it was', b.focus()); pg.keyboard.press('Tab'); f = b.focus(); ok(f.startswith('BUTTON') and 'close' not in f, f'{tag}: Tab goes on into the panel', f); key('End'); pg.wait_for_timeout(700); x = pg.evaluate(SCROLLED)[0]; ok(x >= end - 1, f'{tag}: from there as before', x)
        pg.locator('#leaf [data-do=close]').focus(); pg.keyboard.press('Space'); pg.wait_for_timeout(600); ok(not pg.locator('#leaf').is_visible(), f'{tag}: Space on Close is Close')
    b.done('panel keys')

@test
def panel_message(p):
    """R5-2: in See my plan, the line about what was just done never lies on a row"""
    b = B(p); six = ('G1', 'G2', 'G3', 'G4', 'G5', 'G6')
    for size in ((1280, 640), (1366, 768), PHONE, (320, 640), (740, 360)):
        pg = b.open(size); tag = f'panel message {size[0]}'; [b.pick(i) for i in six]; b.stage(1); [b.pick(i) for i in ('R1', 'R2')]; b.press('#v-plan [data-do=plansee]:visible', 600); tall = pg.evaluate("() => document.querySelector('#leaf .leaf-body').clientHeight"); bad = []; lost = []
        for n in (5, 3, 1, 0, 1):      # the rows from the last one in sight to the first
            pg.locator('#leaf .pl-x').nth(n).click(); pg.wait_for_timeout(300); bad += pg.evaluate(COVERED); x = pg.evaluate(ON_TOP, '#leaf .pl-x:focus'); lost += [x] if x else []
        ok(not bad, f'{tag}: nothing in the panel is under it, and its Undo can be pressed', bad); ok(not lost, f'{tag}: the next remove button is in sight, with the keyboard on it', lost); ok(not pg.evaluate(WIDER_LEAF), f'{tag}: nothing runs over the side')
        b.press('#undo [data-do=undo]', 500); ok(pg.locator('#leaf .pl-x').count() == 4, f'{tag}: Undo brings the last one back', pg.locator('#leaf .pl-x').count()); pg.evaluate("document.querySelector('#undo').hidden = true"); x = pg.evaluate("() => document.querySelector('#leaf .leaf-body').clientHeight"); ok(x == tall, f'{tag}: without a message the list has the whole panel again', [tall, x])
        # a long line, and a very long one: each takes the room it needs. When it goes, nothing moves, not even at the end of the list
        for words in ('Speak at a library book club: this is the newer number, from your other device. Here it was “2 a month”.', 'A long idea of my own for the neighbors down the road and across the stream, too, number 1: this is the newer number, from your other device. Here it was “about forty of them every other week ok?”.'):
            pg.evaluate("w => window.__nextup.APP.tell(w)", words); pg.wait_for_timeout(300); x = pg.evaluate(COVERED); pg.evaluate("() => { const e = document.querySelector('#leaf .leaf-body'); e.scrollTop = e.scrollHeight; }"); pg.wait_for_timeout(100); x += pg.evaluate(COVERED); ok(not x, f'{tag}: nor under a line of {len(words)} letters', x)
            last = "() => Math.round([...document.querySelectorAll('#leaf .pl-x')].pop().getBoundingClientRect().top)"; y = pg.evaluate(last); pg.evaluate("document.querySelector('#undo').hidden = true"); pg.wait_for_timeout(200); z = pg.evaluate(last); ok(y == z, f'{tag}: when it goes, the last row stays where it was', [y, z])
        # a number is typed while the line is still there: on a phone the whole panel scrolls then
        if size[0] < 1000: pg.evaluate("() => { document.querySelector('#leaf .leaf-body').scrollTop = 0; }"); pg.locator('#leaf .pl-x').nth(1).click(); pg.wait_for_timeout(300); pg.locator('#leaf input.pl-n').first.click(); pg.wait_for_timeout(500); x = pg.evaluate(COVERED); ok(pg.evaluate("document.documentElement.classList.contains('typing')") and not x, f'{tag}: nor while a number is typed', x)
    b.done('panel message')

@test
def print_button(p):
    """R5-4: a coordinator's plan has a Print button, for a tablet; it prints that plan and not the admin's. R5-5: the goals' marks do not look like something to press"""
    b = B(p); count = "() => { window.__printed = []; window.print = () => window.__printed.push([...document.body.children].filter(e => e.id === 'pl-read').map(e => e.querySelector('h1').innerText || e.querySelector('h1').textContent).join()); }"
    for size in ((1366, 768), (820, 1180), PHONE):
        pg = b.open(size, 'NT'); tag = f'print button {size[0]}'; b.pick('G3'); pg.evaluate(count); b.press('#v-plan [data-do=readplans]', 600); ok(not pg.locator('#leaf [data-do=planprint]').count(), f'{tag}: the list has none'); pg.locator('#leaf .p-row', has_text='Coordinator 4').click(); pg.wait_for_timeout(500); x = pg.evaluate(ON_TOP, '#leaf [data-do=planprint]'); ok(not x, f'{tag}: in sight when the plan opens', x)
        b.press('#leaf [data-do=planprint]', 300); x = pg.evaluate('window.__printed'); l, n = on_paper(pg); ok(len(x) == 1 and x[0].startswith('Coordinator 4’s April plan') and one(l, 'pl-read', 'Coordinator 4’s April plan 2026') and n == 1, f'{tag}: pressed, that plan is printed, once', [x, l, n]); ok(not pg.evaluate(WIDER_LEAF), f'{tag}: nothing runs over the side')
        b.press('#leaf [data-do=back]', 500); pg.locator('#leaf .p-row', has_text='Coordinator 3').click(); pg.wait_for_timeout(500); ok(not pg.locator('#leaf [data-do=planprint]').count(), f'{tag}: a month with nothing in it has none'); b.press('#leaf [data-do=close]', 600)
        x = pg.evaluate("() => [...document.querySelectorAll('#v-plan .pl-goals i')].filter(e => getComputedStyle(e).boxShadow !== 'none').length"); ok(not x, f'{tag}: R5-5: the goals’ marks are dots, not rings', x)
    b.done('print button')

# ---------- the real tracker's path ----------
MADE = [{'id': f'{k.upper()}{n}', 'stage': k, 'sort': n, 'front': n <= 6, 'title': f'Made-up idea {k}{n}', 'short': f'For the test, {k}{n}.', 'builds': b, 'active': True,
         'how': {'time': '1 hour', 'when': 'Any day', 'bring': 'A pen', 'steps': ['One.', 'Two.'], 'say': 'Aloha.', 'done': 'It is done.', 'deep': []}} for k, b in (('g', 'sign-ups'), ('r', 'leaders'), ('e', 'testifiers')) for n in range(1, 8)]
def year_of(y, n): return {'year': y, 'must_title': 'Say aloha', 'must_line': f'As in {y}.', 'goals': [{'key': k, 'name': k.capitalize(), 'short': f'{n} {k}', 'full': f'{n} {k} in {y}' + (' (on Oʻahu, a third)' if k == 'leaders' else '')} for k in ('sign-ups', 'testifiers', 'leaders')]}
MAY_ADD, MAY_CHANGE = {'id', 'advocate_id', 'month', 'idea_id', 'own_stage', 'own_title', 'own_builds', 'amount', 'removed_at'}, {'amount', 'removed_at'}

class Tables:
    """plan_picks as migration 211 has it: who may write which column, whose row it is, and one row an idea a month. sent: every write that arrived; wrong: a word for the next one"""
    def __init__(self, marked=True, admin=True, picks=(), years=None, ideas=None): self.marked, self.admin, self.picks, self.years, self.ideas, self.sent, self.wrong, self.asked = marked, admin, list(picks), years or [year_of(2026, 9), year_of(2027, 10)], MADE if ideas is None else ideas, [], None, []; self.reads, self.writes = None, None      # a list here holds the answers back until let_go()
    def setup(self, rec):
        rec.me.update(is_admin=self.admin); [a.update(has_plan=False) for a in rec.data['advocates']]; rec.me['has_plan'] = self.marked; self.me, self.rec = rec.me['id'], rec
        rec.data['plan_ideas'], rec.data['plan_years'] = [dict(i) for i in self.ideas], [dict(y) for y in self.years]; rec.data['plan_picks'] = self.rows = [self.row(**k) for k in self.picks]
    def row(self, idea=None, month='2026-04-01', who=None, **k): return {'id': str(uuid.uuid4()), 'advocate_id': who or self.me, 'month': month, 'idea_id': idea, 'own_stage': None, 'own_title': None, 'own_builds': None, 'amount': '', 'removed_at': None, 'created_at': '2026-03-01T00:00:00+00:00', 'updated_at': '2026-03-01T00:00:00+00:00', **k}
    theirs = False      # whether the test turns on what is still off on the real tracker
    def before(self, pg):
        def on(route): r = route.fetch(); s = r.text(); assert 'theirPlans: DEMO' in s; route.fulfill(response=r, body=s.replace('theirPlans: DEMO', 'theirPlans: true'))
        if self.theirs: pg.route('**/nextup2/can.js', on)
        pg.on('request', lambda r: self.asked.append(r.url) if 'plan-sample' in r.url else None); pg.route('**/rest/v1/plan_picks*', self.answer)
    def find(self, idea, month='2026-04-01'): return [r for r in self.rows if r['idea_id'] == idea and r['month'] == month and r['advocate_id'] == self.me]
    def answer(self, route):
        q = route.request
        if q.method == 'GET' and self.reads is not None: return self.reads.append((route, 200, json.dumps([r for r in self.rows if r['advocate_id'] == self.me])))
        if q.method in ('GET', 'HEAD', 'OPTIONS'): return route.fallback()
        def say(st, x): return route.fulfill(status=st, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(x))
        def no(st, code, m): return say(st, {'code': code, 'message': m, 'details': None, 'hint': None})
        from urllib.parse import urlparse, parse_qs
        b, f = json.loads(q.post_data), {k: v[0][3:] for k, v in parse_qs(urlparse(q.url).query).items() if k != 'select'}; self.sent.append((q.method, b, f)); wrong, self.wrong = self.wrong, None
        if wrong == '500': return no(500, 'XX000', 'no answer')
        if wrong == 'signed out': return no(401, 'PGRST301', 'JWT expired')
        if set(b) - (MAY_ADD if q.method == 'POST' else MAY_CHANGE): return no(403, '42501', 'permission denied for table plan_picks')
        now = datetime.datetime.utcnow().isoformat() + '+00:00'
        if q.method == 'POST':
            if not self.marked or b['advocate_id'] != self.me: return no(403, '42501', 'new row violates row-level security policy for table "plan_picks"')
            if any(r['id'] == b['id'] or b.get('idea_id') and (r['advocate_id'], r['month'], r['idea_id']) == (b['advocate_id'], b['month'], b['idea_id']) for r in self.rows): return no(409, '23505', 'duplicate key value violates unique constraint')
            r = {**self.row(), **b, 'created_at': now, 'updated_at': now}; self.rows.append(r)
        else:
            l = [r for r in self.rows if self.marked and r['advocate_id'] == self.me and all(str(r[k]) == v for k, v in f.items())]
            if len(l) != 1: return no(406, 'PGRST116', 'JSON object requested, multiple (or no) rows returned')
            r = l[0]; r.update(b, updated_at=now)
        if wrong == 'lost': return route.abort('connectionreset')
        x = {k: v for k, v in r.items() if k not in ('advocate_id', 'updated_at')}
        return self.writes.append((route, 201 if q.method == 'POST' else 200, json.dumps(x))) if self.writes is not None else say(201 if q.method == 'POST' else 200, x)
    def let_go(self):
        l, self.reads, self.writes = (self.reads or []) + (self.writes or []), None, None; [r.fulfill(status=st, headers={**CORS, 'content-type': 'application/json'}, body=b) for r, st, b in l]; return len(l)

class Live(L.Page):
    """the page as the real tracker opens it, for somebody with these tables"""
    def __init__(self, p, db, size=WIDE, at='#plan', **k):
        self.db = db; super().__init__(p, *size, setup=db.setup, at=at, before=db.before, **({'march': True} if 'on' not in k else {}), **k)
        if db.marked and at: self.pg.wait_for_selector('#v-plan .pl-row', timeout=20000); self.pg.wait_for_timeout(150)
    def pick(self, i, wait=500): self.press(f'#v-plan [data-do=planpick][data-a="{i}"]', wait)
    def on(self, i): return self.pg.get_attribute(f'#v-plan [data-do=planpick][data-a="{i}"]', 'aria-pressed') == 'true'
    def num(self, i): return self.pg.locator(f'#v-plan input.pl-n[data-a="{i}"]')
    def bad(self): return self.text('#undo.bad')
    def until(self, f, s=10):      # waits for what is to come, and not for a time: on a busy computer an answer takes longer
        end = time.time() + s
        while not f() and time.time() < end: self.pg.wait_for_timeout(100)
        self.pg.wait_for_timeout(200)
    def again(self): self.pg.reload(wait_until='load', timeout=20000); self.pg.wait_for_selector('#v-plan .pl-row', timeout=20000); self.pg.wait_for_timeout(200)

@test
def live_off(p):
    # nobody who is not marked has the page, an admin included, and nothing of it is even asked for
    for admin in (True, False):
        db = Tables(marked=False, admin=admin); t = Live(p, db); tag = f'live, not marked, {"an admin" if admin else "a teammate"}'
        is_admin = t.pg.evaluate(f"async () => {{ {KEEP} return !!(S.me && S.me.is_admin); }}"); ok(is_admin == admin, f'{tag}: signed in')
        no_plan(None, t.pg, db.asked, tag); r = [x['path'] for x in t.rec.reads if '/plan_' in x['path']]; ok(not r and not db.sent, f'{tag}: the tables are not asked for', r); t.done(tag)

@test
def live(p):
    for size in (WIDE, PHONE):
        other = str(uuid.uuid4()); db = Tables(picks=[dict(idea='G2', who=other, amount='theirs'), dict(idea='G3', amount='two')]); t = Live(p, db, size); pg = t.pg; tag = f'live {size[0]}'
        s = t.text('#v-plan'); ok('Made-up idea g1' in s and 'samples' not in s and not db.asked, f'{tag}: the list comes from the database, never from the sample file', [s[:160], db.asked])
        ok('Say aloha' in s.replace('say aloha', 'Say aloha') and 'As in 2026' in s, f'{tag}: the must-do is the year\'s', s[:200])
        ok(t.on('G3') and t.num('G3').input_value() == 'two' and not t.on('G2'), f'{tag}: my picks and not a teammate\'s, though an admin may read them', [t.on('G3'), t.on('G2')])
        t.pick('G1'); w = db.sent; ok(len(w) == 1 and w[0][0] == 'POST' and w[0][1]['idea_id'] == 'G1' and w[0][1]['advocate_id'] == db.me and w[0][1]['month'] == '2026-04-01' and t.on('G1'), f'{tag}: a pick is one new row', w)
        t.num('G1').press_sequentially('three a week'); pg.wait_for_timeout(1100); ok(w[1:] and all(x[0] == 'PATCH' and x[1] == {'amount': 'three a week'} for x in w[1:]) and db.find('G1')[0]['amount'] == 'three a week', f'{tag}: a number sends only the number', w[1:])
        n = len(w); t.pick('G1'); ok(len(w) == n + 1 and w[-1][0] == 'PATCH' and set(w[-1][1]) == {'removed_at'} and db.find('G1')[0]['removed_at'] and not t.on('G1'), f'{tag}: taking it out keeps the row', w[-1])
        t.press('#undo [data-do=undo]', 900); ok(w[-1][1] == {'removed_at': None} and t.on('G1') and t.num('G1').input_value() == 'three a week' and len(db.find('G1')) == 1, f'{tag}: Undo puts it back, with its number', [w[-1], t.on('G1')])
        t.pick('G1'); t.pick('G1'); ok(len(db.find('G1')) == 1 and db.find('G1')[0]['removed_at'] is None and [x[0] for x in w].count('POST') == 1, f'{tag}: picked again, it is the same row', [x[0] for x in w])
        t.press('#v-plan [data-do=planown]', 200); pg.fill('#pl-own', 'Talk with my aunties'); pg.select_option('#pl-owng', 'leaders'); t.press('#v-plan [data-do=planadd]', 600); own = next((r for r in db.rows if r['own_title']), None)
        ok(own and (own['own_title'], own['own_stage'], own['own_builds'], own['idea_id']) == ('Talk with my aunties', 'g', 'leaders', None) and w[-1][0] == 'POST', f'{tag}: an idea of their own is a row of its own', own)
        t.num(own['id']).press_sequentially('one'); pg.wait_for_timeout(1100); ok(own['amount'] == 'one' and w[-1][0] == 'PATCH' and w[-1][2].get('id') == own['id'], f'{tag}: and its number goes to it', w[-1])
        t.press('#v-plan [data-do=planmonth][data-a="1"]', 400); t.pick('G1'); ok(len(db.find('G1', '2026-05-01')) == 1 and w[-1][0] == 'POST' and not t.bad(), f'{tag}: the same idea in another month is another row', w[-1]); t.press('#v-plan [data-do=planmonth][data-a="-1"]', 400)
        t.again(); ok(t.on('G1') and t.on('G3') and t.num('G1').input_value() == 'three a week' and 'Talk with my aunties' in t.text('#v-plan'), f'{tag}: after a reload it is all there', t.text('#v-plan')[:200])
        ok(next(r for r in db.rows if r['advocate_id'] == other)['amount'] == 'theirs' and all(x[1].get('advocate_id', db.me) == db.me and x[2].get('advocate_id', db.me) == db.me for x in w), f'{tag}: nothing of anybody else\'s was written')
        mine = [x['query'].get('advocate_id') for x in t.rec.reads if x['path'].endswith('/plan_picks')]; ok(mine and all(x == f'eq.{db.me}' for x in mine), f'{tag}: only their own picks are ever asked for', mine)
        kept = pg.evaluate("() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }])"); ok('Made-up idea' not in kept, f'{tag}: the list is not left on the computer'); t.done(tag)

@test
def live_devices(p):
    db = Tables(); t = Live(p, db); w = db.sent
    db.rows.append(db.row('G2', amount='theirs')); t.pick('G2', 700); ok([x[0] for x in w] == ['POST', 'PATCH'] and w[1][1] == {'removed_at': None} and len(db.find('G2')) == 1 and db.find('G2')[0]['amount'] == 'theirs' and t.on('G2') and not t.bad(), 'live devices: picked on both, it is one row, with the number from there', [w, t.bad()])
    db.rows.append(db.row('G3', removed_at='2026-03-02T00:00:00+00:00', amount='old')); t.pick('G3', 700); ok(len(db.find('G3')) == 1 and db.find('G3')[0]['removed_at'] is None and t.on('G3'), 'live devices: taken out there and picked here, it is picked', db.find('G3'))
    t.pick('G2', 500); ok(db.find('G2')[0]['removed_at'] and db.find('G2')[0]['amount'] == 'theirs' and w[-1][0] == 'PATCH', 'live devices: and it can be taken out here', w[-1]); t.done('live devices', allow=('409',))

@test
def live_trouble(p):
    db = Tables(); t = Live(p, db); w = db.sent
    db.wrong = '500'; t.pick('G1', 700); ok(not t.on('G1') and 'did not go through' in t.bad() and not db.rows, 'live trouble: a pick that was not saved goes back, and the page says so', [t.on('G1'), t.bad()])
    t.pick('G1', 600); ok(t.on('G1') and len(db.find('G1')) == 1, 'live trouble: pressed again, it is saved', w[-1])
    db.wrong = 'signed out'; t.pick('G2', 700); ok(not t.on('G2') and 'signed out' in t.bad(), 'live trouble: a sign-in that ran out is said', t.bad())
    db.wrong = 'lost'; t.pick('G3', 300); t.until(lambda: 'shows what was saved' in t.bad()); ok(t.on('G3') and len(db.find('G3')) == 1 and 'shows what was saved' in t.bad(), 'live trouble: saved, and only the answer lost: the page looks it up and shows it', [t.on('G3'), t.bad()])
    t.pick('G3', 600); ok(db.find('G3')[0]['removed_at'] and w[-1][0] == 'PATCH', 'live trouble: and it is known as saved after that', w[-1])
    db.wrong = '500'; t.num('G1').press_sequentially('ten'); t.pg.wait_for_timeout(1100); [t.press('#v-plan .pl-foot .btn', 250) for _ in range(3)]
    s = t.text('#v-plan .pl-lead'); ok('not saved yet' in s and 'and saved' not in s and db.find('G1')[0]['amount'] == '', 'live trouble: the finish does not say saved while a number is not', [s, db.find('G1')[0]['amount']])
    t.pg.evaluate("dispatchEvent(new Event('online'))"); t.pg.wait_for_timeout(1500); s = t.text('#v-plan .pl-lead'); ok('Chosen by you, and saved.' in s and db.find('G1')[0]['amount'] == 'ten', 'live trouble: once it is, it does', [s, db.find('G1')[0]['amount']])
    # put back by hand: the Undo of taking it out is forgotten when that is saved, and not before (R4-4)
    left = lambda: t.pg.evaluate("async () => (await import('./nextup2/m.js')).logOf().filter(e => e.kind === 'plan' && /G5/.test(e.on)).length"); t.press('#v-plan [data-do=planstage][data-a="0"]:visible', 300); t.pick('G5', 500); t.pick('G5', 600); ok(left() == 1, 'live trouble: taken out, it can be undone', left())
    db.wrong = '500'; t.pick('G5', 700); ok(not t.on('G5') and 'did not go through' in t.bad() and left() == 1, 'live trouble: put back by hand, and not saved: it is out, the page says so, and the Undo is kept', [t.on('G5'), t.bad(), left()])
    t.pick('G5', 700); ok(t.on('G5') and not db.find('G5')[0]['removed_at'] and not left(), 'live trouble: once it is saved, nothing is left to undo', [t.on('G5'), left()])
    # taken out in the panel, and that is not saved: the longer line does not lie on a row either (R5-2)
    t.press('#v-plan [data-do=plansee]:visible', 600); db.wrong = '500'; t.press('#leaf .pl-x', 800); x = t.pg.evaluate(COVERED); ok('did not go through' in t.bad() and not x, 'live trouble: in the panel, the page says so beside the list and not on it', [t.bad(), x]); t.press('#leaf [data-do=close]', 600)
    # switched off while the page is open: the database refuses, and the page does not pretend
    db.marked = False; t.press('#v-plan [data-do=planstage][data-a="0"]:visible', 300); t.pick('G4', 700); ok(not t.on('G4') and 'does not let you' in t.bad(), 'live trouble: no longer marked, a pick is refused and said', t.bad()); t.done('live trouble', allow=('500', '401', '403', '406', 'ERR_CONNECTION', 'Failed to load', 'XX000', 'PGRST301', '42501', 'Failed to fetch'))
    # what cannot be read: an error, and a list that comes back empty (the database's answer to somebody who is not marked any more)
    for why in ('error', 'empty'):
        db = Tables(picks=[dict(idea='G1')], ideas=[] if why == 'empty' else None); t = Live(p, db, at=''); broke = lambda r: r.fulfill(status=500, headers={**CORS, 'content-type': 'application/json'}, body='{"message":"no answer"}')
        if why == 'error': t.pg.route('**/rest/v1/plan_ideas*', broke)
        t.press('[href="#plan"]:visible', 700); ok(t.text('#v-plan h1') == 'Your plan could not be read.', f'live trouble: a list with {why} says so', t.text('#v-plan')[:120])
        t.pg.unroute('**/rest/v1/plan_ideas*') if why == 'error' else t.rec.data.update(plan_ideas=[dict(i) for i in MADE]); t.press('#v-plan [data-do=planagain]', 800); ok(t.pg.locator('#v-plan .pl-row').count() == 6 and t.on('G1'), f'live trouble: Try again after {why} shows the plan', t.text('#v-plan')[:120]); t.done(f'live trouble, {why}', allow=('500', 'Failed to load'))

NOISE = ('500', 'XX000', 'ERR_CONNECTION', 'Failed to load', 'Failed to fetch')
def leave(t): t.pg.evaluate("() => document.activeElement.blur()"); t.pg.wait_for_timeout(300)

@test
def live_numbers(p):
    """a number is never written over by an older one, and an emptied one stays empty"""
    db = Tables(picks=[dict(idea='G1'), dict(idea='G2'), dict(idea='G3', amount='two')]); t = Live(p, db); w = db.sent; one = lambda i: db.find(i)[0]
    db.wrong = 'lost'; t.num('G1').press_sequentially('5 a week'); t.pg.wait_for_timeout(1500); ok(one('G1')['amount'] == '5 a week', 'live numbers: saved, and the answer lost', one('G1')); leave(t); t.again()
    one('G1')['amount'] = '10 a week'; n = len(w); t.again(); t.pg.wait_for_timeout(1100); ok(t.num('G1').input_value() == '10 a week' == one('G1')['amount'] and len(w) == n, 'live numbers: changed on another device after that, the newer one stays', [t.num('G1').input_value(), one('G1')['amount'], w[n:]])
    db.wrong = '500'; t.num('G2').press_sequentially('daily'); t.pg.wait_for_timeout(1100); one('G2')['amount'] = 'monthly'; n = len(w); t.again(); t.pg.wait_for_timeout(1100)
    ok(t.num('G2').input_value() == 'monthly' == one('G2')['amount'] and len(w) == n and 'newer number' in t.text('#undo') and 'daily' in t.text('#undo'), 'live numbers: not saved here and changed there: the newer one stays, and the page says what was typed here', [t.num('G2').input_value(), one('G2')['amount'], t.text('#undo')])
    db.wrong = '500'; t.num('G2').fill('yearly'); t.pg.wait_for_timeout(1100); ok(one('G2')['amount'] == 'monthly', 'live numbers: a save that failed'); t.again(); t.pg.wait_for_timeout(1100); ok(one('G2')['amount'] == 'yearly' == t.num('G2').input_value(), 'live numbers: and nobody else changed it: it is saved after a reload', one('G2'))
    db.wrong = '500'; t.num('G3').fill(''); t.pg.wait_for_timeout(1100); leave(t); t.pg.evaluate("() => window.__nextup.APP.views.plan.again()"); t.pg.wait_for_timeout(400); ok(t.num('G3').input_value() == '' and one('G3')['amount'] == 'two', 'live numbers: an emptied number stays empty when the plan is read again', t.num('G3').input_value())
    t.again(); t.pg.wait_for_timeout(1100); ok(t.num('G3').input_value() == '' == one('G3')['amount'], 'live numbers: and after a reload, and is saved so', [t.num('G3').input_value(), one('G3')['amount']])
    # without a reload: the connection comes back, and another device has saved a newer number meanwhile
    db.wrong = '500'; t.num('G3').fill('one'); t.pg.wait_for_timeout(1100); leave(t); one('G3')['amount'] = 'seven'; n = len(w); t.pg.evaluate("dispatchEvent(new Event('online'))"); t.pg.wait_for_timeout(1500)
    ok(one('G3')['amount'] == 'seven' == t.num('G3').input_value() and len(w) == n and 'newer number' in t.text('#undo'), 'live numbers: back online, a newer number from another device is not written over', [one('G3')['amount'], t.num('G3').input_value(), w[n:], t.text('#undo')])
    db.rows.append(db.row('G4', amount='theirs')); t.pick('G4', 700); ok(t.num('G4').input_value() == 'theirs', 'live numbers: picked on another device with a number: it is seen at once', t.num('G4').input_value()); t.done('live numbers', allow=NOISE + ('409',))

@test
def live_crossing(p):
    """a reading and a save that cross: the reading is older, and does not undo what was saved; and it never moves a letter that is being typed"""
    old = lambda t: t.pg.clock.fast_forward(65000)
    db = Tables(picks=[dict(idea='G2')]); t = Live(p, db); db.reads = []; old(t); t.pick('G1', 500); held = len(db.reads); db.let_go(); t.pg.wait_for_timeout(400); ok(held == 1 and t.on('G1') and len(db.find('G1')) == 1, 'live crossing: a pick saved while the plan was being read stays picked', [held, t.on('G1')])
    db.reads = []; old(t); t.pick('G2', 500); held = len(db.reads); db.let_go(); t.pg.wait_for_timeout(400); ok(held == 1 and not t.on('G2') and db.find('G2')[0]['removed_at'], 'live crossing: one taken out stays out', [held, t.on('G2')])
    db.reads = []; old(t); t.pick('G3', 300); t.num('G3').click(); t.pg.keyboard.type('ab', delay=20); held = len(db.reads); db.let_go(); t.pg.wait_for_timeout(300); t.pg.keyboard.type('cd', delay=20); t.pg.wait_for_timeout(1100); ok(held == 1 and t.num('G3').input_value() == 'abcd' == db.find('G3')[0]['amount'], 'live crossing: letters typed while it was read are in their order', [held, t.num('G3').input_value()])
    db.rows.append(db.row('G5')); db.reads = []; old(t); t.press('#v-plan [data-do=planown]', 200); held = len(db.reads); t.pg.select_option('#pl-owng', 'leaders'); t.pg.locator('#pl-own').press_sequentially('My id'); db.let_go(); t.pg.wait_for_timeout(300); t.pg.keyboard.type('ea', delay=20); t.press('#v-plan [data-do=planadd]', 600)
    r = next((r for r in db.rows if r['own_title']), {}); ok(held == 1 and (r.get('own_title'), r.get('own_builds')) == ('My idea', 'leaders'), 'live crossing: an idea of their own keeps its words and its goal', [held, r]); leave(t); ok(t.on('G5'), 'live crossing: what came from the other device shows once the typing is over'); t.done('live crossing')

@test
def live_finish(p):
    """the finish says saved only when it is"""
    lead = lambda: t.text('#v-plan .pl-lead'); db = Tables(picks=[dict(idea='G1')]); t = Live(p, db); db.writes = []; t.pick('G2', 200); [t.press('#v-plan .pl-foot .btn', 200) for _ in range(3)]; a = lead(); db.let_go(); t.pg.wait_for_timeout(400)
    ok('Saving' in a and 'and saved' not in a and 'Chosen by you, and saved.' in lead(), 'live finish: while a save is on its way it says so, and then that it is saved', [a, lead()])
    t.press('#v-plan [data-do=planstage][data-a="0"]:visible', 300); db.wrong = '500'; t.num('G1').press_sequentially('x'); t.pg.wait_for_timeout(1100); t.pick('G1', 500); [t.press('#v-plan .pl-foot .btn', 200) for _ in range(3)]; ok('Chosen by you, and saved.' in lead(), 'live finish: a number that failed on an idea that is out again does not count', lead())
    # the save of a number is answered while the mouse is down on Close: the button is still there when it comes up
    t.press('#v-plan .pl-main [data-do=plansee]', 500); t.pg.locator('#leaf input.pl-n').first.press_sequentially('six'); q = t.pg.locator('#leaf [data-do=close]').bounding_box(); t.pg.mouse.move(q['x'] + q['width'] / 2, q['y'] + q['height'] / 2); t.pg.mouse.down(); t.pg.wait_for_timeout(600); t.pg.mouse.up(); t.pg.wait_for_timeout(700)
    ok(not t.pg.locator('#leaf').is_visible() and db.find('G2')[0]['amount'] == 'six', 'live finish: Close closes, though the number was saved in the middle of the press', db.find('G2')); t.done('live finish', allow=NOISE)

@test
def live_own_fails(p):
    """an idea of their own that was not saved: the words come back, and never over words typed since"""
    db = Tables(); t = Live(p, db); box = lambda: t.pg.evaluate("() => document.querySelector('#pl-own')?.value ?? null")      # in one look: a save that lands between two closes the box
    def write(x, g=''): t.press('#v-plan [data-do=planown]', 200) if box() is None else None; t.pg.fill('#pl-own', x); t.pg.select_option('#pl-owng', g)
    write('First idea', 'leaders'); db.wrong = '500'; t.press('#v-plan [data-do=planadd]', 700); ok(box() == 'First idea' and t.pg.input_value('#pl-owng') == 'leaders' and not db.rows and 'did not go through' in t.bad(), 'live own idea: not saved, the box is open with its words and its goal', [box(), t.bad()]); ok('First idea' not in t.text('#v-plan .pl-list'), 'live own idea: and it is not on the list as well', t.text('#v-plan .pl-list')[-160:])
    t.press('#v-plan [data-do=planadd]', 700); ok(len(db.rows) == 1 and db.rows[0]['own_builds'] == 'leaders' and box() is None, 'live own idea: added again, it is saved once', db.rows); ok(t.text('#v-plan .pl-list').count('First idea') == 1, 'live own idea: and is on the list once', t.text('#v-plan .pl-list')[-160:])
    # a number was typed beside it while its save was on the way, and that save fails
    held = []; keep = lambda r: held.append(r) if r.request.method == 'POST' else r.fallback(); t.pg.route('**/rest/v1/plan_picks*', keep); write('With a number'); t.press('#v-plan [data-do=planadd]', 200); t.pg.keyboard.type('5 a week'); t.pg.wait_for_timeout(1000); t.pg.unroute('**/rest/v1/plan_picks*', keep)
    held[0].fulfill(status=500, headers={**CORS, 'content-type': 'application/json'}, body='{"code":"XX000","message":"no answer"}'); t.pg.wait_for_timeout(900); ok(len(db.rows) == 1 and box() == 'With a number' and 'With a number' not in t.text('#v-plan .pl-list'), 'live own idea: its number is not saved without it', [db.rows[1:], box()])
    t.press('#v-plan [data-do=planadd]', 700); ok(sum(r['own_title'] == 'With a number' for r in db.rows) == 1 == t.text('#v-plan .pl-list').count('With a number'), 'live own idea: added again, it is there once', db.rows)
    # slow: the answer to the first comes when the second is half typed
    slow = []; hold = lambda r: slow.append(r) if r.request.method == 'POST' else r.fallback(); t.pg.route('**/rest/v1/plan_picks*', hold); write('Second idea'); t.press('#v-plan [data-do=planadd]', 300); write('Third idea', 'sign-ups'); t.pg.unroute('**/rest/v1/plan_picks*', hold)
    slow[0].fulfill(status=500, headers={**CORS, 'content-type': 'application/json'}, body='{"code":"XX000","message":"no answer"}'); t.pg.wait_for_timeout(900); ok(box() == 'Third idea' and t.pg.input_value('#pl-owng') == 'sign-ups' and 'Second idea' in t.bad(), 'live own idea: the words typed since stay, and the page names the one that was not saved', [box(), t.bad()])
    # another month was opened meanwhile: the box does not open there by itself
    slow.clear(); write('For April'); t.pg.route('**/rest/v1/plan_picks*', hold); t.press('#v-plan [data-do=planadd]', 200); t.press('#v-plan [data-do=planmonth][data-a="1"]', 300); t.pg.unroute('**/rest/v1/plan_picks*', hold)
    slow[0].fulfill(status=500, headers={**CORS, 'content-type': 'application/json'}, body='{"code":"XX000","message":"no answer"}'); t.pg.wait_for_timeout(700); ok(box() is None and t.bad(), 'live own idea: not saved, and another month is open: the box stays closed there', [box(), t.bad()])
    t.press('#v-plan [data-do=planmonth][data-a="-1"]', 300); t.press('#v-plan [data-do=planown]', 200); ok(box() == 'For April', 'live own idea: and its words are still in the box', box()); t.pg.fill('#pl-own', '')
    # saved, and only the answer lost: it is on the page, and not in the box as well
    write('Fourth idea'); db.wrong = 'lost'; t.press('#v-plan [data-do=planadd]', 300); t.until(lambda: box() is None); ok(sum(r['own_title'] == 'Fourth idea' for r in db.rows) == 1 and 'Fourth idea' in t.text('#v-plan .pl-list') and box() is None, 'live own idea: saved with its answer lost, it is there once', [box(), t.bad()]); t.done('live own idea', allow=NOISE)

@test
def live_reading(p):
    """on the real tracker: an admin reads the coordinators' plans; nobody else is offered them, and nothing is written"""
    who = {}
    class Team(Tables):
        theirs, now = True, '2026-04-01'
        def setup(self, rec):
            super().setup(rec); l = [a for a in rec.data['advocates'] if a['id'] != self.me]; one, two, gone, boss = l[:4]; [a.update(is_admin=False, is_active=True) for a in l]
            if self.people: one.update(has_plan=True, full_name='Kai Made-Up'); two.update(has_plan=True, full_name='Lani Made-Up'); gone.update(has_plan=True, is_active=False, full_name='Gone Made-Up')
            boss.update(has_plan=True, is_admin=True, full_name='Boss Made-Up'); who.update(one=one, two=two, gone=gone, boss=boss)
            rec.data['plan_picks'] = self.rows = [self.row('G2', self.now, who=one['id'], amount='two'), self.row('E1', self.now, who=one['id']), self.row('G3', self.now, who=one['id'], amount='secret', removed_at='2026-03-02T00:00:00+00:00'), self.row(None, self.now, who=one['id'], own_title='Talk with my aunties', own_stage='r', own_builds='leaders'), self.row('G1', self.now, who=boss['id'], amount='mine alone')]
        def answer(self, route):      # as the database reads it: an admin everybody's, a teammate their own
            q = route.request
            if q.method == 'GET' and self.wrong == 'read': return route.fulfill(status=500, headers={**CORS, 'content-type': 'application/json'}, body='{"code":"XX000","message":"no answer"}')
            return super().answer(route)
    def team(marked, admin, people=True): db = Team(marked=marked, admin=admin); db.people = people; return db
    menu = lambda t: (t.press('#me', 600), t.pg.evaluate(MENU))[1]
    for size in (WIDE, PHONE):
        db = team(False, True); t = Live(p, db, size, at=''); pg = t.pg; tag = f'live reading {size[0]}'; ok(not pg.locator('header>nav>[href="#plan"]').is_visible(), f'{tag}: an admin who is not marked has no My Plan of their own'); m = menu(t); ok('Coordinators’ plans' in m, f'{tag}: and the coordinators’ under their name', m)
        ok(not [x for x in t.rec.reads if '/plan_' in x['path']], f'{tag}: nothing of it is read before it is opened'); t.press('#leaf [data-do=moreplans]', 900); names = pg.eval_on_selector_all('#leaf .p-row b', 'l => l.map(x => x.textContent)')
        ok(names == ['Kai Made-Up', 'Lani Made-Up'] or sorted(names) == ['Kai Made-Up', 'Lani Made-Up'], f'{tag}: the coordinators, not one who left, and no admin who tries it', names)
        q = [x['query'] for x in t.rec.reads if x['path'].endswith('/plan_picks')]; ids = {who['one']['id'], who['two']['id']}; ok(len(q) == 1 and set(q[0].get('advocate_id', '')[4:-1].split(',')) == ids and q[0].get('removed_at') == 'is.null', f'{tag}: only their picks are asked for, once, and none that was taken out', q)
        pg.locator('#leaf .p-row', has_text='Kai').click(); pg.wait_for_timeout(600); s = t.text('#leaf'); ok(t.text('#leaf-title') == 'Kai Made-Up’s April plan' and all(w in s for w in ('Made-up idea g2', 'two', 'Made-up idea e1', 'Talk with my aunties', 'Builds: leaders')) and 'secret' not in s and 'mine alone' not in s, f'{tag}: the plan, as it is in the database', s)
        l, n = on_paper(pg); ok(one(l, 'pl-read', 'Kai Made-Up’s April plan 2026', 'The one must-do: say aloha.', 'Made-up idea g2', 'Talk with my aunties', 'Builds: leaders.') and n == 1 and 'secret' not in l[0][1] and 'mine alone' not in l[0][1], f'{tag}: Print gives that plan (R4-1)', [l, n])
        ok(not db.sent and not db.asked, f'{tag}: nothing is written, and the sample is not asked for', db.sent); kept = pg.evaluate("() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }])"); ok('Made-up idea' not in kept and 'aunties' not in kept, f'{tag}: nothing of it is left on the computer'); t.done(tag)
    # as it is on the real tracker today: the switch is off, and there is no word of it
    db = team(True, True); db.theirs = False; t = Live(p, db); m = menu(t); t.pg.keyboard.press('Escape'); t.pick('G1'); [t.press('#v-plan .pl-foot .btn', 250) for _ in range(3)]; s = t.text('#v-plan .pl-lead'); ok('Coordinators’ plans' not in m and 'Chosen by you' in s and 'Admins' not in s, 'live reading: while the switch is off, nothing under More and no word of it at the end', [m, s]); t.done('live reading, switched off')
    # twelve of them, one with a long name
    class Many(Team):
        def setup(self, rec): super().setup(rec); base = who['one']; more = [{**base, 'id': str(uuid.uuid4()), 'initials': f'M{n}', 'full_name': 'Kawaiokeaokalani Made-Up-Kahananui' if n == 3 else f'Made-Up {n}'} for n in range(10)]; rec.data['advocates'] += more; rec.data['plan_picks'] += [self.row(None, self.now, who=more[3]['id'], own_title='A very long idea of their own that goes on for as long as the box lets it, ninety letters', own_stage='e', amount='as often as it is needed, forty letters..')]
    db = Many(marked=False, admin=True); db.people = True; t = Live(p, db, PHONE, at=''); menu(t); t.press('#leaf [data-do=moreplans]', 900); ok(t.pg.locator('#leaf .p-row').count() == 12 and not t.pg.evaluate(WIDER_LEAF), 'live reading: twelve of them on a phone', t.pg.locator('#leaf .p-row').count()); t.pg.locator('#leaf .p-row', has_text='Kawaiokeaokalani').click(); t.pg.wait_for_timeout(500); ok('ninety letters' in t.text('#leaf') and not t.pg.evaluate(WIDER_LEAF), 'live reading: long words stay inside', t.text('#leaf')); t.done('live reading, twelve')
    # printed before the plans are here: a word about it, then the plans themselves
    db = team(False, True); t = Live(p, db, at=''); wait = []; t.pg.route('**/rest/v1/plan_*', lambda r: wait.append(r)); menu(t); t.press('#leaf [data-do=moreplans]', 500); l, n = on_paper(t.pg); ok(wait and one(l, 'pl-read', 'Coordinators’', 'Print again when they are.') and n == 1, 'live reading: printed while they are read, the paper says so', l)
    t.pg.unroute('**/rest/v1/plan_*'); [r.fallback() for r in wait]; t.pg.wait_for_timeout(1500); l, n = on_paper(t.pg); ok(one(l, 'pl-read', 'Coordinators’ April plans', 'Kai Made-Up', 'Sign-ups, Get ready and Act') and 'Print again' not in l[0][1], 'live reading: and once they are here, they are on it', l); t.done('live reading, slow')
    # it cannot be read: it says so, and Try again reads it
    db = team(False, True); t = Live(p, db, at=''); db.wrong = 'read'; menu(t); t.press('#leaf [data-do=moreplans]', 900); s = t.text('#leaf'); ok('could not be read' in s, 'live reading: a failure says so', s); l, n = on_paper(t.pg); ok(one(l, 'pl-read', 'could not be read') and n == 1, 'live reading: and so does the paper', l); db.wrong = None; t.press('#leaf [data-do=plansagain]', 900); ok(t.pg.locator('#leaf .p-row').count() == 2, 'live reading: and Try again reads it', t.text('#leaf')); t.done('live reading, failure', allow=('500', 'Failed to load'))
    # opened again: what they changed meanwhile is read, and when it cannot be read the old plan is not shown as if it were new
    db = team(False, True); t = Live(p, db, at=''); again = lambda: (t.press('#leaf [data-do=close]', 500), t.press('#me', 600), t.press('#leaf [data-do=moreplans]', 900)); menu(t); t.press('#leaf [data-do=moreplans]', 900)
    next(r for r in db.rows if r['idea_id'] == 'G2')['removed_at'] = '2026-03-16T00:00:00+00:00'; new = {**MADE[0], 'id': 'G9', 'title': 'Made-up idea that is new'}; t.rec.data['plan_ideas'].append(new); db.rows.append(db.row('G9', db.now, who=who['one']['id'])); again(); t.pg.locator('#leaf .p-row', has_text='Kai').click(); t.pg.wait_for_timeout(500); s = t.text('#leaf')
    ok('Made-up idea g2' not in s and 'Made-up idea that is new' in s, 'live reading: opened again, it is the plan as it is now, with an idea that is new on the list', s); db.wrong = 'read'; again(); s = t.text('#leaf'); ok('could not be read' in s and 'Picks in' not in s, 'live reading: and an old one is never shown without a word', s); t.done('live reading, again', allow=('500', 'Failed to load'))
    # a coordinator is not one any more while the panel is open
    t = Live(p, team(False, True), at=''); menu(t); t.press('#leaf [data-do=moreplans]', 900); t.pg.locator('#leaf .p-row', has_text='Kai').click(); t.pg.wait_for_timeout(500); t.pg.evaluate(f"async () => {{ {KEEP} S.advocates.find(a => a.full_name === 'Kai Made-Up').has_plan = false; window.__nextup.APP.redraw(); }}"); s = t.text('#leaf'); l, n = on_paper(t.pg); ok('does not have My Plan any more' in s and 'aunties' not in s and one(l, 'pl-read', 'does not have My Plan any more') and 'aunties' not in l[0][1], 'live reading: somebody who is no coordinator any more, on the screen and on paper', [s, l]); t.done('live reading, unmarked')
    # who is not offered it: a teammate, a coordinator, and an admin while there is no coordinator
    for marked, admin, people, what in ((False, False, True, 'a teammate'), (True, False, True, 'a coordinator'), (False, True, False, 'an admin, before there is a coordinator'), (True, True, False, 'an admin who tries My Plan, before there is one')):
        t = Live(p, team(marked, admin, people), at=''); m = menu(t); ok('Coordinators’ plans' not in m and 'Alerts' in m, f'live reading: not for {what}', m); t.done(f'live reading, {what}')

@test
def live_same_month(p):
    """R2-1: whatever the day, the admin's screen opens on the month a coordinator's own page opens on"""
    UTC = lambda y, m, d, h=12, i=0: datetime.datetime(y, m, d, h, i) + datetime.timedelta(hours=10)      # Honolulu's clock
    class Two(Tables):      # an admin with My Plan and nothing picked, and one coordinator
        theirs = True
        def setup(self, rec): super().setup(rec); [a.update(is_admin=False, has_plan=False) for a in rec.data['advocates'] if a['id'] != self.me]; next(a for a in rec.data['advocates'] if a['id'] != self.me).update(has_plan=True, is_active=True)
    for on, want in ((UTC(2026, 9, 1, 0, 5), 'September 2026'), (UTC(2026, 9, 15, 23, 50), 'September 2026'), (UTC(2026, 9, 16, 0, 5), 'October 2026'), (UTC(2026, 9, 30, 23, 50), 'October 2026'), (UTC(2026, 12, 15), 'December 2026'), (UTC(2026, 12, 16), 'January 2027'), (UTC(2026, 12, 31, 23, 50), 'January 2027'), (UTC(2027, 1, 1, 0, 5), 'January 2027'), (UTC(2027, 2, 28), 'March 2027')):
        t = Live(p, Two(marked=True, admin=True), on=on); mine = t.text('#v-plan .pl-month b'); t.press('#me', 600); t.press('#leaf [data-do=moreplans]', 800); l = [mine, t.text('#leaf .pl-when b'), t.text('#leaf-title')]
        ok(l == [want, want, f'Coordinators’ {want.split()[0]} plans'], f"live same month: {(on - datetime.timedelta(hours=10)):%-d %b %Y, %H:%M}: both open on {want}", l); t.done('live same month')

@test
def live_cleared(p):
    """R2-4 on the real tracker: brought back after a reload and on another device, with a clear or a bringing back that fails on the way"""
    K5 = [dict(idea='G1', amount='two'), dict(idea='G2'), dict(idea='R1'), dict(idea='E1'), dict(own_title='Talk with my aunties', own_stage='g', amount='one')]; back = lambda t: t.text(BACK); live = lambda db: sorted((r['idea_id'] or r['own_title'], r['amount']) for r in db.rows if not r['removed_at']); WAS = sorted([('G1', 'two'), ('G2', ''), ('R1', ''), ('E1', ''), ('Talk with my aunties', 'one')]); clear = '#v-plan [data-do=planclear]'
    db = Tables(picks=[*K5, dict(idea='G5', removed_at='2026-03-01T00:00:00+00:00', amount='long ago')]); t = Live(p, db); ok(not t.pg.locator(BACK).count() and len(live(db)) == 5, 'live cleared: five picks, and nothing to bring back'); t.press(clear, 900); ok(not live(db) and back(t) == 'Bring back my 5 picks', 'live cleared: cleared', [live(db), back(t)])
    for r in db.rows: r['removed_at'] = r['removed_at'] and re.sub(r'\.?0*Z$', '+00:00', r['removed_at'])      # as the database writes the time: no zeros at the end
    t.again(); ok(back(t) == 'Bring back my 5 picks', 'live cleared: read again, on this or another device', back(t)); t.pick('G1'); t.pick('G1'); t.pick('G3'); t.pick('G3'); t.again(); ok(back(t) == 'Bring back my 5 picks', 'live cleared: one of them and a new one picked and taken out, and read again: the five', back(t))
    n = len(db.sent); t.press(BACK, 900); ok(live(db) == WAS and not back(t), 'live cleared: all five are back in the database, with their numbers', live(db)); ok(len(db.sent) == n + 5 and all(m == 'PATCH' and b == {'removed_at': None} for m, b, _ in db.sent[n:]), 'live cleared: by five small changes', db.sent[n:]); t.again(); ok(not back(t) and t.on('G1') and t.num('G1').input_value() == 'two', 'live cleared: and on the page when it is read again'); t.done('live cleared')
    # one of the five is not cleared: the page shows what is so, and offers the other four
    db = Tables(picks=K5); t = Live(p, db); db.wrong = '500'; t.press(clear, 900); ok(len(live(db)) == 1 and 'did not go through' in t.bad() and back(t) == 'Bring back my 4 picks', 'live cleared: one of the five failed', [live(db), t.bad(), back(t)]); t.press(BACK, 900); ok(live(db) == WAS, 'live cleared: and the four are brought back', live(db)); t.done('live cleared, one failed', allow=NOISE)
    # nothing of the clear arrives
    db = Tables(picks=K5); t = Live(p, db); off = lambda r: r.abort('connectionreset') if r.request.method == 'PATCH' else r.fallback(); look = []; t.pg.on('requestfinished', lambda q: look.append(1) if q.method == 'GET' and 'plan_picks' in q.url else None); t.pg.route('**/rest/v1/plan_picks*', off); t.press(clear, 300); t.until(lambda: 'shows what was saved' in t.bad() and len(look) >= 5); t.pg.wait_for_timeout(300)      # five answers were lost, and each is looked up: the last one says so last
    ok(live(db) == WAS and t.on('G1') and t.on('G2') and not back(t), 'live cleared: nothing arrived: the five are still there, and nothing is offered', [live(db), back(t)])
    t.pg.unroute('**/rest/v1/plan_picks*', off); t.press(clear, 900); ok(not live(db) and back(t) == 'Bring back my 5 picks', 'live cleared: pressed again, it is cleared', back(t))
    # one of them is not brought back: it is still offered with the next press, or stands in the list
    db.wrong = '500'; t.press(BACK, 900); ok(len(live(db)) == 4 and 'did not go through' in t.bad(), 'live cleared: one did not come back, and the page says so', [live(db), t.bad()]); i = next(r for r in db.rows if r['removed_at']); t.press(f'#v-plan [data-do=planstage][data-a="{"gre".index((i["idea_id"] or "g")[0].lower())}"] >> visible=true', 300); at = i['idea_id'] or i['id']; ok(not t.on(at), 'live cleared: it is shown as not picked', at); t.pick(at, 700); ok(live(db) == WAS, 'live cleared: and picked again it has its number', live(db))
    # the answer is lost on the way back: looked up, all there
    t.press(clear, 900); lost = lambda r: (r.fetch, r.abort('connectionreset'))[1] if r.request.method == 'PATCH' else r.fallback(); db.wrong = 'lost'; t.press(BACK, 400); t.until(lambda: 'shows what was saved' in t.bad()); t.pg.wait_for_timeout(400); ok(live(db) == WAS and not back(t), 'live cleared: brought back, and one answer lost', [live(db), back(t)]); t.done('live cleared, lost', allow=NOISE)
    # a clear that never got there, because the connection was gone
    db = Tables(picks=K5); t = Live(p, db); t.pg.context.set_offline(True); t.press(clear, 400); ok(t.on('G1') and not back(t) and 'offline' in t.bad(), 'live cleared: offline nothing is cleared', t.bad()); t.pg.context.set_offline(False); t.done('live cleared, offline', allow=NOISE + ('ERR_INTERNET_DISCONNECTED',))

@test
def live_stages(p):
    """Nate, 24 Dec: the stages each coordinator has picks in, from the database: only ideas of their own, one that was taken out, an idea that was retired, another month"""
    who = {}
    class Team(Tables):
        theirs = True
        def setup(self, rec):
            super().setup(rec); l = [a for a in rec.data['advocates'] if a['id'] != self.me][:5]; [a.update(is_admin=False, is_active=True, has_plan=True, full_name=n) for a, n in zip(l, ('None Made-Up', 'One Made-Up', 'Two Made-Up', 'Three Made-Up', 'Kawaiokeaokalani Made-Up-Kahananui'))]; none, one, two, three, own = [a['id'] for a in l]; r = self.row; gone = '2026-03-02T00:00:00+00:00'
            rec.data['plan_picks'] = self.rows = [r('G2', who=none, removed_at=gone), r('G1', who=one), r('G2', who=one, amount='x'), r('R1', who=one, removed_at=gone), r('G1', who=two), r('E1', who=two), r('G1', who=three), r('R1', who=three), r('E2', who=three), r(None, who=own, own_title='My own', own_stage='r'), r('E1', month='2026-03-01', who=own)]
    db = Team(marked=False, admin=True); t = Live(p, db, (320, 640), at=''); t.press('#me', 600); t.press('#leaf [data-do=moreplans]', 900); said = lambda: {r.split(' Made-Up')[0]: r for r in t.pg.eval_on_selector_all('#leaf .p-row', "l => l.map(e => [e.querySelector('b').textContent, (e.querySelector('.sr') || e.querySelector('.pl-has')).textContent.trim()].join(': '))")}; s = said()
    ok([s[k].split(': ', 1)[1] for k in ('None', 'One', 'Two', 'Three', 'Kawaiokeaokalani')] == ['No picks yet', 'Picks in Sign-ups. None yet in Get ready or Act.', 'Picks in Sign-ups and Act. None yet in Get ready.', 'Picks in Sign-ups, Get ready and Act.', 'Picks in Get ready. None yet in Sign-ups or Act.'], 'live stages: in words, for a screen reader; what was taken out does not count, an idea of their own does', s)
    on = [''.join('x' if c['on'] else '.' for c in r) for r in t.pg.evaluate(CHIPS)]; ok(sorted(on) == sorted(['', 'x..', 'x.x', 'xxx', '.x.']), 'live stages: and the same to see', on); ok(not t.pg.evaluate(WIDER_LEAF), 'live stages: with a long name, on the smallest phone')
    t.press('#leaf [data-do=plansmonth][data-a="-1"]', 300); s = said(); ok(s['Kawaiokeaokalani'].endswith('Picks in Act. None yet in Sign-ups or Get ready.') and s['Three'].endswith('No picks yet'), 'live stages: the stages of the month that is open', s); order = list(s); t.press('#leaf [data-do=plansmonth][data-a="1"]', 300); ok(list(said()) == order, 'live stages: the order of the people does not change with their picks', order); ok(not db.sent, 'live stages: nothing is written'); t.done('live stages')

@test
def live_goals(p):
    """R2-7: what a goal says in brackets, whom it is different for, is on paper and in the text, where there is room"""
    t = Live(p, Tables()); pg = t.pg; t.pick('G1'); page = pg.eval_on_selector_all('#v-plan .pl-rail .pl-goals li', "l => l.map(x => { const s = x.querySelector('span').cloneNode(true); s.querySelector('.sr')?.remove(); return s.textContent; })"); paper = pg.eval_on_selector_all('#pl-paper .pl-five b', 'l => l.map(x => x.textContent)'); ok(len(page) == 3 and [x.split(' (')[0] for x in paper] == page and paper[2].endswith('(on Oʻahu, a third)'), 'live goals: the same words, and the brackets on paper', [page, paper]); t.done('live goals')

@test
def number_keys(p):
    """the number with real key presses. Coming back with Tab and typing replaces it, as in any box: "2" and then "3" was saved as 23 for an afternoon, in a version that was never published (25 December)"""
    b = B(p); AT = "e => [e.value, e.selectionStart, e.selectionEnd, document.activeElement === e]"
    for size in (WIDE, (1280, 720), PHONE):
        pg = b.pg and b.pg.evaluate('sessionStorage.clear()'); b.open(size, 'CC'); pg = b.pg; tag = f'number keys {size[0]}'; [b.pick(i) for i in ('G1', 'G2')]; n = b.num('G1'); key = lambda *k: ([pg.keyboard.press(x) for x in k], pg.wait_for_timeout(120)); press = lambda x: n.click(position={'x': x if x > 0 else n.bounding_box()['width'] + x, 'y': 20}); saved = lambda: (pg.wait_for_timeout(850), b.row('G1')['amount'])[1]
        n.click(); pg.keyboard.type('2'); key('Tab'); ok(saved() == '2' and n.input_value() == '2 times', f'{tag}: typed, and left with Tab')
        for back, out in (('Shift+Tab', 'Tab'), ('Tab', 'Shift+Tab')):
            n.evaluate("(e, b) => { const l = [...document.querySelectorAll('#v-plan button, #v-plan input')].filter(x => x.getClientRects().length && x.tabIndex >= 0); l[l.indexOf(e) + (b === 'Tab' ? -1 : 1)].focus(); }", back); key(back); ok(n.evaluate(AT) == ['2', 0, 1, True], f'{tag}: back with {back}, the number is selected', n.evaluate(AT))
            pg.keyboard.type('3'); ok(n.input_value() == '3', f'{tag}: what is typed takes its place', n.input_value()); key(out); ok(saved() == '3' and n.input_value() == '3 times', f'{tag}: and is saved', [saved(), n.input_value()]); n.click(); key('End', 'Backspace'); pg.keyboard.type('2'); key('Tab'); ok(saved() == '2', f'{tag}: 2 again', saved())
        press(-12); pg.wait_for_timeout(120); ok(n.evaluate(AT) == ['2', 0, 1, True], f'{tag}: a press selects it too', n.evaluate(AT)); pg.keyboard.type('3'); ok(n.input_value() == '3', f'{tag}: press, and what is typed takes its place', n.input_value()); press(-12); pg.wait_for_timeout(120); ok(n.evaluate(AT) == ['3', 1, 1, True], f'{tag}: the next press puts the caret there', n.evaluate(AT)); key('Backspace'); pg.keyboard.type('2'); pg.keyboard.type('0'); key('Tab'); ok(saved() == '20' and n.input_value() == '20 times', f'{tag}: 20', saved())
        press(7); pg.wait_for_timeout(120); ok(n.evaluate(AT) == ['20', 0, 2, True], f'{tag}: the first press selects it', n.evaluate(AT)); pg.wait_for_timeout(600); press(7); pg.wait_for_timeout(120); ok(n.evaluate(AT) == ['20', 0, 0, True], f'{tag}: the next press before it, there', n.evaluate(AT)); key('Delete'); pg.keyboard.type('1'); ok(n.input_value() == '10', f'{tag}: 10', n.input_value())
        # another window in front, and back again: still in the box, with what was typed
        pg.evaluate("() => { document.hasFocus = () => false; document.activeElement.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); }"); ok(n.input_value() == '10', f'{tag}: another window in front changes nothing in the box', n.input_value()); pg.evaluate("() => { delete document.hasFocus; document.activeElement.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); }"); pg.keyboard.type('5'); ok('5' in n.input_value() and len(n.input_value()) == 3, f'{tag}: and they type on', n.input_value())
        n.fill('twice a month'); key('Tab', 'Shift+Tab'); ok(n.evaluate(AT) == ['twice a month', 0, 13, True], f'{tag}: words are selected too, as they are', n.evaluate(AT)); pg.keyboard.type('4'); key('Tab'); ok(saved() == '4', f'{tag}: and replaced', saved())
    b.done('number keys')

@test
def live_reword(p):
    """R3-2 on the real tracker, where the words of a pick cannot be changed: a new row, then the old one removed; and each of the two may fail"""
    own = lambda db: sorted((r['own_title'], r['amount'], r['own_builds']) for r in db.rows if r['own_title'] and not r['removed_at']); start = [dict(own_title='Talk with my anties', own_stage='g', own_builds='leaders', amount='one'), dict(idea='G1')]
    def go(db, wrong=None, words='Talk with my aunties'):
        t = Live(p, db); t.press('#v-plan [data-do=planedit]', 250); t.pg.fill('#pl-fix', words); db.wrong = wrong; t.press('#v-plan .pl-fix .btn', 900); return t
    db = Tables(picks=start); t = go(db); ok(own(db) == [('Talk with my aunties', 'one', 'leaders')] and [x[0] for x in db.sent] == ['POST', 'PATCH'] and db.sent[1][1] == {'removed_at': '2000-01-01T00:00:00.000Z'}, 'live reword: one new row, and the old one marked as removed', [own(db), db.sent]); t.again(); ok('anties' not in t.text('#v-plan .pl-list') and 'Talk with my aunties' in t.text('#v-plan .pl-list'), 'live reword: read again, there is the new one only'); t.done('live reword')
    db = Tables(picks=start); t = go(db, '500'); ok(own(db) == [('Talk with my anties', 'one', 'leaders')] and 'did not go through' in t.bad() and t.pg.input_value('#pl-fix') == 'Talk with my aunties', 'live reword: not saved: the old one is as it was, and the new words are in the box', [own(db), t.bad()]); t.press('#v-plan .pl-fix .btn', 900); ok(own(db) == [('Talk with my aunties', 'one', 'leaders')], 'live reword: and Save again saves it', own(db)); t.done('live reword, first fails', allow=NOISE)
    db = Tables(picks=start); t = go(db, 'lost'); t.until(lambda: len(own(db)) == 1 and own(db)[0][0] == 'Talk with my aunties'); ok(own(db) == [('Talk with my aunties', 'one', 'leaders')] and not t.pg.locator('#pl-fix').count() and 'anties' not in t.text('#v-plan .pl-list'), 'live reword: saved, and only the answer lost: it is looked up, and the old one goes', [own(db), t.bad()]); t.done('live reword, answer lost', allow=NOISE)
    db = Tables(picks=start); t = Live(p, db); t.press('#v-plan [data-do=planedit]', 250); t.pg.fill('#pl-fix', 'Talk with my aunties'); no = lambda r: r.fulfill(status=500, headers={**CORS, 'content-type': 'application/json'}, body='{"code":"XX000","message":"no answer"}') if r.request.method == 'PATCH' else r.fallback(); t.pg.route('**/rest/v1/plan_picks*', no); t.press('#v-plan .pl-fix .btn', 900); t.until(lambda: 'beside the new words' in t.bad()); s = t.text('#v-plan .pl-list')
    ok(len(own(db)) == 2 and 'anties' in s and 'aunties' in s and 'still in your plan' in t.bad(), 'live reword: the old one could not be removed: both are shown, and the page says so', [own(db), t.bad()]); t.done('live reword, second fails', allow=NOISE)
    # what the review found: neither twice nor nowhere, whatever goes wrong between the two saves
    no = lambda f: lambda r: r.fulfill(status=500, headers={**CORS, 'content-type': 'application/json'}, body='{"code":"XX000","message":"no answer"}') if f(r.request) else r.fallback(); URL = '**/rest/v1/plan_picks*'; read = no(lambda q: q.method == 'GET'); EDIT, SAVE, NEW = '#v-plan [data-do=planedit]', '#v-plan .pl-fix .btn', 'Talk with my aunties'
    for last in (NEW, 'Talk with my uncles'):
        db = Tables(picks=start); t = Live(p, db); t.press(EDIT, 250); t.pg.fill('#pl-fix', NEW); t.pg.route(URL, read); db.wrong = 'lost'; t.press(SAVE, 1500); ok(len(own(db)) == 2 and t.pg.input_value('#pl-fix') == NEW, 'live reword: the answer lost, and it cannot be looked up: the words are in the box', own(db))
        t.pg.fill('#pl-fix', last); t.pg.unroute(URL, read); t.press(SAVE, 1500); t.until(lambda: len(own(db)) == 1); ok(own(db) == [(last, 'one', 'leaders')], f'live reword: Save again, with {last}: there once', own(db)); t.again(); ok(own(db) == [(last, 'one', 'leaders')] and 'anties' not in t.text('#v-plan .pl-list'), 'live reword: and after a reload', own(db)); t.done('live reword, lost twice', allow=NOISE)
    # other words, and the look-up that comes first is slow: another letter takes that Save back too
    db = Tables(picks=start); t = Live(p, db); t.press(EDIT, 250); t.pg.fill('#pl-fix', NEW); t.pg.route(URL, read); db.wrong = 'lost'; t.press(SAVE, 1500); t.pg.fill('#pl-fix', 'Other words'); t.press(SAVE, 600); ok('not answering' in t.bad() and t.text(SAVE) == 'Save' and t.pg.input_value('#pl-fix') == 'Other words', 'live reword: the look-up fails too: the page says so, and Save can be pressed again', [t.bad(), t.text(SAVE)]); t.pg.unroute(URL, read)
    slow = []; t.pg.route(URL, lambda r: slow.append(r) if r.request.method == 'GET' and not slow else r.fallback()); t.press(SAVE, 300); ok(t.text(SAVE) == 'Saving', 'live reword: while it looks, the button says Saving', t.text(SAVE)); t.pg.fill('#pl-fix', 'Half a wo'); slow[0].fallback(); t.pg.wait_for_timeout(1200); ok([x[0] for x in own(db)] == [NEW] and t.pg.input_value('#pl-fix') == 'Half a wo' and t.text(SAVE) == 'Save', 'live reword: another letter while it looks: nothing is saved that Save was not pressed for', [own(db), t.text(SAVE)]); t.press(SAVE, 900); ok(own(db) == [('Half a wo', 'one', 'leaders')], 'live reword: and Save saves it, once', own(db)); t.done('live reword, a slow look-up', allow=NOISE)
    db = Tables(picks=start); t = Live(p, db); t.press(EDIT, 250); t.pg.fill('#pl-fix', NEW); t.pg.route(URL, read); db.wrong = 'lost'; t.press(SAVE, 1500); t.pg.unroute(URL, read); t.again(); t.until(lambda: len(own(db)) == 1); ok(own(db) == [(NEW, 'one', 'leaders')] and 'anties' not in t.text('#v-plan .pl-list'), 'live reword: a reload instead of Save finishes it', own(db)); t.done('live reword, reload finishes', allow=NOISE)
    db = Tables(picks=start); t = Live(p, db); stop = no(lambda q: q.method == 'PATCH'); t.press(EDIT, 250); t.pg.fill('#pl-fix', NEW); t.pg.route(URL, stop); t.press(SAVE, 900); t.pg.unroute(URL, stop); t.again(); t.until(lambda: len(own(db)) == 1); ok(own(db) == [(NEW, 'one', 'leaders')], 'live reword: the page closed between the two saves: the next reading finishes it', own(db)); t.done('live reword, closed between', allow=NOISE)
    def hold(t, k=1):      # the next k new rows wait until they are let go
        held = []; t.pg.route(URL, lambda r: held.append(r) if r.request.method == 'POST' and len(held) < k else r.fallback()); return held
    bad = dict(status=500, headers={**CORS, 'content-type': 'application/json'}, body='{"code":"XX000","message":"no answer"}'); stage = lambda t, i: t.press(f'#v-plan .pl-side [data-do=planstage][data-a="{i}"]', 300)
    db = Tables(picks=start); t = Live(p, db); held = hold(t); t.press(EDIT, 250); t.pg.fill('#pl-fix', NEW); t.press(SAVE, 400); stage(t, 1); held[0].fulfill(**bad); t.until(lambda: 'was not saved' in t.bad()); s = t.bad(); stage(t, 0); t.press(EDIT, 250); ok(f'“{NEW}” was not saved. Press Edit at “Talk with my anties”' in s and t.pg.input_value('#pl-fix') == NEW, 'live reword: it fails after they moved on: the page says which, and the words are in the box', s); t.press(SAVE, 900); ok(own(db) == [(NEW, 'one', 'leaders')], 'live reword: and can be saved from there', own(db)); t.done('live reword, moved on', allow=NOISE)
    db = Tables(picks=start); t = Live(p, db); t.press(EDIT, 250); t.pg.fill('#pl-fix', NEW); t.again(); t.press(EDIT, 250); ok(t.pg.input_value('#pl-fix') == NEW and not db.sent, 'live reword: words that were not saved yet are kept through a reload', t.pg.input_value('#pl-fix')); t.press('#v-plan .pl-fix .link', 200); t.press(EDIT, 200); ok(t.pg.input_value('#pl-fix') == 'Talk with my anties', 'live reword: until Cancel'); t.done('live reword, reload while typing')
    # Save again before the save before it is answered: it waits, with its box open, and the words that count are the last ones
    for works in (False, True):
        db = Tables(); t = Live(p, db); held = hold(t); t.press('#v-plan [data-do=planown]', 200); t.pg.fill('#pl-own', 'First words'); t.press('#v-plan [data-do=planadd]', 300); t.press(EDIT, 250); t.pg.fill('#pl-fix', 'Second words'); t.press(SAVE, 300); t.press(SAVE, 200)
        ok(t.text(SAVE) == 'Saving' and t.pg.input_value('#pl-fix') == 'Second words' and not db.rows, 'live reword: the idea itself is still being saved: Save waits', t.text(SAVE)); t.pg.fill('#pl-fix', 'Third words'); ok(t.text(SAVE) == 'Save', 'live reword: another letter, and Save is there to press again', t.text(SAVE)); t.press(SAVE, 200)
        if works: held[0].fallback(); t.until(lambda: [x[0] for x in own(db)] == ['Third words']); t.again(); ok([x[0] for x in own(db)] == ['Third words'] and 'Second' not in t.text('#v-plan .pl-list') and 'First' not in t.text('#v-plan .pl-list'), 'live reword: that save works: only the last words are left', own(db))
        else: held[0].fulfill(**bad); t.until(lambda: 'did not go through' in t.bad()); ok(not own(db) and t.pg.input_value('#pl-own') == 'Third words' and not t.pg.locator('#pl-fix').count() and 'First' not in t.text('#v-plan .pl-list'), 'live reword: that save fails: the last words are in the box to add it, and nothing else', [own(db), t.pg.input_value('#pl-own')]); t.press('#v-plan [data-do=planadd]', 900); ok([x[0] for x in own(db)] == ['Third words'], 'live reword: and Add it saves them once', own(db))
        t.done('live reword, before the first answer', allow=NOISE)
    for works in (False, True):
        db = Tables(picks=start); t = Live(p, db); held = hold(t)
        for w in ('Second words', 'Third words'): t.press(EDIT, 250); t.pg.fill('#pl-fix', w); t.press(SAVE, 300)
        if works:
            held[0].fallback(); t.until(lambda: own(db) == [('Third words', 'one', 'leaders')]); t.pg.wait_for_timeout(500); t.press('#v-plan .pl-row:has-text("Third words") .pl-pick', 600); t.again(); t.pg.wait_for_timeout(500); ok(not own(db) and t.pg.locator('#v-plan .pl-row:has-text("words")').count() == 1 and 'anties' not in t.text('#v-plan .pl-list'), 'live reword: twice in a row: the last words only, and taken out, none of the older ones comes back', [own(db), t.text('#v-plan .pl-list')[-90:]])
        else:
            held[0].fulfill(**bad); t.until(lambda: 'did not go through' in t.bad()); ok(own(db) == [('Talk with my anties', 'one', 'leaders')] and t.pg.input_value('#pl-fix') == 'Third words', 'live reword: twice in a row, and the first of them fails: the old idea is as it was, and the last words are in its box', [own(db), t.pg.input_value('#pl-fix')]); t.press(SAVE, 900); ok(own(db) == [('Third words', 'one', 'leaders')], 'live reword: and Save saves them', own(db))
        t.done('live reword, twice in a row', allow=NOISE)
    for what in ('Cancel', 'another letter', 'Clear'):      # a Save that waits, and what they do meanwhile
        db = Tables(picks=start); t = Live(p, db); held = hold(t)
        for w in ('Second words', 'Third words'): t.press(EDIT, 250); t.pg.fill('#pl-fix', w); t.press(SAVE, 300)
        if what == 'Clear': t.press('#v-plan [data-do=planclear]', 300)
        else:
            if what == 'Cancel': t.press('#v-plan .pl-fix .link', 200); t.press(EDIT, 250)
            t.pg.fill('#pl-fix', 'Half a wo')
        held[0].fallback(); t.pg.wait_for_timeout(1200)
        if what == 'Clear': ok(not own(db), 'live reword: cleared while Save waits: the month stays clear', own(db)); t.press(BACK, 900); t.press(EDIT, 250); ok(own(db) == [('Second words', 'one', 'leaders')] and t.pg.input_value('#pl-fix') == 'Third words', 'live reword: brought back, the words that were not saved are still in its box', [own(db), t.pg.input_value('#pl-fix')])
        else: ok(own(db) == [('Second words', 'one', 'leaders')] and t.pg.input_value('#pl-fix') == 'Half a wo', f'live reword: {what} while Save waits: nothing is saved that Save was not pressed for', [own(db), t.pg.locator('#pl-fix').count()])
        t.done(f'live reword, {what} while it waits')
    db = Tables(picks=start); t = Live(p, db); held = hold(t); t.press(EDIT, 250); t.pg.fill('#pl-fix', 'Second words'); t.press(SAVE, 300); [t.press(f'#v-plan .pl-row:has-text("Second words") {x}', 300) for x in ('.pl-pick', '[data-do=planforget]')]; held[0].fallback(); t.pg.wait_for_timeout(900); t.again(); t.pg.wait_for_timeout(500); ok(not own(db) and 'anties' not in t.text('#v-plan .pl-list') and 'Second' not in t.text('#v-plan .pl-list'), 'live reword: deleted while it is being saved: neither the new one nor the old one comes back', own(db)); t.done('live reword, deleted meanwhile')
    two = [dict(own_title='Old A', own_stage='g'), dict(own_title='Old B', own_stage='g')]; at = lambda w: f'#v-plan .pl-row:has-text("{w}")'
    def stuck(picks, words):      # the new words are saved, and the old ones cannot be removed
        db = Tables(picks=picks); t = Live(p, db); stop = no(lambda q: q.method == 'PATCH'); t.pg.route(URL, stop); n = []; t.pg.on('request', lambda q: n.append(q.method) if 'plan_picks' in q.url else None)
        for a, b in words: t.press(f'{at(a)} [data-do=planedit]', 250); t.pg.fill('#pl-fix', b); t.press(SAVE, 900)
        return db, t, n, lambda: t.pg.unroute(URL, stop)
    db, t, n, free = stuck(two, [('Old A', 'New A'), ('Old B', 'New B')]); k = len(n); t.pg.wait_for_timeout(1500); ok(k < 14 and len(n) == k, 'live reword: two that cannot be finished do not keep asking', [k, len(n)]); free(); t.again(); t.until(lambda: len(own(db)) == 2); ok([x[0] for x in own(db)] == ['New A', 'New B'], 'live reword: and are finished with the next reading', own(db)); t.done('live reword, two stuck', allow=NOISE)
    for how in ('taken out', 'deleted'):
        db, t, n, free = stuck(two[:1], [('Old A', 'New A')]); free(); t.press(f'{at("New A")} .pl-pick', 600)
        if how == 'deleted': t.press(f'{at("New A")} [data-do=planforget]', 600)
        t.again(); t.pg.wait_for_timeout(600); ok([x[0] for x in own(db)] == ['Old A'] and 'Old A' in t.text('#v-plan .pl-list'), f'live reword: both were there, and the new one is {how}: the old one stays', own(db)); t.press(f'{at("Old A")} [data-do=planedit]', 250); ok(t.pg.input_value('#pl-fix') == 'Old A', 'live reword: and is edited from its own words'); t.done(f'live reword, the new one {how}', allow=NOISE)
    db, t, n, free = stuck(two[:1], [('Old A', 'New A'), ('New A', 'Newer A')]); free(); t.again(); t.until(lambda: len(own(db)) == 1); ok([x[0] for x in own(db)] == ['Newer A'], 'live reword: worded anew twice while nothing can be removed: the last words are left', own(db)); t.done('live reword, a chain', allow=NOISE)
    db = Tables(picks=start); t = Live(p, db); held = hold(t); t.press(EDIT, 250); t.pg.fill('#pl-fix', NEW); t.press(SAVE, 300); t.press('#v-plan [data-do=planclear]', 300); held[0].fulfill(**bad); t.pg.wait_for_timeout(1200); ok(not own(db) and not t.on('G1') and not t.pg.locator('#pl-fix').count() and 'anties' not in t.text('#v-plan .pl-list'), 'live reword: cleared while it is being saved, and that save fails: the month stays clear', [own(db), t.text('#v-plan .pl-list')[-90:]]); t.press(BACK, 900); ok([x[0] for x in own(db)] == [NEW], 'live reword: and Bring back brings the new words', own(db)); t.done('live reword, cleared meanwhile', allow=NOISE)
    db = Tables(picks=[dict(own_title='Old words', own_stage='g', own_builds='nolonger')]); t = Live(p, db); t.press(EDIT, 250); t.press(SAVE, 600); ok(not db.sent, 'live reword: a goal the year no longer has: Save without a change writes nothing', db.sent); t.press(EDIT, 250); t.pg.fill('#pl-fix', 'New words'); t.press(SAVE, 900); ok(own(db) == [('New words', '', 'nolonger')], 'live reword: and it is kept with new words', own(db)); t.done('live reword, an old goal')
    # a number that is being typed goes with it
    db = Tables(picks=start); t = Live(p, db); i = db.rows[0]['id']; t.num(i).fill('two a month'); t.press('#v-plan [data-do=planedit]', 100); t.pg.fill('#pl-fix', 'Talk with my aunties'); t.press('#v-plan .pl-fix .btn', 1200); ok(own(db) == [('Talk with my aunties', 'two a month', 'leaders')], 'live reword: with the number that was just typed', own(db)); t.again(); ok('two a month' in t.pg.eval_on_selector_all('#v-plan input.pl-n', 'l => l.map(x => x.value)'), 'live reword: also when it is read again'); t.done('live reword, a number')
    db = Tables(picks=start); t = Live(p, db); t.press('#v-plan [data-do=planedit]', 250); t.pg.fill('#pl-fix', 'Talk with my aunties'); t.pg.context.set_offline(True); t.press('#v-plan .pl-fix .btn', 400); ok('offline' in t.bad() and t.pg.input_value('#pl-fix') == 'Talk with my aunties' and not db.sent, 'live reword: offline nothing is sent, and the words stay in the box', t.bad()); t.pg.context.set_offline(False); t.done('live reword, offline', allow=NOISE + ('ERR_INTERNET_DISCONNECTED',))

@test
def live_readers(p):
    """R3-6: on the real tracker, with the reading screen on: the admins by name; with it off, not a word"""
    class Team(Tables):
        theirs = True
        def setup(self, rec): super().setup(rec); l = [a for a in rec.data['advocates'] if a['id'] != self.me]; [a.update(is_admin=False, is_active=True) for a in l]; l[0].update(is_admin=True, full_name='Kai Made-Up'); l[1].update(is_admin=True, full_name='Lani Made-Up'); l[2].update(is_admin=True, is_active=False, full_name='Gone Made-Up')
    t = Live(p, Team(marked=True, admin=False)); s = t.text('#v-plan .pl-readers'); ok(s in ('Kai and Lani, the admins, can read your plan, to help you.', 'Lani and Kai, the admins, can read your plan, to help you.'), 'live readers: the admins who are there, by name', s); t.done('live readers')
    db = Team(marked=True, admin=False); db.theirs = False; t = Live(p, db); ok('can read your plan' not in t.text('#v-plan'), 'live readers: while the switch is off, not a word'); t.done('live readers, off')

@test
def live_own_stays(p):
    """R1-4 on the real tracker: what is taken out is there on every device, and what is removed is gone on every device; no row is ever deleted"""
    db = Tables(); t = Live(p, db); own = lambda: next((r for r in db.rows if r['own_title']), None); t.press('#v-plan [data-do=planown]', 200); t.pg.fill('#pl-own', 'Talk with my aunties'); t.press('#v-plan [data-do=planadd]', 600); i = own()['id']; at = f'#v-plan .pl-row[data-id="{i}"]'; t.num(i).fill('two'); leave(t); t.pg.wait_for_timeout(600)
    t.pick(i); ok(own()['removed_at'], 'live own stays: taken out'); t.again(); ok(t.pg.locator(at).count() == 1 and not t.on(i), 'live own stays: read again, it is in the list, not picked', t.text('#v-plan .pl-list')[-200:]); t.pick(i); ok(own()['removed_at'] is None and t.num(i).input_value() == 'two', 'live own stays: one press brings it back, with its number', own())
    t.pick(i); db.wrong = '500'; t.press(at + ' [data-do=planforget]', 800); ok(t.pg.locator(at).count() == 1 and 'did not go through' in t.bad(), 'live own stays: a Delete that failed leaves it there and says so', t.bad()); t.press(at + ' [data-do=planforget]', 700); t.again(); ok(t.pg.locator(at).count() == 0 and own() and own()['removed_at'].startswith('2000'), 'live own stays: removed, it is gone for good from the page, and the row is only marked', own())
    ok({x[0] for x in db.sent} == {'POST', 'PATCH'}, 'live own stays: nothing is deleted'); t.done('live own stays', allow=NOISE)

@test
def live_years(p):
    # Christmas Eve 2026: the plan opens on January. December has no goals of its own, and shows 2027's by their own year; so does a year after the last one
    db = Tables(years=[year_of(2027, 10)]); t = Live(p, db, on=datetime.datetime(2026, 12, 24, 20, 0)); g = lambda: t.text('#v-plan .pl-rail .pl-goals'); m = lambda: t.text('#v-plan .pl-month b')
    ok('January 2027' in m() and '2027 goals' in g() and '10 sign-ups' in g(), 'live years: opens on January 2027 with its goals', [m(), g()])
    t.press('#v-plan [data-do=planmonth][data-a="-1"]', 300); ok('December 2026' in m() and '2027 goals' in g() and '2026 goals' not in g(), 'live years: December 2026 names the 2027 goals as 2027\'s', [m(), g()])
    for _ in range(13): t.press('#v-plan [data-do=planmonth][data-a="1"]', 120)
    ok('January 2028' in m() and '2027 goals' in g(), 'live years: 2028 shows the last ones there are', [m(), g()]); t.done('live years')
    db = Tables(); t = Live(p, db, on=datetime.datetime(2026, 12, 10, 20, 0)); a = [m(), g()]; t.press('#v-plan [data-do=planmonth][data-a="1"]', 300); ok('9 sign-ups' in a[1] and '2026 goals' in a[1] and '10 sign-ups' in g() and '2027 goals' in g(), 'live years: each year has its own', [a, g()]); t.done('live years, two')

def run(names):
    with sync_playwright() as p:
        for name in names:
            print(f'--- {name}', flush=True); t0 = time.time()
            try: T[name](p)
            except Exception as e: ok(False, f'{name}: the test stopped', str(e)[:600])
            print(f'    {name}: {time.time() - t0:.0f} s', flush=True)

names = [n for n in T if not ONLY or n in ONLY]
if len(names) < 2:
    run(names); passed, failed = sum(L.res), len(L.res) - sum(L.res)
else:      # several tests at once, each in its own process, so the whole file takes about a minute; printed in the file's order
    alone = lambda n: subprocess.run([sys.executable, __file__, BASE, f'--only={n}'], capture_output=True, text=True)
    passed = failed = 0
    with ThreadPoolExecutor(4) as pool:
        for n, r in zip(names, pool.map(alone, names)):
            lines = [l for l in r.stdout.splitlines() if not re.match(r'\d+ passed, \d+ failed$', l)]; print('\n'.join(lines), flush=True)
            a, z = sum(l.startswith('PASS ') for l in lines), sum(l.startswith('FAIL ') for l in lines)
            if r.returncode and not z: print(f'FAIL {n}: the process stopped  [{r.stderr[-600:]}]'); z = 1
            passed += a; failed += z
print(f'{passed} passed, {failed} failed')
sys.exit(1 if failed else 0)
