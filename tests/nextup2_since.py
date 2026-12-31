# Since your last visit (R-438): the lines on Next Up and the panel with them all. The practice copy (since Friday at 3 PM), a second visit worked out from
# what the device kept (a hearing called off), and one step of a practice week.
#   python3 tests/nextup2_since.py [base]     base defaults to http://127.0.0.1:8833
import sys, json
from playwright.sync_api import sync_playwright
BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8833'
res = []
def ok(c, what, more=''):
    res.append(bool(c)); print('  ok  ' if c else '  FAIL', what, '' if c else more, flush=True)
READY = "document.documentElement.dataset.ready === '1'"
# On a slow machine the new bills to sort arrive after the page is up and push the lines beside the work to another place; for 1.2 seconds a press on a button that
# has just come there is refused, on purpose. A person looks first: so does this, or the panel never opens and the test waits for it (three GitHub runs in six, R-440).
STILL = "() => { const r = [...document.querySelectorAll('#v-next-up .nx-since, #v-next-up .nx-all, #v-next-up .sn button')].map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top)]; }).join(), w = window.__still ||= { r: null, t: 0 }; if (r !== w.r) { w.r = r; w.t = performance.now(); } return performance.now() - w.t > 1500; }"

def page(br, who, size, errs, url=None):
    w, h = size; c = br.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(url or f'{BASE}/nextup2.html?demo=1&as={who}'); pg.wait_for_function(READY, timeout=60000); pg.wait_for_timeout(1500); pg.wait_for_function(STILL, timeout=60000, polling=100); return pg

with sync_playwright() as p:
    br = p.chromium.launch(); errs = []
    for size in ((375, 812), (390, 844)):      # on a laptop these lines stand on Big Picture (R-451)
        phone = size[0] < 1000
        for who in ('KV', 'KR', 'SY'):
            pg = page(br, who, size, errs); tag = f'{who} {size[0]}'
            n = pg.evaluate("window.__nextup.M.bills().filter(window.__nextup.M.yoursBill).length")
            box = pg.locator('.nx-since .sn')
            if not box.count():
                ok(True, f'{tag}: nothing happened, nothing shown ({n} bills of theirs)'); pg.context.close(); continue
            said = box.get_attribute('aria-label')      # the one line may leave the words to the panel's title
            ok('since Friday' in said or said.startswith('Since Friday'), f'{tag}: it says since Friday', said)
            one = pg.locator('.sn-one'); lines = pg.locator('.sn-line')
            if phone: ok(one.is_visible() and not lines.first.is_visible() and one.bounding_box()['height'] >= 44, f'{tag}: one line on a phone, a finger high', said)
            else:
                ok(lines.count() <= 3, f'{tag}: three lines at most', lines.count())
                m = pg.evaluate("(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(); return [r('.nx-since').bottom, r('#v-next-up .foot').top, r('#v-next-up .foot').bottom, innerHeight]})()")
                ok(m[0] <= m[1] and m[2] <= m[3], f'{tag}: it does not lie on the quiet lines, which stay on the screen', m)
            ok(pg.evaluate("document.documentElement.scrollWidth <= innerWidth") or size[0] >= 1180, f'{tag}: no sideways scroll')
            total = pg.evaluate("(()=>{const m=document.querySelector('.sn-one span').textContent.match(/and (\\d+) more/); return 1+(m?+m[1]:0)})()")
            words = pg.evaluate("document.querySelector('.sn-one').textContent")
            named = pg.evaluate("""(()=>{const M=window.__nextup.M, a=document.querySelector('.sn-named'); if (!a) return null; const b=M.bill(a.dataset.num); return [b.position !== 'm', a.textContent === b.name || a.textContent === b.number]})()""")
            ok(__import__('re').match(r'(Stopped|On hold|Vetoed|Hearing \w+( off)?|Room changed|Said no|Passed|Promised|It is law): \S', words) and named == [True, True], f'{tag}: the one line names what matters most, a bill of ours, by name or number', (words, named))
            if phone: ok(pg.evaluate("(()=>{const s=document.querySelector('.sn-one span'); return s.getClientRects().length === 1 && s.getBoundingClientRect().height < 30})()"), f'{tag}: and keeps to one line', words)
            if not phone:
                ok(pg.locator('.sn-all').count() == (1 if total > 3 else 0), f'{tag}: "All {total}" only when more than three', total)
                heads = pg.locator('.sn-line b').all_inner_texts(); ok(not any(h in ('Hearing posted', 'Hearing moved') for h in heads), f'{tag}: a hearing line carries its day', heads)
            btn = pg.locator('[data-do=sinceall]:visible').first
            if btn.count():
                btn.click(); pg.wait_for_timeout(600); rows = pg.locator('#leaf .sn-row')
                total = pg.evaluate("(()=>{const m=document.querySelector('.sn-one span').textContent.match(/and (\\d+) more/); return 1+(m?+m[1]:0)})()")
                ok(rows.count() == total and pg.locator('#leaf .p-h').count() >= 1, f'{tag}: the panel lists all {total}, by day', rows.count())
                first = rows.first.get_attribute('data-b') or rows.first.get_attribute('data-a'); rows.first.click(); pg.wait_for_timeout(500)
                ok(pg.locator('.view:not([hidden]) .ln-way :is(a,button)').first.is_visible() and pg.evaluate('location.hash') != '#next-up', f'{tag}: a line opens its page, with a way back', pg.evaluate('location.hash'))
                pg.keyboard.press('Escape'); pg.wait_for_timeout(300); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
                ok(pg.locator('.sn.sn-read').count() == 1, f'{tag}: once opened the line goes quiet, and stays')
            pg.context.close()
    # a hearing that was on the calendar at the last visit and is called off now
    pg = page(br, 'KV', (390, 844), errs)
    mark = pg.evaluate("""(()=>{const M=window.__nextup.M, h=M.hearings().find(h=>h.bills.some(n=>M.yoursBill(M.bill(n)))), v=JSON.parse(sessionStorage.getItem('nu2:since:'+M.meId()));
      ok = 0; v.base=[`${h.bills.find(n=>M.yoursBill(M.bill(n)))}|${h.code}|${h.rows[0].scheduled_at}`]; sessionStorage.setItem('nu2:since:'+M.meId(), JSON.stringify(v));
      h.cancelled = true; M.state(); window.__nextup.APP.draw(); return h.id})()""")
    pg.wait_for_timeout(600); s = ' '.join(pg.locator('.nx-since').inner_text().split())
    ok('Hearing called off' in s, 'a hearing that was there at the last visit and is called off is said first', s)
    pg.context.close()
    # a hearing of today called off stands before a bill of ours that stopped: somebody may be about to drive there (R-440)
    pg = page(br, 'KV', (390, 844), errs)
    got = pg.evaluate("""(()=>{const M=window.__nextup.M, mine=b=>b && M.yoursBill(b) && b.position != null && b.position !== 'm', h=M.hearings().find(h=>M.dayOf(h.at) < 2 && h.bills.some(n=>mine(M.bill(n)))), k='nu2:since:'+M.meId(), x=JSON.parse(sessionStorage.getItem(k)); h.bills.forEach(n=>{ for (const m of [x.work, x.now]) Object.keys(m||{}).filter(q=>q.startsWith(n+'|')).forEach(q=>delete m[q]); }); sessionStorage.setItem(k, JSON.stringify(x)); M.state().jobs.filter(j=>h.bills.includes(j.bill)).forEach(j=>{ j.ids = []; }); const b=M.bills().find(b=>mine(b) && !h.bills.includes(b.number));
      const v=JSON.parse(sessionStorage.getItem('nu2:since:'+M.meId())); v.base=[`${h.code}|${h.rows[0].scheduled_at}`]; sessionStorage.setItem('nu2:since:'+M.meId(), JSON.stringify(v));
      h.cancelled = true; Object.defineProperties(b, {stage: {value: 'stopped'}, over: {value: M.now() - 24}, why: {value: 'No hearing'}}); window.__nextup.APP.draw(); return b.number})()""")
    pg.wait_for_timeout(900); heads = pg.locator('.nx-since .sn-line b').all_text_contents(); one = pg.locator('.sn-one span').first.text_content()
    pg.evaluate("window.__nextup.APP.verbs.sinceall()"); pg.wait_for_timeout(700); told = pg.locator('#leaf .sn-row b').all_inner_texts()
    ok('Stopped' in told and heads[0] == 'Hearing called off' and one.startswith('Hearing called off'), 'today\'s hearing called off is told before the bill that stopped', (got, heads, one, told))
    pg.context.close()
    # a hearing you only go to, on a bill that is not yours: called off, or moved to a new row that does not carry your "I'm going", it is still told you (R-440)
    for how in ('Hearing called off', 'Hearing moved'):
        pg = page(br, 'SY', (390, 844), errs)
        hid = pg.evaluate("(()=>{const M=window.__nextup.M, h=M.hearings().find(h=>M.dayOf(h.at) < 2 && !M.goingTo(h).includes(M.meId()) && h.bills.every(n=>M.bill(n) && !M.yoursBill(M.bill(n)))); window.__nextup.APP.leaf('hearing', h.id); return h.id})()")
        pg.wait_for_timeout(600); pg.locator('#v-hearing [data-do=heardgoing]').click(); pg.wait_for_timeout(900)
        # (the hearing's own full page is in the practice copy only: the confirmation stays on its own hearing's, not on another's)
        if how == 'Hearing called off':
            said = lambda: pg.locator('#undo').inner_text() if pg.locator('#undo').is_visible() else ''
            pg.evaluate("i => window.__nextup.APP.open('lost', `hearing/${i}`)", hid); pg.wait_for_timeout(600); ok('You are going' in said(), 'the confirmation stays on its own hearing\'s page', said())
            pg.evaluate("i => window.__nextup.APP.open('lost', `hearing/${window.__nextup.M.hearings().find(h => h.id !== i).id}`)", hid); pg.wait_for_timeout(600); ok('You are going' not in said(), 'and not on another hearing\'s page', said())
        pg.evaluate("window.__nextup.APP.go('next-up')"); pg.wait_for_timeout(600)
        pg.evaluate("""([id, how]) => { const M=window.__nextup.M, h=M.hearing(id), k='nu2:since:'+M.meId(), v=JSON.parse(sessionStorage.getItem(k));
          v.base = [`${h.code}|${h.rows[0].scheduled_at}`]; sessionStorage.setItem(k, JSON.stringify(v));
          if (how === 'Hearing called off') h.cancelled = true; else { h.was = {at: h.at, room: h.room}; h.at += 24; h.rows = h.rows.map(r => ({...r, id: 'moved-' + r.id, scheduled_at: '2026-03-18T19:00:00Z', notice_posted_at: '2026-03-16T18:30:00Z'})); }
          window.__nextup.APP.draw(); window.__nextup.APP.verbs.sinceall(); }""", [hid, how])
        pg.wait_for_timeout(900); told = pg.locator('#leaf .sn-row b').all_inner_texts()
        ok(told.count(how) == 1 and told[0] == how, f'where you go, on a bill not yours: "{how}" is told once, and first', told[:5])
        pg.context.close()
    # one bill taken off a hearing that still takes place: whoever leads it hears that, and somebody who only goes to the hearing is told nothing (R-440)
    for who, want in (('SY', []), ('KV', ['Taken off a hearing'])):
        pg = page(br, who, (390, 844), errs)
        hid = pg.evaluate("""(()=>{const M=window.__nextup.M, yours=n=>M.yoursBill(M.bill(n)), fit=h=>h.bills.length > 1 && h.bills.every(n=>M.bill(n)) && !M.goingTo(h).includes(M.meId());
          const h = M.hearings().find(h=>fit(h) && (M.meId() === M.idOf('Kevin') ? yours(h.bills[0]) : !h.bills.some(yours))); return h ? h.id : null})()""")
        ok(hid, f'{who}: a practice hearing with two bills to try it on')
        if hid:
            pg.evaluate("i => window.__nextup.APP.leaf('hearing', i)", hid); pg.wait_for_timeout(600); pg.locator('#v-hearing [data-do=heardgoing]').click(); pg.wait_for_timeout(900)
            n = pg.evaluate("""id => { const M=window.__nextup.M, h=M.hearing(id), k='nu2:since:'+M.meId(), v=JSON.parse(sessionStorage.getItem(k)), r=h.rows[0], n=M.bills().find(b=>b.raw.id === r.bill_id).number;
              v.base = [`${h.code}|${r.scheduled_at}`]; sessionStorage.setItem(k, JSON.stringify(v)); r.status = 'cancelled';
              M.state().hearings.push({ ...h, id: h.id + '-off', cancelled: true, bills: [n], rows: [r] }); h.rows = h.rows.slice(1); h.bills = h.bills.filter(x => x !== n);
              window.__nextup.APP.draw(); window.__nextup.APP.verbs.sinceall(); return n; }""", hid)
            pg.wait_for_timeout(900); told = [t for t in pg.locator('#leaf .sn-row b').all_inner_texts() if t in ('Hearing called off', 'Taken off a hearing')]
            ok(told == want, f'{who}: a bill taken off a hearing that goes on ({n})', told)
        pg.context.close()
    # the short name where it keeps to one line, the number where not
    for size in ((1440, 900), (375, 812)):
        pg = page(br, 'KR', size, errs)
        fit = lambda name: pg.evaluate("n => { const a = document.querySelector('.sn-named'); a.dataset.name = n; dispatchEvent(new Event('resize')); return new Promise(ok => setTimeout(() => ok([a.textContent, a.dataset.num]), 200)) }", name)
        if size[0] < 1000:
            a = fit('Buses'); b = fit('A very long short name that could not possibly stand on one line of a phone screen')
            ok(a[0] == 'Buses' and b[0] == b[1], f'{size[0]}: the short name where it fits, else the number', (a, b))
        pg.context.close()
    ok(not errs, 'no script error', errs[:3]); br.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
