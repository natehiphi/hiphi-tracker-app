# staff8 live start (R-432): the sign-in page, and the old link forms.
# Live loads here only READ the session: supabase-js is replaced by a stub that has nobody signed in and writes nothing, and every request
# that is not this server or Google Fonts is aborted. No email or password is ever typed, and Sign in is never pressed.
#   python3 tests/staff8_signin.py [base]    base defaults to http://127.0.0.1:8874
import sys
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8874').rstrip('/')
res = []
def ok(c, m):
    res.append(bool(c)); print('PASS' if c else 'FAIL', m, flush=True)

STUB = """export function createClient() { return { auth: { getSession: async () => ({ data: { session: null } }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signInWithPassword: async () => { throw new Error('stub: never signs in'); }, signOut: async () => {} },
  from() { throw new Error('stub: no reads'); }, rpc() { throw new Error('stub: no reads'); } }; }"""

def route(r):
    u = r.request.url
    if u.startswith(BASE): return r.continue_()
    if 'supabase-js' in u: return r.fulfill(status=200, content_type='application/javascript', body=STUB)
    if 'fonts.googleapis.com' in u: return r.fulfill(status=200, content_type='text/css', body='')
    return r.abort()

def new_page(b, w, h):
    ctx = b.new_context(viewport={'width': w, 'height': h})
    ctx.route('**/*', route)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror ' + str(e)))
    pg.on('console', lambda m: errs.append('console ' + m.text) if m.type == 'error' and 'ERR_FAILED' not in m.text else None)
    return ctx, pg, errs

def ready(pg):
    pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000)
    pg.wait_for_timeout(250)

with sync_playwright() as p:
    b = p.chromium.launch()
    # 1. live: the sign-in page, two widths
    for w, h in [(1440, 900), (390, 844)]:
        ctx, pg, errs = new_page(b, w, h)
        pg.goto(BASE + '/staff8.html'); ready(pg)
        t = pg.evaluate("""() => { const q = s => document.querySelector(s), go = q('#siGo'), r = go && go.getBoundingClientRect();
          return { h1: q('main h1')?.innerText, side: document.documentElement.scrollWidth - innerWidth, body: document.body.innerText + ' ' + document.title,
            go: r ? Math.round(r.height) : 0, email: !!q('#siEmail'), pass: !!q('#siPass'), forgot: !!q('#siForgot'), url: location.search,
            bar: !!document.querySelector('.bar'), band: !!document.querySelector('.band') }; }""")
        ok(t['h1'] == 'Staff sign in', f'{w}: live page with nobody signed in shows "Staff sign in" (got {t["h1"]!r})')
        ok(t['email'] and t['pass'] and t['forgot'], f'{w}: Email, Password and Forgot your password? are there')
        ok(t['side'] <= 0, f'{w}: no sideways scroll ({t["side"]})')
        ok(t['go'] >= 44, f'{w}: Sign in is a {t["go"]}px target')
        ok('practice' not in t['body'].lower(), f'{w}: the word "practice" is not on the page')
        ok('demo' not in t['url'], f'{w}: no ?demo was added to the address ({t["url"]!r})')
        ok(not t['bar'] and not t['band'], f'{w}: no bar and no band before sign-in')
        ok(not errs, f'{w}: no console or page error {errs[:2]}')
        ctx.close()
    # 2. live: ?as= is ignored and the old links never leave the sign-in page
    ctx, pg, errs = new_page(b, 1440, 900)
    pg.goto(BASE + '/staff8.html?as=NT#bill=HB123'); ready(pg)
    ok(pg.evaluate("document.querySelector('main h1')?.innerText") == 'Staff sign in', 'live: ?as=NT and an old link still show sign-in')
    ok(pg.evaluate("location.hash") == '#bill=HB123', 'live: the old link is left as it was while signed out (kept for after sign-in)')
    ctx.close()
    # 2b. a tab coming back (a phone switching apps, a hidden window shown) leaves the sign-in page alone: the minute tick drew Home over it on 10 Dec
    ctx, pg, errs = new_page(b, 390, 844)
    pg.goto(BASE + '/staff8.html'); ready(pg)
    pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(300)
    ok(pg.evaluate("document.querySelector('main h1')?.innerText") == 'Staff sign in', 'live: a tab coming back still shows sign-in, not Home')
    ok(not pg.evaluate("!!document.querySelector('.bar') || !!document.querySelector('.hello')"), 'live: no bar and no Home after the tab comes back')
    ok(not errs, f'live: no error after the tab comes back {errs[:2]}')
    ctx.close()
    # 3. old link forms, on the practice copy as Nate
    ctx, pg, errs = new_page(b, 1440, 900)
    pg.goto(BASE + '/staff8.html?demo=1&as=NT'); ready(pg)
    num = pg.evaluate("window.__staff8.ctx.S.bills.find(b => b.tracked !== false).bill_number.replace(/\\s/g, '')")
    iss = pg.evaluate("(window.__staff8.ctx.S.issues || []).find(i => !i.archived_at)?.id || ''")
    sp = num[:2] + ' ' + num[2:] if num[:2].isalpha() else num
    cases = [(f'#bill={num}', f'#/bill/{num}', 'bill'), (f'#bill={sp.replace(" ", "%20")}', f'#/bill/{num}', 'bill'), (f'#bill={sp}', f'#/bill/{num}', 'bill'),
      ('#emails', '#/', 'home'), ('#/review', '#/', 'home'), ('#calendar=abc123', '#/calendar', 'calendar'), (f'#/issue/{iss}', f'#/issue/{iss}', 'issue'),
      ('#/outreach/issues', '#/issues', 'issues'), ('#/setup/team', '#/team', 'team'), ('#/alerts', '#/alerts', 'alerts'), ('#/approvals', '#/', 'home'),
      ('#/partners', '#/', 'home'), ('#/outreach', '#/', 'home'), ('#/myissues', '#/', 'home'), ('#thing=1', '#/', 'home')]
    for old, want, route_name in cases:
        pg2 = ctx.new_page(); e2 = []
        pg2.on('pageerror', lambda e: e2.append(str(e)))
        pg2.goto(BASE + '/staff8.html?demo=1&as=NT' + old); ready(pg2)
        got = pg2.evaluate("({ h: location.hash, r: document.querySelector('main').dataset.route, hist: history.length, t: document.querySelector('main h1')?.innerText || '' })")
        ok(got['h'] == want and got['r'] == route_name and 'could not find' not in got['t'], f'load {old} -> {got["h"]} on "{got["r"]}" (want {want}, {route_name})')
        ok(not e2, f'load {old}: no page error')
        pg2.close()
    # the same on hashchange, in a page that is already open, and Back does not return to the old form
    pg.goto(BASE + '/staff8.html?demo=1&as=NT#/bills'); ready(pg)
    pg.evaluate("location.hash = '#/outreach/issues'"); pg.wait_for_function("location.hash === '#/issues'", timeout=5000); pg.wait_for_timeout(300)
    ok(pg.evaluate("document.querySelector('main').dataset.route") == 'issues', 'hashchange: #/outreach/issues opens Issues')
    pg.go_back(); pg.wait_for_timeout(400)
    ok(pg.evaluate("location.hash") == '#/bills', 'Back from the translated page goes to the page before, not the old form')
    pg.evaluate("location.hash = '#bill=' + %r" % num); pg.wait_for_function("location.hash.startsWith('#/bill/')", timeout=5000)
    ok(pg.evaluate("document.querySelector('main').dataset.route") == 'bill', 'hashchange: #bill=<number> opens the bill')
    ctx.close()
    # 4. the practice copy still has its band, its person switch and no live sign-out
    ctx, pg, errs = new_page(b, 1440, 900)
    pg.goto(BASE + '/staff8.html?demo=1&as=NT'); ready(pg)
    t = pg.evaluate("({ band: document.querySelector('.band')?.innerText || '', s7: !!document.querySelector('#bandS7') })")
    ok('Practice copy' in t['band'] and 'You are' in t['band'] and t['s7'], '?demo=1 still shows the practice band, "You are" and Compare in staff7')
    pg.click('#meBtn'); pg.wait_for_selector('#meMenu')
    m = pg.evaluate("({ people: document.querySelectorAll('.menu-people li').length, off: !!document.querySelector('.menu-off'), out: !!document.querySelector('#meOut') })")
    ok(m['people'] > 1 and m['off'] and not m['out'], '?demo=1 menu still has the practice person switch and the greyed Sign out')
    ok(not errs, f'?demo=1 loads with no console or page error {errs[:2]}')
    pg.goto(BASE + '/staff8.html?demo=1&as=NT#/more'); ready(pg)
    ok('Open the old app' not in pg.evaluate("document.querySelector('main').innerText"), 'practice More has no "Open the old app" row')
    ctx.close(); b.close()

print(f'{sum(res)} of {len(res)} checks passed')
sys.exit(0 if all(res) else 1)
