# Next Up 2 when one of its own files does not arrive (R-438, 25 Dec 2026). None of its modules runs then, so none of them can say so: the page stood on "Getting your bills" for good. nextup2.html says it itself.
# A file refused, missing, out of date, or neither coming nor failing; on a phone and a laptop, in the practice copy and at the real address. At the real address the page never gets as far as the database here,
# and every request that is not to this server is refused.
#   python3 tests/nextup2_not_in.py [base] [--shots=folder]     base defaults to http://127.0.0.1:8833
import base64, sys
from playwright.sync_api import sync_playwright
BASE = next((a for a in sys.argv[1:] if not a.startswith('--')), 'http://127.0.0.1:8833').rstrip('/')
SHOTS = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--shots=')), '')
PHONE, LAPTOP = (390, 844), (1440, 900)
bad = n = 0
def ok(yes, what, more=''):
    global bad, n
    n += 1
    if not yes: bad += 1; print('FAIL', what, str(more)[:300])
READY = "document.documentElement.dataset.ready === '1'"
MAIN = "document.querySelector('main').innerText.split(/\\s+/).join(' ')"
SEEN = "() => { const b = document.querySelector('main .btn.main'); if (!b) return null; const r = b.getBoundingClientRect(); return [b.innerText.trim(), r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b, r.height, document.documentElement.scrollWidth <= innerWidth]; }"

def page(b, size, file, do, q='?demo=1&as=KV'):
    """a fresh visit on which one file gets `do` instead of arriving"""
    c = b.new_context(viewport={'width': size[0], 'height': size[1]}); pg = c.new_page()
    pg.route(lambda u: not u.startswith(BASE), lambda r: r.abort())
    if file: pg.route('**/' + file + '*', do)
    pg.goto(BASE + '/nextup2.html' + q, wait_until='commit'); return pg
def shot(pg, name):
    # through the browser itself: Playwright's own picture waits for a page to finish loading, and a held one never does
    if SHOTS: pg.wait_for_timeout(700); open(f'{SHOTS}/{name}.png', 'wb').write(base64.b64decode(pg.context.new_cdp_session(pg).send('Page.captureScreenshot', {'format': 'png'})['data']))

with sync_playwright() as p:
    b = p.chromium.launch()
    refuse = lambda r: r.abort()
    missing = lambda r: r.fulfill(status=404, body='not here')
    older = lambda r: r.fulfill(status=200, content_type='text/javascript', body='export const older = 1;')
    real = '?x=1'      # no ?demo: the real address
    for what, file, do, size, q in (('refused', 'nextup2/app.js', refuse, PHONE, '?demo=1&as=KV'), ('refused', 'nextup2/plan.js', refuse, LAPTOP, '?demo=1&as=KV'), ('the first file refused', 'nextup2/main.js', refuse, PHONE, '?demo=1&as=KV'),
                                    ('missing', 'nextup2/week.js', missing, LAPTOP, '?demo=1&as=KV'), ('out of date', 'nextup2/time.js', older, PHONE, '?demo=1&as=KV'), ('refused, the real address', 'nextup2/app.js', refuse, PHONE, real),
                                    ('out of date, the real address', 'nextup2/time.js', older, LAPTOP, real)):
        pg = page(b, size, file, do, q); tag = f'{file} {what}, {size[0]}'
        try: pg.wait_for_function("document.querySelector('main .sorry')", timeout=9000)
        except Exception: ok(False, f'{tag}: the page says that it did not load', pg.evaluate(MAIN)); pg.context.close(); continue
        words = pg.evaluate(MAIN); ok('The page did not load' in words and 'Check your connection' in words and 'Getting your bills' not in words, f'{tag}: says so in words, and stops saying it is getting the bills', words)
        s = pg.evaluate(SEEN); ok(s and s[0] == 'Try again' and s[1] and s[2] >= 44 and s[3], f'{tag}: Try again is in sight, can be pressed, and nothing is wider than the screen', s)
        ok(pg.locator('main [role=alert]').count() == 1, f'{tag}: a screen reader is told'); ok(not pg.locator('header nav').is_visible(), f'{tag}: no menu that leads nowhere')
        if q != real:
            pg.unroute('**/' + file + '*'); pg.click('main .btn.main'); pg.wait_for_function(READY + " && !document.querySelector('.sorry')", timeout=20000); ok(pg.locator('#v-next-up').is_visible() and pg.locator('header nav').is_visible(), f'{tag}: once the file comes, Try again opens Next Up')
        else: shot(pg, f'not-in-{size[0]}')
        pg.context.close()
    # neither comes nor fails: both sizes wait side by side
    held = []; hold = lambda r: held.append(r); slow = [(size, page(b, size, 'nextup2/plan.js', hold)) for size in (PHONE, LAPTOP)]
    slow[0][1].wait_for_timeout(15000)
    for size, pg in slow: ok(pg.evaluate(MAIN) == 'Getting your bills', f'held, {size[0]}: for 15 seconds it only says that it is getting the bills', pg.evaluate(MAIN))
    for size, pg in slow:
        pg.wait_for_function("document.querySelector('#wait .btn')", timeout=12000); words = pg.evaluate(MAIN); ok('Still getting your bills' in words, f'held, {size[0]}: then it says that it takes long', words)
        s = pg.evaluate(SEEN); ok(s and s[0] == 'Try again' and s[1] and s[2] >= 44 and s[3], f'held, {size[0]}: Try again is in sight and can be pressed', s); shot(pg, f'slow-{size[0]}')
    ok(len(held) >= 2, 'the file was asked for and held on both', len(held))
    for r in held: r.continue_()
    for size, pg in slow:
        pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(300); ok(pg.locator('#v-next-up').is_visible() and not pg.locator('#wait').is_visible() and not pg.locator('.sorry').count(), f'held, {size[0]}: when the file comes after all, Next Up opens by itself')
    # an ordinary visit, looked at again after more than 20 seconds
    pg = page(b, PHONE, None, None); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(21000)
    ok(pg.locator('#v-next-up').is_visible() and not pg.locator('.sorry, #wait .btn').count() and 'failed' not in (pg.get_attribute('html', 'class') or ''), 'an ordinary visit never shows any of this')
    b.close()
print(f'{n - bad} of {n} checks passed'); sys.exit(1 if bad else 0)
