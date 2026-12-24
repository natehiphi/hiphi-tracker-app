# What the first practice week showed (R-440), and who may take over the admin's work while they are away (Nate, 24 Dec 2026: "Kris, Jaylen or Jess", nobody else).
# The practice copy (?demo=1&as=..) and the live code path against the fake database (helpers from nextup_live.py).
#   python3 tests/nextup_week1.py [base] [--only=name,name] [--shots=folder]     base defaults to http://127.0.0.1:8833
# It covers nextup/m.js, nextup/act.js, nextup/places.js and nextup/billpage.js.
import sys, pathlib, re
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
exec((HERE / 'nextup_todo.py').read_text().split('\n@test\n')[0])      # Practice, Page, ok, test and the helpers; its tests are not run

key = lambda b: re.sub(r'^([A-Z]+)', r'\1 ', b['bill_number'])
# The practice day of 16 March has nothing due with Nate, so two bills with work to do are given to Nate first.
GIVE = """const { S } = await import('/staff6/data.js'), M = window.__nextup.M, nt = S.advocates.find(a => a.is_admin).id, l = M.state().jobs.filter(j => !j.done && !j.soon && j.b.leads.length === 1 && j.b.leads[0] !== 'James');
  const w = ['write', 'ask', 'fix'].map(k => l.find(j => j.kind === k)); w.forEach(j => { S.assignments[j.b.id] = [nt]; if (j.kind === 'fix') j.d.submitted_by = nt; }); M.refresh('own'); return M.state().jobs.filter(j => w.some(x => x.id === j.id) && M.adminJob(j)).map(j => ({ id: j.id, bill: j.bill, kind: j.kind }));"""
JOBS = lambda t: t.pg.evaluate('async () => { ' + GIVE + ' }')

@test
def takeover(p):
    """practice: Kris, Jaylen and Jess may each take over what Nate leads, and lead it from then on; James may not"""
    for who, name in (('KR', 'Kris'), ('JN', 'Jaylen'), ('JS', 'Jess')):
        t = Practice(p, who); l = JOBS(t); ok(sorted(x['kind'] for x in l) == ['ask', 'fix', 'write'], f'{name}: Nate has three kinds of work', l)
        for j in l:
          tag = f'{name}, {j["kind"]}'; t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", j['bill']); t.pg.wait_for_timeout(600); s = t.text('#leaf')
          ok('Take over this bill' in s and 'You lead it then, not Nate' in s and 'Give to someone' not in s and 'Lead this bill' not in s, f'{tag}: the panel offers the bill, and says what that means', s[:400]); t.shot(f'takeover-{who}')
          t.press('#leaf [data-do=takeover]', 1300); r = t.pg.evaluate("n => { const M = window.__nextup.M, b = M.bill(n); return { leads: b.leads, mine: M.mine(M.me()).some(j => j.bill === n), nate: M.mine('Nate').some(j => j.bill === n) }; }", j['bill'])
          ok(r['leads'] == [name] and r['mine'] and not r['nate'], f'{tag}: leads it now, has the work, and Nate has not', r); said = t.pg.inner_text('body'); ok(f'You lead {j["bill"]} now, not Nate' in said.replace('\xa0', ' ') or f'You lead {j["bill"]}, not Nate' in said.replace('\xa0', ' '), f'{tag}: the line says so', said[-300:])
          t.pg.locator('button:visible', has_text=re.compile(r'^Undo')).first.click(); t.pg.wait_for_timeout(900); ok(t.pg.evaluate("n => window.__nextup.M.bill(n).leads", j['bill']) == ['Nate'], f'{tag}: Undo gives it back to Nate')
        t.done(name)
    t = Practice(p, 'JM'); j = JOBS(t)[0]
    for v in ('leaf', 'open'):
        t.pg.evaluate("([v, n]) => window.__nextup.APP[v]('bill', n)", [v, j['bill']]); t.pg.wait_for_timeout(800); w = '#leaf' if v == 'leaf' else '#v-bill'
        ok(j['bill'] in t.text(w) and 'Nate leads' in t.text(w) and not t.pg.locator(f'{w} [data-do=takeover], {w} [data-do=lead], {w} [data-do=picklead]').count(), f'James: no way to take it, {v}', t.text(w)[:300])
        if v == 'leaf': t.pg.keyboard.press('Escape'); t.pg.wait_for_timeout(400)
    r = t.pg.evaluate("""async ([id, n]) => { const A = await import('/nextup/act.js'), M = window.__nextup.M, out = []; for (const f of [() => A.take(id), () => A.lead(n), () => A.lead(n, M.me(), true), () => A.unlead(n, 'Nate')]) { try { await f(); out.push('done'); } catch (e) { out.push(e.message); } } return [out, M.bill(n).leads]; }""", [j['id'], j['bill']])
    ok(r[1] == ['Nate'] and 'done' not in r[0] and 'only Kris, Jaylen or Jess can take it over from Nate' in r[0][1], 'James: the actions refuse it too, and say who can', r)
    n = t.js("return M.bills().find(b => b.leads.length === 1 && b.leads[0] === 'Rick' && b.stage !== 'stopped').number"); t.pg.evaluate("n => window.__nextup.APP.open('bill', n)", n); t.pg.wait_for_timeout(800); ok(t.pg.locator('#v-bill [data-do=picklead]').count() == 1, 'James: who leads a teammate’s bill can still be changed, as before'); t.done('James')

@test
def takeover_live(p):
    """the real tracker: a second looker takes it; the lead is written there, new one first, and the old one taken off. Somebody else is not offered it"""
    def setup(rec, role):
        quiet(rec); me = rec.me; me['is_admin'] = False; me['can_approve'] = False; me['is_reviewer'] = role; nt = by(rec, 'RK'); nt['is_admin'] = True; b = fresh(rec); lead(rec, b, nt['id']); hearing(rec, b, days=4); return b
    for role in (True, False):
        t = Page(p, setup=lambda rec: setup(rec, role)); n = key(t.x); t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", n); t.pg.wait_for_timeout(600); c = t.pg.locator('#leaf [data-do=takeover]').count()
        if not role: ok(not c and not t.pg.locator('#leaf [data-do=lead], #leaf [data-do=picklead]').count(), 'live: not offered to anybody else', t.text('#leaf')[:300]); t.done('live, not'); continue
        ok(c == 1, 'live: offered to a second looker', t.text('#leaf')[:300]); t.press('#leaf [data-do=takeover]', 1500); w = t.rec.writes_to('bill_assignments')
        ok(len(w) >= 2 and t.pg.evaluate("n => window.__nextup.M.isLead(window.__nextup.M.bill(n)) && window.__nextup.M.bill(n).leads.length === 1", n), 'live: the lead is written, and is one person', w or t.said()); t.done('live')

@test
def nudged_one(p):
    """two people can give the second look: the card of one nudges that one, and says nothing of the other"""
    t = Practice(p, 'KV'); id = t.js("const j = M.state().jobs.find(j => !j.done && j.kind === 'second' && M.others(j).length === 2 && !M.has(j)); j.behind = true; return j.id")
    for who, other in (('Jess', 'Jaylen'),):
        t.pg.evaluate("p => window.__nextup.APP.leaf('person', p)", who); t.pg.wait_for_timeout(500); k = f'#leaf [data-key="nudge:{id}|{who}"]'; t.press(k, 400); x = t.text('#leaf .p-nudge'); ok(f'@{who}' in x and f'Send to {who}' in x, 'nudge: from Jess’s card it goes to Jess', x)
        t.press('#leaf .p-nudge .main', 900); t.js(f"M.state().jobs.find(j => j.id === '{id}').behind = true"); r = t.pg.evaluate("id => window.__nextup.M.state().jobs.find(j => j.id === id).nudged", id); ok(r == [who], 'nudge: only Jess is marked', r)
        t.js(f"M.state().jobs.find(j => j.id === '{id}').behind = true; APP.leaf('person', '{other}')"); t.pg.wait_for_timeout(500); ok(t.pg.locator(f'#leaf [data-key="nudge:{id}|{other}"]').count() == 1 and not t.pg.locator(f'#leaf [data-nudged="{id}"]').count(), 'nudge: Jaylen’s card still offers it', t.text('#leaf')[:300])
    t.done('nudge')

@test
def words(p):
    """names keep their capitals; who is writing signs; what went in is what is read later; words not sent are found again"""
    t = Practice(p, 'KR'); s = t.js("return M.inWords({ num: 'HB 1699', name: 'Farm to Families food program' })"); ok(s == 'HB 1699 (Farm to Families food program)', 'the first line keeps the name as written', s)
    r = t.js("const b = M.bill('SB 11'), f = (title) => M.lineOf(Object.create(b, { about: { value: '' }, raw: { value: { ...b.raw, title } } })); return [f('RELATING TO MEDICAID.'), f('RELATING TO HAWAII STATE HOSPITAL.'), f('RELATING TO WILDFIRE.')]"); ok('to Medicaid' in r[0] and 'to Hawai' in r[1] and 'to wildfire' in r[2], 'an email to a chair: a name keeps its capital, other words do not', r)
    r = t.pg.evaluate("""async () => { const { store } = await import('/nextup/keep.js'), M = window.__nextup.M, b = M.bills().find(b => b.past.some(p => p.draft)), p = b.past.find(p => p.draft); store.words[p.draft.id] = ['One of our own words.', 'Two.']; window.__nextup.APP.leaf('past', p.draft.id); await new Promise(r => setTimeout(r, 600)); return document.querySelector('#leaf').innerText; }""")
    ok('One of our own words.' in r and 'Sample paragraph' not in r and 'are a sample' not in r, 'filed testimony shows the words it went in with', r[:400]); t.pg.keyboard.press('Escape'); t.pg.wait_for_timeout(400)
    r = t.pg.evaluate("async () => { const { KIT } = await import('/nextup/kit.js'), M = window.__nextup.M, j = M.mine('Kris').find(j => /^(write|fix)$/.test(j.kind)); return KIT.signs(Object.create(j, { by: { value: 'Rick' } })); }"); ok(r == 'Kris, HIPHI', 'whoever writes it signs it', r)
    n = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), { typed } = await import('/nextup/keep.js'), M = window.__nextup.M, nt = S.advocates.find(a => a.is_admin), l = M.bills().filter(b => b.stage !== 'stopped' && !M.talk(b.number).length).slice(0, 2);
      l.forEach((b, i) => { (S.messages[b.id] ||= []).push({ id: 'm' + i, bill_id: b.id, advocate_id: nt.id, body: '@Kris what do you think?', created_at: new Date(Date.now() - 6e4 * (i + 1)).toISOString() }); }); M.refresh('own'); const l2 = l.map(b => b.number); typed('d:say:' + l2[0], 'Yes, go ahead.'); window.__nextup.APP.leaf('told', l2[1]); await new Promise(r => setTimeout(r, 500)); return l2; }""")
    ok(f'Not sent yet: your words on {n[0]}' in t.text('#leaf').replace('\xa0', ' '), 'an answer not sent is named where the next message is read', t.text('#leaf')[-300:]); t.press(f'#leaf [data-do=leaf][data-a=told][data-b="{n[0]}"]', 600); ok('Yes, go ahead.' in [x.input_value() for x in t.pg.locator('#leaf textarea').all()], 'and it opens with its words'); t.done('words')

@test
def asked_line(p):
    """several hearings asked for with one email are all named; the bills still without an answer open on the date they are about"""
    t = Practice(p, 'KV'); r = t.pg.evaluate("""async () => { const m = await import('/nextup/m.js'), M = window.__nextup.M; M.logOf().push({ n: 9001, who: M.me(), at: Date.now(), t: M.now(), finish: true, kind: 'ask', bill: 'HB 1', job: 'x', say: 'Hearings asked for on HB 1 and HB 2', day: 0 }); M.logOf().at(-1).at = M.now(); return M.doneToday().length; }"""); print('    ', r)
    t.pg.evaluate("window.__nextup.APP.draw()"); t.pg.wait_for_timeout(400); ok('Hearings asked for on HB 1 and HB 2' in t.text(), 'the margin names every bill', [r, t.text()[-300:]]); t.b.close()
    t = Practice(p, 'KV'); g = t.js("const l = M.gates(); return l[l.length - 1].id"); t.pg.evaluate("g => window.__nextup.APP.verbs.togate(g)", g); t.pg.wait_for_timeout(700); ok(t.pg.locator(f'#v-bills [data-do=billsgate][data-a="{g}"][aria-pressed=true]').count() == 1, 'Bills opens on the date asked for', g); t.done('asked')

@test
def another_was_first(p):
    """a teammate approves the open testimony while it is being read: the page says so and waits, and a press in the same place approves nothing else"""
    t = Practice(p, 'KR'); a = t.js("const l = M.mine('Kris').filter(j => j.kind === 'approve').map(j => j.id); return l"); ok(len(a) >= 1, 'something to approve', a)
    t.pg.evaluate("id => { window.__nextup.APP.openJob = null; }", a[0]); t.pg.evaluate("window.__nextup.APP.draw()"); t.pg.wait_for_timeout(900)
    cur = t.js("return document.querySelector('#v-next-up .job.open').dataset.k.slice(4)")
    if cur not in a: t.pg.evaluate("id => window.__nextup.APP.verbs['nx-open'](id)", a[0]); t.pg.wait_for_timeout(900); cur = a[0]
    box = t.pg.locator('#v-next-up .open .acts .btn.main').first.bounding_box(); before = t.pg.evaluate("async () => { const { S } = await import('/staff6/data.js'); return Object.values(S.drafts).flat().filter(d => d.approved_by).length; }")
    t.pg.evaluate("""async id => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, d = Object.values(S.drafts).flat().find(d => d.id === id), jn = S.advocates.find(a => a.initials === 'JN'); Object.assign(d, { status: 'second_review', approved_by: jn.id, approved_at: new Date().toISOString() }); M.refresh('theirs'); }""", cur)
    t.pg.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] - 6); t.pg.wait_for_timeout(500); s = t.text('#v-next-up .stage'); n = t.pg.evaluate("async () => { const { S } = await import('/staff6/data.js'); return Object.values(S.drafts).flat().filter(d => d.approved_by).length; }")
    ok(n == before + 1 and 'Jaylen approved it' in s and 'Next:' in s, 'Jaylen was first: nothing else was approved, and the page says who did', [before, n, s[:200]]); t.shot('another-was-first')
    t.pg.wait_for_timeout(700); t.press('#v-next-up [data-do=nx-next]', 900); ok(t.js("return document.querySelector('#v-next-up .job.open').dataset.k.slice(4)") != cur, 'Next opens the next one'); t.done('first')

@test
def missed_is_said(p):
    """testimony whose hearing began before it went in is said in Team, on the bill, and in the margin of whoever it concerns"""
    for who, size in (('RK', LAPTOP), ('RK', PHONE), ('JM', LAPTOP)):
        t = Practice(p, who, size); ok(not t.js('return M.missedLately().length'), f'{who}: nothing was missed in the plain practice day')
        n = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, j = M.state().jobs.find(j => j.kind === 'second' && !j.done), rk = S.advocates.find(a => a.initials === 'RK').id; S.assignments[j.b.id] = [rk]; const h = S.hearings.find(h => h.id === j.h.id); h.scheduled_at = new Date(Date.now() - 5 * 36e5).toISOString(); h.testimony_deadline = null; M.refresh('own'); window.__nextup.APP.draw(); return j.bill; }"""); t.pg.wait_for_timeout(500)
        foot = t.text('#v-next-up .foot'); ok(('No testimony went in' in foot and n in foot) == (who == 'RK'), f'{who}: the margin says it to the lead, not to everybody', foot); t.shot(f'missed-{who}-{size[0]}')
        t.pg.evaluate("window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(600); s = t.text('#leaf'); ok('No testimony went in' in s and 'It waited for a second look' in s and n in s, f'{who}: Team says it to everybody, with where it had got to', s[:400]); t.shot(f'missed-team-{who}-{size[0]}')
        t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", n); t.pg.wait_for_timeout(600); ok('No testimony went in for the hearing' in t.text('#leaf'), f'{who}: the bill says it', t.text('#leaf')[:500]); t.done(f'missed {who}')

@test
def messages(p):
    """a message that was read stays read at the next stop; after sending, the cursor does not hold back what others do"""
    t = Practice(p, 'KR'); n = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, nt = S.advocates.find(a => a.is_admin), b = M.bills().find(b => b.stage !== 'stopped' && !M.talk(b.number).length); (S.messages[b.id] ||= []).push({ id: 'm1', bill_id: b.id, advocate_id: nt.id, body: '@Kris what do you think?', created_at: new Date(Date.now() - 6e4).toISOString() }); M.refresh('own'); return b.number; }"""); had = t.js('return M.unread().length')
    t.pg.evaluate("async n => { await (await import('/nextup/act.js')).seen(n); (await import('/staff6/data.js')).S.chatSeen = {}; window.__nextup.M.refresh('own'); }", n); ok(t.js('return M.unread().length') == had - 1, 'read stays read, also when the page is loaded again')
    t.pg.evaluate("n => window.__nextup.APP.leaf('told', n)", n); t.pg.wait_for_timeout(500); t.pg.locator('#leaf textarea').first.fill('Yes.'); t.press('#leaf [data-do=tell]', 900); ok(not t.js('return APP.busy()') and 'Yes.' in t.text('#leaf'), 'after sending nothing holds the page', t.js('return document.activeElement.outerHTML.slice(0, 200)')); t.done('messages')

with sync_playwright() as p:
    for name, f in T.items():
        if ONLY and name not in ONLY.split(','): continue
        print('--', name, flush=True)
        try: f(p)
        except Exception as e: ok(False, f'{name} ran to the end', repr(e))
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
