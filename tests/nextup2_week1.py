# What the first practice week showed (R-440), and who may take over the admin's work while they are away (Nate, 24 Dec 2026: "Kris, Jaylen or Jess", nobody else).
# The practice copy (?demo=1&as=..) and the live code path against the fake database (helpers from nextup2_live.py).
#   python3 tests/nextup2_week1.py [base] [--only=name,name] [--shots=folder]     base defaults to http://127.0.0.1:8833
# It covers nextup2/m.js, nextup2/act.js, nextup2/places.js, nextup2/alerts.js, nextup2/sort.js, nextup2/build.js and nextup2/billpage.js.
import sys, pathlib, re, uuid
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
exec((HERE / 'nextup2_todo.py').read_text().split('\n@test\n')[0])      # Practice, Page, ok, test and the helpers; its tests are not run

key = lambda b: re.sub(r'^([A-Z]+)', r'\1 ', b['bill_number'])
# The practice day of 16 March has nothing due with Nate, so two bills with work to do are given to Nate first.
GIVE = """const { S } = await import('/staff6/data.js'), M = window.__nextup.M, nt = S.advocates.find(a => a.is_admin).id, l = M.state().jobs.filter(j => !j.done && !j.soon && j.b.leads.length === 1 && j.b.leads[0] !== 'James');
  const w = ['write', 'ask', 'fix'].map(k => l.find(j => j.kind === k)); w.forEach(j => { S.assignments[j.b.id] = [nt]; if (j.kind === 'fix') j.d.submitted_by = nt; }); M.refresh('own'); return M.state().jobs.filter(j => w.some(x => x.id === j.id) && M.adminJob(j)).map(j => ({ id: j.id, bill: j.bill, kind: j.kind }));"""
JOBS = lambda t: t.pg.evaluate('async () => { ' + GIVE + ' }')

def allwith(t):
    """All with you, with what waits and what was done unfolded: what the margin of the first page said until R-451"""
    t.pg.evaluate("window.__nextup.APP.to('#next-up/all')"); t.pg.wait_for_selector('#v-next-up-all h1'); t.pg.wait_for_timeout(400)
    for k in ('wy:wait', 'wy:done'):
        b = t.pg.locator(f'#v-next-up-all [data-key="{k}"][aria-expanded=false]')
        if b.count(): b.click(); t.pg.wait_for_selector(f'#v-next-up-all [data-key="{k}"][aria-expanded=true]')
    return t.text('#v-next-up-all').replace('\xa0', ' ')
def sheet(t, addr, view):
    """a page by its address, as text"""
    t.pg.evaluate("a => window.__nextup.APP.to(a)", addr); t.pg.wait_for_selector(f'{view} h1'); t.pg.wait_for_timeout(500); return ' '.join(t.text(view).replace('\xa0', ' ').split())
billat = lambda n, line='': f"#bill/{n.replace(' ', '')}{line and '/' + line}"

@test
def takeover(p):
    """practice: Kris, Jaylen and Jess may each take over what Nate leads, and lead it from then on; James may not"""
    for who, name in (('KR', 'Kris'), ('JN', 'Jaylen'), ('JS', 'Jess')):
        t = Practice(p, who); l = JOBS(t); ok(sorted(x['kind'] for x in l) == ['ask', 'fix', 'write'], f'{name}: Nate has three kinds of work', l)
        for j in l:
          tag = f'{name}, {j["kind"]}'; t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", j['bill']); t.pg.wait_for_timeout(600); s = t.text('#v-bill')
          ok('Take it over' in s and 'You lead the bill then, not Nate' in s and 'Give to someone' not in s and 'Lead this bill' not in s, f'{tag}: its page offers the bill, and says what that means', s[:400]); t.shot(f'takeover-{who}')
          t.press('#v-bill [data-do=takeover]', 1300); r = t.pg.evaluate("n => { const M = window.__nextup.M, b = M.bill(n); return { leads: b.leads, mine: M.mine(M.me()).some(j => j.bill === n), nate: M.mine('Nate').some(j => j.bill === n) }; }", j['bill'])
          ok(r['leads'] == [name] and r['mine'] and not r['nate'], f'{tag}: leads it now, has the work, and Nate has not', r); said = t.pg.inner_text('body'); ok(f'You lead {j["bill"]} now, not Nate' in said.replace('\xa0', ' ') or f'You lead {j["bill"]}, not Nate' in said.replace('\xa0', ' '), f'{tag}: the line says so', said[-300:])
          t.pg.locator('button:visible', has_text=re.compile(r'^Undo')).first.click(); t.pg.wait_for_timeout(900); ok(t.pg.evaluate("n => window.__nextup.M.bill(n).leads", j['bill']) == ['Nate'], f'{tag}: Undo gives it back to Nate')
        t.done(name)
    t = Practice(p, 'JM'); j = JOBS(t)[0]
    for v in ('leaf', 'open'):      # both open its page since R-451
        t.pg.evaluate("([v, n]) => window.__nextup.APP[v]('bill', n)", [v, j['bill']]); t.pg.wait_for_timeout(800); w = '#v-bill'
        ok(j['bill'] in t.text(w) and 'Nate leads' in t.text(w) and not t.pg.locator(f'{w} [data-do=takeover], {w} [data-do=lead], {w} [data-do=picklead], {w} [data-a^="billmenu-lead:"]').count(), f'James: no way to take it, {v}', t.text(w)[:300])
    r = t.pg.evaluate("""async ([id, n]) => { const A = await import('/nextup2/act.js'), M = window.__nextup.M, out = []; for (const f of [() => A.take(id), () => A.lead(n), () => A.lead(n, M.me(), true), () => A.unlead(n, 'Nate')]) { try { await f(); out.push('done'); } catch (e) { out.push(e.message); } } return [out, M.bill(n).leads]; }""", [j['id'], j['bill']])
    ok(r[1] == ['Nate'] and 'done' not in r[0] and 'only Kris, Jaylen or Jess can take it over from Nate' in r[0][1], 'James: the actions refuse it too, and say who can', r)
    n = t.js("return M.bills().find(b => b.leads.length === 1 && b.leads[0] === 'Rick' && b.stage !== 'stopped').number"); t.pg.evaluate("n => window.__nextup.APP.open('bill', n)", n); t.pg.wait_for_timeout(800); ok(t.pg.locator('#v-bill [data-do=u-menu][data-a^="billmenu-lead:"]').count() == 1, 'James: who leads a teammate’s bill can still be changed, as before'); t.done('James')

@test
def takeover_live(p):
    """the real tracker: a second looker takes it; the lead is written there, new one first, and the old one taken off. Somebody else is not offered it"""
    def setup(rec, role):
        quiet(rec); me = rec.me; me['is_admin'] = False; me['can_approve'] = False; me['is_reviewer'] = role; nt = by(rec, 'RK'); nt['is_admin'] = True; b = fresh(rec); lead(rec, b, nt['id']); hearing(rec, b, days=4); return b
    for role in (True, False):
        t = Page(p, setup=lambda rec: setup(rec, role)); n = key(t.x); t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", n); t.pg.wait_for_timeout(600); c = t.pg.locator('#v-bill [data-do=takeover]').count()
        if not role: ok(not c and not t.pg.locator('#v-bill [data-do=lead], #v-bill [data-a^="billmenu-lead:"]').count(), 'live: not offered to anybody else', t.text('#v-bill')[:300]); t.done('live, not'); continue
        ok(c == 1, 'live: offered to whoever gives the second approval', t.text('#v-bill')[:300]); t.press('#v-bill [data-do=takeover]', 1500); w = t.rec.writes_to('bill_assignments')
        ok(len(w) >= 2 and t.pg.evaluate("n => window.__nextup.M.isLead(window.__nextup.M.bill(n)) && window.__nextup.M.bill(n).leads.length === 1", n), 'live: the lead is written, and is one person', w or t.said()); t.done('live')

@test
def nudged_one(p):
    """two people can give the second approval: the page of one nudges that one, and says nothing of the other"""
    t = Practice(p, 'KV'); id = t.js("const j = M.state().jobs.find(j => !j.done && j.kind === 'second' && M.others(j).length === 2 && !M.has(j)); j.behind = true; return j.id")
    BTN = lambda p: f'#v-teammate [data-do=leaf][data-a=nudge][data-b="{id}|{p}"]'
    for who, other in (('Jess', 'Jaylen'),):
        t.pg.evaluate("p => window.__nextup.APP.leaf('person', p)", who); t.pg.wait_for_timeout(500); t.press(BTN(who), 500); x = t.text('#leaf'); ok(f'@{who}' in t.text('#leaf .nudge-words') and f'Send to {who}' in x and t.text('#leaf-title') == f'Nudge {who}', 'nudge: from Jess’s page it goes to Jess', x)
        t.press('#leaf [data-do=nudge-send]', 900); t.js(f"M.state().jobs.find(j => j.id === '{id}').behind = true"); r = t.pg.evaluate("id => window.__nextup.M.state().jobs.find(j => j.id === id).nudged", id); ok(r == [who], 'nudge: only Jess is marked', r)
        t.js(f"M.state().jobs.find(j => j.id === '{id}').behind = true; APP.leaf('person', '{other}')"); t.pg.wait_for_timeout(500); ok(t.pg.locator(BTN(other)).count() == 1, 'nudge: Jaylen’s page still offers it', t.text('#v-teammate')[:300])
    t.done('nudge')

@test
def words(p):
    """names keep their capitals; who is writing signs; what went in is what is read later; words not sent are found again"""
    t = Practice(p, 'KR'); s = t.js("return M.inWords({ num: 'HB 1699', name: 'Farm to Families food program' })"); ok(s == 'HB 1699 (Farm to Families food program)', 'the first line keeps the name as written', s)
    r = t.js("const b = M.bill('SB 11'), f = (title) => M.lineOf(Object.create(b, { about: { value: '' }, raw: { value: { ...b.raw, title } } })); return [f('RELATING TO MEDICAID.'), f('RELATING TO HAWAII STATE HOSPITAL.'), f('RELATING TO WILDFIRE.')]"); ok('to Medicaid' in r[0] and 'to Hawai' in r[1] and 'to wildfire' in r[2], 'an email to a chair: a name keeps its capital, other words do not', r)
    r = t.pg.evaluate("""async () => { const { store } = await import('/nextup2/keep.js'), M = window.__nextup.M, b = M.bills().find(b => b.past.some(p => p.draft)), p = b.past.find(p => p.draft); store.words[p.draft.id] = ['One of our own words.', 'Two.']; window.__nextup.APP.leaf('past', p.draft.id); await new Promise(r => setTimeout(r, 600)); return document.querySelector('#leaf').innerText; }""")
    ok('One of our own words.' in r and 'Sample paragraph' not in r and 'are a sample' not in r, 'filed testimony shows the words it went in with', r[:400]); t.pg.keyboard.press('Escape'); t.pg.wait_for_timeout(400)
    r = t.pg.evaluate("async () => { const { KIT } = await import('/nextup2/kit.js'), M = window.__nextup.M, j = M.mine('Kris').find(j => /^(write|fix)$/.test(j.kind)); return KIT.signs(Object.create(j, { by: { value: 'Rick' } })); }"); ok(r == 'Kris, HIPHI', 'whoever writes it signs it', r)
    n = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), { typed } = await import('/nextup2/keep.js'), M = window.__nextup.M, nt = S.advocates.find(a => a.is_admin), l = M.bills().filter(b => b.stage !== 'stopped' && !M.talk(b.number).length).slice(0, 2);
      l.forEach((b, i) => { (S.messages[b.id] ||= []).push({ id: 'm' + i, bill_id: b.id, advocate_id: nt.id, body: '@Kris what do you think?', created_at: new Date(Date.now() - 6e4 * (i + 1)).toISOString() }); }); M.refresh('own'); const l2 = l.map(b => b.number); typed('d:say:' + l2[0], 'Yes, go ahead.'); window.__nextup.APP.leaf('message', l2[1]); await new Promise(r => setTimeout(r, 500)); return l2; }""")
    ok(f'Not sent yet: your words on {n[0]}' in t.text('#leaf').replace('\xa0', ' '), 'an answer not sent is named where the next message is read', t.text('#leaf')[-300:]); t.press(f'#leaf .ms-link >> text={n[0].replace(" ", chr(160))}', 800); ok('Yes, go ahead.' in [x.input_value() for x in t.pg.locator('#v-bill textarea').all()], 'and it opens with its words'); t.done('words')

@test
def asked_line(p):
    """several hearings asked for with one email are all named; the bills still without an answer open on the date they are about"""
    t = Practice(p, 'KV'); r = t.pg.evaluate("""async () => { const m = await import('/nextup2/m.js'), M = window.__nextup.M; M.logOf().push({ n: 9001, who: M.me(), at: Date.now(), t: M.now(), finish: true, kind: 'ask', bill: 'HB 1', job: 'x', say: 'Hearings asked for on HB 1 and HB 2', day: 0 }); M.logOf().at(-1).at = M.now(); return M.doneToday().length; }"""); print('    ', r)
    s = allwith(t); ok('Hearings asked for on HB 1 and HB 2' in s, 'what was done today names every bill', [r, s[-300:]]); t.b.close()
    t = Practice(p, 'KV'); g = t.pg.evaluate("async () => { const C = await import('/nextup2/count.js'), x = C.byGate(C.ours('me')).at(-1); return [x.gate.id, x.list.map(b => b.number).sort()]; }"); t.pg.evaluate("g => window.__nextup.APP.verbs.togate(g)", g[0]); t.pg.wait_for_timeout(700); l = sorted(t.pg.evaluate("() => [...document.querySelectorAll('#v-bills .li-r')].map(e => e.dataset.key)")); ok(l == g[1] and f'by={g[0]}' in t.pg.evaluate('location.hash'), 'Bills opens on the date asked for, with the bills that stop there', [g, l]); t.done('asked')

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
        foot = allwith(t); ok(('No testimony went in' in foot and n in foot) == (who == 'RK'), f'{who}: All with you says it to the lead, not to everybody', foot); t.shot(f'missed-{who}-{size[0]}')
        t.pg.evaluate("window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(600); s = t.text('#page'); ok('No testimony went in' in s and 'It waited for a second approval' in s and n in s, f'{who}: Team says it to everybody, with where it had got to', s[:400]); t.shot(f'missed-team-{who}-{size[0]}')
        t.pg.evaluate("n => { const A = window.__nextup.APP; A.leaf('bill', n); A.to(location.hash.split('?')[0] + '/facts'); }", n); t.pg.wait_for_timeout(600); ok('No testimony went in for this hearing' in t.text('#v-bill'), f'{who}: the bill says it', t.text('#v-bill')[:500]); t.done(f'missed {who}')

@test
def messages(p):
    """a message that was read stays read at the next stop; after sending, the cursor does not hold back what others do"""
    t = Practice(p, 'KR'); n = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, nt = S.advocates.find(a => a.is_admin), b = M.bills().find(b => b.stage !== 'stopped' && !M.talk(b.number).length); (S.messages[b.id] ||= []).push({ id: 'm1', bill_id: b.id, advocate_id: nt.id, body: '@Kris what do you think?', created_at: new Date(Date.now() - 6e4).toISOString() }); M.refresh('own'); return b.number; }"""); had = t.js('return M.unread().length')
    t.pg.evaluate("async n => { await (await import('/nextup2/act.js')).seen(n); (await import('/staff6/data.js')).S.chatSeen = {}; window.__nextup.M.refresh('own'); }", n); ok(t.js('return M.unread().length') == had - 1, 'read stays read, also when the page is loaded again')
    t.pg.evaluate("n => window.__nextup.APP.leaf('message', n)", n); t.pg.wait_for_timeout(500); t.pg.locator('#leaf textarea').first.fill('Yes.'); t.press('#leaf [data-do=tell]', 900); ok(not t.js('return APP.busy()') and 'Yes.' in t.text('#leaf'), 'after sending nothing holds the page', t.js('return document.activeElement.outerHTML.slice(0, 200)')); t.done('messages')

@test
def message_lines(p):
    """practice: whoever the sender is told gets it is shown it; three lines, then the rest in one (R-440)"""
    for size in (LAPTOP, PHONE):
        t = Practice(p, 'KR', size); r = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, rk = S.advocates.find(a => a.initials === 'RK'), kr = M.me();
          const had = M.unread().length, l = M.bills().filter(b => b.position !== 'm' && b.leads.includes(kr) && !M.talk(b.number).length).slice(0, 5);
          l.forEach((b, i) => { (S.messages[b.id] ||= []).push({ id: 'ml' + i, bill_id: b.id, advocate_id: rk.id, body: `Number ${i}: can you look today?`, created_at: new Date(Date.now() - 6e4 * (i + 1)).toISOString() }); }); M.refresh('own');
          return { had, n: l.length, now: M.unread().length }; }""")
        t.pg.wait_for_timeout(600); ok(r['n'] == 5 and r['now'] == r['had'] + 5, f'{size[0]}: five notes without an @ are unread for the lead', r)
        # Since R-451 the first page has one line for them on the phone, and only the number beside the name on the laptop; both open the newest.
        if size == PHONE: x = t.text('#v-next-up .nx-mail').replace('\xa0', ' '); n = t.pg.locator('#v-next-up .nx-msg:not(.nx-msg-more):visible').count(); ok(n == 1 and 'Rick' in x and 'Number 0' in x and f'and {r["now"] - n} more' in x, f'{size[0]}: one line, the newest, and the rest counted in one', [n, x])
        else: ok(not t.pg.locator('#v-next-up .nx-msg:visible').count(), f'{size[0]}: the first page keeps to the work')
        ok(t.text('#word') == str(r['now']), f'{size[0]}: the number agrees', [t.text('#word'), r]); t.shot(f'msg-many-{size[0]}')
        if size == PHONE: t.press('#v-next-up .nx-msg-more', 900); x = t.text('#leaf'); ok(f'Number {n}' in x and 'Number 0' not in x, f'{size[0]}: "and {r["now"] - n} more" opens the first one that is not spelled out', [n, x[:300]])
        else: t.press('#word', 900); x = t.text('#leaf'); ok('Number 0' in x, f'{size[0]}: the number opens the newest', x[:300])
        # Every kind of job a nudge can be about is known by the words the nudge is written in.
        unknown = t.pg.evaluate("""async () => { const M = window.__nextup.M, A = await import('/nextup2/act.js'), all = M.state().jobs.concat(M.state().tell || []), any = all.find(j => M.chairsOf(j.b).length);
          return Object.keys(M.KIND).filter(k => { const b = k === 'no' ? { ...any.b, ask: { each: Object.fromEntries(M.chairsOf(any.b).map(id => [id, { word: 'said_no' }])) } } : any.b, j = all.find(j => j.kind === k) || { ...any, kind: k, b, d: null, more: [] };
            const got = M.nudgeOf({ text: A.nudgeSays(j, 'May'), bill: j.bill }); return got !== (k === 'late' ? 'file' : k); }); }""")
        ok(not unknown, f'{size[0]}: a nudge of every kind is known for what it asks', unknown); t.done(f'message lines {size[0]}')
    # A request a minute old on a practice letter, approved: it stops counting and says so (practice letters are stamped as made when the page loads).
    t = Practice(p, 'KR', LAPTOP); r = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, A = await import('/nextup2/act.js'), W = await import('/nextup2/words.js');
      const j = M.state().jobs.find(j => !j.done && j.kind === 'approve' && j.ids.includes(M.idOf(M.me()))); (S.messages[j.b.id] ||= []).push({ id: 'ap', bill_id: j.b.id, advocate_id: M.idOf('Rick'), body: A.nudgeSays(j, M.me()), created_at: new Date(Date.now() - 6e4).toISOString() }); M.refresh('own');
      if (W.on()) await W.check(j.d); await A.finish(j.id); M.refresh('own'); return [M.became(M.state().messages.find(m => m.id === 'ap')), M.unread().some(m => m.id === 'ap')]; }""")
    ok('You approved it' in r[0] and not r[1], 'practice: an approval asked for and given', r); t.done('message lines approved')

@test
def nothing_slides_under_the_hand(p):
    """a teammate's change moves the rows of Team: a press already on its way does nothing and says so; a moment later the same place answers again; the keyboard is not held back"""
    for size in (LAPTOP, PHONE):
        t = Practice(p, 'KR', size); t.pg.evaluate("window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(900)
        SPOTS = "() => [...document.querySelectorAll('.view:not([hidden]) [data-do]')].map(e => [e, e.getBoundingClientRect()]).filter(([e, r]) => r.width && r.top > 120 && r.bottom < innerHeight - 90).map(([e, r]) => ({ k: [e.dataset.do, e.dataset.a, e.dataset.b].join('|'), x: r.left + r.width / 2, y: r.top + r.height / 2 }))"
        was = t.pg.evaluate(SPOTS); ok(len(was) > 2, f'{size[0]}: Team has rows', was)
        # What a teammate finishes goes from the top of the list, as Nate's filing did. Everything below moves up.
        t.pg.evaluate("() => { const l = document.querySelector('.view:not([hidden])'), M = window.__nextup.M; window.__cut = [...l.querySelectorAll('[data-do]')][0]; }")
        gone = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, js = M.state().jobs.filter(j => !j.done && j.d && !M.has(j)); js.forEach(j => { j.d.status = 'filed'; j.d.filed_at = new Date().toISOString(); j.d.filed_by = j.d.submitted_by; }); M.refresh('theirs'); return js.length; }""")
        AT = "([x, y]) => { const e = document.elementFromPoint(x, y)?.closest('[data-do]'); return e ? [e.dataset.do, e.dataset.a, e.dataset.b].join('|') : null; }"
        l = [(s, t.pg.evaluate(AT, [s['x'], s['y']])) for s in was]; l = [(s, k) for s, k in l if k and k != s['k']]
        if not l: ok(True, f'{size[0]}: no other button stands where one was, so a second press can hit none'); t.b.close(); continue
        s, k = l[0]; t.pg.evaluate("() => { window.__did = []; const v = window.__nextup.APP.verbs; Object.keys(v).forEach(n => { const f = v[n]; v[n] = (...a) => { window.__did.push(n); return f(...a); }; }); }"); t.pg.wait_for_timeout(1300); t.pg.evaluate("window.__nextup.M.refresh('theirs')")
        # drawn once more with nothing moved: that alone holds nothing back
        t.pg.mouse.click(s['x'], s['y']); t.pg.wait_for_timeout(300); free = t.pg.evaluate("window.__did.length"); ok(free >= 1, f'{size[0]}: a redraw that moves nothing lets the press through', [k, free]); t.b.close()
        t = Practice(p, 'KR', size); t.pg.evaluate("window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(900); t.pg.evaluate("() => { window.__did = []; const v = window.__nextup.APP.verbs; Object.keys(v).forEach(n => { const f = v[n]; v[n] = (...a) => { window.__did.push(n); return f(...a); }; }); }"); t.pg.mouse.move(s['x'], s['y'])
        t.pg.evaluate("""async () => { const M = window.__nextup.M; M.state().jobs.filter(j => !j.done && j.d && !M.has(j)).forEach(j => { j.d.status = 'filed'; j.d.filed_at = new Date().toISOString(); j.d.filed_by = j.d.submitted_by; }); M.refresh('theirs'); M.refresh('theirs'); }""")
        t.pg.mouse.click(s['x'], s['y']); t.pg.wait_for_timeout(250); ok(not t.pg.evaluate("window.__did.length") and 'Nothing was pressed' in t.pg.inner_text('#undo'), f'{size[0]}: the press on its way does nothing, and the page says so', [k, t.pg.evaluate("window.__did"), t.pg.inner_text('#undo')]); t.shot(f'just-changed-{size[0]}')
        t.pg.wait_for_timeout(1300); t.pg.mouse.click(s['x'], s['y']); t.pg.wait_for_timeout(300); ok(t.pg.evaluate("window.__did.length") >= 1, f'{size[0]}: a moment later it answers'); t.done(f'slides {size[0]}')

@test
def what_you_opened(p):
    """what the page brings in for the person who opened it may be pressed at once; but when that pushes a button away, the press meant for it does nothing. Always from a slow answer, so that the test does not hang on luck"""
    for size in (LAPTOP, PHONE):
        t = Practice(p, 'KR', size); t.pg.evaluate("() => { window.__did = []; const v = window.__nextup.APP.verbs; Object.keys(v).forEach(n => { const f = v[n]; v[n] = (...a) => { window.__did.push(n + '|' + a[0]); return f(...a); }; }); }"); t.pg.wait_for_timeout(300)
        # A place where nothing can be pressed: a button comes to stand there with the redraw, as Track did.
        put = lambda why, move: t.pg.evaluate("""([why, move]) => { const M = window.__nextup.M, l = document.body; const mk = (k, y) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.do = 'hush'; b.dataset.a = k; b.dataset.try = k; b.style.cssText = `position:fixed;left:40px;top:${y}px;width:200px;height:48px;z-index:9999`; l.append(b); return b; };
          l.querySelectorAll('[data-try]').forEach(b => b.remove()); if (move) mk('a', 300); window.__late = () => { l.querySelectorAll('[data-try]').forEach(b => b.remove()); mk('b', 300); if (move) mk('a', 400); }; if (!window.__hooked) { window.__hooked = true; const d = window.__nextup.APP.draw; window.__nextup.APP.draw = () => { d(); if (window.__late) { const f = window.__late; window.__late = null; f(); } }; } M.refresh(why); }""", [why, move])
        for why, move, goes in (('fetched', False, True), ('fetched', True, False), ('poll', False, False), ('poll', True, False)):
            t.pg.wait_for_timeout(1300); t.pg.evaluate("window.__did = []"); t.pg.evaluate("document.querySelector('#undo').hidden = true"); put(why, move); there = t.pg.evaluate("document.elementFromPoint(140, 324)?.dataset.a"); t.pg.mouse.click(140, 324); t.pg.wait_for_timeout(200); did = t.pg.evaluate("window.__did")
            ok(there == 'b' and (('hush|b' in did) == goes), f'{size[0]}: {"what you opened comes" if why == "fetched" else "a teammate changes something"}, {"and pushes away the button you aimed at" if move else "on an empty place"}: {"pressed" if goes else "refused"}', [there, did])
        t.done(f'opened {size[0]}')

@test
def open_job_stays(p):
    """something more urgent arrives from a teammate: the open job stays where it is and the new one joins the list; after a look at another page the most urgent one is open again"""
    for size in (LAPTOP, PHONE):
        t = Practice(p, 'KR', size); OPEN = "return document.querySelector('#v-next-up .job.open').dataset.k.slice(4)"; cur = t.js(OPEN); t.pg.mouse.move(300, 300)
        r = t.pg.evaluate("""async cur => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, l = M.mine('Kris').filter(j => j.d && j.h && j.id !== cur && j.bill !== M.anyJob(cur).bill), j = l[l.length - 1], h = S.hearings.find(h => h.id === j.h.id); h.scheduled_at = new Date(Date.now() + 26 * 36e5).toISOString(); h.testimony_deadline = new Date(Date.now() + 36e5).toISOString(); const c = M.anyJob(cur), o = S.hearings.find(h => h.id === c.h?.id); if (o) { o.scheduled_at = new Date(Date.now() + 5 * 864e5).toISOString(); o.testimony_deadline = new Date(Date.now() + 4 * 864e5).toISOString(); } M.refresh('theirs'); return { sent: j.id, first: M.nextUp()[0].id }; }""", cur)
        t.pg.wait_for_timeout(300); ok(r['first'] != cur, f'{size[0]}: something more urgent has come', [cur, r]); ok(t.js(OPEN) == cur, f'{size[0]}: the open job stays', [cur, t.js(OPEN)]); ok(t.pg.locator(f'#v-next-up :is([data-j="{r["first"]}"], [data-do=nx-open][data-a="{r["first"]}"])').count() >= 1, f'{size[0]}: and the new one is on the page'); t.shot(f'open-job-stays-{size[0]}')
        t.pg.evaluate("window.__nextup.APP.go('week')"); t.pg.wait_for_timeout(500); t.pg.evaluate("window.__nextup.APP.go('next-up')"); t.pg.wait_for_timeout(500); ok(t.js(OPEN) == r['first'], f'{size[0]}: back from Week, the most urgent one is open', [r, t.js(OPEN)]); t.done(f'stays {size[0]}')

@test
def read_and_approve(p):
    """testimony that waits for you, read in the panel beside the bill, can be approved there; somebody who may not is not offered it; and once it is filed nobody is said to file it next"""
    t = Practice(p, 'KR'); j = t.js("const j = M.mine('Kris').find(j => j.kind === 'approve'); return { id: j.id, bill: j.bill }")
    t.pg.evaluate("n => window.__nextup.APP.leaf('past', n + '|now')", j['bill']); t.pg.wait_for_timeout(600); b = t.pg.locator(f'#leaf .p-foot [data-do=main][data-a="{j["id"]}"]'); ok(b.count() == 1 and b.first.inner_text().strip().startswith('Approve'), 'Approve stands under the words', t.text('#leaf')[-200:]); t.shot('read-and-approve')
    b.first.click(); t.pg.wait_for_timeout(900); s = t.pg.evaluate("async id => { const { S } = await import('/staff6/data.js'); return Object.values(S.drafts).flat().find(d => d.id === id).status; }", j['id']); ok(s in ('second_review', 'approved'), 'and it approves', s); t.done('approve in the panel')
    t = Practice(p, 'JM'); t.pg.evaluate("n => window.__nextup.APP.leaf('past', n + '|now')", j['bill']); t.pg.wait_for_timeout(600); ok(not t.pg.locator('#leaf .p-foot [data-do=main]').count(), 'James is not offered it', t.text('#leaf')[-200:]); t.b.close()
    t = Practice(p, 'KR'); cur = t.js("return M.mine('Kris').find(j => j.kind === 'approve').id"); t.pg.evaluate("id => window.__nextup.APP.verbs['nx-open'](id)", cur); t.pg.wait_for_timeout(900); t.press('#v-next-up .open .acts .btn.main', 900)
    t.pg.evaluate("async id => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, d = Object.values(S.drafts).flat().find(d => d.id === id); d.status = 'filed'; d.filed_by = d.submitted_by; d.filed_at = new Date().toISOString(); M.refresh('theirs'); }", cur); t.pg.wait_for_timeout(500); s = t.text('#v-next-up .stage'); ok('filed it' in s and 'it next' not in s, 'after the filing the card says who filed it', s[:250]); t.done('filed it')

@test
def name_waits(p):
    """a short name that waits for an admin is said on the bill and stands in the box; a bill without one has an empty box"""
    t = Practice(p, 'KV'); n = t.js("return M.bills().find(b => !b.named && b.stage !== 'stopped').number"); LEAF = "n => window.__nextup.APP.leaf('bill', n)"; t.pg.evaluate(LEAF, n); t.pg.wait_for_timeout(600)
    pen = lambda: (t.pg.evaluate("n => window.__nextup.APP.leaf('billmenu-name', n)", n), t.pg.wait_for_timeout(500)); pen(); box = t.pg.locator('#leaf .u-form input'); ok(box.input_value() == '' and 'Without one it is called' in t.text('#leaf'), 'no name yet: the box is empty, and says what the bill is called without one', [box.input_value(), t.text('#leaf')[:200]])
    box.fill('A plain short name'); t.press('#leaf .u-send', 1000); t.pg.locator('#v-bill [data-a^="billmenu-more:"]').click(); t.pg.wait_for_timeout(300); s = t.text('#u-menu'); ok('Short name' in s and 'Waits for a yes' in s, 'the bill says that the name waits', s[:300]); t.shot('name-waits'); t.pg.keyboard.press('Escape')
    pen(); ok(t.pg.locator('#leaf .u-form input').input_value() == 'A plain short name' and '“A plain short name” Waits for an admin’s yes' in t.text('#leaf').replace('\xa0', ' '), 'and the box holds it, and says so', t.text('#leaf')[:200]); t.done('name')

@test
def chair_says_first(p):
    """a chair names a day before anybody asked: the bill has a place for it (Patti, 9 Feb). A wrong answer can be taken back without guessing the right one (Kevin, 11 Feb)"""
    t = Practice(p, 'KR'); n = t.js("const l = M.state().jobs.filter(j => j.kind === 'ask' && !j.done && M.chairsOf(j.b).length === 1 && !M.told(M.wordOf(j.b, M.chairsOf(j.b)[0])) && !M.jobsFor(j.bill).some(x => x.kind !== 'ask' && !x.done)); return l.length ? l[0].bill : ''"); ok(bool(n), 'a bill whose chair nobody asked yet', n)
    see = lambda: sheet(t, billat(n, 'decides'), '#v-bill')
    s = see(); b = t.pg.locator('#v-bill .p-promise button', has_text='already answered? Write it down'); ok(b.count() == 1 and 'asked ' not in t.text('#v-bill .p-promise'), 'the bill has a place for it, and does not say that somebody asked', s[:500]); t.shot('chair-says-first')
    b.click(); t.pg.wait_for_timeout(400); w = t.pg.locator('#v-bill .p-answer button'); ok(w.all_inner_texts() in (['Will hear it', 'Said no'], ['Will hold the vote', 'Said no']), 'the two answers, and nothing to take back yet', w.all_inner_texts())
    w.nth(1).click(); t.pg.wait_for_timeout(1000); s = see(); ok('said no' in s, 'the no stands on the bill', s[:500])
    t.press('#v-bill .p-promise [data-key^="ans:"]', 400); ok(t.pg.locator('#v-bill .p-answer button').count() == 2, 'nobody asked, so there is no "No answer yet"')
    n = t.js("return M.bills().find(b => b.ask && b.ask.asked && b.stage === 'second' && M.chairsOf(b).length === 1 && !M.hearingsOf(b.number).length).number"); see(); t.press('#v-bill .p-promise [data-key^="ans:"]', 400); t.pg.locator('#v-bill .p-answer button').nth(1).click(); t.pg.wait_for_timeout(1000)
    s = see(); ok('said no' in s, 'a bill that was asked about, with a no', [n, s[:300]]); t.press('#v-bill .p-promise [data-key^="ans:"]', 400); w = t.pg.locator('#v-bill .p-answer button'); ok(w.all_inner_texts()[-1:] == ['No answer yet'], 'a wrong one can be taken back', w.all_inner_texts()); t.shot('chair-take-back')
    w.nth(2).click(); t.pg.wait_for_timeout(1000); s = see(); ok('said no' not in t.text('#v-bill .p-promise'), 'the no is gone from the bill', s[:500]); ok(t.js(f"const b = M.bill('{n}'); return !!b.asked && !b.refused && !b.promised"), 'the bill waits for an answer again'); t.done('chair first')

@test
def alerts_are_your_own(p):
    """on a record a team shares, one person's "only the bills I lead" is not everybody's (James, 10 Feb)"""
    t = Practice(p, 'JM'); t.js("window.__nextup.APP.go('me/alerts')"); t.pg.wait_for_timeout(600); t.press('#v-me-alerts [data-do=alertfor][data-a=lead]', 900); ok(t.pg.locator('#v-me-alerts [data-do=alertfor][data-a=lead]').get_attribute('aria-pressed') == 'true', 'James keeps to the bills he leads')
    r = t.pg.evaluate("async () => { const { S } = await import('/staff6/data.js'), { store } = await import('/nextup2/keep.js'); return [Object.keys(store.alerts), S.me.id, store.alerts[S.me.id].alerts_for]; }"); ok(r[0] == [r[1]] and r[2] == 'lead', 'kept under his name only', r)
    t.press('#v-me-alerts [data-do=alert][data-a=due]', 800); ok(t.pg.locator('#v-me-alerts [data-do=alertfor][data-a=lead]').get_attribute('aria-pressed') == 'true', 'and another switch does not lose it'); t.done('alerts own')

@test
def in_plain_words(p):
    """the reason a new bill came up is a word that stands in it; names keep their capitals; one email about many bills says what they are"""
    t = Practice(p, 'KR'); r = t.js("return ['RELATING TO THE UNIVERSITY OF HAWAII.', 'RELATING TO HAWAIIAN HOME LANDS ON KAUAI.', 'RELATING TO SNAP.', 'RELATING TO MINORS.'].map(title => M.titled({ title, bill_number: 'SB1' }))"); ok(r == ['The University of Hawaiʻi', 'Hawaiian home lands on Kauaʻi', 'SNAP', 'Minors'], 'a title keeps the capitals of names', r)
    r = t.pg.evaluate("""async () => { const M = window.__nextup.M, j = M.state().jobs.find(j => j.kind === 'ask' && M.withIt(j).length > 2), l = M.state().jobs.filter(x => x.kind === 'ask');
      return [3, 7, 12, 40].map(n => { const t = M.billLines(l.slice(0, n)); return [n, t.split('\\n').length, encodeURIComponent(t).length, t.split('\\n').every(x => /^- [HS]B \\d+$/.test(x)), t.split('\\n').every(x => /^- [HS]B \\d+(:|, relating to) /.test(x)), t.slice(0, 200)]; }); }""")
    ok(all(x[0] == x[1] for x in r) and r[0][4] and r[1][4] and all(x[2] < 1000 or x[3] for x in r), 'many bills in one email: what they are, as long as it fits, and only then bare numbers', r)
    r = t.pg.evaluate("""() => { const M = window.__nextup.M, j = M.state().jobs.find(j => j.kind === 'ask' && !j.done && M.reach(j).email.length), b = j.b, first = M.mail(j).join(' '); const none = M.askAgain(b);
      b.ask = { ...(b.ask || {}), each: Object.fromEntries(M.chairsOf(b).map(id => [String(id), { word: 'asked', at: M.now() }])) }; const a = M.askAgain(b); return [first, none && decodeURIComponent(none.href), a && decodeURIComponent(a.href)]; }""")
    ok('following up' not in r[0] and r[1] is None and r[2] and 'I am following up on our earlier request. On behalf of' in r[2], 'asking again says that it is the second time, and a first ask does not', r)
    r = t.pg.evaluate("""async () => { const { mentions } = await import('/nextup2/sort.js'), b = (title, description) => ({ title, description }); return [mentions(b('RELATING TO FLUORIDATION.', 'Requires suppliers to fluoridate.'), 'fluorid'), mentions(b('RELATING TO TRAINING.', 'Training for behavioral health specialists.'), 'oral health'), mentions(b('RELATING TO ORAL HEALTH.', ''), 'oral health'), mentions(b('RELATING TO HEALTH.', ''), 'tobacco')]; }""")
    ok(r == ['fluoridation', '', 'oral health', 'tobacco'], 'why a bill came up: the word that stands in it, and nothing for a word inside another', r); t.done('plain words')

@test
def read_right(p):
    """a day next week stands with its date; the count of missed testimony is the one Team shows; a change note being typed leaves a teammate's earlier one alone; two who may look are not said to start it"""
    t = Practice(p, 'KR'); r = t.js("return M.mine('Kris').map(j => [j.bill, M.dayOf(M.due(j).t), M.dayOnly(M.due(j).t)])"); allwith(t); s = t.pg.locator('#v-next-up-all .wy-row .wy-t').all_inner_texts(); f = [x for x in s if re.search(r'^\w{3} \d+( \w+)?$', x)]
    ok(bool(f) == any(d > 1 for _, d, o in r), 'a later day stands with its date', [r, s]); ok(all(re.search(r'^(\d+:\d\d\s[AP]M|Late|Today|Tomorrow|\w{3} \d+( \w+)?|\d+|)$', x.strip()) for x in s), 'today is a time, a late one says until when, tomorrow a word', s); t.shot('dates')
    n = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, seen = new Set(), l = M.state().jobs.filter(j => /^(approve|second)$/.test(j.kind) && !j.done && j.h && !seen.has(j.h.id) && seen.add(j.h.id)).slice(0, 3), id = w => S.advocates.find(a => a.initials === w).id;
      l.forEach((j, i) => { S.assignments[j.b.id] = [id(i < 2 ? 'KR' : 'MR')]; if (i > 1) j.d.submitted_by = id('MR'); const h = S.hearings.find(h => h.id === j.h.id); h.scheduled_at = new Date(Date.now() - 5 * 36e5).toISOString(); h.testimony_deadline = null; }); M.refresh('own'); window.__nextup.APP.draw(); const g = M.missedLately(); return [g.length, g.filter(x => x.mine).length]; }""")
    t.pg.wait_for_timeout(500); foot = allwith(t); team = sheet(t, '#picture/team', '#v-picture-team'); ok(n[1] >= 2 and foot.count('No testimony went in') == n[1], 'All with you names each one that concerns you', [n, foot[-400:]]); miss = t.pg.evaluate("() => { const h = [...document.querySelectorAll('#v-picture-team aside h2')].find(e => e.textContent === 'No testimony went in'); return h ? h.nextElementSibling.children.length : 0; }"); ok(miss == n[0], 'and Team lists every one', [n, miss, team[-300:]]); t.done('read right')
    t = Practice(p, 'NT'); allwith(t); b = t.pg.locator('#v-next-up-all button', has_text='to approve').last; n = int(b.inner_text().split()[0]); b.click(); t.pg.wait_for_timeout(1200); l = t.pg.locator('#v-bills-testimony .li-r'); ok(l.count() == n and l.first.is_visible(), f'{n} wait to be approved: the press opens the list they stand on', t.text('#v-bills-testimony')[:300]); t.shot('to-approve'); t.done('to approve')

@test
def nothing_left_out(p):
    """past the Capitol's deadline is behind, also when only the filing is left; one email asks for every bill it says; the side panel says that the team wrote; whoever may finish it can do so from Next Up"""
    t = Practice(p, 'KR'); r = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, j = M.state().jobs.find(j => j.kind === 'file' && !j.done && j.h) || M.state().jobs.find(j => j.kind === 'second' && !j.done && j.h), d = Object.values(S.drafts).flat().find(d => d.id === j.d.id), h = S.hearings.find(h => h.id === j.h.id);
      Object.assign(d, { status: 'approved', filed_at: null }); h.notice_posted_at = new Date(Date.now() - 48 * 36e5).toISOString(); h.testimony_deadline = new Date(Date.now() - 2 * 36e5).toISOString(); h.scheduled_at = new Date(Date.now() + 3 * 36e5).toISOString(); M.refresh('own'); const x = M.jobsFor(j.bill).find(x => x.kind === 'late'); return [j.bill, !!x, !!x && M.behind().some(b => b.id === x.id)]; }""")
    ok(r[1] and r[2], 'approved and not filed, with the deadline gone: Team counts it as behind', r)
    r = t.pg.evaluate("""() => { const M = window.__nextup.M, l = M.state().jobs.filter(j => j.kind === 'ask' && !j.done && M.reach(j).email.length); return [Math.max(...l.map(j => M.withIt(j).length)), l.every(j => M.withIt(j).length === 1 + M.alsoAsk(j).length)]; }"""); ok(r[0] > 1 and r[1], 'one email asks for every bill the card counts', r)
    n = t.js("return M.bills().find(b => b.stage !== 'stopped' && !M.talk(b.number).length).number"); line = lambda: (t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", n), t.pg.wait_for_timeout(600))[1] or ' '.join(t.pg.locator('#v-bill [data-line=messages], #v-bill .ln-row:has-text("Messages")').first.inner_text().split())
    a = line(); t.pg.evaluate("async n => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, b = M.bill(n), who = S.advocates.find(a => a.initials === 'PH'); (S.messages[b.id] ||= []).push({ id: 'one', bill_id: b.id, advocate_id: who.id, body: 'The office called.', created_at: new Date().toISOString() }); M.refresh('own'); }", n); b = line(); ok(a != b and 'The office called.' in b, 'the line of messages says that somebody wrote about the bill', [a, b])
    t.done('nothing left out')

@test
def since_then(p):
    """a request read after it was done says so; "I'm going" lasts through a reload; a first testimony says before Approve that somebody looks at it after; a sitting for decision only asks for no testimony"""
    t = Practice(p, 'KR'); n = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, b = M.bills().find(b => b.past.some(p => p.draft && p.draft.filed_at) && !M.talk(b.number).length), d = b.past.map(p => p.draft).filter(d => d && d.filed_at).sort((x, y) => x.filed_at < y.filed_at ? 1 : -1)[0], who = S.advocates.find(a => a.initials === 'RK'), add = (id, ms) => (S.messages[b.id] ||= []).push({ id, bill_id: b.id, advocate_id: who.id, body: '@Kris file the testimony. 1 hour left.', created_at: new Date(Date.parse(d.filed_at) + ms).toISOString() });
      add('before', -36e5); M.refresh('own'); return [b.number, b.id]; }""")
    see = lambda: (t.pg.evaluate("n => window.__nextup.APP.leaf('message', n)", n[0]), t.pg.wait_for_timeout(700))[1] or t.text('#leaf'); ok('Since then: testimony filed by' in see(), 'a request from before the filing says that it was filed since', t.text('#leaf')[:300])
    t.pg.evaluate("async ([n, id]) => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M; S.messages[id].forEach(m => { m.created_at = new Date(Date.now() - 6e4).toISOString(); }); M.refresh('own'); }", n); f = t.js(f"return M.bill('{n[0]}').past.some(p => p.draft && M.toT(p.draft.filed_at) > M.now() - 1 / 60)"); ok(f or 'Since then' not in see(), 'one written after the filing does not', t.text('#leaf')[:300]); t.done('since then')
    t = Practice(p, 'KR'); n = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, j = M.mine('Kris').find(j => j.kind === 'approve' && j.d.submitted_at && j.d.submitted_by), me = S.advocates.find(a => a.initials === 'KR'), who = S.advocates.find(a => a.initials === 'JS'), at = Date.parse(j.d.submitted_at);
      S.messages[j.b.id] = [{ id: 'wrote', bill_id: j.b.id, advocate_id: who.id, body: '@Kris write the testimony. 4 hours left.', created_at: new Date(at - 36e5).toISOString() }]; M.refresh('own'); return [j.bill, M.nameOfId(j.d.submitted_by)]; }""")
    ok(f'Since then: {n[1]} wrote the testimony' in see(), 'a request to write it, read after somebody else had, says who wrote it', t.text('#leaf')[:300]); t.done('wrote since')
    t = Practice(p, 'SY'); h = t.js("return M.hearings().find(h => h.at > M.now() && h.bills.length).id"); go = lambda: (t.pg.evaluate("h => window.__nextup.APP.leaf('hearing', h)", h), t.pg.wait_for_timeout(600))
    go(); t.pg.locator('#v-hearing button', has_text='I’m going').first.click(); t.pg.wait_for_timeout(900); t.pg.reload(wait_until='load'); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=30000); t.pg.wait_for_timeout(900); go(); ok('I’m not going' in t.text('#v-hearing'), '"I’m going" is still there after a reload', t.text('#v-hearing')[-300:]); t.done('going')
    t = Practice(p, 'KR'); r = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, j = M.mine('Kris').find(j => j.kind === 'approve'), l = S.drafts[j.b.id]; const keep = l.filter(d => d.id === j.d.id), h = S.hearings.find(h => h.id === j.d.hearing_id); h.testimony_deadline = new Date(Date.parse(h.scheduled_at) - 36e5).toISOString(); S.drafts[j.b.id] = keep; M.refresh('own'); const a = M.lookedAfter(M.job(j.id)); keep.push({ ...keep[0], id: 'older', status: 'filed', filed_at: new Date(Date.now() - 9e8).toISOString() }); M.refresh('own'); return [a, M.lookedAfter(M.job(j.id))]; }""")
    ok(re.fullmatch(r'The first testimony on this bill: (Jaylen|Jess|Jaylen or Jess|Jess or Jaylen) looks at it after you', r[0]) and r[1] == '', 'before Approve: a first testimony says who looks at it after, a later one says nothing', r)
    r = t.js("return ['2026-02-16', '2027-02-15', '2027-03-26', '2026-04-03', '2026-02-09', '2026-03-02'].map(M.holidayOf)"); ok(r == ['Presidents’ Day', 'Presidents’ Day', 'Prince Kūhiō Day', 'Good Friday', '', ''], 'holidays by name; a recess day of the Legislature is a working day', r)
    r = t.js("const T = d => d * 24 + 9, l = [...Array(9).keys()].map(d => [M.date(T(d)).split(' ')[0], M.offSays(T(d))]); return l"); ok(all(bool(x[1]) == (x[0] in ('Sat', 'Sun') and i > 0) or 'Day' in x[1] or 'Friday.' in x[1] for i, x in enumerate(r)), 'a weekend names the last working day before it, a working day says nothing', r)
    r = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, h = M.hearings().find(h => h.at > M.now() + 30 && h.bills.length === 1 && M.bill(h.bills[0]).position !== 'm' && M.jobsFor(h.bills[0]).every(j => j.done || /ask|vote/.test(j.kind))); if (!h) return null; h.decision = true; h.rows.forEach(r => { r.description = 'For decision making only'; }); window.__nextup.APP.leaf('hearing', h.id); await new Promise(r => setTimeout(r, 600)); return document.querySelector('#v-hearing').innerText; }""")
    ok(r is None or ('For decision only' in r and 'Testimony is due' not in r) or 'Our testimony is filed' in r, 'for decision only, and nothing to write: no testimony is asked for', (r or '')[:300]); t.done('first look')

@test
def steps_in(p):
    """whoever steps in for somebody sees every bill one email to a chair holds, not the first of them; a bill that needs no testimony does not make a hearing late"""
    t = Practice(p, 'JN'); r = t.js("const who = M.people().filter(p => p !== M.me()).map(p => [p, M.mine(p)]).sort((a, b) => b[1].reduce((n, j) => n + (j.more || []).length, 0) - a[1].reduce((n, j) => n + (j.more || []).length, 0))[0]; return [who[0], who[1].length, who[1].flatMap(j => [j.bill, ...(j.more || []).map(x => x.bill)])]")
    t.pg.evaluate("p => window.__nextup.APP.leaf('person', p)", r[0]); t.pg.wait_for_selector('#v-teammate h1'); t.pg.wait_for_timeout(500); s = ' '.join(t.text('#v-teammate').replace('\xa0', ' ').split()); jobs = ' '.join(t.pg.locator('#v-teammate .team-cards .team-bill').all_inner_texts()).replace('\xa0', ' ')
    ok(len(r[2]) > r[1], 'the practice day has one email about several bills', r); ok(all(b in jobs for b in r[2]) and f'{r[1]} jobs on {len(set(r[2]))} bills' in s, 'each of them stands there, and it says how many jobs that is, on how many bills', [r[2], s[:200]]); t.shot('steps-in'); t.done('steps in')
    t = Practice(p, 'KR'); r = t.pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M, busy = n => M.jobsFor(n).some(j => !j.done && /^(write|fix|approve|second|file|late)$/.test(j.kind)), h = M.hearings().find(h => h.at > M.now() && !h.decision && h.bills.some(n => M.letterIn(n, h)) && h.bills.every(n => M.letterIn(n, h) || !busy(n)) );
      const show = async h => { window.__nextup.APP.leaf('hearing', h.id); await new Promise(r => setTimeout(r, 600)); return document.querySelector('#v-hearing').innerText; }, open = M.hearings().find(h => h.at > M.now() && !h.decision && h.bills.some(n => M.bill(n).position !== 'm' && busy(n))); return [h && await show(h), open && await show(open)]; }""")
    ok(r[0] is None or 'Our testimony is filed' in r[0], 'nothing left to write, and one is in: our testimony is filed', (r[0] or '')[:300]); ok(r[1] and 'Our testimony is filed' not in r[1], 'one still to write: it is not', (r[1] or '')[:300]); print('   (a hearing with testimony in was', 'met)' if r[0] else 'not met on this day)'); t.done('needs none')

# ---------- what is late, and helping it along (practice week of 26 Dec) ----------
def signers(rec, approve=(), second=()):
    """only these approve, and only these give the second look; the signed-in person leads nothing unless the test says"""
    for a in rec.data['advocates']: a.update(is_admin=False, can_approve=a['initials'] in approve, is_reviewer=a['initials'] in second)
    rec.me.update(is_admin=False, can_approve=rec.me['initials'] in approve, is_reviewer=rec.me['initials'] in second)
def bare(rec): quiet(rec); rec.data['bill_assignments'][:] = []; rec.data['testimony_drafts'][:] = []; rec.data['bill_messages'] = []; rec.data['bill_todos'] = []
def piece(rec, n, who, hours, status, **k):
    """testimony on a bill of its own that the Capitol stops taking in this many hours"""
    b = fresh(rec, n); lead(rec, b, by(rec, who)['id']); h = hearing(rec, b, days=1 + hours / 24, due=1); draft(rec, b, h, status, **{'submitted_by': by(rec, who)['id'], 'submitted_at': after(hours=-2), **k}); return b
def said(rec, b, who, body, **ago): rec.data['bill_messages'].append({'id': str(uuid.uuid4()), 'bill_id': b['id'], 'advocate_id': by(rec, who)['id'], 'body': body, 'created_at': after(**ago), 'deleted_at': None})
LEAF = "() => window.__nextup.APP.leaf('team')"
NUDGE = '[data-do=leaf][data-a=nudge]'      # Nudge on a row or a page: it opens the panel with the words

@test
def late_only_when_missed(p):
    """what came in after our own time is not called late: the time that is left is said"""
    t = Practice(p, 'KR'); r = t.js("""const j = M.dueToday().find(x => !M.has(x) && x.kind !== 'check' && !x.late && x.cap > M.now()), who = M.others(j)[0];
      M.state().jobs.filter(x => x.ids.includes(M.idOf(who))).forEach(x => { x.behind = !x.late; x.missed = null; x.late = false; }); APP.leaf('team'); return [j.id, M.time(j.cap), who];""")
    t.pg.wait_for_selector('#v-picture-team h1'); t.pg.wait_for_timeout(500); row = ' '.join(t.pg.locator(f'#v-picture-team [data-j="{r[0]}"]').inner_text().replace('\xa0', ' ').split())
    ok(row and 'Late' not in row and 'Behind' not in row and row.startswith(re.sub(r':00 ', ' ', r[1])[:2]), 'Team: the time it is due, not "Late"', [r, row])
    man = sheet(t, f'#teammate/{r[2].lower()}', '#v-teammate'); ok('late' not in man.lower().split('leads')[0] and 'Late' not in t.pg.locator(f'#v-teammate [data-j="{r[0]}"]').inner_text(), 'their own page: the same', man); t.shot('not-late'); t.done('not late')

@test
def unfiled_is_told(p):
    """testimony approved and not filed is named on All with you to whoever approved it and whoever approves; in the last two hours on the first page too; to nobody else"""
    for mine, ok_to_see in (('approver', True), ('approved it', True), ('neither', False)):
        for hours in (3, 1.5):
            def setup(rec, mine=mine):
                bare(rec); signers(rec, approve=['KV', rec.me['initials']] if mine == 'approver' else ['KV'])
                return piece(rec, 0, 'KR', hours, 'approved', approved_by=rec.me['id'] if mine == 'approved it' else by(rec, 'KV')['id'], approved_at=after(hours=-1))
            t = Page(p, setup=setup, march=True); n = key(t.x); tag = f'{mine}, {hours} hours left'; s = t.text('#v-next-up .nx-yellow').replace('\xa0', ' ') if t.pg.locator('#v-next-up .nx-yellow').count() else ''
            ok((n in s) == (ok_to_see and hours < 2), f'{tag}: {"named" if ok_to_see and hours < 2 else "not named"} on the first page', s); t.shot(f'unfiled-{mine[:5]}-{hours}'); s = ' '.join(allwith(t).split())
            ok(bool(re.search(re.escape(n) + r' With \w+ to file', s)) == ok_to_see, f'{tag}: {"named" if ok_to_see else "not named"} on All with you', s[:400]); t.done(f'unfiled, {tag}')

@test
def near_names_everybody(p):
    """in the last six hours the Send button, Team and the line after sending name the second lookers too, all three by name"""
    def setup(rec):
        bare(rec); signers(rec, approve=['KV'], second=['KR', 'JN']); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b, days=1 + 3 / 24, due=1); draft(rec, b, h, 'draft', submitted_by=rec.me['id']); return b
    t = Page(p, setup=setup, march=True); r = t.pg.evaluate("() => { const M = window.__nextup.M, j = M.mine(M.me())[0]; return [M.kind(j).second, M.approver(j), M.readers(j)]; }")
    names = [by(t.rec, i)['full_name'].split()[0] for i in ('KV', 'KR', 'JN')]
    ok(all(n in x for x in r for n in names) and 'more' not in ''.join(r), 'all three are named, everywhere', r); s = ' '.join(t.pg.inner_text('#v-next-up').split()); ok(r[0] in s, 'the Send button says so', s[:300]); t.shot('send-near')
    t.press('#v-next-up [data-do=sendletter], #v-next-up button:has-text("Send to")', 1500); said_ = ' '.join(t.pg.inner_text('body').split()); ok(all(n in said_ for n in names), 'and so does the line after sending', said_[:500]); t.done('near')
    t = Practice(p, 'KR'); r = t.js("return [M.any(['A', 'B', 'C']), M.any(['A', 'B', 'C', 'D'])]"); ok(r == ['A, B or C', 'A, B or 2 more'], 'three by name, more by two names and a count', r); t.b.close()

@test
def reader_told_of_a_miss(p):
    """testimony that waited for a second looker and missed its hearing is said to them on Next Up"""
    def setup(rec):
        bare(rec); signers(rec, approve=['KV'], second=[rec.me['initials']]); b = fresh(rec); lead(rec, b, by(rec, 'KR')['id']); h = hearing(rec, b, days=-0.05, due=1); draft(rec, b, h, 'review', submitted_by=by(rec, 'KR')['id'], submitted_at=after(days=-2)); return b
    t = Page(p, setup=setup, march=True); r = t.pg.evaluate("() => window.__nextup.M.missedLately().map(x => [x.bill, x.mine])"); s = ' '.join(allwith(t).split())
    ok([key(t.x), True] in r and 'No testimony went in' in s, 'told, as the approver is', [r, s[:300]]); t.done('reader')

@test
def choose_whom(p):
    """testimony that waits for one of several: whom to nudge is chosen beside the words, and that person is who gets them"""
    def setup(rec): bare(rec); signers(rec, approve=['KV', 'KR']); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b, days=1 + 8 / 24, due=1); draft(rec, b, h, 'review', submitted_by=rec.me['id'], submitted_at=after(hours=-1)); return b
    for w, h in ((1280, 800), (390, 844)):
        t = Page(p, w, h, setup=setup, march=True); t.press('#v-next-up [data-do=nx-nudge]', 500); sel = t.pg.locator('#v-next-up [data-nudgeto]'); l = sel.locator('option').all_inner_texts() if sel.count() else []
        ok(len(l) == 2, f'{w}: both can be chosen', l)
        if l: sel.select_option(l[1]); t.pg.wait_for_timeout(500); x = t.text('#v-next-up .nx-words p'); ok(f'@{l[1]}' in x and f'Send to {l[1]}' in t.text('#v-next-up .nx-words'), f'{w}: the words and the button follow', x); t.shot(f'choose-{w}'); t.press('#v-next-up .nx-words .btn', 1300); m = t.rec.writes_to('bill_messages', 'POST'); ok(len(m) == 1 and m[0]['body']['body'].startswith(f'@{l[1]}'), f'{w}: and it goes to them', m and m[0]['body'])
        t.done(f'choose {w}')

def two_to_file(rec, teammate=None):
    bare(rec); signers(rec, approve=['KV']); ok_ = {'approved_by': by(rec, 'KV')['id'], 'approved_at': after(hours=-1)}
    later = piece(rec, 0, 'KR', 5, 'approved', **ok_); sooner = piece(rec, 1, 'KR', 3, 'approved', **ok_); lead(rec, later, by(rec, 'KR')['id']); lead(rec, sooner, by(rec, 'KR')['id'])
    rec.data['bill_assignments'][:] = [{'bill_id': b['id'], 'advocate_id': by(rec, 'KR')['id']} for b in (later, sooner)]
    if teammate: said(rec, sooner, 'KV', f'@{by(rec, "KR")["full_name"].split()[0]} please file: {key(sooner)} by 12:00 PM today, {key(later)} by 2:00 PM today.', **teammate)
    return later, sooner

@test
def nudge_due_today(p):
    """work due today can be nudged before it is late: one message with everything of theirs, the soonest first, and every row of it then says so"""
    t = Page(p, setup=two_to_file, march=True); later, sooner = t.x; who = t.pg.evaluate("id => window.__nextup.M.nameOfId(id)", by(t.rec, 'KR')['id'])
    sheet(t, billat(key(later), 'testimony'), '#v-bill'); ok(t.pg.locator(f'#v-bill {NUDGE}').count() == 1, 'the bill’s page has Nudge itself', t.text('#v-bill')[:400]); t.shot('bill-page')
    t.pg.evaluate(LEAF); t.pg.wait_for_selector('#v-picture-team h1'); t.pg.wait_for_timeout(500); b = t.pg.locator(f'#v-picture-team {NUDGE}'); ok(b.count() == 2, 'Team: Nudge on each piece due today', t.text('#v-picture-team')[:400])
    if b.count():
        b.first.click(); t.pg.wait_for_selector('#leaf .nudge-words'); x = t.text('#leaf .nudge-words').replace('\xa0', ' '); ok(f'@{who}' in x and key(sooner) in x and key(later) in x and x.index(key(sooner)) < x.index(key(later)) and 'today' in x, 'both are named, the soonest first', x); t.shot('words')
        t.press('#leaf [data-do=nudge-send]', 1300); ok(len(t.rec.writes_to('bill_messages', 'POST')) == 1, 'one message', t.rec.writes_to('bill_messages', 'POST'))
        ok(not t.pg.locator(f'#v-picture-team {NUDGE}').count() and t.text('#v-picture-team').count('by you') == 2, 'both rows say it was done', t.text('#v-picture-team')[:400])
        for n in (key(sooner), key(later)):
            s = sheet(t, billat(n, 'testimony'), '#v-bill'); ok('Nudged' in s and 'by you' in s and not t.pg.locator(f'#v-bill {NUDGE}').count(), f'{n}: says it was done', s[:400])
    t.done('nudge today')

@test
def teammate_reminded(p):
    """a teammate's reminder is said where Nudge would be, to everyone; on the next working day Nudge is back"""
    for ago, stands in (({'hours': -1}, True), ({'days': -3}, False)):
        t = Page(p, setup=lambda rec, ago=ago: two_to_file(rec, ago), march=True); later, sooner = t.x; who, kv = t.pg.evaluate("l => l.map(id => window.__nextup.M.nameOfId(id))", [by(t.rec, 'KR')['id'], by(t.rec, 'KV')['id']])
        t.pg.evaluate(LEAF); t.pg.wait_for_selector('#v-picture-team h1'); t.pg.wait_for_timeout(500); team = ' '.join(t.text('#v-picture-team').replace('\xa0', ' ').split()); n = t.pg.locator(f'#v-picture-team {NUDGE}').count()
        if not stands: ok(f'by {kv}' not in team and n == 2, 'Friday’s reminder: Monday offers Nudge again', team); t.done('old reminder'); continue
        ok(team.count(f'by {kv}') == 2 and '8:00' in team and not n, 'both rows of Team say who and when', team); t.shot('team-reminded')
        s = sheet(t, f'#teammate/{who.lower()}', '#v-teammate'); ok(f'by {kv}' in s and '8:00' in s and not t.pg.locator(f'#v-teammate {NUDGE}').count(), 'so does their own page', s[:400])
        s = sheet(t, billat(key(later), 'testimony'), '#v-bill'); ok(f'by {kv}' in s and '8:00' in s, 'the bill’s page too', s[:500]); t.done('reminded')

@test
def one_reminded_of_several(p):
    """one of several approvers was reminded: the line says so, and Nudge still stands for the others, on the card and on the bill; it goes when all were"""
    def setup(rec):
        bare(rec); signers(rec, approve=['KV', 'KR', 'JS']); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b, days=1 + 3 / 24, due=1); draft(rec, b, h, 'review', submitted_by=rec.me['id'], submitted_at=after(hours=-2))
        said(rec, b, 'JN', f'@{by(rec, "KV")["full_name"].split()[0]} please approve {key(b)} by 12:00 PM today.', hours=-1); return b
    for w, h in ((1280, 800), (390, 844)):
        t = Page(p, w, h, setup=setup, march=True); kv, jn, kr, js = t.pg.evaluate("l => l.map(id => window.__nextup.M.nameOfId(id))", [by(t.rec, i)['id'] for i in ('KV', 'JN', 'KR', 'JS')]); card = '#v-next-up .nx-out'
        ok(f'{jn} reminded {kv}' in t.text(card) and t.pg.locator(f'{card} [data-do=nx-nudge]').count() == 1, f'{w}: the card says who was reminded and still offers Nudge', t.text(card)[:400]); t.shot(f'one-reminded-{w}')
        # The panel: whoever was reminded is said to have been, with no Send; the others can be sent one.
        j = t.pg.evaluate("n => window.__nextup.M.jobsFor(n).find(j => j.kind === 'approve').id", key(t.x)); t.pg.evaluate("a => window.__nextup.APP.leaf('nudge', a)", f'{j}|{kv}'); t.pg.wait_for_selector('#leaf .nudge-panel'); x = t.text('#leaf')
        ok(f'{jn} reminded {kv}' in x and not t.pg.locator('#leaf [data-do=nudge-send]').count() and sorted(t.pg.locator('#leaf [data-do=nudge-to]').all_inner_texts()) == sorted([kv, kr, js]), f'{w}: the panel says so, and offers the others', x)
        t.press(f'#leaf [data-do=nudge-to][data-b="{kr}"]', 500); ok(t.pg.locator(f'#leaf [data-do=nudge-send][data-b="{kr}"]').count() == 1, f'{w}: another can be reminded', t.text('#leaf')); t.shot(f'one-reminded-panel-{w}')
        t.pg.evaluate("() => window.__nextup.APP.close(true)"); t.pg.wait_for_function("() => !window.__nextup.APP.leafOpen"); t.pg.wait_for_timeout(500)
        if t.pg.locator(f'{card} [data-do=nx-nudge]').count():
            t.press(f'{card} [data-do=nx-nudge]', 500); l = t.pg.locator(f'{card} [data-nudgeto] option').all_inner_texts(); ok(sorted(l) == sorted([kr, js]), f'{w}: the menu on the card lists only those nobody reminded', l); first = l[0]; t.press(f'{card} .nx-words .btn', 1500)
            s = t.text(card); ok(f'{first} was sent a message' in s and f'reminded {kv}' in s and t.pg.locator(f'{card} [data-do=nx-nudge]').count() == 1, f'{w}: after your own nudge the third can still be nudged', s[:400])
            t.press(f'{card} [data-do=nx-nudge]', 500); t.press(f'{card} .nx-words .btn', 1500); ok(not t.pg.locator(f'{card} [data-do=nx-nudge]').count() and len(t.rec.writes_to('bill_messages', 'POST')) == 2, f'{w}: all reminded, no Nudge', t.text(card)[:400])
        t.done(f'one reminded {w}')

@test
def reminded_of_one_piece(p):
    """Team: somebody was reminded about one piece and not about another due today: the first row says so and the second offers Nudge"""
    def setup(rec):
        later, sooner = two_to_file(rec); said(rec, sooner, 'KV', f'@{by(rec, "KR")["full_name"].split()[0]} please file {key(sooner)} by 12:00 PM today.', hours=-1); return later, sooner
    t = Page(p, setup=setup, march=True); later, sooner = t.x; who, kv = t.pg.evaluate("l => l.map(id => window.__nextup.M.nameOfId(id))", [by(t.rec, 'KR')['id'], by(t.rec, 'KV')['id']])
    t.pg.evaluate(LEAF); t.pg.wait_for_selector('#v-picture-team h1'); t.pg.wait_for_timeout(500); row = lambda b: t.pg.locator('#v-picture-team li[data-j]', has_text=re.compile(key(b).replace(' ', r'\s'))).first; one = lambda b: ' '.join(row(b).inner_text().replace('\xa0', ' ').split())
    ok(f'by {kv}' in one(sooner) and not row(sooner).locator(NUDGE).count() and row(later).locator(NUDGE).count() == 1, 'the row of the first says who reminded; the second still has Nudge', [one(sooner), one(later)]); t.shot('one-piece')
    if row(later).locator(NUDGE).count():
        row(later).locator(NUDGE).click(); t.pg.wait_for_selector('#leaf .nudge-words'); x = t.text('#leaf .nudge-words').replace('\xa0', ' '); ok(key(later) in x, 'the words name the piece nobody had mentioned', x); t.press('#leaf [data-do=nudge-send]', 1300)
        ok(not row(later).locator(NUDGE).count() and 'by you' in one(later), 'sent: no Nudge left, and the row says so', one(later)); ok(t.pg.evaluate("() => !!document.activeElement.closest('#v-picture-team')"), 'and the keyboard is still on the page', t.pg.evaluate("() => document.activeElement.outerHTML.slice(0, 200)"))
    t.done('one piece')

with sync_playwright() as p:
    for name, f in T.items():
        if ONLY and name not in ONLY.split(','): continue
        print('--', name, flush=True)
        try: f(p)
        except Exception as e: ok(False, f'{name} ran to the end', repr(e))
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
