# Home's last grey sentence between sessions comes without the library (R-428, R-423 follow-up 4).
# A returner's Home draws early from the first answer (pub/core.js earlyPage). Between sessions it has one grey bar left, "In 2026, N bills
# HIPHI backed became law", which used to wait for the light read (7 columns, R-421) through the database library. Now the light read is asked
# right after the early draw with a plain fetch (core.js plainRecapLite) and fills the sentence while the library is still not in.
#   python3 tests/early_recap.py [base]   base defaults to http://localhost:8832
# The live path (no ?demo=1: the practice copy never takes the early draw): the database is the real one, read-only; nothing is written or
# counted (the privacy signal is set). The library's file is HELD (a Playwright route answers nothing until the test lets it go), so the early
# screen cannot be replaced meanwhile. Checks, each in a browser of its own:
#   - the sentence is on the early screen while the library is held, the light read was asked once, after the draw and before the library
#   - after the library is let in, the page is complete, the sentence is the same, and the light read was still asked once (not a second time)
#   - a light read that fails (500 the first time) leaves the sentence grey while the library is held, no error; after the library comes
#     the start asks again through it and the sentence fills (two asks in all, the second after the library)
#   - no page error and no ReferenceError or TypeError in the console
# In session (January) Home has no such sentence and the test says so and passes nothing it cannot check.
import json, re, sys, time, urllib.request
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8832').rstrip('/')
if BASE.endswith('.html'): BASE = BASE.rsplit('/', 1)[0]
DB = 'https://eivzjbnygscguqqiiuvh.supabase.co/rest/v1/'
KEY = 'sb_publishable_uvEtw8ru3zB9lDOxAjzrUA_JEFvKyul'   # the publishable key already in track.html
LITE = re.compile(r'/rest/v1/public_all_bills\?select=id(%2C|,)bill_number(%2C|,)session_year')   # the 7-column light read (core.js RECAP_TILE_COLS)
LIB = re.compile(r'supabase-js')
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
QUIET = "Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });"
PHONE = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
SENTENCE = re.compile(r'In \d{4}, \d+ bills? HIPHI backed became law')
res = []
def ok(c, m): res.append(bool(c)); print('PASS' if c else 'FAIL', m)

req = urllib.request.Request(DB + 'public_issues?select=id&order=sort_order&limit=3', headers={'apikey': KEY})
ISSUES = [r['id'] for r in json.load(urllib.request.urlopen(req, timeout=30))]
ok(len(ISSUES) == 3, f'three issues to follow ({len(ISSUES)})')
INIT = QUIET + f"""
try {{ localStorage.setItem('hiphi_wiz', '{{"done":true}}'); localStorage.setItem('hiphi_issue_follows', {json.dumps(json.dumps(ISSUES))}); }} catch (e) {{}}
"""
STATE = """() => { const m = document.querySelector('#main'), t = m ? m.innerText.replace(/\\s+/g, ' ').trim() : '';
  const mk = performance.getEntriesByName('hiphi-early-screen')[0];
  return { text: t, mark: mk ? performance.timeOrigin + mk.startTime : null, card: document.body.classList.contains('bootfail'),
    skel: document.querySelectorAll('#main .skel, #main .skelpage').length } }"""

def run(name, fail_first_light):
    with sync_playwright() as p:
        br = p.chromium.launch(); ctx = br.new_context(**PHONE); ctx.add_init_script(INIT); pg = ctx.new_page()
        errs, asks, held, state = [], [], [], {'lib_in': False}
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and re.search(r'ReferenceError|TypeError|is not defined', m.text) else None)
        pg.on('request', lambda r: asks.append((time.time() * 1000, state['lib_in'])) if LITE.search(r.url) and r.method == 'GET' else None)
        def lib(route):   # the library's file waits until the test lets it in
            if state['lib_in']: route.continue_()
            else: held.append(route)
        pg.route(LIB, lib)
        if fail_first_light:
            n = []
            def light(route):
                n.append(1)
                if route.request.method == 'OPTIONS': route.fulfill(status=204, headers=CORS)
                elif len(n) == 1: route.fulfill(status=500, headers={**CORS, 'content-type': 'application/json'}, body='{"message":"canceling statement due to statement timeout","code":"57014"}')
                else: route.continue_()
            pg.route(LITE, light)
        pg.goto(BASE + '/track.html#/', wait_until='domcontentloaded')
        try: pg.wait_for_function("() => !!performance.getEntriesByName('hiphi-early-screen').length", timeout=45000)
        except Exception: pass
        s = pg.evaluate(STATE)
        if not s['mark']:
            ok(False, f'{name}: the early screen was drawn'); br.close(); return
        if fail_first_light:
            pg.wait_for_timeout(4000)   # long enough for the failed answer to be in
            s = pg.evaluate(STATE)
            ok(not SENTENCE.search(s['text']), f'{name}: the failed light read leaves the sentence out while the library is held')
            ok(len(asks) == 1 and not asks[0][1], f'{name}: it was asked once, before the library ({len(asks)} asks)')
        else:
            try: pg.wait_for_function("() => /In \\d{4}, \\d+ bills? HIPHI backed became law/.test(document.querySelector('#main')?.innerText || '')", timeout=12000)
            except Exception: pass
            s = pg.evaluate(STATE)
            if not SENTENCE.search(s['text']) and 'on break' not in s['text']:
                print(f'SKIP {name}: Home is not between sessions now (no "on break" line): nothing to check'); br.close(); return
            ok(SENTENCE.search(s['text']), f'{name}: the sentence is on the early screen while the library is held')
            ok(len(held) > 0 or not state['lib_in'], f'{name}: the library was not in meanwhile (held {len(held)} request(s))')
            ok(len(asks) == 1, f'{name}: the light read was asked once ({len(asks)})')
            ok(asks and s['mark'] <= asks[0][0] + 100 and not asks[0][1], f'{name}: asked right after the early draw, before the library')
        before = (SENTENCE.search(s['text']) or [None])[0]
        state['lib_in'] = True
        for r in held:
            try: r.continue_()
            except Exception: pass
        try: pg.wait_for_function("() => !!document.querySelector('#main') && !document.querySelector('#main .skelpage') && /In \\d{4}, \\d+ bills? HIPHI backed became law/.test(document.querySelector('#main').innerText)", timeout=40000)
        except Exception: pass
        pg.wait_for_timeout(1500)
        s = pg.evaluate(STATE)
        after = (SENTENCE.search(s['text']) or [None])[0]
        ok(after, f'{name}: the page is complete with the sentence ("{after}")')
        ok(not s['card'], f'{name}: no failure card')
        if before: ok(before == after, f'{name}: the sentence did not change when the whole page came ({before!r} then {after!r})')
        if fail_first_light: ok(len(asks) == 2 and asks[1][1], f'{name}: the start asked again through the library, once ({len(asks)} asks)')
        else: ok(len(asks) == 1, f'{name}: the light read was still asked once after the whole page came ({len(asks)})')
        ok(not errs, f'{name}: no page error, ReferenceError or TypeError ({errs[:2]})')
        br.close()

run('works', False)
run('fails-once', True)
print(f'\n{sum(res)} of {len(res)} checks passed')
sys.exit(0 if all(res) else 1)
