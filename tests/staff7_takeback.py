# R-413 B4: "Take it back" on the waiting page of testimony I sent (practice copy only).
#   python3 tests/staff7_takeback.py [base]     base defaults to http://127.0.0.1:8939
import sys, re
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8939').rstrip('/')
res = []
def ok(c, m): res.append(bool(c)); print('PASS' if c else 'FAIL', m, flush=True)
H1 = "() => [...document.querySelectorAll('main h1')].find(h => h.getBoundingClientRect().width > 0)?.innerText.trim()"
WAIT_ROWS = "() => [...document.querySelectorAll('#hw ~ ul a.sr3[href^=\"#/waiting/\"]')].map(a => ({ href: a.getAttribute('href'), text: a.innerText.replace(/\\s+/g, ' ').trim() }))"
TODO_ROWS = "() => [...document.querySelectorAll('.srows3 a.sr3')].map(a => a.innerText.replace(/\\s+/g, ' ').trim())"

def open_as(br, who, w, h, hash='#/'):
    ctx = br.new_context(viewport={'width': w, 'height': h}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'{BASE}/staff7.html?demo=1&as={who}{hash}'); pg.wait_for_selector('.paper', timeout=60000)
    pg.evaluate("Promise.all([document.fonts.load('600 16px Poppins'), document.fonts.load('400 16px Lato'), document.fonts.load('700 16px Lato')])"); pg.wait_for_timeout(600)
    return pg, errs

def go_home(pg): pg.evaluate("location.hash = '#/'"); pg.wait_for_timeout(500)

with sync_playwright() as p:
    br = p.chromium.launch()
    # ---- the DEMO gate, in the source ----
    pg, errs = open_as(br, 'KV', 1440, 900)
    src = pg.evaluate("fetch('/staff7/take_back.js').then(r => r.text())")
    ok(re.search(r"takeBackHTML[^{]*\{\s*if \(!DEMO", src) and 'bindTakeBack() {' in src and "const b = document.getElementById('takeBack'); if (!b || !DEMO) return;" in src, 'take_back.js returns nothing unless DEMO (both the button and its binding)')
    pg.context.close()

    for w, h, tag in ((390, 844, 'phone'), (1440, 900, 'laptop')):
        pg, errs = open_as(br, 'KV', w, h)
        before_wait = len(pg.evaluate(WAIT_ROWS))
        pg.click('.srows3 .sr3'); pg.wait_for_selector('#sendBtn'); pg.wait_for_timeout(300)
        label = pg.locator('#sendBtn').inner_text(); sid = pg.evaluate("location.hash"); title = pg.evaluate(H1)
        pg.click('#sendBtn'); pg.wait_for_selector('.done'); pg.wait_for_timeout(300)
        pg.wait_for_timeout(11000)   # the 10-second Undo has passed
        go_home(pg)
        rows = pg.evaluate(WAIT_ROWS)
        ok(len(rows) == before_wait + 1, f'{tag} KV: sent "{title}", it now waits under Waiting on others ({before_wait} -> {len(rows)})')
        hid = re.sub(r'^#/do/t-[^-]+-', '', sid)   # the hearing's id: the same testimony's step for an approver carries it
        APPR = "async (hid) => { const d = await import('/staff6/data.js'), s = await import('/staff7/steps.js'); return ['KR', 'NT'].map(i => d.S.advocates.find(a => a.initials === i)).filter(Boolean).map(a => s.stepsFor(a).filter(x => x.kind === 'approve' && String(x.hearing?.id) === hid).length).reduce((x, y) => x + y, 0); }"
        n_appr = pg.evaluate(APPR, hid)
        ok(n_appr >= 1, f'{tag}: while it waits, an approver has an Approve step for it ({n_appr})')
        # open the row that holds the Take it back button
        target = None
        for r in rows:
            pg.evaluate(f"location.hash = {r['href']!r}"); pg.wait_for_selector('.paper .lead'); pg.wait_for_timeout(250)
            if pg.locator('#takeBack').count(): target = r; break
        ok(target is not None, f'{tag} KV: one waiting row shows the button')
        if not target: pg.context.close(); continue
        tb = pg.locator('#takeBack'); box = tb.bounding_box()
        ok(tb.inner_text() == 'Take it back' and box['height'] >= 43.5, f'{tag} KV: the button reads "Take it back" and is {box["height"]:.0f}px high')
        ok('You can change it and send it again. The approver is not told.' in pg.locator('.paper').inner_text() and 'It comes back to you to change.' not in pg.locator('.paper').inner_text() and pg.locator('.btn.filled').count() == 0, f'{tag} KV: the new hint line is under it, no filled button')
        ok(pg.evaluate("() => { const d = document.getElementById('openDoc'), t = document.getElementById('takeBack'); return !!d && !!t && !!(d.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING); }"), f'{tag} KV: the testimony card comes first, "Take it back" after it')
        if w == 390: ok(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), f'{tag} KV: no sideways scroll')
        pg.evaluate("() => { const b = document.getElementById('takeBack'); b.click(); b.click(); }"); pg.wait_for_timeout(1200)
        ok(pg.locator('#toastMsg').inner_text() == 'Taken back.', f'{tag} KV: the toast says "{pg.locator("#toastMsg").inner_text()}"')
        url = pg.evaluate("location.hash"); h1 = pg.evaluate(H1)
        print('   landed on', url, '| page reads:', h1, '| button:', pg.locator('#sendBtn, #makeBtn').first.inner_text() if pg.locator('#sendBtn, #makeBtn').count() else None)
        ok(url.startswith('#/do/') and h1 in ('Resubmit testimony', 'Write testimony'), f'{tag} KV: lands on the step that is his again ({url}: "{h1}")')
        bk = pg.locator('#tbBack'); bt = bk.inner_text().strip() if bk.count() else ''
        ok(bt == 'Back to Home', f'{tag} KV: Back from the step that came back reads "{bt}"')
        if bk.count(): bk.click(); pg.wait_for_timeout(600)
        ok(pg.evaluate("location.hash") in ('#/', '') and 'no longer yours' not in pg.inner_text('main'), f'{tag} KV: pressing it goes Home ({pg.evaluate("location.hash")})')
        go_home(pg)
        ok(len(pg.evaluate(WAIT_ROWS)) == before_wait and not any(r['href'] == target['href'] for r in pg.evaluate(WAIT_ROWS)), f'{tag} KV: the waiting row is gone ({before_wait} rows again)')
        ok(any(t.startswith(('Resubmit testimony', 'Write testimony')) for t in pg.evaluate(TODO_ROWS)), f'{tag} KV: the step is back in To do')
        ok(not errs, f'{tag} KV: no page error ({errs[:1]})')
        n_after = pg.evaluate(APPR, hid)
        ok(n_after == 0, f'{tag}: after taking it back neither Kris nor Nate has an Approve step for it ({n_after})')
        pg.context.close()

    # ---- a second look: Kris's waiting rows are second looks, no button ----
    pg, errs = open_as(br, 'KR', 1440, 900)
    rows = pg.evaluate(WAIT_ROWS); seen = 0; shown = 0
    for r in rows:
        pg.evaluate(f"location.hash = {r['href']!r}"); pg.wait_for_selector('.paper .lead'); pg.wait_for_timeout(250)
        seen += 1; shown += pg.locator('#takeBack').count()
    ok(seen > 0 and shown == 0, f'KR: his {seen} waiting rows (second looks and others) show no Take it back ({shown})')
    pg.context.close()

    # ---- not the sender: Kris approving something Kevin sent never sees it; and a row someone else sent ----
    pg, errs = open_as(br, 'NT', 1440, 900)
    rows = pg.evaluate(WAIT_ROWS); shown = 0
    for r in rows:
        pg.evaluate(f"location.hash = {r['href']!r}"); pg.wait_for_selector('.paper .lead'); pg.wait_for_timeout(250); shown += pg.locator('#takeBack').count()
    ok(shown == 0, f'NT: {len(rows)} waiting rows, none he did not send shows the button ({shown})')
    pg.context.close()
    print(f'{sum(res)}/{len(res)} passed')
    br.close()
sys.exit(0 if all(res) else 1)
