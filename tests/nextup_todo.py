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
def approver_own(p):
    """the approver's own testimony, a day before its deadline: Jess and Jaylen each press Approve or ask for a change, and it is done, not refused; a teammate's is still refused them that early (migration 212)"""
    def sent(who):
        t = Practice(p, 'KR'); t.go('next-up', 'dd10'); t.press('#v-next-up .open [data-do=finish]', 1500)
        t.pg.goto('about:blank'); t.pg.goto(f'{BASE}/nextup.html?demo=1&as={who}', wait_until='load', timeout=30000); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=30000); t.pg.wait_for_timeout(900)
        left = t.js("const j = M.anyJob('dd10'); return j && j.kind === 'approve' && j.d.submitted_by !== M.meId() ? (new Date(j.h.testimony_deadline) - Date.now()) / 36e5 : null"); ok(left and left > 6, f'{who}: it waits for them, more than six hours ahead', left); return t
    row = "const {S} = await import('/staff6/data.js'); const d = Object.values(S.drafts).flat().find(x => x.id === 'dd10'); return [d.status, d.approved_by === S.me.id, d.review_note]"
    get = lambda t: t.pg.evaluate('async () => { ' + row + ' }')
    for who in ('JN', 'JS'):
        t = sent(who); t.go('next-up', 'dd10'); t.press('#v-next-up .open [data-do=main]', 1500); g = get(t); ok(g[0] in ('second_review', 'approved') and g[1], f'{who}: Approve is done', [g, t.text('#undo'), t.text()[:300]]); t.done(f'{who} approves')
        t = sent(who); t.go('next-up', 'dd10'); t.press('#v-next-up .open [data-do=nx-change], #v-next-up .open button.second', 500); t.pg.locator('#v-next-up .open textarea').fill('Shorter, please'); t.press('#v-next-up .open .btn.main', 1500); g = get(t); ok(g[0] == 'draft' and g[2] == 'Shorter, please', f'{who}: a change is asked for', g); t.done(f'{who} asks for a change')
        t = Practice(p, who); r = t.pg.evaluate("""async () => { const { S, demoTransition } = await import('/staff6/data.js'), kv = S.advocates.find(a => a.initials === 'KV'), d = { ...Object.values(S.drafts).flat().find(x => x.id === 'dd10'), status: 'review', submitted_by: kv.id }; try { demoTransition(d, 'approve'); return 'approved'; } catch (e) { return e.message; } }"""); ok('6 hours before' in r, f"{who}: a teammate's is still refused that early", r); t.done(f'{who} and a teammate')

@test
def no_testimony(p):
    for size in (LAPTOP, PHONE):
        t = Practice(p, 'KR', size); j = t.js("const j = M.state().jobs.find(j => !j.done && j.kind === 'write' && j.ids.includes(M.meId())); return j && {id:j.id, bill:j.bill, row:j.h.id}")
        t.go('next-up', j['id']); t.press('#v-next-up .open [data-do=nt-open]', 500); t.pg.fill('#v-next-up .nx-why', 'The bill is being redrafted'); t.shot(f'none-{size[0]}'); t.press('#v-next-up .open [data-do=nt-save]', 1800)
        msg = t.js(f"return M.talk({j['bill']!r}).map(m => m.text)"); ok(msg and re.match(r'No testimony this time: \S+, \w{3} \d+ \w+ [\d:]+ [AP]M\. The bill is being redrafted$', msg[-1]), 'it is a message on the bill in the fixed words', msg)
        has = f"return M.state().jobs.some(x => !x.done && x.id === {j['id']!r})"; ok(not t.js(has), 'the job leaves the list')
        t.press('#v-next-up [data-do=undo]:visible, #undo [data-do=undo]', 1800); ok(t.js(has), 'Undo puts it back')
        t.go('bill', j['bill']); t.press('#v-bill [data-do=nt-open]', 500); t.press('#v-bill [data-do=nt-save]', 1500); ok('No testimony this time.' in t.text('#v-bill') and not t.js(has), 'said on the bill beside the hearing'); t.shot(f'none-bill-{size[0]}')
        t.press('#v-bill [data-do=nt-back]', 1500); ok(t.js(has), 'Write it after all puts the job back'); t.done(f'no testimony {size[0]}')

@test
def no_testimony_lead_only(p):
    """only whoever leads the bill decides that there will be none (Nate, 24 Dec): no button for anybody else, an admin included, and the action refuses it"""
    find = "const j = M.state().jobs.find(j => !j.done && j.kind === 'write' && j.h && j.b.leads.length === 1 && j.b.leads[0] === 'Kris'); return j && {id:j.id, bill:j.bill, row:j.h.id}"
    for who in ('NT', 'KV'):
        t = Practice(p, who); j = t.js(find); ok(j, f'{who}: a bill Kris leads has testimony to write'); t.go('bill', j['bill']); ok(t.text('#v-bill') and t.pg.locator('#v-bill [data-do=nt-open]').count() == 0, f'{who}: no such button on a bill Kris leads')
        t.shot(f'lead-only-{who}')
        said = t.pg.evaluate("([n, r]) => import('/nextup/act.js').then(a => a.noTestimony(n, r, '')).then(() => 'done', e => e.message)", [j['bill'], j['row']]); ok('only the person who leads it can decide this. Kris leads' in said, f'{who}: the action refuses it and says who leads', said)
        ok(t.js(f"return !M.talk({j['bill']!r}).some(m => /^No testimony this time/.test(m.text)) && M.state().jobs.some(x => !x.done && x.id === {j['id']!r})"), f'{who}: nothing was written, the job stands'); t.done(f'lead only {who}')
    t = Practice(p, 'KR'); j = t.js(find); t.go('bill', j['bill']); ok(t.pg.locator('#v-bill [data-do=nt-open]').count() >= 1, 'Kris, who leads it, has the button'); t.done('lead only KR')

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
    t = Page(p, setup=setup); l = mine(t); j = t.pg.evaluate("() => { const M = window.__nextup.M; return M.state().jobs.filter(j => j.kind === 'approve').map(j => ({ may: M.may(j), has: M.has(j), who: j.ids.map(M.nameOfId || String) })); }")
    ok(not l and len(j) == 1 and j[0]['may'] and not j[0]['has'], 'live: the approver’s own testimony is on the second lookers’ list, not on an admin’s, who may still approve it (migration 212)', [l, j]); t.done('own testimony')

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
def no_testimony_lead_only_live(p):
    """live: the lead has it; somebody who took the lead a moment ago is noticed, and nothing is written"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); hearing(rec, b, days=2); return b
    t = Page(p, setup=setup); b = t.x; t.press('#v-next-up .open [data-do=nt-open]', 500); lead(t.rec, b, by(t.rec, 'KV')['id']); t.press('#v-next-up .open [data-do=nt-save]', 1800)
    ok(not [x for x in t.rec.writes if 'bill_messages' in str(x)], 'live: the lead moved meanwhile, so no message is written', t.rec.writes[-2:]); ok('Kevin took the lead' in t.pg.inner_text('body'), 'live: and it says who leads now', ' '.join(t.pg.inner_text('body').split())[:300]); t.b.close()
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); draft(rec, b, hearing(rec, b, days=2), submitted_by=rec.me['id']); return b
    t = Page(p, setup=setup); l = mine(t); ok([x['kind'] for x in l] == ['write'] and 'Write the testimony' in t.text('#v-next-up .open'), 'live: testimony that is mine to write on a bill Kevin leads is open', l); ok(t.pg.locator('#v-next-up [data-do=nt-open]').count() == 0, 'live: and its job does not offer "No testimony this time"')
    lead(t.rec, t.x, t.rec.me['id']); t.pg.reload(); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'"); t.pg.wait_for_timeout(1200); ok(t.pg.locator('#v-next-up .open [data-do=nt-open]').count() == 1, 'live: the same job offers it once I lead the bill'); t.done('lead only live')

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

# ---------- found by the readers of 23 Dec ----------
OPEN = "n => window.__nextup.M.state().jobs.filter(j => !j.done && j.b.raw.bill_number === n).map(j => j.kind)"
@test
def past_hides_nothing(p):
    """testimony for a hearing that is over must not hide that the bill needs its next hearing, or its vote"""
    def ask(status):
        def f(rec):
            quiet(rec); rec.data['session_calendar'] = [c for c in rec.data['session_calendar'] if c['session_year'] != 2027]
            b = next(b for b in rec.data['bills'] if b['bill_number'] == 'HB1732' and b.get('tracked')); b['position'] = 'support'; lead(rec, b, rec.me['id'])
            h = {**hearing(rec, b, committee='HSH'), 'scheduled_at': '2026-03-18T19:00:00Z', 'testimony_deadline': '2026-03-17T19:00:00Z'}; rec.data['hearings'][-1] = h; draft(rec, b, h, status, submitted_by=rec.me['id'], submitted_at='2026-03-16T19:00:00Z'); return b
        return f
    for status in ('draft', 'review', 'approved', 'filed'):
        t = Page(p, setup=ask(status), on=datetime.datetime(2026, 3, 19, 19, 0)); l = t.pg.evaluate(OPEN, 'HB1732'); ok('ask' in l, f'an old hearing, testimony {status}: the next chair is still asked', l); t.b.close()
    def vote(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b, days=-28 / 24, committee=b['committee']); draft(rec, b, h, 'approved', submitted_by=rec.me['id'], submitted_at=after(days=-3)); return b
    t = Page(p, setup=vote, on=datetime.datetime(2026, 3, 17, 0, 0)); l = t.pg.evaluate(OPEN, t.x['bill_number']); ok('vote' in l and 'check' in l, 'approved and not answered: the vote is asked for beside "Did it go in?"', l); t.done('past hides nothing')

@test
def only_leads(p):
    """somebody who helps a coalition gets no job from its bills; with no lead, whoever approves chooses one"""
    for led in (True, False):
        def setup(rec, led=led):
            quiet(rec); plain(rec); b = fresh(rec); lead(rec, b, *([by(rec, 'KV')['id']] if led else [])); hearing(rec, b, days=2); c = rec.data['campaigns'][0]['id']; rec.data['bill_campaigns'].append({'bill_id': b['id'], 'campaign_id': c}); rec.me['prefs'] = {**(rec.me.get('prefs') or {}), 'coalitions': [c]}; return b
        t = Page(p, setup=setup); l = t.pg.evaluate("n => window.__nextup.M.state().jobs.filter(j => !j.done && j.b.raw.bill_number === n).map(j => [j.kind, j.ids.map(window.__nextup.M.nameOfId)])", t.x['bill_number'])
        ok(l == ([['write', ['Kevin']]] if led else [['assign', ['Kris']]]) and not mine(t), f"a helper of its coalition, {'with' if led else 'without'} a lead: nothing for the helper", l); t.done('only leads')

@test
def no_clock_on_did_it_go_in(p):
    def base(rec, days): b = fresh(rec); kv = by(rec, 'KV')['id']; lead(rec, b, rec.me['id'], kv); h = hearing(rec, b, days=days); draft(rec, b, h, 'approved', submitted_by=kv, submitted_at=after(days=days - 2)); return b
    def two(rec): quiet(rec); b = base(rec, -1); c = fresh(rec, 1); lead(rec, c, rec.me['id']); hearing(rec, c, days=2); return b
    t = Page(p, setup=two); s = t.text('#v-next-up .others'); ok('Heard ' in s and 'By ' not in s, 'with a teammate to say if it went in: when it was heard, and no deadline', s); t.done('no clock')
    def march(rec): quiet(rec); rec.data['session_calendar'] = [c for c in rec.data['session_calendar'] if c['session_year'] != 2027]; b = base(rec, -0.2); b['position'] = 'oppose'; return b      # a bill we oppose: no chair is asked, so this is its one job
    t = Page(p, setup=march, on=datetime.datetime(2026, 3, 19, 20, 0)); n = f"HB {int(t.x['bill_number'][2:])}"; t.pg.evaluate('n => window.__nextup.APP.leaf("bill", n)', n); t.pg.wait_for_timeout(700); s = t.text('#leaf'); ok(re.search(r'Kevin has to say if it was filed Heard \S+ [AP]M today', s), 'the bill says when it was heard', s[:400])
    t.pg.evaluate("() => window.__nextup.APP.close(true)"); t.pg.wait_for_timeout(500); t.pg.evaluate("() => { location.hash = '#bills'; }"); t.pg.wait_for_timeout(900); seen = ''
    for by_ in ('lead', 'issue', 'dates'): t.pg.evaluate("a => document.querySelector(`#v-bills .pick [data-a=\"${a}\"]`)?.click()", by_); t.pg.wait_for_timeout(400); seen += ' ' + t.text('#v-bills')
    w = t.pg.evaluate("n => { const M = window.__nextup.M; return M.byWords(M.jobsFor(n).find(j => j.kind === 'check')); }", n); ok(w.startswith('heard ') and 'was filed by' not in seen, 'and Bills gives it no deadline, however it is sorted', w); t.done('no clock in session')

@test
def not_filed_is_remembered(p):
    """"it did not go in" is a line on the bill: weeks later, under many newer lines, the bill still knows it"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b, days=-9); draft(rec, b, h, 'approved', submitted_by=rec.me['id'], approved_by=by(rec, 'KR')['id']); return b
    t = Page(p, setup=setup); b = t.x; n = b['bill_number'].replace('HB', 'HB '); go = lambda: (t.pg.evaluate('n => window.__nextup.APP.open("bill", n)', n), t.pg.wait_for_timeout(1300))
    go(); t.press('#v-bill .bp-unsaid button >> nth=1', 1600); l = [a for a in t.rec.data['activity_log'] if str(a.get('title', '')).startswith('Testimony not filed for')]; ok(len(l) == 1, 'No is written on the bill', l)
    l[0].update(occurred_at=after(days=-0.4), source='team'); t.rec.data['activity_log'].extend({**l[0], 'id': str(uuid.uuid4()), 'title': f'Note {i}', 'type': 'note', 'occurred_at': after(minutes=-i)} for i in range(40))
    t.rec.data['activity_log'] = [a for a in t.rec.data['activity_log']]; t.pg.reload(); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'"); t.pg.evaluate("import('/staff6/data.js').then(m => { m.S.feed = []; m.S.recentEvents = []; window.__nextup.M.refresh('fetched'); })"); t.pg.wait_for_timeout(600); go(); s = t.text('#v-bill')
    ok('Nobody has said whether' not in s and 'No testimony went in for this hearing' in s, 'and it is still known when the newest lines no longer hold it', s[:600]); t.done('remembered')

@test
def moved_or_posted_twice(p):
    """filed for a hearing that was then moved, or for a meeting posted twice: the bill never says that none went in"""
    for how in ('moved', 'twice'):
        def setup(rec, how=how):
            quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); rec.data['testimony_drafts'][:] = [d for d in rec.data['testimony_drafts'] if d['bill_id'] != b['id']]; h1 = hearing(rec, b, days=-2); h2 = hearing(rec, b, days=-1)
            if how == 'moved': h1['status'] = 'cancelled'; mineh = h1
            else: h1['scheduled_at'] = h2['scheduled_at']; mineh = h2
            draft(rec, b, mineh, 'filed', submitted_by=rec.me['id'], filed_by=rec.me['id'], filed_at=after(days=-3)); return b
        t = Page(p, setup=setup); l = t.pg.evaluate("n => window.__nextup.M.wentWithout(window.__nextup.M.bills().find(b => b.raw.bill_number === n).number).filter(x => x.code === 'HLT' && x.at > window.__nextup.M.now() - 72).length", t.x['bill_number']); ok(l == 0, f'{how}: nothing says that no testimony went in', l); t.done(how)

@test
def taken_back_reaches_everyone(p):
    """a teammate says "No testimony this time" and takes it back while this page stays open"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); hearing(rec, b, days=2); rec.data['testimony_drafts'][:] = [d for d in rec.data['testimony_drafts'] if d['bill_id'] != b['id']]; return b
    t = Page(p, setup=setup); b = t.x; ok([x['kind'] for x in mine(t)] == ['write'], 'the testimony is there to write', mine(t)); look = lambda: (t.pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"), t.pg.wait_for_timeout(1500))
    soon = lambda s: ISO(datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None) + datetime.timedelta(seconds=s))      # by the clock on the wall: this file may have been running for minutes
    body = t.pg.evaluate("n => import('/nextup/build.js').then(m => { const j = window.__nextup.M.state().jobs.find(j => j.b.raw.bill_number === n); return `${m.NONE}: ${m.spotSay(j.h)}.`; })", b['bill_number'])
    m = {'id': str(uuid.uuid4()), 'bill_id': b['id'], 'advocate_id': by(t.rec, 'KV')['id'], 'body': body, 'created_at': soon(30), 'deleted_at': None, 'edited_at': None}; t.rec.data.setdefault('bill_messages', []).append(m)
    look(); ok(not mine(t), 'said by a teammate: it leaves the list here', mine(t)); m['deleted_at'] = soon(40); look(); ok([x['kind'] for x in mine(t)] == ['write'], 'taken back: it is here again', mine(t)); t.done('taken back')

@test
def new_bills_say_when(p):
    """the bills nobody has sorted say when the first of them is heard, though the tracker loads no hearings for them"""
    was = RPC['triage_queue']; i = str(uuid.uuid4())
    try:
        RPC['triage_queue'] = lambda body, rec: [{'id': i, 'bill_number': 'HB9001', 'chamber': 'house', 'title': 'RELATING TO HEALTH.', 'description': 'Health.', 'introduced_at': None, 'companions': [], 'matches': ['health'], 'lookalike': None}]
        def setup(rec): quiet(rec); rec.data['session_calendar'] = [c for c in rec.data['session_calendar'] if c['session_year'] != 2027]; hearing(rec, {'id': i}, days=2)
        t = Page(p, setup=setup, on=datetime.datetime(2026, 3, 16, 19, 0)); rec_h = t.rec.data['hearings'][-1]; rec_h['scheduled_at'] = '2026-03-18T19:00:00Z'; t.pg.reload(); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'"); t.pg.wait_for_timeout(1800); s = t.text('#v-next-up .foot'); ok('1 new bill to sort' in s and 'first hearing Wed 18 March' in s, 'the date of the first hearing stands beside them', s); t.done('new bills')
    finally: RPC['triage_queue'] = was

JOB = "([k, n]) => { const j = window.__nextup.M.state().jobs.find(j => !j.done && j.kind === k && j.bill === n); window.__nextup.APP.go('next-up', j.id); }"
@test
def chosen_in_time(p):
    """a side, or a lead, for a hearing that is posted is chosen in time for the testimony to be written and approved"""
    t = Practice(p, 'KR'); t.pg.evaluate(JOB, ['position', 'HB 1965']); t.pg.wait_for_timeout(900); s = t.text('#v-next-up .open'); ok('Choose by 4:00 PM today' in s and 'The Capitol’s deadline is 1:00 PM tomorrow' in s, 'a side: by this afternoon, and the Capitol tomorrow', s[:240]); t.done('side')
    t = Practice(p, 'KR'); t.pg.evaluate(JOB, ['assign', 'HB 2444']); t.pg.wait_for_timeout(900); s = t.text('#v-next-up .open'); ok('Choose by' in s and 'Send it by' not in s, 'a lead: chosen, not sent', s[:240]); t.done('lead')

@test
def nothing_here_says_where(p):
    """practice: somebody with nothing to do that morning is shown whose day is busy, one press away; the words stand clear of the clock (R-441)"""
    for size in (LAPTOP, (1280, 720), PHONE, (360, 640), (768, 1024)):
        t = Practice(p, 'NT', size); s = t.text('#v-next-up .nx-try'); ok(re.search(r'See Kris’s day', s) and re.search(r'Kris has the most to do: \d+ jobs\.', s), f'{size[0]}: it says who has the most to do', s or t.text()[:200])
        r = t.js("const q = s => document.querySelector('#v-next-up .open ' + s).getBoundingClientRect(), a = q('.nx-try'), c = q('.dawn svg'), o = document.querySelector('#v-next-up .open').getBoundingClientRect(); return { words: Math.round(a.bottom), clock: Math.round(c.top), seen: Math.round(o.bottom - c.top), wide: document.documentElement.scrollWidth - innerWidth }")
        ok(r['words'] <= r['clock'] and r['seen'] > 60 and r['wide'] <= 0, f'{size[0]}x{size[1]}: the words stand above the clock, and the clock is seen', r); t.shot(f'elsewhere-{size[0]}')
        if size == PHONE: t.press('#v-next-up .nx-try a', 2500); ok('as=KR' in t.pg.url and re.search(r'\d+ ?with you', t.text()), 'pressed: Kris’s day, with its jobs', t.text()[:160])
        t.done(f'nothing here {size[0]}')
    t = Practice(p, 'KR'); ok(t.pg.locator('#v-next-up .nx-try').count() == 0, 'somebody with jobs is not sent away'); t.b.close()

@test
def nothing_cut_or_covered(p):
    for w, h in ((1440, 900), (1280, 800), (1280, 720), (1100, 800)):
        for who, kind, bill in (('KR', 'ask', 'HB 1991'), ('KR', 'write', 'HB 1839'), ('JN', 'second', 'HB 1573')):
            t = Practice(p, who, (w, h)); t.pg.evaluate(JOB, [kind, bill]); t.pg.wait_for_timeout(1000)
            r = t.js("""const o = document.querySelector('#v-next-up .open'), h = o.querySelector('h1'), b = e => e && e.getBoundingClientRect(), name = b(o.querySelector('.name')), also = b(o.querySelector('.nx-mates')), time = b(o.querySelector('.time'));
              return { cut: h.scrollWidth - h.clientWidth, under: Math.round(name.top - b(h).bottom), below: Math.round(time.top - (also || name).bottom) }""")
            ok(r['cut'] <= 1 and r['below'] >= 0, f'{w}x{h} {who} {bill}: the whole title is read, and nothing lies over the lines under it', r); t.b.close()

@test
def names_keep_their_letters(p):
    t = Practice(p, 'KR'); t.pg.evaluate("() => window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(700); s = t.text('#leaf'); ok('You: approve Kevin’s testimony' in s, 'the Team panel: a name keeps its capital', s[:500]); t.done('names')
    t = Practice(p, 'KV'); s = t.js("const j = M.state().jobs.find(j => !j.done && j.kind === 'approve' && j.d.submitted_by === M.meId()); return import('/nextup/act.js').then(A => A.nudgeSays(j))"); ok('please approve my testimony' in s, 'a nudge about your own testimony says whose it is', s); t.done('nudge')

@test
def said_once(p):
    """with nothing of your own to do, a teammate's late testimony is the large field, and the margin does not say it again"""
    for size in (LAPTOP, PHONE):
        t = Practice(p, 'LR', size); s = t.text(); ok('Patti has it' in s and s.count('30 minutes left') == 1, f'{size[0]}: Patti’s late testimony is said once', s[:300]); t.done(f'said once {size[0]}')

@test
def members_open(p):
    """a line about where members stand opens on somebody who can be filled in, also when the first two are known"""
    t = Practice(p, 'KV'); key = t.js("""const d = M.deciders('SB 3076'), g = d.groups[0], S = M.state().stances; g.members.slice(0, 2).forEach(m => { S['SB 3076|' + m.id] = { v: 1 }; }); return 'SB 3076|' + g.code""")
    t.pg.evaluate("k => { window.__nextup.APP.leaf('other'); }", key); t.pg.wait_for_timeout(700); t.pg.evaluate("k => window.__nextup.APP.verbs['other-open']('members', k)", key); t.pg.wait_for_timeout(1300)
    r = t.js("const f = document.activeElement; return [f.dataset.do || f.tagName, f.dataset.a || '']"); ok(r[0] in ('stance', 'pnstand'), 'the keyboard stands on a member to fill in', r); t.done('members')

with sync_playwright() as p:
    for name, f in T.items():
        if ONLY and name not in ONLY.split(','): continue
        print('--', name, flush=True)
        try: f(p)
        except Exception as e: ok(False, f'{name} ran to the end', repr(e))
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
