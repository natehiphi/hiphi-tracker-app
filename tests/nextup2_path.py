#!/usr/bin/env python3
"""A bill's way through the session, and the order of its page (R-438), on the practice copy.
  python3 tests/nextup2_path.py [base]"""
import sys
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8851').rstrip('/'); SHOTS = next((a[8:] for a in sys.argv if a.startswith('--shots=')), '')
fails = []
def ok(cond, what):
    print(('ok   ' if cond else 'FAIL ') + what)
    if not cond: fails.append(what)

# the line and the road are worked out separately: the stop a bill is at, and every stop the road shows as passed, must agree
AGREE = '''async () => {
  const M = __nextup.M, P = await import(new URL('nextup2/path.js', location.href)), R = await import(new URL('nextup2/road.js', location.href)), l = M.bills().filter(b => !b.unknown);
  for (let i = 0; i < 3; i++) { l.forEach(b => R.road(b.number)); await new Promise(r => setTimeout(r, 800)); }
  const bad = [];
  l.forEach(b => {
    const s = P.pathOf(b), r = R.road(b.number), key = x => ({ committee: 'c', unassigned: 'c', floor: 'v' }[x.kind] ? { committee: 'c', unassigned: 'c', floor: 'v' }[x.kind] + (x.chamber === b.own ? '1' : '2') : x.kind === 'talks' ? 'talks' : x.kind === 'governor' ? 'gov' : '');
    const cur = s.find(x => x.state === 'now' || x.state === 'stopped'), at = r.find(x => x.state === 'now' || x.state === 'stopped');
    if (b.stage === 'law' ? s.some(x => x.state !== 'done' && x.state !== 'skip') : !cur || !at || cur.state !== at.state || (at.kind !== 'end' && key(at) !== cur.key)) bad.push(b.number);
    else if (r.some(x => x.state === 'done' && key(x) !== (cur && cur.key) && s.find(q => q.key === key(x))?.state !== 'done')) bad.push(b.number + ' (passed)');
  });
  return { n: l.length, bad: bad.slice(0, 8) };
}'''
ORDER = '''() => [...document.querySelectorAll('#v-bill :is(.bp-move, .pa-full, .bp-test, .p-points, .bp-team, .bp-votes, .bp-road, .bp-from)')].map(e => ['bp-move', 'pa-full', 'bp-test', 'p-points', 'bp-team', 'bp-votes', 'bp-road', 'bp-from'].find(c => e.classList.contains(c)))'''

# Every bill's path, read as the page would write it, against the rows it is made from.
EVERY = '''async () => {
  const M = __nextup.M, at = p => import(new URL(p, location.href)), P = await at('nextup2/path.js'), Mo = await at('staff6/model.js'), R = await at('nextup2/road.js'), l = M.bills().filter(b => !b.unknown);
  for (let i = 0; i < 3; i++) { l.forEach(b => R.road(b.number)); await new Promise(r => setTimeout(r, 800)); }
  const text = h => { const e = document.createElement('div'); e.innerHTML = h; return e; }, flat = s => (s || '').replace(/\\u00a0/g, ' ');
  const out = { kinds: {}, wrong: [], carried: 0, badCarried: [] };
  l.forEach(b => {
    const n = b.number, page = text(P.pathFull(n)), now = page.querySelector('[aria-current=step]'), say = now ? [...now.querySelectorAll('.pa-say')].map(e => flat(e.textContent)) : [];
    if (b.stage !== 'stopped' && b.stage !== 'law' && Mo.carryIdle(b.raw)) {
      out.carried++;
      const line = text(P.pathLine(n)), all = flat(page.textContent);
      // no "by <day>" anywhere on the line but the plain deadline sentence
      const rest = all.replace(/The 2026 deadline[^.]*?is \\w{3} \\d+ \\w+/, '');
      if (!/, 2025 carryover$/.test(flat(line.textContent)) || !line.querySelector('.pa-marks.idle') || !say.includes('No movement since 2025') || /Agree by|[Mm]ust pass|by (Mon|Tue|Wed|Thu|Fri) \\d/.test(rest)) out.badCarried.push([n, all]);
      return;
    }
    if (b.stage !== 'second' || !b.at.length) return;
    const list = (b.all || []).filter(x => x.chamber === b.chamber[0] && x.state !== 'predicted'), i = list.findIndex(x => Mo.codesOf(x.committee).some(c => b.at.includes(c))), len = list.length, h = M.hearingsOf(n)[0];
    const com = M.stopName(b.at).replace(/^(House|Senate) /, '') + (len > 1 && i >= 0 ? `, ${['1st', '2nd', '3rd'][i]} of ${len}` : '');
    const leg = b.chamber === b.own ? 'first' : 'second', own = i < 0 || !b.gate ? '' : `${leg}_${i === len - 1 ? 'decking' : len >= 3 && i < len - 2 ? 'triple' : 'lateral'}`;
    const by = b.gate && `${b.at.length > 1 ? 'These committees' : 'This committee'} must pass it by ${M.date(M.gateOf(b).t)}`;
    const when = h && `Hearing ${M.date(h.at)}, ${M.time(h.at)}, ${M.roomSay(h)}`;
    if (say[0] !== com || (when && say[1] !== when) || (by && say[say.length - 1] !== by) || (own && b.gate.key.replace(/_senate$/, '') !== own) || say.some(x => /committees done|1st of 1/.test(x))) out.wrong.push([n, say, com, when, by, own, b.gate && b.gate.key]);
    const k = `${len}${b.at.length > 1 ? ' joint' : ''}${h ? ' heard' : ''}`; out.kinds[k] = (out.kinds[k] || 0) + 1;
  });
  return out;
}'''

# The practice copy has no bill with the Governor or in law, so one is made of HB 1523 in a fresh page: its stage, a draft on its row, a line in its history.
TALKS = '''async ([stage, version, line]) => {
  const M = __nextup.M, at = p => import(new URL(p, location.href)), P = await at('nextup2/path.js'), D = await at('staff6/data.js');
  // made again before every reading: the bills are worked out afresh when the history arrives
  const fake = () => { const b = M.bill('HB 1523'); b.stage = stage === 'veto' ? 'stopped' : stage; b.raw = { ...b.raw, ...(stage === 'veto' && { stage: 'vetoed' }), ...(version && { current_version: version }) }; return b; };
  if (line) await D.DB.addActivity(M.bill('HB 1523').raw.id, 'status', line);
  const read = () => { const b = fake(), e = document.createElement('div'); e.innerHTML = P.pathFull(b.number); const li = e.querySelectorAll('li')[4], m = document.createElement('div'); m.innerHTML = P.pathLine(b.number);
    return [li.className, li.querySelector('.pa-say')?.textContent || '', m.querySelectorAll('.pa-marks b')[4].className]; };
  const before = read(); await new Promise(r => setTimeout(r, 500)); return { before, after: read() };
}'''

# Text squeezed until it stands one letter under the other: more than five letters, in a box narrower than two letters and taller than four lines.
SQUEEZED = """() => [...document.querySelectorAll('#v-bill *')].filter(e => [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim().length > 5) && !e.closest('.sr') && e.getClientRects().length)
  .map(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e), f = parseFloat(c.fontSize), l = parseFloat(c.lineHeight) || f * 1.35; return [e.textContent.trim().slice(0, 40), Math.round(r.width), Math.round(r.height), r.width < 2 * f && r.height > 4 * l]; }).filter(x => x[3]).map(x => x.slice(0, 3))"""
def squeezed(br):
    for who, job in (('KV', 'the writer'), ('KR', 'an approver'), ('SY', 'neither')):
        for w in (375, 390):
            g = br.new_page(viewport={'width': w, 'height': 812}); g.goto(BASE + f'/nextup2.html?demo=1&as={who}'); g.wait_for_function("document.documentElement.dataset.ready === '1'"); bad = []
            for n in ('HB1523', 'SB3076', 'SB3025', 'HB1573', 'HB2121', 'HB1079', 'HB10'):
                g.evaluate('h => location.hash = h', '#bill/' + n); g.wait_for_timeout(900); bad += [[n, *x] for x in g.evaluate(SQUEEZED)]
            ok(not bad, f'{who}, {job}, {w}: no text stands one letter under the other {bad[:3]}'); g.close()

# A committee that hears a bill one day and votes on another has one report, which the record hangs on both hearings: only the last day is where it was decided.
# And a report counts the votes of one committee: when two sit together its count is not the count of both.
def results(br):
    g = br.new_page(viewport={'width': 1280, 'height': 860}); g.goto(BASE + '/nextup2.html?demo=1&as=KR'); g.wait_for_function("document.documentElement.dataset.ready === '1'")
    x = g.evaluate("""async () => { const { M } = window.__nextup, { S } = await import('/staff6/data.js'), { outcome, road } = await import('/nextup2/road.js'), day = s => new Date(new Date(s) - 36e6).toISOString().slice(0, 10);
      const by = {}, early = [], last = [], joint = []; let two = 0, many = 0, single = 0;
      Object.values(S.outcomes).filter(o => o.report && o.outcome).forEach(o => (by[o.bill_id + o.report] ||= []).push(o));
      const at = o => M.state().hearings.find(h => h.rows.some(r => r.id === o.hearing_id)), num = o => S.bills.find(b => b.id === o.bill_id)?.bill_number.replace(/^([A-Z]+)0*(\\d+)/, '$1 $2');
      Object.values(by).forEach(l => { const end = l.map(o => day(o.scheduled_at)).sort().pop(); if (l.some(o => day(o.scheduled_at) !== end)) l.forEach(o => { const h = at(o), n = num(o); if (!h || !M.bill(n)) return; two++; const t = outcome(h, n);
        if (day(o.scheduled_at) === end ? !t : t) (day(o.scheduled_at) === end ? last : early).push([n, day(o.scheduled_at), t]); }); });
      M.state().hearings.forEach(h => h.bills.forEach(n => { const t = outcome(h, n); if (!t) return; if (h.by.length > 1) { many++; if (/\\d/.test(t)) joint.push([n, h.by.join('/'), t]); } else if (/\\d/.test(t)) single++; }));
      return { two, many, single, early, last, joint }; }""")
    ok(x['two'] > 5 and x['many'] > 2 and x['single'] > 20, f"results: there is something to look at {x['two'], x['many'], x['single']}")
    ok(not x['early'], f"results: no vote is said of a hearing whose vote came on a later day {len(x['early'])} {x['early'][:3]}")
    ok(not x['last'], f"results: the day it was decided still says it {x['last'][:3]}")
    ok(not x['joint'], f"results: two committees together, no count of one said of both {len(x['joint'])} {x['joint'][:3]}")
    r = g.evaluate("""async () => { const { M } = window.__nextup, { road } = await import('/nextup2/road.js'), bad = []; let seen = 0;
      for (const b of M.bills().slice(0, 400)) { const w = road(b.number), l = w?.stops || w?.list || (Array.isArray(w) ? w : []); l.filter(s => s.kind === 'committee' && s.codes.length > 1 && s.how).forEach(s => { seen++; if (s.votes) bad.push([b.number, s.codes.join('/'), s.votes]); }); } return [seen, bad]; }""")
    ok(r[0] > 0 and not r[1], f'results: nor on the road of a bill (stops of two committees: {r[0]}) {len(r[1])} {r[1][:3]}'); g.close()

def repairs(br):
    for name, w, h in (('laptop', 1280, 860), ('wide', 1440, 900), ('phone', 375, 812)):
        g = br.new_page(viewport={'width': w, 'height': h}); errs = []
        g.on('pageerror', lambda e: errs.append(str(e)))
        def load():
            g.goto(BASE + '/nextup2.html?demo=1&as=KV'); g.wait_for_function("document.documentElement.dataset.ready === '1'")
        def go(hash_):
            g.evaluate('h => location.hash = h', hash_); g.wait_for_timeout(900)
        load()
        if name == 'laptop':
            r = g.evaluate(EVERY); k = r['kinds']
            ok(not r['wrong'], f"committee, place, hearing, room and the committee's own day on {sum(k.values())} bills {r['wrong'][:3]}")
            ok(all(any(x.startswith(a) for x in k) for a in ('1', '2', '3', '2 joint', '3 joint heard')), f'one, two, three committees and joint ones were among them {k}')
            ok(r['carried'] == 56 and not r['badCarried'], f"all {r['carried']} carried-over bills say so in both sizes {r['badCarried'][:2]}")
        for n in ('HB1079', 'HB108', 'HB1260'):
            go('#bill/' + n); t = g.inner_text('#v-bill').replace('\xa0', ' ')
            ok('No movement since 2025' in t and not any(x in t for x in ('Agree by', 'Must pass by', 'must pass it by', 'In its last talks', 'agreeing on one version', 'Agreeing on one version')), f'{name}: {n} claims nothing is under way')
        # The panel, the issues and the deadlines say it from the same rule (M.idleSince).
        OLD = ('In its last talks', 'agreeing on one version', 'in conference', 'In conference')
        idle = g.evaluate("(() => { const M = window.__nextup.M; return M.bills().filter(b => b.stage === 'final').map(b => [b.number, !!M.idleSince(b)]); })()")
        ok(len(idle) >= 15 and all(x[1] for x in idle), f'{name}: every one of the {len(idle)} bills at final talks was carried over and has not moved')
        for n in [x[0] for x in idle][:: 1 if name == 'laptop' else 7]:
            g.evaluate("n => window.__nextup.APP.leaf('bill', n)", n); g.wait_for_timeout(120); t = g.inner_text('#leaf').replace('\xa0', ' ')
            ok('No movement since 2025' in t and not any(x in t for x in OLD), f'{name}: the panel of {n} claims nothing is under way {[x for x in OLD if x in t]}')
        load(); go('#bills'); g.click('#v-bills .pick [data-a="issue"]'); g.wait_for_timeout(400); every = g.locator('#v-bills .pick [data-a="all"]:visible')
        if every.count(): every.first.click(); g.wait_for_timeout(500)
        t = g.inner_text('#v-bills'); ok('in conference' not in t, f'{name}: no issue counts them as in conference')
        g.click('#v-bills .pick [data-a="dates"]'); g.wait_for_timeout(400); last = g.locator('#v-bills .bd-way [data-do=billsgate][data-a*=final]'); ok(last.count() >= 1, f'{name}: the last deadline is there')
        if last.count():
            last.last.click(); g.wait_for_timeout(500); t = g.inner_text('#v-bills .bd').replace('\xa0', ' ').replace('\n', ' ')
            ok('carried over, no movement since 2025' in t and '0 are in conference' in t, f'{name}: at the last deadline they stand apart from bills in conference {t[:200]}')
            if SHOTS: g.screenshot(path=f'{SHOTS}/{name}-deadline-final.png')
        load()
        for n in ('HB10', 'HB1079'):
            go('#bill/' + n)
            gap = g.evaluate("(() => { const a = document.querySelector('#v-bill .pa-full').getBoundingClientRect(), z = document.querySelector('#v-bill .bp-road').getBoundingClientRect(); return Math.round(z.top - a.bottom); })()")
            ok((name == 'phone' or gap < 80) and g.locator('#v-bill .bp-team').is_visible() and g.locator('#v-bill .bp-team').count() == 1 and g.locator('#v-bill .bp-test').count() == 1, f'{name}: {n}, no empty row ({gap}px from path to road) and the team is there')
        go('#bill/HB10'); ok(g.inner_text('#v-bill .pa-full [aria-current=step] .pa-say') == 'Stopped here', f'{name}: a stopped bill does not repeat why')
        for n in ('HB1523', 'SB3076'):
            go('#bill/' + n); ok(g.locator('#v-bill .bp-far').count() == 0, f'{name}: {n}, where it is is said once')
            if name == 'phone':
                m = g.evaluate("[document.querySelector('.pa-full').offsetHeight, (document.querySelector('#v-bill .bp-test').getBoundingClientRect().top + scrollY) / innerHeight]")
                ok(m[0] <= 240 and m[1] <= 1.7, f'phone: {n}, path {m[0]}px, testimony starts {m[1]:.2f} screens down')
        go('#bill/SB3025'); t = g.inner_text('#v-bill .bp-test'); ok('Human Services and Homelessness with Health' in t and 'Nate approved it' in t, f'{name}: the testimony now says which committee, and whose move it is {t[:160]}')
        go('#bills')
        seen = 0
        for how in ('dates', 'lead', 'issue'):
            g.click(f'#v-bills .pick [data-a="{how}"]'); g.wait_for_timeout(500)
            # open what is folded away, so that the rows of everybody are read
            for _ in range(60):
                if not g.evaluate("(() => { const x = [...document.querySelectorAll('#v-bills [aria-expanded=false]')].find(e => e.offsetParent && !e.closest('.pick') && !e.dataset.tried); if (!x) return false; const k = x.getAttribute('data-a'); window.__tried ??= new Set(); if (__tried.has(k + x.textContent)) { x.dataset.tried = 1; return true; } __tried.add(k + x.textContent); x.click(); return true; })()"): break
                g.wait_for_timeout(60)
            r = g.evaluate('''async () => { const Mo = await import(new URL('staff6/model.js', location.href)), idle = __nextup.M.bills().filter(b => !b.unknown && b.stage !== 'stopped' && Mo.carryIdle(b.raw)).map(b => b.number);
              const rows = [...document.querySelectorAll('#v-bills .bd-one')].filter(e => e.querySelector('.pa-line')).map(e => [e.querySelector('.bd-nm').textContent.replace(/\\u00a0/g, ' '), e.querySelector('.pa-words').textContent]);
              const mine = rows.filter(([t]) => idle.some(n => new RegExp(`, ${n}(?![0-9])`).test(t))); return { n: mine.length, bad: mine.filter(([, w]) => !w.endsWith('2025 carryover')) }; }''')
            seen += r['n']
            ok(not r['bad'], f"{name}: {how}, carried-over rows say so ({r['n']} on screen) {r['bad'][:3]}")
        ok(seen > 0, f'{name}: carried-over bills were among the rows read ({seen})')
        ok(not errs, f'{name}: no script errors {errs}')
        if name == 'laptop':
            # a line added to a history is kept by the practice copy, so each made-up bill has a browser of its own
            def made(args):
                c = br.new_context(viewport={'width': w, 'height': h}); q = c.new_page()
                q.goto(BASE + '/nextup2.html?demo=1&as=KV'); q.wait_for_function("document.documentElement.dataset.ready === '1'")
                r = q.evaluate(TALKS, args); c.close(); return r
            for stage in ('governor', 'law', 'veto'):
                r = made([stage, '', ''])
                ok(r['before'] == ['skip', '', 'skip'] and r['after'] == ['skip', 'Not needed', 'skip'], f'{stage}, no conference: nothing until the history is here, then not needed {r}')
                r = made([stage, '', 'Senate Conferees Appointed: Gabbard Chair.'])
                ok(r['after'] == ['done', 'Agreed' if stage != 'law' else '', 'skip'], f'{stage}, conferees only in the history: ticked on the page, neutral in lists {r}')
                r = made([stage, 'CD1', ''])
                ok(r['before'][0] == 'done' and r['after'][2] == 'done', f'{stage}, a conference draft on the row: ticked in both {r}')
                r = made([stage, '', 'Decision making in Conference Room 325.'])
                ok(r['after'] == ['skip', 'Not needed', 'skip'], f'{stage}, a conference room is not a conference {r}')
        g.close()


with sync_playwright() as p:
    br = p.chromium.launch()
    for name, w, h in () if any(x.startswith('--only') for x in sys.argv) else (('laptop', 1280, 860), ('phone', 375, 812)):
        g = br.new_page(viewport={'width': w, 'height': h}); errs = []
        g.on('pageerror', lambda e: errs.append(str(e)))
        g.goto(BASE + '/nextup2.html?demo=1&as=KV'); g.wait_for_function("document.documentElement.dataset.ready === '1'")
        def go(hash_):
            g.evaluate('h => location.hash = h', hash_); g.wait_for_timeout(900)
        wide = lambda: g.evaluate('document.documentElement.scrollWidth') <= w
        if name == 'laptop':
            r = g.evaluate(AGREE); ok(r['n'] > 700 and not r['bad'], f"the line and the road agree on {r['n']} bills {r['bad']}")
        go('#bill/HB1523')
        ok(g.locator('#v-bill .pa-full li').count() == 6 and g.locator('#v-bill .pa-full [aria-current=step]').count() == 1, f'{name}: six stops, one current')
        now = g.inner_text('#v-bill .pa-full [aria-current=step]')
        ok(all(x in now.replace('\xa0', ' ') for x in ('Senate committees', 'Transportation, 1st of 2', 'Hearing Tue 17 March, 3:00 PM, room 229', 'This committee must pass it by Mon 30 March')), f'{name}: HB 1523 says where it is')
        o = g.evaluate(ORDER)
        ok(o[:4] == ['bp-move', 'pa-full', 'bp-test', 'p-points'] if name == 'phone' else o.index('pa-full') < o.index('bp-test') < o.index('p-points'), f'{name}: with a hearing posted, testimony then talking points {o}')
        ok(o.index('p-points') < o.index('bp-team') < o.index('bp-votes') < o.index('bp-road') < o.index('bp-from'), f'{name}: then team, who decides, road, introduced by')
        if name == 'phone': ok(g.evaluate("document.querySelector('.pa-full').offsetHeight") <= 240, 'phone: the path is 240px at most')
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
    if '--only=results' not in sys.argv: squeezed(br)
    if '--only=squeezed' not in sys.argv: results(br)
    if not any(x.startswith('--only') for x in sys.argv): repairs(br)
    br.close()
print(f'\n{len(fails)} failed' if fails else '\nall passed'); sys.exit(1 if fails else 0)
