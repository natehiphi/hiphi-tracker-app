# Next Up 2, Setup (R-451): the team's accounts, handing over a leaver's work, what waits for a yes, issues and coalitions.
# For each save: what is sent is what v6 sends (same table or function, same fields), then Undo, then the same with the save failing. The live code path against tests/fake_supa.py, and the practice copy.
#   python3 tests/nextup2_setup1.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, json, uuid, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import fake_supa, nextup2_live as L
from nextup2_live import Page, ok, quiet, fresh, lead, plain, by, hearing, draft, key, after, BASE
from fake_supa import RPC, Refused
T = {}
def test(f): T[f.__name__] = f; return f

# ---------- the database's own answers, as far as these pages meet them ----------
def person(rec, id): return next((a for a in rec.data['advocates'] if a['id'] == id), None)
def team_save(b, rec):
    ini, mail = b['p_initials'], b['p_email']
    if any(a['id'] != b['p_id'] and (a.get('initials') or '').upper() == ini for a in rec.data['advocates']): raise Refused(f'Someone on the team already uses the initials {ini}.', '23505')
    row = {'full_name': b['p_full_name'], 'initials': ini, 'email': mail, 'is_admin': b['p_is_admin'], 'is_reviewer': b['p_is_reviewer'], 'is_active': b['p_is_active']}
    if b['p_id']: person(rec, b['p_id']).update(row); return b['p_id']
    n = {'id': str(uuid.uuid4()), 'can_approve': False, 'prefs': {}, **row}; rec.data['advocates'].append(n); return n['id']
def approver(b, rec): person(rec, b['p_id'])['can_approve'] = b['p_on']
def leads(rec, bill): return sorted(a['advocate_id'] for a in rec.data['bill_assignments'] if a['bill_id'] == bill)
def set_leads(b, rec):
    for x in b['p_bill_ids']: rec.data['bill_assignments'][:] = [a for a in rec.data['bill_assignments'] if a['bill_id'] != x] + ([{'bill_id': x, 'advocate_id': b['p_to'], 'is_lead': True}] if b['p_to'] else [])
def merge(b, rec): next(i for i in rec.data['issues'] if i['id'] == b['p_from'])['archived_at'] = after(minutes=0); [x.update(issue_id=b['p_into']) for x in rec.data['bill_issues'] if x['issue_id'] == b['p_from']]
def decide(b, rec):
    c = next(x for x in rec.data['public_changes'] if x['id'] == b['p_id'])
    if c['status'] != 'waiting': raise Refused('This change was already decided.')
    if b['p_approve']: next(x for x in rec.data[{'bill': 'bills', 'issue': 'issues'}[c['kind']]] if x['id'] == c['target_id']).update(c['fields'])
    c['status'] = 'approved' if b['p_approve'] else 'sent_back'
def logins(b, rec): return [{'advocate_id': a['id'], 'has_login': a['initials'] in ('NT', 'KV'), 'last_sign_in_at': after(days=-2) if a['initials'] in ('NT', 'KV') else None, 'link_made_at': None} for a in rec.data['advocates']]
def reach(b, rec): return [{'advocate_id': a['id'], 'reach': 'none' if a['initials'] == 'RK' else 'slack', 'why': 'no Slack profile has this email' if a['initials'] == 'RK' else None, 'not_reached': 2 if a['initials'] == 'RK' else 0} for a in rec.data['advocates']]
REAL = {'team_save': team_save, 'team_set_approver': approver, 'team_logins': logins, 'team_reach': reach, 'set_bill_leads': set_leads, 'merge_issues': merge, 'decide_public_change': decide}
RPC.update(REAL)
def broken(b, rec): raise Refused('canceling statement due to statement timeout', '57014')
class down:
    """with down('team_save'): the function answers with an error of the database's own"""
    def __init__(self, *f): self.f = f
    def __enter__(self): [RPC.__setitem__(f, broken) for f in self.f]
    def __exit__(self, *a): [RPC.__setitem__(f, REAL.get(f) or HOLD) for f in self.f]
HOLD = RPC['set_letter_holder']
OURS = ('due to statement timeout', 'no answer', 'not on the team list', 'status of 400', 'status of 500')      # what the page writes down about the refusals this test makes itself

def go(t, h, wait='.ln-open .s2-rows, .ln-open .u-empty'): t.pg.evaluate("h => { window.__nextup.APP.close(true); location.hash = h; }", h); t.pg.wait_for_selector(f'#v-setup {wait}'); 'team' in h and t.pg.wait_for_function("() => !/Looking/.test(document.querySelector('#v-setup .ln-open').innerText)"); t.pg.wait_for_timeout(1250 if 'team' in h else 0); return t.text('#v-setup .ln-open')
def leaf(t, words): t.pg.wait_for_function("w => { const l = document.querySelector('#leaf'); return l && !l.hidden && l.innerText.includes(w); }", arg=words)
def told(t, words): t.pg.wait_for_function("w => { const u = document.querySelector('#undo'); return u && u.innerText.replace(/\\s+/g, ' ').includes(w); }", arg=words)
def click(t, s): t.pg.locator(s).first.wait_for(); t.pg.wait_for_timeout(700); t.pg.locator(s).first.click()      # the page itself takes no press for up to 0.7 s after it has changed (APP.rest)
def undo(t):
    t.pg.wait_for_function("() => window.__nextup.M.logOf().some(window.__nextup.M.canUndo)"); n = t.pg.evaluate("Math.max(...window.__nextup.M.logOf().filter(window.__nextup.M.canUndo).map(e => e.n))"); t.pg.wait_for_timeout(700)
    t.pg.evaluate("n => (document.querySelector(`#undo [data-do=undo][data-a='${n}']`) || document.querySelector(`#leaf [data-do=undo][data-a='${n}']`)).click()", n); t.pg.wait_for_function("n => !window.__nextup.M.logOf().some(e => e.n === n)", arg=n)
def rpc(t, f): return [x['body'] for x in t.rec.rpc_calls(f)]
def wrote(t, table, method='PATCH'): return [x['body'] for x in t.rec.writes_to(table, method)]
def row(t, name): click(t, f'#v-setup .s2-rows button:has(b:text-is("{name}"))')
def no_save(t, table): t.pg.route(f'**/rest/v1/{table}*', lambda r: r.fulfill(status=500, content_type='application/json', headers={'access-control-allow-origin': '*'}, body='{"message":"no answer"}') if r.request.method == 'PATCH' else r.fallback())
def trouble(t): t.pg.wait_for_function("() => [...document.querySelectorAll('#undo, #leaf [role=alert], .trouble')].some(e => e.getClientRects().length && /not|Nothing|again|whether it was saved/i.test(e.innerText))")
WIDER = "() => [...document.querySelectorAll('#v-setup *, #leaf *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.u-chips, .sr, option') && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 4)"
SMALL = "m => [...document.querySelectorAll('#v-setup .ln-open :is(button, select, input, summary), #leaf :is(button, select, input, textarea, summary)')].filter(e => e.getClientRects().length && !e.matches('.link')).map(e => [e.innerText.slice(0, 20), Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < m).slice(0, 4)"

# ---------- team accounts ----------
@test
def roles(p):
    t = Page(p, setup=quiet); s = go(t, '#setup/team'); t.pg.wait_for_function("() => /Signed in/.test(document.querySelector('#v-setup').innerText)"); kv = by(t.rec, 'KV'); old = dict(kv)
    row(t, kv['full_name']); leaf(t, 'What they may do'); click(t, '#leaf [data-do=setup-may][data-b=is_reviewer]'); told(t, 'second approval'); w = rpc(t, 'team_save')
    ok(w == [{'p_id': kv['id'], 'p_full_name': old['full_name'], 'p_initials': 'KV', 'p_email': old['email'].lower(), 'p_is_admin': bool(old['is_admin']), 'p_is_reviewer': not old['is_reviewer'], 'p_is_active': True}], 'a switch: the whole person is sent, as v6 does, with one thing changed', w)
    ok(rpc(t, 'team_set_approver') == [{'p_id': kv['id'], 'p_on': bool(old.get('can_approve'))}], 'a switch: and whether they approve, as v6 does', rpc(t, 'team_set_approver')); ok(kv['is_reviewer'] != old['is_reviewer'], 'a switch: it is on')
    undo(t); ok(kv['is_reviewer'] == old['is_reviewer'] and kv['full_name'] == old['full_name'], 'a switch: Undo puts it back')
    with down('team_save'): click(t, '#leaf [data-do=setup-may][data-b=is_admin]'); trouble(t); ok(t.pg.get_attribute('#leaf [data-b=is_admin]', 'aria-checked') in ('false', None) and not kv['is_admin'], 'a switch: when the save fails it is off again', t.said())
    # somebody else changed the name while the page was open: it is not written over
    kv['full_name'] = old['full_name'] + ' Test'; click(t, '#leaf [data-do=setup-may][data-b=can_approve]'); told(t, 'approves testimony'); ok(rpc(t, 'team_save')[-1]['p_full_name'].endswith(' Test'), 'a switch: what somebody else changed meanwhile stays', rpc(t, 'team_save')[-1])
    go(t, '#setup/team'); row(t, f"{t.rec.me['full_name']} (you)"); leaf(t, 'What they may do'); ok(t.pg.locator('#leaf [data-b=is_admin]:not([disabled])').count() == 0 and 'Leaving' not in t.text('#leaf'), 'your own: you cannot take the admin away from yourself, nor leave', t.text('#leaf')[:400]); t.done('roles', allow=OURS)

@test
def add_and_change(p):
    t = Page(p, setup=quiet); go(t, '#setup/team'); click(t, '#v-setup [data-do=setup-add]'); leaf(t, 'Add a person'); f = lambda k: f'#leaf [data-key={k}]'
    t.pg.fill(f('name'), 'Keola Vera'); ini = t.pg.input_value(f('initials')); ok(ini and ini != 'KV', 'a new person: initials that are free are offered', ini); t.pg.fill(f('initials'), 'KV'); t.pg.fill(f('email'), 'keola@example.test'); click(t, '#leaf .u-send'); told(t, 'KV is'); ok(not rpc(t, 'team_save'), 'initials that are taken are not sent', t.text('#leaf')[-300:])
    t.pg.fill(f('initials'), ini); click(t, '#leaf .u-send'); t.pg.wait_for_selector('#leaf [data-do=setup-link]'); w = rpc(t, 'team_save'); ok(w == [{'p_id': None, 'p_full_name': 'Keola Vera', 'p_initials': ini, 'p_email': 'keola@example.test', 'p_is_admin': False, 'p_is_reviewer': False, 'p_is_active': True}], 'a new person: sent as v6 does, with no rights', w)
    ok(t.pg.locator('#leaf [data-do=setup-link]').count() == 1, 'a new person: the sign-in link comes next'); ok(t.pg.locator('#undo [data-do=undo]:visible').count() == 0, 'a new person: no Undo, nobody is ever taken out')
    click(t, '#leaf [data-a=setup-name]'); leaf(t, 'Name, email and initials'); t.pg.fill(f('name'), 'Keola Veras'); click(t, '#leaf .u-send'); told(t, 'Saved'); ok(rpc(t, 'team_save')[-1]['p_full_name'] == 'Keola Veras', 'a name is changed'); undo(t); ok(by(t.rec, ini)['full_name'] == 'Keola Vera', 'a name: Undo')
    go(t, '#setup/team'); row(t, by(t.rec, 'KV')['full_name']); leaf(t, 'What they may do'); click(t, '#leaf [data-a=setup-name]'); leaf(t, 'cannot be changed here'); ok(t.pg.locator(f('email')).count() == 0, 'who has a login keeps the address'); t.done('add')

@test
def add_in_one_step(p):
    """a new person is one save: a second step that does not answer, or an answer that is lost, never says that nothing was saved while they are on the team"""
    def fill(t, name, ini, mail): click(t, '#v-setup [data-do=setup-add]'); leaf(t, 'Add a person'); [t.pg.fill(f'#leaf [data-key={k}]', v) for k, v in (('name', name), ('initials', ini), ('email', mail))]; click(t, '#leaf .u-send')
    def in_list(t, name): go(t, '#setup/team'); return t.pg.locator(f'#v-setup .s2-rows b:text-is("{name}")').count() == 1
    t = Page(p, setup=quiet); go(t, '#setup/team')
    with down('team_set_approver'): fill(t, 'Zelda Sample', 'ZS', 'zelda@example.test'); told(t, 'Zelda Sample is on the team'); leaf(t, 'Make a sign-in link')
    ok(len(rpc(t, 'team_save')) == 1 and not rpc(t, 'team_set_approver') and not by(t.rec, 'ZS')['can_approve'], 'a new person: saved once, and who approves is not asked for', [rpc(t, 'team_save'), rpc(t, 'team_set_approver')]); ok(in_list(t, 'Zelda'), 'a new person: they are in the list', t.text('#v-setup .ln-open')[:600])
    def lost(b, rec): team_save(b, rec); raise Refused('canceling statement due to statement timeout', '57014')
    RPC['team_save'] = lost
    try: fill(t, 'Yuki Sample', 'YS', 'yuki@example.test'); told(t, 'Yuki Sample is on the team')
    finally: RPC['team_save'] = team_save
    ok(len([a for a in t.rec.data['advocates'] if a['email'] == 'yuki@example.test']) == 1 and in_list(t, 'Yuki'), 'a new person: an answer that is lost is looked up, and they are in the list', t.text('#v-setup .ln-open')[:600])
    with down('team_save'): fill(t, 'Xavi Sample', 'XS', 'xavi@example.test'); trouble(t); ok(t.pg.input_value('#leaf [data-key=name]') == 'Xavi Sample' and not any(a['initials'] == 'XS' for a in t.rec.data['advocates']), 'a new person: a save that fails says so and keeps the words', t.said())
    ok(not in_list(t, 'Xavi'), 'a new person: and nobody is in the list'); t.done('add-one-step', allow=OURS)

@test
def sign_in_link(p):
    t = Page(p, setup=quiet); asked = []
    def answer(r): b = json.loads(r.request.post_data); asked.append(b); r.fulfill(status=200, headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}, body=json.dumps(state['say']))
    pt = by(t.rec, 'PT'); state = {'say': {'ok': True, 'link': 'https://example.test/one', 'continue_link': 'https://example.test/#/link/abc', 'created': True, 'email': pt['email']}}; t.pg.route('**/functions/v1/team-admin', lambda r: r.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}) if r.request.method == 'OPTIONS' else answer(r))
    go(t, '#setup/team'); row(t, pt['full_name']); leaf(t, 'Make a sign-in link'); click(t, '#leaf [data-do=setup-link]'); t.pg.wait_for_selector('#s2-link'); ok(len(asked) == 1 and asked[0]['advocate_id'] == pt['id'] and set(asked[0]) == {'advocate_id', 'redirect_to'}, 'a link: asked for as v6 does', asked)
    m = t.pg.inner_text('#s2-link'); ok('https://example.test/#/link/abc' in m and 'only for about an hour' in m, 'a link: it is there to copy', m); ok(not t.rec.writes and t.pg.locator('#leaf a[href^="mailto"]').count() == 0, 'a link: nothing is sent or saved', t.rec.writes)
    t.pg.context.grant_permissions(['clipboard-read', 'clipboard-write']); click(t, '#leaf [data-do=setup-copy][data-b=link]'); told(t, 'copied'); ok(t.pg.evaluate('navigator.clipboard.readText()') == 'https://example.test/#/link/abc', 'a link: Copy only the link')
    ok('example.test/#' not in json.dumps(t.pg.evaluate('({ ...localStorage })')) and 'link/abc' not in t.pg.evaluate("JSON.stringify(window.__nextup.M.logOf().map(e => [e.say, e.on]))"), 'a link: it is kept nowhere'); go(t, '#setup/team'); row(t, pt['full_name']); leaf(t, 'Make a sign-in link'); ok(t.pg.locator('#s2-link').count() == 0, 'a link: gone when the panel is closed')
    state['say'] = {'ok': False, 'error': 'That address is not on the team list.'}; click(t, '#leaf [data-do=setup-link]'); told(t, 'not on the team list'); ok(t.pg.locator('#s2-link').count() == 0, 'a link: a refusal is said in its own words')
    go(t, '#setup/team'); state['say'] = {'ok': True, 'people': [{'advocate_id': pt['id'], 'matched': True}, {'advocate_id': by(t.rec, 'KV')['id'], 'matched': False}]}; click(t, '#v-setup [data-do=setup-slack]'); told(t, 'Slack found 1 of 2'); ok(asked[-1] == {'action': 'slack_reach'}, 'Slack: looked up as v6 does', asked[-1]); t.done('link', allow=OURS)

# ---------- somebody leaves ----------
def leaver(rec):
    """Kevin leads one bill alone and one with Patti; his testimony waits on both; he has a coalition, an issue, a to-do and a hearing to go to"""
    quiet(rec); kv, pt = by(rec, 'KV'), by(rec, 'PT'); a, b = fresh(rec), fresh(rec, 1); rec.data['bill_assignments'][:] = [x for x in rec.data['bill_assignments'] if x['advocate_id'] != kv['id']]; lead(rec, a, kv['id']); lead(rec, b, kv['id'], pt['id'])
    for c in rec.data['campaigns']: c['owner_id'] = kv['id'] if c is rec.data['campaigns'][0] else pt['id']
    for i in rec.data['issues']: i['owner_id'] = None
    rec.data['issues'][0].update(owner_id=kv['id'], archived_at=None); rec.data['issue_helpers'] = []; h = hearing(rec, a); g = hearing(rec, b); d = draft(rec, a, h, 'review', submitted_by=kv['id'], held_by=None); e = draft(rec, b, g, 'draft', held_by=kv['id'])
    rec.data['bill_todos'] = [{'id': str(uuid.uuid4()), 'bill_id': a['id'], 'title': 'Call the chair', 'assignee_id': kv['id'], 'done': False, 'due_date': None, 'created_at': after(days=-1)}]; rec.data['hearing_attendance'] = [{'id': str(uuid.uuid4()), 'hearing_id': h['id'], 'advocate_id': kv['id'], 'created_at': after(days=-1)}]
    rec.data['bill_messages'] = []; return {'a': a, 'b': b, 'd': d, 'e': e, 'h': h, 'kv': kv, 'pt': pt, 'c': rec.data['campaigns'][0], 'i': rec.data['issues'][0], 't': rec.data['bill_todos'][0]}
def stands(t):
    x = t.x; r = t.rec; return {'a': leads(r, x['a']['id']), 'b': leads(r, x['b']['id']), 'd': x['d'].get('held_by'), 'e': x['e'].get('held_by'), 'c': x['c']['owner_id'], 'i': x['i']['owner_id'], 't': x['t']['assignee_id'], 'on': x['kv'].get('is_active') is not False, 'going': [g['advocate_id'] for g in r.data['hearing_attendance'] if g['hearing_id'] == x['h']['id']]}
def open_leave(t): go(t, '#setup/team'); row(t, t.x['kv']['full_name']); leaf(t, 'Leaving'); click(t, '#leaf [data-a=setup-leave]'); leaf(t, 'Hand over'); return t.text('#leaf')

@test
def hand_over(p):
    t = Page(p, setup=leaver); x = t.x; before = stands(t); s = open_leave(t); first = x['pt']['full_name'].split()[0]
    ok(key(x['b']) in s and f'Stays with {first}' in s and 'Testimony on' in s and 'Call the chair' in s and x['c']['public_name'] in s and x['i']['name'] in s, 'leaving: everything is in the list before anything moves', s); ok(not t.rec.writes and not rpc(t, 'set_bill_leads') and not rpc(t, 'team_save'), 'leaving: nothing has moved yet')
    t.pg.select_option('#leaf [data-key=all]', x['pt']['id']); t.pg.wait_for_function("id => [...document.querySelectorAll('#leaf .s2-give select')].every(s => s.value === id)", arg=x['pt']['id']); click(t, '#leaf .u-send'); told(t, 'handed over'); w = rpc(t, 'set_bill_leads'); pt, kv = x['pt']['id'], x['kv']['id']
    ok(w == [{'p_bill_ids': [x['a']['id']], 'p_to': pt, 'p_group': None}], 'leaving: only the bill he leads alone goes through set_bill_leads', w); ok(t.rec.writes_to('bill_assignments', 'DELETE') and leads(t.rec, x['b']['id']) == [pt], 'leaving: of two leads the other stays', leads(t.rec, x['b']['id']))
    h = rpc(t, 'set_letter_holder'); ok([(y['p_draft'], y['p_to'], y['p_expect']) for y in h] == [(x['d']['id'], pt, None), (x['e']['id'], pt, kv)] or sorted((y['p_draft'], y['p_to'], y['p_expect'] or '') for y in h) == sorted([(x['d']['id'], pt, ''), (x['e']['id'], pt, kv)]), 'leaving: his testimony moves too', h)
    ok(wrote(t, 'campaigns') == [{'owner_id': pt}] and [{k: v for k, v in y.items() if k != 'updated_at'} for y in wrote(t, 'issues')] == [{'owner_id': pt}] and wrote(t, 'bill_todos') == [{'assignee_id': pt}], 'leaving: the coalition, the issue and the to-do, as v6 sends them', [wrote(t, 'campaigns'), wrote(t, 'issues'), wrote(t, 'bill_todos')])
    s = stands(t); ok(not s['on'] and s['going'] == [] and rpc(t, 'team_save')[-1]['p_is_active'] is False, 'leaving: the account is off, and he goes to no hearing', s); m = wrote(t, 'bill_messages', 'POST'); ok(len(m) == 1 and first in json.dumps(m), 'leaving: whoever got something is told once', m)
    leaf(t, 'Turned off'); click(t, '#leaf [data-do=undo]'); t.pg.wait_for_function("() => /What they may do/.test(document.querySelector('#leaf').innerText)"); ok(stands(t) == before, 'leaving: one Undo takes all of it back', [before, stands(t)]); t.done('leave')

@test
def hand_over_fails(p):
    t = Page(p, setup=leaver); before = stands(t); open_leave(t)
    with down('team_save'): click(t, '#leaf .u-send'); told(t, 'Nothing was handed over'); ok(stands(t) == before and not wrote(t, 'bill_messages', 'POST'), 'leaving, the last step fails: everything is back where it was, and nobody was told', [before, stands(t)])
    with down('set_bill_leads'): click(t, '#leaf .u-send'); t.pg.wait_for_function("() => !document.querySelector('#leaf .u-send[disabled], #leaf .u-send[aria-busy=true]')"); t.pg.wait_for_timeout(600); ok(stands(t) == before, 'leaving, the first step fails: nothing has moved', stands(t))
    lead(t.rec, t.x['a'], t.x['kv']['id'], by(t.rec, 'KR')['id']); n = len(rpc(t, 'set_bill_leads')); click(t, '#leaf .u-send'); told(t, 'changed a moment ago'); ok(len(rpc(t, 'set_bill_leads')) == n, 'leaving: a lead that somebody added meanwhile is not taken off'); t.done('leave-fails', allow=OURS)

@test
def hand_over_keep(p):
    t = Page(p, setup=leaver); open_leave(t); click(t, '#leaf label:has-text("Leave it on"), #leaf button:has-text("Leave it on")'); t.pg.wait_for_function("() => !/turn/i.test(document.querySelector('#leaf .u-send').innerText)"); click(t, '#leaf .u-send'); told(t, 'work is handed over'); ok(stands(t)['on'] and not rpc(t, 'team_save'), 'away for long: the work goes and the account stays on')
    rk = by(t.rec, 'RK')['id']; ok(t.x['c']['owner_id'] != rk, 'the coalition is not with Rick yet'); t.x['c']['owner_id'] = rk; undo(t); told(t, 'except'); s = stands(t); ok(s['c'] == rk and s['a'] == [t.x['kv']['id']], 'Undo: what somebody has changed since stays, and it is said', [t.said(), s]); t.done('keep')

# ---------- issues and coalitions ----------
@test
def coalition(p):
    def f(rec): quiet(rec); c = rec.data['campaigns'][0]; c.update(owner_id=None, slack_channel=None, keywords=['one', 'two']); return c
    t = Page(p, setup=f); c = t.x; s = go(t, '#setup/records'); ok('Nobody owns it' in s, 'a coalition nobody has stands out', s[:200]); name = f"{c['public_name']}, {c['name']}"; row(t, name); leaf(t, 'Search words that bring'); pt = by(t.rec, 'PT')['id']
    t.pg.select_option('#leaf [data-key=owner]', pt); t.pg.fill('#leaf [data-key=words]', 'one, , three ,four'); t.pg.fill('#leaf [data-key=channel]', '#sample'); click(t, '#leaf .u-send'); told(t, 'is saved'); w = wrote(t, 'campaigns'); ok(w == [{'owner_id': pt, 'slack_channel': '#sample', 'keywords': ['one', 'three', 'four']}], 'a coalition: the three fields v6 sends', w)
    undo(t); ok((c['owner_id'], c['slack_channel'], c['keywords']) == (None, None, ['one', 'two']), 'a coalition: Undo', c); no_save(t, 'campaigns'); row(t, name); leaf(t, 'Search words that bring'); t.pg.fill('#leaf [data-key=words]', 'five'); click(t, '#leaf .u-send'); trouble(t)
    ok(t.pg.input_value('#leaf [data-key=words]') == 'five' and t.pg.evaluate("async n => (await import('/staff6/data.js')).S.campaigns.find(c => c.name === n).keywords.join()", c['name']) == 'one,two', 'a coalition: a save that fails leaves the words in the box and the page as it was'); t.done('coalition', allow=OURS)

def two_issues(rec):
    quiet(rec); live = [i for i in rec.data['issues'] if not i.get('archived_at')]; n = lambda i: len([x for x in rec.data['bill_issues'] if x['issue_id'] == i['id']]); a, b = sorted(live, key=n, reverse=True)[:2]; rec.data['issue_link_choices'] = []; rec.data['issue_links'] = []; a['stance'] = None; return a, b, n(a)
@test
def issue(p):
    t = Page(p, setup=two_issues); a, b, n = t.x; go(t, '#setup/records?show=issues'); row(t, a['name']); leaf(t, 'Our position on the whole issue'); click(t, '#leaf [data-do=setup-side][data-b=support]'); told(t, 'support'); w = wrote(t, 'issues'); ok(len(w) == 1 and w[0]['stance'] == 'support' and set(w[0]) <= {'stance', 'updated_at'}, 'our position on an issue: one field', w); undo(t); ok(a['stance'] is None, 'our position on an issue: Undo')
    x, y = sorted([a['id'], b['id']]); t.pg.select_option('#leaf [data-with]', b['id']); told(t, 'belong together'); w = wrote(t, 'issue_link_choices', 'POST'); ok(len(w) == 1 and {k: v for k, v in (w[0][0] if isinstance(w[0], list) else w[0]).items() if k in ('issue_a', 'issue_b', 'related')} == {'issue_a': x, 'issue_b': y, 'related': True}, 'belongs with: one row for the pair, the smaller id first', w)
    undo(t); w = wrote(t, 'issue_link_choices', 'POST'); ok(len(w) == 2 and (w[1][0] if isinstance(w[1], list) else w[1])['related'] is False and not t.rec.writes_to('issue_link_choices', 'DELETE'), 'belongs with: Undo says no, and takes no row out', w)
    click(t, '#leaf [data-a=setup-archive]'); leaf(t, 'It leaves every list'); click(t, '#leaf .u-send'); told(t, 'is put away'); ok(a.get('archived_at'), 'put away'); undo(t); ok(not a.get('archived_at'), 'put away: Undo'); no_save(t, 'issues'); t.pg.wait_for_timeout(300); leaf(t, 'Our position'); click(t, '#leaf [data-do=setup-side][data-b=oppose]'); trouble(t); ok(t.pg.get_attribute('#leaf [data-do=setup-side][data-b=oppose]', 'aria-pressed') == 'false', 'our position: a save that fails puts the page back'); t.done('issue', allow=OURS)

@test
def join_two(p):
    t = Page(p, setup=two_issues); a, b, n = t.x; go(t, '#setup/records?show=issues'); row(t, a['name']); leaf(t, 'Join it with another'); click(t, '#leaf [data-a=setup-join]'); leaf(t, 'The issue that stays'); t.pg.select_option('#leaf select[data-key=into]', b['id']); leaf(t, f"to {b['name']}"); s = t.text('#leaf'); ok('cannot be taken back' in s and str(n) in s, 'joining: what moves is said first, and that there is no way back', s[:400]); ok(not rpc(t, 'merge_issues'), 'joining: nothing yet')
    with down('merge_issues'): click(t, '#leaf .u-send'); trouble(t); ok(not a.get('archived_at'), 'joining: a save that fails changes nothing')
    click(t, '#leaf .u-send'); told(t, 'is part of'); w = rpc(t, 'merge_issues')[-1]; ok(w == {'p_from': a['id'], 'p_into': b['id']}, 'joining: sent as v6 does', w); ok(t.pg.locator('#undo [data-do=undo]:visible').count() == 0, 'joining: no Undo is offered'); t.done('join', allow=OURS)

# ---------- waiting for a yes ----------
def waiting(rec):
    quiet(rec); a, b = fresh(rec), fresh(rec, 1); a['nickname'] = 'Old name'; b['talking_points'] = ['One sample', 'Two sample']; kv = by(rec, 'KV')['id']; c = lambda x, f, k: {'id': str(uuid.uuid4()), 'kind': 'bill', 'target_id': x['id'], 'fields': f, 'before': {k: x[k]}, 'proposed_by': kv, 'proposed_at': after(hours=-3), 'status': 'waiting', 'decided_by': None, 'decided_at': None, 'note': None}
    rec.data['public_changes'] = [c(a, {'nickname': 'New name'}, 'nickname'), c(b, {'talking_points': ['One sample', 'Three sample']}, 'talking_points')]; return a, b, *rec.data['public_changes']
@test
def yes_or_no(p):
    t = Page(p, setup=waiting); a, b, c, d = t.x; s = go(t, '#setup/yes'); ok('Short name, ' + key(a) in s and 'Talking points, ' + key(b) in s, 'waiting: both are in the list', s); row(t, f'Short name, {key(a)}'); leaf(t, 'New name'); s = t.text('#leaf'); ok('Old name' in s and 'There is no Undo' in s, 'waiting: now and new stand together, and that it is final', s)
    with down('decide_public_change'): click(t, '#leaf [data-do=setup-yesgo]'); trouble(t); ok(c['status'] == 'waiting' and t.pg.locator('#leaf [data-do=setup-yesgo]').count() == 1, 'waiting: a yes that fails leaves it waiting')
    click(t, '#leaf [data-do=setup-yesgo]'); told(t, 'Yes.'); w = rpc(t, 'decide_public_change')[-1]; ok(w == {'p_id': c['id'], 'p_approve': True, 'p_note': None} or w == {'p_id': c['id'], 'p_approve': True, 'p_note': ''}, 'waiting: a yes is sent as v6 does', w)
    row(t, f'Talking points, {key(b)}'); leaf(t, 'Three sample'); n = len(rpc(t, 'decide_public_change')); click(t, '#leaf .u-send'); t.pg.wait_for_timeout(400); ok(len(rpc(t, 'decide_public_change')) == n, 'sending back needs a reason'); t.pg.fill('#leaf [data-key=why]', 'Keep the second one'); click(t, '#leaf .u-send'); told(t, 'Sent back'); w = rpc(t, 'decide_public_change')[-1]; ok(w == {'p_id': d['id'], 'p_approve': False, 'p_note': 'Keep the second one'} and b['talking_points'] == ['One sample', 'Two sample'], 'waiting: sent back with the reason', w); t.done('yes', allow=OURS)
    t = Page(p, setup=waiting); a, b, c, d = t.x; go(t, '#setup/yes'); row(t, f'Short name, {key(a)}'); leaf(t, 'New name'); c['fields'] = {'nickname': 'Newer name'}; click(t, '#leaf [data-do=setup-yesgo]'); told(t, 'changed it again'); ok(not rpc(t, 'decide_public_change'), 'waiting: words that changed meanwhile are looked at again first'); a['nickname'] = 'Another'; leaf(t, 'Newer name'); click(t, '#leaf [data-do=setup-yesgo]'); leaf(t, 'You can only send it back'); ok(not rpc(t, 'decide_public_change') and t.pg.locator('#leaf [data-do=setup-yesgo]').count() == 0, 'waiting: a bill that has changed since is only sent back'); t.done('yes-late')
    t = Page(p, setup=waiting); a, b, c, d = t.x; go(t, '#setup/yes'); row(t, f'Talking points, {key(b)}'); leaf(t, 'Three sample'); click(t, '#leaf [data-do=setup-yesgo]'); told(t, f'Talking points of {key(b)} are changed'); ok(b['talking_points'] == ['One sample', 'Three sample'], 'waiting: a yes to talking points, said as more than one', b['talking_points']); t.done('yes-points')

# ---------- who sees it, and how it stands ----------
@test
def only_admins(p):
    def f(rec): waiting(rec); plain(rec)
    t = Page(p, setup=f)
    for h in ('#setup/team', '#setup/records', '#setup/yes'): t.pg.evaluate("h => { location.hash = h; }", h); t.pg.wait_for_function("() => window.__nextup.APP.at.v === 'lost'"); ok('Team accounts' not in t.text('main'), f'not an admin: {h} is not there')
    ok(t.pg.evaluate("window.__nextup.APP.extra.flatMap(f => f() || []).filter(x => /^yes/.test(x.id)).length") == 0 and not rpc(t, 'team_logins') and not rpc(t, 'team_reach'), 'not an admin: no line, and nothing about sign-ins is read'); t.done('only-admins')

@test
def practice_numbers(p):
    """the practice copy, a fresh day: what waits is there from the start, and the first page, Setup's line and the page itself say one number"""
    b = p.chromium.launch(); pg = b.new_context(viewport={'width': 1440, 'height': 900}).new_page(); pg.set_default_timeout(20000); ready = "document.documentElement.dataset.ready === '1'"; text = lambda s: ' '.join(pg.inner_text(s).split())
    pg.goto(BASE + '/nextup2.html?demo=1&as=NT', wait_until='load'); pg.wait_for_function(ready, timeout=30000); pg.wait_for_function("() => /wait for your yes/.test(document.querySelector('#v-next-up').innerText)"); n = int(pg.evaluate("() => document.querySelector('#v-next-up h1').innerText.match(/^(\\d+)/)[1]"))
    pg.evaluate("location.hash = '#setup'"); pg.wait_for_selector('#v-setup .ln-row'); one = f'{n} wait for you'; ok(one in text('#v-setup .ln-list'), 'practice: Setup says the same number before the line is opened', [n, text('#v-setup .ln-list')])
    pg.evaluate("location.hash = '#setup/yes'"); pg.wait_for_function("() => /Short name/.test(document.querySelector('#v-setup .ln-open').innerText)"); ok(one in text('#v-setup .ln-list') and 'Talking points, ' in text('#v-setup .ln-open') and n == 4, 'practice: and after it: two positions, a short name and talking points', text('#v-setup .ln-open'))
    pg.reload(); pg.wait_for_function(ready, timeout=30000); pg.wait_for_selector('#v-setup .ln-row'); ok(one in text('#v-setup .ln-list'), 'practice: a reload makes no more of them', text('#v-setup .ln-list'))
    pg.evaluate("location.hash = '#setup/team'"); pg.wait_for_function("() => /Signed in/.test(document.querySelector('#v-setup').innerText)"); names = pg.evaluate("() => [...document.querySelectorAll('#v-setup .s2-rows b')].map(e => e.innerText.replace(' (you)', ''))"); ok(sorted(names) == pg.evaluate("window.__nextup.M.people().sort()"), 'practice: everybody is called in Setup as everywhere else', names); b.close()

@test
def held_changes(p):
    """round 2, the practice copy, one day and three people: a teammate's change stands beside the two samples, a line on the first page opens its change, and whoever wrote it reads the answer"""
    b = p.chromium.launch(); pg = b.new_context(viewport={'width': 1440, 'height': 900}).new_page(); pg.set_default_timeout(20000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); lines = "() => [...document.querySelectorAll('#v-next-up .s2-waits b')].map(e => e.innerText)"
    def as_(who, h='', see='#v-next-up h1'): pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}{h}', wait_until='load'); pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=30000); pg.wait_for_selector(see)
    def until(n): pg.wait_for_function("n => document.querySelector('#v-next-up h1').innerText.startsWith(n + ' changes')", arg=str(n))
    as_('KR'); n = pg.evaluate("() => { const { M } = window.__nextup; return M.bills().filter(b => b.raw.talking_points?.length > 2 && b.raw.is_public && b.stage !== 'stopped').at(-1).number; }"); said = pg.evaluate("async n => (await (await import('./nextup2/act.js')).dropOnBill(n, 1)).say", n); ok('waits for an admin' in said, 'held: Kris’s change waits', said)
    as_('NT'); until(5); l = pg.evaluate(lines); ok(f'Talking points, {n}' in l and len([x for x in l if x.startswith(('Short name, ', 'Talking points, '))]) == 3, 'held: hers stands beside both of Kevin’s, none has gone', l); short, pts = next(x for x in l if x.startswith('Short name')), next(x for x in l if x.startswith('Talking points') and n not in x)
    def press(words): pg.wait_for_timeout(700); pg.click(f'#v-next-up .s2-waits button:has(b:text-is("{words}"))'); pg.wait_for_function("w => { const l = document.querySelector('#leaf'); return !l.hidden && l.innerText.includes(w); }", arg=words); pg.wait_for_timeout(700)
    press(pts); ok(pg.evaluate('window.__nextup.APP.at.v') == 'next-up', 'held: a line on the first page opens the change there, not Setup'); pg.fill('#leaf [data-key=why]', 'Keep the last one.'); pg.click('#leaf .u-send'); until(4); press(short); pg.click('#leaf [data-do=setup-yesgo]'); until(3); ok(pg.evaluate(lines)[1:] == [f'Talking points, {n}'], 'held: what is answered leaves the list, the rest stays', pg.evaluate(lines))
    as_('KV', '#me/messages', '#v-me-messages .li-r'); s = ' '.join(pg.inner_text('#v-me-messages').split()); ok('Nate sent back your change: Keep the last one.' in s and pts.split(', ')[1] in s and 'Nate said yes to your change' in s, 'held: Kevin reads the reason, and the yes', s[:700])
    as_('KR', '#me/messages', '#v-me-messages h1'); s = pg.inner_text('#v-me-messages'); ok('your change' not in s, 'held: nobody else gets it', s[:400]); as_('NT'); until(3); ok(len(pg.evaluate(lines)) == 2, 'held: what was answered is not made again', pg.evaluate(lines)); ok(not errs, 'held: no errors', errs); b.close()

@test
def keyboard(p):
    """round 2: a line of Setup opened with the keyboard has the focus on its heading, also when what it shows is read a moment later, and the next Tab is inside it"""
    t = Page(p, setup=quiet); t.pg.evaluate("location.hash = '#setup'"); t.pg.wait_for_selector('#v-setup .ln-row')
    for k, name in (('team', 'Team accounts'), ('data', 'Personal data'), ('connect', 'Alerts and connections')):
        t.pg.focus(f'#v-setup .ln-row[data-a={k}]'); t.pg.keyboard.press('Enter'); t.pg.wait_for_function("n => document.querySelector('#v-setup .ln-open h2')?.innerText === n", arg=name); t.pg.wait_for_timeout(900)
        f = t.pg.evaluate("() => [document.activeElement.tagName, document.activeElement.innerText]"); t.pg.keyboard.press('Tab'); ok(f == ['H2', name] and t.pg.evaluate("() => !!document.activeElement.closest('#v-setup .ln-open')"), f'keyboard: {name} keeps the focus', [f, t.pg.evaluate("document.activeElement.outerHTML.slice(0, 120)")])
    t.done('keyboard')

@test
def practice(p):
    for w, h, m in ((1440, 900, 32), (1024, 768, 32), (390, 844, 44), (360, 740, 44)):
        b = p.chromium.launch(); c = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); pg = c.new_page(); pg.set_default_timeout(20000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(BASE + '/nextup2.html?demo=1&as=NT#setup/team', wait_until='load'); pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=30000); pg.wait_for_selector('#v-setup .s2-rows')
        def fits(what): wide, small = pg.evaluate(WIDER), pg.evaluate(SMALL, m); ok(not wide and not small, f'{w} wide, {what}: nothing hangs out, everything can be pressed', [wide, small])
        def panel(words): pg.wait_for_function("w => document.querySelector('#leaf').innerText.includes(w)", arg=words); pg.wait_for_timeout(350)
        def page(x): pg.evaluate("window.__nextup.APP.close(true)"); pg.wait_for_function("() => !window.__nextup.APP.leafId"); pg.wait_for_timeout(700); pg.evaluate("h => { location.hash = h; }", x); pg.wait_for_function("h => location.hash.startsWith(h) && document.querySelector('#v-setup .ln-open :is(.s2-rows, .u-empty)')", arg=x); pg.wait_for_timeout(350)
        def press(s, words): pg.locator(s).first.wait_for(); pg.wait_for_timeout(700); pg.locator(s).first.click(); panel(words)
        fits('team'); press('#v-setup .s2-rows button:has(b:text-is("Kevin"))', 'What they may do'); fits('a person'); press('#leaf [data-do=setup-link]', 'Aloha Kevin'); fits('a link'); press('#leaf [data-a=setup-leave]', 'This is who gets it'); pg.locator('#leaf summary').first.click(); fits('leaving')
        page('#setup/records'); fits('coalitions'); press('#v-setup .s2-rows button', 'Search words'); fits('a coalition'); page('#setup/records?show=issues'); pg.fill('.s2-find', 'tobacco'); n = pg.locator('#v-setup .s2-rows li:not([hidden])').count(); ok(0 < n < 20, f'{w} wide: an issue is found by a piece of its name', n); fits('issues'); press('#v-setup .s2-rows li:not([hidden]) button', 'Belongs with'); fits('an issue')
        page('#setup/yes'); fits('waiting'); press('#v-setup .s2-rows li:last-child button', 'wants'); fits('a change'); ok(not errs, f'{w} wide: no errors', errs); b.close()

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if L.ONLY and k not in L.ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
