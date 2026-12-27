# Smoke test of the copy about to be published (R-422, .github/workflows/pages.yml). Opens the team's two apps, Staff v6 (the
# team's address) and Next Up, in the practice copy, each in a fresh browser at a laptop's and a phone's size, and fails if one does
# not draw within 30 seconds, throws, logs a console error, or asks this site for a file that is missing or fails.
# Why these two: the tracker is for the team only (R-449, Nate 27 Dec 2026). Until then this loaded the public page on live data, and
# one slow answer from the database stopped the team's own updates from being published (R-448). The practice copy reads no database.
# Staff v6 loads a few trimmed files (pub/art.js, suggest.js, ui.js, titles.js, icons.js), so the trimming itself is still tried here.
#   python3 tools/trim_smoke.py http://127.0.0.1:8852/          base address of the copy to test
#   python3 tools/trim_smoke.py --serve <dir> <port>            serve <dir> on 127.0.0.1:<port> (backlog 256: python's
#                                                               own `http.server` drops connections on module-heavy pages)
# TRIM_CHROME=chrome launches the machine's installed Google Chrome (GitHub's runners have it, so no browser download);
# otherwise Playwright's own Chromium.
import sys, os, functools, http.server

if len(sys.argv) > 1 and sys.argv[1] == '--serve':
    class Server(http.server.ThreadingHTTPServer):
        request_queue_size = 256
        daemon_threads = True
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    handler = functools.partial(Quiet, directory=sys.argv[2])
    Server(('127.0.0.1', int(sys.argv[3])), handler).serve_forever()
    sys.exit(0)

from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8832/').rstrip('/') + '/'
HOST = urlparse(BASE).netloc

V = "const v = e => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };"
# Staff v6: its page has words, and neither of its two loading screens is left (a phone hides its heading, so that is not asked for).
STAFF6 = "() => { " + V + " const m = document.querySelector('#main'); return !!m && v(m) && !m.matches('.sv-load, [aria-busy=true]') && !document.querySelector('.boot0') && m.innerText.trim().length > 60; }"
# Next Up says so itself when it is ready; it says the same when a file did not arrive, and then the page carries "failed" (nextup.html).
NEXTUP = "() => { " + V + " const r = document.documentElement, p = document.querySelector('#page'); return r.dataset.ready === '1' && !r.classList.contains('failed') && v(p) && p.innerText.trim().length > 40; }"

LAPTOP, PHONE = (1440, 900), (390, 844)
CHECKS = [
    ('the team address',       'index.html?demo=1&as=KR', LAPTOP, STAFF6),
    ('Staff v6, phone',        'staff6.html?demo=1&as=KR', PHONE, STAFF6),
    ('Staff v6, a bill',       'staff6.html?demo=1&as=KR#/bill/HB1562', LAPTOP, STAFF6),
    ('Next Up, laptop',        'nextup.html?demo=1&as=KR', LAPTOP, NEXTUP),
    ('Next Up, phone',         'nextup.html?demo=1&as=KR', PHONE, NEXTUP),
    ('Next Up, a bill',        'nextup.html?demo=1&as=KR#bill/HB1523', LAPTOP, NEXTUP),
    ('My Plan',                'nextup.html?demo=1&as=CC#plan', LAPTOP, NEXTUP),
]

def run(pw, path, size, pred):
    kw = {'channel': 'chrome'} if os.environ.get('TRIM_CHROME') == 'chrome' else {}
    br = pw.chromium.launch(**kw)
    try:
        ctx = br.new_context(viewport={'width': size[0], 'height': size[1]})
        pg = ctx.new_page(); bad = []
        pg.on('pageerror', lambda e: bad.append('page error: ' + str(e)[:200]))
        pg.on('console', lambda m: bad.append('console error: ' + m.text[:200]) if m.type == 'error' and 'favicon' not in m.text else None)
        pg.on('response', lambda r: bad.append('HTTP %d %s' % (r.status, r.url[-90:])) if urlparse(r.url).netloc == HOST and r.status >= 400 else None)
        pg.on('requestfailed', lambda r: bad.append('request failed %s (%s)' % (r.url[-90:], r.failure)) if urlparse(r.url).netloc == HOST and 'ERR_ABORTED' not in str(r.failure) else None)
        pg.goto(BASE + path, wait_until='domcontentloaded')
        t0 = pg.evaluate('performance.now()')
        try:
            pg.wait_for_function(pred, timeout=30000)
        except Exception:
            bad.append('did not draw within 30 s')
        t = pg.evaluate('performance.now()')
        pg.wait_for_timeout(1500)   # a late module or a late error still counts
        return bad, t / 1000
    finally:
        br.close()

fails = 0
with sync_playwright() as pw:
    for name, path, size, pred in CHECKS:
        # A slow machine, or a font or library from another site that does not answer, is not this copy's fault: tried once more.
        for attempt in (1, 2):
            try:
                bad, secs = run(pw, path, size, pred)
            except Exception as e:
                bad, secs = ['crashed: ' + str(e)[:200]], 0
            if not bad: break
            if attempt == 1: print('retry %-28s %s' % (name, '; '.join(bad[:2])[:160]))
        if bad: fails += 1
        print('%-5s %-28s %5.1fs%s' % ('FAIL' if bad else 'ok', name, secs, ('  ' + '; '.join(bad[:4])) if bad else ''))
print('%d of %d checks failed' % (fails, len(CHECKS)) if fails else 'all %d checks passed on %s' % (len(CHECKS), BASE))
sys.exit(1 if fails else 0)
