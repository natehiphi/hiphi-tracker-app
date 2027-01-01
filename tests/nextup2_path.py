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
ROWS = '''() => [...document.querySelectorAll('#v-bill .ln-row b')].map(e => e.innerText.trim())'''      # the five lines of the page, in their order

# Every bill's path, read as the page would write it, against the rows it is made from.
EVERY = '''async () => {
  const M = __nextup.M, at = p => import(new URL(p, location.href)), P = await at('nextup2/path.js'), Mo = await at('staff6/model.js'), R = await at('nextup2/road.js'), B = await at('nextup2/billpage.js'), F = await at('nextup2/facts.js'), l = M.bills().filter(b => !b.unknown);
  for (let i = 0; i < 3; i++) { l.forEach(b => R.road(b.number)); await new Promise(r => setTimeout(r, 800)); }
  const text = h => { const e = document.createElement('div'); e.innerHTML = h; return e; }, flat = s => (s || '').replace(/\\u00a0/g, ' ');
  const out = { kinds: {}, wrong: [], carried: 0, badCarried: [] };
  l.forEach(b => {
    const n = b.number, page = text(P.pathFull(n)), now = page.querySelector('[aria-current=step]'), say = now ? [...now.querySelectorAll('.pa-say')].map(e => flat(e.textContent)) : [];
    if (b.stage !== 'stopped' && b.stage !== 'law' && Mo.carryIdle(b.raw)) {
      out.carried++;
      const line = text(P.pathLine(n)), all = flat(page.textContent);
      // no "by <day>" anywhere on the line but the plain deadline sentence
      const top = flat(text(B.sayOf(n, true)).textContent);
      if (!/, 2025 carryover$/.test(flat(line.textContent)) || !line.querySelector('.pa-marks.idle') || !page.querySelector('.pa-full.idle') || !all.includes('where it stood') || !(say.join() + top).includes('No movement since 2025') || /Agree by|[Pp]ass by|by (Mon|Tue|Wed|Thu|Fri) \\d/.test(all)) out.badCarried.push([n, all, top]);
      return;
    }
    if (b.stage !== 'second' || !b.at.length) return;
    const list = (b.all || []).filter(x => x.chamber === b.chamber[0] && x.state !== 'predicted'), i = list.findIndex(x => Mo.codesOf(x.committee).some(c => b.at.includes(c))), len = list.length, h = M.hearingsOf(n)[0];
    const com = M.stopName(b.at).replace(/^(House|Senate) /, '') + (len > 1 && i >= 0 ? `, ${['1st', '2nd', '3rd'][i]} of ${len}` : '');
    const leg = b.chamber === b.own ? 'first' : 'second', own = i < 0 || !b.gate ? '' : `${leg}_${i === len - 1 ? 'decking' : len >= 3 && i < len - 2 ? 'triple' : 'lateral'}`;
    const by = b.gate && `ass by ${M.date(M.gateOf(b).t)}`, top = flat(text(B.sayOf(n, true)).textContent), where = flat(text(F.draw(n)).textContent), of = com.match(/\\d\\w\\w of \\d$/)?.[0];
    const when = h && [M.time(h.at), M.roomSay(h)];
    if (!top.includes(M.stopName(b.at)) || (of && !where.includes(of)) || (when && !when.every(x => top.includes(flat(x)))) || (by && !say[0]?.endsWith(by)) || (own && b.gate.key.replace(/_senate$/, '') !== own) || say.some(x => /committees done|1st of 1/.test(x))) out.wrong.push([n, say, top, com, when, by, own, b.gate && b.gate.key]);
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
    return [li.className, li.querySelector('.sr')?.textContent.replace(', ', '') || '', m.querySelectorAll('.pa-marks b')[4].className]; };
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
            ok('no movement since 2025' in t.lower() and not any(x in t for x in ('Agree by', 'Must pass by', 'must pass it by', 'In its last talks', 'agreeing on one version', 'Agreeing on one version')), f'{name}: {n} claims nothing is under way')
        # The panel, the issues and the deadlines say it from the same rule (M.idleSince).
        OLD = ('In its last talks', 'agreeing on one version', 'in conference', 'In conference')
        idle = g.evaluate("(() => { const M = window.__nextup.M; return M.bills().filter(b => b.stage === 'final').map(b => [b.number, !!M.idleSince(b)]); })()")
        ok(len(idle) >= 15 and all(x[1] for x in idle), f'{name}: every one of the {len(idle)} bills at final talks was carried over and has not moved')
        for n in [x[0] for x in idle][:: 1 if name == 'laptop' else 7]:
            g.evaluate("n => window.__nextup.APP.leaf('bill', n)", n); g.wait_for_timeout(120); t = g.inner_text('#v-bill').replace('\xa0', ' ')
            ok('No movement since 2025' in t and not any(x in t for x in OLD), f'{name}: the page of {n} claims nothing is under way {[x for x in OLD if x in t]}')
        load(); go('#bills?who=all&also=watch&stage=final'); g.wait_for_timeout(400); rows = g.evaluate("async () => { const L = await import('./nextup2/list.js'), M = window.__nextup.M; return L.rows('bills', L.q('bills')).map(b => [b.number, !!M.idleSince(b), b.position === 'm']); }")
        said = g.evaluate("() => [...document.querySelectorAll('#v-bills .li-r')].map(e => [e.dataset.key, e.innerText.replace(/\\s+/g, ' ')])"); idle_ours = {n for n, i, m in rows if i and not m}; t = [x for n, x in said if n in idle_ours]
        ok(len(rows) >= 15 and len(t) > 0 and all('No movement since 2025' in x and 'talks' not in x for x in t), f'{name}: in the list, the ones we work on at the last step say that nothing has moved since 2025 {[x for x in t if "No movement" not in x][:2]}')
        ok(not any(o in g.inner_text('#v-bills') for o in OLD[1:]), f'{name}: and none is said to be in conference')
        if SHOTS: g.screenshot(path=f'{SHOTS}/{name}-final.png')
        load()
        for n in ('HB10', 'HB1079'):
            go('#bill/' + n)
            gap = g.evaluate("(() => { const a = document.querySelector('#v-bill :is(.pa-full, .pa-bar)').getBoundingClientRect(), z = document.querySelector('#v-bill .ln-list').getBoundingClientRect(); return Math.round(z.top - a.bottom); })()")
            ok(gap < 80 and 'Messages' in g.evaluate(ROWS), f'{name}: {n}, no empty row ({gap}px from path to the lines) and the team is there')
        go('#bill/HB10'); ok(name == 'phone' or g.inner_text('#v-bill .pa-full [aria-current=step] .pa-say') == 'Stopped here', f'{name}: a stopped bill does not repeat why')
        for n in ('HB1523', 'SB3076'):
            go('#bill/' + n); ok(g.inner_text('#v-bill').replace('\xa0', ' ').count('30 March') <= 1, f'{name}: {n}, until when is said once')
            if name == 'phone':
                # testimony is in the first screen: its line, or the job about it with its button above the menu, which stands over the line when it is yours (R-451)
                m = g.evaluate("() => { const e = [...document.querySelectorAll('#v-bill .ln-head .btn')].find(x => x.innerText.includes('the testimony') && x.getClientRects().length), menu = document.querySelector('nav').getBoundingClientRect().height, line = document.querySelector('#v-bill .ln-row').getBoundingClientRect().top + scrollY; return [document.querySelector('.pa-bar').offsetHeight, (e ? Math.min(line, e.getBoundingClientRect().bottom + scrollY + menu) : line) / innerHeight]; }")
                ok(m[0] <= 72 and m[1] <= 1, f'phone: {n}, path {m[0]}px, testimony stands {m[1]:.2f} screens down')
        go('#bill/SB3025/testimony'); t = g.inner_text('#v-bill .bp-test'); s = g.evaluate("async () => (await import('/nextup2/billpage.js')).sayOf('SB 3025', true)"); ok('Human Services and Homelessness with Health' in s and 'Nate approved it' in t, f'{name}: the page says which committee, and the testimony whose move it is {s[:120]} {t[:160]}')
        go('#bills/issues'); ok('in conference' not in g.inner_text('#v-bills-issues'), f'{name}: no issue counts carried-over bills as in conference')
        ok(not errs, f'{name}: no script errors {errs}')
        if name == 'laptop':
            # a line added to a history is kept by the practice copy, so each made-up bill has a browser of its own
            def made(args):
                c = br.new_context(viewport={'width': w, 'height': h}); q = c.new_page()
                q.goto(BASE + '/nextup2.html?demo=1&as=KV'); q.wait_for_function("document.documentElement.dataset.ready === '1'")
                r = q.evaluate(TALKS, args); c.close(); return r
            for stage in ('governor', 'law', 'veto'):
                r = made([stage, '', ''])
                ok(r['before'] == ['skip', 'nothing recorded', 'skip'] and r['after'] == ['skip', 'not needed', 'skip'], f'{stage}, no conference: nothing until the history is here, then not needed {r}')
                r = made([stage, '', 'Senate Conferees Appointed: Gabbard Chair.'])
                ok(r['after'] == ['done', 'done', 'skip'], f'{stage}, conferees only in the history: ticked on the page, neutral in lists {r}')
                r = made([stage, 'CD1', ''])
                ok(r['before'][0] == 'done' and r['after'][2] == 'done', f'{stage}, a conference draft on the row: ticked in both {r}')
                r = made([stage, '', 'Decision making in Conference Room 325.'])
                ok(r['after'] == ['skip', 'not needed', 'skip'], f'{stage}, a conference room is not a conference {r}')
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
        steps, words = ('#v-bill .pa-full li', '#v-bill .pa-full [aria-current=step]') if name == 'laptop' else ('#v-bill .pa-steps i', '#v-bill .pa-words')
        ok(g.locator(steps).count() == 6 and g.locator(words).count() == 1, f'{name}: six stops, one current')
        now = g.inner_text(words).replace('\xa0', ' ')
        ok(('Senate committees' in now or now.startswith('Senate')) and 'ass by Mon 30 March' in now, f'{name}: HB 1523 says where it is, and until when it must be through {now}')
        t = g.inner_text('#v-bill .ln-say').replace('\xa0', ' '); ok(t == 'Senate Transportation hears it tomorrow at 3:00 PM, room 229. Nobody is going yet. I’m going', f'{name}: and the sentence over it says who hears it, when and where {t}')
        g.evaluate("window.__nextup.APP.leaf('way', 'HB 1523')"); g.wait_for_timeout(500); t = g.inner_text('#leaf').replace('\xa0', ' '); ok('Hearing tomorrow, 3:00 PM, room 229' in t and 'Senate Judiciary' in t, f'{name}: a press tells every stop'); g.keyboard.press('Escape'); g.wait_for_timeout(400)
        o = g.evaluate(ROWS)
        # a bill with something to do has one line more, before its history (R-451)
        ok([x for x in o if x != 'To do'] == ['Testimony', 'Talking points', 'Messages', 'Who decides next', 'History and facts'] and ('To do' not in o or o[-2] == 'To do'), f'{name}: testimony, talking points, messages, who decides, history and facts {o}')
        if name == 'phone': ok(g.evaluate("document.querySelector('.pa-bar').offsetHeight") <= 72, 'phone: the path is 72px at most')
        ok(wide(), f'{name}: no sideways scroll on the bill')
        go('#bill/SB2175'); ok([x for x in g.evaluate(ROWS) if x != 'To do'] == [x for x in o if x != 'To do'], f'{name}: waiting for a hearing, the lines stand in the same places')
        go('#bill/HB10'); ok('Stopped here' in g.inner_text('#v-bill .pa-full') if name == 'laptop' else 'topped' in g.inner_text('#v-bill .pa-bar'), f'{name}: a stopped bill says so')
        for how in ('', '&group=by', '&group=lead', '&group=issue'):
            go('#bills?who=all' + how); g.wait_for_timeout(300); t = g.evaluate("[...document.querySelectorAll('#v-bills .li-r')].map(e => e.offsetHeight)")
            ok(t and (max(t) <= 48 if name == 'laptop' else max(t) <= 110) and wide(), f'{name}: Bills {how}, one line to a row on a laptop, three at most on a phone ({len(t)} rows, {max(t)}px)')
        ok(not errs, f'{name}: no script errors {errs}')
    if '--only=results' not in sys.argv: squeezed(br)
    if '--only=squeezed' not in sys.argv: results(br)
    if not any(x.startswith('--only') for x in sys.argv): repairs(br)
    br.close()
print(f'\n{len(fails)} failed' if fails else '\nall passed'); sys.exit(1 if fails else 0)
