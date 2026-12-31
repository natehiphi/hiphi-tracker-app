# The new to-do list (R-439): seven kinds of job, whose list each is on and who may do it, when one appears, comes back and ends.
# The practice copy on its Monday 16 March 2026 (?demo=1&as=..), and the live code path against the fake database (helpers from nextup2_live.py).
#   python3 tests/nextup2_todo.py [base] [--only=name,name] [--shots=folder]     base defaults to http://127.0.0.1:8833
import sys, pathlib, datetime, re, uuid
import fake_supa
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
exec((HERE / 'nextup2_live.py').read_text().split('\nPAIR = ')[0])      # Page, ok, and the helpers that build a day; its tests are not run
T = {}
def test(f): T[f.__name__] = f; return f
LAPTOP, PHONE = (1440, 900), (390, 844)

class Practice:
    def __init__(self, p, who, size=LAPTOP):
        self.b = p.chromium.launch(); w, h = size; c = self.b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); self.pg = c.new_page(); self.pg.set_default_timeout(6000); self.errs = []
        self.pg.on('console', lambda m: self.errs.append(m.text) if m.type == 'error' else None); self.pg.on('pageerror', lambda e: self.errs.append(str(e)))
        self.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}', wait_until='load', timeout=30000); self.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=30000); self.pg.wait_for_timeout(900)
    def js(self, code): return self.pg.evaluate('() => { const M = window.__nextup.M, APP = window.__nextup.APP; ' + code + ' }')
    def text(self, s='#v-next-up'): return ' '.join(self.pg.inner_text(s).split()) if self.pg.locator(s).count() else ''
    def press(self, s, wait=900): self.pg.locator(s).first.click(); self.pg.wait_for_timeout(wait)
    def go(self, view, arg=None, wait=900): self.pg.evaluate('([v,a]) => window.__nextup.APP.go(v,a)' if view == 'next-up' else '([v,a]) => window.__nextup.APP.open(v,a)', [view, arg]); self.pg.wait_for_timeout(wait)
    def shot(self, name):
        if SHOTS: self.pg.screenshot(path=f'{SHOTS}/{name}.png')
    def done(self, tag): ok(not self.errs, f'{tag}: no script error', ' | '.join(self.errs[:3])); self.b.close()

TITLES = re.compile(r'^(Write the testimony|Fix it and send it back|Approve (.+’s|your|the) testimony|Give the second approval|File the testimony|Did it go in\?|Ask (the chair|Chairs? .+?) (for a (hearing|vote)|again)|Choose our (side|position)|Choose who leads it)$')
MINE = "return M.mine(M.me()).flatMap(j => [j, ...(j.more||[])]).map(j => ({kind:j.kind, title:M.kind(j).title, bill:j.bill, mon:j.b.position==='m', lead:j.b.leadIds.includes(M.meId()), ids:j.ids.includes(M.meId()), writer:j.d?.submitted_by===M.meId(), today:M.isToday(j), later:!!j.later}))"

@test
def kinds(p):
    for who in ('KV', 'KR', 'NT', 'JN', 'LR'):
        t = Practice(p, who); l = t.js(MINE); print('   ', who, [(x['kind'], x['bill']) for x in l])
        ok(all(TITLES.match(x['title']) for x in l), f'{who}: every job carries one of the seven titles', [x['title'] for x in l if not TITLES.match(x['title'])])
        ok(all(x['ids'] and not x['mon'] and x['kind'] != 'no' for x in l), f'{who}: nothing that is not theirs, nothing on a monitored bill, no "Tell the team"', l)
        ok(all(x['lead'] for x in l if x['kind'] in ('ask', 'vote')) or who in ('NT', 'KR'), f'{who}: an ask is its lead’s', l)
        ok(not [x for x in l if x['kind'] == 'second' and x['writer']], f'{who}: never a second look at your own')
        t.pg.evaluate("() => { location.hash = '#next-up/all'; }"); t.pg.wait_for_timeout(700); s = t.text('#v-next-up-all h1'); n = t.pg.evaluate("async () => (await import('/nextup2/count.js')).withYou().length"); ok(s.startswith(f'{n} with you' if n else 'Nothing is with you'), f'{who}: "with you" counts the list behind it', [n, s]); t.done(who)

@test
def nobody_left_out(p):
    t = Practice(p, 'NT'); bad = t.js("return M.state().jobs.filter(j => !j.done && !j.old && !j.ids.length).map(j => [j.kind, j.bill])"); ok(not bad, 'every open job with a date is on somebody’s list', bad)
    ok(t.js("return M.state().jobs.filter(j => !j.done && j.kind === 'second').every(j => !j.ids.includes(j.d.submitted_by) || j.may.length === 1)"), 'the writer has no second look while somebody else can')
    ok(t.js("return M.tellTeam().every(j => j.kind === 'no') && M.state().jobs.every(j => j.kind !== 'no')"), '"Tell the team" is kept apart from the jobs'); t.done('nobody left out')

@test
def later_and_lines(p):
    for who, size in [(w, s) for w in ('KV', 'KR', 'NT') for s in (LAPTOP, PHONE)]:
        t = Practice(p, who, size); shown = t.pg.evaluate("() => [...document.querySelectorAll('#v-next-up .nx-one [data-k^=\"job:\"], #v-next-up .nx-side [data-j]')].map(e => e.dataset.j || e.dataset.k.slice(4))")
        l = t.js("return M.nextUp().map(j => j.id)"); ok(len(shown) <= 3, f'{who} {size[0]}: one job, and at most two after it', shown); t.shot(f'{who}-{size[0]}')
        said = t.text('#v-next-up .nx-all'); today = t.pg.evaluate("async () => { const C = await import('/nextup2/count.js'); return [C.withYou().length, C.today().length]; }")
        ok(said == 'All with you' if not today[0] else re.search(r'(\d+) with you', said).group(1) == str(today[0]) and ('none due today' in said if not today[1] else 'due today' in said), f'{who} {size[0]}: the line under them says how many there are, and how many today', [said, today])
        t.press('#v-next-up .nx-all', 700); n = t.pg.locator('#leaf .wy-row, #leaf li').count(); ok(n >= len(l), f'{who} {size[0]}: and it opens all of them', [n, len(l)])
        t.done(f'later {who} {size[0]}')

@test
def margin(p):
    t = Practice(p, 'NT'); t.press('#v-next-up .nx-all', 700); t.press('#leaf [data-key="wy:wait"]', 400); s = t.text('#leaf'); ok(re.search(r'waits? for Kris|With Kris to approve|testimon(y|ies) to approve', s), 'the admin reads under All with you who is waited for', s[-600:])
    ok('to ask for' not in t.text('#v-next-up .nx-side') and 'no lead' not in t.text('#v-next-up .nx-side'), 'asks and bills with no lead are not beside the job', t.text('#v-next-up .nx-side'))
    ok('Other possible action items' in s, 'Other possible action items stands there too, with no number', s[-600:]); t.done('margin')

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
        t.pg.goto('about:blank'); t.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}', wait_until='load', timeout=30000); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=30000); t.pg.wait_for_timeout(900)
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
        t.go('next-up', j['id']); soft(t.pg, 'nt-open').click(); t.pg.wait_for_timeout(500); t.pg.fill('#v-next-up .nx-why', 'The bill is being redrafted'); t.shot(f'none-{size[0]}'); t.press('#v-next-up .open [data-do=nt-save]', 1800)
        msg = t.js(f"return M.talk({j['bill']!r}).map(m => m.text)"); ok(msg and re.match(r'No testimony this time: \S+, \w{3} \d+ \w+ [\d:]+ [AP]M\. The bill is being redrafted$', msg[-1]), 'it is a message on the bill in the fixed words', msg)
        has = f"return M.state().jobs.some(x => !x.done && x.id === {j['id']!r})"; ok(not t.js(has), 'the job leaves the list')
        t.press('#v-next-up [data-do=undo]:visible, #undo [data-do=undo]', 1800); ok(t.js(has), 'Undo puts it back')
        t.pg.evaluate("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/testimony')", j['bill']); t.pg.wait_for_timeout(700); t.press('#v-bill [data-do=nt-open]', 500); t.press('#v-bill [data-do=nt-save]', 1500); ok('No testimony this time.' in t.text('#v-bill') and not t.js(has), 'said on the bill beside the hearing'); t.shot(f'none-bill-{size[0]}')
        t.press('#v-bill [data-do=nt-back]', 1500); ok(t.js(has), 'Write it after all puts the job back'); t.done(f'no testimony {size[0]}')

@test
def no_testimony_lead_only(p):
    """only whoever leads the bill decides that there will be none (Nate, 24 Dec): no button for anybody else, an admin included, and the action refuses it"""
    find = "const j = M.state().jobs.find(j => !j.done && j.kind === 'write' && j.h && j.b.leads.length === 1 && j.b.leads[0] === 'Kris'); return j && {id:j.id, bill:j.bill, row:j.h.id}"
    for who in ('NT', 'KV'):
        t = Practice(p, who); j = t.js(find); ok(j, f'{who}: a bill Kris leads has testimony to write'); t.go('bill', j['bill']); ok(t.text('#v-bill') and t.pg.locator('#v-bill [data-do=nt-open]').count() == 0, f'{who}: no such button on a bill Kris leads')
        t.shot(f'lead-only-{who}')
        said = t.pg.evaluate("([n, r]) => import('/nextup2/act.js').then(a => a.noTestimony(n, r, '')).then(() => 'done', e => e.message)", [j['bill'], j['row']]); ok('only the person who leads it can decide this. Kris leads' in said, f'{who}: the action refuses it and says who leads', said)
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

# ---------- late testimony with one approval (R-440, can.oneApproval) ----------
# The rule, against the same cases as the database's own test (backend, docs/requests/R-440/sql/test_01.js). hours: from now to the Capitol's deadline; the hearing is a day later.
RULE = r"""async () => { const { S, DB, demoTransition: go, setOneApproval } = await import('/staff6/data.js'), { can, ONE_APPROVAL_HOURS: H } = await import('/nextup2/can.js'), HR = 36e5, iso = t => new Date(t).toISOString(), out = {}; let n = 0;
  const hear = (bill, hours, more) => { const at = Date.now() + hours * HR, h = { id: `th${++n}`, bill_id: bill, committee: 'HLT', status: 'scheduled', scheduled_at: iso(at + 24 * HR), testimony_deadline: iso(at), ...more }; S.hearings.push(h); return h; };
  const draft = (bill, h) => { const d = { id: `td${++n}`, bill_id: bill, committee: 'HLT', hearing_id: h ? h.id : null, status: 'draft', submitted_by: null, approved_by: null, second_approved_at: null }; (S.drafts[bill] ??= []).push(d); return d; }, make = (hours, more) => { const bill = `tb${++n}`, h = hear(bill, hours, more); return [draft(bill, h), h]; };
  // Filing goes the way a press goes: the practice copy refuses a step that does not fit, as the database does.
  const act = async (who, d, a) => { S.me = S.advocates.find(x => x.initials === who); try { if (a === 'file') await DB.transition(d.bill_id, d.id, 'file'); else go(d, a); return d.status; } catch (e) { return `no: ${e.message}`; } };
  const once = async (d, who = 'KV', by = 'KR') => { await act(who, d, 'submit'); return act(by, d, 'approve'); };
  let [d, h] = make(H + 24); await act('KV', d, 'submit'); out.early = [await act('JN', d, 'approve'), await act('KR', d, 'approve'), await act('KV', d, 'file')]; h.testimony_deadline = iso(Date.now() + (H - 1) * HR); h.scheduled_at = iso(Date.now() + (H + 23) * HR); out.waited = [await act('KV', d, 'file'), d.second_approved_at, await act('KV', d, 'unfile')];
  [d] = make(H + .05); out.before = await once(d); [d] = make(H - .05); out.after = await once(d); out.first = d.first_for_bill; out.next = await once(draft(d.bill_id, hear(d.bill_id, H + 48))); await act('KV', d, 'file');
  [d] = make(-3); await act('KV', d, 'submit'); out.past = [await act('KV', d, 'approve'), await act('JN', d, 'approve')];
  [d] = make(2); await act('JN', d, 'submit'); out.ownLooker = await act('JN', d, 'approve'); [d] = make(2); await act('KR', d, 'submit'); out.ownApprover = [await act('KR', d, 'approve'), await act('JN', d, 'approve')];
  [d] = make(2); await act('NT', d, 'submit'); out.ownAdmin = [await act('NT', d, 'approve'), await act('NT', d, 'file'), await act('JN', d, 'approve')]; out.afterBoth = await once(draft(d.bill_id, hear(d.bill_id, H + 48)));
  [d, h] = make(-26); hear(d.bill_id, 140); out.heardAgain = await once(d); [d] = make(2, { status: 'cancelled' }); out.cancelled = await once(d); d = draft(`tb${++n}`, null); out.noHearing = await once(d);
  [d, h] = make(2); await once(d); h.testimony_deadline = iso(Date.now() + 300 * HR); h.scheduled_at = iso(Date.now() + 324 * HR); out.moved = await act('KV', d, 'file');
  can.oneApproval = false; [d] = make(2); out.off = [await once(d), await act('KV', d, 'file')]; [d] = make(-3); out.offPast = await once(d); can.oneApproval = true;
  setOneApproval(() => 0); [d] = make(2); out.zero = [await once(d)]; [d] = make(-1); out.zero.push(await once(d)); setOneApproval(() => null); [d] = make(2); out.none = await once(d);
  const { tally } = await import('/nextup2/summary.js'), t0 = Date.parse('2026-03-02T19:00:00Z'), row = { id: 'a', bill_id: 'b', hearing_id: 'h', committee: 'HLT', status: 'second_review', submitted_by: 'w', submitted_at: iso(t0), approved_by: 'k', approved_at: iso(t0 + HR) }, how = one => tally({ stops: [t0, t0 + 96 * HR], drafts: [{ ...row, one }], hearings: [{ id: 'h', scheduled_at: iso(t0 + 72 * HR), testimony_deadline: iso(t0 + 48 * HR), status: 'scheduled' }], bills: { b: { position: 's', leadIds: ['w'] } }, lists: { 0: [['a', 'second', ['j']]] }, me: 'w' }).rows.map(r => [r.how, r.phase]);
  out.week = [how(false), how(true)]; return out; }"""

@test
def one_approval_rule(p):
    """from so many hours before the deadline one approval is enough; what stays: never by whoever sent it, an own approval keeps the second look, and the bill's next testimony gets it"""
    t = Practice(p, 'KV'); r = t.pg.evaluate(RULE); no = lambda x: str(x).startswith('no: ')
    ok(no(r['early'][0]) and r['early'][1] == 'second_review' and no(r['early'][2]), 'with time: the first approval asks for a second look, and it cannot be filed yet', r['early'])
    ok(r['waited'] == ['filed', None, 'approved'], 'it waited for the second look, and the hours begin: it can be filed; taken back, it is approved', r['waited'])
    ok(r['before'] == 'second_review' and r['after'] == 'approved' and r['first'] is True, 'minutes before the hours begin two approvals, minutes after one', [r['before'], r['after'], r['first']])
    ok(r['next'] == 'second_review', 'the bill’s next testimony, with time, still gets its second look', r['next']); ok(r['afterBoth'] == 'approved', 'after one that had both approvals the next needs one, as before', r['afterBoth'])
    ok(no(r['past'][0]) and r['past'][1] == 'approved', 'past the deadline: never by the writer; one second looker is enough', r['past'])
    ok(no(r['ownLooker']) and no(r['ownApprover'][0]) and r['ownApprover'][1] == 'approved', 'whoever sent it never gives the one approval', [r['ownLooker'], r['ownApprover']])
    ok(r['ownAdmin'][0] == 'second_review' and no(r['ownAdmin'][1]) and r['ownAdmin'][2] == 'approved', 'an admin who approves their own: the second look stays, however late', r['ownAdmin'])
    ok([r['heardAgain'], r['cancelled'], r['noHearing']] == ['second_review'] * 3, 'the second look stays: heard again next week, a cancelled hearing, no hearing', [r['heardAgain'], r['cancelled'], r['noHearing']]); ok(r['moved'] == 'filed', 'approved once while late, then the hearing is moved: it stays approved', r['moved'])
    ok(r['off'][0] == 'second_review' and no(r['off'][1]) and r['offPast'] == 'second_review', 'the switch off: two approvals, always', [r['off'], r['offPast']]); ok(r['zero'] == ['second_review', 'approved'] and r['none'] == 'second_review', 'the number is one place: 0 is from the deadline on, none turns it off', [r['zero'], r['none']]); ok(r['week'] == [[['missed', 'second']], [['missed', 'file']]], 'how a week went: missed testimony that one approval was enough for was approved and not filed; otherwise it still needed a second look', r['week']); t.b.close()

ENOUGH = 'One approval is enough, because the Capitol’s deadline is within 6 hours'
def late(p, who, how, size=LAPTOP, at=''):
    t = Practice(p, who, size); t.pg.goto('about:blank'); t.pg.evaluate("() => { try { sessionStorage.clear(); } catch (e) { /* a blank page has none */ } }")
    t.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}&late={how}{at}', wait_until='load', timeout=30000); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=30000); t.pg.wait_for_timeout(900)
    t.id, t.bill = t.js("const j = M.state().jobs.find(j => !j.done && j.d && /^(approve|second|file)$/.test(j.kind) && M.bill(j.bill).raw.bill_number === 'HB1523'); return [j.id, j.bill]"); return t
ROW = "async id => { const { S } = await import('/staff6/data.js'), d = Object.values(S.drafts).flat().find(d => d.id === id), n = x => S.advocates.find(a => a.id === x)?.initials || null; return [d.status, n(d.approved_by), n(d.second_approved_by), n(d.filed_by)]; }"
def kinds_of(t, p='M.me()'): return t.js(f"return M.mine({p}).flatMap(j => [j, ...(j.more||[])]).filter(j => j.id === '{t.id}').map(j => j.kind)")

def as_(t, who):
    """the same tab, somebody else: what was done stays"""
    t.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}', wait_until='load', timeout=30000); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=30000); t.pg.wait_for_timeout(900)
PICK_ONE = """async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, j = M.state().jobs.find(j => j.bill === 'HB 1573' && j.d && !j.done);
    Object.assign(j.d, { status: 'review', approved_by: null, approved_at: null, first_for_bill: null }); S.drafts[j.d.bill_id] = [j.d];      // waiting for its first approval, two days ahead: the bill's first testimony, which otherwise needs two looks
    return [j.id, S.advocates.find(a => a.id === j.d.submitted_by).initials]; }"""
ACT = "async a => { const A = await import('/nextup2/act.js'); await window.__nextup.APP.change(() => A[a[0]](...a.slice(1))); }"
def asked_back(p, second=False):
    """Kris (or, at the second look, Jaylen) sends it back; the writer sends the fixed version. -> the page as the writer, and who wrote it"""
    t = Practice(p, 'KR'); t.id, w = t.pg.evaluate(PICK_ONE)
    if second: t.pg.evaluate(ACT, ['finish', t.id]); t.pg.wait_for_timeout(600); as_(t, 'JN')
    t.pg.evaluate(ACT, ['askChange', t.id, None, 'Add how many students this is.']); t.pg.wait_for_timeout(600); as_(t, w); return t, w

@test
def asked_once(p):
    """R-440 (Nate, 26 Dec): a chair already asked is nobody's job again, so Help does not promise it, and a finished ask keeps its time"""
    t = Practice(p, 'KV'); t.pg.evaluate("window.__nextup.APP.leaf('help', 'how:3')"); t.pg.wait_for_timeout(700); s = t.pg.locator('#leaf').text_content()
    ok('comes once' not in s and 'does not ask you to ask them again' in s, 'Help: asking again is not promised', s[:300])
    at = t.js("return M.state().jobs.filter(j => j.done && /^(ask|vote)$/.test(j.kind)).map(j => [j.bill, j.done, j.at ?? null])"); ok(at and all(x[2] for x in at), 'a finished ask says when it was asked', at); t.done('asked once')

@test
def asker_finishes(p):
    """R-440 (Nate, 26 Dec): the fixed version goes to whoever asked for the change, and their one Approve finishes it, with no second look on top"""
    for second, who, other in ((False, 'KR', 'JN'), (True, 'JN', 'KR')):
        t, w = asked_back(p, second); name = {'KR': 'Kris', 'JN': 'Jaylen'}[who]
        to = t.js(f"return M.approver(M.state().jobs.find(j => j.id === '{t.id}'))"); ok(to == name, f'{who} asked: it is sent back to {name}', to)
        t.pg.evaluate(ACT, ['finish', t.id]); t.pg.wait_for_timeout(600); as_(t, who); ok(kinds_of(t) == ['approve'], f'{who} asked: it is on their list to approve', kinds_of(t))
        ok(kinds_of(t, "'%s'" % {'KR': 'Kris', 'JN': 'Jaylen'}[other]) == [], f'{who} asked: and on nobody else’s', kinds_of(t, "'%s'" % {'KR': 'Kris', 'JN': 'Jaylen'}[other]))
        t.go('next-up', t.id); s = t.text('#v-next-up .open'); ok('You asked for a change, so your approval finishes it' in s and 'looks at it after you' not in s, f'{who} asked: before the press it says so', s[:500])
        t.press('#v-next-up .open [data-do=main]', 1500); r = t.pg.evaluate(ROW, t.id); ok(r[0] == 'approved' and r[1] == who, f'{who} asked: one press, and it is ready to file', r)
        r = t.pg.evaluate("id => import('/staff6/data.js').then(({ S }) => Object.values(S.drafts).flat().filter(d => d.status === 'approved' && d.approved_at).map(d => [d.asked_by ?? null, !!d.asked_second]))", t.id); ok(r and all(x == [None, False] for x in r), f'{who} asked: once approved, nobody is kept as having asked', r)
        t.pg.evaluate("() => window.__nextup.APP.undo(window.__nextup.M.logOf().at(-1).n)"); t.pg.wait_for_timeout(900); ok(kinds_of(t) == ['approve'], f'{who} asked: Undo puts it back on their list', kinds_of(t))
        t.done(f'asker finishes, {who}')

@test
def asker_does_not_come(p):
    """whoever else may approve can still do it, the usual way: the first testimony on a bill still gets its second look"""
    t, w = asked_back(p, True); t.pg.evaluate(ACT, ['finish', t.id]); t.pg.wait_for_timeout(600); as_(t, 'KR'); t.pg.evaluate(ACT, ['finish', t.id]); t.pg.wait_for_timeout(600); r = t.pg.evaluate(ROW, t.id)
    ok(r[:2] == ['second_review', 'KR'], 'Kris approves it while Jaylen is out: the usual two looks', r); t.done('asker does not come')

@test
def one_approval_given(p):
    """approved within the hours: it goes straight to whoever files it, Jaylen and Jess are not asked, and the page says why before and after the press"""
    for size in (LAPTOP, PHONE):
        t = late(p, 'KR', 'approve', size); t.go('next-up', t.id); s = t.text('#v-next-up .open'); ok('The first testimony on this bill. Your approval is enough, because the Capitol’s deadline is within 6 hours' in s and 'looks at it after you' not in s, f'{size[0]}: before the press it says one approval is enough', s[:500]); t.shot(f'one-before-{size[0]}')
        t.press('#v-next-up .open [data-do=main]', 1500); s = t.text('#v-next-up .open'); r = t.pg.evaluate(ROW, t.id); ok(r[:3] == ['approved', 'KR', None] and 'Kevin files it next' in s and ENOUGH in s, f'{size[0]}: after it, who files it next, and why', [r, s[:300]]); t.shot(f'one-after-{size[0]}')
        ok(kinds_of(t, "'Kevin'") == ['file'] and not kinds_of(t, "'Jaylen'") and not kinds_of(t, "'Jess'"), f'{size[0]}: it is on the list of whoever files it, and on no second looker’s', [kinds_of(t, x) for x in ("'Kevin'", "'Jaylen'", "'Jess'")])
        t.press('[data-do=undo]:visible', 1500); r = t.pg.evaluate(ROW, t.id); ok(r[0] == 'review' and not r[1], f'{size[0]}: Undo takes the approval back', r); t.done(f'one approval {size[0]}')
    t = late(p, 'NT', 'approve'); t.pg.evaluate("async id => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M; Object.values(S.drafts).flat().find(d => d.id === id).submitted_by = S.me.id; M.refresh('own'); await window.__nextup.APP.change(() => import('/nextup2/act.js').then(a => a.finish(id))); }", t.id); t.pg.wait_for_timeout(900)
    r = t.pg.evaluate(ROW, t.id); ok(r[0] == 'second_review' and kinds_of(t, "'Jaylen'") == ['second'] and kinds_of(t, "'Jess'") == ['second'] and not kinds_of(t), 'an admin’s own, approved by themselves: the second look stays with Jaylen and Jess', [r, kinds_of(t, "'Jaylen'")]); t.done('own approval')

@test
def one_approval_waited(p):
    """it has its first approval and waits for the second when the hours begin: it is ready to file, for whoever files it, with the button and the reason"""
    for size in (LAPTOP, PHONE):
        t = late(p, 'KV', 'file', size); t.go('next-up', t.id); s = t.text('#v-next-up .open'); ok(s.startswith('File the testimony') and ENOUGH in s and 'File at the Capitol' in s and 'Kris approved it' in s, f'{size[0]}: File the testimony, and why without the second look', s[:500]); t.shot(f'one-file-{size[0]}')
        t.go('bill', t.bill); s = t.text('#v-bill .bp-move'); ok('File the testimony' in s and ENOUGH in s and t.pg.locator('#v-bill .bp-move [data-do=billtestimony-filed]').count() == 1, f'{size[0]}: the bill’s page says the same', s)
        t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", t.bill); t.pg.wait_for_timeout(600); s = t.text('#v-bill'); ok('File the testimony' in s and ENOUGH in s, f'{size[0]}: and its page', s[:400]); t.pg.evaluate('() => window.__nextup.APP.close(true)'); t.pg.wait_for_timeout(400)
        t.go('next-up', t.id); t.press('#v-next-up .open [data-do=finish]', 1500); r = t.pg.evaluate(ROW, t.id); ok(r == ['filed', 'KR', None, 'KV'], f'{size[0]}: Mark as filed is done', r); t.press('[data-do=undo]:visible', 1500); r = t.pg.evaluate(ROW, t.id); ok(r[0] == 'approved', f'{size[0]}: Undo: still to file', r); t.done(f'one waited {size[0]}')
    for who in ('JN', 'JS'):
        t = late(p, who, 'file'); ok(not kinds_of(t) and 'HB 1523' not in t.text(), f'{who}: it is not on a second looker’s list any more', t.text()[:300]); t.go('bill', t.bill); s = t.text('#v-bill .bp-move'); ok('Kevin has it to file' in s and ENOUGH in s and 'second approval' not in s, f'{who}: the bill says who files it, and why', s); t.done(who)
    for size in (LAPTOP, PHONE):
        t = late(p, 'KV', 'file', size); t.pg.evaluate("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/testimony')", t.bill); t.pg.wait_for_timeout(700); s = t.text('#v-bill .bp-test'); ok('Take it back to change it' in s and 'has to be approved again' in s, f'{size[0]}: whoever sent it can still take it back, as before the hours began', s); t.shot(f'one-back-{size[0]}'); t.press('#v-bill .bp-test [data-do=recall]', 1500); r = t.pg.evaluate(ROW, t.id); ok(r[0] == 'draft' and 'yours to finish again' in t.text('#undo'), f'{size[0]}: taken back, it is theirs to finish', r)
        t.press('[data-do=undo]:visible', 1500); r = t.pg.evaluate(ROW, t.id); ok(r[:2] == ['second_review', 'KR'] and kinds_of(t) == ['file'], f'{size[0]}: Undo puts it back, to file', [r, kinds_of(t)]); t.pg.evaluate("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/testimony')", t.bill); t.pg.wait_for_timeout(600); ok(t.pg.locator('#v-bill [data-do=recall]').count() >= 1, f'{size[0]}: its page offers it too', t.text('#v-bill')[:400]); t.done(f'taken back {size[0]}')
    # The hours begin while the second look is open: the page says so and waits. Nothing else slides in under the hand.
    t = late(p, 'JN', 'file'); t.pg.evaluate("""async id => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, d = Object.values(S.drafts).flat().find(d => d.id === id), h = S.hearings.find(h => h.id === d.hearing_id); h.testimony_deadline = new Date(Date.now() + 6 * 36e5 + 4000).toISOString(); M.refresh('own'); window.__nextup.APP.go('next-up', id); }""", t.id); t.pg.wait_for_timeout(700)
    ok(t.text('#v-next-up .open').startswith('Give the second approval'), 'seconds before: it is still a second look', t.text('#v-next-up .open')[:200]); t.pg.wait_for_timeout(4200); t.pg.evaluate("() => { window.__nextup.M.refresh('own'); window.__nextup.APP.redraw(); }"); t.pg.wait_for_timeout(700); s = t.text('#v-next-up .open'); ok(s.startswith('It needs no second approval now') and 'Kevin files it next' in s and ENOUGH in s, 'then: it needs no second look now, and who files it', s[:300]); t.shot('one-gone'); t.done('the hours begin')
    # Past the deadline, and once the hearing has begun.
    t = late(p, 'KV', 'file'); move = """async ([id, due, start]) => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, d = Object.values(S.drafts).flat().find(d => d.id === id), h = S.hearings.find(h => h.id === d.hearing_id); h.testimony_deadline = new Date(Date.now() + due * 36e5).toISOString(); h.scheduled_at = new Date(Date.now() + start * 36e5).toISOString(); M.refresh('own'); window.__nextup.APP.redraw(); }"""
    t.pg.evaluate(move, [t.id, -2, 22]); t.pg.wait_for_timeout(500); t.go('next-up', t.id); s = t.text('#v-next-up .open'); ok(kinds_of(t) == ['late'] and 'One approval is enough, because the Capitol’s deadline has passed' in s and 'Late, but the Capitol still accepts it' in s, 'past the deadline: late, and one approval is enough', s[:300])
    t.pg.evaluate(move, [t.id, -25, -1]); t.pg.wait_for_timeout(500); ok(kinds_of(t) == ['check'], 'the hearing has begun: whoever was to file it is asked if it went in', kinds_of(t)); t.done('later')

@test
def one_approval_off(p):
    """the switch off: the second look, with whoever gives it, and no word of the change on any screen"""
    for who in ('KV', 'JN', 'KR'):
        t = late(p, who, 'file'); t.js("M.can.oneApproval = false; M.refresh('own'); APP.redraw();"); t.pg.wait_for_timeout(500); seen = []; look = lambda: seen.append(' '.join(t.pg.inner_text('body').split())); look()
        ok(kinds_of(t, "'Jaylen'") == ['second'] and kinds_of(t, "'Jess'") == ['second'] and not kinds_of(t, "'Kevin'"), f'{who}, off: a second look, and nothing to file', [kinds_of(t, x) for x in ("'Jaylen'", "'Jess'", "'Kevin'")])
        t.go('bill', t.bill); look(); t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", t.bill); t.pg.wait_for_timeout(500); look(); t.pg.evaluate("window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(500); look(); ok(not any(re.search(r'is enough|one approval', x, re.I) for x in seen), f'{who}, off: no word of it', [x[:200] for x in seen if re.search(r'is enough|one approval', x, re.I)]); t.done(f'off {who}')
    t = late(p, 'KR', 'approve'); t.js("M.can.oneApproval = false; M.refresh('own'); APP.redraw();"); t.go('next-up', t.id); s = t.text('#v-next-up .open'); ok(re.search(r'looks at it after you', s) and 'is enough' not in s, 'off: before Approve it says who looks at it after', s[:300]); t.press('#v-next-up .open [data-do=main]', 1500); r = t.pg.evaluate(ROW, t.id); ok(r[0] == 'second_review' and 'second approval next' in t.text('#v-next-up .open'), 'off: Approve asks for the second look', [r, t.text('#v-next-up .open')[:200]]); t.done('off, approve')
    t = Practice(p, 'KV'); ok(t.js("return M.state().jobs.some(j => j.one)") is False, 'the plain practice day has no such testimony until somebody approves one'); t.done('plain')

# ---------- the live path ----------
def mine(t): return t.pg.evaluate("window.__nextup.M.mine(window.__nextup.M.me()).flatMap(j => [j, ...(j.more||[])]).map(j => ({id:j.id, kind:j.kind, bill:j.bill, ids:j.ids.length, title:window.__nextup.M.kind(j).title}))")
def asked(rec, b, when, answer='asked'):
    code = 'HOU'; chair = next(m for m in rec.data['committee_members'] if m['committee'] == code and m['role'] == 'chair')
    rec.data.setdefault('legislator_notes', []).append({'id': str(uuid.uuid4()), 'legislator_id': chair['legislator_id'], 'bill_id': b['id'], 'advocate_id': rec.me['id'], 'body': 'Asked for a hearing', 'answer': answer, 'committee': code, 'created_at': when})
def about(l): return [x for x in l if x['bill'] == 'HB 1732']

def late_draft(rec, who, status, hours, me):
    """testimony Kevin sent, on a bill that has had none, with so many hours to the Capitol's deadline. me: what the signed-in person may do"""
    quiet(rec); b = fresh(rec); rec.data['testimony_drafts'][:] = [d for d in rec.data['testimony_drafts'] if d['bill_id'] != b['id']]; kv = by(rec, 'KV')['id']; lead(rec, b, kv); rec.me.update({'is_reviewer': False, 'can_approve': False, 'is_admin': False, **me}); h = hearing(rec, b); h.update(scheduled_at=after(hours=hours + 24), testimony_deadline=after(hours=hours))
    one = {} if status == 'review' else {'approved_by': by(rec, 'KR')['id'], 'approved_at': after(hours=-20), 'first_for_bill': True}
    return b, draft(rec, b, h, status, submitted_at=after(hours=-30), **{**one, 'submitted_by': rec.me['id'] if who == 'files' else kv})
def as_database(body, rec, plain=fake_supa.RPC['testimony_transition']):
    """approve and file as the backend's docs/requests/R-440/sql/01_late_one_approval.sql decides them, for a draft with its own hearing. The other steps are the stand-in's own."""
    d = next(x for x in rec.data['testimony_drafts'] if x['id'] == body['p_draft']); h = next(x for x in rec.data['hearings'] if x['id'] == d['hearing_id']); late = h['status'] == 'scheduled' and h['testimony_deadline'] <= after(hours=6); a = body.get('p_action')
    if a == 'approve' and d['status'] == 'review':
        first = not any(x['bill_id'] == d['bill_id'] and x['id'] != d['id'] and ((x['status'] in ('approved', 'filed') and not x.get('first_for_bill')) or x.get('second_approved_at')) for x in rec.data['testimony_drafts'])
        d.update(status='second_review' if first and not (late and d['submitted_by'] != rec.me['id']) else 'approved', approved_by=rec.me['id'], approved_at=after(), first_for_bill=first, updated_at=after()); return dict(d)
    if a == 'file' and d['status'] != 'approved' and not (d['status'] == 'second_review' and late and d['approved_by'] != d['submitted_by']): raise fake_supa.Refused(f"Testimony must be approved before it is filed (status is {d['status']})")
    return plain(body, rec)
def panel(t, b): t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", re.sub(r'(\D+)(\d+)', r'\1 \2', b['bill_number'])); t.pg.wait_for_timeout(600); return ' '.join(t.pg.inner_text('body').split())
def steps(t): return [x['body'].get('p_action') for x in t.rec.rpc_calls('testimony_transition')]

@test
def one_approval_live(p):
    """the real tracker, for the team, until it was tried once: testimony with one approval and two hours to go waits for its second look, and no screen speaks of it"""
    for who in ('looks', 'files'):
        t = Page(p, setup=lambda rec: late_draft(rec, who, 'second_review', 2, {'is_reviewer': who == 'looks'})); b, d = t.x; l = mine(t); k = t.pg.evaluate("() => window.__nextup.M.state().jobs.filter(j => !j.done && j.d).map(j => j.kind)"); ok(k == ['second'] and (len(l) == 1) == (who == 'looks'), f'live, whoever {who}: it waits for the second look', [k, l])
        s = panel(t, b); ok(not re.search(r'is enough|one approval', s, re.I) and 'File at the Capitol' not in s, f'live, whoever {who}: no word of it', s[:300]); t.done(f'live {who}')

@test
def one_approval_try(p):
    """the real tracker at ?try=1, against a database that has the change: both cases, and what stays"""
    old = fake_supa.RPC['testimony_transition']; fake_supa.RPC['testimony_transition'] = as_database
    try:
        for w, h in ((1440, 900), (390, 844)):
            t = Page(p, w, h, at='?try=1', setup=lambda rec: late_draft(rec, 'files', 'second_review', 2, {})); b, d = t.x; t.pg.wait_for_timeout(1600); s = t.text('#v-next-up .open'); ok(s.startswith('File the testimony') and ENOUGH in s, f'try {w}: it was waiting for the second look, and is there to file, with the reason', s[:300])
            t.press('#v-next-up .open [data-do=finish]', 1600); ok(steps(t) == ['file'] and d['status'] == 'filed', f'try {w}: Mark as filed files it', [steps(t), d['status']]); t.press('#v-next-up [data-do=undo], #undo [data-do=undo]', 1500); ok(steps(t) == ['file', 'unfile'] and [x['kind'] for x in mine(t)] == ['file'] and ENOUGH in t.text('#v-next-up .open'), f'try {w}: Undo, and it is still to file, with the reason', [steps(t), mine(t)]); t.done(f'try, file {w}')
            t = Page(p, w, h, at='?try=1', setup=lambda rec: late_draft(rec, 'approves', 'review', 2, {'can_approve': True})); b, d = t.x; t.pg.wait_for_timeout(1600); s = t.text('#v-next-up .open'); ok('Your approval is enough' in s, f'try {w}: before Approve it says one is enough', s[:300])
            t.press('#v-next-up .open [data-do=main]', 1600); s = t.said(); ok(steps(t) == ['approve'] and d['status'] == 'approved' and 'Kevin files it next' in s, f'try {w}: Approve, and who files it is next', [steps(t), d['status'], s[:300]]); t.shot(f'try-approved-{w}'); t.done(f'try, approve {w}')
        t = Page(p, at='?try=1', setup=lambda rec: late_draft(rec, 'files', 'second_review', 2, {})); b, d = t.x; s = panel(t, b); ok('Take it back to change it' in s, 'try: whoever sent it can take it back', s[:300]); t.press('#v-bill [data-do=recall]', 1500); ok(steps(t) == ['withdraw'] and d['status'] == 'draft', 'try: taken back', [steps(t), d['status']]); t.done('try, back')
        t = Page(p, at='?try=1', setup=lambda rec: late_draft(rec, 'looks', 'second_review', 2, {'is_reviewer': True})); ok(not mine(t), 'try: it is not on a second looker’s list any more', mine(t)); t.done('try, looks')
        t = Page(p, at='?try=1', setup=lambda rec: late_draft(rec, 'looks', 'second_review', 30, {'is_reviewer': True})); b, d = t.x; ok([x['kind'] for x in mine(t)] == ['second'], 'try: with time, the second look stays', mine(t)); s = panel(t, b); ok('is enough' not in s, 'try: and no word of one approval', s[:300]); t.done('try, with time')
        t = Page(p, at='?try=1', setup=lambda rec: late_draft(rec, 'approves', 'review', 30, {'can_approve': True})); b, d = t.x; t.pg.wait_for_timeout(1600); ok('at it after you' in t.text('#v-next-up .open'), 'try: with time, Approve says who looks at it after', t.text('#v-next-up .open')[:300]); t.press('#v-next-up .open [data-do=main]', 1600); ok(d['status'] == 'second_review', 'try: with time, two approvals', d['status']); t.done('try, approve with time')
        t = Page(p, at='?try=1', setup=lambda rec: late_draft(rec, 'files', 'review', 2, {'is_admin': True})); b, d = t.x; t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", b['bill_number'][:2] + ' ' + str(int(b['bill_number'][2:]))); t.pg.wait_for_timeout(600)
        if t.pg.locator('#v-bill [data-do=approveown]').count(): t.press('#v-bill [data-do=approveown]', 1600); ok(d['status'] == 'second_review' and 'is enough' not in t.text('#v-bill'), 'try: an admin who approves their own: the second look stays', [d['status'], t.text('#v-bill')[:300]])
        else: ok(False, 'try: an admin can approve their own from the bill', t.text('#v-bill')[:400])
        t.done('try, own')
    finally: fake_supa.RPC['testimony_transition'] = old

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
    t = Page(p, setup=setup); soft(t.pg, 'nt-open').click(); t.pg.wait_for_timeout(2200)      # its button lies where the pointer is, and a press in the first two seconds is held
    t.press('#v-next-up .open [data-do=nt-save]', 1800)
    w = [x for x in t.rec.writes if 'bill_messages' in str(x)]; ok(len(w) == 1 and 'No testimony this time: HLT, ' in str(w[0]), 'live: one message is written on the bill', t.rec.writes[-2:]); ok(not mine(t), 'live: the job is gone', mine(t))
    t.press('#v-next-up [data-do=undo]:visible, #undo [data-do=undo]', 1800); ok([x['kind'] for x in mine(t)] == ['write'], 'live: Undo takes the message back and the job returns', mine(t)); t.done('no testimony live')

@test
def no_testimony_lead_only_live(p):
    """live: the lead has it; somebody who took the lead a moment ago is noticed, and nothing is written"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); hearing(rec, b, days=2); return b
    t = Page(p, setup=setup); b = t.x; soft(t.pg, 'nt-open').click(); t.pg.wait_for_timeout(2200)      # its button lies where the pointer is, and a press in the first two seconds is held
    lead(t.rec, b, by(t.rec, 'KV')['id']); t.press('#v-next-up .open [data-do=nt-save]', 1800)
    ok(not [x for x in t.rec.writes if 'bill_messages' in str(x)], 'live: the lead moved meanwhile, so no message is written', t.rec.writes[-2:]); ok('Kevin took the lead' in t.pg.inner_text('body'), 'live: and it says who leads now', ' '.join(t.pg.inner_text('body').split())[:300]); t.b.close()
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); draft(rec, b, hearing(rec, b, days=2), submitted_by=rec.me['id']); return b
    t = Page(p, setup=setup); l = mine(t); ok([x['kind'] for x in l] == ['write'] and 'Write the testimony' in t.text('#v-next-up .open'), 'live: testimony that is mine to write on a bill Kevin leads is open', l); ok(offers(t.pg) and 'nt-open' not in offers(t.pg), 'live: and its job does not offer "No testimony this time"', offers(t.pg))
    lead(t.rec, t.x, t.rec.me['id']); t.pg.reload(); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'"); t.pg.wait_for_timeout(1200); ok('nt-open' in offers(t.pg), 'live: the same job offers it once I lead the bill', offers(t.pg)); t.done('lead only live')

@test
def one_line(p):
    def setup(rec):
        quiet(rec); rec.data['session_calendar'] = [c for c in rec.data['session_calendar'] if c['session_year'] != 2027]
        l = [next(b for b in rec.data['bills'] if b['bill_number'] == n and b.get('tracked')) for n in ('HB1732', 'HB2444')]
        for b in l: b['position'] = 'support'; lead(rec, b, rec.me['id'])
        return l
    t = Page(p, setup=setup, march=True); l = mine(t); s = t.text(); ok(len(l) == 2 and s and t.text('#v-next-up .nx-all').startswith('1 with you'), 'live: two asks of one chair with one last day are one line', [l, s[:200]])
    ok(re.search(r'Ask Chairs? .+ for a hearing', s) and re.search(r'Also [HS]B\s\d+', t.text('#v-next-up .open .nx-mates')), 'live: it names the chair, and the other bill stands under it', s[:300]); t.press('#v-next-up .nx-all', 600); ok(t.pg.locator('#leaf .wy-sub .wy-row').count() == 1, 'live: and can be opened on its own from All with you', t.text('#leaf')[:300]); t.shot('one-line'); t.done('one line')

@test
def comes_back(p):
    """nothing brings an ask back (Nate, 26 Dec: a chair who was asked is not asked again by Next Up)"""
    def setup(answer, when):
        def f(rec):
            quiet(rec); rec.data['session_calendar'] = [c for c in rec.data['session_calendar'] if c['session_year'] != 2027]
            b = next(b for b in rec.data['bills'] if b['bill_number'] == 'HB1732' and b.get('tracked')); b['position'] = 'support'; lead(rec, b, rec.me['id']); asked(rec, b, when, answer); return b
        return f
    day = lambda d: datetime.datetime(2026, 3, d, 19, 0)
    for answer in ('asked', 'left_message', 'will_schedule', 'said_no'):
        t = Page(p, setup=setup(answer, '2026-03-02T19:00:00Z'), on=day(16)); ok(not about(mine(t)), f'{answer}: asked, and quiet a week before the last day', about(mine(t))); t.b.close()
        t = Page(p, setup=setup(answer, '2026-03-02T19:00:00Z'), on=day(19)); l = about(mine(t)); ok(not l, f'{answer}: two working days before the last day, still not asked again', l); t.done(f'comes back, {answer}')

@test
def working_days(p):
    """our own times never fall on a weekend or a holiday (Nate, 26 Dec): they move back to the last working day, the page says why, the Capitol's deadline stays, and nobody is late for what was posted too late"""
    z = lambda m, d, h, mi=0: f'2026-{m:02d}-{d:02d}T{h:02d}:{mi:02d}:00Z'
    def setup(deadline, posted):
        def f(rec):
            quiet(rec); rec.data['session_calendar'] = [c for c in rec.data['session_calendar'] if c['session_year'] != 2027]
            b = fresh(rec); lead(rec, b, rec.me['id']); rec.data['hearings'][:] = [h for h in rec.data['hearings'] if h['bill_id'] != b['id']]; rec.data['testimony_drafts'][:] = [d for d in rec.data['testimony_drafts'] if d['bill_id'] != b['id']]
            h = hearing(rec, b, committee=b['committee']); h.update(testimony_deadline=deadline, scheduled_at=(datetime.datetime.strptime(deadline, '%Y-%m-%dT%H:%M:%SZ') + datetime.timedelta(days=1)).strftime('%Y-%m-%dT%H:%M:%SZ'), notice_posted_at=posted); return b
        return f
    J = """n => { const M = window.__nextup.M, j = M.jobsFor(n).find(j => j.kind === 'write'), d = M.due(j), at = t => M.date(t) + ' ' + M.time(t); return [at(d.t), d.whose, at(j.cap), !!j.behind, M.movedSays(j), j.missed == null ? '' : at(j.missed)]; }"""
    on = lambda d, m=2: datetime.datetime(2026, m, d, 19, 0)      # 9:00 AM in Hawaii
    def go(deadline, posted, when):
        t = Page(p, setup=setup(deadline, posted), on=when); n = t.pg.evaluate('id => window.__nextup.M.state().byId.get(id).number', t.x['id']); return t, t.pg.evaluate(J, n), t.text('#v-next-up')
    # Presidents' Day, Monday 16 February; the Capitol closes Tuesday 9:30 AM
    t, j, s = go(z(2, 17, 19, 30), z(2, 11, 20), on(12)); ok(j[:3] == ['Fri 13 Feb 4:00 PM', 'team', 'Tue 17 Feb 9:30 AM'] and not j[3], 'holiday: to send it on the Friday before, the Capitol’s deadline as it was', j); ok('Friday, because Monday is a holiday' in s and 'Tue' in s, 'holiday: the front page says why', s[:600]); t.done('holiday')
    t, j, s = go(z(2, 17, 19, 30), z(2, 14, 18), on(14)); ok(j[1] == 'capitol' and not j[3] and 'so nobody is late' in j[4] and 'so nobody is late' in s and 'Late.' not in s, 'posted on Saturday, after Friday’s time: nobody is late, and the page says so', [j, s[:600]]); print('   ', j[4]); t.done('posted too late')
    t, j, s = go(z(2, 17, 19, 30), z(2, 11, 20), on(14)); ok(j[3] and j[5] == 'Fri 13 Feb 4:00 PM', 'posted in good time and Friday has gone by: it was due Friday', j); t.done('missed Friday')
    # posted Friday at 5 PM and sent on Saturday morning: the writer was told nobody is late, so whoever approves is not behind either
    def sent(rec):
        b = setup(z(2, 17, 19, 30), z(2, 14, 3))(rec); draft(rec, b, rec.data['hearings'][-1], 'review', submitted_by=rec.me['id'], submitted_at=z(2, 14, 18)); return b
    t = Page(p, setup=sent, on=on(14)); r = t.pg.evaluate("id => { const M = window.__nextup.M, n = M.state().byId.get(id).number, j = M.jobsFor(n).find(j => j.kind === 'approve'); return [!!j.behind, M.movedSays(j)]; }", t.x['id']); ok(r[0] is False and 'so nobody is late' in r[1], 'posted Friday evening: the approver is not behind either', r); t.done('posted too late, sent')
    # a weekend with no holiday: the Capitol closes Monday 9 March at 9:30 AM
    t, j, s = go(z(3, 9, 19, 30), z(3, 2, 20), on(4, 3)); ok(j[:3] == ['Fri 6 March 4:00 PM', 'team', 'Mon 9 March 9:30 AM'] and 'our last working day before the weekend' in s, 'weekend: Friday, and said', [j, s[:600]]); t.done('weekend')
    # a plain week is as it was
    t, j, s = go(z(3, 12, 19, 30), z(3, 2, 20), on(4, 3)); ok(j[:2] == ['Wed 11 March 4:00 PM', 'team'] and j[4] == '', 'a working day is left alone', j); t.done('working day')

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
    t = Page(p, setup=two); t.press('#v-next-up .nx-all', 600); t.press('#leaf [data-key="wy:wait"]', 400); s = t.text('#leaf .wy-foot'); ok('Heard ' in s and 'With Kevin to say if it was filed' in s and re.search(r'\d+:\d\d\s[AP]M', s) and 'By ' not in s and 'by ' not in s, 'with a teammate to say if it went in: when it was heard, and no deadline', s); t.done('no clock')
    def march(rec): quiet(rec); rec.data['session_calendar'] = [c for c in rec.data['session_calendar'] if c['session_year'] != 2027]; b = base(rec, -0.2); b['position'] = 'oppose'; return b      # a bill we oppose: no chair is asked, so this is its one job
    t = Page(p, setup=march, on=datetime.datetime(2026, 3, 19, 20, 0)); n = f"HB {int(t.x['bill_number'][2:])}"; t.pg.evaluate('n => window.__nextup.APP.leaf("bill", n)', n); t.pg.wait_for_timeout(700); s = t.text('#v-bill'); ok(re.search(r'Kevin has to say if it was filed Heard \S+ [AP]M today', s), 'the bill says when it was heard', s[:400])
    t.pg.evaluate("() => window.__nextup.APP.close(true)"); t.pg.wait_for_timeout(500); t.pg.evaluate("() => { location.hash = '#bills'; }"); t.pg.wait_for_timeout(900); seen = ''
    for by_ in ('lead', 'issue', 'by'): t.pg.evaluate("a => { location.hash = '#bills?who=me&group=' + a; }", by_); t.pg.wait_for_timeout(400); seen += ' ' + t.text('#v-bills')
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
    body = t.pg.evaluate("n => import('/nextup2/build.js').then(m => { const j = window.__nextup.M.state().jobs.find(j => j.b.raw.bill_number === n); return `${m.NONE}: ${m.spotSay(j.h)}.`; })", b['bill_number'])
    m = {'id': str(uuid.uuid4()), 'bill_id': b['id'], 'advocate_id': by(t.rec, 'KV')['id'], 'body': body, 'created_at': soon(30), 'deleted_at': None, 'edited_at': None}; t.rec.data.setdefault('bill_messages', []).append(m)
    look(); ok(not mine(t), 'said by a teammate: it leaves the list here', mine(t)); m['deleted_at'] = soon(40); look(); ok([x['kind'] for x in mine(t)] == ['write'], 'taken back: it is here again', mine(t)); t.done('taken back')

@test
def new_bills_say_when(p):
    """the bills nobody has sorted say when the first of them is heard, though the tracker loads no hearings for them"""
    was = RPC['triage_queue']; i = str(uuid.uuid4())
    try:
        RPC['triage_queue'] = lambda body, rec: [{'id': i, 'bill_number': 'HB9001', 'chamber': 'house', 'title': 'RELATING TO HEALTH.', 'description': 'Health.', 'introduced_at': None, 'companions': [], 'matches': ['health'], 'lookalike': None}]
        def setup(rec): quiet(rec); rec.me['can_approve'] = True; rec.data['session_calendar'] = [c for c in rec.data['session_calendar'] if c['session_year'] != 2027]; hearing(rec, {'id': i}, days=2)      # it matches no issue's lead: the approver's to sort (R-440)
        t = Page(p, setup=setup, on=datetime.datetime(2026, 3, 16, 19, 0)); rec_h = t.rec.data['hearings'][-1]; rec_h['scheduled_at'] = '2026-03-18T19:00:00Z'; t.pg.reload(); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'"); t.pg.wait_for_timeout(1800); s = t.text('#v-next-up'); t.press('#v-next-up .nx-all', 600); a = t.text('#leaf'); ok('Sort 1 new bill' in s and 'New bill to sort' in a and re.search(r'first hearing is Wed 9:00\sAM', a), 'the first page offers them, and the date of the first hearing stands beside them in All with you', [s, a]); t.done('new bills')
    finally: RPC['triage_queue'] = was

JOB = "([k, n]) => { const j = window.__nextup.M.state().jobs.find(j => !j.done && j.kind === k && j.bill === n); window.__nextup.APP.go('next-up', j.id); }"
@test
def chosen_in_time(p):
    """a side, or a lead, for a hearing that is posted is chosen in time for the testimony to be written and approved"""
    t = Practice(p, 'KR'); t.pg.evaluate(JOB, ['position', 'HB 1965']); t.pg.wait_for_timeout(900); s = t.text('#v-next-up .open'); ok('Choose by 4:00 PM today' in s and 'The Capitol’s deadline is 1:00 PM tomorrow' in s, 'a side: by this afternoon, and the Capitol tomorrow', s[:240]); t.done('side')
    t = Practice(p, 'KR'); t.pg.evaluate(JOB, ['assign', 'HB 2444']); t.pg.wait_for_timeout(900); s = t.text('#v-next-up .open'); ok('Choose by' in s and 'Send it by' not in s, 'a lead: chosen, not sent', s[:240]); t.done('lead')

@test
def nothing_here_says_where(p):
    """practice: somebody with nothing to do that morning reads how our bills stand and has one press to the Big Picture; whose day is busy stands on their own page (R-451)"""
    for size in (LAPTOP, (1280, 720), PHONE, (360, 640), (768, 1024)):
        t = Practice(p, 'NT', size); s = t.text('#v-next-up .open'); ok(re.search(r'^Nothing due today \d+ of our bills (is|are) at risk', s) and t.text('#v-next-up .nx-try') == 'See the Big Picture', f'{size[0]}: it says how our bills stand, and one press leads there', s[:200])
        r = t.js("const o = document.querySelector('#v-next-up .open').getBoundingClientRect(), b = document.querySelector('#v-next-up .nx-try .btn').getBoundingClientRect(); return { seen: b.top >= o.top && b.bottom <= Math.min(o.bottom, innerHeight), wide: document.documentElement.scrollWidth - innerWidth }"); ok(r['seen'] and r['wide'] <= 0, f'{size[0]}x{size[1]}: the button is on the first screen, nothing sideways', r); t.shot(f'elsewhere-{size[0]}')
        if size == PHONE: t.press('#v-next-up .nx-try .btn', 900); ok(t.pg.evaluate('location.hash') == '#picture', 'pressed: the Big Picture', t.pg.evaluate('location.hash'))
        t.done(f'nothing here {size[0]}')
    t = Practice(p, 'NT'); t.pg.evaluate("() => window.__nextup.APP.go('me')"); t.pg.wait_for_timeout(700); s = t.text('#page'); ok('See it as somebody else' in s and t.pg.locator('#page a[href*="as=KR"]').count() == 1, "the others' days are one press away on their own page", s[:300]); t.b.close()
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
    t = Practice(p, 'KR'); t.pg.evaluate("() => window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(700); s = t.text('#page'); ok('kevin' not in s and 'Kevin' in s, 'the team’s day: a name keeps its capital', s[:500]); t.done('names')
    t = Practice(p, 'KV'); s = t.js("const j = M.state().jobs.find(j => !j.done && j.kind === 'approve' && j.d.submitted_by === M.meId()); return import('/nextup2/act.js').then(A => A.nudgeSays(j))"); ok('approve my testimony' in s, 'a nudge about your own testimony says whose it is', s); t.done('nudge')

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
