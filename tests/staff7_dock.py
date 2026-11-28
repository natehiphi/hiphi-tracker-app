# R-413 A4 + A13: on a phone the step page's filled button is docked at the bottom of the window (Resubmit, Approve, File), as it is on a laptop;
# the "Send back" note stays above the docked bar with the keyboard up; the File step's instruction is 16; Home's "Team:" link is 44 high; no sideways scroll.
#   python3 tests/staff7_dock.py [base]     base defaults to http://localhost:8832
import sys
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8832').rstrip('/')
res = []
def ok(c, m): res.append(bool(c)); print('PASS' if c else 'FAIL', m)

STEP = "async (k) => { const d = await import('/staff6/data.js'), s = await import('/staff7/steps.js'); return s.stepsFor(d.S.me).find(x => x.kind === k)?.id || ''; }"
BOX = "(id) => { const e = document.getElementById(id), f = document.querySelector('.sfoot'); const r = e.getBoundingClientRect(), g = f.getBoundingClientRect(); return { bottom: Math.round(r.bottom), top: Math.round(r.top), pos: getComputedStyle(f).position, ftop: Math.round(g.top), fbottom: Math.round(g.bottom), h: innerHeight, sx: document.documentElement.scrollWidth - document.documentElement.clientWidth }; }"
def scroll_end(pg): pg.evaluate("() => { window.scrollTo(0, document.documentElement.scrollHeight); document.querySelectorAll('.paper').forEach(p => p.scrollTop = p.scrollHeight); }"); pg.wait_for_timeout(250)

def open_as(br, who, w, h, hash='#/'):
    ctx = br.new_context(viewport={'width': w, 'height': h}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'{BASE}/staff7.html?demo=1&as={who}{hash}'); pg.wait_for_selector('.paper', timeout=60000)
    pg.evaluate("Promise.all([document.fonts.load('600 16px Poppins'), document.fonts.load('400 16px Lato'), document.fonts.load('700 16px Lato')])"); pg.wait_for_timeout(500)
    return pg, errs

with sync_playwright() as p:
    br = p.chromium.launch()
    for w, h, tag in ((390, 844, 'phone'), (1440, 900, 'laptop')):
        for kind, btn in (('resubmit', 'sendBtn'), ('approve', 'apBtn'), ('file', 'subBtn')):
            pg, errs = open_as(br, 'KR', w, h)
            sid = pg.evaluate(STEP, kind)
            ok(sid, f'{tag} {kind}: Kris holds the step')
            pg.evaluate(f"location.hash = '#/do/' + encodeURIComponent({sid!r})"); pg.wait_for_selector('#' + btn, timeout=20000); pg.wait_for_timeout(400)
            b = pg.evaluate(BOX, btn)
            print('   measured', tag, kind, b)
            ok(b['bottom'] <= h and b['top'] >= 0, f'{tag} {kind}: at first paint the filled button is inside the window (bottom {b["bottom"]} <= {h})')
            ok(b['pos'] == 'sticky', f'{tag} {kind}: the footer is sticky ({b["pos"]})')
            scroll_end(pg); b = pg.evaluate(BOX, btn)
            ok(b['bottom'] <= h and b['top'] >= 0, f'{tag} {kind}: still in view after scrolling to the end (bottom {b["bottom"]})')
            if w == 390: ok(b['sx'] <= 0, f'{tag} {kind}: no sideways scroll ({b["sx"]})')
            if kind == 'file':
                fs = pg.evaluate("() => { const h = document.querySelector('.stmain .sh + .hint'); return h ? [getComputedStyle(h).fontSize, h.innerText.slice(0, 40)] : null; }")
                ok(fs and fs[0] == '16px', f'{tag} file: the instruction after "The Capitol\'s form asks" is 16px ({fs})')
            if kind == 'approve' and w == 390:
                pg.click('#sbBtn'); pg.wait_for_selector('#sbNote'); pg.wait_for_timeout(300)
                pg.set_viewport_size({'width': 390, 'height': 420}); pg.wait_for_timeout(300)
                pg.focus('#sbNote'); pg.evaluate("document.getElementById('sbNote').scrollIntoView({ block: 'nearest' })"); pg.wait_for_timeout(400)
                m = pg.evaluate("() => { const n = document.getElementById('sbNote').getBoundingClientRect(), g = document.getElementById('sbGo').getBoundingClientRect(), f = document.querySelector('.sfoot').getBoundingClientRect(); return { nb: Math.round(n.bottom), ft: Math.round(f.top), gt: Math.round(g.top), gb: Math.round(g.bottom), h: innerHeight }; }")
                print('   measured send-back with 420 high window', m)
                ok(m['nb'] <= m['ft'], f'send back: the note field ends above the docked bar ({m["nb"]} <= {m["ft"]})')
                ok(m['gt'] >= 0 and m['gb'] <= m['h'], f'send back: "Send back with this note" is fully in view ({m["gt"]}-{m["gb"]} of {m["h"]})')
                y0 = pg.evaluate("scrollY"); pg.click('#sbGo'); pg.wait_for_timeout(300)
                ok(pg.locator('#sbErr').is_visible() and 'Write what should change' in pg.locator('#sbErr').inner_text(), 'send back: an empty note shows its message')
                ok(abs(pg.evaluate("scrollY") - y0) <= 80 and pg.locator('#sbErr').evaluate("e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }"), f'send back: the page does not jump ({y0} -> {pg.evaluate("scrollY")}) and the message is in view')
            ok(not errs, f'{tag} {kind}: no page error ({errs[:1]})')
            pg.context.close()
    # Home: the Team link is 44 high on a phone; no sideways scroll on Home
    pg, errs = open_as(br, 'KR', 390, 844, '#/')
    t = pg.evaluate("() => { const a = document.querySelector('.ovteam .ovlink'); return a ? Math.round(a.getBoundingClientRect().height) : -1; }")
    ok(t >= 44, f'phone home: the "Team:" link is at least 44 high ({t})')
    ok(pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") <= 0, 'phone home: no sideways scroll')
    pg.context.close(); br.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
