# A new bill goes to the right person, and every bill shows its issue and can move (R-438, structure changes 1 and 4). The live code path
# (no ?demo) against the fake Supabase: the one save and what it carries, Undo, a failed save, a bill added from search, and moving a bill
# between issues with Undo, with the database's own rule for a bill put on an issue (migration 091) played by this file.
#   python3 tests/nextup2_new_bill.py [base] [--only=name] [--shots=folder]     base defaults to http://127.0.0.1:8833
import sys, json, pathlib, re, uuid
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import fake_supa
from fake_supa import RPC
from nextup2_live import Page, ok, res, quiet, lead, by, fresh, ONLY, BASE, SHOTS

NID = str(uuid.uuid4())
def new_bill(like=None, n=9001): return {'id': NID, 'bill_number': f'HB{n}', 'chamber': 'House', 'title': 'RELATING TO SAFETY.', 'description': 'Requires drivers to stop for people.', 'introduced_at': None, 'companions': [], 'matches': [{'campaign_id': None, 'name': 'x', 'terms': ['safety']}], 'lookalike': {'id': like} if like else None}
def add_row(rec, bid, number, **k):
    row = {**{x: None for x in rec.data['bills'][0]}, 'id': bid, 'bill_number': number, 'chamber': 'House', 'title': 'RELATING TO SAFETY.', 'description': 'Requires drivers to stop for people.', 'session_year': rec.data['bills'][0]['session_year'], 'tracked': False, 'is_public': False, 'referrals': [], 'sponsors': [], 'companions': []}
    row.update(k); rec.data['bills'].append(row); return row
def _track(body, rec):
    b = next((x for x in rec.data['bills'] if x['id'] == body['p_bill']), None) or add_row(rec, body['p_bill'], 'HB9001')
    b.update(tracked=True, position=body.get('p_position'), stage='introduced'); lead(rec, b, body['p_lead'])
    if body.get('p_issue'): rec.data['bill_issues'].append({'bill_id': b['id'], 'issue_id': body['p_issue']})
    return {'bill': b['id'], 'tracked': True}
def _untrack(body, rec):
    for b in rec.data['bills']:
        if b['id'] == body['p_bill']: b['tracked'] = False
    for t in ('bill_assignments', 'bill_issues'): rec.data[t][:] = [x for x in rec.data[t] if x['bill_id'] != body['p_bill']]
    return {'bill': body['p_bill'], 'undone': True, 'tracked': False}

def rules(holder):
    """bill_issues and bill_assignments have no id: the fake database does not take rows off them, and 091's trigger is not in it"""
    def route(r):
        rec, q = holder['rec'], r.request.url; m = r.request.method; table = q.split('/rest/v1/')[1].split('?')[0]
        if m not in ('POST', 'DELETE'): return r.fallback()
        import urllib.parse; f = {k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlparse(q).query).items()}
        body = r.request.post_data_json if m == 'POST' else None; rec.writes.append({'method': m, 'path': f'/rest/v1/{table}', 'query': f, 'body': body})
        if m == 'DELETE':
            def hit(x): return all((str(x.get(k)) == v[3:]) if v.startswith('eq.') else (str(x.get(k)) != v[4:]) if v.startswith('neq.') else True for k, v in f.items())
            rec.data[table][:] = [x for x in rec.data[table] if not hit(x)]
        else:
            for row in body if isinstance(body, list) else [body]:
                if not any(x['bill_id'] == row['bill_id'] and x.get('issue_id', x.get('advocate_id')) == row.get('issue_id', row.get('advocate_id')) for x in rec.data[table]): rec.data[table].append(dict(row))
                if table == 'bill_issues':
                    i = next(x for x in rec.data['issues'] if x['id'] == row['issue_id']); b = next(x for x in rec.data['bills'] if x['id'] == row['bill_id'])
                    if i.get('owner_id') and not any(a['bill_id'] == b['id'] for a in rec.data['bill_assignments']): lead(rec, b, i['owner_id'])
                    if i.get('talking_points') and not b.get('talking_points'): b['talking_points'] = list(i['talking_points'])
        r.fulfill(status=201 if m == 'POST' else 204, headers=fake_supa.CORS)
    def before(pg):
        for t in ('bill_issues', 'bill_assignments'): pg.route(f'**/rest/v1/{t}*', route)
    return before

def issue(rec, n=0): return [i for i in rec.data['issues'] if not i.get('archived_at')][n]
def setup_new(rec, owner=None, active=True):
    quiet(rec); rec.me['can_approve'] = True      # a bill with no issue lead and no coalition lead is the approver's to sort (R-440)
    a, b = issue(rec, 0), issue(rec, 1); a['owner_id'] = by(rec, owner)['id'] if owner else rec.me['id']; b['owner_id'] = by(rec, 'KR')['id']      # a bill of somebody else's issue is on their list, not this one (R-440)
    if not active: by(rec, owner)['is_active'] = False
    like = fresh(rec); rec.data['bill_issues'][:] = [x for x in rec.data['bill_issues'] if x['bill_id'] != like['id']] + [{'bill_id': like['id'], 'issue_id': a['id']}]
    second = str(uuid.uuid4())      # one id for every answer: a list is now read for each coalition it covers, and the same bill comes back
    RPC['triage_queue'] = lambda body, r: [new_bill(like['id']), {**new_bill(None, 9002), 'id': second, 'title': 'RELATING TO ZEBRAS.', 'description': 'Zebras.'}]
    RPC['triage_track_team'], RPC['triage_track_team_undo'] = _track, _untrack
    return a, b
def calls(t, fn='triage_track_team'): return [c['body'] for c in t.rec.rpc_calls(fn)]
def sorter(p, setup, w=1440, h=900):
    holder = {}
    def s(rec): holder['rec'] = rec; return setup(rec)
    t = Page(p, w, h, setup=s, march=True, before=rules(holder)); t.pg.wait_for_timeout(1500); t.pg.evaluate("window.__nextup.APP.leaf('sort')"); t.pg.wait_for_timeout(700); return t
def first(t, ini): return t.pg.evaluate('id => window.__nextup.M.nameOfId(id)', by(t.rec, ini)['id'])

T = {}
def test(f): T[f.__name__] = f; return f

# What stood in the margin of the first page stands on All with you since R-451.
def allwith(t): t.pg.evaluate("() => { const A = window.__nextup.APP; A.close(true); A.go('next-up'); A.to('#next-up/all'); }"); t.pg.wait_for_selector('#v-next-up-all h1'); t.pg.wait_for_timeout(500); return ' '.join(t.text('#v-next-up-all').replace('\xa0', ' ').split())

@test
def card_and_monitor(p):
    for w, h in ((1440, 900), (390, 844)):
        t = sorter(p, setup_new, w, h); a, b = t.x; s = t.text('#leaf'); t.shot(f'live-card-{w}')
        ok(a['name'] in s and 'Lead: You, since this is your issue' in s, f'{w}: the card says the issue and who would lead it', s[:600]); ok(not t.rec.rpcs or not calls(t), f'{w}: nothing saved by looking')
        t.press('#leaf [data-do=sort][data-b=watch]', 1600); c = calls(t)
        ok(len(c) == 1 and c[0]['p_position'] == 'monitor' and c[0]['p_issue'] == a['id'] and c[0]['p_lead'] == t.rec.me['id'] and c[0]['p_issue_via'] == 'suggested', f'{w}: Monitor it is one save with what the card shows', c)
        # on a phone the panel itself takes it back ("Put HB 9001 back"), and says it aloud: a message at the foot lay on the next bill's answers
        spoken = t.pg.inner_text('#say') if w < 1000 else t.said(); ok('You lead it' in spoken and t.pg.locator('#undo').is_visible() == (w >= 1000), f'{w}: and it says who leads it', spoken); t.press('#undo [data-do=undo]' if w >= 1000 else '#leaf [data-do=putback]', 1600); ok(len(calls(t, 'triage_track_team_undo')) == 1, f'{w}: Undo takes it back', t.said()); t.done(f'card {w}')

@test
def change_on_the_card(p):
    t = sorter(p, setup_new); a, b = t.x; t.press('#leaf [data-do=newchange]', 500); t.press('#leaf [data-do=newothers]', 500); t.pg.fill('#leaf [data-newissue]', b['name']); t.pg.wait_for_timeout(600); s = t.text('#leaf')
    ok('Lead: You' in s and f"{first(t, 'KR')}, who has this issue" in s, 'another issue leaves the lead as it was, and names who has the issue beside it', s[:700]); t.press('#leaf [data-do=sort][data-b=watch]', 1600); c = calls(t)
    ok(len(c) == 1 and c[0]['p_issue'] == b['id'] and c[0]['p_lead'] == t.rec.me['id'] and c[0]['p_issue_via'] == 'changed', 'and that is what is saved', c); t.done('change on card')

@test
def no_guess_and_nobody(p):
    t = sorter(p, lambda rec: setup_new(rec, 'KV', False)); a, b = t.x; s = t.text('#leaf'); ok('Lead: You' in s and 'who has this issue' not in s, 'an owner who is no longer active is nobody', s[:600])
    t.press('#leaf [data-do=sort][data-b=skip]', 1500); s = t.text('#leaf'); ok('Issue: None yet Lead: You' in ' '.join(s.split()), 'no guess is said plainly', s[:600]); t.press('#leaf [data-do=sort][data-b=watch]', 1600); c = calls(t)
    ok(len(c) == 1 and c[0]['p_issue'] is None and c[0]['p_lead'] == t.rec.me['id'] and c[0]['p_issue_via'] == 'staff', 'no issue: you lead it, and the lead is sent', c); t.done('no guess')

@test
def no_guess_goes_to_the_coalition(p):
    """a bill with no guess goes to whoever runs the coalition whose words it matched, not to whoever sorts it"""
    def setup(rec, active=True):
        x = setup_new(rec); c = rec.data['campaigns'][0]; c.update(owner_id=rec.me['id'] if active else by(rec, 'RK')['id'], name='Test Coalition', public_name=None); by(rec, 'RK')['is_active'] = active
        RPC['triage_queue'] = lambda body, r: [{**new_bill(None, 9002), 'id': str(uuid.uuid4()), 'title': 'RELATING TO ZEBRAS.', 'description': 'Zebras.', 'matches': [{'campaign_id': c['id'], 'name': 'Test Coalition', 'terms': ['zebras']}]}]; return x
    t = sorter(p, setup); s = t.text('#leaf'); ok('Issue: None yet Lead: You, since you run Test Coalition' in ' '.join(s.split()), 'no guess: whoever runs the coalition leads it', s[:600])
    t.press('#leaf [data-do=sort][data-b=work]', 900); on = t.pg.locator('#leaf [data-do=newwho][aria-pressed=true]').inner_text(); ok(on == 'You', 'and Work on it says the same', on)
    t.press('#leaf [data-do=sortnext]', 1700); c = calls(t); ok(len(c) == 1 and c[0]['p_lead'] == t.rec.me['id'] and c[0]['p_issue'] is None and c[0]['p_campaign'] == t.rec.data['campaigns'][0]['id'], 'that is what is saved, in one call', c); t.done('coalition')
    def short(rec): x = setup(rec); rec.data['campaigns'][0]['name'] = 'HIC'; return x
    t = sorter(p, short); s = t.text('#leaf'); ok('Lead: You, since you run the HIC coalition' in ' '.join(s.split()), 'a short name alone says it is a coalition (R-440)', s[:600]); t.done('coalition, short name')
    def both(rec): x = setup(rec); rec.data['campaigns'][0].update(name='HIC', public_name='Immunization'); return x
    t = sorter(p, both); s = t.text('#leaf'); ok('Lead: You, since you run the Immunization coalition' in ' '.join(s.split()), 'with both names it is the full one, as everywhere (R-451)', s[:600]); t.done('coalition, both names')
    def general(rec): x = setup(rec); rec.data['campaigns'][0]['name'] = 'General HIPHI'; return x
    t = sorter(p, general); s = t.text('#leaf'); ok('Lead: You, since you run General HIPHI' in ' '.join(s.split()), 'the general list is not called a coalition (R-440)', s[:600]); t.done('coalition, the general list')
    t = sorter(p, lambda rec: setup(rec, False)); s = t.text('#leaf'); ok('Issue: None yet Lead: You' in ' '.join(s.split()), 'somebody who has left runs nothing', s[:600]); t.done('coalition, nobody')

@test
def work_on_it(p):
    t = sorter(p, setup_new); a, b = t.x; t.press('#leaf [data-do=sort][data-b=work]', 900); s = t.text('#leaf'); t.shot('live-work')
    ok('Which issue?' in s and 'Who leads it?' in s and 'Our position' in s and 'You, who have this issue' in s and 'Save, next bill' in s, 'Work on it asks the three things', s[:600])
    t.pg.keyboard.press('Escape'); t.pg.wait_for_timeout(700); ok(not calls(t) and not t.rec.writes, 'closed before Next bill: nothing is saved', t.rec.writes[:3])
    t.pg.evaluate("window.__nextup.APP.leaf('sort')"); t.pg.wait_for_timeout(700); ok(t.pg.locator('#leaf [data-do=sort][data-b=work]').count() == 1 and t.pg.evaluate('window.__nextup.APP.toSort') == 2, 'and the bill is still waiting')
    t.press('#leaf [data-do=sort][data-b=work]', 900); t.press(f'#leaf [data-do=newissue][data-b=""]', 500); ok(t.pg.locator('#leaf [data-do=newwho][aria-pressed=true]').inner_text() == 'You', 'No issue: the suggested lead is you')
    t.press(f"#leaf [data-do=newissue][data-b=\"{a['id']}\"]", 500); t.press('#leaf [data-do=newpeople]', 500); lee = first(t, 'KR'); t.press(f'#leaf .names [data-do=newwho][data-b="{lee}"]', 500)
    t.press('#leaf [data-do=newothers]', 500); t.pg.fill('#leaf [data-newissue]', b['name']); t.pg.wait_for_timeout(500); t.press('#leaf [data-do=newothers]', 400); t.press(f"#leaf [data-do=newissue][data-b=\"{a['id']}\"]", 500)
    ok(lee in t.pg.locator('#leaf [data-do=newwho][aria-pressed=true]').inner_text(), 'a lead somebody chose stays when the issue changes'); t.press('#leaf [data-do=newpos][data-b="1"]', 500); ok(not calls(t), 'still nothing saved')
    t.press('#leaf [data-do=sortnext]', 1700); c = calls(t)
    ok(len(c) == 1 and c[0]['p_position'] == 'support' and c[0]['p_issue'] == a['id'] and c[0]['p_lead'] == by(t.rec, 'KR')['id'], 'Next bill is one call with position, issue and lead', c)
    ok(not t.rec.writes and 'leads it' in t.said() and 'ZEBRAS' not in t.said(), 'nothing else is written, and it says so', [t.rec.writes[:2], t.said()]); ok('Monitor it' in t.text('#leaf'), 'the next bill is shown', t.text('#leaf')[:200])
    t.press('#undo [data-do=undo]', 1600); ok(len(calls(t, 'triage_track_team_undo')) == 1 and t.pg.evaluate('window.__nextup.APP.toSort') == 2, 'Undo takes back all of it and it waits again', t.said()); t.done('work on it')

@test
def failed_save(p):
    t = sorter(p, setup_new); t.press('#leaf [data-do=sort][data-b=work]', 900); t.press('#leaf [data-do=newpos][data-b="2"]', 400)
    t.pg.route('**/rest/v1/rpc/triage_track_team', lambda r: r.fulfill(status=500, headers=fake_supa.CORS, content_type='application/json', body='{"message":"no answer"}'))
    t.press('#leaf [data-do=sortnext]', 1700); ok('did not go through' in t.said(), 'a failed save is said plainly', t.said()); ok('Which issue?' in t.text('#leaf') and t.pg.locator('#leaf [data-do=newpos][aria-pressed=true]').count() == 1 and t.pg.evaluate('window.__nextup.APP.toSort') == 2, 'the choices stay, and the bill is still waiting'); t.done('failed save', allow=('500', 'no answer'))

@test
def from_search(p):
    def setup(rec):
        quiet(rec); RPC['triage_track_team'], RPC['triage_track_team_undo'] = _track, _untrack; RPC['triage_queue'] = []; return add_row(rec, str(uuid.uuid4()), 'HB9100', description='Zebras.', title='RELATING TO ZEBRAS.')
    holder = {}; t = Page(p, setup=lambda r: (holder.update(rec=r), setup(r))[1], march=True, before=rules(holder)); x = t.x; t.pg.evaluate("window.__nextup.APP.leaf('untracked', 'HB 9100')"); t.pg.wait_for_timeout(1200)
    s = t.text('#leaf'); ok('Which issue?' in s and 'Who leads it?' in s and 'Done' in s and not calls(t), 'adding from search asks first', s[:500])
    t.press('#leaf [data-do=addsave]', 2000); c = calls(t); ok(len(c) == 1 and c[0]['p_bill'] == x['id'] and c[0]['p_lead'] == t.rec.me['id'] and c[0]['p_position'] is None, 'Done is the one save, with a lead', c or t.said())
    ok('It is on our list' in t.text('#leaf') and 'You lead it' in t.said(), 'the panel says it is on our list', [t.text('#leaf')[:300], t.said()]); t.press('#undo [data-do=undo]', 1600); ok(len(calls(t, 'triage_track_team_undo')) == 1, 'Undo takes it back', t.said()); t.done('from search')

# ---------- everyone sorts their own (R-440, Nate 26 Dec 2026) ----------
def three(rec, me='admin'):
    """three new bills: one of KV's coalition, one of KV's and RK's, one of a coalition nobody leads"""
    quiet(rec); c = rec.data['campaigns']
    for x in c: x.update(owner_id=None, keywords=[])
    for x, o, n in ((c[0], 'KV', 'First Coalition'), (c[1], 'RK', 'Second Coalition'), (c[2], None, 'Third Coalition')): x.update(owner_id=by(rec, o)['id'] if o else None, keywords=['zebra'], name=n, public_name=None)
    if me == 'approver': rec.me['can_approve'] = True
    if me == 'runs': c[1]['owner_id'] = rec.me['id']
    def row(n, cs): return {**new_bill(None, n), 'id': str(uuid.uuid4()), 'title': f'RELATING TO ZEBRAS {n}.', 'description': 'Zebras.', 'matches': [{'campaign_id': x['id'], 'name': x['name'], 'terms': ['zebras']} for x in cs]}
    rows = [row(9001, [c[0]]), row(9002, [c[0], c[1]]), row(9003, [c[2]])]
    decided = lambda: {x['bill_id'] for x in rec.data.get('bill_triage', [])}
    RPC['triage_queue'] = lambda body, r: [x for x in rows if x['id'] not in decided() and any(m['campaign_id'] == body.get('p_campaign') or body.get('p_campaign') is None for m in x['matches'])]
    RPC['triage_track_team'], RPC['triage_track_team_undo'] = _track, _untrack; rec.data['bill_triage'] = []; return rows
def waiting(t): return t.pg.evaluate('window.__nextup.APP.toSort')
def answered(rec, x, who, decision='track'):
    rec.data['bill_triage'].append({'bill_id': x['id'], 'decision': decision, 'decided_by': by(rec, who)['id']})
    if decision == 'track': rec.data['bill_assignments'].append({'bill_id': x['id'], 'advocate_id': by(rec, who)['id'], 'is_lead': True})

@test
def whose_list(p):
    for me, want, what in (('admin', 0, 'an admin who runs no coalition is asked to sort nothing'), ('approver', 1, 'what has no lead is for whoever approves'), ('runs', 1, 'a coalition is its lead own to sort')):
        t = sorter(p, lambda rec: three(rec, me)); s = t.text('#leaf'); ok(waiting(t) == want, what, [waiting(t), s[:300]])
        if me == 'admin': ok('sorted by whoever leads its issue' in s and 'to sort' not in t.text(), 'and it says who does', [s[:300], t.text()[:300]])
        if me == 'approver': ok('HB 9003' in s, 'the one nobody leads', s[:200])
        if me == 'runs': ok('HB 9002' in s and 'Lead: You, since you run Second Coalition' in ' '.join(s.split()), 'two issues: on the second lead list too, with them as lead', s[:500])
        t.done(f'whose list, {me}')

@test
def the_first_answer_stands(p):
    t = sorter(p, lambda rec: three(rec, 'runs')); x = t.x[1]; kv = first(t, 'KV'); ok('HB 9002' in t.text('#leaf'), 'the bill of two issues is on my list', t.text('#leaf')[:200])
    answered(t.rec, x, 'KV'); t.press('#leaf [data-do=sort][data-b=watch]', 1800); s = t.text('#leaf'); heard = f'{kv} sorted HB 9002: on our list. {kv} leads it.'
    ok(not calls(t) and not t.rec.rpc_calls('triage_skip'), 'somebody else sorted it while it was on screen: nothing is written over their choice', calls(t))
    ok(heard in s and waiting(t) == 0, 'it leaves the list, and says who did what', [s[:400], t.said()]); t.done('sorted by another')
    # the next day: it was on the list the last time, and a teammate has said not for us since
    t = sorter(p, lambda rec: three(rec, 'runs')); x = t.x[1]; answered(t.rec, x, 'KV', 'skip'); t.pg.reload(wait_until='load'); t.pg.wait_for_timeout(2500)
    s = allwith(t); ok(f'{first(t, "KV")} sorted HB 9002: not for us.' in s and waiting(t) == 0, 'gone since last time: All with you says so', s[:400])
    t.pg.evaluate("window.__nextup.APP.leaf('sort')"); t.pg.wait_for_timeout(600); ok('sorted HB 9002: not for us.' in t.text('#leaf'), 'and so does the list', t.text('#leaf')[:300])
    t.pg.reload(wait_until='load'); t.pg.wait_for_timeout(2500); ok('HB 9002' not in t.text(), 'once it has been read it is not said again', t.text()[:300]); t.done('said once')

@test
def the_issue_lead_sorts(p):
    """whose list a new bill is on is the rule the card names a lead with: the guessed issue's lead, then the coalition's, then whoever approves"""
    for who, want in (('issue', 1), ('coalition', 0), ('approver', 0)):
        def setup(rec, who=who):
            quiet(rec); rec.me['can_approve'] = who == 'approver'; a = issue(rec, 0); a['owner_id'] = rec.me['id'] if who == 'issue' else by(rec, 'PH')['id']      # the issue's lead runs no coalition of their own here
            c = rec.data['campaigns']
            for x in c: x.update(owner_id=None, keywords=[])
            c[0].update(owner_id=rec.me['id'] if who == 'coalition' else by(rec, 'KV')['id'], keywords=['safety'], name='First Coalition')
            like = fresh(rec); rec.data['bill_issues'][:] = [x for x in rec.data['bill_issues'] if x['bill_id'] != like['id']] + [{'bill_id': like['id'], 'issue_id': a['id']}]
            row = {**new_bill(like['id']), 'matches': [{'campaign_id': c[0]['id'], 'name': 'First Coalition', 'terms': ['safety']}]}
            RPC['triage_queue'] = lambda body, r: [row] if body.get('p_campaign') in (None, c[0]['id']) else []; RPC['triage_track_team'], RPC['triage_track_team_undo'] = _track, _untrack; rec.data['bill_triage'] = []; return a
        t = sorter(p, setup); s = t.text('#leaf'); ok(waiting(t) == want, f'seen as the {who} lead: {want} to sort', [waiting(t), s[:300]])
        if who == 'issue': ok('Lead: You, since this is your issue' in s, 'and the card agrees with the list', s[:400])
        else: ok('HB 9001' not in s, f'seen as the {who} lead: it is not on their list', s[:300])
        t.done(f'issue lead sorts, {who}')

def cut_off(rec, mine):
    """an issue lead with `mine` bills of their own, and a coalition of somebody else's that comes back full at 400"""
    quiet(rec); rec.me['can_approve'] = False; a = issue(rec, 0); a['owner_id'] = rec.me['id']; c = rec.data['campaigns']
    for i, x in enumerate(c): x.update(owner_id=by(rec, 'KV')['id'], keywords=['zebra'] if i < 6 else [])
    like = fresh(rec); rec.data['bill_issues'][:] = [x for x in rec.data['bill_issues'] if x['bill_id'] != like['id']] + [{'bill_id': like['id'], 'issue_id': a['id']}]
    rows = [{**new_bill(like['id'] if k < mine else None, 9001 + k), 'id': str(uuid.uuid4()), 'title': f'RELATING TO ZEBRAS {k}.', 'description': 'Zebras.', 'matches': [{'campaign_id': c[0]['id'], 'name': 'x', 'terms': ['zebras']}]} for k in range(400)]
    RPC['triage_queue'] = lambda body, r: rows if body.get('p_campaign') == c[0]['id'] else []; RPC['triage_skip'] = None; rec.data['bill_triage'] = []
# how many of the queue's reads are out at one time
AT_ONCE = """(() => { const f = window.fetch; let out = 0; window.__atOnce = 0; window.fetch = (u, o) => { if (!String(u?.url || u).includes('/rpc/triage_queue')) return f(u, o); window.__atOnce = Math.max(window.__atOnce, ++out); return f(u, o).finally(() => { out--; }); }; })()"""
def reads(t): return len(t.rec.rpc_calls('triage_queue'))
def skip(t): t.press('#leaf [data-do=sort][data-b=skip]', 1800)

@test
def a_full_list(p):
    """a list cut at 400: what is said about this person's own is true, and it is not all read again after every answer"""
    holder = {}
    t = Page(p, setup=lambda r: (holder.update(rec=r), cut_off(r, 3))[1], march=True, before=lambda pg: (pg.add_init_script(AT_ONCE), rules(holder)(pg))); t.pg.wait_for_timeout(2500)
    ok(('New bills to sort' in t.text() or 'Sort new bills' in t.text()) and 'on top of it' not in t.text(), 'full: the front page puts no number on it, and does not say the day is done', t.text()[:300])
    t.pg.evaluate("window.__nextup.APP.leaf('sort')"); t.pg.wait_for_timeout(700); s = t.text('#leaf'); n = reads(t)
    ok('3 to go, older ones may follow' in s and 'More than' not in s, 'full: the count is theirs, and says older ones may follow', s[-300:])
    at = t.pg.evaluate('window.__atOnce'); ok(n == 6 and at <= 3, 'full: every list is read once, three at a time', [n, at])
    skip(t); ok(reads(t) == n and waiting(t) == 2, 'full: an answer just after does not read them all again', [n, reads(t), waiting(t)])
    t.pg.clock.fast_forward(61000); t.pg.wait_for_timeout(500); skip(t); ok(reads(t) == n + 6, 'full: a minute on, it does', [n, reads(t)])
    skip(t); s = t.text('#leaf'); ok(reads(t) == n + 12, 'full: and at once when none are left', [n, reads(t)])
    ok('Nothing to sort in the newest 400' in s and 'You sorted 3.' in s and 'older ones may follow' in s and 'All sorted' not in s, 'full: with theirs done, it does not say all is sorted', s[:400]); t.done('a full list')
    t = Page(p, setup=lambda r: (holder.update(rec=r), cut_off(r, 0))[1], march=True, before=rules(holder)); t.pg.wait_for_timeout(2500); t.pg.evaluate("window.__nextup.APP.leaf('sort')"); t.pg.wait_for_timeout(700); s = t.text('#leaf')
    ok('Nothing to sort in the newest 400' in s and 'Only the newest 400 bills for each coalition were looked at' in s and 'No new bills to sort' not in s, 'full: none of theirs among them is not none at all', s[:400]); t.done('a full list, none of theirs')

@test
def phone_failure_line(p):
    """on a phone the panel says what was done: an earlier failure does not stay up over a press that went through"""
    def setup(rec): x = setup_new(rec); RPC['triage_skip'] = None; return x
    t = sorter(p, setup, 390, 844); url = '**/rest/v1/rpc/triage_skip*'
    t.pg.route(url, lambda r: r.fulfill(status=500, headers=fake_supa.CORS, content_type='application/json', body='{"message":"no answer"}') if r.request.method == 'POST' else r.fallback())
    skip(t); ok('did not go through' in t.said() and waiting(t) == 2, 'phone: a save that fails is said', [t.said(), waiting(t)])
    t.pg.unroute(url); skip(t); ok(waiting(t) == 1 and 'did not go through' not in t.said(), 'phone: and the line is gone once the next press has gone through', [t.said(), waiting(t)]); t.done('phone failure line', allow=('500', 'no answer'))

def searched(rec):
    """a bill that is not on our list, for the add-from-search panel"""
    quiet(rec); RPC['triage_track_team'], RPC['triage_track_team_undo'] = _track, _untrack; RPC['triage_queue'] = []; rec.data['bill_triage'] = []; return add_row(rec, str(uuid.uuid4()), 'HB9100', description='Zebras.', title='RELATING TO ZEBRAS.')
def add_from_search(p):
    holder = {}; t = Page(p, setup=lambda r: (holder.update(rec=r), searched(r))[1], march=True, before=rules(holder)); t.pg.evaluate("window.__nextup.APP.leaf('untracked', 'HB 9100')"); t.pg.wait_for_timeout(1200); return t
def message_in_sight(t): return t.pg.evaluate("() => { const e = document.querySelector('#undo'), b = e.getBoundingClientRect(); return !e.hidden && b.height > 20 && e.contains(document.elementFromPoint(b.left + 40, b.top + b.height / 2)); }")

@test
def taken_off_since(p):
    t = add_from_search(p); answered(t.rec, t.x, 'KV'); t.rec.data['bill_assignments'][:] = [x for x in t.rec.data['bill_assignments'] if x['bill_id'] != t.x['id']]      # added once by a teammate, and taken off again: the old answer is still on record
    t.press('#leaf [data-do=addsave]', 2000); ok(len(calls(t)) == 1 and 'You lead it' in t.said(), 'a bill that was taken off the list is added again by whoever wants it', [calls(t), t.said()]); t.done('taken off since')

@test
def added_a_moment_ago(p):
    t = add_from_search(p); t.x.update(tracked=True, stage='introduced'); answered(t.rec, t.x, 'KV'); kv = first(t, 'KV'); t.press('#leaf [data-do=addsave]', 3500); s = t.text('#leaf')
    ok(not calls(t), 'a teammate has just added it: nothing is written over theirs', calls(t))
    ok(message_in_sight(t) and f'{kv} sorted HB 9100: on our list. {kv} leads it.' in t.said(), 'and that is said where it can be seen', t.said())
    ok('It is on our list' in s and 'Which issue?' not in s and f'{kv} lead' in t.said(), 'the panel says it is on our list, and who leads it', [s[:300], t.said()]); t.press('#leaf [data-do=page][data-a=bill]', 1200); ok(f'{kv} lead' in t.text('#v-bill'), 'and its page is one press away', t.text('#v-bill')[:300]); t.done('added a moment ago')

def six(rec):
    """six bills of my coalition, one list"""
    base = three(rec, 'runs')[1]; c = rec.data['campaigns'][1]['id']
    rows = [{**base, 'id': str(uuid.uuid4()), 'bill_number': f'HB{n}', 'matches': [{'campaign_id': c, 'name': 'x', 'terms': ['zebras']}]} for n in range(9001, 9007)]
    RPC['triage_queue'] = lambda body, r: [x for x in rows if x['id'] not in {d['bill_id'] for d in rec.data['bill_triage']}] if body.get('p_campaign') == c else []
    return rows
SORTED = re.compile(r'sorted HB 900\d: not for us\.')
def closed(t, ms=900): t.pg.evaluate("window.__nextup.APP.close()"); t.pg.wait_for_timeout(ms)
def opened(t): t.pg.evaluate("window.__nextup.APP.leaf('sort')"); t.pg.wait_for_timeout(1300); return t.text('#leaf')

@test
def lines_are_said_once(p):
    """R-440: what a teammate sorted is said once, more than three wait their turn, and the front page stops saying it"""
    t = sorter(p, six)
    for x in t.x: answered(t.rec, x, 'KV', 'skip')
    closed(t); t.pg.reload(wait_until='load'); t.pg.wait_for_timeout(2500); s = allwith(t); ok(SORTED.search(s), 'All with you says what a teammate sorted', s[:300])
    a = SORTED.findall(opened(t)); closed(t); front = SORTED.findall(allwith(t)); ok(len(a) == 3 and len(front) == 1 and front[0] not in a, 'three lines, and All with you goes on to the next one', [a, front])
    b = SORTED.findall(opened(t)); closed(t); ok(len(b) == 3 and not set(a) & set(b), 'the other three, none said twice', [a, b])
    ok(not SORTED.search(t.text()) and not SORTED.findall(opened(t)), 'then nothing is left to say, and the front page stops', t.text()[:300]); t.done('lines said once')

@test
def a_read_line_goes_with_the_next_answer(p):
    t = sorter(p, six); closed(t); answered(t.rec, t.x[1], 'KV', 'skip'); t.pg.reload(wait_until='load'); t.pg.wait_for_timeout(2500); RPC['triage_skip'] = None; lines = lambda: t.pg.locator('#leaf [data-news]').count()
    opened(t); ok(lines() == 1, 'the line is there while there is something to sort', t.text('#leaf')[:300]); skip(t); ok(lines() == 0 and waiting(t) == 4, 'read, it goes with the next answer', [lines(), t.text('#leaf')[:300]]); t.done('read line goes')

@test
def an_answer_taken_back(p):
    """R-440: a teammate takes their answer back: the bill is on my list again, and the line that said they sorted it is gone"""
    for how in ('the list is read again', 'the panel is open'):
        t = sorter(p, lambda rec: three(rec, 'runs')); x = t.x[1]; answered(t.rec, x, 'KV', 'skip'); t.pg.clock.fast_forward(21000); closed(t, 500); opened(t)
        ok(waiting(t) == 0 and 'sorted HB 9002: not for us.' in t.text('#leaf'), f'{how}: answered by a teammate, it leaves the list', t.text('#leaf')[:300])
        t.rec.data['bill_triage'].clear()
        if how == 'the list is read again': t.pg.evaluate("import('/nextup2/sort.js').then(m => m.load())"); t.pg.wait_for_timeout(1500)
        else: t.pg.clock.fast_forward(21000); closed(t, 500); opened(t)
        s = t.text('#leaf'); ok(waiting(t) == 1 and 'HB 9002' in s and 'sorted HB 9002' not in s, f'{how}: taken back, it is on the list again', [waiting(t), s[:300]]); t.done(f'taken back, {how}')

FAILS = lambda r: r.fulfill(status=500, headers=fake_supa.CORS, content_type='application/json', body='{"message":"no answer"}')
@test
def the_check_fails(p):
    """R-440: adding from search never writes over a teammate's lead when the check fails part way, and a slow check is said"""
    t = add_from_search(p); t.x.update(tracked=True, stage='introduced'); answered(t.rec, t.x, 'KV'); t.pg.route('**/rest/v1/bill_triage*', FAILS); t.press('#leaf [data-do=addsave]', 3500)
    ok(not calls(t) and 'HB 9100 is on our list already.' in t.said(), 'on our list, but who sorted it cannot be read: nothing is saved', [calls(t), t.said()]); t.done('check fails, on the list', allow=('500', 'no answer'))
    t = add_from_search(p); url = re.compile(r'/rest/v1/bills\?select=tracked&'); t.pg.route(url, FAILS); t.press('#leaf [data-do=addsave]', 2500)
    ok(not calls(t) and 'did not go through' in t.said(), 'not known whether it is on our list: nothing is saved, and the press says so', [calls(t), t.said()]); t.done('check fails', allow=('500', 'no answer'))
    t = add_from_search(p); held = []; t.pg.route(url, lambda r: held.append(r)); t.press('#leaf [data-do=addsave]', 600)
    busy = t.pg.locator('#leaf [data-do=addsave][aria-busy=true]').count(); t.pg.clock.fast_forward(7000); t.pg.wait_for_timeout(500)
    ok(held and busy == 1 and 'Still saving' in t.said(), 'a check that hangs: the button is busy and the page says so', [len(held), busy, t.said()]); t.done('check hangs')

def moving(rec):
    quiet(rec); b = fresh(rec); lead(rec, b); a, c = issue(rec, 0), issue(rec, 1); a['owner_id'] = None; c['owner_id'] = by(rec, 'KV')['id']; c['talking_points'] = ['Fewer people get hurt.']; b['talking_points'] = None
    rec.data['bill_issues'][:] = [x for x in rec.data['bill_issues'] if x['bill_id'] != b['id']] + [{'bill_id': b['id'], 'issue_id': a['id']}]; return b, a, c
def on(t, b): return sorted(x['issue_id'] for x in t.rec.data['bill_issues'] if x['bill_id'] == b['id'])
def leads(t, b): return [x['advocate_id'] for x in t.rec.data['bill_assignments'] if x['bill_id'] == b['id']]
def mover(p, w=1440, h=900, setup=moving):
    holder = {}; t = Page(p, w, h, setup=lambda r: (holder.update(rec=r), setup(r))[1], march=True, before=rules(holder)); return t
def issues_of(t, n): t.pg.evaluate("n => { const A = window.__nextup.APP; A.close(true); A.leaf('billmenu-issue', n); }", n); t.pg.wait_for_timeout(700); return t.text('#leaf')
def move_to(t, n, to):
    issues_of(t, n); o = t.pg.locator('#leaf select:has(option[value="%s"])' % to)      # few issues are buttons, many a list
    if o.count(): o.first.select_option(to)
    else: t.pg.locator(f'#leaf [data-do=u-pick][data-b="{to}"]').first.click()
    t.press('#leaf .u-send', 1700)

@test
def move_and_undo(p):
    for w, h in ((1440, 900), (390, 844)):
        t = mover(p, w, h); b, a, c = t.x; n = b['bill_number'].replace('HB', 'HB '); t.pg.evaluate("n => { location.hash = '#bill/' + n.replace(' ', ''); }", n); t.pg.wait_for_timeout(900)
        ok(a['name'] in issues_of(t, n), f'{w}: the issue stands under More, Issue', t.text('#leaf')[:300]); ok('All bills:' not in t.text('#v-bill') and 'Staff v6' not in t.text('#v-bill'), f'{w}: no All bills line and no Staff v6')
        move_to(t, n, c['id']); kv = first(t, 'KV'); s = t.said(); t.shot(f'live-moved-{w}')
        ok(on(t, b) == [c['id']] and leads(t, b) == [by(t.rec, 'KV')['id']] and b['talking_points'] == ['Fewer people get hurt.'], f'{w}: moved, with the lead and the points the database gives', [on(t, b), leads(t, b), b['talking_points']])
        ok(c['name'] in s and f'{kv} leads it' in s and 'talking points' in s, f'{w}: and each of the three is said', s)
        t.press('#undo [data-do=undo]', 1900); row = next(x for x in t.rec.data['bills'] if x['id'] == b['id'])
        ok(on(t, b) == [a['id']] and leads(t, b) == [] and not row['talking_points'], f'{w}: Undo puts all of it back', [on(t, b), leads(t, b), row['talking_points'], t.said()]); ok(a['name'] in issues_of(t, n) and c['name'] not in t.text('#leaf .billpage-rows'), f'{w}: and the panel says so', t.text('#leaf')[:300]); t.done(f'move {w}')

@test
def phone_in_sight(p):
    """sorting on a phone, also with the browser's bars: the three answers and what is left stay in sight, and nothing lies on them after an answer"""
    b = p.chromium.launch()
    for w, h in ((390, 844), (390, 664), (360, 600)):
        pg = b.new_context(viewport={'width': w, 'height': h}).new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(f'{BASE}/nextup2.html?demo=1&as=KR#next-up'); pg.wait_for_function('window.__nextup'); pg.wait_for_timeout(500); pg.evaluate("window.__nextup.APP.leaf('sort')"); pg.wait_for_timeout(700)
        see = """() => [...document.querySelectorAll('#leaf .p-guess, #leaf .p-three button, #leaf .p-tally')].map(e => { const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [e.innerText.split('\\n')[0], r.top >= 0 && r.bottom <= innerHeight + 1, !!at && e.contains(at) || at === e, Math.round(r.height)]; })"""
        s = pg.evaluate(see); ok(len(s) == 5 and all(a and b for _, a, b, _ in s) and all(x[3] >= 44 for x in s), f'sort {w}x{h}: the issue and lead, three answers and what is left are in sight', s)
        n = pg.inner_text('#leaf-title'); pg.locator('#leaf [data-do=sort][data-b=watch]').click(); pg.wait_for_timeout(900); s = pg.evaluate(see)
        ok(len(s) == 5 and all(a and b for _, a, b, _ in s) and pg.inner_text('#leaf-title') != n, f'sort {w}x{h}: and after an answer nothing lies on the next', s)
        if SHOTS: pg.screenshot(path=f'{SHOTS}/sort-{w}x{h}.png')
        pg.locator('#leaf [data-do=putback]').click(); pg.wait_for_timeout(900); ok(pg.inner_text('#leaf-title') == n and not errs, f'sort {w}x{h}: Put it back brings it back', [pg.inner_text('#leaf-title'), errs]); pg.context.close()
    # three bills a teammate answered first: what they did is said where it can be read, and the answers stay in sight
    for w, h in ((390, 664), (390, 844)):
        pg = b.new_context(viewport={'width': w, 'height': h}).new_page(); pg.goto(f'{BASE}/nextup2.html?demo=1&as=KR#next-up'); pg.wait_for_function('window.__nextup && window.__nextup.APP.toSort > 4'); pg.wait_for_timeout(500)
        pg.evaluate("async () => { const { S } = await import('/staff6/data.js'), { store } = await import('/nextup2/keep.js'), other = S.advocates.find(a => a.id !== S.me.id && a.is_active !== false).id; store.queue[S.me.id].slice(1, 4).forEach(id => { store.sortedBy[id] = other; }); window.__nextup.APP.leaf('sort'); }"); pg.wait_for_timeout(1500)
        s = pg.evaluate("() => [...document.querySelectorAll('#leaf .p-news p')].map(e => { const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && e.contains(at); })")
        ok(s == [True, True, True], f'sort {w}x{h}: the three lines about what a teammate sorted are in sight', s)
        s = pg.evaluate("() => [...document.querySelectorAll('#leaf .p-guess, #leaf .p-three button, #leaf .p-tally')].map(e => { const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.bottom <= innerHeight + 1 && e.contains(at); })"); ok(s == [True] * 5, f'sort {w}x{h}: with that news the answers are still in sight', s)
        if SHOTS: pg.screenshot(path=f'{SHOTS}/sort-news-{w}x{h}.png')
        pg.context.close()
    b.close()

@test
def give_and_refuse(p):
    def none(rec): b, a, c = moving(rec); rec.data['bill_issues'][:] = [x for x in rec.data['bill_issues'] if x['bill_id'] != b['id']]; return b, a, c
    t = mover(p, setup=none); b, a, c = t.x; n = b['bill_number'].replace('HB', 'HB '); t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", n); t.pg.wait_for_timeout(900)
    ok('on no issue yet' in issues_of(t, n) and 'Which issue?' in t.text('#leaf'), 'a bill on no issue says so', t.text('#leaf')[:200]); move_to(t, n, c['id']); ok(on(t, b) == [c['id']], 'it is given one', on(t, b))
    lead(t.rec, b, by(t.rec, 'KR')['id']); w = len(t.rec.writes); t.press('#undo [data-do=undo]', 1900); ok('changed since' in t.said() and len(t.rec.writes) == w and on(t, b) == [c['id']], 'somebody changed the lead since: nothing is taken back, and it says so', t.said()); t.done('give and refuse')

@test
def failed_move(p):
    t = mover(p); b, a, c = t.x; n = b['bill_number'].replace('HB', 'HB '); t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", n); t.pg.wait_for_timeout(900)
    t.pg.route('**/rest/v1/bill_issues*', lambda r: r.fulfill(status=500, headers=fake_supa.CORS, content_type='application/json', body='{"message":"no answer"}') if r.request.method == 'DELETE' and a['id'] in r.request.url else r.fallback())
    move_to(t, n, c['id']); ok('did not go through' in t.said() and on(t, b) == [a['id']] and a['name'] in issues_of(t, n), 'half a move does not stand: the old issue stays, and it is said', [on(t, b), t.said()]); t.done('failed move', allow=('500', 'no answer'))

if __name__ == '__main__':
    keep = {k: RPC.get(k) for k in ('triage_queue', 'triage_track_team', 'triage_track_team_undo', 'triage_skip')}
    with sync_playwright() as p:
        for k, f in T.items():
            if ONLY and k not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
            for r, v in keep.items(): RPC.pop(r, None) if v is None else RPC.__setitem__(r, v)
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
