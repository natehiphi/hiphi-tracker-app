# staff8's smoke crawl (R-430, foundation): every door, the pages they link to and the first steps, as six practice people at three sizes.
# On every page: no page error, no console error, no sideways scroll, exactly one visible h1, at most one visible filled button in view,
# and at 390 wide every visible button and link in <main> at least 44px tall (inline links inside running text are left out).
# Every request that is not this server or Google Fonts is blocked, and counts as a failure.
#   python3 tests/staff8_smoke.py [base] [--quick]      base defaults to http://127.0.0.1:8871 ; --quick is KR only at 1440x900 and 390x844
import sys
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
QUICK = '--quick' in sys.argv
BASE = (args[0] if args else 'http://127.0.0.1:8871').rstrip('/')
PEOPLE = ['KR'] if QUICK else ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (390, 844)] if QUICK else [(1440, 900), (1280, 800), (390, 844)]
DOORS = ['#/', '#/calendar', '#/bills', '#/issues', '#/search?q=HB', '#/kit']
FOLLOW = 12

res = []
def ok(c, m):
    res.append(bool(c))
    print('PASS' if c else 'FAIL', m, flush=True)

FONTS = "Promise.all([document.fonts.load('600 28px Fraunces'), document.fonts.load('500 44px Fraunces'), document.fonts.load('400 17px \"Source Sans 3\"'), document.fonts.load('600 17px \"Source Sans 3\"'), document.fonts.load('700 17px \"Source Sans 3\"')])"
# go to a hash and come back once the frame has drawn it (the frame draws in the hashchange itself; one frame later the layout is settled)
GO = """h => new Promise(done => { const fin = () => requestAnimationFrame(() => requestAnimationFrame(() => done(location.hash)));
  if ((location.hash || '#/') === h) { window.__staff8.draw(); fin(); } else { addEventListener('hashchange', fin, { once: true }); location.hash = h; } })"""
CHECK = """() => { const main = document.querySelector('main'), seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const inView = e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  const inline = a => a.tagName === 'A' && getComputedStyle(a).display === 'inline';   // a link inside running text
  return { side: document.documentElement.scrollWidth - innerWidth, h1: [...main.querySelectorAll('h1')].filter(seen).map(h => h.innerText.trim()),
    filled: [...document.querySelectorAll('.btn.filled')].filter(b => seen(b) && inView(b)).map(b => b.innerText.trim()),
    small: [...main.querySelectorAll('a, button')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.tagName) + ' "' + e.innerText.trim().slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)),
    links: [...new Set([...main.querySelectorAll('a[href^="#/"]')].filter(seen).map(a => a.getAttribute('href')))], title: document.title }; }"""

def check(pg, errs, bad, tag, h, phone):
    c = pg.evaluate(CHECK)
    probs = []
    if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
    if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
    if c['side'] > 0: probs.append(f"sideways scroll by {c['side']}px")
    if len(c['h1']) != 1: probs.append(f"{len(c['h1'])} visible h1 {c['h1']}")
    if len(c['filled']) > 1: probs.append(f"{len(c['filled'])} filled buttons in view {c['filled']}")
    if phone and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
    ok(not probs, f"{tag} {h}" + (f" [{c['h1'][0]}]" if len(c['h1']) == 1 else '') + (': ' + ' ;; '.join(probs) if probs else ''))
    del errs[:]; del bad[:]
    return c['links']

with sync_playwright() as p:
    br = p.chromium.launch()
    for w, hgt in SIZES:
        for who in PEOPLE:
            tag = f'{w}x{hgt} {who}'
            ctx = br.new_context(viewport={'width': w, 'height': hgt}); errs = []; bad = []
            def block(route, bad=bad):
                u = route.request.url
                if 'fonts.g' in u: return route.continue_()
                bad.append(u); route.abort()
            ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], block)
            pg = ctx.new_page()
            pg.on('pageerror', lambda e, errs=errs: errs.append('page error: ' + str(e)))
            pg.on('console', lambda m, errs=errs: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_FAILED' not in m.text else None)
            pg.goto(f'{BASE}/staff8.html?demo=1&as={who}')
            try: pg.wait_for_selector('html[data-ready]', timeout=60000)
            except Exception as e:
                ok(False, f'{tag}: the app did not start ({str(e)[:80]}) {errs[:2]}'); ctx.close(); continue
            pg.evaluate(FONTS); pg.wait_for_timeout(300)
            done = set()
            def visit(h):
                if h in done: return []
                done.add(h); pg.evaluate(GO, h)
                return check(pg, errs, bad, tag, h, w < 900)
            for door in DOORS:
                links = visit(door)
                for h in [x for x in links if x not in done][:FOLLOW]: visit(h)
            for sid in pg.evaluate("() => window.__staff8.ctx.steps().slice(0, 3).map(s => s.id)"):
                visit('#/do/' + sid)
            visit('#/no-such-page')
            ctx.close()
    br.close()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes)')
sys.exit(1 if bad_n else 0)
