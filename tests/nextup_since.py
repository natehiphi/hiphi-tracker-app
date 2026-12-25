# Since your last visit (R-438): the lines on Next Up and the panel with them all. The practice copy (since Friday at 3 PM), a second visit worked out from
# what the device kept (a hearing called off), and one step of a practice week.
#   python3 tests/nextup_since.py [base]     base defaults to http://127.0.0.1:8833
import sys, json
from playwright.sync_api import sync_playwright
BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8833'
res = []
def ok(c, what, more=''):
    res.append(bool(c)); print('  ok  ' if c else '  FAIL', what, '' if c else more, flush=True)
READY = "document.documentElement.dataset.ready === '1'"

def page(br, who, size, errs, url=None):
    w, h = size; c = br.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(url or f'{BASE}/nextup.html?demo=1&as={who}'); pg.wait_for_function(READY, timeout=60000); pg.wait_for_timeout(1500); return pg

with sync_playwright() as p:
    br = p.chromium.launch(); errs = []
    for size in ((1440, 900), (1280, 860), (375, 812), (390, 844)):
        phone = size[0] < 1000
        for who in ('KV', 'KR', 'SY'):
            pg = page(br, who, size, errs); tag = f'{who} {size[0]}'
            n = pg.evaluate("window.__nextup.M.bills().filter(window.__nextup.M.yoursBill).length")
            box = pg.locator('.nx-since .sn')
            if not box.count():
                ok(True, f'{tag}: nothing happened, nothing shown ({n} bills of theirs)'); pg.context.close(); continue
            said = ' '.join(box.inner_text().split())
            ok('since Friday' in said or said.startswith('Since Friday'), f'{tag}: it says since Friday', said)
            one = pg.locator('.sn-one'); lines = pg.locator('.sn-line')
            if phone: ok(one.is_visible() and not lines.first.is_visible() and one.bounding_box()['height'] >= 44, f'{tag}: one line on a phone, a finger high', said)
            else:
                ok(lines.count() <= 3, f'{tag}: three lines at most', lines.count())
                m = pg.evaluate("(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(); return [r('.nx-since').bottom, r('#v-next-up .foot').top, r('#v-next-up .foot').bottom, innerHeight]})()")
                ok(m[0] <= m[1] and m[2] <= m[3], f'{tag}: it does not lie on the quiet lines, which stay on the screen', m)
            ok(pg.evaluate("document.documentElement.scrollWidth <= innerWidth") or size[0] >= 1180, f'{tag}: no sideways scroll')
            btn = pg.locator('[data-do=sinceall]:visible').first
            if btn.count():
                btn.click(); pg.wait_for_timeout(600); rows = pg.locator('#leaf .sn-row')
                total = pg.evaluate("parseInt(document.querySelector('.sn-one').textContent)")
                ok(rows.count() == total and pg.locator('#leaf .p-h').count() >= 1, f'{tag}: the panel lists all {total}, by day', rows.count())
                first = rows.first.get_attribute('data-b') or rows.first.get_attribute('data-a'); rows.first.click(); pg.wait_for_timeout(500)
                ok(pg.locator('#leaf [data-do=back]').count() == 1, f'{tag}: a line opens its bill, with a way back')
                pg.keyboard.press('Escape'); pg.wait_for_timeout(300); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
                ok(pg.locator('.sn.sn-read').count() == 1, f'{tag}: once opened the line goes quiet, and stays')
            pg.context.close()
    # a hearing that was on the calendar at the last visit and is called off now
    pg = page(br, 'KV', (1440, 900), errs)
    mark = pg.evaluate("""(()=>{const M=window.__nextup.M, h=M.hearings().find(h=>h.bills.some(n=>M.yoursBill(M.bill(n)))), v=JSON.parse(sessionStorage.getItem('nextup:since:'+M.meId()));
      ok = 0; v.base=[`${h.code}|${h.rows[0].scheduled_at}`]; sessionStorage.setItem('nextup:since:'+M.meId(), JSON.stringify(v));
      h.cancelled = true; M.state(); window.__nextup.APP.draw(); return h.id})()""")
    pg.wait_for_timeout(600); s = ' '.join(pg.locator('.nx-since').inner_text().split())
    ok('Hearing called off' in s, 'a hearing that was there at the last visit and is called off is said first', s)
    pg.context.close()
    # a practice week: from the stop before
    pg = page(br, 'KR', (1440, 900), errs, f'{BASE}/nextup-weeks.html?week=2026-02-09&as=KR')
    pg.locator('#wk button[data-to]').first.click(); pg.wait_for_function("window.HIPHI_WEEK && window.HIPHI_WEEK.stop === 1 && " + READY, timeout=90000); pg.wait_for_timeout(2500)
    v = pg.evaluate("(()=>{const v=JSON.parse(sessionStorage.getItem('nextup:since:'+window.__nextup.M.meId())); return [v.from === window.HIPHI_WEEK.stops[0], v.stop, (document.querySelector('.nx-since')||{}).innerText||'']})()")
    ok(v[0] and v[1] == 1, 'practice week: since the stop before this one', v); print('       ', ' '.join(v[2].split()))
    ok(not errs, 'no script error', errs[:3]); br.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
