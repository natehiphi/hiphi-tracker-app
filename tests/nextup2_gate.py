# Next Up 2 LIVE (R-451): who gets in while it is being tried out (nextup2/gate.js), against the fake Supabase (tests/fake_supa.py) with the real gate standing: gate=True. Nate gets in. Anybody
# else who is signed in reads one line and a link to Next Up, and nothing of the tracker is read or saved for them: no bill, and not even the first sign-in's claim_advocate. The practice copy
# opens for everybody. A sign-in link opens as it does in Next Up.
#   python3 tests/nextup2_gate.py [base]     base defaults to http://127.0.0.1:8833
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from fake_supa import install
BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/'); SHOTS = next((a[8:] for a in sys.argv if a.startswith('--shots=')), None)
LINE = 'Next Up 2 is being tried out by Nate first.'; READY = "document.documentElement.dataset.ready === '1'"
res = []
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  [{str(note)[:400]}]' if note and not c else ''), flush=True)

class Page:
    def __init__(self, br, at='', email=None, size=(1440, 900), setup=None, before=None):
        w, h = size; self.c = br.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); self.errs, self.rec = [], None
        if email: self.rec = install(self.c, me_email=email, gate=True)
        if setup: setup(self.rec)
        self.pg = self.c.new_page(); self.pg.on('pageerror', lambda e: self.errs.append(str(e)))
        if before: before(self.pg)
        self.pg.goto(BASE + '/nextup2.html' + at, wait_until='load', timeout=30000); self.pg.wait_for_function(READY, timeout=30000); self.pg.wait_for_timeout(2500)      # new bills are read 1.5 seconds after the page opens
    def text(self): return ' '.join(self.pg.inner_text('body').split())
    def read(self): return sorted({r['path'].split('/')[-1] for r in self.rec.reads})
    def quiet(self, tag, people=True):
        r = self.read(); ok(r == (['advocates'] if people else []), f'{tag}: ' + ('only who they are is read, no bill' if people else 'nothing is read'), r)
        ok(not self.rec.writes and not self.rec.rpcs, f'{tag}: nothing is saved, and no function of the database is called', [self.rec.writes[:2], self.rec.rpcs[:2]])
        left = self.pg.evaluate("[...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter(k => /^(nu2|nextup|hiphi)/.test(k))"); ok(not left, f'{tag}: nothing is kept in the browser', left)
    def shot(self, n):
        if SHOTS: self.pg.screenshot(path=f'{SHOTS}/gate-{n}.png')
    def done(self, tag): ok(not self.errs, f'{tag}: no script error', self.errs[:2]); self.c.close()

def lead_admin(rec): rec.me.update(is_admin=True)
def no_admin(rec): rec.me.update(is_admin=False)

with sync_playwright() as p:
    br = p.chromium.launch()
    # Nate
    for size in ((1440, 900), (390, 844)):
        t = Page(br, email='nate@example.com', size=size); s = t.text(); tag = f'Nate, {size[0]}'
        ok(t.rec.me['initials'] == 'NT' and t.rec.me['is_admin'], f'{tag}: the stand-in has him as the admin NT', t.rec.me)
        ok(t.pg.locator('#v-next-up').is_visible() and LINE not in s and 'bills' in t.read(), f'{tag}: gets in, and the bills are read', [s[:200], t.read()])
        ok(t.pg.title() == 'Next Up 2, HIPHI', f'{tag}: the tab says Next Up 2', t.pg.title()); t.done(tag)
    # everybody else
    for who, email, setup, ini in (('Kris, who approves', 'kris@example.com', None, 'KR'), ('Lauren, made an admin', 'lauren@example.com', lead_admin, 'LR'), ('Nate, no admin any more', 'nate@example.com', no_admin, 'NT')):
        for size in ((1440, 900), (390, 844)):
            t = Page(br, email=email, size=size, setup=setup); tag = f'{who}, {size[0]}'; ok(t.rec.me['initials'] == ini, f'{tag}: signed in as {ini}', t.rec.me['initials'])
            ok(LINE in t.text() and not t.pg.locator('#v-next-up').count(), f'{tag}: the line, and no page behind it', t.text()[:200])
            a = t.pg.locator('a[href="nextup.html"]'); ok(a.count() == 1 and a.is_visible() and a.bounding_box()['height'] >= 44, f'{tag}: one link to Next Up', a.count())
            ok(t.pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), f'{tag}: nothing hangs out at the side'); t.shot(f'{ini}-{size[0]}'); t.quiet(tag); t.done(tag)
    # a bill's address does not get anybody past it, and neither does ?try=1
    t = Page(br, '?try=1#bill/HB1523', email='kris@example.com'); ok(LINE in t.text(), 'a bill\'s address: the same line', t.text()[:200]); t.quiet('a bill\'s address'); t.done('a bill\'s address')
    # who it is cannot be read: the page says that, and does not take Nate for somebody else
    t = Page(br, email='nate@example.com', before=lambda pg: pg.route('**/rest/v1/advocates*', lambda r: r.fulfill(status=500, headers={'access-control-allow-origin': '*'}, content_type='application/json', body='{"message":"no answer"}') if r.request.method == 'GET' else r.fallback()))
    ok('The page did not load' in t.text() and LINE not in t.text() and 'bills' not in t.read(), 'not read: it says so, and offers another try', [t.text()[:200], t.read()]); t.c.close()
    # a sign-in link, as in Next Up: nothing is used or read before Continue
    t = Page(br, '#/link/0123456789abcdef0123456789abcdef0123456789abcdef01234567', email='kris@example.com'); s = t.text(); ok('Press Continue to choose your password' in s and LINE not in s, 'a sign-in link: the page to choose a password', s[:200]); t.quiet('a sign-in link', people=False); t.done('a sign-in link')
    # the practice copy: everybody
    for ini in ('NT', 'KR', 'KV', 'LR'):
        t = Page(br, f'?demo=1&as={ini}'); ok(t.pg.locator('#v-next-up').is_visible() and LINE not in t.text() and t.pg.evaluate("window.__nextup.M.bills().length") > 20, f'practice copy, {ini}: gets in', t.text()[:200]); t.done(f'practice copy, {ini}')
    br.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
