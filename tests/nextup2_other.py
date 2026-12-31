# Next Up 2, "Other possible action items" (R-439): the quiet list's seven groups, each counted again here from the tracker's own facts; that a line leaves once done;
# that every line opens a place that can do it; and that the panel is right when there is nothing to say (off season, July, the last day, opening day).
#   python3 tests/nextup2_other.py [base] [--only=name,name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, re, os, time, pathlib, datetime, uuid
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from fake_supa import install

BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/')
opt = lambda k: next((a.split('=', 1)[1] for a in sys.argv if a.startswith(f'--{k}=')), None)
ONLY, SHOTS = opt('only'), opt('shots')
PEOPLE = ['KV', 'KR', 'NT', 'JN', 'LR']; MARCH = datetime.datetime(2026, 3, 16, 19, 0)      # Mon 16 March 2026, 9 AM in Hawaii
READY = "document.documentElement.dataset.ready === '1'"
res = []
def ok(c, m, note=''):
    res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  [{str(note)[:600]}]' if note and not c else ''), flush=True)
    if not c: mark('error', f'{m}  {str(note)[:600]}')
# On GitHub a line written like this stands on the run's own page, where it can be read without the log.
def mark(kind, words):
    if os.environ.get('GITHUB_ACTIONS'): print(f'::{kind}::nextup2_other: ' + words.replace('%', '%25').replace('\n', '%0A'), flush=True)

def practice(b, who, w=1440, h=900):
    c = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); c.route(re.compile(r'https://mail\.google\.com/.*'), lambda r: r.fulfill(body='mail'))
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}'); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(300); return pg, errs
def panel(pg):
    pg.evaluate("() => { const A = window.__nextup.APP; A.close(true); A.leaf('other'); }"); pg.wait_for_timeout(500)
def unfold(pg):
    for k in pg.evaluate("[...document.querySelectorAll('#leaf .ot-group [data-do=unfold][aria-expanded=false]')].map(x => x.dataset.a)"): pg.locator(f'#leaf [data-do=unfold][data-a="{k}"]').click(); pg.wait_for_timeout(120)
ROWS = "Object.fromEntries([...document.querySelectorAll('#leaf .ot-group')].map(g => [g.dataset.group, [...g.querySelectorAll('[data-do=other-open]')].map(x => x.dataset.b)]))"
# A chair who has not answered for days, or said no, is a line of its own on Next Up (R-451), and not in this list as well.
WAIT = "async () => (await import([...performance.getEntriesByType('resource')].map(r => r.name).find(n => /nextup2\\/next\\.js/.test(n)))).extras().filter(x => /^x:(wait|no):/.test(x.id)).map(x => x.bill)"
def rows(pg): panel(pg); unfold(pg); return pg.evaluate(ROWS)

# The same seven questions, asked of the rows and not of other.js.
COUNT = """() => { const M = window.__nextup.M, S = M.state(), me = M.me(), id = M.meId(), now = M.now(), B = M.bills();
  const alive = b => !['stopped', 'law'].includes(b.stage) && M.stands(b) !== 'stopped' && !(b.stage === 'second' && b.gate && b.gate.missed && !b.decided && !M.hearingsOf(b.number).length), led = B.filter(b => alive(b) && b.leads.includes(me)), ours = led.filter(b => b.position !== 'm');
  const jobs = n => S.jobs.filter(j => j.bill === n && !j.done), asking = j => j.kind === 'ask' || j.kind === 'vote', mayHave = j => j.ids.includes(id);
  const contact = b => M.chairsTo(b).filter(Boolean).length > 0;
  const chairs = ours.filter(b => { if (!contact(b) || b.stage !== 'second' || !b.gate || M.hearingsOf(b.number).length || !(b.position > 0 || b.position === 0)) return false;
    const open = jobs(b.number).find(asking), sent = b.asked && !b.promised && !b.refused; if (sent) return !(open && !open.soon);
    return !b.asked && !b.promised && !b.refused && !!open && open.soon && mayHave(open) && M.chairsTo(b).filter(Boolean).some(l => l.email || l.phone); }).map(b => b.number);
  const tell = S.jobs.filter(j => j.kind === 'no' && !j.done && j.b.leads.includes(me) && alive(j.b)).map(j => j.bill);
  const soon = S.hearings.filter(h => !h.cancelled && h.at > now && h.at <= now + 168 && h.bills.some(n => ours.some(b => b.number === n)));
  const going = soon.filter(h => !M.goingTo(h).includes(id)).map(h => h.id);
  const members = [...new Set(soon.flatMap(h => h.bills.filter(n => ours.some(b => b.number === n)).flatMap(n => { const b = M.bill(n); if (b.stage !== 'second') return [];
      return b.at.filter(c => h.by.includes(c) && M.committee(c).members.some(l => M.legislator(l) && !(M.stance(n, l) || {}).v)).map(c => `${n}|${c}`); })))];
  const words = l => (l || []).map(x => String(x.text || x).trim()).filter(Boolean);
  const points = ours.filter(b => [2, 1.5, 1, -1, -2].includes(b.position)).filter(b => { let l = words(b.raw.talking_points); if (!l.length) { const i = b.issues.find(x => words(x.talking_points).length); if (i) l = words(i.talking_points); } return l.length < 3; }).map(b => b.number);
  const names = led.filter(b => !String(b.raw.nickname || '').trim()).map(b => b.number);
  const P = window.__nextup.M.approves, free = B.filter(b => alive(b) && !b.leads.length && b.position !== 'm');
  return { chairs, tell, going, members, points, names, free: free.map(b => ({ n: b.number, owner: b.issues.some(i => i.owner_id === id), mine: jobs(b.number).some(j => j.kind === 'assign' && !j.soon && mayHave(j)) })),
    ledOrNone: B.filter(b => b.leads.includes(me) || !b.leads.length).map(b => b.number) }; }"""
APPROVER = {'KV': False, 'KR': True, 'NT': None, 'JN': None, 'LR': False}      # None: read from the list itself

def counts(p):
    b = p.chromium.launch()
    for who in PEOPLE:
        pg, errs = practice(b, who); want = pg.evaluate(COUNT); panel(pg); first = pg.evaluate(ROWS); got = rows(pg)
        can = pg.evaluate("async () => { const D = await import('./staff6/data.js'); const me = D.S.advocates.find(a => a.id === window.__nextup.M.meId()); return !!me.can_approve; }")
        want['chairs'] = [n for n in want['chairs'] if n not in pg.evaluate(WAIT)]; want['nolead'] = [x['n'] for x in want['free'] if not x['mine'] and (can or x['owner'])]
        for g in ['chairs', 'tell', 'going', 'members', 'points', 'names', 'nolead']:
            ok(sorted(got.get(g, [])) == sorted(want[g]), f'{who}: {g}, {len(want[g])}', [got.get(g, []), want[g]])
        heads = pg.evaluate("[...document.querySelectorAll('#leaf .ot-group h2')].map(h => h.textContent)")
        order = ['Chairs to ask', 'Tell the team', 'Our position to choose', 'Who is going', 'Thank the chair', 'Where members stand', 'Talking points', 'Short names', 'Bills with no lead']
        ok(heads == [h for h in order if h in heads], f'{who}: the groups are in their order, and none is empty', heads)
        bills = [n.split('|')[0] for g, l in got.items() if g != 'going' for n in l]
        ok(set(bills) <= set(want['ledOrNone']), f'{who}: no bill that somebody else leads, followed or not', sorted(set(bills) - set(want['ledOrNone']))[:6])
        print('    ', who, {g: len(l) for g, l in got.items()})
        panel(pg); t = pg.inner_text('#leaf'); ok(('Nobody is going yet to a hearing today that has a bill of yours. The rest can wait.' if any(x in map(str, got.get('going', [])) for x in pg.evaluate("() => { const M = window.__nextup.M; return M.hearings().filter(h => M.dayOf(h.at) === 0).map(h => String(h.id)); }")) else 'None of these has to be done today.') in t and pg.inner_text('#leaf-title').strip() == 'Other possible action items', f'{who}: the name and the first line')
        ok(all(len(first[g]) == min(3, len(l)) for g, l in got.items()), f'{who}: three in each until asked for more', {g: len(l) for g, l in first.items()})
        small = pg.evaluate("[...document.querySelectorAll('#leaf .leaf-body *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()) && parseFloat(getComputedStyle(e).fontSize) < 15).length"); ok(not small, f'{who}: nothing under 15px', small)
        ok(not errs, f'{who}: no script error', errs[:3]); pg.context.close()
    b.close()

# Where each line has to lead: a control that does it, and where the keyboard is.
AT = {'chairs': '#v-bill .bp-do .btn, #leaf #talk-find, #leaf #talk-said, #leaf .talk button', 'tell': '[data-draft^="say:"]', 'going': '#v-hearing [data-do=heardgoing]', 'members': '#leaf [data-do=stance]',
      'points': '#v-bill [data-do=newpoint]', 'names': '#leaf input', 'nolead': '#leaf [data-do=togglelead]'}
# What a chair answered is written down with the talk (nextup2/talk.js): whom, the answer, and what was said.
def answered(pg, words, said):
    pg.wait_for_selector('#leaf #talk-said')
    if not pg.locator('#leaf [data-do=talk-answer]').count(): pg.locator('#leaf [data-do=talk-who]').first.click(); pg.wait_for_selector('#leaf [data-do=talk-answer]')      # two chairs: who it was is chosen first
    pg.locator('#leaf [data-do=talk-answer]', has_text=words).click(); pg.fill('#leaf #talk-said', said); pg.click('#leaf [data-do=talk-save]'); pg.wait_for_selector('#leaf .talk-four')
def press(pg, g, key, wait=500):
    panel(pg); unfold(pg); pg.locator(f'#leaf [data-do=other-open][data-a="{g}"][data-b="{key}"]').click(); pg.wait_for_timeout(wait)
def opens(p):
    b = p.chromium.launch()
    for who, w, h, most in [('KV', 1440, 900, 9), ('KR', 390, 844, 3), ('NT', 1440, 900, 3), ('LR', 390, 844, 3)]:
        pg, errs = practice(b, who, w, h); got = rows(pg)
        for g, l in got.items():
            bad = []
            for key in l[:most]:
                pg.evaluate("() => { window.__nextup.APP.close(true); window.__nextup.APP.go('next-up'); }"); pg.wait_for_timeout(150); press(pg, g, key)
                at = pg.evaluate("s => { const l = [...document.querySelectorAll(s)].filter(e => e.getClientRects().length); return { there: l.length, focus: l.some(e => e === document.activeElement) }; }", AT[g])
                if not (at['there'] and at['focus']): bad.append([key, at])
            ok(not bad, f'{who} {w}: {g}, {min(most, len(l))} lines open where it is done, with the keyboard on it', bad)
        ok(not errs, f'{who} {w}: no script error', errs[:3]); pg.context.close()
    b.close()

def done(p):
    b = p.chromium.launch()
    # who is going
    pg, errs = practice(b, 'KV'); got = rows(pg); key = got['going'][0]; press(pg, 'going', key); pg.click('#v-hearing [data-do=heardgoing]'); pg.wait_for_timeout(700); ok(key not in rows(pg).get('going', []), 'going: the line leaves once you say you are')
    # a short name
    key = got['names'][0]; press(pg, 'names', key); pg.fill('#leaf input', 'Sample short name'); pg.click('#leaf .u-form .btn.main'); pg.wait_for_timeout(700); ok(key not in rows(pg).get('names', []), 'names: the line leaves once it has one')
    # chairs: an ask that is not answered yet leaves with the answer; a no goes to Tell the team, and leaves with the message
    key = pg.evaluate(WAIT)[0]; ok(key not in got['chairs'], 'chairs: who has not answered for days is on Next Up itself, once', got['chairs']); pg.evaluate("n => { const A = window.__nextup.APP; A.close(true); A.verbs.answer(n); }", key); answered(pg, 'Said no', 'Sample words: not this year'); pg.wait_for_timeout(500)
    after = rows(pg); one = pg.evaluate("n => window.__nextup.M.chairsOf(window.__nextup.M.bill(n)).length", key)
    ok(key not in after.get('chairs', []) or one > 1, 'chairs: an answered ask leaves', after.get('chairs'))
    ok(key in after.get('tell', []), 'tell: a chair who said no is there', after.get('tell'))
    if key in after.get('tell', []):
        press(pg, 'tell', key, 900); t = pg.locator(f'[data-draft="say:{key}"]:visible'); ok(t.count() and 'said no' in t.first.input_value(), 'tell: the message is already written', t.first.input_value() if t.count() else '')
        pg.locator(f'[data-do=tell][data-a="{key}"]:visible').first.click(); pg.wait_for_timeout(900); ok(key not in rows(pg).get('tell', []), 'tell: it leaves once the team is told')
    ask = next((k for k in got['chairs'] if pg.evaluate("n => !window.__nextup.M.bill(n).asked", k)), None)
    if ask:
        press(pg, 'chairs', ask)
        with pg.context.expect_page(): pg.locator('#v-bill .bp-do a.btn').first.click()
        pg.wait_for_timeout(600); pg.locator('#v-bill .bp-do [data-do=finish]').first.click(); pg.wait_for_timeout(900); panel(pg); unfold(pg); t = pg.inner_text(f'#leaf [data-do=other-open][data-a=chairs][data-b="{ask}"]'); ok('No answer yet' in t, 'chairs: once asked it says so, with who and when', t)
    # where members stand
    got = rows(pg); key = got['members'][0]; n, code = key.split('|'); left = pg.evaluate("([n, c]) => { const M = window.__nextup.M; return M.committee(c).members.filter(l => M.legislator(l) && !(M.stance(n, l) || {}).v); }", [n, code])
    press(pg, 'members', key); pg.locator(f'#leaf [data-do=stance][data-a="{n}|{left[0]}"]').first.click(); pg.wait_for_timeout(700); panel(pg); unfold(pg)
    if len(left) > 1: t = pg.inner_text(f'#leaf [data-do=other-open][data-b="{key}"]'); ok(f'for {len(left) - 1} of' in t, 'members: one written down, one fewer', t)
    for l in left[1:]: pg.evaluate("([k]) => window.__nextup.APP.verbs.stance(k, '1')", [f'{n}|{l}']); pg.wait_for_timeout(150)
    ok(key not in rows(pg).get('members', []), 'members: the line leaves once all are written down')
    ok(not errs, 'done: no script error', errs[:3]); pg.context.close()
    # bills with no lead
    pg, errs = practice(b, 'KR'); got = rows(pg); key = got['nolead'][0]; press(pg, 'nolead', key); pg.locator('#leaf [data-do=togglelead]').first.click(); pg.wait_for_timeout(800); ok(key not in rows(pg).get('nolead', []), 'nolead: the line leaves once somebody leads it'); ok(not errs, 'nolead: no script error', errs[:3]); pg.context.close()
    b.close()

# ---------- the real code path, against the fake database ----------
ISO = lambda d: d.strftime('%Y-%m-%dT%H:%M:%S.000Z')
def live(p, setup, on=MARCH, w=1440, h=900):
    b = p.chromium.launch(); c = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); pg = c.new_page(); errs = []
    pg.clock.install(time=on.replace(tzinfo=datetime.timezone.utc)); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)
    rec = install(c, me_email='nate@example.test'); x = setup(rec) if setup else None
    pg.goto(BASE + '/nextup2.html', wait_until='load', timeout=20000); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(500)
    return b, pg, rec, x, errs
def bill(rec, i, **k):
    l = [b for b in rec.data['bills'] if b.get('tracked') and b['bill_number'].startswith('HB') and b.get('stage') not in ('dead', 'vetoed', 'enacted', 'governor', 'conference', 'floor')]
    x = l[i]; x.update(position='support', talking_points=None, nickname=None); x.update(k)
    rec.data['bill_issues'][:] = [r for r in rec.data['bill_issues'] if r['bill_id'] != x['id']]; rec.data['bill_assignments'][:] = [a for a in rec.data['bill_assignments'] if a['bill_id'] != x['id']]
    return x
def hearing(rec, b, on, days=3):
    at = on + datetime.timedelta(days=days)
    rec.data['hearings'].append({'id': str(uuid.uuid4()), 'bill_id': b['id'], 'committee': 'HLT', 'scheduled_at': ISO(at), 'room': 'Conference Room 325', 'description': 'x', 'status': 'scheduled', 'testimony_deadline': ISO(at - datetime.timedelta(days=1)),
                                 'notice_url': 'https://www.capitol.hawaii.gov/sessions/x.htm', 'stream_url': None, 'stream_auto_url': None, 'notice_posted_at': ISO(on - datetime.timedelta(days=1)), 'source': 'capitol'})
def num(b): return b['bill_number'].replace('HB', 'HB ')
def real(p):
    def setup(rec):
        me = rec.me['id']; other = next(a for a in rec.data['advocates'] if a['initials'] == 'KV')['id']
        mine = bill(rec, 0, referrals=['HLT'], committee='HLT', stage='first_decking'); watched = bill(rec, 1, position='monitor'); followed = bill(rec, 2); stopped = bill(rec, 3, stage='dead')
        for x in (mine, watched, stopped): rec.data['bill_assignments'].append({'bill_id': x['id'], 'advocate_id': me})
        rec.data['bill_assignments'].append({'bill_id': followed['id'], 'advocate_id': other}); rec.data.setdefault('bill_follows', []).append({'bill_id': followed['id'], 'advocate_id': me})
        for x in (mine, watched, followed, stopped): hearing(rec, x, MARCH)
        return [num(x) for x in (mine, watched, followed, stopped)]
    b, pg, rec, (mine, watched, followed, stopped), errs = live(p, setup)
    got = rows(pg); where = lambda n: sorted(g for g, l in got.items() for k in l if k.split('|')[0] == n)
    ok(where(mine) == ['members', 'names', 'points'], 'real: a bill you lead is in members, talking points and short names', where(mine))
    ok(where(watched) == ['names'], 'real: a monitored bill only under short names', where(watched))
    ok(where(followed) == [] and where(stopped) == [], 'real: never a bill you only follow, or a stopped one', [where(followed), where(stopped)])
    ok(len(got.get('going', [])) >= 1, 'real: its hearing is under Who is going', got.get('going'))
    for i in range(3):
        press(pg, 'points', mine, 700)
        if i < 3: pg.click('#v-bill [data-do=newpoint]'); pg.fill('#v-bill .p-newpt textarea', f'Sample point {i + 1}'); pg.click('#v-bill .p-newpt [data-do=keeppoint]'); pg.wait_for_timeout(900)
        if i == 0: panel(pg); unfold(pg); t = pg.inner_text(f'#leaf [data-do=other-open][data-a=points][data-b="{mine}"]'); ok('1 of 3' in t, 'real: one point of three is said', t)
    ok(mine not in rows(pg).get('points', []), 'real: at three points the line leaves'); ok(not errs, 'real: no script error', errs[:3]); b.close()

def empty(p):
    """when there is nothing to say: the last day of the session, July, the autumn, and opening day of 2027 with no 2027 bills"""
    for name, on in [('the last day of the session', datetime.datetime(2026, 5, 8, 20, 0)), ('July', datetime.datetime(2026, 7, 15, 20, 0)), ('20 Jan 2027', datetime.datetime(2027, 1, 20, 20, 0))]:
        b, pg, rec, _, errs = live(p, None, on); got = rows(pg); t = pg.inner_text('#leaf')
        stale = pg.evaluate("l => l.filter(n => { const b = window.__nextup.M.bill(n.split('|')[0]); return b && (b.stage === 'stopped' || b.stage === 'law'); })", [k for g, v in got.items() if g != 'going' for k in v])
        ok(not stale and not got.get('going') and not got.get('members') and not got.get('chairs'), f'{name}: nothing about a hearing or an ask, and no bill that is over', [stale, {g: len(v) for g, v in got.items()}])
        ok(bool(got) != ('Nothing else right now.' in t), f'{name}: it says so when there is nothing', t[:200]); ok(name != '20 Jan 2027' or not got, f'{name}: no 2027 bills, so nothing', {g: len(v) for g, v in got.items()})
        print('    ', name, {g: len(v) for g, v in got.items()}); ok(not errs, f'{name}: no script error', errs[:3]); b.close()

def search(p):
    b = p.chromium.launch()
    for w, h in [(1440, 900), (390, 844)]:
        pg, errs = practice(b, 'KR', w, h)
        for q in ['other possible action items', 'what else', 'spare time', 'ideas']:
            if w < 1000: pg.click('header>nav>[data-of=find]')
            pg.fill('#find-box', q); pg.wait_for_timeout(350); o = pg.locator('#find-list [role=option]', has_text='Other possible action items'); ok(o.count(), f'search {w}: “{q}” finds it')
            if q == 'other possible action items' and o.count(): o.first.click(); pg.wait_for_timeout(600); ok(pg.locator('#leaf .ot-group').count(), f'search {w}: and opens it'); pg.evaluate("window.__nextup.APP.close(true)"); pg.wait_for_timeout(300)
            else: pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        if SHOTS: panel(pg); pg.screenshot(path=f'{SHOTS}/other-KR-{w}.png')
        ok(not errs, f'search {w}: no script error', errs[:3]); pg.context.close()
    b.close()

# New people did not find Help, and "called off" found nothing (R-440): a topic of Help stands beside the other answers, and Return still opens the first.
def find_help(p):
    b = p.chromium.launch(); pg, errs = practice(b, 'PT', 1280, 800); ask = lambda q: pg.evaluate("async q => (await import('/nextup2/find.js')).search(q).map(r => [r.type, r.title])", q)
    a = ask('ask chair'); ok(a[1:2] == [['how', 'Ask a chair for a hearing']] and a[0][0] == 'job', 'search: "ask chair" has the job first and the help second', a[:3])
    a = ask('how do i file'); ok(a[:1] == [['how', 'Write testimony and get it filed']], 'search: "how do I file" begins with writing and filing', a[:3])
    a = ask('HB 1611'); ok(a[0][0] == 'bill' and not any(x[0] == 'how' for x in a), 'search: a bill number brings no help', a[:3])
    n = pg.evaluate("() => { const M = window.__nextup.M, h = M.hearings().find(h => h.at > M.now() + 24 && h.bills.length); h.cancelled = true; return h.bills[0]; }")
    for q in ('called off', 'cancelled'): a = ask(q); ok(len(a) > 0 and a[0][0] == 'hearing' and a[0][1].startswith('Cancelled'), f'search: "{q}" finds the hearing that was called off ({n})', a[:3])
    ok(not errs, 'search: no script error', errs[:3]); b.close()

# "You are on top of it" stood over eleven new bills on somebody's first day, a guess was shown as a fact, and a hearing today with nobody going under "None of these has to be done today" (R-440).
def first_day(p):
    b = p.chromium.launch()
    for w, h in ((1280, 800), (390, 664)):
        pg, errs = practice(b, 'PT', w, h); st = ' '.join(pg.inner_text('#v-next-up .stage').split()); go = pg.locator('#v-next-up .nx-try [data-a=sort]'); ok('Nothing due today' in st and 'on top of it' not in st and go.count() == 1 and re.search(r'Sort \d+ new bill', go.inner_text()), f'first day {w}: nothing is due, and the new bills are one press away', st[:300])
        r = go.bounding_box(); bar = pg.evaluate("document.querySelector('nav').getBoundingClientRect().top"); ok(r and r['y'] + r['height'] <= (bar if w < 1000 else h), f'first day {w}: that button is in the first screen', [r, bar]); ok('to sort' not in pg.inner_text('#v-next-up .nx-side'), f'first day {w}: and it is not said twice', pg.inner_text('#v-next-up .nx-side'))
        if SHOTS: pg.screenshot(path=f'{SHOTS}/firstday-{w}.png')
        go.click(); pg.wait_for_timeout(900); ok(pg.locator('#leaf .p-guess').count() == 1, f'first day {w}: it opens them'); t = pg.inner_text('#leaf .p-guess'); ok(t.startswith('Issue: None yet') or t.startswith('Likely issue: '), f'first day {w}: a guess is called one', t)
        if SHOTS: pg.screenshot(path=f'{SHOTS}/firstsort-{w}.png')
        ok(not errs, f'first day {w}: no script error', errs[:3]); pg.context.close()
    pg, errs = practice(b, 'KR', 1280, 800); panel(pg); rows = pg.evaluate("async () => (await import('/nextup2/other.js')).groups().some(g => g.rows.some(r => r.today))"); t = pg.inner_text('#leaf'); ok(rows and 'None of these has to be done today' not in t and 'Nobody is going yet to a hearing today that has a bill of yours. The rest can wait.' in t, 'a hearing today with nobody going is said first in Other possible action items', t[:300]); b.close()

# On a phone the page makes room when the green line lies on the open job's buttons. It did so half a second after presses counted again, and "Mark as filed" came to lie where a finger was on its way to
# "File at the Capitol" (R-440, found in review). So from 0.56 s after a press no button may change its place, also after a panel closes, and the first of them is never under the line.
# Counted from the moment the press is there, as the page counts it: with the page four times slower it arrived 0.15 s after this is begun, and the buttons from before the press were taken for a move (tried here, 27 December).
# What was done stands for a moment, with no button to press; it is counted from when the next job has come (R-451).
STAND = """() => { const from = () => { window.stands = []; window.t0 = performance.now(); }, go = () => { if (document.querySelector('#v-next-up .filed')) from(); window.stands.push([performance.now() - t0, [...document.querySelectorAll('#v-next-up .job.open .acts button')].filter(b => b.offsetParent).map(b => b.innerText.trim() + ' ' + Math.round(b.getBoundingClientRect().top)).join(' | ')]); if (performance.now() - t0 < 2200) setTimeout(go, 30); }; window.standFrom = from; from(); addEventListener('click', from, { capture: true, once: true }); go(); }"""
def stands_still(p):
    b = p.chromium.launch()
    for w, h in ((390, 844), (390, 664), (360, 640)):
        for who, leaf in (('KR', False), ('KR', True), ('JS', False)):
            pg, errs = practice(b, who, w, h); tag = f'{who} {w}x{h}'
            if leaf: pg.evaluate("() => { const N = window.__nextup, j = N.M.nextUp().find(j => j.kind === 'write'); N.APP.go('next-up', j.id); }"); pg.wait_for_timeout(900); pg.locator('#v-next-up .job.open .acts [data-do=main]').first.click(); pg.wait_for_timeout(1200); ok(pg.locator('#leaf').is_visible(), f'stands still, {tag}: a panel opens')
            for step in range(1 if leaf else 3):
                pg.evaluate(STAND)
                if leaf: pg.evaluate("() => { window.standFrom(); window.__nextup.APP.close(); }")
                else:
                    go = pg.locator('#v-next-up .job.open .acts .btn:is([data-do=finish],[data-do=main]):visible')
                    if not go.count(): break
                    r = go.last.scroll_into_view_if_needed() or go.last.bounding_box(); pg.mouse.click(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)
                pg.wait_for_timeout(3800); l = [x for x in pg.evaluate('window.stands') if x[0] >= 560]; ok(len(l) > 10 and len({x[1] for x in l}) == 1, f'stands still, {tag}, {"a panel closed" if leaf else f"press {step + 1}"}: no button moves once presses count', sorted({x[1] for x in l})[:3])
                low = pg.evaluate("() => { const u = document.querySelector('#undo'), b = [...document.querySelectorAll('#v-next-up .job.open .acts>.btn')].find(b => b.offsetParent), n = document.querySelector('#v-next-up .job.open :is(h1,h2)').getBoundingClientRect(); return !b || u.hidden ? null : [Math.round(b.getBoundingClientRect().bottom), Math.round(u.getBoundingClientRect().top), Math.round(n.top), Math.round(document.querySelector('header').getBoundingClientRect().bottom)]; }"); ok(not low or low[2] >= low[3] - 1 and (low[0] <= low[1] + 14 or h < 700), f'stands still, {tag}: the first button is clear of the green line, and the name of the job stays', low)
            ok(not errs, f'stands still, {tag}: no script error', errs[:3]); pg.context.close()
    b.close()

# A bill's own words stay as the Legislature wrote them.
THEIRS = lambda t: re.sub(r'warning letters|can we get the CTFH letter attached', '', t)      # a bill about warning letters, and a teammate's own words in the practice messages
def words(p):
    """testimony, never letter, on the panels this part keeps: a bill, the team, a person, a hearing, a legislator, an issue, earlier testimony, search"""
    b = p.chromium.launch()
    for who in ['KV', 'KR']:
        pg, errs = practice(b, who); bad = []
        L = pg.evaluate("""() => { const M = window.__nextup.M, B = M.bills(), out = []; M.state().jobs.filter(j => !j.done).forEach(j => out.push(['bill', j.bill])); M.state().jobs.filter(j => !j.done && M.KIND && j.ids.includes(M.meId())).forEach(j => out.push(['outside', j.id]));
          out.push(['team'], ['picture-list', 'nolead|all'], ['other'], ...M.people().map(p => ['person', p]), ...M.hearings().slice(0, 4).map(h => ['hearing', h.id])); const p = B.find(b => b.past.length); out.push(['bill', p.number], ['past', p.past[0].draft.id]);
          const n = B.find(b => M.nextLetter(b.number) === 'next'); if (n) out.push(['early', n.number]); return out; }""")
        seen = set()
        for k, *a in L:
            if (k, *a) in seen or len(seen) > 70: continue
            seen.add((k, *a)); pg.evaluate("([k, a]) => { const A = window.__nextup.APP; A.close(true); A.leaf(k, a); }", [k, a[0] if a else None]); pg.wait_for_timeout(120)
            t = pg.evaluate("() => { const p = document.querySelector('#leaf'), l = p.hidden ? document.querySelector('#page') : p; return l.innerText + ' ' + [...l.querySelectorAll('[aria-label],[placeholder]')].map(e => (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('placeholder') || '')).join(' '); }")
            m = re.search(r'.{0,40}\b[Ll]etters?\b.{0,20}', THEIRS(t))
            if m: bad.append([k, a, m.group(0)])
        pages = pg.evaluate("() => { const M = window.__nextup.M, c = M.committee('HLT'); return ['#legislator/' + M.slug(M.legislator(c.chairId).name.replace(/^\\S+ /, '')), ...M.issueNames().slice(0, 6).map(n => '#issue/' + M.slug(n))]; }")
        for h in pages:
            pg.evaluate("h => { window.__nextup.APP.close(true); location.hash = h; }", h); pg.wait_for_timeout(250); m = re.search(r'.{0,40}\b[Ll]etters?\b.{0,20}', THEIRS(pg.inner_text('#page')))
            if m: bad.append([h, m.group(0)])
        for q in ['letters', 'testimony', 'earlier letters']:
            pg.fill('#find-box', q); pg.wait_for_timeout(300); t = pg.inner_text('#find-list'); ok(not re.search(r'\b[Ll]etters?\b', THEIRS(t)) and 'testimony' in t.lower(), f'{who}: searching “{q}” finds testimony and says testimony', t[:200]); pg.keyboard.press('Escape')
        ok(not bad, f'{who}: {len(seen)} panels and {len(pages)} pages say testimony', bad[:6]); ok(not errs, f'{who}: no script error', errs[:3]); pg.context.close()
    b.close()

# Somebody's first week with no training (R-440): what the practice run's new people stumbled on, on the real code path.
def week1(p):
    FEB, MAR = datetime.datetime(2026, 1, 29, 19, 0), datetime.datetime(2026, 3, 2, 19, 0)
    def setup(rec):
        me = rec.me['id']; kv = next(a for a in rec.data['advocates'] if a['initials'] == 'KV')['id']
        none = bill(rec, 0, referrals=[], committee=None, stage='introduced'); no = bill(rec, 1, position='oppose', referrals=['HLT'], committee='HLT', stage='first_decking')
        side = bill(rec, 2, position=None, referrals=['HLT'], committee='HLT', stage='first_decking'); theirs = bill(rec, 3, referrals=['HLT'], committee='HLT', stage='first_decking')
        for b in (none, no, side, theirs): b.update(last_action='Referred', stage_override=None)
        for b in rec.data['bills']:
            if b not in (none, no, side, theirs): b['tracked'] = False
        for x in (none, no, side): rec.data['bill_assignments'].append({'bill_id': x['id'], 'advocate_id': me})
        rec.data['bill_assignments'].append({'bill_id': theirs['id'], 'advocate_id': kv})
        rec.data['hearings'][:] = []; rec.data.setdefault('testimony_drafts', [])[:] = []; rec.data.setdefault('legislator_notes', [])[:] = []
        chair = next(m['legislator_id'] for m in rec.data['committee_members'] if m['committee'] == 'HLT' and m['role'] == 'chair')
        return [num(x) for x in (none, no, side, theirs)], str(chair), none
    b, pg, rec, ((none, no, side, theirs), chair, raw), errs = live(p, setup, FEB)
    text = lambda sel: ' '.join(pg.inner_text(sel).split())
    def leaf(*a, wait=600): pg.evaluate("a => { const A = window.__nextup.APP; A.close(true); if (a.length) A.leaf(...a); }", list(a)); pg.wait_for_timeout(wait)
    t = text('#v-next-up')
    ok('Nothing due today' in t and 'See the Big Picture' in t, 'week1: nothing is due, and the bills at the Capitol are one press away', t[:400])
    ok('Choose our position' not in t, 'week1: far from the day to ask, choosing our side is not yet work', t[:300])
    got = rows(pg); ok(got.get('side') == [side], 'week1: a bill of yours with no position is under Our position to choose', got)
    press(pg, 'side', side, 800); pg.locator('#v-bill [data-do=u-menu][data-a^="billmenu-position"]').first.click(); pg.wait_for_timeout(300); ok(pg.locator('[data-do=position]:visible').count() == 6, 'week1: and its line opens the bill, where the six positions are one press away')
    full = lambda n: (pg.evaluate("n => { const A = window.__nextup.APP; A.close(true); A.open('bill', n); }", n), pg.wait_for_timeout(800))
    full(none); pg.evaluate("() => window.__nextup.APP.to(location.hash.split('?')[0].replace(/\/facts$/, '') + '/facts')"); pg.wait_for_timeout(600); t = text('#v-bill'); ok('Must reach its last committee by' in t and 'Must pass by' not in t, 'week1: with no committee named, the day is for reaching the last one', t[-600:])
    leaf('talk', f'bill:{none}'); ok(not pg.locator('#leaf [data-do=talk-who][aria-pressed=true]').count() and pg.input_value('#talk-about') == f'b:{none}', 'week1: a promise can be written down with no committee, and nobody is picked for you', text('#leaf')[:300])
    pg.fill('#talk-said', 'They will hear it'); pg.click('#leaf [data-do=talk-save]'); pg.wait_for_timeout(500)
    ok('Choose who it was first' in text('#leaf') and not rec.writes_to('legislator_notes', 'POST') and pg.evaluate("document.activeElement?.id") == 'talk-find', 'week1: saved without a legislator, the panel says what is missing and goes there', [text('#leaf')[:300], pg.evaluate("document.activeElement?.outerHTML.slice(0, 80)")])
    if pg.locator('#talk-find').count():
        pg.fill('#talk-find', pg.evaluate("i => window.__nextup.M.legislator(i).name.replace(/^\\S+ /, '')", chair)); pg.locator(f'#leaf [data-do=talk-who][data-a="{chair}"]').first.click(); pg.locator('#leaf [data-do=talk-answer][data-a=will_schedule]').click()
        day = pg.evaluate("() => { const d = new Date(Date.now() + 12 * 864e5); return d.toISOString().slice(0, 10); }"); pg.fill('#talk-on', day); pg.click('#leaf [data-do=talk-save]'); pg.wait_for_timeout(1200)
        n = (rec.data.get('legislator_notes') or [{}])[-1]
        ok(n.get('answer') == 'will_schedule' and n.get('promised_on') and not n.get('committee') and 'null' not in n.get('body', 'null'), 'week1: it is kept with its day and no committee', n)
        full(none); t = text('#v-bill'); ok(re.search(r'promised (a hearing )?for', t, re.I), 'week1: the bill says the day it was promised for', t[-600:])
        wk = pg.evaluate("n => { const M = window.__nextup.M; return [0, 1, 2, 3].flatMap(w => M.week('mine', w)).filter(e => e.type === 'event' && e.kind === 'promised' && e.bill === n).length; }", none)
        ok(wk == 1, 'week1: and Week has it on that day', wk)
        raw.update(referrals=['HLT'], committee='HLT', stage='first_decking'); pg.reload(); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(600)
        ok(pg.evaluate("n => !!window.__nextup.M.bill(n).promised", none), 'week1: still read once its committee is named')
        wk = pg.evaluate("n => { const M = window.__nextup.M; return [0, 1, 2, 3].flatMap(w => M.week('mine', w)).filter(e => e.type === 'event' && e.kind === 'promised' && e.bill === n).length; }", none)
        ok(wk == 1, 'week1: and Week still has the day until the hearing is posted', wk)
    full(theirs); pg.locator('#v-bill [data-do=u-menu]', has_text='Kevin').first.click(); pg.wait_for_timeout(300); t = text('body'); ok('Lead it with Kevin' in t and 'Lead this bill' not in t, 'week1: the button says you would lead it beside them', t[:400])
    leaf(); pg.fill('#find-box', 'HB'); pg.wait_for_timeout(700); o = [' '.join(x.split()) for x in pg.locator('#find-list [role=option]').all_inner_texts()]
    ok(any(f'Kevin leads' in x for x in o[1:]) and any('You lead' in x for x in o[1:]), 'week1: search names the lead on every bill, not only the first', o[:4])
    pg.fill('#find-box', ''); pg.keyboard.press('Escape'); roles = [(leaf('person', w), text('#v-teammate'))[1] for w in pg.evaluate("() => ['can_approve', 'is_admin'].map(k => window.__nextup.M.people().find(p => p !== window.__nextup.M.me() && window.__nextup.M.personOf(p)?.[k])).filter(Boolean)")]; ok('pproves testimony' in roles[0] and all('s an admin' in x for x in roles[1:]), 'week1: a teammate’s page says who approves and who is an admin', [x[:200] for x in roles])
    leaf('help', 'how:8'); t = text('#leaf'); ok('Who to ask' in t and 'To approve testimony:' in t and 'Carryover' in t, 'week1: Help says who to ask, and what a carryover is', t[:500])
    ok('HIC coalition' not in t and 'General HIPHI coalition' not in t, 'week1: Help gives no coalition a full name the tracker does not hold', t[-600:])
    heard = 'What did you hear?' if pg.evaluate("async () => (await import('./nextup2/soon.js')).soon.hearing") else 'Tell the team something'
    leaf('help', 'how:9'); t = text('#leaf'); ok('Go to a hearing for us' in t and 'I’m going' in t and heard in t, 'week1: Help says what to do at a hearing', t[:500])
    ok(not errs, 'week1: no script error', errs[:3]); b.close()
    def near(rec):
        x = setup(rec); t = next(b for b in rec.data['bills'] if b.get('tracked') and num(b) == x[0][3]); hearing(rec, t, MAR); h = rec.data['hearings'][-1]
        rec.data['testimony_drafts'].append({'id': str(uuid.uuid4()), 'bill_id': t['id'], 'hearing_id': h['id'], 'committee': 'HLT', 'status': 'draft', 'doc_url': 'https://docs.google.com/document/d/x/edit', 'created_at': ISO(MAR), 'updated_at': ISO(MAR), 'submitted_at': None, 'review_note': None}); return x
    def mine(rec):
        x = setup(rec); t = next(b for b in rec.data['bills'] if b.get('tracked') and num(b) == x[0][1]); t['public_summary'] = 'Would make a sample change to a sample law, written long enough here to run to the two lines it may take under the name of the bill on a laptop.'; hearing(rec, t, FEB, days=2); return x
    b, pg, rec, _, errs = live(p, mine, FEB)
    j = pg.evaluate("() => { const M = window.__nextup.M, x = M.state().jobs.find(j => j.kind === 'write' && !j.done && M.has(j)); return x && x.id; }")
    for w, h in ((1280, 800), (1440, 900)): ok(not room(pg, 'week1-write', w, h, j), 'week1: (a job alone on its line)')
    ok(not errs, 'week1: no script error on testimony to write', errs[:3]); b.close()
    b, pg, rec, ((none, no, side, theirs), chair, raw), errs = live(p, near, MAR)
    t = ' '.join(pg.inner_text('#v-next-up').split()); ok('Choose our position' in t and side in t, 'week1: a week from the day to ask, choosing our side is on Next Up', t[:400])
    ok(side not in rows(pg).get('side', []), 'week1: and it is not said twice')
    leaf = lambda *a: (pg.evaluate("a => { const A = window.__nextup.APP; A.close(true); A.leaf(...a); }", list(a)), pg.wait_for_timeout(600))
    hid = pg.evaluate("window.__nextup.M.hearings()[0].id"); leaf('hearing', hid); ok(pg.locator('#v-hearing [data-do=howto][data-a="how:9"]').count() == 1, 'week1: the hearing links to what to do there')
    leaf('past', theirs + '|now'); t = ' '.join(pg.inner_text('#leaf').split())
    ok('Started for Kevin. Not approved yet.' in t and 'Started for you' not in t, 'week1: a colleague’s testimony is said to be started for them, not for you', t[:400])
    ok(not errs, 'week1: no script error, the day it is work', errs[:3]); b.close()

# A promise made before a committee is named can be taken back; a bill carried over says the Lateral rule too (with the four switches on, as the team has them); Team and the Help link.
def week1r(p):
    FEB = datetime.datetime(2026, 1, 29, 19, 0)
    def setup(rec):
        x = bill(rec, 0, referrals=[], committee=None, stage='introduced', intro_year=2025, last_action='Referred', stage_override=None)
        rec.data['bill_assignments'].append({'bill_id': x['id'], 'advocate_id': rec.me['id']}); rec.data['hearings'][:] = []; rec.data.setdefault('legislator_notes', [])[:] = []
        hearing(rec, bill(rec, 1, referrals=['HLT'], committee='HLT', stage='first_decking', stage_override=None), FEB)
        # Any one legislator of the House will do: the chair of a House committee.
        return num(x), str(next(m['legislator_id'] for m in rec.data['committee_members'] if m['committee'] == 'HLT' and m['role'] == 'chair'))
    b, pg, rec, (n, leg), errs = live(p, setup, FEB, 390, 844)
    pg.evaluate("async () => { Object.assign((await import('./nextup2/soon.js')).soon, { path: true, order: true, since: true, hearing: true }); }")
    text = lambda sel: ' '.join(pg.inner_text(sel).split())
    def leaf(*a): pg.evaluate("a => { const A = window.__nextup.APP; A.close(true); A.leaf(...a); }", list(a)); pg.wait_for_timeout(600)
    pg.evaluate("n => { const A = window.__nextup.APP; A.close(true); A.open('bill', n); }", n); pg.wait_for_timeout(900); t = text('#v-bill'); pg.evaluate("() => window.__nextup.APP.to(location.hash.split('?')[0] + '/facts')"); pg.wait_for_timeout(600); t += ' ' + text('#v-bill')
    ok('no movement since 2025' in t.lower() and 'Must reach its last committee by' in t and 'deadline for this step' not in t, 'week1r: a bill carried over with no committee says it has to reach its last committee', t[-700:])
    if SHOTS: pg.screenshot(path=f'{SHOTS}/week1r-carried.png', full_page=True)
    def say(answer, words):
        leaf('talk', f'leg:{leg}|bill:{n}'); btn = pg.locator(f'#leaf [data-do=talk-answer][data-a={answer}]')
        if not btn.count(): return False
        pg.fill('#talk-said', words); btn.click(); pg.wait_for_timeout(300); pg.click('#leaf [data-do=talk-save]'); pg.wait_for_timeout(1200); return True
    promised = lambda: pg.evaluate("n => !!window.__nextup.M.bill(n).promised", n)
    ok(say('will_schedule', 'Said they will hear it') and promised(), 'week1r: (a promise is written down)')
    ok(say('said_no', 'Changed their mind') and not promised(), 'week1r: a later no from the same legislator takes the promise back', (rec.data.get('legislator_notes') or [{}])[-1])
    leaf('bill', n); t = text('#v-bill'); ok('promised a hearing' not in t.lower() and 'hearing promised' not in t.lower(), 'week1r: and the bill no longer says a hearing is promised', t[:400])
    ok(say('will_schedule', 'Yes after all') and promised(), 'week1r: and a yes after that counts again')
    if SHOTS: leaf('bill', n); pg.screenshot(path=f'{SHOTS}/week1r-promise.png')
    leaf('hearing', pg.evaluate("window.__nextup.M.hearings()[0].id"))
    for turn in ('first', 'again, after folding it'):
        pg.locator('#v-hearing [data-a="how:9"]').click(); pg.wait_for_timeout(900)
        head = pg.locator('#leaf [data-key="how:9"]'); y = head.bounding_box()['y']
        ok(head.get_attribute('aria-expanded') == 'true' and y < 300, f'week1r: the link to what to do at a hearing opens it at the top, {turn}', [head.get_attribute('aria-expanded'), y])
        head.click(); pg.wait_for_timeout(300); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    ok(not errs, 'week1r: no script error', errs[:3]); b.close()

# What stands under a testimony job's name takes its own room: on a laptop it was printed under the calendar and the paper, and the link could not be pressed.
ROOM = """() => { const o = document.querySelector('#v-next-up .job.open'), at = s => o.querySelector(s).getBoundingClientRect();
  return { about: at('.head').bottom, doing: at('.doing').top, paper: at('.sheet').top, main: at('.acts .btn.main').bottom, open: o.getBoundingClientRect().bottom, mates: !!o.querySelector('.nx-mates') }; }"""
def room(pg, what, w, h, job):
    pg.set_viewport_size({'width': w, 'height': h}); pg.evaluate("id => { const A = window.__nextup.APP; A.close(true); A.verbs.job(id); }", job); pg.wait_for_timeout(900); r = pg.evaluate(ROOM)
    ok(r['about'] <= r['doing'] + 1 and r['about'] <= r['paper'] + 1 and r['main'] <= r['open'] + 1, f'{what} at {w}x{h}: what stands under the name meets neither the facts nor the paper', r)
    if SHOTS: pg.screenshot(path=f'{SHOTS}/{what}-{w}.png')
    try: pg.locator('#v-next-up .job.open .nx-points').click(timeout=3000); pg.wait_for_timeout(900); opened = pg.locator('#v-bill .p-points:visible').count() > 0; pg.evaluate("id => window.__nextup.APP.verbs.job(id)", job); pg.wait_for_timeout(500)
    except Exception as e: opened = False
    ok(opened, f'{what} at {w}x{h}: and Talking points opens them'); return r['mates']
# A bill with no side that has had its hearing is waiting for a vote, not for a hearing.
def week1h(p):
    FEB, MAR = datetime.datetime(2026, 1, 29, 19, 0), datetime.datetime(2026, 3, 2, 19, 0)
    for on in (FEB, MAR):
        def setup(rec):
            x = bill(rec, 0, position=None, referrals=['HLT'], committee='HLT', stage='first_decking', last_action='Referred', stage_override=None)
            rec.data['bill_assignments'].append({'bill_id': x['id'], 'advocate_id': rec.me['id']}); rec.data['hearings'][:] = []; rec.data.setdefault('legislator_notes', [])[:] = []; hearing(rec, x, on, days=-3); return num(x)
        b, pg, rec, n, errs = live(p, setup, on)
        if on == FEB:
            got = rows(pg); t = ' '.join(pg.inner_text('#leaf [data-group=side]').split())
            ok(n in got.get('side', []) and 'no vote recorded' in t and 'Ask for a hearing' not in t, 'week1h: a heard bill with no position says it was heard, not to ask for a hearing', t[:300])
        else:
            j = pg.evaluate("n => { const j = window.__nextup.M.state().jobs.find(j => j.bill === n && j.kind === 'position'); return j && j.id; }", n)
            pg.evaluate("id => window.__nextup.APP.verbs.job(id)", j); pg.wait_for_timeout(900); t = ' '.join(pg.inner_text('#v-next-up .job.open').split())
            ok('unless it gets a vote' in t and 'unless it gets a hearing' not in t, 'week1h: and choosing our side on it says it stops without a vote', t[:400])
        ok(not errs, 'week1h: no script error', errs[:3]); b.close()

# The same, on the practice copy: whose testimony it is, what a date is called, and what a new writer is told.
def week1p(p):
    b = p.chromium.launch(); pg, errs = practice(b, 'KR', 390, 844)
    j = pg.evaluate("() => { const M = window.__nextup.M, x = M.state().jobs.find(j => j.kind === 'write' && !j.done && !j.soon && M.has(j) && M.bill(j.bill).position); return x && x.id; }")
    pg.evaluate("id => window.__nextup.APP.verbs.job(id)", j); pg.wait_for_timeout(900); a = pg.locator('#v-next-up .job.open')
    ok(a.locator('.nx-points').count() == 1 and pg.evaluate("i => window.__nextup.M.bill(window.__nextup.M.job(i).bill).name", j) in ' '.join(a.inner_text().split()), 'week1p: testimony to write says what the bill does, with its talking points one press away')
    ok(a.locator('.acts .btn.main').bounding_box()['y'] + 40 < 844, 'week1p: and the button is still on a phone’s first screen')
    pg.context.close(); pg, more = practice(b, 'KR', 1280, 800); errs += more
    for w, h in ((1280, 720), (1280, 800), (1440, 900)): ok(room(pg, 'week1p-write', w, h, j), 'week1p: (with the Also waiting line)')
    pg.evaluate("() => { const A = window.__nextup.APP; A.close(true); A.go('bills'); }"); pg.wait_for_timeout(900); t = pg.inner_text('#v-bills')
    pg.evaluate("() => { location.hash = '#bills?who=me&group=by'; }"); pg.wait_for_timeout(700); t += pg.inner_text('#v-bills')
    ok('cleared it' not in t and re.search(r'Must have a hearing by \w{3} \d+ \w+ \([A-Z]', t), 'week1p: a deadline is named by its date and its name', t[:600])
    ok(not errs, 'week1p: no script error', errs[:3]); b.close()

# What stands beside the job on a laptop when there is much of it: messages, a teammate's late work, work just done, somebody away. Each line there can be pressed, nothing lies over anything,
# and messages are the number at the name (R-451: the left margin is gone, and what stood in it is in "All with you").
SEEN = """() => { const s = document.querySelector('#v-next-up .nx-side'), at = [...s.querySelectorAll('button')].map(e => { const r = (e.closest('.nx-card') || e).getBoundingClientRect(), q = document.elementFromPoint(r.left + 40, (r.top + r.bottom) / 2); return [e.innerText.slice(0, 24), Math.round(r.bottom), !!q && (e.contains(q) || e.closest('.nx-card')?.contains(q)) && r.bottom <= innerHeight]; });
  const tops = [...s.children].filter(e => e.offsetHeight).map(e => e.getBoundingClientRect());
  return { at, scrolls: s.scrollHeight > s.clientHeight + 1, over: tops.some((r, i) => i && r.top < tops[i - 1].bottom - 1), wide: document.documentElement.scrollWidth - innerWidth, unread: window.__nextup.M.unread().length, mark: [...document.querySelectorAll('header a, header button')].map(e => e.innerText.trim()).filter(x => /^\\d+$/.test(x)).join(), late: s.querySelector('.nx-yellow')?.innerText || '' }; }"""
def margin(p):
    b = p.chromium.launch()
    for msgs in (0, 3):
        for gone in (False, True):
            pg, errs = practice(b, 'JS', 1280, 800)
            for n, t in (('HB 1591', '@Kris ok to use last year’s points?'), ('HB 2300', '@Kris The Department of Health called about this one, please ring them back before the hearing on Wednesday.'), ('HB 1965', '@Kris Can you look at the numbers in the second paragraph before noon? The coalition wants to share them.'))[:msgs]:
                pg.evaluate("async ([n, t]) => { const D = await import('/staff6/data.js'), K = await import('/nextup2/keep.js'); await (D.DB || D).sendMessage(window.__nextup.M.bill(n).id, t); K.saveStore(); }", [n, t])
            if gone: pg.evaluate("async () => { const W = await import('/nextup2/away.js'), K = await import('/nextup2/keep.js'), M = window.__nextup.M, T = await import('/nextup2/time.js'); (K.store.away ||= {})[M.idOf('Kevin')] = { until: T.ymd(M.now() + 72), to: M.idOf('Kris'), by: M.idOf('Kevin'), at: M.now() }; K.saveStore(); }")
            pg.goto(f'{BASE}/nextup2.html?demo=1&as=KR'); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(500); tag = f"margin, {msgs} messages{', Kevin away' if gone else ''}"
            if gone: ok('Kevin is away' in pg.inner_text('#v-next-up .nx-awaynotes'), f'{tag}: the notice is there', pg.inner_text('#v-next-up')[:300])
            for done in (0, 1, 2):
                if done:
                    j = pg.evaluate("() => { const j = window.__nextup.M.nextUp().find(j => j.kind === 'approve'); return j && j.id; }")
                    if not j: break
                    pg.evaluate("i => window.__nextup.APP.go('next-up', i)", j); pg.wait_for_timeout(500); pg.locator('#v-next-up button:has-text("Approve")').first.click(); pg.wait_for_timeout(2500); pg.locator('#v-next-up button[data-do=nx-next]').click(); pg.wait_for_timeout(900)
                for w, h in ((1280, 800), (1366, 768), (1280, 720)):
                    pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(450); r = pg.evaluate(SEEN); what = f'{tag}, {done} done, {w}x{h}'
                    ok(len(r['at']) >= 3 and all(x[2] for x in r['at']), f'{what}: every line beside the job can be pressed', r); ok(not r['over'] and r['wide'] <= 0, f'{what}: nothing lies over anything, nor off to the side', r); ok('left' in r['late'] or 'until' in r['late'], f'{what}: whose time runs out is said', r['late'])
                    if msgs: ok(r['unread'] >= msgs and r['mark'] == str(r['unread']), f'{what}: the messages are the number at the name', r)
                    if not gone and h >= 768: ok(not r['scrolls'], f'{what}: it fits without scrolling', r)
                pg.set_viewport_size({'width': 1280, 'height': 800}); pg.wait_for_timeout(300)
                if SHOTS: pg.screenshot(path=f'{SHOTS}/margin-{msgs}-{int(gone)}-{done}.png')
            ok(not errs, f'{tag}: no script error', errs[:3]); pg.context.close()
    b.close()

# What the last review of somebody's first week found (R-440): the buttons to choose our side once and not twice, a promised vote called a vote, Neutral is a position, and all of the summary on the phone.
def week1s(p):
    FEB, MAR = datetime.datetime(2026, 1, 29, 19, 0), datetime.datetime(2026, 3, 2, 19, 0)
    LONG = 'Requires all public schools to offer free breakfast and lunch to every enrolled student, sets up a special fund to pay for the meals, directs the department to report each year on how many students eat, and appropriates funds for two years.'
    def setup(rec, on):
        me, kv = rec.me['id'], next(a for a in rec.data['advocates'] if a['initials'] == 'KV')['id']; k = dict(referrals=['HLT'], committee='HLT', stage='first_decking', last_action='Referred', stage_override=None)
        l = [bill(rec, 0, **{**k, 'position': None}), bill(rec, 1, **{**k, 'position': 'neutral', 'talking_points': ['One point']}), bill(rec, 2, **{**k, 'public_summary': LONG, 'talking_points': ['One point']}), bill(rec, 3, **k), bill(rec, 4, **{**k, 'position': 'neutral'})]
        rec.data['bill_assignments'][:] = [{'bill_id': x['id'], 'advocate_id': kv if i == 0 else me} for i, x in enumerate(l)]; rec.data['hearings'][:] = []; rec.data.setdefault('testimony_drafts', [])[:] = []; rec.data.setdefault('legislator_notes', [])[:] = []
        for b in rec.data['bills']:
            if b not in l: b['tracked'] = False
        for x in (l[1], l[2], l[4]):
            hearing(rec, x, on, 2); rec.data['testimony_drafts'].append({'id': str(uuid.uuid4()), 'bill_id': x['id'], 'hearing_id': rec.data['hearings'][-1]['id'], 'committee': 'HLT', 'status': 'draft', 'doc_url': 'https://docs.google.com/document/d/x/edit', 'created_at': ISO(on), 'updated_at': ISO(on), 'submitted_at': None, 'review_note': None})
        hearing(rec, l[3], on, -3); chair = next(m['legislator_id'] for m in rec.data['committee_members'] if m['committee'] == 'HLT' and m['role'] == 'chair')
        rec.data['legislator_notes'].append({'id': str(uuid.uuid4()), 'bill_id': l[3]['id'], 'legislator_id': chair, 'advocate_id': me, 'body': 'x', 'answer': 'will_schedule', 'committee': 'HLT', 'promised_on': ISO(on + datetime.timedelta(days=5))[:10], 'created_at': ISO(on), 'met_on': None, 'talked_with': [], 'issue_id': None, 'edited_at': None})
        return [num(x) for x in l]
    for w, h in ((390, 844), (1280, 800)):
        b, pg, rec, (side, neutral, long, heard, bare), errs = live(p, lambda rec: setup(rec, MAR), MAR, w, h); text = lambda sel: ' '.join(pg.inner_text(sel).split())
        def leaf(n): pg.evaluate("n => { const A = window.__nextup.APP; A.close(true); A.leaf('bill', n); }", n); pg.wait_for_timeout(700)
        def write(n): pg.evaluate("n => { const A = window.__nextup.APP, j = window.__nextup.M.jobsFor(n).find(j => j.kind === 'write' && !j.done); A.close(true); A.verbs.job(j.id); }", n); pg.wait_for_timeout(900)
        leaf(side); pg.locator('#v-bill [data-do=u-menu][data-a^="billmenu-position"]').first.click(); pg.wait_for_timeout(300); n = pg.locator('[data-do=position]:visible').count(); ok(n == 6 and 'Kevin' in text('#v-bill'), f'week1s {w}: six buttons to choose our side, once, for somebody who does not have the job', n)
        leaf(heard); t = text('#v-bill'); ok('promised a vote for' in t and 'promised a hearing' not in t, f'week1s {w}: after its hearing, what the chair promised is a vote', t[:500])
        write(neutral); ok(pg.locator('#v-next-up .job.open .nx-points:visible').count() == 1, f'week1s {w}: Neutral is a position, so its talking points are one press away', text('#v-next-up .job.open')[:300])
        write(bare); ok(not pg.locator('#v-next-up .job.open .nx-points:visible').count(), f'week1s {w}: with none written, Neutral has no link that opens nothing')
        write(long); more = pg.locator('#v-next-up .job.open .nx-read:visible'); more.count() and more.click(); pg.wait_for_timeout(500); ok(LONG in text('#v-next-up .job.open .sheet'), f'week1s {w}: all of what the bill does can be read there', text('#v-next-up .job.open .sheet')[:500])
        if SHOTS: pg.screenshot(path=f'{SHOTS}/week1s-{w}.png', full_page=True)
        ok(not errs, f'week1s {w}: no script error', errs[:3]); b.close()

T = {f.__name__: f for f in [counts, opens, done, real, empty, search, words, week1, week1h, week1p, week1r, week1s, margin, find_help, first_day, stands_still]}
if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if ONLY and k not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', str(e)[:600])
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
