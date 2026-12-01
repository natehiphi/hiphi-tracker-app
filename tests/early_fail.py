# A start that fails after the early screen drew (R-423 follow-up 2) keeps the page, and a saved English still gets the early draw
# (follow-up 3). Home for a returner and a shared bill link draw from the first answer before the database library arrives
# (pub/core.js earlyPage); when the rest of the start then fails (the moving bills' read came back 500 on one live run: a statement
# timeout), pub/app.js failBoot used to replace that page with the whole "We couldn't load the tracker" card. Now it keeps the page,
# replaces the grey loading blocks with one line in the page's own place (what could not load, in plain words, and a Try again: DESIGN B-8)
# and the card comes only when the person goes to another address.
#   python3 tests/early_fail.py [base] [out]   base defaults to http://localhost:8832; pictures go to [out]
# The live path (no ?demo=1: the practice copy never takes the early draw): the page's own first question goes to the real database, read-only;
# only HIPHI's moving bills' read is answered 500 here (a Playwright route). Nothing is written or counted (the privacy signal is set).
# Checks, each in a browser of its own:
#   - Home (a returner), on a phone and a laptop: the early draw happened, the page is kept (its heading, no card), no grey block is left,
#     one line says "We couldn't load part of this page" with a Try again, and the words never say a thing is absent
#   - a shared bill link, on a phone and a laptop: the same, "part of this bill", the bill's heading kept
#   - a redraw at the same address changes nothing; another address (a tap on a link, Back) is the card; Try again reloads the page
#   - a start that fails BEFORE any early draw (the first answer itself failing) keeps today's card, Home and a bill
#   - a saved English ('hiphi_lang' = 'en') takes the early draw, and track.html does not ask for the library before it
#   - no page error and no ReferenceError or TypeError in the console
import json, os, re, sys, urllib.request
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8832').rstrip('/')
if BASE.endswith('.html'): BASE = BASE.rsplit('/', 1)[0]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'early_fail')
os.makedirs(OUT, exist_ok=True)
DB = 'https://eivzjbnygscguqqiiuvh.supabase.co/rest/v1/'
KEY = 'sb_publishable_uvEtw8ru3zB9lDOxAjzrUA_JEFvKyul'   # the publishable key already in track.html
POOL = re.compile(r'.*/rest/v1/public_all_bills\?select=\*&hiphi_position=not\.is\.null.*stage.*')   # pub/core.js loadPool0
ANSWER = re.compile(r'.*/rest/v1/rpc/public_(home|bill_page)\b.*')   # the first answer, asked at time zero (track.html)
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
QUIET = "Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });"
PHONE = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
LAPTOP = dict(viewport={'width': 1280, 'height': 800})
LIES = re.compile(r'couldn’t find|link may be old|not following any issues', re.I)   # words a failure must never be read as (B-8)
res = []
def ok(c, m): res.append(bool(c)); print('PASS' if c else 'FAIL', m)
def h500(r):
    if r.request.method == 'OPTIONS': r.fulfill(status=204, headers=CORS)
    else: r.fulfill(status=500, headers={**CORS, 'content-type': 'application/json'}, body='{"message":"canceling statement due to statement timeout","code":"57014"}')

# Three real issues (the first by the site's own order): a returner who follows them gets the real Home, not the nudge to pick issues.
req = urllib.request.Request(DB + 'public_issues?select=id&order=sort_order&limit=3', headers={'apikey': KEY})
ISSUES = [r['id'] for r in json.load(urllib.request.urlopen(req, timeout=30))]
ok(len(ISSUES) == 3, f'three issues to follow ({len(ISSUES)})')

def init(lang=''):
    return QUIET + f"""
try {{ if (!localStorage.getItem('hiphi_wiz')) localStorage.setItem('hiphi_wiz', '{{"done":true}}');
      if (!localStorage.getItem('hiphi_issue_follows')) localStorage.setItem('hiphi_issue_follows', {json.dumps(json.dumps(ISSUES))});
      {("localStorage.setItem('hiphi_lang', " + json.dumps(lang) + ');') if lang else ''} }} catch (e) {{}}
window.__libAt = null;   // when the database library was first asked for (a modulepreload of supabase-js)
new MutationObserver(() => {{ if (window.__libAt === null && document.querySelector('link[rel=modulepreload][href*="supabase-js"]')) window.__libAt = performance.now(); }}).observe(document, {{ childList: true, subtree: true }});
"""

STATE = """() => { const vis = e => !!(e && e.getClientRects().length), m = document.querySelector('#main');
  const alerts = [...document.querySelectorAll('#main [role=alert]')].filter(vis).map(e => e.innerText.replace(/\\s+/g, ' ').trim());
  return { hash: location.hash, h1: [...document.querySelectorAll('h1')].filter(vis).map(e => e.innerText.replace(/\\s+/g, ' ').trim()).join(' | '),
    text: m ? m.innerText.replace(/\\s+/g, ' ').trim() : '', alerts, again: [...document.querySelectorAll('#main [data-loadfail]')].filter(vis).length,
    skel: document.querySelectorAll('#main .skel, #main .skelpage').length, busy: document.querySelectorAll('#main [aria-busy=true]').length,
    card: document.body.classList.contains('bootfail'), mark: performance.getEntriesByName('hiphi-early-screen').length,
    markAt: (performance.getEntriesByName('hiphi-early-screen')[0] || {}).startTime ?? null, libAt: window.__libAt } }"""
SETTLED = "() => document.body.classList.contains('bootfail') || !!document.querySelector('#main .loadfail.inline')"

def run(name, view, url, routes=(), lang='', after=None, wait=SETTLED):
    """One browser: the page at `url` with `routes` answered 500; returns the state once settled. `after(pg, s)` may do more."""
    with sync_playwright() as p:
        br = p.chromium.launch(); ctx = br.new_context(**view); ctx.add_init_script(init(lang)); pg = ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and re.search(r'ReferenceError|TypeError|is not defined', m.text) else None)
        for rx in routes: pg.route(rx, h500)
        pg.goto(BASE + url, wait_until='domcontentloaded')
        try: pg.wait_for_function(wait, timeout=45000)
        except Exception: pass
        pg.wait_for_timeout(800)
        s = pg.evaluate(STATE)
        pg.screenshot(path=os.path.join(OUT, name + '.png'))   # before anything is done to the page
        if after: after(pg, s)
        ok(not errs, f'{name}: no page error, ReferenceError or TypeError ({errs[:2]})')
        br.close()
    return s

def kept(name, s, what, heading):
    ok(s['mark'] == 1, f'{name}: the early screen was drawn first')
    ok(not s['card'] and 'couldn’t load the tracker' not in s['h1'] and heading.search(s['h1']), f'{name}: the page is kept, not the card (h1 "{s["h1"]}")')
    ok(len(s['text']) > 300, f'{name}: its content is still there ({len(s["text"])} characters)')
    ok(s['skel'] == 0 and s['busy'] == 0, f'{name}: no grey loading block is left ({s["skel"]} blocks, {s["busy"]} busy)')
    ok(len(s['alerts']) == 1 and s['alerts'][0].startswith(f'We couldn’t load {what}.') and 'It’s not you' in s['alerts'][0], f'{name}: one line says what could not load, in plain words ({s["alerts"]})')
    ok(s['again'] == 1, f'{name}: with one Try again ({s["again"]})')
    ok(not LIES.search(s['text']), f'{name}: no word says a thing is absent when it only failed to load')

HOME, BILL = '/track.html#/', '/track.html?via=share#/bill/SB2175'
HOME_H, BILL_H = re.compile(r'\S'), re.compile(r'SB\s?2175')

# ---- Home, a returner: the moving bills' read fails ----
def home_more(pg, s):
    pg.evaluate('window.__keep = 1')
    pg.evaluate("window.dispatchEvent(new PopStateEvent('popstate'))")   # a redraw at the same address (a late file, a timer)
    pg.wait_for_timeout(600)
    t = pg.evaluate(STATE)
    ok(not t['card'] and t['again'] == 1 and t['text'] == s['text'], 'home phone: a redraw at the same address changes nothing')
    pg.evaluate("location.hash = '#/find'"); pg.wait_for_timeout(1000)
    t = pg.evaluate(STATE)
    ok(t['card'] and 'We couldn’t load the tracker' in t['h1'] and t['again'] == 1, f'home phone: another address is the card, with its Try again ({t["h1"]})')
    pg.screenshot(path=os.path.join(OUT, 'home-phone-card-after-tap.png'))
    with pg.expect_navigation(timeout=30000): pg.click('[data-loadfail]')
    pg.wait_for_function(SETTLED, timeout=45000); pg.wait_for_timeout(500)
    ok(pg.evaluate('window.__keep') is None, 'home phone: Try again reloads the page')
s = run('home-phone', PHONE, HOME, [POOL], after=home_more)
kept('home phone', s, 'part of this page', HOME_H)
s = run('home-laptop', LAPTOP, HOME, [POOL])
kept('home laptop', s, 'part of this page', HOME_H)

# ---- a shared bill link ----
def bill_more(pg, s):
    pg.evaluate('window.__keep = 1')
    pg.evaluate("window.dispatchEvent(new PopStateEvent('popstate'))"); pg.wait_for_timeout(600)
    t = pg.evaluate(STATE)
    ok(not t['card'] and t['again'] == 1 and t['text'] == s['text'], 'bill phone: a redraw at the same address changes nothing')
s = run('bill-phone', PHONE, BILL, [POOL], after=bill_more)
kept('bill phone', s, 'part of this bill', BILL_H)
s = run('bill-laptop', LAPTOP, BILL, [POOL])
kept('bill laptop', s, 'part of this bill', BILL_H)

# ---- a start that fails before any early draw keeps today's card ----
s = run('home-no-answer', PHONE, HOME, [ANSWER, POOL])
ok(s['card'] and 'We couldn’t load the tracker' in s['h1'] and s['mark'] == 0 and s['again'] == 1, f'home: the first answer failing too is today\'s card, no early draw ({s["h1"]}, mark {s["mark"]})')
s = run('bill-no-answer', PHONE, BILL, [ANSWER, POOL])
ok(s['card'] and 'We couldn’t load this bill' in s['h1'] and s['mark'] == 0 and s['again'] == 1, f'bill: the first answer failing too is today\'s card, no early draw ({s["h1"]}, mark {s["mark"]})')

# ---- a saved English takes the early draw ----
s = run('home-saved-en', PHONE, HOME, [POOL], lang='en')
kept('home, English saved', s, 'part of this page', HOME_H)
ok(s['libAt'] is None or (s['markAt'] is not None and s['libAt'] >= s['markAt']), f'home, English saved: the library is asked for only after the early draw (library {s["libAt"]}, draw {s["markAt"]})')
s = run('bill-saved-en', PHONE, BILL, [POOL], lang='en')
kept('bill, English saved', s, 'part of this bill', BILL_H)
ok(s['libAt'] is None or (s['markAt'] is not None and s['libAt'] >= s['markAt']), f'bill, English saved: the library is asked for only after the early draw (library {s["libAt"]}, draw {s["markAt"]})')

print(f'\n{sum(res)} of {len(res)} checks passed')
sys.exit(0 if all(res) else 1)
