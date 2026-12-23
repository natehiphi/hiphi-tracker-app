# The new to-do list (R-439): seven kinds of job, whose list each is on and who may do it, when one appears, comes back and ends.
# The practice copy on its Monday 16 March 2026 (?demo=1&as=..), and the live code path against the fake database (helpers from nextup_live.py).
#   python3 tests/nextup_todo.py [base] [--only=name,name] [--shots=folder]     base defaults to http://127.0.0.1:8833
import sys, pathlib, datetime, re, uuid
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
exec((HERE / 'nextup_live.py').read_text().split('\nPAIR = ')[0])      # Page, ok, and the helpers that build a day; its tests are not run
T = {}
def test(f): T[f.__name__] = f; return f
LAPTOP, PHONE = (1440, 900), (390, 844)

class Practice:
    def __init__(self, p, who, size=LAPTOP):
        self.b = p.chromium.launch(); w, h = size; c = self.b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); self.pg = c.new_page(); self.pg.set_default_timeout(6000); self.errs = []
        self.pg.on('console', lambda m: self.errs.append(m.text) if m.type == 'error' else None); self.pg.on('pageerror', lambda e: self.errs.append(str(e)))
        self.pg.goto(f'{BASE}/nextup.html?demo=1&as={who}', wait_until='load', timeout=30000); self.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=30000); self.pg.wait_for_timeout(900)
    def js(self, code): return self.pg.evaluate('() => { const M = window.__nextup.M, APP = window.__nextup.APP; ' + code + ' }')
    def text(self, s='#v-next-up'): return ' '.join(self.pg.inner_text(s).split()) if self.pg.locator(s).count() else ''
    def press(self, s, wait=900): self.pg.locator(s).first.click(); self.pg.wait_for_timeout(wait)
    def go(self, view, arg=None, wait=900): self.pg.evaluate('([v,a]) => window.__nextup.APP.go(v,a)' if view == 'next-up' else '([v,a]) => window.__nextup.APP.open(v,a)', [view, arg]); self.pg.wait_for_timeout(wait)
    def shot(self, name):
        if SHOTS: self.pg.screenshot(path=f'{SHOTS}/{name}.png')
    def done(self, tag): ok(not self.errs, f'{tag}: no script error', ' | '.join(self.errs[:3])); self.b.close()

TITLES = re.compile(r'^(Write the testimony|Fix it and send it back|Approve (.+’s|your|the) testimony|Give it a second look|File the testimony|Did it go in\?|Ask (the chair|Chairs? .+?) (for a (hearing|vote)|again)|Choose our side|Choose who leads it)$')
MINE = "return M.mine(M.me()).flatMap(j => [j, ...(j.more||[])]).map(j => ({kind:j.kind, title:M.kind(j).title, bill:j.bill, mon:j.b.position==='m', lead:j.b.leadIds.includes(M.meId()), ids:j.ids.includes(M.meId()), writer:j.d?.submitted_by===M.meId(), today:M.isToday(j), later:!!j.later}))"

@test
def kinds(p):
    for who in ('KV', 'KR', 'NT', 'JN', 'LR'):
        t = Practice(p, who); l = t.js(MINE); print('   ', who, [(x['kind'], x['bill']) for x in l])
        ok(all(TITLES.match(x['title']) for x in l), f'{who}: every job carries one of the seven titles', [x['title'] for x in l if not TITLES.match(x['title'])])
        ok(all(x['ids'] and not x['mon'] and x['kind'] != 'no' for x in l), f'{who}: nothing that is not theirs, nothing on a monitored bill, no "Tell the team"', l)
        ok(all(x['lead'] for x in l if x['kind'] in ('ask', 'vote')) or who in ('NT', 'KR'), f'{who}: an ask is its lead’s', l)
        ok(not [x for x in l if x['kind'] == 'second' and x['writer']], f'{who}: never a second look at your own')
        n = t.js('return M.nextUp().length'); s = t.text('#v-next-up .nx-count'); ok(n == 0 or s.startswith(str(n)), f'{who}: "with you" counts lines', [n, s]); t.done(who)

@test
def nobody_left_out(p):
    t = Practice(p, 'NT'); bad = t.js("return M.state().jobs.filter(j => !j.done && !j.old && !j.ids.length).map(j => [j.kind, j.bill])"); ok(not bad, 'every open job with a date is on somebody’s list', bad)
    ok(t.js("return M.state().jobs.filter(j => !j.done && j.kind === 'second').every(j => !j.ids.includes(j.d.submitted_by) || j.may.length === 1)"), 'the writer has no second look while somebody else can')
    ok(t.js("return M.tellTeam().every(j => j.kind === 'no') && M.state().jobs.every(j => j.kind !== 'no')"), '"Tell the team" is kept apart from the jobs'); t.done('nobody left out')

@test
def later_and_lines(p):
    for who, size in [(w, s) for w in ('KV', 'KR', 'NT') for s in (LAPTOP, PHONE)]:
        t = Practice(p, who, size); shown = t.js("return [...document.querySelectorAll('#v-next-up .stage [data-k^=\"job:\"]')].map(e => e.dataset.k.slice(4))")
        miss = t.js("return M.nextUp().filter(j => M.isToday(j)).map(j => j.id)"); ok(all(i in shown for i in miss), f'{who} {size[0]}: nothing due today is under Later', [miss, shown])
        ok(len(shown) <= max(5, 1 + len(miss)), f'{who} {size[0]}: five lines at most unless more are due today', shown); t.shot(f'{who}-{size[0]}')
        if t.pg.locator('#v-next-up .nx-later').count():
            said = t.text('#v-next-up .nx-later'); ok(re.match(r'Later: \d+ more, the next by ', said), f'{who} {size[0]}: the Later line says how many and by when', said); t.press('#v-next-up .nx-later')
            ok(t.pg.locator('#v-next-up .stage [data-k^="job:"]').count() == t.js('return M.nextUp().length') and t.text('#v-next-up .nx-later') == 'Show fewer', f'{who} {size[0]}: it unfolds in place')
        t.done(f'later {who} {size[0]}')

@test
def margin(p):
    t = Practice(p, 'NT'); s = t.text('#v-next-up .foot'); ok(re.search(r'\d+ waits? for Kris to approve', s), 'the admin’s quiet line says who is waited for', s)
    ok('to ask for' not in s and 'no lead' not in s, 'asks and bills with no lead are not in the margin', s)
    t.js("APP.places.other = APP.places.other || { draw() {} }; APP.draw();"); t.pg.wait_for_timeout(500); l = t.pg.locator('#v-next-up .foot button').last
    ok(l.inner_text().strip() == 'Other possible action items' and l.get_attribute('data-a') == 'other', 'the last quiet line is Other possible action items, with no number', l.inner_text()); t.done('margin')
    t = Practice(p, 'KR'); ok('to approve' not in t.text('#v-next-up .foot'), 'the approver has no such line: it is on the list'); t.done('margin KR')

@test
def admin_approves(p):
    t = Practice(p, 'NT'); j = t.js("const j = M.state().jobs.find(j => !j.done && j.kind === 'approve'); return j && {id:j.id, bill:j.bill, has:M.has(j), may:M.may(j)}"); ok(j and not j['has'] and j['may'], 'an approval is not on the admin’s list and is theirs to give', j)
    t.go('bill', j['bill']); ok(t.pg.locator('#v-bill .bp-move [data-do=main]').count() == 1, 'the bill has Approve for the admin', t.text('#v-bill .bp-move'))
    t.press('#v-bill .bp-move [data-do=job]'); ok('Approve Kevin’s testimony' in t.text() and t.pg.locator('#v-next-up .open [data-do=main]').count() == 1, 'and it opens in Next Up', t.text()[:200]); t.done('admin approves')

@test
def no_testimony(p):
    for size in (LAPTOP, PHONE):
        t = Practice(p, 'NT', size); j = t.js("const j = M.state().jobs.find(j => !j.done && j.kind === 'write' && j.ids.includes(M.meId())); return j && {id:j.id, bill:j.bill, row:j.h.id}")
        t.go('next-up', j['id']); t.press('#v-next-up .open [data-do=nt-open]', 500); t.pg.fill('#v-next-up .nx-why', 'The bill is being redrafted'); t.shot(f'none-{size[0]}'); t.press('#v-next-up .open [data-do=nt-save]', 1800)
        msg = t.js(f"return M.talk({j['bill']!r}).map(m => m.text)"); ok(msg and re.match(r'No testimony this time: \S+, \w{3} \d+ \w+ [\d:]+ [AP]M\. The bill is being redrafted$', msg[-1]), 'it is a message on the bill in the fixed words', msg)
        has = f"return M.state().jobs.some(x => !x.done && x.id === {j['id']!r})"; ok(not t.js(has), 'the job leaves the list')
        t.press('#v-next-up [data-do=undo]:visible, #undo [data-do=undo]', 1800); ok(t.js(has), 'Undo puts it back')
        t.go('bill', j['bill']); t.press('#v-bill [data-do=nt-open]', 500); t.press('#v-bill [data-do=nt-save]', 1500); ok('No testimony this time.' in t.text('#v-bill') and not t.js(has), 'said on the bill beside the hearing'); t.shot(f'none-bill-{size[0]}')
        t.press('#v-bill [data-do=nt-back]', 1500); ok(t.js(has), 'Write it after all puts the job back'); t.done(f'no testimony {size[0]}')

WORDS = re.compile(r'\bletters?\b', re.I)
HEARD = "return [...document.querySelectorAll('body *')].filter(e => e.getClientRects().length).flatMap(e => [e.getAttribute('aria-label'), e.getAttribute('placeholder'), e.getAttribute('title')]).filter(Boolean).concat(document.body.innerText.split('\\n')).filter(s => /\\bletters?\\b/i.test(s) && !/CTFH/.test(s)).slice(0, 5)"      # (CTFH: a teammate's own message in the practice data)
@test
def never_letter(p):
    for who, size in [(w, s) for w in ('KV', 'KR', 'NT', 'LR') for s in (LAPTOP, PHONE)]:
        t = Practice(p, who, size); found = {}
        look = lambda at: found.update({at: x} if (x := t.js(HEARD)) else {})
        look('next up')
        jobs = t.js("return M.nextUp().map(j => [j.id, j.bill])")[:6]
        for i, bill in jobs: t.go('next-up', i, 500); look(f'job {bill}'); t.go('bill', bill, 700); look(f'bill {bill}')
        for leaf in ('team', 'approvals', 'help'): t.pg.evaluate('a => window.__nextup.APP.leaf(a)', leaf); t.pg.wait_for_timeout(600); look(leaf); t.pg.evaluate('() => window.__nextup.APP.close(true)')
        ok(not found, f'{who} {size[0]}: no screen says "letter"', found); t.done(f'words {who} {size[0]}')

# ---------- the live path ----------
def mine(t): return t.pg.evaluate("window.__nextup.M.mine(window.__nextup.M.me()).flatMap(j => [j, ...(j.more||[])]).map(j => ({id:j.id, kind:j.kind, bill:j.bill, again:!!j.again, ids:j.ids.length, title:window.__nextup.M.kind(j).title}))")
def asked(rec, b, when, answer='asked'):
    code = 'HOU'; chair = next(m for m in rec.data['committee_members'] if m['committee'] == code and m['role'] == 'chair')
    rec.data.setdefault('legislator_notes', []).append({'id': str(uuid.uuid4()), 'legislator_id': chair['legislator_id'], 'bill_id': b['id'], 'advocate_id': rec.me['id'], 'body': 'Asked for a hearing', 'answer': answer, 'committee': code, 'created_at': when})
def about(l): return [x for x in l if x['bill'] == 'HB 1732']

@test
def own_testimony(p):
    def setup(rec):
        quiet(rec); b = fresh(rec); kr = by(rec, 'KR'); lead(rec, b, kr['id']); draft(rec, b, hearing(rec, b), 'review', submitted_by=kr['id'], submitted_at=after(hours=-2)); return b
    for who, want in (('nate@example.test', True),):
        t = Page(p, setup=setup, email=who); l = mine(t); ok([x['kind'] for x in l] == ['approve'] and l[0]['title'].startswith('Approve '), 'live: the approver’s own testimony goes to an admin, until the database allows the second lookers', l); t.done('own testimony')

@test
def no_lead(p):
    def setup(rec):
        quiet(rec); b = fresh(rec); lead(rec, b); hearing(rec, b); hearing(rec, b, days=8, committee='FIN'); rec.me.update(is_admin=False, can_approve=True); return b
    t = Page(p, setup=setup); b = t.x; l = [x for x in mine(t) if x['bill'].replace(' ', '') == b['bill_number']]; ok([x['kind'] for x in l] == ['assign'] and l[0]['title'] == 'Choose who leads it', 'live: testimony to write with no lead is one "Choose who leads it", for whoever approves', l); t.done('no lead')

@test
def no_testimony_live(p):
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); hearing(rec, b, days=2); return b
    t = Page(p, setup=setup); t.press('#v-next-up .open [data-do=nt-open]', 500); t.press('#v-next-up .open [data-do=nt-save]', 1800)
    w = [x for x in t.rec.writes if 'bill_messages' in str(x)]; ok(len(w) == 1 and 'No testimony this time: HLT, ' in str(w[0]), 'live: one message is written on the bill', t.rec.writes[-2:]); ok(not mine(t), 'live: the job is gone', mine(t))
    t.press('#v-next-up [data-do=undo]:visible, #undo [data-do=undo]', 1800); ok([x['kind'] for x in mine(t)] == ['write'], 'live: Undo takes the message back and the job returns', mine(t)); t.done('no testimony live')

@test
def one_line(p):
    def setup(rec):
        quiet(rec); rec.data['session_calendar'] = [c for c in rec.data['session_calendar'] if c['session_year'] != 2027]
        l = [next(b for b in rec.data['bills'] if b['bill_number'] == n and b.get('tracked')) for n in ('HB1732', 'HB2444')]
        for b in l: b['position'] = 'support'; lead(rec, b, rec.me['id'])
        return l
    t = Page(p, setup=setup, march=True); l = mine(t); s = t.text(); ok(len(l) == 2 and s and t.text('#v-next-up .nx-count').startswith('1'), 'live: two asks of one chair with one last day are one line', [l, s[:200]])
    ok(re.search(r'Ask Chairs? .+ for a hearing', s) and t.pg.locator('#v-next-up .open .nx-mates button').count() == 1, 'live: it names the chair, and the other bill stands under it', s[:300]); t.shot('one-line'); t.done('one line')

@test
def comes_back(p):
    def setup(answer, when):
        def f(rec):
            quiet(rec); rec.data['session_calendar'] = [c for c in rec.data['session_calendar'] if c['session_year'] != 2027]
            b = next(b for b in rec.data['bills'] if b['bill_number'] == 'HB1732' and b.get('tracked')); b['position'] = 'support'; lead(rec, b, rec.me['id']); asked(rec, b, when, answer); return b
        return f
    day = lambda d: datetime.datetime(2026, 3, d, 19, 0)
    for answer in ('asked', 'left_message', 'will_schedule', 'said_no'):
        t = Page(p, setup=setup(answer, '2026-03-02T19:00:00Z'), on=day(16)); ok(not about(mine(t)), f'{answer}: asked, and quiet a week before the last day', about(mine(t))); t.b.close()
        t = Page(p, setup=setup(answer, '2026-03-02T19:00:00Z'), on=day(19)); l = about(mine(t))
        if answer == 'said_no': ok(not l, 'a refusal never comes back', l)
        else: ok(len(l) == 1 and l[0]['again'] and l[0]['title'].endswith(' again'), f'{answer}: two working days before, it comes back', l)
        t.b.close()
    t = Page(p, setup=setup('asked', '2026-03-19T18:00:00Z'), on=day(20)); ok(not about(mine(t)), 'asked again, it has ended: it comes back once', about(mine(t))); t.done('comes back')

@test
def vote_next_morning(p):
    def setup(hours):
        def f(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); hearing(rec, b, days=hours / 24, committee=b['committee']); return b
        return f
    at = datetime.datetime(2026, 3, 17, 0, 0)      # Monday 16 March, 2 PM in Hawaiʻi
    votes = lambda t: t.pg.evaluate("n => window.__nextup.M.state().jobs.filter(j => !j.done && j.kind === 'vote' && j.b.raw.bill_number === n).map(j => window.__nextup.M.kind(j).title)", t.x['bill_number'])
    t = Page(p, setup=setup(-4), on=at); ok(not votes(t), 'no vote is asked for on the day of the hearing', votes(t)); t.b.close()
    t = Page(p, setup=setup(-28), on=at); b = t.pg.evaluate("n => { const b = window.__nextup.M.bills().find(x => x.raw.bill_number === n); return [window.__nextup.M.stands(b), b.code]; }", t.x['bill_number']); ok(len(votes(t)) == 1 and votes(t)[0].endswith('for a vote'), 'the next working morning it is asked for', [votes(t), b]); t.done('vote')

@test
def after_a_week(p):
    def setup(rec):
        quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b, days=-9); draft(rec, b, h, 'approved', submitted_by=rec.me['id'], approved_by=by(rec, 'KR')['id'])
        h2 = hearing(rec, b, days=-3, committee='FIN'); draft(rec, b, h2, 'review', submitted_by=rec.me['id'], submitted_at=after(days=-4)); return b
    t = Page(p, setup=setup); b = t.x; ok(not mine(t), 'after a week the question is on nobody’s list, and testimony never approved has left it', mine(t))
    t.pg.evaluate('n => window.__nextup.APP.open("bill", n)', b['bill_number'].replace('HB', 'HB ')); t.pg.wait_for_timeout(1500); s = t.text('#v-bill'); t.shot('unsaid')
    ok('Nobody has said whether our testimony went in' in s and t.pg.locator('#v-bill .bp-unsaid button').count() == 2, 'the bill says so, with both answers', s[:500])
    ok('No testimony went in for this hearing' in s, 'and says that the other hearing began without any', s[:900])
    t.press('#v-bill .bp-unsaid [data-do=finish]', 1600); c = t.rec.rpc_calls('testimony_transition'); ok(len(c) == 1 and c[0]['body'].get('p_action') == 'file', 'Yes, it went in marks it filed', c); t.done('after a week')

with sync_playwright() as p:
    for name, f in T.items():
        if ONLY and name not in ONLY.split(','): continue
        print('--', name, flush=True)
        try: f(p)
        except Exception as e: ok(False, f'{name} ran to the end', repr(e))
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
