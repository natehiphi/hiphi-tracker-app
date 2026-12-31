# Next Up 2 (R-451): one check for each thing the reviewers found broken, worse than Next Up or confusing, in Setup, the supporters, the coalitions and the pages they lead to.
# First what may never go wrong again when the database answers half, late or not at all: nobody else's work is taken, nothing is claimed that is not so, and what was half done can be finished.
# Then the practice copy of Monday 16 March: one number and one name for one thing, and the way there.
#   python3 tests/nextup2_mended.py [base] [--only=name]      base defaults to http://127.0.0.1:8833
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import fake_supa, nextup2_live as L, nextup2_setup1 as S1, nextup2_setup2 as S2, nextup2_supporters as P
from nextup2_live import ok, by, key, lead, fresh
from fake_supa import RPC
P.ok = ok; T = {}
def test(f): T[f.__name__] = f; return f
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json'}
FAKE = [None]; _init = fake_supa.Fake.__init__
def init(self, *a, **k): _init(self, *a, **k); FAKE[0] = self
fake_supa.Fake.__init__ = init
def fault(t, pattern, method, nth=1, many=1, lost=False):
    """the nth such request, and the many-1 after it, fails; lost: the database carries it out, and only its answer never comes. Gives back what ends it"""
    n = [0]; on = getattr(t, 'c', None) or t.pg.context
    def f(r):
        if r.request.method != method: return r.fallback()
        n[0] += 1
        if not nth <= n[0] < nth + many: return r.fallback()
        if not lost: return r.fulfill(status=500, headers=CORS, body='{"message":"no answer"}')
        class Lost:
            request = r.request
            def fulfill(self, **k): r.abort('connectionreset')
        FAKE[0].handle(Lost())
    on.route(pattern, f); return lambda: on.unroute(pattern, f)
def comes(t, js, a=None):
    """waits for what it needs; false when it does not come"""
    try: t.pg.wait_for_function(js, arg=a, timeout=12000); return True
    except Exception: '--slow' in sys.argv and print('      waited in vain for', js[:160]); return False
def says(t, w): return comes(t, "w => { const u = document.querySelector('#undo'); return u && !u.hidden && u.innerText.replace(/\\s+/g, ' ').includes(w); }", w)
def rest(t): t.pg.wait_for_timeout(750)      # the page takes no press in the moment after it has changed
line = lambda t: ' '.join(t.pg.inner_text('#undo').split()) if t.pg.locator('#undo').is_visible() else ''
panel = lambda t: ' '.join(t.pg.inner_text('#leaf').split()) if t.pg.locator('#leaf').is_visible() else ''

# ---------- supporters: half an answer ----------
def mails(t): return [x['email'] for x in t.rec.data['people']]
def paste(t, text): t.leaf('supporters-in'); t.pg.fill('#supporters-paste', text); t.do('supporters-read'); comes(t, "() => /^Add/.test(document.querySelector('#leaf .u-send')?.innerText || '')"); rest(t)
CSV = lambda n: 'email,name\n' + ''.join(f'sample{i}@example.org,Sample {i}\n' for i in range(n))

@test
def list_goes_in_parts(p):
    """600 people go in two requests; the second is refused, then pressed again"""
    t = P.Page(p, '#supporters', live=P.people); t.see('.li-r'); n = len(mails(t)); paste(t, CSV(600)); off = fault(t, '**/rest/v1/rpc/import_people*', 'POST', nth=2); t.send('#leaf'); ok(says(t, '500 supporters added'), 'a long list: how many went in is said', line(t)); ok(len(mails(t)) - n == 500 and comes(t, "() => /Add 100\\b/.test(document.querySelector('#leaf .u-send')?.innerText || '')"), 'a long list: the panel stays, with the 100 that are left', panel(t)[:300]); off(); rest(t)
    t.send('#leaf'); comes(t, "() => document.querySelector('#leaf').hidden"); ok(len(mails(t)) - n == 600 and len(set(mails(t))) == len(mails(t)), 'a long list: pressed again, the rest goes in and nobody twice', len(mails(t)) - n); t.b.close()

@test
def read_back_fails(p):
    """what was added is there, and the list that is read afterwards does not come: pressing again adds nobody twice"""
    t = P.Page(p, '#supporters', live=P.people); t.see('.li-r'); n = len(mails(t)); paste(t, CSV(2)); off = fault(t, '**/rest/v1/people_overview*', 'GET', many=20); t.send('#leaf'); comes(t, "() => document.querySelector('#undo:not([hidden]), #leaf [role=alert]')"); t.pg.wait_for_timeout(1500); off(); rest(t)
    if t.pg.locator('#leaf .u-send').is_visible(): t.send('#leaf'); t.pg.wait_for_timeout(1500)
    l = [e for e in mails(t) if e.startswith('sample')]; ok(sorted(l) == ['sample0@example.org', 'sample1@example.org'] and len(mails(t)) - n == 2, 'a list: read back late, nobody is in twice', l); t.b.close()
    t = P.Page(p, '#supporters', live=P.people); t.see('.li-r'); n = len(mails(t)); t.leaf('supporters-add'); t.fill('email', 'sample9@example.org', '#leaf'); t.fill('name', 'Sample Nine', '#leaf'); off = fault(t, '**/rest/v1/people_overview*', 'GET', many=20); t.send('#leaf'); t.pg.wait_for_timeout(2500); off(); rest(t)
    if t.pg.locator('#leaf .u-send').is_visible(): t.send('#leaf'); t.pg.wait_for_timeout(1500)
    ok(mails(t).count('sample9@example.org') == 1 and 'Sample Nine' in t.text('main') + line(t), 'one person: read back late, there once, and shown', line(t)); t.b.close()

@test
def undo_takes_only_mine(p):
    """another admin adds a follow-up while my page stands open; I add one for two people and take mine back"""
    kr = next(a['id'] for a in P.SNAP['advocates'] if a['initials'] == 'KR'); theirs = {'id': 8800, 'person_id': 'demo-p5', 'advocate_id': kr, 'what': 'Kris promised to call', 'due': '2026-03-19', 'created_by': kr, 'created_at': '2026-03-16T19:05:00+00:00', 'done_at': None}
    def two(t): [t.js("k => window.__nextup.APP.verbs['li-pick'](k)", i) for i in ('demo-p4', 'demo-p7')]; t.js("() => window.__nextup.APP.verbs['supporters-many']('follow')"); t.see('#leaf .u-send'); t.fill('what', 'Invite to the hearing', '#leaf'); rest(t)
    t = P.Page(p, '#supporters', live=P.people); t.see('.li-r'); t.rec.data['people_followups'].append(theirs); n = len(t.rec.data['people_followups']); two(t); t.send('#leaf'); ok(comes(t, "() => window.__nextup.M.logOf().some(window.__nextup.M.canUndo)"), 'follow-ups for two: added, with an Undo', line(t)); ok(len(t.rec.data['people_followups']) == n + 2, 'follow-ups for two: both are there')
    rest(t); t.undo('follow up with'); comes(t, "() => !window.__nextup.M.logOf().some(window.__nextup.M.canUndo)"); l = t.rec.data['people_followups']; ok(len(l) == n and any(f['id'] == 8800 for f in l), 'follow-ups for two: Undo leaves the one another admin added', [f['id'] for f in l][-4:]); t.b.close()
    t = P.Page(p, '#supporters', live=P.people); t.see('.li-r'); n = len(t.rec.data['people_followups']); two(t); off = fault(t, '**/rest/v1/people_followups*', 'GET', many=20); t.send('#leaf'); comes(t, "() => !document.querySelector('#undo').hidden"); t.pg.wait_for_timeout(1200); ok(len(t.rec.data['people_followups']) == n + 2 and not t.pg.locator('#undo [data-do=undo]:visible').count(), 'follow-ups for two: not read back, no Undo is offered that would do nothing', line(t)); off(); t.b.close()

@test
def half_an_undo(p):
    """an Undo that stops half way stays, says so, and finishes when it is pressed again"""
    t = P.Page(p, '#supporters', live=P.people); t.see('.li-r'); n = len(mails(t)); paste(t, CSV(4)); t.send('#leaf'); ok(says(t, '4 supporters added'), 'half an Undo: four are added', line(t)); rest(t); off = fault(t, '**/rest/v1/people?*', 'DELETE', nth=3, many=20); t.press('#undo [data-do=undo]')
    ok(says(t, 'not undone yet, or only a part of it') and 0 < len(mails(t)) - n < 4, 'half an Undo: it is said, some are still there', [line(t), len(mails(t)) - n]); ok(t.pg.locator('#undo [data-do=undo]:visible').count() == 1, 'half an Undo: Undo is still offered'); off(); rest(t); t.press('#undo [data-do=undo]')
    ok(says(t, 'Undone'), 'an Undo that worked is said', line(t)); ok(len(mails(t)) == n, 'half an Undo: the second press finishes it', len(mails(t)) - n); t.b.close()

@test
def way_back(p):
    """from a supporter the way back names the page or the person, never “Back” to somewhere"""
    t = P.Page(p, '#week', me='NT'); to = lambda h, v: (t.js("h => window.__nextup.APP.to(h)", h), t.see(f'{v} h1'), rest(t)); first = lambda v: t.text(v)[:60]
    to('#supporter/demo-p2', '#v-supporter'); name = t.text('#v-supporter h1'); ok(first('#v-supporter').startswith('Week'), 'a supporter opened from Week: the way back says Week', first('#v-supporter'))
    to('#bill/HB1523', '#v-bill'); ok(first('#v-bill').startswith(name), 'a bill opened from there: the way back has the supporter’s name', first('#v-bill')); ok(not any(w in t.pg.title() + t.pg.url for w in name.split()), 'and the name stays out of the address and the title', [t.pg.title(), t.pg.url]); t.b.close()

# ---------- somebody leaves: half an answer ----------
CAMP, ISSUE, LEAD, TODO = '**/rest/v1/campaigns*', '**/rest/v1/issues*', '**/rest/v1/rpc/set_bill_leads*', '**/rest/v1/bill_todos*'

@test
def leaving_lost_answers(p):
    """a step is carried out and its answer is lost: everything goes back, or the page does not say that it did"""
    for name, pat, m in (('the leads', LEAD, 'POST'), ('a coalition', CAMP, 'PATCH'), ('a letter', '**/rest/v1/rpc/set_letter_holder*', 'POST'), ('a to-do', TODO, 'PATCH')):
        t = S1.Page(p, setup=S1.leaver); b = S1.stands(t); S1.open_leave(t); off = fault(t, pat, m, lost=True); S1.click(t, '#leaf .u-send'); S1.trouble(t); t.pg.wait_for_timeout(600); s = S1.stands(t); off(); ok(s == b and 'Nothing was handed over' in line(t), f'leaving, {name} without an answer: all stands as before', [line(t), {k: [b[k], s[k]] for k in b if b[k] != s[k]}]); t.b.close()

@test
def leaving_half_undone(p):
    t = S1.Page(p, setup=S1.leaver); b = S1.stands(t); S1.open_leave(t); S1.click(t, '#leaf .u-send'); S1.told(t, 'handed over'); rest(t); off = fault(t, CAMP, 'PATCH'); S1.click(t, '#undo [data-do=undo]'); ok(says(t, 'not undone yet, or only a part of it'), 'leaving, half an Undo: it is said', line(t)); off(); rest(t)
    S1.click(t, '#undo [data-do=undo]'); comes(t, "() => !window.__nextup.M.logOf().some(window.__nextup.M.canUndo)"); ok(S1.stands(t) == b, 'leaving, half an Undo: pressed again, everything is back', line(t)); t.b.close()

@test
def leaving_meanwhile(p):
    """somebody else has given the coalition, the issue and a to-do to Kris while the panel stood open"""
    t = S1.Page(p, setup=S1.leaver); S1.open_leave(t); kr = by(t.rec, 'KR')['id']; t.x['c']['owner_id'] = t.x['i']['owner_id'] = t.x['t']['assignee_id'] = kr; S1.click(t, '#leaf .u-send'); S1.trouble(t); ok('changed a moment ago' in line(t) + panel(t) and 'Nothing was moved' in line(t) + panel(t), 'leaving: what others moved meanwhile is said', line(t) or panel(t)[:300])
    ok(t.x['c']['owner_id'] == t.x['i']['owner_id'] == t.x['t']['assignee_id'] == kr and t.x['kv']['is_active'], 'leaving: it stays with them, and nothing else moved'); t.b.close()

@test
def leaving_bill_by_bill(p):
    """each bill can go to somebody else, as in Next Up"""
    def more(rec): x = S1.leaver(rec); z = fresh(rec, 3); lead(rec, z, x['kv']['id']); rec.data['bill_campaigns'][:] = [c for c in rec.data['bill_campaigns'] if c['bill_id'] != z['id']] + [{**c, 'bill_id': z['id']} for c in rec.data['bill_campaigns'] if c['bill_id'] == x['a']['id']]; L.hearing(rec, z); x['z'] = z; return x      # two bills of one coalition stand in one row; without a hearing a bill counts as stopped between two sessions
    for w, h in ((1440, 900), (390, 844)):
        t = S1.Page(p, setup=more, w=w, h=h); S1.open_leave(t); kr = by(t.rec, 'KR')['id']; t.pg.locator('#leaf .s2-which', has=t.pg.locator('select')).locator('summary').first.click(); s = t.pg.locator('#leaf .s2-which select'); ok(s.count() >= 2, f'{w}: every bill has its own choice', panel(t)[:400])
        # the panel has come in first
        t.pg.wait_for_function("() => !document.getAnimations().some(a => a.playState === 'running')"); bad = t.pg.evaluate(S1.WIDER) + t.pg.evaluate(S1.SMALL, 44 if w < 1000 else 32); ok(not bad, f'{w}: the choices fit, and are high enough', bad); t.pg.locator(f"#leaf .s2-which select[data-key='x:{t.x['z']['id']}']").select_option(kr); rest(t); L.SHOTS and t.pg.screenshot(path=f'{L.SHOTS}/leave-{w}.png')
        S1.click(t, '#leaf .u-send'); S1.told(t, 'handed over'); ok(S1.leads(t.rec, t.x['z']['id']) == [kr] and S1.leads(t.rec, t.x['a']['id']) != [kr], f'{w}: that one bill went to Kris, the others did not', [S1.leads(t.rec, t.x['z']['id']), S1.leads(t.rec, t.x['a']['id'])]); t.b.close()

# ---------- Setup ----------
@test
def map_never_lost(p):
    """the committee map is emptied, and the answer to that is lost"""
    t = S2.Setup(p, 'session'); rows = lambda: sorted((x['house_code'], x['senate_code']) for x in t.rec.data['committee_counterparts']); old = rows(); n = [0]
    def cut(r):
        if r.request.method != 'DELETE': return r.fallback()
        n[0] += 1
        if n[0] > 1: return r.fallback()
        t.rec.data['committee_counterparts'][:] = []; r.abort('connectionreset')
    t.pg.route('**/rest/v1/committee_counterparts*', cut); t.leaf('setup-map'); t.fill('One pair on each line', 'HLT = HHS\nFIN = WAM\nEDN = EDU'); t.send(600); t.send(600); S1.trouble(t); ok(comes(t, "() => /The old one is back|may be empty now/.test(document.body.innerText)"), 'the map: what happened is said', line(t)); ok(rows() == old, 'the map: the old one stands again', rows())
    t.shut(); n[0] = 9; t.leaf('setup-map'); t.fill('One pair on each line', 'HLT = HHS\nFIN = WAM\nEDN = EDU'); t.send(600); t.send(1200); new = rows(); t.shut(); off = fault(t, '**/rest/v1/committee_counterparts*', 'POST'); t.undo(); ok(comes(t, "() => /could not be taken back/.test(document.querySelector('#undo').innerText)"), 'the map: an Undo that fails says that the changed map stands', line(t)); ok(rows() == new, 'the map: and it does', rows()); off(); t.b.close()

@test
def settings(p):
    t = S2.Setup(p, 'connect'); s = t.leaf('setup-told'); ok('On: they get their messages by email. Off: their messages go to the next person Slack can reach' in s and t.setting('team_email') == {'enabled': False}, 'email to the team: what On and Off do stands there before anybody presses', s)
    def two(sel): b = t.pg.locator(sel).first; b.scroll_into_view_if_needed(); rest(t); x = b.bounding_box(); q = (x['x'] + x['width'] / 2, x['y'] + x['height'] / 2); t.pg.mouse.click(*q); t.pg.wait_for_timeout(280); t.pg.mouse.click(*q); t.pg.wait_for_timeout(1500)
    two('#leaf [role=switch]'); ok(len(t.sent('app_settings')) == 1, 'a switch pressed twice at once is saved once', len(t.sent('app_settings'))); t.shut(); t.leaf('setup-slack'); two('#leaf [data-do=connect-test]'); ok(len(t.rpc('slack_test')) == 1, 'the test pressed twice at once sends one message', len(t.rpc('slack_test'))); t.shut()
    n = len(t.sent('app_settings')); t.leaf('setup-word', 'hearing_alert'); t.fill('Its words', 'Aloha {{nope}}'); t.send(700); ok(len(t.sent('app_settings')) == n and '{{nope}}' in t.trouble() and 'nothing the tracker can fill in' in t.trouble(), 'the words of an alert: a field that does not exist is named, nothing is saved', t.trouble()[-300:])
    t.fill('Its words', 'Aloha {{bill}}'); t.send(); ok(t.setting('slack')['templates']['hearing_alert'] == 'Aloha {{bill}}', 'the words of an alert: a real one is saved')
    # a message without words is refused by Slack and reaches nobody: it cannot be saved like that, and the words it began with are one press away
    t.shut(); n = len(t.sent('app_settings')); s = t.leaf('setup-words'); ok('8 of 9 without words, and those do not go out' in s, 'the words of the alerts: which have none is said', s[:300]); t.leaf('setup-word', 'draft_thread'); t.fill('Its words', ' '); t.send(700); ok(len(t.sent('app_settings')) == n and 'does not go out' in t.trouble(), 'the words of an alert: none is saved empty', t.trouble()[-300:])
    t.press('#leaf [data-do=connect-usual]'); t.send(); v = t.setting('slack')['templates']['draft_thread']; ok('Draft ready{{owner_for}}' in v, 'the words of an alert: the usual ones are put back with one press', v); t.b.close()

@test
def checklist_and_yes(p):
    """a check opens the very people it names; an issue its owner marked as ready waits for a yes"""
    def prep(rec): S2.base(rec); l = rec.data['issues']; [i.update(published_at='2026-01-01T00:00:00Z', prep_state='todo', archived_at=None) for i in l]; l[0].update(prep_state='ready', proposal='keep', owner_id=by(rec, 'KV')['id']); return l[0]
    t = S2.Setup(p, 'session', setup=prep); t.press('.ln-in .u-rows button >> nth=0', 900); ok('show=signin' in t.pg.url and comes(t, "() => /Not signed in/.test(document.querySelector('#v-setup .ln-open [aria-pressed=true], #v-setup .ln-open [aria-current=true], #v-setup .ln-open select')?.innerText || '')"), 'the checklist: “cannot sign in” opens the ones who have not signed in', t.pg.url)
    i = t.x; t.pg.evaluate("() => { location.hash = '#setup/yes'; }"); comes(t, "() => /ready for/.test(document.querySelector('#v-setup').innerText)"); s = t.text('#v-setup'); ok(i['name'] in s and 'ready for 2027' in s and '1 waits for you' in s, 'waiting for your yes: an issue marked as ready is there, and counted', s[:500])
    j = t.pg.evaluate("async () => { const { APP } = await import('/nextup2/app.js'); return APP.extra.flatMap(f => f() || []).filter(x => String(x.id).startsWith('yes')); }"); ok(len(j) == 1 and i['name'] in j[0]['title'], 'and an admin has it on the first page', j); rest(t); t.press('#v-setup .ln-open .s2-rows button >> nth=0', 700); ok(i['name'] in panel(t) and 'Approve' in panel(t), 'it opens the issue, with the yes', panel(t)[:300]); t.b.close()

@test
def stage_by_two(p):
    """another admin has set the stage since my page was read"""
    import nextup2_last as Z
    t = L.Page(p, setup=Z.mine, march=True); b = t.x; Z.to(t, Z.at_bill(b), '#v-bill [data-do=u-menu]'); t.pg.evaluate("n => window.__nextup.APP.leaf('billmenu-stage', n)", key(b)); Z.leaf(t, 'Where the bill really is'); v = t.pg.evaluate("[...document.querySelectorAll('#leaf select option')].map(o => o.value).filter(Boolean)")
    b['stage_override'] = v[0]; t.pg.select_option('#leaf select', v[1]); Z.click(t, '#leaf .u-send'); S1.trouble(t); ok(b['stage_override'] == v[0] and 'Somebody has changed the stage' in line(t) + panel(t), 'the stage: another admin’s choice is not written over, and it is said', [b['stage_override'], line(t)]); rest(t)
    t.pg.select_option('#leaf select', v[1]); Z.click(t, '#leaf .u-send'); comes(t, "() => window.__nextup.M.logOf().some(window.__nextup.M.canUndo)"); ok(b['stage_override'] == v[1], 'the stage: seen and pressed again, mine is saved', b['stage_override']); rest(t); Z.click(t, '#undo [data-do=undo]'); comes(t, "() => !window.__nextup.M.logOf().some(window.__nextup.M.canUndo)"); ok(b['stage_override'] == v[0], 'the stage: Undo puts theirs back, not “Automatic”', b['stage_override']); t.b.close()

@test
def forgetting_is_quiet(p):
    """the database refuses with the person's email in its answer: it is not written to the console"""
    t = P.Page(p, '#supporters', live=lambda r: (P.people(r), S2.base(r), r.data.update(people=r.data['people']))[0]); t.see('.li-r'); who = t.rec.data['people'][1]
    t.c.route('**/rest/v1/rpc/forget_person*', lambda r: r.fulfill(status=409, headers=CORS, body=json.dumps({'code': '23505', 'message': 'duplicate key value violates unique constraint "people_email_key"', 'details': f"Key (email)=({who['email']}) already exists.", 'hint': None})) if r.request.method == 'POST' else r.fallback())
    t.go('#setup/data', '#v-setup .s2-rows'); t.leaf('setup-forget'); t.pg.fill('#data-email', who['email']); t.press('#leaf [data-do=data-look]'); t.see('#leaf .u-send'); rest(t); n = len(t.heard); t.send('#leaf'); comes(t, "() => !document.querySelector('#undo').hidden || document.querySelector('#leaf [role=alert]')"); t.pg.wait_for_timeout(500); ok(len(t.heard) > n and not any(who['email'] in x for x in t.heard), 'forgetting somebody: a refusal is written down without their email', t.heard[n:]); t.b.close()

# ---------- the practice copy: one number, one name, and the way there ----------
S_ = "const { S } = await import('/staff6/data.js'), C = await import('/nextup2/count.js'), M = await import('/nextup2/m.js');"

@test
def needs_a_hearing(p):
    """the update names every bill that it counts; the asks that are mine are one list, wherever they are named"""
    t = P.Page(p, '#coalitions'); x = t.js("async () => { " + S_ + " const U = await import('/nextup2/update.js'), l = []; for (const c of S.campaigns.filter(c => !c.archived_at)) { const m = U.write({ audience: 'partners', coalition: c.id, who: 'all' }), n = +(/ (\\d+) needs? a hearing/.exec(m.intro)?.[1] || 0), g = C.byGate(C.ours('all').filter(b => (S.billCampaigns[b.id] || []).includes(c.id) && m.sections.length)).filter(g => g.t < Infinity)[0], s = m.sections.find(s => /^Must have/.test(s[0])); l.push({ c: c.name, n, named: s ? s[1].filter(y => y.b).length : 0, twice: s ? s[1].filter(y => y.b && m.sections.some(z => z !== s && z[1].some(q => q.b === y.b))).length : 0, strong: m.sections.flatMap(z => z[1]).filter(y => y.b && y.b.position === 2 && !/strongly supports/.test(y.text) && !m.sections.some(z => z[1].some(q => q !== y && q.b === y.b))).length, first: g ? g.list.filter(b => b.position !== 'm' && b.position != null).length : 0 }); } return l; }")
    ok(any(c['twice'] for c in x), 'the update: a bill that moved this week still stands among those that need a hearing', x); ok(all(c['named'] >= min(c['first'], 12) for c in x if c['n']), 'the update: the list is as long as the count', [c for c in x if c['named'] < min(c['first'], 12)]); ok(not any(c['strong'] for c in x), 'the update: “strongly supports” is said', [c for c in x if c['strong']]); t.b.close()
    t = P.Page(p, '#next-up', me='NT'); n = t.js("async () => (await import('/nextup2/next.js')).asksLater().length"); t.js("() => window.__nextup.APP.leaf('asks')"); t.see('#leaf li'); ok(n > 1 and t.pg.locator('#leaf li').count() == n and f'For {n} bills' in panel(t), 'chairs to ask: the list is as long as it says', [n, panel(t)[:200]])
    t.js("() => { window.__nextup.APP.close(true); window.__nextup.APP.to('#next-up/all'); }"); t.see('#v-next-up-all h1'); s = t.text('#v-next-up-all'); ok('Chairs to ask' in s and f'{n} bills, the first by this day' in s, 'all with you: the asks that come later are one line', s[:400])
    a = t.js("async () => { " + S_ + " const b = C.noAsk().find(b => !M.isLead(b) && b.leads.length); return { n: C.noAsk().length, b: b.number, all: C.unasked().length }; }"); t.js("n => window.__nextup.APP.verbs['coalitions-ask'](n)", a['b']); comes(t, "() => window.__nextup.M.logOf().some(window.__nextup.M.canUndo)"); c = t.js("async () => { " + S_ + " return { n: C.noAsk().length, all: C.unasked().length, mine: (await import('/nextup2/next.js')).asksLater().length }; }")
    ok(c['n'] == a['n'] - 1 and c['all'] == a['all'], 'an ask somebody has promised: no longer counted as “no ask is written down”', [a, c]); ok(c['mine'] == n + 1, 'an ask I promised is among mine', [n, c]); t.js("() => window.__nextup.APP.draw()"); ok(comes(t, "n => document.querySelector('#v-next-up-all').innerText.includes(`${n} bills, the first`)", n + 1), 'and on “All with you”', t.text('#v-next-up-all')[:400])
    f = t.js("async () => (await import('/nextup2/list.js')).LIST.rows('bills', { who: 'all', hearing: 'noask' }).length"); ok(f == c['n'], 'the filter in Bills has the same number', [f, c['n']]); t.b.close()

@test
def the_card_opens_its_list(p):
    """a day with nothing due: “Ask for 3 hearings” opens the bills it speaks of"""
    t = P.Page(p, '#next-up', me='NT'); r = t.js("() => { const out = []; document.querySelectorAll('.nx-card .cover').forEach(e => out.push([e.innerText, e.dataset.do, e.dataset.a])); return out; }"); l = [x for x in r if 'hearings' in x[0]]
    if not l:      # today has work in the practice copy: the card itself is asked for
        src = t.js("async () => (await fetch('/nextup2/next.js')).text()"); ok("press: asks.length > 1 ? ['leaf', 'asks']" in src and "['go', 'picture'] : ['leaf', 'bill'" not in src, 'the card opens the asks, not Big Picture')
    else: ok(l[0][1:] == ['leaf', 'asks'], 'the card opens the asks, not Big Picture', l)
    t.b.close()

@test
def one_name(p):
    """coalitions are called in Setup what they are called under People; the issues are made ready for 2027; joining and putting away have one name"""
    t = P.Page(p, '#coalitions', me='NT'); t.see('.li-r'); want = sorted(t.js("async () => { " + S_ + " return S.campaigns.filter(c => !c.archived_at).map(c => c.public_name || c.name); }")); t.go('#setup/records?show=coalitions', '#v-setup .s2-rows'); got = t.js("() => [...document.querySelectorAll('#v-setup .ln-open .s2-rows b')].map(e => e.textContent.trim().replace(/, [A-Z]{2,6}$/, ''))"); ok(sorted(got) == want, 'Setup: the coalitions by the names everybody sees', [got, want])
    t.go('#setup/session', '#v-setup .ln-open'); s = t.text('#v-setup'); ok('Issues for 2027' in s and 'Issues for 2026' not in s, 'in the middle of the session of 2026, the issues are made ready for 2027', s[:600]); i = t.js("async () => { " + S_ + " const w = M.issueNames().find(w => M.issueRow(w) && M.billsOn(w).length); return { id: M.issueRow(w).id, slug: M.slug(w) }; }")
    t.leaf('issue-prep', i['slug']); s = t.text('#leaf'); ok(not any(w in s for w in ('Merge', 'merge', 'etire', 'et it go')), 'getting an issue ready: join it with another, or put it away', s[:600]); t.js("() => window.__nextup.APP.close(true)"); t.until("() => document.querySelector('#leaf').hidden"); rest(t)
    t.go(f"#issue/{i['slug']}"); t.press('#v-issue [data-do=u-menu][data-a^="issue-more"]'); t.see('[role=menu] button'); m = t.text('[role=menu]'); ok(all(w in m for w in ('What it belongs with', 'Join it with another', 'Put it away')), 'an issue: an admin joins it, puts it away or links it from its own page', m); ok(t.pg.locator('[role=menu] button').count() <= 7, 'the menu has seven lines at most'); t.b.close()
    t = P.Page(p, f"#issue/{i['slug']}", me='KR'); t.press('#v-issue [data-do=u-menu][data-a^="issue-more"]'); t.see('[role=menu] button'); m = t.text('[role=menu]'); admin = t.js("() => window.__nextup.M.admin()"); ok(admin or not any(w in m for w in ('Join it', 'Put it away')), 'nobody else sees these', m); t.b.close()

@test
def found(p):
    """coalitions by either name, and what an admin does in Setup by the words people have for it"""
    t = P.Page(p, '#next-up', me='NT'); find = "async q => (await import('/nextup2/find.js')).search(q).map(x => [x.type, x.title, x.id])"
    for q, w in (('tobacco-free', 'Tobacco-Free Hawaiʻi'), ('ctfh', 'Tobacco-Free Hawaiʻi'), ('heal', 'Healthy Eating, Active Living'), ('immunization coalition', 'Immunization')): l = t.js(find, q); ok(any(x[0] == 'coalition' and x[1].replace('‘', 'ʻ') == w for x in l), f'Find: “{q}” brings the coalition {w}', [x for x in l if x[0] == 'coalition'] or l[:5])
    for q, w in (('sign-in link', 'Make a sign-in link'), ('committee map', 'Committee map'), ('forget a person', 'Forget a person'), ('join issues', 'Join two issues'), ('session days', 'The session’s days'), ('add a person', 'Add a person')): l = t.js(find, q); ok(any(x[0] == 'act' and x[1] == w for x in l), f'Find: “{q}” brings “{w}”', l[:6])
    t.pg.keyboard.press('/'); t.pg.keyboard.type('ctfh'); t.see('#find-list [role=option]', 'Tobacco-Free'); t.pg.locator('#find-list [role=option]', has_text='Tobacco-Free').first.click(); t.see('#v-coalition h1'); ok('Tobacco-Free' in t.text('#v-coalition h1'), 'Find: and opens it', t.pg.url); t.b.close()
    t = P.Page(p, '#next-up', me='JF'); l = t.js(find, 'forget a person'); ok(t.js("() => window.__nextup.M.admin()") or not any(x[0] == 'act' and str(x[2]).startswith('setup-') for x in l), 'Find: nobody else is shown Setup', l[:5]); t.b.close()

@test
def away_counts(p):
    """who could take the work: the number each has now is the one that stands everywhere else"""
    t = P.Page(p, '#next-up', me='NT'); t.pg.keyboard.press('/'); t.pg.keyboard.type('say that i am away'); t.see('#find-list [role=option]', 'Say that I am away'); t.pg.locator('#find-list [role=option]', has_text='Say that I am away').first.click(); ok(t.see('#away-to'), 'Find: “Say that I am away” opens the form'); l = t.js("async () => { " + S_ + " return [...document.querySelectorAll('#away-to option')].filter(o => o.value).map(o => [o.textContent, +(/(\\d+) jobs?/.exec(o.textContent)?.[1] || 0), M.jobCount(M.nameOfId(o.value))]); }"); ok(len(l) > 2 and all(a == b for _, a, b in l), 'away: each person’s number is the same as under Team', l); t.b.close()

@test
def practice_keeps(p):
    """the practice copy after a reload: a new person, a coalition's words and joined issues are still there; “Start over” takes them away"""
    t = P.Page(p, '#setup/team', me='NT'); t.see('#v-setup .s2-rows'); t.press('#v-setup [data-do=setup-add]'); t.see('#leaf .u-send'); f = t.pg.locator('#leaf input'); f.nth(0).fill('Sample Person'); rest(t); [t.pg.locator(f'#leaf [data-key={k}]').fill(v) for k, v in (('initials', 'ZZ'), ('email', 'sample.person@example.org')) if t.pg.locator(f'#leaf [data-key={k}]').count()]; t.send('#leaf'); ok(says(t, 'is on the team'), 'practice: a person is added', line(t) + panel(t)[:200])
    x = t.js("async () => { " + S_ + " const DB = (await import('/staff6/data.js')).DB, c = S.campaigns.find(c => !c.archived_at), l = M.issueNames().map(M.issueRow).filter(Boolean); await DB.mergeIssues(l[0].id, l[1].id); c.keywords = ['sample words']; window.__nextup.M.refresh?.('own'); return { c: c.id, from: l[0].id }; }")
    there = "async x => { const { S } = await import('/staff6/data.js'), i = S.issues.find(i => i.id === x.from); return [S.advocates.some(a => a.full_name === 'Sample Person'), S.campaigns.find(c => c.id === x.c).keywords.join() === 'sample words', !i || !!i.archived_at]; }"
    ok(t.js(there, x) == [True] * 3, 'practice: all three are done', t.js(there, x)); t.pg.reload(); t.pg.wait_for_function(P.READY); ok(t.js(there, x) == [True] * 3, 'practice: and still there after a reload', t.js(there, x)); t.js("() => window.__nextup.APP.verbs.startover()"); t.pg.wait_for_timeout(1500); t.pg.wait_for_function(P.READY); ok(t.js(there, x) == [False] * 3, 'practice: Start over takes them away', t.js(there, x)); ok(not t.errs, 'practice: no script error', t.errs); t.b.close()

@test
def opens_whole(p):
    """Messages opens with everything, whatever was chosen the last time"""
    t = P.Page(p, '#me/messages', me='NT'); t.see('#v-me-messages h1'); c = t.js("async () => { const { LIST } = await import('/nextup2/list.js'); return [LIST.def('me/messages').anew, LIST.q('me/messages')]; }"); f = t.js("async () => { const { LIST } = await import('/nextup2/list.js'); LIST.change('me/messages', { show: 'read' }); return JSON.stringify(LIST.q('me/messages')); }"); t.js("() => window.__nextup.APP.to('#next-up')"); t.see('#v-next-up h1'); t.js("() => window.__nextup.APP.to('#me/messages')"); t.see('#v-me-messages h1'); g = t.js("async () => { const { LIST } = await import('/nextup2/list.js'); return LIST.q('me/messages'); }"); ok(c[0] is True and g == c[1], 'Messages: opened again, nothing is filtered', [c, f, g]); t.b.close()

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if L.ONLY and k not in L.ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
