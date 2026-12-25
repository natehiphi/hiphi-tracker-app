#!/usr/bin/env python3
"""A bill's way through the session, and the order of its page (R-438), on the practice copy.
  python3 tests/nextup_path.py [base]"""
import sys
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8851').rstrip('/')
fails = []
def ok(cond, what):
    print(('ok   ' if cond else 'FAIL ') + what)
    if not cond: fails.append(what)

# the line and the road are worked out separately: the stop a bill is at, and every stop the road shows as passed, must agree
AGREE = '''async () => {
  const M = __nextup.M, P = await import(new URL('nextup/path.js', location.href)), R = await import(new URL('nextup/road.js', location.href)), l = M.bills().filter(b => !b.unknown);
  for (let i = 0; i < 3; i++) { l.forEach(b => R.road(b.number)); await new Promise(r => setTimeout(r, 800)); }
  const bad = [];
  l.forEach(b => {
    const s = P.pathOf(b), r = R.road(b.number), key = x => ({ committee: 'c', unassigned: 'c', floor: 'v' }[x.kind] ? { committee: 'c', unassigned: 'c', floor: 'v' }[x.kind] + (x.chamber === b.own ? '1' : '2') : x.kind === 'talks' ? 'talks' : x.kind === 'governor' ? 'gov' : '');
    const cur = s.find(x => x.state === 'now' || x.state === 'stopped'), at = r.find(x => x.state === 'now' || x.state === 'stopped');
    if (b.stage === 'law' ? s.some(x => x.state !== 'done') : !cur || !at || cur.state !== at.state || (at.kind !== 'end' && key(at) !== cur.key)) bad.push(b.number);
    else if (r.some(x => x.state === 'done' && key(x) !== (cur && cur.key) && s.find(q => q.key === key(x))?.state !== 'done')) bad.push(b.number + ' (passed)');
  });
  return { n: l.length, bad: bad.slice(0, 8) };
}'''
ORDER = '''() => [...document.querySelectorAll('#v-bill :is(.bp-move, .pa-full, .bp-test, .p-points, .bp-team, .bp-votes, .bp-road, .bp-from)')].map(e => ['bp-move', 'pa-full', 'bp-test', 'p-points', 'bp-team', 'bp-votes', 'bp-road', 'bp-from'].find(c => e.classList.contains(c)))'''

with sync_playwright() as p:
    br = p.chromium.launch()
    for name, w, h in (('laptop', 1280, 860), ('phone', 360, 800)):
        g = br.new_page(viewport={'width': w, 'height': h}); errs = []
        g.on('pageerror', lambda e: errs.append(str(e)))
        g.goto(BASE + '/nextup.html?demo=1&as=KV'); g.wait_for_function("document.documentElement.dataset.ready === '1'")
        def go(hash_):
            g.evaluate('h => location.hash = h', hash_); g.wait_for_timeout(900)
        wide = lambda: g.evaluate('document.documentElement.scrollWidth') <= w
        if name == 'laptop':
            r = g.evaluate(AGREE); ok(r['n'] > 700 and not r['bad'], f"the line and the road agree on {r['n']} bills {r['bad']}")
        go('#bill/HB1523')
        ok(g.locator('#v-bill .pa-full li').count() == 6 and g.locator('#v-bill .pa-full [aria-current=step]').count() == 1, f'{name}: six stops, one current')
        now = g.inner_text('#v-bill .pa-full [aria-current=step]')
        ok('Senate committees' in now and 'Hearing Tue 17 March' in now and 'Must pass by Mon 30 March' in now, f'{name}: HB 1523 says where it is')
        o = g.evaluate(ORDER)
        ok(o[:4] == ['bp-move', 'pa-full', 'bp-test', 'p-points'] if name == 'phone' else o.index('pa-full') < o.index('bp-test') < o.index('p-points'), f'{name}: with a hearing posted, testimony then talking points {o}')
        ok(o.index('p-points') < o.index('bp-team') < o.index('bp-votes') < o.index('bp-road') < o.index('bp-from'), f'{name}: then team, who decides, road, introduced by')
        if name == 'phone': ok(g.evaluate("document.querySelector('.pa-full').offsetHeight") < 200, 'phone: the path is under 200px')
        ok(wide(), f'{name}: no sideways scroll on the bill')
        go('#bill/SB2175'); o = g.evaluate(ORDER)
        ok(o.index('p-points') < o.index('bp-votes') and o.index('bp-road') < o.index('bp-test'), f'{name}: waiting for a hearing, talking points first and testimony after the road {o}')
        go('#bill/HB10'); ok('Stopped here' in g.inner_text('#v-bill .pa-full'), f'{name}: a stopped bill says so')
        go('#bills')
        for how in ('dates', 'lead', 'issue'):
            g.click(f'#v-bills .pick [data-a="{how}"]'); g.wait_for_timeout(500)
            t = g.evaluate("[...document.querySelectorAll('#v-bills .pa-line')].map(e => e.offsetHeight)")
            ok(t and max(t) <= 24 and wide(), f'{name}: {how}, one line to a row ({len(t)} rows)')
        g.click('#v-bills .pick [data-a="dates"]'); g.wait_for_timeout(500); g.click('#v-bills .bd-one'); g.wait_for_timeout(900)
        ok(g.evaluate("(() => { const e = document.querySelector('#leaf .pa-line'); if (!e) return false; const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + 6, r.y + r.height / 2)); })()"), f'{name}: the panel shows it, uncovered')
        ok(not g.evaluate("!!document.querySelector('#leaf .p-way')?.offsetParent"), f'{name}: the panel says it once')
        ok(not errs, f'{name}: no script errors {errs}')
    br.close()
print(f'\n{len(fails)} failed' if fails else '\nall passed'); sys.exit(1 if fails else 0)
