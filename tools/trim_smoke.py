# Smoke test of the trimmed copy of the public tracker (R-422, .github/workflows/pages.yml). Loads six screens, each in a
# fresh phone-sized browser with the privacy signal set (so no visit is counted), and fails if one does not draw within 30
# seconds, throws, logs a console error, or asks this site for a file that is missing or fails (a module, a stylesheet).
# It can be run against the repo's own files too: both must pass.
#   python3 tools/trim_smoke.py http://127.0.0.1:8852/          base address of the copy to test
#   python3 tools/trim_smoke.py --serve <dir> <port>            serve <dir> on 127.0.0.1:<port> (backlog 256: python's
#                                                               own `http.server` drops connections on module-heavy pages)
# TRIM_CHROME=chrome launches the machine's installed Google Chrome (GitHub's runners have it, so no browser download);
# otherwise Playwright's own Chromium. Live data (no ?demo=1) unless the line says practice copy; needs the network.
import sys, os, json, functools, http.server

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

# Three real issues from public_issues (as tools in backend docs/requests/R-419/measure.py): a returner who follows
# them gets the real Home. hiphi_wiz {"done":true} makes the browser a returner (pub/kernel.js firstVisit()).
ISSUES = ['05e0d6a9-4ea7-456c-b219-e3632ade358b', 'c1d39732-dbe6-4555-a78d-25c6aea046ea', '48742bb7-36d9-4b50-aae2-d19eaf0c872c']
PRIVACY = "Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });"
SEED_HOME = """
try { if (!localStorage.getItem('hiphi_wiz')) localStorage.setItem('hiphi_wiz', '{"done":true}');
      if (!localStorage.getItem('hiphi_issue_follows')) localStorage.setItem('hiphi_issue_follows', %s); } catch (e) {}
""" % json.dumps(json.dumps(ISSUES))

V = "const v = e => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };"
# Same kinds of test as tests/uptime.py (no skeleton left) and measure.py (the screen's own words visible).
# Both looks draw the welcome's heading (#st-h) and its button; the calm Home's goal row (look 4 hands over to it
# off-season, else its own words); a bill page's h1.
WELCOME = "() => { " + V + " return v(document.querySelector('#st-h')) && v(document.querySelector('.st-hellobar [data-stnext], .l4s-begin [data-stnext]')); }"
HOME = "() => { " + V + " const m = document.querySelector('#main'); return !!m && !m.querySelector('.skel') && v(m.querySelector('.cm-goal, .l4h-words')); }"
BILL = "() => { " + V + " const m = document.querySelector('#main'); const h = m && m.querySelector('h1'); return !!h && v(h) && !m.querySelector('.skel') && h.textContent.trim().length > 0; }"

# act.html (the one-ask page, one/*.js, also on the trim list): one bill's address is act.html#/<bill number>.
ACT = "() => { " + V + " const a = document.querySelector('#app'); const h = a && a.querySelector('h1'); return !!h && v(h) && !a.querySelector('.skel, [aria-busy=true]') && h.textContent.trim().length > 0; }"

CHECKS = [
    ('welcome',               'track.html#/', None, WELCOME),
    ('home (a returner)',     'track.html#/', SEED_HOME, HOME),
    ('bill SB2175',           'track.html?via=share#/bill/SB2175', None, BILL),
    ('welcome, look 4',       'track.html?look4=1#/', None, WELCOME),
    ('home (a returner), look 4', 'track.html?look4=1#/', SEED_HOME, HOME),
    ('bill SB2175, look 4',   'track.html?via=share&look4=1#/bill/SB2175', None, BILL),
    ('act.html, bill SB2175', 'act.html#/SB2175', None, ACT),
    ('practice copy, welcome', 'track.html?demo=1#/', None, WELCOME),
    ('practice copy, bill',   'track.html?demo=1#/bill/SB2175', None, BILL),
]

def run(pw, name, path, seed, pred):
    kw = {'channel': 'chrome'} if os.environ.get('TRIM_CHROME') == 'chrome' else {}
    br = pw.chromium.launch(**kw)
    try:
        ctx = br.new_context(viewport={'width': 390, 'height': 844})
        ctx.add_init_script(PRIVACY)
        if seed: ctx.add_init_script(seed)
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
    for name, path, seed, pred in CHECKS:
        # The live database sometimes does not answer in the app's 3 seconds ("unreachable", seen on the repo's own files
        # too); that is not the trimmed code's fault, so a failed check is tried once more before it counts.
        for attempt in (1, 2):
            try:
                bad, secs = run(pw, name, path, seed, pred)
            except Exception as e:
                bad, secs = ['crashed: ' + str(e)[:200]], 0
            if not bad: break
            if attempt == 1: print('retry %-28s %s' % (name, '; '.join(bad[:2])[:160]))
        if bad: fails += 1
        print('%-5s %-28s %5.1fs%s' % ('FAIL' if bad else 'ok', name, secs, ('  ' + '; '.join(bad[:4])) if bad else ''))
print('%d of %d checks failed' % (fails, len(CHECKS)) if fails else 'all %d checks passed on %s' % (len(CHECKS), BASE))
sys.exit(1 if fails else 0)
