"""R-432: the live staff6 code path against the fake Supabase. Usage: python3 tests/fake_supa_check.py http://127.0.0.1:8874"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from fake_supa import install

base = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8874').rstrip('/')
results = []
def check(name, ok, note=''):
    results.append(ok); print(('PASS ' if ok else 'FAIL ') + name + (f'  ({note})' if note and not ok else ''))

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1400, 'height': 900}); page = ctx.new_page()
    errs = []
    page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errs.append(str(e)))
    rec = install(ctx, me_email='nate@example.test')
    page.goto(base + '/staff6.html', wait_until='load')
    try: page.wait_for_function("() => document.querySelectorAll('#app [data-id], #app .row, #app tr, #app li').length > 3", timeout=20000)
    except Exception: pass
    page.wait_for_timeout(2500)
    body = page.inner_text('body')
    check('past sign-in (no sign-in form)', page.locator('input[type=password]').count() == 0, body[:120])
    check('bills read from the fake', any(r['path'] == '/rest/v1/bills' for r in rec.reads))
    check('claim_advocate asked', len(rec.rpc_calls('claim_advocate')) >= 1)
    check('home drawn for the signed-in teammate', 'Your next step' in body and 'NT' in body, body[:120])
    check('no console error', not [e for e in errs if 'favicon' not in e], '; '.join(errs)[:200])
    check('nothing blocked (no other supabase host)', not rec.blocked, str(rec.blocked))
    # one simple write through the app's own code: a position change on the first bill
    r = page.evaluate("""async () => { const m = await import('./staff6/data.js'); const b = m.S.bills.find(x => x.position !== 'support');
      if (!b) return null; await m.DB.updateBill(b.id, { position: 'support' }); return [b.id, m.S.me && m.S.me.email, m.S.bills.length]; }""")
    check('app code reached (S.me set, bills loaded)', bool(r) and r[1] == 'nate@example.test' and r[2] > 0, str(r))
    w = rec.writes_to('bills', 'PATCH')
    check('PATCH bills recorded', len(w) == 1, str(rec.writes))
    if w:
        check('PATCH carries id and position', w[0]['query'].get('id') == f'eq.{r[0]}' and w[0]['body'].get('position') == 'support', str(w[0]))
    check('unknown requests: none', not rec.unknown, str(rec.unknown))
    print(f'info: {len(rec.reads)} reads, {len(rec.rpcs)} rpcs, {len(rec.functions)} function calls, {len(rec.writes)} writes')
    b.close()
ok = sum(results); print(f'{ok} of {len(results)} checks passed'); sys.exit(0 if ok == len(results) else 1)
