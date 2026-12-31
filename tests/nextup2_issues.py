# Next Up 2, Bills by issue (R-438, Nate 23 Dec; the list of R-451): whose bills Yours holds, the issue's sentence for every mix, opening day 2027, and the order in search.
#   python3 tests/nextup2_issues.py [base] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, re, pathlib, datetime, itertools, uuid
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from fake_supa import install, RPC

BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/')
SHOTS = next((a[8:] for a in sys.argv if a.startswith('--shots=')), None)
PEOPLE = ['JM', 'JN', 'JS', 'KV', 'KR', 'LR', 'MR', 'NT', 'PT', 'PH', 'RK', 'SY']
res = []
def ok(c, m, note=''):
    res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  [{str(note)[:700]}]' if note and not c else ''), flush=True)

READY = "document.documentElement.dataset.ready === '1'"
def practice(b, who, w=1440, h=900, at='#bills'):
    pg = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}{at}'); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(300); return pg, errs
def press(pg, sel, wait=300): pg.locator(sel).first.click(); pg.wait_for_timeout(wait)
# what the list holds at an address: every row, also the ones not drawn yet, and the groups with their names
ROWS = "async () => { const L = await import('./nextup2/list.js'); return L.rows('bills', L.q('bills')).map(b => b.number); }"
HEADS = "() => [...document.querySelectorAll('#v-bills .li-g h2')].map(e => e.firstChild.textContent.trim())"
WHOSE = "() => document.querySelector('#v-bills .li-who [aria-pressed=true]')?.textContent.replace(/[ 0-9]+$/, '')"
def at(pg, h): pg.evaluate('h => { location.hash = h; }', h); pg.wait_for_timeout(350)
# every row drawn: the list adds more as one scrolls
def unfold(pg):
    for _ in range(12): pg.evaluate("() => { const e = document.querySelector('#v-bills .li-main'); if (e) e.scrollTop = e.scrollHeight; }"); pg.wait_for_timeout(50)
# from the data itself: who leads, who follows, and the work that is truly the person's own on somebody else's bill
DATA = """() => { const M = window.__nextup.M, y = M.state().year, B = M.bills().filter(b => b.year === y), me = M.me(), open = M.state().jobs.filter(j => !j.done);
  const lead = b => b.leads.includes(me), fol = b => b.followers.includes(me), own = b => open.some(j => j.bill === b.number && (M.has(j) || j.by === me));
  const n = l => l.map(b => b.number), alive = b => b.stage !== 'stopped' && b.stage !== 'law';
  return { me, theirs: n(B.filter(b => lead(b) || fol(b) || own(b))), must: n(B.filter(b => (lead(b) || fol(b)) && b.stage !== 'law' && !(b.stage === 'stopped' && b.issues.length && b.issues.every(i => !M.billsOn(i.name).some(alive))))),      // an issue with nothing alive is one line: its page lists them
    monitor: B.filter(b => b.position === 'm' && alive(b) && lead(b)).length, teamMonitor: B.filter(b => b.position === 'm' && alive(b)).length,
    stopped: B.filter(b => b.stage === 'stopped' && (lead(b) || fol(b) || own(b))).length, teamStopped: B.filter(b => b.stage === 'stopped').length,
    ownedIssues: M.issueNames().filter(x => M.issueRow(x).owner_id === M.meId()),
    issues: [...new Set(B.filter(b => lead(b) || fol(b)).flatMap(b => b.issues.map(i => i.name)))] }; }"""
def foot(pg, k):
    t = pg.locator(f'#v-bills .li-rest[data-b="{k}"]'); return int(re.search(r'\d+', t.inner_text()).group()) if t.count() else 0

def whose(p):
    b = p.chromium.launch()
    for who in PEOPLE:
        pg, errs = practice(b, who); d = pg.evaluate(DATA)
        own = pg.evaluate("async () => (await import('./nextup2/count.js')).ours('me').length"); ok(pg.evaluate(WHOSE) == ('Yours' if own else 'Your coalitions' if who == 'SY' else 'Everyone'), f'{who}: Bills opens on Yours; for somebody who has none on their coalitions’, or on everyone’s', [own, pg.evaluate(WHOSE)]); at(pg, '#bills?who=me'); seen = set(pg.evaluate(ROWS)); ok(seen <= set(d['theirs']), f'{who}: Yours holds only their bills', sorted(seen - set(d['theirs']))[:8])
        ok(foot(pg, 'watch') == d['monitor'], f'{who}: the count of monitored bills at the foot is theirs', [foot(pg, 'watch'), d['monitor']]); ok(foot(pg, 'stopped') == d['stopped'], f'{who}: and the count of stopped ones, or law', [foot(pg, 'stopped'), d['stopped']])
        at(pg, '#bills?who=me&group=issue&also=watch,stopped'); unfold(pg); seen = set(pg.evaluate(ROWS)); names = set(pg.evaluate(HEADS)) - {'No issue yet'}
        ok(seen <= set(d['theirs']), f'{who}: by issue, with what we monitor and what stopped, still only theirs', sorted(seen - set(d['theirs']))[:8]); ok(set(d['must']) <= seen, f'{who}: and all of them', sorted(set(d['must']) - seen)[:8])
        want = set(pg.evaluate("t => { const M = window.__nextup.M; return t.map(n => M.bill(n).issues[0]?.name).filter(Boolean); }", sorted(seen))); names = {re.sub(r'\s\d+$', '', x) for x in names}; ok(names == want, f'{who}: every issue they have a bill on is there, and no other', [sorted(want - names)[:5], sorted(names - want)[:5]])
        if SHOTS: pg.screenshot(path=f'{SHOTS}/1440-{who}-by-issue.png')
        at(pg, '#bills?who=me&group=issue'); press(pg, '#v-bills .li-who button:has-text("Everyone")'); q = pg.evaluate('location.hash'); ok('who=all' in q and 'group=issue' in q, f'{who}: Everyone stays by issue', q)
        ok(foot(pg, 'watch') == d['teamMonitor'], f'{who}: under Everyone the count is the team’s', [foot(pg, 'watch'), d['teamMonitor']])
        press(pg, '#v-bills .li-who button:has-text("Yours")'); q = pg.evaluate('location.hash'); ok('who=all' not in q and 'group=issue' in q, f'{who}: Yours stays by issue', q)
        ok(not errs, f'{who}: no script error', errs[:3]); pg.context.close()
    b.close()

# ---------- the sentence: every mix of one to four bills ----------
# state: (stage, own chamber, chamber now, position, heard)
STATES = {'H': ('second', 'House', 'House', 1, True), 'S': ('second', 'Senate', 'Senate', 1, True), 'HS': ('second', 'House', 'Senate', 1, True), 'SH': ('second', 'Senate', 'House', 1, True),
          'F': ('final', 'House', 'Senate', 1, True), 'G': ('governor', 'House', 'Senate', 1, True), 'L': ('law', 'House', 'Senate', 1, True), 'X': ('stopped', 'House', 'House', 1, False),
          'U': ('second', 'House', 'House', 1, False), 'M': ('second', 'House', 'House', 'm', True)}
def expect(mix):
    bills = [STATES[k] for k in mix]; live = [x for x in bills if x[0] not in ('stopped', 'law', 'governor')]; n = len(live)
    g, l, s = (sum(x[0] == k for x in bills) for k in ('governor', 'law', 'stopped'))
    one = lambda k: 'One bill' if k == 1 else f'{k} bills'
    rest = ([f'{g} with the Governor'] if g else []) + ([f'{l} became law'] if l else []) + ([f'{s} stopped'] if s else [])
    if not n: return (f'{one(g)} with the Governor' if g else f'{one(l)} became law' if l else 'Nothing is alive this year'), ', '.join(rest)
    who = lambda k: ('both' if n == 2 else 'all') if k == n else f"{'one' if k == 1 else k} of them"
    if all(x[3] == 'm' for x in live): t = 'to monitor' if n == 1 else 'we monitor all'
    elif all(x[3] != 'm' and x[0] == 'second' and not x[4] for x in live): t = 'no hearing yet' if n == 1 else 'none has a hearing yet'
    elif n == 1: t = 'in conference' if live[0][0] == 'final' else f'in the {live[0][2]}'
    else:
        final = sum(x[0] == 'final' for x in live); past = [x for x in live if x[0] == 'final' or x[1] != x[2]]; came = {x[1] for x in past}; now = {x[2] for x in live}
        if final: t = f'{who(final)} in conference'
        elif past: t = f"{who(len(past))} past " + (f'the {came.pop()}' if len(came) == 1 else 'their first chamber')
        else: t = 'none past its first chamber' if len(now) > 1 else f"{'both' if n == 2 else 'all'} still in the {now.pop()}"
    long = ('One bill alive, ' if n == 1 else f'{n} bills alive, ') + t
    return long, (', '.join([f'{n} alive'] + rest) if rest else t[0].upper() + t[1:])

def edges(p):
    """no line of Bills runs past the edge of the screen, and what comes next, who leads and our position are never cut short; only a long name is, with dots"""
    b = p.chromium.launch(); OUT = """() => [...document.querySelectorAll('#v-bills .li-r')].flatMap(r => { const o = [], e = r.getBoundingClientRect(); if (e.right > innerWidth + 1 || e.left < -1) o.push('row ' + r.innerText.slice(0, 60)); r.querySelectorAll('[role=cell], .li-l1, .li-l2').forEach((c, i) => { const x = c.querySelector('.li-go') || c; if (i > 1 && x.scrollWidth > x.clientWidth + 1 || c.getBoundingClientRect().right > innerWidth + 1) o.push(c.innerText.slice(0, 60)); }); return o; })"""
    for w, h in ((1440, 900), (1280, 800), (1024, 768), (390, 844)):
        bad, n = [], 0
        for who in ('KV', 'NT', 'KR', 'LR'):
            pg, errs = practice(b, who, w, h); pg.evaluate("document.fonts.ready")
            for group in ('', '&group=by', '&group=issue', '&group=lead'):
                for w_ in ('me', 'all'): at(pg, f'#bills?who={w_}{group}'); n += pg.locator('#v-bills .li-r').count(); bad += [(who, group, w_, t) for t in pg.evaluate(OUT)]
            pg.context.close()
        ok(n > 100 and not bad, f'{w}: no line of Bills runs past the edge ({n} lines read)', bad[:6])
    b.close()

def sentence(p):
    b = p.chromium.launch(); pg, errs = practice(b, 'KV')
    mixes = [list(c) for k in (1, 2, 3, 4) for c in itertools.combinations_with_replacement(STATES, k)]
    got = pg.evaluate("""([mixes, states]) => mixes.map(mix => { const bills = mix.map((k, i) => { const [stage, own, chamber, position, heard] = states[k]; return { number: `ZZ ${i}`, stage, own, chamber, position, heard: heard ? { at: 0 } : null, promised: false }; });
      const s = window.__nextup.M.issueStands(bills); return [s.long, s.short]; })""", [mixes, STATES])
    bad = [(m, g, expect(m)) for m, g in zip(mixes, got) if tuple(g) != expect(m)]
    ok(not bad, f'sentence: {len(mixes)} mixes of 1 to 4 bills', bad[:4])
    for mix, long, short in ((['HS', 'SH'], '2 bills alive, both past their first chamber', 'Both past their first chamber'), (['HS', 'S'], '2 bills alive, one of them past the House', 'One of them past the House'),
                             (['HS', 'SH', 'S'], '3 bills alive, 2 of them past their first chamber', '2 of them past their first chamber'), (['HS', 'X', 'X', 'X', 'X'], 'One bill alive, in the Senate', '1 alive, 4 stopped')):
        g = pg.evaluate("""([m, s]) => { const x = window.__nextup.M.issueStands(m.map(k => { const [stage, own, chamber, position, heard] = s[k]; return { number: 'ZZ', stage, own, chamber, position, heard: heard ? {} : null }; })); return [x.long, x.short]; }""", [mix, STATES])
        ok(g == [long, short], f'sentence: {" ".join(mix)}', g)
    # the page, By issue and search say the same; no way to Staff v6
    for sl, name in (('disposable-e-cigarette-ban', 'Disposable e-cigarette ban'), ('funding-for-maui-wildfire-health-study', 'Funding for Maui wildfire health study'), ('more-local-food-in-school-meals', 'More local food in school meals')):
        pg.evaluate("s => { location.hash = '#issue/' + s; }", sl); pg.wait_for_timeout(450); t = ' '.join(pg.inner_text('#v-issue .is-answer').split()); ok(t == '2 bills alive, both past their first chamber', f'issue page: {name}', t)
        ok('Staff v6' not in pg.inner_text('#v-issue') and not pg.locator('#v-issue a[href*=staff6]').count(), f'issue page: no Staff v6, {name}')
        if SHOTS and sl.startswith('disposable'): pg.screenshot(path=f'{SHOTS}/1440-KV-issue-page.png')
    ok(not errs, 'sentence: no script error', errs[:3]); b.close()

# ---------- search ----------
def search(p):
    b = p.chromium.launch()
    for who in ('KV', 'LR', 'NT'):
        for w, h in ((1440, 900), (390, 844)):
            pg, errs = practice(b, who, w, h, '#next-up')
            for q in ('e-cigarette', 'school meals', 'tobacco', 'HB 756'):
                if w < 1000: press(pg, 'header>nav>[data-of=find]', 400)
                else: pg.locator('#find-box').click()
                pg.locator('#find-box').fill(q); pg.wait_for_timeout(350)
                r = pg.evaluate("""q => { const M = window.__nextup.M, t = [...document.querySelectorAll('#find-list [role=option]')].map(x => x.querySelector('.s-t').textContent.trim()), kinds = [...document.querySelectorAll('#find-list [role=option] .s-t')];
                  const issues = new Map(M.issueNames().map(n => [n, M.issueStands(M.billsOn(n), { over: M.ended() }).short])), byName = new Map(M.bills().map(b => [b.number, b]));
                  return [...document.querySelectorAll('#find-list [role=option]')].map(e => { const title = e.querySelector('.s-t').textContent.trim(), num = (title.match(/\\b[HS][BCR]{1,2} \\d+$/) || [])[0], sub = e.querySelector('.s-n')?.textContent.trim() || '';
                    return issues.has(title) && !num ? { issue: title, right: sub === issues.get(title) } : num && byName.has(num) ? { bill: num, gone: byName.get(num).stage === 'stopped', mine: M.yoursBill(byName.get(num)) } : { other: title }; }); }""", q)
                iss = [i for i, x in enumerate(r) if 'issue' in x]; bills = [i for i, x in enumerate(r) if 'bill' in x]
                if q in ('e-cigarette', 'school meals'):
                    alive = pg.evaluate("l => { const M = window.__nextup.M; return l.map(n => M.billsOn(n).some(b => b.stage !== 'stopped')); }", [r[i]['issue'] for i in iss]); up = [i for i, a in zip(iss, alive) if a]; low = [i for i, a in zip(iss, alive) if not a]
                    ok(up and bills and max(up) < min(bills) and (not low or min(low) > max(up)), f'{who} {w} search "{q}": an issue with something alive stands above the bills, and above one with nothing alive', r)
                ok(all(r[i]['right'] for i in iss), f'{who} {w} search "{q}": each issue says how it stands', [r[i] for i in iss][:3])
                mine = [(r[i]['gone'], not r[i]['mine']) for i in bills if r[i]['bill'] != q]; ok(mine == sorted(mine), f'{who} {w} search "{q}": what is alive comes first, and in it your own bills', [r[i] for i in bills][:8])
                if q == 'HB 756': ok(bills and r[bills[0]]['bill'] == 'HB 756', f'{who} {w} search: the number asked for is first', r[:3])
                if SHOTS and q == 'e-cigarette' and who == 'KV': pg.screenshot(path=f'{SHOTS}/{w}-KV-search.png')
                pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
            n = pg.evaluate("window.__nextup.M.bills().filter(b => /tobacco/i.test(b.name)).length"); got = pg.evaluate("async () => (await import('./nextup2/find.js')).search('tobacco').filter(x => x.type === 'bill').length"); ok(got >= n, f'{who} {w} search still finds everything', [got, n])
            ok(not errs, f'{who} {w} search: no script error', errs[:3]); pg.context.close()
    b.close()

# ---------- the live code path, against the fake database ----------
ISO = lambda d: d.strftime('%Y-%m-%dT%H:%M:%S.000Z')
def live(p, on, setup=None, w=1440, h=900, at='#bills'):
    b = p.chromium.launch(); c = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); pg = c.new_page(); errs = []
    pg.clock.install(time=on.replace(tzinfo=datetime.timezone.utc)); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)
    rec = install(c, me_email='nate@example.test'); x = setup(rec) if setup else None
    pg.goto(BASE + '/nextup2.html' + at); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(1500); return b, pg, rec, x, errs

def followed(p):
    def setup(rec):
        me = rec.me['id']; other = next(a for a in rec.data['advocates'] if a['initials'] == 'KR')['id']
        l = [b for b in rec.data['bills'] if b.get('tracked') and b.get('nickname') and b.get('position') not in (None, 'monitor') and b.get('stage') not in ('dead', 'vetoed', 'enacted', 'governor') and not b.get('died_deadline') and any(x['bill_id'] == b['id'] for x in rec.data['bill_issues'])]
        f = l[0]; rec.data['bill_assignments'][:] = [a for a in rec.data['bill_assignments'] if a['bill_id'] != f['id'] and a['advocate_id'] != me] + [{'bill_id': f['id'], 'advocate_id': other}]
        rec.data['bill_follows'] = [{'advocate_id': me, 'bill_id': f['id']}]; rec.data['testimony_drafts'][:] = []; return f
    b, pg, rec, f, errs = live(p, datetime.datetime(2026, 3, 16, 19, 0), setup)
    num = f['bill_number'].replace('HB', 'HB ').replace('SB', 'SB ')
    at(pg, '#bills?who=me&group=issue'); unfold(pg); row = pg.locator(f'#v-bills .li-r[data-key="{num}"]'); line = ' '.join(row.first.inner_text().split()) if row.count() else ''
    ok(num in line and 'Kris' in line and 'You' not in line, 'followed: it is among Yours under its issue, and says who leads it, not You', [num, line])
    ok(pg.evaluate("n => { const M = window.__nextup.M; return M.follows(M.bill(n)) && !M.mine(M.me()).some(j => j.bill === n); }", num), 'followed: and it is no job of yours')
    ok(not errs and not rec.blocked and not rec.unknown, 'followed: no error, no unknown request', [errs[:2], rec.unknown[:2]]); b.close()
    # somebody who leads and follows nothing
    def none(rec): rec.data['bill_assignments'][:] = [a for a in rec.data['bill_assignments'] if a['advocate_id'] != rec.me['id']]; rec.data['testimony_drafts'][:] = []; rec.data['issues'][:] = [{**i, 'owner_id': None} for i in rec.data['issues']]; rec.me.update(is_admin=False, can_approve=False, is_reviewer=False)
    for w, h in ((1440, 900), (390, 844)):
        b, pg, rec, _, errs = live(p, datetime.datetime(2026, 3, 16, 19, 0), none, w, h)
        t = pg.inner_text('#v-bills'); ok(pg.evaluate(WHOSE) == 'Everyone' and pg.locator('#v-bills .li-r').count() > 20, f'{w} no bills: Bills opens on everyone’s', [pg.evaluate(WHOSE), t[:200]])
        press(pg, '#v-bills .li-who button:has-text("Yours")'); t = pg.inner_text('#v-bills'); ok('No bill of yours' in t and 'See everyone' in t and pg.evaluate(WHOSE) == 'Yours', f'{w} no bills: Yours says so', [pg.evaluate(WHOSE), t[:200]])
        at(pg, '#bills?who=me&group=issue'); t = pg.inner_text('#v-bills'); ok('No bill of yours' in t, f'{w} no bills: by issue says so', t[:200])
        press(pg, '#v-bills .li-none button'); ok(pg.evaluate(WHOSE) == 'Everyone' and pg.locator('#v-bills .li-r').count() > 20, f'{w} no bills: the button shows everyone’s', pg.evaluate('location.hash'))
        ok(not errs, f'{w} no bills: no script error', errs[:3]); b.close()

NEW = [{'id': str(uuid.uuid4()), 'bill_number': f'HB{n}', 'chamber': 'House', 'title': 'RELATING TO HEALTH.', 'description': 'Sample.', 'introduced_at': None, 'companions': [], 'matches': [{'campaign_id': None, 'name': 'x', 'terms': ['health']}], 'lookalike': None} for n in (9001, 9002, 9003)]
CAL = [('intro_cutoff', 'Intro cutoff', '01-27', None), ('first_triple', 'Triple filing', '02-10', 'H'), ('first_lateral', 'Lateral', '02-19', None), ('first_decking', 'Decking', '03-05', None), ('first_crossover', 'Crossover', '03-11', None),
       ('second_triple', 'Triple filing', '03-18', None), ('second_lateral', 'Lateral', '03-29', None), ('second_decking', 'Decking', '04-09', None), ('second_crossover', 'Cross back', '04-15', None), ('final_decking', 'Final decking', '04-28', None), ('sine_die', 'Sine die', '05-07', None)]
def unmarked(rec):
    """the same, but nobody has marked last session's bills as dead"""
    year2027(rec, False)

def year2027(rec, close=True):
    """the 2027 calendar is loaded; no 2027 bill is on the list; new ones wait to be sorted"""
    rec.me['can_approve'] = True      # the made-up new bills have no issue lead: they are for whoever approves to sort (R-440)
    for i in rec.data['issues'][:3]: i['owner_id'] = rec.me['id']
    for x in rec.data['bills']:      # last session is closed: what did not pass is dead
        if close and x.get('stage') != 'enacted': x['stage'] = 'dead'
    rec.data['session_calendar'] += [{'session_year': 2027, 'opening_day': '2027-01-20', 'sine_die': '2027-05-07', 'off_days': []}]
    rec.data['session_deadlines'] += [{'session_year': 2027, 'key': k, 'label': l, 'deadline_date': f'2027-{d}', 'gates': [], 'sort_order': i + 1, 'chamber': c, 'bills': None, 'replaces': None} for i, (k, l, d, c) in enumerate(CAL)]

def opening(p):
    was = RPC['triage_queue']; RPC['triage_queue'] = lambda body, rec: [dict(x) for x in NEW]
    for day in (20, 27):
        for w, h in ((1440, 900), (390, 844)):
            b, pg, rec, _, errs = live(p, datetime.datetime(2027, 1, day, 19, 0), year2027, w, h)
            tag = f'{day} Jan {w}'; s = pg.evaluate("(() => { const M = window.__nextup.M; return [M.state().year, M.ended(), M.season().over, window.__nextup.APP.toSort, M.issueNames().filter(n => M.issueRow(n).owner_id === M.meId()).length]; })()")
            for q in ('', '?group=by', '?who=all&group=issue', '?who=all&group=lead'):
                at(pg, '#bills' + q); t = ' '.join(pg.inner_text('#v-bills').split())
                ok('The session is over' not in t and 'No 2027 bill is on our list yet' in t, f'{tag} {q}: no 2027 bill yet, not "over"', [s, t[:250]])
            at(pg, '#bills'); t = pg.inner_text('#v-bills'); ok('3 new ones wait to be sorted' in t, f'{tag}: how many new ones wait', [s, t[:200]])
            if SHOTS: pg.screenshot(path=f'{SHOTS}/{w}-opening-{day}-jan.png')
            press(pg, '#v-bills .li-none button', 700); ok(pg.evaluate('location.hash') == '#bills/new' and '3' in pg.inner_text('#v-bills-new'), f'{tag}: one press to where they are sorted', pg.evaluate('location.hash'))
            name = pg.evaluate("() => { const M = window.__nextup.M; return M.issueNames().find(n => M.issueRow(n).owner_id === M.meId()); }"); ok(s[4] > 0 and name, f'{tag}: you have issues of your own', s); at(pg, '#bills/issues')
            press(pg, f'#v-bills-issues :is(a,button):has-text("{name}")', 700); t = ' '.join(pg.evaluate("() => (document.querySelector('#page') || document.querySelector('main>.view:not([hidden])')).innerText").split()); ok('No bills on this yet' in t and 'session is over' not in t, f'{tag}: an issue opens, and says there is no bill yet', t[:200])
            for v in ('next-up', 'week', 'ahead'):
                pg.evaluate("v => { location.hash = '#' + v; }", v); pg.wait_for_timeout(700); t = ' '.join(pg.inner_text(f'#v-{v}').split()); print(f'    {tag} {v}: {t[:400]}')
                if SHOTS: pg.screenshot(path=f'{SHOTS}/{w}-opening-{day}-jan-{v}.png')
                ok('undefined' not in t and 'NaN' not in t and 'session is over' not in t.lower(), f'{tag} {v}: whole, and not "over"', t[:200])
            ok(not errs and not rec.blocked and not rec.unknown, f'{tag}: no error, no unknown request', [errs[:2], rec.unknown[:2]]); b.close()
    # last session's bills that nobody marked as dead are over all the same: nothing asks for a hearing on them
    b, pg, rec, _, errs = live(p, datetime.datetime(2027, 1, 27, 19, 0), unmarked)
    old = pg.evaluate("(() => { const M = window.__nextup.M; return [M.live().filter(x => x.year < 2027).map(x => x.number), M.state().jobs.filter(j => !j.done).map(j => j.bill), M.asks('all').map(x => x.bill.number)]; })()"); ok(not any(old), 'Jan 2027, bills left unmarked: none of last session is alive, a job or to be asked for', [len(x) for x in old])
    for v in ('next-up', 'week', 'ahead', 'bills'):
        pg.evaluate("v => { location.hash = '#' + v; }", v); pg.wait_for_timeout(600); t = ' '.join(pg.inner_text(f'#v-{v}').split()); ok('of 2026' not in t and 'to ask for' not in t and 'undefined' not in t, f'Jan 2027, bills left unmarked, {v}: nothing of last session', t[:300])
    ok(not errs, 'Jan 2027, bills left unmarked: no script error', errs[:2]); b.close()
    # and after sine die it is over
    b, pg, rec, _, errs = live(p, datetime.datetime(2026, 7, 1, 19, 0)); t = pg.inner_text('#v-bills'); ok('The session is over' in t, 'July 2026: the session is over', t[:200]); ok(not errs, 'July: no script error', errs[:2]); b.close()
    RPC['triage_queue'] = was

if __name__ == '__main__':
    only = next((a[7:] for a in sys.argv if a.startswith('--only=')), None)
    with sync_playwright() as p:
        for f in (whose, edges, sentence, search, followed, opening):
            if not only or f.__name__ == only: f(p)
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
