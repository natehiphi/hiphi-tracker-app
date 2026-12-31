# Next Up 2 (R-451): every number and the list behind it (nextup2/count.js), on four days of the practice data: 26 January, 9 February, 2 March, 16 March.
# Each number is held against its own list, and against the bills one by one with the app's functions (m.js), so that a number and what it opens cannot part.
#   python3 tests/nextup2_count.py [base]      base defaults to http://127.0.0.1:8833
import sys, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/'); res = []
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  {str(note)[:900]}' if not c else ''), flush=True)

READ = """async () => { const C = await import('/nextup2/count.js'), { S } = await import('/staff6/data.js'), M = window.__nextup.M, n = l => l.map(b => b.number), all = C.ours(), st = b => M.stands(b), live = b => b.stage !== 'stopped' && b.stage !== 'law';
  const people = {}; for (const p of M.people()) { const w = n2(C.withYou(p)); if (w) people[p] = [w, C.today(p).length, C.withYou(p).every(j => j.ids?.length), C.today(p).every(j => C.withYou(p).includes(j))]; } function n2(l) { return l.length; }
  const again = M.bills().filter(b => live(b) && b.position !== 'm'), mine = C.ours('me');
  return { ours: n(all), need: n(C.need()), have: n(C.have()), rest: n(C.rest()), noAsk: n(C.noAsk()), again: n(again), needAgain: n(all.filter(b => st(b) === 'needs')), haveAgain: n(all.filter(b => st(b) === 'set')), noAskAgain: n(all.filter(b => st(b) === 'needs' && !b.ask && !(S.todos?.[b.raw.id] || []).some(t => !t.done && t.assignee_id && /^ask /i.test(t.title)))),
    gates: C.byGate().map(g => [g.gate.id, M.date(g.t), n(g.list), g.t]), people, risk: C.atRisk().map(r => ({ b: r.b.number, why: r.why, until: r.until, who: r.who })), riskMine: C.atRisk(mine).map(r => r.b.number), mine: n(mine), mineAgain: n(all.filter(b => M.yoursBill(b))),
    past: C.atRisk().filter(r => r.until <= M.now()).length, order: C.atRisk().every((r, i, l) => !i || l[i - 1].until <= r.until), much: M.people().filter(p => C.tooMuch(p)), MUCH: C.MUCH };
}"""
DAYS = {'2026-01-26': dict(risk=0, ours=211), '2026-02-09': dict(risk=8, ours=244, need=207, have=13, rest=24), '2026-03-02': dict(risk=8, ours=115, need=59, have=23, rest=33),
        '2026-03-16': dict(risk=6, ours=75, need=49, have=19, rest=7, noAsk=46, gates=[1, 36, 12], people={'Kris': 10, 'Jaylen': 3, 'Jess': 3, 'Kevin': 2, 'James': 1, 'Patti': 1})}

def start(p, day):
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 1440, 'height': 900}); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    if day == '2026-03-16': url = f'{BASE}/nextup2.html?demo=1&as=KR'
    else:      # the other weeks are the practice weeks of today's Next Up, with this app put in their place
        h = (ROOT / 'nextup-weeks.html').read_text(); c.route('**/nextup-weeks.html*', lambda r: r.fulfill(status=200, content_type='text/html', body=h.replace('nextup/weeks', 'nextup2/weeks'))); url = f'{BASE}/nextup-weeks.html?demo=1&week={day}&as=KR'
    pg.goto(url); pg.wait_for_function("document.documentElement.dataset.ready === '1' && window.__nextup && window.__nextup.M.me()", timeout=40000); return b, pg, errs

def day(p, d, want):
    b, pg, errs = start(p, d); x = pg.evaluate(READ); same = lambda a, c: sorted(a) == sorted(c)
    for k in ('ours', 'need', 'have', 'rest', 'noAsk'):
        if k in want: ok(len(x[k]) == want[k], f'{d}: {k} {want[k]}', len(x[k]))
    ok(same(x['ours'], x['again']) and same(x['need'], x['needAgain']) and same(x['have'], x['haveAgain']) and same(x['noAsk'], x['noAskAgain']), f'{d}: each list, bill by bill, is what the app says of the bill')
    ok(same(x['need'] + x['have'] + x['rest'], x['ours']) and len(set(x['ours'])) == len(x['ours']), f'{d}: need, have and the rest make the whole, no bill twice')
    ok(same([n for g in x['gates'] for n in g[2]], x['need']) and [g[3] for g in x['gates']] == sorted(g[3] for g in x['gates']), f'{d}: by the day they stop, the soonest first, they make all that need one', [(g[0], len(g[2])) for g in x['gates']])
    ok(len(x['risk']) == want['risk'], f'{d}: {want["risk"]} at risk', x['risk']); ok(x['order'] and not x['past'] and all(r['why'] in ('late', 'filing', 'ask', 'nolead') for r in x['risk']), f'{d}: the soonest first, each with its reason, none already over', x['risk'])
    ok(all(r['b'] in x['ours'] for r in x['risk']) and set(x['riskMine']) == {r['b'] for r in x['risk']} & set(x['mine']), f'{d}: at risk is of our bills, and yours are those of them that are yours', x['riskMine'])
    ok(same(x['mine'], x['mineAgain']), f'{d}: yours is what the app calls yours', len(x['mine'])); ok(all(v[2] and v[3] for v in x['people'].values()), f'{d}: what is with somebody has an owner, and today is part of it', x['people'])
    if 'gates' in want: ok([len(g[2]) for g in x['gates']] == want['gates'], f'{d}: {want["gates"]} by the day they stop', [(g[1], len(g[2])) for g in x['gates']])
    if 'people' in want:
        ok({k: v[0] for k, v in x['people'].items()} == want['people'], f'{d}: how much is with each', x['people'])
        s = pg.evaluate("""async () => { const C = await import('/nextup2/count.js'), M = window.__nextup.M, f = M.toT('2026-03-13T15:00:00-10:00'), p = C.posted(f), m = C.moved(f), b = M.bills().find(b => b.followers?.length === 0 && M.yoursBill(b)); return { posted: p.map(b => b.number), have: p.every(b => M.hearingsOf(b.number).length), moved: m.list.length, days: m.list.every(x => x.at >= m.from * 24 && x.at <= M.now()), later: C.posted(M.now()).length }; }""")
        ok(len(s['posted']) == 10 and len(set(s['posted'])) == 10 and s['have'], f'{d}: 10 got a hearing since Friday 3 PM, each has one', s); ok(s['later'] == 0 and s['days'], f'{d}: nothing is news before it happened', s)
        ok([(r['b'], r['why']) for r in x['risk']] == [('SB 3234', 'late'), ('SB 3025', 'filing'), ('HB 1562', 'late'), ('SB 3076', 'late'), ('SB 11', 'ask'), ('HB 2444', 'nolead')], f'{d}: which are at risk, and why', x['risk'])
        # What a person does shows in the numbers at once.
        c = pg.evaluate("""async () => { const C = await import('/nextup2/count.js'), A = await import('/nextup2/act.js'), { APP, M } = window.__nextup, say = () => [C.atRisk().map(r => r.b.number).includes('HB 2444'), C.atRisk().length]; const a = say(); await APP.change(() => A.lead('HB 2444', 'Kris'), { stay: true }); const b = say(); return [a, b]; }""")
        ok(c == [[True, 6], [False, 5]], f'{d}: a bill that gets a lead is no longer at risk', c)
    ok(not errs, f'{d}: no script error', errs[:3]); b.close()

with sync_playwright() as p:
    for d, w in DAYS.items():
        try: day(p, d, w)
        except Exception as e: ok(False, f'{d} broke off', repr(e)[:700])
print(f'{sum(res)} of {len(res)} passed'); sys.exit(0 if res and all(res) else 1)
