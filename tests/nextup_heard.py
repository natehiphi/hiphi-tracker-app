# The page for a hearing (R-438): the button in the hearing's panel, the page on a phone and a laptop, "What did you hear?" kept and saved and taken back,
# a hearing with many of our bills, one with only monitored ones, and an address that leads nowhere.
#   python3 tests/nextup_heard.py [base] [--shots=folder]     base defaults to http://127.0.0.1:8833
import sys
from playwright.sync_api import sync_playwright
BASE = next((a for a in sys.argv[1:] if not a.startswith('--')), 'http://127.0.0.1:8833').rstrip('/')
SHOTS = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--shots=')), None)
res = []
def ok(c, what, more=''):
    res.append(bool(c)); print('  ok  ' if c else '  FAIL', what, '' if c else more, flush=True)
READY = "document.documentElement.dataset.ready === '1'"
def shot(pg, n):
    if SHOTS: pg.screenshot(path=f'{SHOTS}/{n}.png')
def text(pg, s='#v-hearing'): return ' '.join(pg.inner_text(s).split())
def page(br, who, size, errs, hash=''):
    w, h = size; c = br.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f'{BASE}/nextup.html?demo=1&as={who}{hash}'); pg.wait_for_function(READY, timeout=60000); pg.wait_for_timeout(800); return pg

with sync_playwright() as p:
    br = p.chromium.launch(); errs = []
    for who in ('KV', 'SY'):
        for size in ((375, 812), (1440, 900)):
            pg = page(br, who, size, errs); tag = f'{who} {size[0]}'
            hid = pg.evaluate("window.__nextup.M.hearingsOf('SB 3076')[0].id")
            pg.evaluate("id => window.__nextup.APP.leaf('hearing', id)", hid); pg.wait_for_timeout(600)
            b = pg.locator('#leaf [data-do=athearing]'); ok(b.count() == 1 and b.bounding_box()['height'] >= 44, f'{tag}: the panel of tomorrow\'s hearing has "At the hearing"')
            b.click(); pg.wait_for_timeout(800); s = text(pg)
            ok(pg.url.endswith('#hearing/' + hid) and pg.locator('#v-hearing').is_visible() and not pg.locator('#v-lost').is_visible(), f'{tag}: it has its own address', pg.url)
            ok('Tue 17 March, 2:00 PM' in s and 'Room 325' in s and 'Judiciary' in s and 'Starts in' in s and 'Watch on YouTube' in s, f'{tag}: time, clock, room, committee, YouTube', s[:200])
            ok('We support it' in s and 'Talking points' in s and 'Where members stand' in s and 'What did you hear?' in s, f'{tag}: side, talking points, stands and the box', s[:400])
            ok(pg.evaluate("document.querySelector('#v-hearing .pg').scrollWidth <= document.querySelector('#v-hearing .pg').clientWidth + 1"), f'{tag}: no sideways scroll')
            if size[0] < 1000:
                h = pg.evaluate("document.querySelector('#v-hearing .pg').scrollHeight / document.querySelector('#v-hearing .pg').clientHeight"); print(f'       one bill: {h:.2f} phone screens')
            shot(pg, f'{size[0]}-{who}-hearing')
            pg.locator('[data-do=heardfold]').click(); pg.wait_for_timeout(500)
            ok(pg.locator('#v-hearing [data-do=pnstand], #v-hearing [data-do=stance]').count() > 3 and pg.locator('[data-do=heardfold]').get_attribute('aria-expanded') == 'true', f'{tag}: the members unfold, each can be written down')
            shot(pg, f'{size[0]}-{who}-members')
            box = pg.locator('#v-hearing textarea[data-draft^="heard:"]'); box.fill('Chair asked about enforcement.'); pg.wait_for_timeout(300)
            pg.reload(); pg.wait_for_function(READY, timeout=60000); pg.wait_for_timeout(900)
            ok(pg.locator('#v-hearing textarea[data-draft^="heard:"]').input_value() == 'Chair asked about enforcement.', f'{tag}: what is typed is kept through a reload')
            sv = pg.locator('[data-do=heardsave]'); ok(sv.bounding_box()['height'] >= 44 and 'Goes by' in text(pg) or 'Nobody else gets this yet' in text(pg), f'{tag}: the button says who gets it')
            sv.click(); pg.wait_for_timeout(1200); s = text(pg)
            ok('At the hearing: Chair asked about enforcement.' in s and pg.locator('#v-hearing textarea[data-draft^="heard:"]').input_value() == '', f'{tag}: saved, stands as written, box empty', s[-300:])
            ok(pg.evaluate("window.__nextup.M.talk('SB 3076').some(t => t.text === 'At the hearing: Chair asked about enforcement.')"), f'{tag}: it is a message to the team on the bill')
            shot(pg, f'{size[0]}-{who}-saved')
            pg.locator('#v-hearing [data-do=untell]').first.click(); pg.wait_for_timeout(900)
            ok('At the hearing: Chair asked' not in text(pg), f'{tag}: taken back')
            pg.locator('[data-do=pageback]').click(); pg.wait_for_timeout(800)
            ok(pg.locator('#v-next-up').is_visible() and not pg.locator('#v-hearing').is_visible(), f'{tag}: Back leaves it')
            pg.context.close()
    # many of our bills
    for size in ((375, 812), (1280, 860)):
        pg = page(br, 'KV', size, errs)
        h = pg.evaluate("(()=>{const M=window.__nextup.M; const h=M.state().hearings.filter(h=>!h.cancelled && h.bills.filter(n=>M.bill(n).position!=='m').length>=3).pop(); return [h.id, h.bills.filter(n=>M.bill(n).position!=='m').length]})()")
        pg.evaluate("id => window.__nextup.APP.verbs.athearing(id)", h[0]); pg.wait_for_timeout(900)
        ok(pg.evaluate("document.querySelector('.hd-jump').getBoundingClientRect().top < innerHeight * .8"), f'{size[0]}: the row to jump stands at the top')
        ok(pg.locator('#v-hearing .hd-bill').count() == h[1] and pg.locator('#v-hearing .hd-jump button').count() == h[1], f'{size[0]}: {h[1]} bills, each a section, with a row to jump', h)
        last = pg.locator('#v-hearing .hd-jump button').last; n = last.get_attribute('data-a'); last.click(); pg.wait_for_timeout(1200)
        ok(pg.evaluate("n => { const r = document.querySelector(`#v-hearing .hd-bill[data-bill=\"${n}\"]`).getBoundingClientRect(); return r.top < innerHeight * .7 && r.top > -20 }", n), f'{size[0]}: the row jumps to the bill')
        shot(pg, f'{size[0]}-many'); pg.context.close()
    # only monitored bills, a wrong id, a hearing called off
    pg = page(br, 'KV', (375, 812), errs)
    mon = pg.evaluate("(()=>{const M=window.__nextup.M; return M.hearings().find(h=>h.bills.every(n=>M.bill(n).position==='m')).id})()")
    pg.evaluate("id => window.__nextup.APP.verbs.athearing(id)", mon); pg.wait_for_timeout(800)
    ok('We only monitor it' in text(pg) and pg.locator('#v-hearing textarea').count() == 0, 'none of ours to speak for: one line each, no box', text(pg)[:200]); shot(pg, '375-monitor')
    pg.context.close()
    pg = page(br, 'KV', (375, 812), errs, '#hearing/XYZ-1')
    ok('not on the calendar' in text(pg) and pg.locator('#v-hearing [data-do=go]').count() == 1, 'a wrong address says so and offers Week', text(pg)); pg.locator('#v-hearing [data-do=go]').click(); pg.wait_for_timeout(700)
    ok(pg.locator('#v-week').is_visible() and not pg.locator('#v-hearing').is_visible(), 'and goes there'); pg.context.close()
    pg = page(br, 'KV', (375, 812), errs)
    off = pg.evaluate("(()=>window.__nextup.M.state().hearings.find(h=>h.cancelled).id)()")
    pg.evaluate("id => window.__nextup.APP.verbs.athearing(id)", off); pg.wait_for_timeout(800)
    ok('called off' in text(pg), 'a hearing that was called off says so at the top', text(pg)[:200]); shot(pg, '375-called-off'); pg.context.close()
    ok(not errs, 'no script error', errs[:3]); br.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
