# Next Up 2, the saves (R-451): every kind of save that had no test on the stand-in database (tests/fake_supa.py). Each one is pressed with the mouse, clock at Monday 16 March 2026, 9:00 AM in Hawaii, and four things
# are checked: exactly what is sent, once · Undo sends exactly what takes it back, and the page's data is as it was · the save refused: the page's data is as it was, and it says so in plain words · pressed twice quickly: sent once.
#   python3 tests/nextup2_saves.py [base] [--only=name,name] [--not=name,name]     base defaults to http://127.0.0.1:8833
import sys, json, time, datetime, pathlib
HERE = pathlib.Path(__file__).resolve().parent; REPO = HERE.parent; sys.path.insert(0, str(HERE))
from playwright.sync_api import sync_playwright
import fake_supa
from fake_supa import install
BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/'); ONLY = next((a[7:].split(',') for a in sys.argv if a.startswith('--only=')), None); NOT = next((a[6:].split(',') for a in sys.argv if a.startswith('--not=')), [])
MARCH = datetime.datetime(2026, 3, 16, 19, 0, tzinfo=datetime.timezone.utc); READS = {'my_inbox', 'list_follow_counts', 'partner_queue', 'triage_followed', 'triage_queue', 'triage_counts', 'claim_advocate', 'act_starts_weekly', 'team_email_on', 'readiness'}      # questions: readiness (what is ready for the session, asked for an admin) is a stable function, which the database lets change nothing
res = []
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  [{str(note)[:700]}]' if note and not c else ''), flush=True); return bool(c)
N, N2, N3, X = 'HB 1563', 'HB 1618', 'HB 1671', 'free-school-meals-for-every-student'
def by(rec, ini): return next(a for a in rec.data['advocates'] if a['initials'] == ini)
def named(rec, first): return next(a for a in rec.data['advocates'] if a['full_name'].split()[0] == first)
def bill(rec, n): return next(b for b in rec.data['bills'] if b['bill_number'] == n.replace(' ', ''))
ISSUE = ('owner_id', 'top_pick', 'wording_checked_at', 'proposal', 'proposal_into', 'goal', 'goal_checked_at', 'prep_state', 'prep_note', 'prep_by', 'prep_at', 'outlook', 'outlook_checked_at', 'outlook_edited_at', 'talking_points', 'talking_points_edited_at', 'stance', 'archived_at')
def whole(rec):
    """rows as the database gives them: an empty column comes as null, and every row the stand-in must find again has an id"""
    for i in rec.data['issues']: [i.setdefault(k, None) for k in ISSUE]
    for t in ('bill_issues', 'bill_campaigns'): [r.setdefault('id', f'{t}{n}') for n, r in enumerate(rec.data[t])]
STATE = """() => { const S = window.__S, o = {}; for (const k of ['assignments', 'billCampaigns', 'attend', 'followersBy', 'issueFollowers', 'issues', 'issueHelpers', 'billIssues', 'stances', 'chairAsks', 'todos', 'drafts', 'messages', 'publicChanges']) o[k] = S[k];
  o.mutes = [...(S.mutes || [])].sort(); o.follows = [...(S.follows || [])].sort(); o.bills = Object.fromEntries(S.bills.map(b => [b.id, b])); o.hearings = Object.fromEntries(S.hearings.map(h => [h.id, h.stream_url || null])); o.me = S.me; o.inbox = (S.inbox || []).map(i => [i.key, i.unread]);
  const flat = v => Array.isArray(v) ? v.map(flat).sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => !['updated_at', 'edited_at', 'set_at', 'added_at', 'added_via', 'id'].includes(k) && v[k] != null && !(typeof v[k] === 'object' && !Object.keys(v[k]).length)).map(k => [k, flat(v[k])])) : v;
  const bare = v => { if (!v || typeof v !== 'object' || Array.isArray(v)) return v; for (const k of Object.keys(v)) { bare(v[k]); if (v[k] && typeof v[k] === 'object' && !Object.keys(v[k]).length) delete v[k]; } return v; };
  return bare(flat(JSON.parse(JSON.stringify(o)))); }"""
def diff(a, b, at=''):
    if isinstance(a, dict) and isinstance(b, dict): return [x for k in sorted(set(a) | set(b)) for x in diff(a.get(k), b.get(k), f'{at}.{k}')]
    return [] if a == b else [f'{at}: {json.dumps(a)[:140]} -> {json.dumps(b)[:140]}']

class Page:
    def __init__(self, br, setup=None, email='nate@example.com', at='', w=1440, h=900):
        self.c = br.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); self.pg = self.c.new_page(); self.pg.set_default_timeout(20000); self.errs = []; self.bad = None; self.n = 0
        self.pg.clock.install(time=MARCH); self.pg.on('pageerror', lambda e: self.errs.append(str(e))); self.rec = install(self.c, me_email=email); self.rec.shift = MARCH.timestamp() - time.time(); whole(self.rec); self.x = setup(self.rec) if setup else None
        self.pg.route('**/rest/v1/**', self.gate); self.pg.goto(BASE + '/nextup2.html' + at, wait_until='load', timeout=60000); self.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=60000)
        self.js("async () => { window.__S = (await import('/staff6/data.js')).S; window.__t0 = performance.now(); }"); self.pg.wait_for_function('performance.now() - window.__t0 > 2200')      # it takes no press in its first moment, and reads the new bills a little later
        self.n0 = len(self.sent())
    def gate(self, r):
        """bad(n, name): True -> the n-th write from then on is refused and does not reach the stand-in"""
        q, name = r.request, r.request.url.split('/rest/v1/')[1].split('?')[0].replace('rpc/', '')
        if q.method in ('POST', 'PATCH', 'DELETE') and name not in READS and self.bad:
            self.n += 1
            if self.bad(self.n, name): return r.fulfill(status=500, headers={'access-control-allow-origin': '*'}, content_type='application/json', body='{"message":"no answer"}')
        return r.fallback()
    def js(self, f, a=None): return self.pg.evaluate(f, a)
    def state(self): return self.js(STATE)
    def sent(self):
        """what went out: [method, table or function, which rows, what]. A letter's own nudge to the sender (notify-send) is not a save"""
        eq = lambda q: {k: v[3:] if v.startswith('eq.') else v for k, v in q.items() if k not in ('select', 'columns', 'on_conflict')}
        return [[w['method'], w['path'].split('/v1/')[1], eq(w['query']), w['body']] for w in self.rec.writes] + [['RPC', w['path'].split('/rpc/')[1], {}, w['body']] for w in self.rec.rpcs if w['path'].split('/rpc/')[1] not in READS]
    def new(self): return self.sent()[self.n0:]
    def said(self): return ' '.join(self.pg.inner_text('#undo').split()) if self.pg.locator('#undo').is_visible() else ''
    def until(self, f, ms=20000):
        t = time.time() + ms / 1000
        while time.time() < t and not f(): self.pg.wait_for_timeout(60)
        return f()
    def rest(self): self.pg.wait_for_function('!window.__nextup.APP.busy()'); self.pg.wait_for_timeout(700)      # after a save the page rests for a moment: a press then is not one
    def click(self, sel, times=1):
        l = self.pg.locator(sel).first; l.wait_for(state='visible'); l.scroll_into_view_if_needed(); b, was = l.bounding_box(), None
        while b != was: self.pg.wait_for_timeout(120); b, was = l.bounding_box(), b      # a panel that slides in: pressed on its way, the mouse misses the button and nothing is sent
        for i in range(times): i and self.pg.wait_for_timeout(90); self.pg.mouse.click(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
    def press(self, verb, a=None, b=None, times=1):
        """a button with this verb, pressed with the mouse. For what stands deep in a page: who is offered it is another test's to say"""
        self.js("""([v, a, b]) => { document.getElementById('t-btn')?.remove(); const x = document.createElement('button'); x.id = 't-btn'; x.dataset.do = v; if (a != null) x.dataset.a = a; if (b != null) x.dataset.b = b; x.textContent = 'T'; x.style.cssText = 'position:fixed;left:300px;top:2px;width:44px;height:30px;z-index:2147483647'; document.body.append(x); }""", [verb, a, b]); self.click('#t-btn', times); self.js("() => document.getElementById('t-btn')?.remove()")
    def go(self, h): self.js("h => { const A = window.__nextup.APP; A.close(true); A.to(h); }", h); self.pg.wait_for_function("h => location.hash === h || decodeURIComponent(location.hash) === h", arg=h); self.pg.wait_for_timeout(500)
    def leaf(self, id, arg): self.js("([i, a]) => window.__nextup.APP.leaf(i, a)", [id, arg]); self.pg.locator('#leaf').wait_for(state='visible'); self.pg.wait_for_timeout(500)
    def undo(self): self.rest(); self.js("() => window.__nextup.APP.undo()")

T = {}
def kind(name, do, sends, back, setup=None, prep=None, email='nate@example.com', fail=1, undone=True):
    """do(t, times) presses. sends(t), back(t): what has to go out; back None: there is no Undo, by design. fail: how many of its writes are refused one after the other, each on a fresh page"""
    def run(br):
        same = lambda l, w: len(l) == len(w) and all(a[:2] == b[:2] and all(a[2].get(k) == v for k, v in b[2].items()) and (b[3] is None or fits(a[3], b[3])) for a, b in zip(l, w))
        t = Page(br, setup, email); prep and prep(t); t.n0 = len(t.sent()); was = t.state(); do(t, 1); w = sends(t); t.until(lambda: len(t.new()) >= len(w) and t.said()); t.rest(); l = t.new(); ok(same(l, w), f'{name}: exactly this is sent, once', [l, 'wanted', w])
        if back is None: ok('Undo' not in t.said(), f'{name}: no Undo is offered', t.said())
        else:
            ok('Undo' in t.said(), f'{name}: it says so, with Undo', t.said()); t.n0 = len(t.sent()); u = back(t); t.undo(); t.until(lambda: len(t.new()) >= len(u)); t.rest(); l = t.new(); ok(same(l, u), f'{name}: Undo sends exactly what takes it back', [l, 'wanted', u]); undone and ok(not diff(was, t.state()), f'{name}: after Undo the page is as it was', diff(was, t.state())[:3])
        ok(not t.errs and not t.rec.unknown and not t.rec.blocked, f'{name}: no script error, no unknown request', [t.errs[:2], t.rec.unknown[:2], t.rec.blocked[:2]]); t.c.close()
        for i in range(1, fail + 1): refused(br, name, do, i, setup, prep, email)
        t = Page(br, setup, email); prep and prep(t); t.n0 = len(t.sent()); do(t, 2); t.until(lambda: len(t.new()) >= len(w)); t.pg.wait_for_timeout(1500); ok(len(t.new()) == len(w), f'{name}: pressed twice quickly, sent once', t.new()); t.c.close()
    T[name] = run
def refused(br, name, do, i=1, setup=None, prep=None, email='nate@example.com', after=None):
    t = Page(br, setup, email); prep and prep(t); was = t.state(); t.n = 0; t.bad = lambda n, fn: n == i; do(t, 1); t.until(lambda: t.said()); t.rest(); d = diff(was, t.state()); ok(not d, f'{name}, refused at write {i}: the page is as it was', d[:3]); ok('did not go through' in t.said() and 'Undo' not in t.said(), f'{name}, refused at write {i}: it says so in plain words', t.said())
    if after: t.bad = None; after(t)
    t.c.close()
def fits(a, b):
    """b says what has to be there. A function in it is asked; what b does not name is not looked at, except in a list, which is compared whole"""
    if callable(b): return bool(b(a))
    if isinstance(b, dict): return isinstance(a, dict) and all(k in a and fits(a[k], v) for k, v in b.items())
    if isinstance(b, list): return isinstance(a, list) and len(a) == len(b) and all(fits(x, y) for x, y in zip(a, b))
    return a == b
V = lambda verb, a=None, b=None: (lambda t, k: t.press(verb, a, b, k))
me = lambda t: t.rec.me['id']; bid = lambda t, n=N: bill(t.rec, n)['id']; prefs = lambda v: (lambda t: [['PATCH', 'advocates', {'id': me(t)}, {'prefs': v}]]); iid = lambda t: next(i for i in t.rec.data['issues'] if i['slug'] == X)['id']; not_in = lambda k: (lambda p: k not in p)
CAMP = lambda t: t.rec.data['campaigns'][0]['id']; day = lambda s: isinstance(s, str) and s.startswith('2026-03-16')

# ---------- a bill's page ----------
def stage(t, k): t.leaf('billmenu-stage', N); t.pg.locator('#leaf select').first.select_option('first_lateral'); t.click('#leaf .u-send', k)
kind('the stage by hand', stage, lambda t: [['PATCH', 'bills', {'id': bid(t)}, {'stage_override': 'first_lateral'}]], lambda t: [['PATCH', 'bills', {'id': bid(t)}, {'stage_override': None}]])
def name(t, k): t.leaf('billmenu-name', N); t.pg.locator('#leaf input[type=text]').first.fill('A shorter name'); t.click('#leaf .u-send', k)
kind('a short name', name, lambda t: [['PATCH', 'bills', {'id': bid(t)}, {'nickname': 'A shorter name'}]], lambda t: [['PATCH', 'bills', {'id': bid(t)}, {'nickname': 'Let counties regulate tobacco sales'}]])
kind('a coalition', lambda t, k: t.press('billmenu-camp', N, CAMP(t), k), lambda t: [['POST', 'bill_campaigns', {}, {'bill_id': bid(t), 'campaign_id': CAMP(t)}]], lambda t: [['DELETE', 'bill_campaigns', {'bill_id': bid(t), 'campaign_id': CAMP(t)}, None]])
issue_of = lambda t: next(r['issue_id'] for r in t.rec.data['bill_issues'] if r['bill_id'] == bid(t))
kind('off its issue', lambda t, k: t.press('billmenu-off', N, issue_of(t), k), lambda t: [['DELETE', 'bill_issues', {'bill_id': bid(t), 'issue_id': t.x}, None]], lambda t: [['POST', 'bill_issues', {}, {'bill_id': bid(t), 'issue_id': t.x}]], setup=lambda rec: next(r['issue_id'] for r in rec.data['bill_issues'] if r['bill_id'] == bill(rec, N)['id']))
def second(t, k): t.leaf('billmenu-issue', N); t.pg.locator('#leaf select').first.select_option(iid(t)); t.pg.locator('#leaf .u-chip', has_text='Keep it on both').first.click(); t.click('#leaf .u-send', k)
kind('a second issue', second, lambda t: [['POST', 'bill_issues', {}, {'bill_id': bid(t), 'issue_id': iid(t)}]], lambda t: [['DELETE', 'bill_issues', {'bill_id': bid(t), 'issue_id': iid(t)}, None]])

# ---------- several bills at once ----------
def picks(t): t.go('#bills?who=all'); t.js("l => l.forEach(n => window.__nextup.APP.verbs['li-pick'](n))", [N, N2, N3]); t.pg.wait_for_timeout(300)
def several(what, *sets):
    def f(t, k):
        t.js("w => window.__nextup.APP.verbs['picked-open'](w)", what); t.pg.locator('#leaf').wait_for(state='visible')
        for v, a, b in sets: t.js("([v, a, b]) => window.__nextup.APP.verbs[v](a, b)", [v, a, b])
        t.click('#leaf [data-do=picked-save]:not([disabled])', k)
    return f
who = lambda t, n: next(a['advocate_id'] for a in t.x if a['bill_id'] == bid(t, n)); leads = lambda rec: [dict(a) for a in rec.data['bill_assignments']]; ORDER = [N, N3, N2]      # as the list has them
def handed(t): p = named(t.rec, 'Patti')['id']; return [x for n in ORDER for x in ([['POST', 'bill_assignments', {}, [{'bill_id': bid(t, n), 'advocate_id': p, 'is_lead': True}]], ['DELETE', 'bill_assignments', {'bill_id': bid(t, n), 'advocate_id': f'in.({who(t, n)})'}, None]])]
def unhanded(t): p = named(t.rec, 'Patti')['id']; return [x for n in ORDER[::-1] for x in ([['POST', 'bill_assignments', {}, [{'bill_id': bid(t, n), 'advocate_id': who(t, n), 'is_lead': True}]], ['DELETE', 'bill_assignments', {'bill_id': bid(t, n), 'advocate_id': f'in.({p})'}, None]])]
kind('several: another lead', several('lead', ('picked-who', '', 'Patti')), handed, unhanded, setup=leads, prep=picks)
kind('several: our position', several('position', ('picked-pos', '-1', None)), lambda t: [['PATCH', 'bills', {'id': bid(t, n)}, {'position': 'oppose', 'priority': 2}] for n in ORDER], lambda t: [['PATCH', 'bills', {'id': bid(t, n)}, {'position': t.x[n]}] for n in ORDER[::-1]], setup=lambda rec: {n: bill(rec, n)['position'] for n in ORDER}, prep=picks)
kind('several: follow', V('picked-follow', 'on'), lambda t: [['POST', 'bill_follows', {}, {'advocate_id': me(t), 'bill_id': bid(t, n)}] for n in ORDER], lambda t: [['DELETE', 'bill_follows', {'advocate_id': me(t), 'bill_id': bid(t, n)}, None] for n in ORDER[::-1]], prep=picks)
kind('several: asked the chair', V('picked-asked'), lambda t: [['POST', 'legislator_notes', {}, {'bill_id': bid(t, n), 'advocate_id': me(t), 'answer': 'asked', 'committee': c}] for n, c, k in ((N, 'HHS/EIG', 2), (N3, 'HHS', 1), (N2, 'AEN/HHS/EDT', 3)) for _ in range(k)], lambda t: [['DELETE', 'legislator_notes', {}, None]] * 6, prep=picks, fail=2)
def half(br):
    t = Page(br, leads); picks(t); t.n0 = len(t.sent()); t.bad = lambda n, fn: n == 3; several('position', ('picked-pos', '-1', None))(t, 1); t.until(lambda: 'of 3' in t.said()); ok('2 of 3 saved' in t.said() and 'Undo' in t.said(), 'several, the third is refused: it says how many, with Undo', t.said()); ok([x[2]['id'] for x in t.new()] == [bid(t, n) for n in ORDER[:2]], 'several, the third is refused: the two before it are saved', t.new())
    t.bad = None; t.n0 = len(t.sent()); t.undo(); t.until(lambda: len(t.new()) >= 2); ok([x[2]['id'] for x in t.new()] == [bid(t, n) for n in ORDER[:2]][::-1], 'several, the third is refused: Undo takes back those two', t.new()); t.c.close()
T['several, one refused'] = half
def half_lead(br):
    """the new lead is saved and taking off the old one is refused: Undo takes the new one off again there too"""
    t = Page(br, leads); picks(t); was = sorted((a['bill_id'], a['advocate_id']) for a in t.x); t.n0 = len(t.sent()); t.bad = lambda n, fn: n == 2; several('lead', ('picked-who', '', 'Patti'))(t, 1); t.until(lambda: 'of 3' in t.said()); ok('2 of 3 saved' in t.said() and 'could not be taken off' in t.said() and 'Undo' in t.said(), 'several, a lead half saved: it says which, with Undo', t.said())
    t.bad = None; t.undo(); t.until(lambda: sorted((a['bill_id'], a['advocate_id']) for a in t.rec.data['bill_assignments']) == was, 6000); now = sorted((a['bill_id'], a['advocate_id']) for a in t.rec.data['bill_assignments']); ok(now == was, 'several, a lead half saved: Undo leaves every bill with the leads it had', [set(now) - set(was), set(was) - set(now)]); t.c.close()
T['several, a lead half saved'] = half_lead
def twice(br):
    """a form whose panel closes on saving, sent twice within a tenth of a second"""
    t = Page(br, owned); t.leaf('prep-step', f'{iid(t)}|goal'); t.pg.locator('#leaf textarea').first.fill('A goal.'); t.n0 = len(t.sent()); t.click('#leaf .u-send', 2); t.until(lambda: t.said()); t.pg.wait_for_timeout(1500); ok(len([x for x in t.new() if x[1] == 'issues']) == 1, 'a form sent twice quickly is saved once', t.new()); t.c.close()
T['a form, twice'] = twice

# ---------- a person's own settings ----------
MINE = {'lists2': [{'id': '1', 'of': 'bills', 'name': 'Mine', 'q': {'who': 'all', 'hearing': 'need'}}], 'other': {'kept': 1}}
def has(rec): rec.me['prefs'] = json.loads(json.dumps(MINE))
def list_page(t): t.go('#bills?who=all&hearing=need')
def rename(t, k): t.press('fi-open', 'bills'); t.pg.wait_for_timeout(500); t.press('fi-fold', ':lists'); t.pg.wait_for_timeout(500); t.press('fi-rename', '1'); t.pg.locator('.fi-form input:visible').first.fill('Other'); t.click('.fi-form .u-send:visible', k)
kind('a saved list, renamed', rename, prefs({'lists2': [{**MINE['lists2'][0], 'name': 'Other'}], 'other': {'kept': 1}}), prefs(MINE), setup=has, prep=list_page)
kind('a saved list, removed', V('fi-drop', '1'), prefs({'lists2': [], 'other': {'kept': 1}}), prefs(MINE), setup=has, prep=list_page)
kind('Getting started put away', V('starthide'), prefs({'firstrun': {'hidden': 1}, 'other': {'kept': 1}}), prefs(lambda p: p == MINE), setup=has)
kind('hearings on bills we only monitor', V('weekmonitor'), prefs({'showMonitor': True, 'other': {'kept': 1}}), prefs(lambda p: p == MINE), setup=has, prep=lambda t: t.go('#week'))
ROUTE = lambda w: (lambda r: all(v == [w] for v in r.values()) and len(r) > 8)
kind('every alert by Slack', V('allon', 'slack'), lambda t: [['PATCH', 'advocates', {'id': me(t)}, {'slack_dm': True, 'prefs': {'route': ROUTE('slack'), 'other': {'kept': 1}}}]], lambda t: [['PATCH', 'advocates', {'id': me(t)}, {'prefs': lambda p: p == MINE}]], setup=has)
kind('a suggestion put off', V('sugg', 'nu:wait:x', 'later'), prefs({'sugg': {'nu:wait:x': {'state': 'later'}}, 'other': {'kept': 1}}), prefs(lambda p: p == MINE), setup=has)

# ---------- after a chair was asked ----------
def asked(rec):
    b = bill(rec, N); rec.data['bill_assignments'].append({'bill_id': b['id'], 'advocate_id': rec.me['id'], 'is_lead': True})
    rec.data['legislator_notes'] = [{'id': 'n1', 'legislator_id': 206, 'bill_id': b['id'], 'advocate_id': rec.me['id'], 'body': 'Asked for a hearing on HB1563 (HHS/EIG).', 'issue_id': None, 'met_on': None, 'conversation_id': None, 'created_at': '2026-03-10T20:00:00.000Z', 'edited_at': None, 'answer': 'asked', 'committee': 'HHS/EIG', 'talked_with': [], 'promised_on': None}]
kind('an ask put off', lambda t, k: t.press('ask-later', t.js("n => window.__nextup.M.jobsFor(n).find(j => window.__nextup.M.asking(j)).id", N), None, k), lambda t: [['PATCH', 'advocates', {'id': me(t)}, {'prefs': {'sugg': {f'sg:chair:{bid(t)}:2026-03-30': {'state': 'later'}}}}]], prefs(lambda p: 'sugg' not in p), setup=asked)
mute = lambda on: (lambda t: [['RPC', 'set_bill_mute', {}, {'p_bill': bid(t), 'p_muted': on}]])
kind('no more pushing', V('ask-mute', N), mute(True), mute(False), setup=asked)
kind('an ask taken back from the week’s list', V('wy-undo', 'n1|206', 'ask'), lambda t: [['DELETE', 'legislator_notes', {'id': 'n1'}, None]], None, setup=asked)

# ---------- issues: getting ready, and a partner's position ----------
def owned(rec): i = next(i for i in rec.data['issues'] if i['slug'] == X); i.update(owner_id=rec.me['id'], talking_points=['One.', 'Two.', 'Three.']); return i
ONE = lambda patch: (lambda t: [['PATCH', 'issues', {'id': iid(t)}, patch]])
kind('getting ready: its words are right', lambda t, k: t.press('prep-look', iid(t), None, k), ONE({'wording_checked_at': day}), ONE({'wording_checked_at': None}), setup=owned)
def step(key, box, words):
    def f(t, k): t.leaf('prep', iid(t)); t.click(f'#leaf [data-a=prep-step][data-b$="|{key}"]'); t.pg.locator(f'#leaf {box}').first.wait_for(state='visible'); t.pg.wait_for_timeout(500); t.pg.locator(f'#leaf {box}').first.fill(words); t.click('#leaf .u-send', k)
    return f
kind('getting ready: a goal', step('goal', 'textarea', 'Every child eats.'), ONE({'goal': 'Every child eats.'}), ONE({'goal': None}), setup=owned)
kind('getting ready: talking points', step('points', 'textarea', 'One, better.\nTwo.\nThree.'), ONE({'talking_points': ['One, better.', 'Two.', 'Three.'], 'talking_points_edited_at': day}), ONE({'talking_points': ['One.', 'Two.', 'Three.']}), setup=owned)
def partners(rec): owned(rec); rec.data['issue_partner_positions'] = [{'id': 'pp1', 'issue_id': next(i['id'] for i in rec.data['issues'] if i['slug'] == X), 'partner_name': 'Partner One', 'stance': 'support', 'source': 'staff', 'session_year': 2026, 'bill_id': None, 'note': None, 'set_by': rec.me['id'], 'set_at': '2026-03-01T00:00:00Z'}]
def on_issue(t): t.go('#issue/' + X); t.leaf('issue-partner', X + '|pp1'); t.pg.locator('#leaf [data-do=issue-unpartner]').wait_for(state='visible')
kind('a partner off the list', lambda t, k: t.click('#leaf [data-do=issue-unpartner]', k), lambda t: [['DELETE', 'issue_partner_positions', {'id': 'pp1'}, None]], lambda t: [['POST', 'issue_partner_positions', {}, {'issue_id': iid(t), 'partner_name': 'Partner One', 'stance': 'support', 'session_year': 2026}]], setup=partners, prep=on_issue)
def waiting(rec): i = owned(rec); rec.data['public_changes'] = [{'id': 'pc1', 'kind': 'issue', 'target_id': i['id'], 'fields': {'stance': 'oppose'}, 'before': {'stance': 'support'}, 'status': 'waiting', 'proposed_by': rec.me['id'], 'proposed_at': '2026-03-16T10:00:00Z', 'decided_by': None, 'decided_at': None}]
kind('a change that waits, taken back', V('issue-withdraw', 'pc1'), lambda t: [['RPC', 'withdraw_public_change', {}, {'p_id': 'pc1'}]], None, setup=waiting, email='kris@example.com', prep=lambda t: t.js("async () => { await (await import('/staff6/data.js')).DB.publicChanges(); }"))

# ---------- what the review of 31 December found ----------
FIRST = "n => String(window.__nextup.M.deciders(n).members[0].id)"
def stand(br):
    """a stand that was refused stays pressed on the page, and pressing it again sends nothing"""
    do = lambda t, k: (t.leaf('member', t.js(FIRST, N) + '|' + N), t.click('#leaf [data-do=stance][data-b="1"]', k)); again = lambda t: (ok(t.pg.locator('#leaf [data-do=stance][data-b="1"]').get_attribute('aria-pressed') == 'false', 'where they stand, refused: the button does not say it is saved'), t.pg.wait_for_timeout(5500), setattr(t, 'n0', len(t.sent())), t.click('#leaf [data-do=stance][data-b="1"]'), t.until(lambda: t.new(), 4000), ok(len(t.new()) == 1, 'where they stand, refused: "Try again" can be done', t.new()))
    refused(br, 'where they stand', do, after=again)
T['found: where they stand'] = stand
def private(rec): b = bill(rec, N3); b['is_public'] = False; rec.data['testimony_drafts'][:] = [d for d in rec.data['testimony_drafts'] if d['bill_id'] != b['id']]
T['found: stop tracking'] = lambda br: refused(br, 'stop tracking', V('untrack', N3), setup=private)
NOTE = [{'key': 'n:1', 'kind': 'follow', 'direct': True, 'bill_id': None, 'title': 'Your report is ready', 'body': 'Look at it', 'at': '2026-03-15T10:00:00Z', 'unread': True}]
def read_all(br):
    fake_supa.RPC['my_inbox'] = lambda body, rec: [dict(x) for x in NOTE]
    try: refused(br, 'mark all as read', V('ms-all'), prep=lambda t: t.go('#me/messages'))
    finally: fake_supa.RPC['my_inbox'] = []
T['found: mark all as read'] = read_all
def lost(br):
    for key, box, mine_, theirs, had in (('points', 'talking_points', 'One, better.\nTwo.\nThree.', ['One.', 'Two.', 'Three.', 'A teammate wrote this.'], ['One.', 'Two.', 'Three.']), ('goal', 'goal', 'My goal.', 'A teammate wrote this goal.', None)):
        t = Page(br, owned); i = t.x; t.leaf('prep-step', f'{iid(t)}|{key}'); i[box] = theirs; t.pg.locator('#leaf textarea').first.fill(mine_); t.click('#leaf .u-send'); t.until(lambda: t.said()); t.rest(); ok(i[box] == theirs, f'getting ready, {key}: what a teammate wrote meanwhile is not written over', i[box]); t.c.close()
T['found: getting ready writes over a teammate'] = lost
def past(rec):
    b = bill(rec, N); rec.data['hearings'].append({'id': 'h-past', 'bill_id': b['id'], 'committee': 'HHS', 'scheduled_at': '2026-03-12T23:00:00Z', 'room': 'Conference Room 225', 'description': 'x', 'status': 'scheduled', 'testimony_deadline': '2026-03-11T23:00:00Z', 'notice_url': None, 'stream_url': None, 'stream_auto_url': None, 'notice_posted_at': '2026-03-09T23:00:00Z', 'source': 'capitol'})
    rec.data['testimony_drafts'].append({'id': 'd-past', 'bill_id': b['id'], 'committee': 'HHS', 'hearing_id': 'h-past', 'doc_url': 'https://docs.google.com/document/d/abc/edit', 'status': 'filed', 'version': 1, 'first_for_bill': False, 'review_note': None, 'created_at': '2026-03-10T00:00:00Z', 'updated_at': '2026-03-11T20:00:00Z', 'submitted_by': rec.me['id'], 'submitted_at': '2026-03-10T01:00:00Z', 'approved_by': by(rec, 'KR')['id'], 'approved_at': '2026-03-10T02:00:00Z', 'filed_by': rec.me['id'], 'filed_at': '2026-03-11T20:00:00Z', 'filed_url': None, 'held_by': None, 'held_at': None})
def old_undo(br):
    t = Page(br, past); t.go('#next-up/all'); t.click('[data-key="wy:done"]'); t.pg.locator('#v-next-up, #v-next-up-all, main').first.wait_for(); t.pg.wait_for_timeout(500); ok('filed' in t.js("() => document.body.innerText") and not t.pg.locator('[data-do=wy-undo][data-b=file]').count(), 'the week’s list: no Undo for a filing whose hearing is over (act.js canUnfile)', t.pg.locator('[data-do=wy-undo]').count()); t.c.close()
T['found: Undo of a filing after the hearing'] = old_undo
def stream(b, rec): h = next(h for h in rec.data['hearings'] if h['id'] == b['p_hearing']); h['stream_url'] = b['p_url'] or None; return h['stream_url']
JOINT = "() => String(window.__nextup.M.hearings().find(h => h.rows.length > 1 && window.__nextup.M.dayOf(h.at) >= 0 && !h.cancelled).id)"
def joint(br):
    was = fake_supa.RPC.get('set_hearing_stream'); fake_supa.RPC['set_hearing_stream'] = stream; everywhere = lambda who: lambda rec: rec.data.update(hearing_attendance=[{'id': f'at{n}', 'hearing_id': h['id'], 'advocate_id': who(rec)} for n, h in enumerate(rec.data['hearings'])])
    def video(t, k): t.leaf('hearingvideo', t.js(JOINT)); t.pg.locator('#leaf input').first.fill('https://www.youtube.com/watch?v=abc'); t.click('#leaf .u-send', k)
    refused(br, 'the video of a hearing with several bills', video, 2); refused(br, 'somebody off a hearing with several bills', lambda t, k: t.press('heardoff', t.js(JOINT), 'Patti', k), 2, setup=everywhere(lambda rec: named(rec, 'Patti')['id'])); refused(br, 'me off a hearing with several bills', lambda t, k: t.press('heardgoing', t.js(JOINT), '', k), 2, setup=everywhere(lambda rec: rec.me['id'])); fake_supa.RPC.pop('set_hearing_stream') if was is None else fake_supa.RPC.__setitem__('set_hearing_stream', was)
T['found: a hearing with several bills, half saved'] = joint

if __name__ == '__main__':
    with sync_playwright() as p:
        br = p.chromium.launch()
        for n, f in T.items():
            if ONLY and not any(o in n for o in ONLY) or any(o in n for o in NOT): continue
            try: f(br)
            except Exception as e: ok(False, f'{n}: ran to the end', str(e)[:500])
        br.close()
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
