# Next Up 2, Setup (R-451): the session, alerts and connections, personal data. For everything that saves: what is sent is what Staff v6 sends (same table or function, same fields), Undo takes it back,
# and a save that fails is said and changes nothing. A step without a way back says first what changes and how many. The live code path against tests/fake_supa.py, and the practice copy.
#   python3 tests/nextup2_setup2.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import nextup2_live as L
from nextup2_live import Page, ok, quiet, plain, by, BASE
from nextup2_frame import WIDER, SMALL
from fake_supa import RPC, Refused
T = {}
def test(f): T[f.__name__] = f; return f

SLACK = {'main_channel': '#hearing-alerts-2027', 'positions': ['support', 'oppose'], 'daily': {'enabled': True, 'time': '07:00', 'days_ahead': 7, 'channel': None, 'post_when_empty': False}, 'templates': {}, 'kept': 'as it was'}
CAL = {'enabled': True, 'include_test': True, 'calendar_id': 'cal-1', 'name': 'HIPHI Hearings'}
READY = [{'key': 'advocates_auth', 'level': 'block', 'label': 'Advocates can sign in', 'ok': False, 'detail': '2 without an account: KV, LR', 'fix': 'Setup → Team'}, {'key': 'rehearsal', 'level': 'manual', 'label': 'One full rehearsal', 'ok': False, 'detail': '', 'fix': 'One afternoon'},
         {'key': 'slack', 'level': 'block', 'label': 'Slack', 'ok': True, 'detail': '#hearing-alerts-2027', 'fix': ''}, {'key': 'public_copy', 'level': 'warn', 'label': 'Public words', 'ok': False, 'detail': '', 'fix': ''}, {'key': 'burst_syncs', 'level': 'warn', 'label': 'Burst', 'ok': False, 'detail': '', 'fix': '', 'expected': '2099-01-10'}]
KEPT = {'on': False, 'texts_live': False, 'last_run': None, 'kinds': [{'kind': 'opens_clicks', 'label': 'Which emails were opened', 'period': '7 years', 'due': 4, 'soon': 1}, {'kind': 'unconfirmed_numbers', 'label': 'Numbers never confirmed', 'period': '30 days', 'due': 2, 'soon': 5}]}
MAP = [{'house_code': 'HLT', 'senate_code': 'HHS'}, {'house_code': 'FIN', 'senate_code': 'WAM'}]

def base(rec):
    """an admin on the March day, with every setting there is; the functions of the database answer as they do"""
    rec.me.update(is_admin=True); d = rec.data; rec.down = set()
    d['app_settings'][:] = [{'key': 'email', 'value': {'enabled': False}}, {'key': 'slack', 'value': json.loads(json.dumps(SLACK))}, {'key': 'calendar', 'value': dict(CAL)}, {'key': 'sync', 'value': {'every': 6}}, {'key': 'team_email', 'value': {'enabled': False}}]
    d['committee_counterparts'] = [dict(x) for x in MAP]; rec.kept = json.loads(json.dumps(KEPT))
    def says(name, v):
        def f(body, r):
            if name in rec.down: raise Refused('no answer')
            return v(body) if callable(v) else v
        RPC[name] = f
    says('readiness', READY); says('team_logins', [{'advocate_id': a['id'], 'has_login': a['initials'] not in ('KV', 'LR'), 'last_sign_in_at': None if a['initials'] in ('KV', 'LR') else '2026-03-01T00:00:00Z'} for a in d['advocates']])      # the two that the checklist counts
    says('secret_status', {'slack_bot_token': 57, 'google_calendar_refresh_token': 40, 'google_oauth_client_id': 30, 'google_oauth_client_secret': 30})
    says('slack_test', None); says('set_secret', 'saved'); says('tell_issue_owners', 2); says('review_issue', {'ok': True}); says('retention_status', lambda b: rec.kept); says('retention_run', {'applied': False})
    def switch(b): rec.kept['on'] = b['p_on']; return {'on': b['p_on']}
    says('retention_set', switch); says('forget_person', {'ok': True, 'accounts_deleted': 1, 'numbers_stopped': 0, 'supporter_records': 1, 'trail': {'emails_unsent': 0, 'emails_sent_erased': 3, 'opens_clicks_erased': 0, 'asks_waiting': 0}})
    says('import_tracker', lambda b: {'applied': b['p_apply'], 'in_file': len(b['p_rows']), 'in_db': len(b['p_rows']), 'newly_tracked': 1, 'owner_changes': 1, 'p1': 0, 'p2': 2, 'missing': [], 'unknown_coalitions': [], 'untrack': ['HB1', 'HB2', 'HB3'], 'by_coalition': {}})
    return rec

class Setup(Page):
    """the stand-in database puts rows together by their id only: these tables have another key, so the old row goes first, as in the real one. down: what does not answer; seen: what was asked of a function"""
    def __init__(self, p, line, setup=base, **k):
        self.seen = []; super().__init__(p, setup=setup, march=True, at=f'#setup/{line}', before=self.keys, **k); self.pg.wait_for_timeout(500)
    def keys(self, pg):
        rec = self.rec
        def keyed(table, key):
            def f(r):
                m = r.request.method
                if m != 'GET' and (table in rec.down or f'{m} {table}' in rec.down): rec.writes.append({'path': f'/rest/v1/{table}', 'method': m, 'body': r.request.post_data, 'failed': True}); return r.fulfill(status=500, content_type='application/json', body='{"message":"no answer"}')
                if m == 'POST' and key: new = json.loads(r.request.post_data); new = new if isinstance(new, list) else [new]; rec.data[table][:] = [x for x in rec.data[table] if x[key] not in [n[key] for n in new]]
                if m == 'DELETE': rec.data[table][:] = []
                return r.fallback()
            pg.route(f'**/rest/v1/{table}*', f)
        keyed('app_settings', 'key'); keyed('session_calendar', 'session_year'); keyed('committee_counterparts', None)
        def called(r): self.seen.append((r.request.url.split('/functions/v1/')[1], json.loads(r.request.post_data or '{}'))); r.fulfill(status=200, content_type='application/json', body='{"ok":true}')
        pg.route('**/functions/v1/**', called)
    def setting(self, key): return next((x['value'] for x in self.rec.data['app_settings'] if x['key'] == key), None)
    def sent(self, table): return [(w['method'], json.loads(w['body']) if isinstance(w['body'], str) and w['body'] else w['body']) for w in self.rec.writes_to(table)]
    def rpc(self, fn): return [json.loads(x['body']) if isinstance(x['body'], str) and x['body'] else x['body'] or {} for x in self.rec.rpc_calls(fn)]
    def leaf(self, id, arg=None): self.pg.evaluate('([i, a]) => { window.__nextup.APP.leaf(i, a || undefined); }', [id, arg]); self.pg.wait_for_timeout(450); return self.text('#leaf')
    def fill(self, label, v): self.pg.locator('#leaf').get_by_label(label, exact=False).first.fill(v)
    def send(self, wait=900): self.press('#leaf .u-send', wait)
    def undo(self): self.press('#undo [data-do=undo]', 900)
    def trouble(self): return ' '.join(self.pg.inner_text('body').split())
    def shut(self): self.pg.evaluate('window.__nextup.APP.close(true)'); self.pg.wait_for_timeout(300)
one = lambda v: v[0] if isinstance(v, list) else v
FAILS = ('500', 'no answer', 'Failed to load')

@test
def connect(p):
    t = Setup(p, 'connect'); s = t.text('.ln-in'); ok('Slack and the hearing calendar are connected' in s and 'Email to the public is off' in s and '#hearing-alerts-2027' in s, 'connect: what is connected, and that email to the public is off', s)
    rows = t.pg.eval_on_selector_all('.ln-in .s2-rows button', "l => l.map(b => b.innerText.replace(/\\s+/g, ' ').trim())"); ok(rows[0] == 'Where hearing alerts go To the lead and followers of each bill we support or oppose, in Slack' and rows[1].endswith('in #hearing-alerts-2027'), 'connect: who gets the alerts, and the channel only where the daily list is', rows[:2])
    ok(not t.pg.locator('.ln-in [role=switch]').count() and 'Email to the public is on' not in s, 'connect: no switch for email to the public'); t.shot('connect')
    s = t.leaf('setup-where'); ok(t.pg.locator('#leaf .u-chip[aria-pressed=true]').count() == 2, 'where: the positions chosen now are marked', s); t.pg.locator('#leaf .u-chip', has_text='Neutral').click(); t.fill('The team’s channel', '#alerts'); t.send()
    w = t.sent('app_settings'); v = one(w[-1][1]) if w else {}; ok(v.get('key') == 'slack' and v['value'] == {**SLACK, 'main_channel': '#alerts', 'positions': ['support', 'oppose', 'neutral']} and 'updated_at' in v, 'where: the whole setting is saved, with only this changed', v)
    t.undo(); ok(t.setting('slack') == SLACK, 'where: Undo puts it back', t.setting('slack'))
    t.leaf('setup-daily'); t.fill('How many days ahead', '45'); t.send(500); n = len(t.sent('app_settings')); ok('1 to 30 days' in t.trouble() and n == 2, 'daily: 45 days is refused, nothing is sent', n); t.fill('How many days ahead', '5'); t.fill('In the channel', '#daily'); t.send()
    ok(t.setting('slack')['daily'] == {'enabled': True, 'time': '07:00', 'days_ahead': 5, 'channel': '#daily', 'post_when_empty': False} and t.setting('slack')['positions'] == SLACK['positions'], 'daily: saved as v6 saves it', t.setting('slack')); t.undo(); ok(t.setting('slack')['daily'] == SLACK['daily'], 'daily: Undo')
    t.leaf('setup-word', 'hearing_alert'); t.fill('Its words', 'Aloha {{bill}}'); t.send(); x = t.setting('slack')['templates']; ok(len(x) == 9 and x['hearing_alert'] == 'Aloha {{bill}}' and not any(v for k, v in x.items() if k != 'hearing_alert'), 'words: all nine are sent, only one has words', x)
    t.shut(); t.undo(); ok(not any((t.setting('slack').get('templates') or {}).values()), 'words: Undo', t.setting('slack')['templates'])
    t.leaf('setup-told'); t.press('#leaf [role=switch] >> nth=0'); ok(t.setting('slack').get('workflow_dm') is False and t.pg.locator('#leaf [role=switch]').first.get_attribute('aria-checked') == 'false', 'switches: off is saved, and shows', t.setting('slack'))
    ok(t.pg.evaluate("document.activeElement.getAttribute('role')") == 'switch', 'switches: the focus stays on it'); t.press('#leaf [role=switch] >> nth=3'); v = t.setting('team_email'); ok(v['enabled'] is True and set(v) == {'enabled', 'changed_by', 'changed_at'}, 'switches: email to the team, with who and when', v)
    t.shut(); t.leaf('setup-calendar'); t.press('#leaf [role=switch] >> nth=1'); ok(t.setting('calendar') == {**CAL, 'include_test': False}, 'calendar: its address stays when a switch is pressed', t.setting('calendar'))
    t.shut(); t.undo(); ok(t.setting('calendar') == CAL, 'calendar: Undo', t.setting('calendar'))
    before = json.loads(json.dumps(t.setting('slack'))); t.rec.down.add('app_settings'); t.leaf('setup-told'); t.press('#leaf [role=switch] >> nth=1'); ok(t.pg.locator('#leaf [role=switch]').nth(1).get_attribute('aria-checked') == 'true' and t.setting('slack') == before, 'switches: a save that fails leaves it as it was'); ok('did not' in t.trouble() or 'not saved' in t.trouble() or 'again' in t.trouble(), 'switches: and it is said', t.trouble()[-300:]); t.done('connect', FAILS)

@test
def keys(p):
    t = Setup(p, 'connect'); t.leaf('setup-slack'); t.press('#leaf [data-do=connect-test]'); ok(len(t.rpc('slack_test')) == 1 and [x[0] for x in t.seen] == ['notify-send'], 'Slack test: asked once, and sent on', t.seen); ok('on its way to you' in t.said(), 'Slack test: said', t.said())
    t.shut(); t.leaf('setup-keys', 'google'); b = t.pg.locator('#leaf input'); ok(b.count() == 2 and all(b.nth(i).get_attribute('type') == 'password' for i in range(2)), 'keys: typed unseen'); t.press('#leaf .u-send', 400); ok(not t.rpc('set_secret'), 'keys: nothing typed, nothing sent')
    b.nth(1).fill('dummy-value-1'); t.press('#leaf .u-send'); ok(t.rpc('set_secret') == [{'p_key': 'google_oauth_client_secret', 'p_value': 'dummy-value-1'}], 'keys: only the one that was typed is sent', len(t.rpc('set_secret')))
    kept = t.pg.evaluate("JSON.stringify([{...localStorage}, {...sessionStorage}, location.href, document.body.innerText])"); ok('dummy-value-1' not in kept, 'keys: it stays nowhere on the device, in the address or on the page')
    t.shut(); t.leaf('setup-keys', 'slack'); t.pg.locator('#leaf input').fill('clear'); t.press('#leaf .u-send'); ok(t.rpc('set_secret')[-1] == {'p_key': 'slack_bot_token', 'p_value': ''}, 'keys: the word clear takes it away')
    t.rec.down.add('set_secret'); t.shut(); t.leaf('setup-keys', 'slack'); t.pg.locator('#leaf input').fill('dummy-value-2'); t.press('#leaf .u-send'); ok(t.pg.locator('#leaf input').count() == 1 and 'saved' not in t.said(), 'keys: a failed one is not said to be saved', t.said()); t.done('keys', FAILS)

@test
def checklist(p):
    t = Setup(p, 'session'); s = t.text('.ln-in'); t.shot('session'); ok('2 things are not ready yet, 1 of them urgent' in s and '2 people have not signed in yet Urgent. Kevin and Lauren' in s and 'can sign in' not in s and 'Public words' not in s, 'checklist: what is not ready, with names, without what is for the public page', s)
    r = t.pg.locator('#v-setup .ln-row').first.evaluate("e => [e.textContent, (e.querySelector('.ln-mark')?.textContent || '').replace(/\\D/g, '')]"); ok('2 things are not ready yet, 1 urgent' in r[0] and r[1] == '', 'checklist: one number leads the line, and how many are urgent is said in words', r)
    ok('Session dates' in s and 'Which House and Senate committees match' in s and 'Already in order' in s, 'checklist: rows in words of every day', s); t.press('.ln-in .u-rows button >> nth=0', 600); ok('#setup/team' in t.pg.evaluate('location.hash') and t.pg.locator('.ln-in .s2-rows li').count() == 2, 'checklist: a line opens the thing itself, as many as it says', [t.pg.evaluate('location.hash'), t.text('.ln-in')[:300]])
    t.pg.evaluate("location.hash = '#setup/session'"); t.pg.wait_for_timeout(500); t.press('.ln-in .u-rows button >> nth=1', 500); ok('Do one full rehearsal' in t.text('#leaf') and '[TEST]' not in t.text('#leaf'), 'checklist: one that nobody can check opens its words', t.text('#leaf')); t.press('#leaf [data-do=session-mark]')
    v = t.setting('readiness')['rehearsal']; ok(v['done'] is True and set(v) == {'done', 'note', 'by', 'at'} and v['by'] == t.rec.me['initials'], 'checklist: marked as done, as v6 marks it', v); s = t.text('.ln-in'); ok('One thing is not ready yet' in s, 'checklist: it is off the list', s[:200]); t.undo(); ok(not (t.setting('readiness') or {}).get('rehearsal'), 'checklist: Undo', t.setting('readiness'))
    t.rec.down.add('readiness'); t.press('.ln-in [data-do=session-check]', 900); ok('could not be read just now' in t.text('.ln-in') and 'Session dates' in t.text('.ln-in'), 'checklist: no answer is said, the rest of the page stands', t.text('.ln-in')[:200]); t.done('checklist', FAILS)

@test
def says_what_is_wrong(p):
    """round 1: a line that is not ready says what is wrong, never the good outcome; the template has its way there and its fields; the same line, once it is in order, says that"""
    more = [{'key': 'template', 'level': 'manual', 'label': 'Testimony template checked', 'ok': False, 'detail': '', 'fix': 'ask Claude for the link'}, {'key': 'unheard_of', 'level': 'warn', 'label': 'Something newer', 'ok': False, 'detail': '', 'fix': ''}]
    def with_more(rec): base(rec); RPC['readiness'] = lambda body, r: READY + more
    t = Setup(p, 'session', setup=with_more)
    s = t.text('.ln-in'); ok('Check the testimony template' in s and 'Not yet: Something newer' in s and 'ask Claude' not in s, 'what is wrong: each line says it, a check that is newer than this page too', s[:700])
    t.pg.evaluate("window.__nextup.APP.leaf('setup-check', 'template')"); t.pg.wait_for_selector('#leaf [data-do=session-mark]'); l = t.text('#leaf'); a = t.pg.locator('#leaf a[href^="https://drive.google.com/"]'); ok(a.count() == 1 and 'TESTIMONY_DEADLINE' in l and 'VICE_CHAIR' in l and 'ask Claude' not in l, 'what is wrong: the template, where it is and which fields it has', l)
    t.pg.evaluate("window.__nextup.APP.leaf('setup-checks')"); t.pg.wait_for_function("() => /Already in order/.test(document.querySelector('#leaf').innerText)"); l = t.text('#leaf'); ok('Slack is connected' in l and 'template' not in l, 'already in order: said as in order, and nothing else is there', l); t.done('what is wrong', FAILS)

@test
def ready_job(p):
    def off(rec): base(rec); quiet(rec)
    asks = "async () => { const { APP } = await import('/nextup2/app.js'); return APP.extra.flatMap(f => f() || []).filter(x => x.id === 'setup-ready'); }"
    def asked(t): t.pg.evaluate(asks); t.pg.wait_for_timeout(700); return t.pg.evaluate(asks)      # the first time it only asks the database
    t = Page(p, setup=off, on=L.datetime.datetime(2026, 12, 30, 20, 0)); l = asked(t); ok(len(l) == 1 and 'urgent' in l[0]['say'] and l[0]['press'] == ['to', '#setup/session'], 'before the session: an admin has the job to get ready', l); t.done('before the session', FAILS)
    t = Page(p, setup=base, march=True); l = asked(t); ok(len(t.rec.rpc_calls('readiness')) == 1, 'in session: the database was asked'); ok(l == [], 'in session: a missing sign-in is no job', l); t.done('in session')
    def none(rec): base(rec); quiet(rec); plain(rec)
    t = Page(p, setup=none, on=L.datetime.datetime(2026, 12, 30, 20, 0)); l = asked(t); ok(l == [] and not t.rec.rpc_calls('readiness'), 'not an admin: no job, and nothing is asked', l); t.done('not an admin')

@test
def days(p):
    t = Setup(p, 'session'); old = next(dict(c) for c in t.rec.data['session_calendar'] if c['session_year'] == 2026); s = t.leaf('setup-days'); t.fill('Weekdays without a meeting', '2026-02-16\nlunch'); t.send(500); ok('Not a date: lunch' in t.trouble() and not t.sent('session_calendar'), 'days: a word is no date, nothing is sent'); t.fill('Weekdays without a meeting', '2026-03-26\n2026-02-16\n2026-02-16'); t.send()
    w = t.sent('session_calendar'); v = one(w[0][1]) if w else {}; ok({k: v.get(k) for k in ('session_year', 'opening_day', 'sine_die', 'off_days')} == {'session_year': 2026, 'opening_day': old['opening_day'], 'sine_die': old['sine_die'], 'off_days': ['2026-02-16', '2026-03-26']} and 'updated_at' in v, 'days: saved sorted, each once, with the fields of v6', v)
    t.undo(); now = next(c for c in t.rec.data['session_calendar'] if c['session_year'] == 2026); ok(now['off_days'] == old['off_days'], 'days: Undo', now); t.rec.down.add('session_calendar'); t.leaf('setup-days'); t.fill('Weekdays without a meeting', '2026-03-26'); t.send(); ok(t.pg.locator('#leaf textarea').input_value() == '2026-03-26' and now['off_days'] == old['off_days'], 'days: a save that fails keeps what was typed'); t.done('days', FAILS)

@test
def often_and_load(p):
    t = Setup(p, 'session'); t.leaf('setup-often'); t.fill('8 times a day until', '2026-04-15'); t.send(); ok(t.setting('sync') == {'every': 6, 'burst_until': '2026-04-15'}, 'often: saved beside what was there', t.setting('sync')); ok('8 times a day until' in t.text('.ln-in'), 'often: the row says it'); t.undo(); ok(not t.setting('sync').get('burst_until') and t.setting('sync')['every'] == 6, 'often: Undo', t.setting('sync'))
    t.leaf('setup-load'); t.fill('The link', 'https://example.com/x.zip'); t.send(500); ok(not t.seen and 'not a link from Open States' in t.trouble(), 'load: another address is refused'); t.fill('The link', 'https://data.openstates.org/csv/latest/HI_2026_csv.zip'); t.send()
    ok(t.seen == [('admin-dispatch', {'event': 'bulk-import', 'payload': {'url': 'https://data.openstates.org/csv/latest/HI_2026_csv.zip', 'session': '2026'}})], 'load: asked as v6 asks it', t.seen); ok('being loaded' in t.said() and not t.pg.locator('#undo [data-do=undo]:visible').count(), 'load: said, without an Undo', t.said()); t.done('often and load', FAILS)

@test
def tracked_list(p):
    t = Setup(p, 'session'); f = lambda text: t.pg.set_input_files('#session-file', {'name': 'list.csv', 'mimeType': 'text/csv', 'buffer': text.encode()}); good = 'Bill Number,Coalition,Coalition Position\nHB1523,,Support\nSB2175,,Strongly Oppose\n'
    t.leaf('setup-list'); f('a,b\n1,2\n'); t.pg.wait_for_timeout(500); ok('No bills were found' in t.text('#leaf') and not t.rpc('import_tracker'), 'list: a file without bills is said, nothing is asked', t.text('#leaf')); f(good); t.pg.wait_for_timeout(700); s = t.text('#leaf'); c = t.rpc('import_tracker')
    ok(len(c) == 1 and c[0]['p_apply'] is False and len(c[0]['p_rows']) == 2, 'list: first it only asks what would change', c); ok('With list.csv, 3 bills would leave our list' in s and 'HB1, HB2 and HB3' in s and 'no Undo' in s and 'Replace our list: 3 off, 1 on' in s, 'list: what goes, how many, and that there is no Undo', s); t.shot('list')
    t.send(1500); c = t.rpc('import_tracker'); ok(c[-1]['p_apply'] is True and c[-1]['p_rows'] == c[0]['p_rows'] and 'Our list is replaced' in t.trouble(), 'list: the same rows are sent, to be done', [x['p_apply'] for x in c])
    RPC['import_tracker'] = lambda b, r: {'in_file': 2, 'in_db': 2, 'newly_tracked': 0, 'owner_changes': 0, 'missing': [], 'unknown_coalitions': ['Lunch club'], 'untrack': []}; t.leaf('setup-list'); f(good); t.pg.wait_for_timeout(700); ok('Lunch club' in t.text('#leaf') and not t.pg.locator('#leaf .u-send').count(), 'list: a coalition nobody knows stops it', t.text('#leaf'))
    n = [2]; RPC['import_tracker'] = lambda b, r: (n.__setitem__(0, n[0] + 1), {'in_file': 2, 'in_db': 2, 'newly_tracked': n[0], 'owner_changes': 0, 'missing': [], 'unknown_coalitions': [], 'untrack': []})[1]; f(good); t.pg.wait_for_timeout(700); k = len(t.rpc('import_tracker')); t.send(); c = t.rpc('import_tracker')[k:]
    ok(not any(x['p_apply'] for x in c) and 'has changed since' in t.trouble(), 'list: when our list changed meanwhile, nothing is replaced', c); t.done('list', FAILS)

@test
def committee_map(p):
    t = Setup(p, 'session'); rows = lambda: sorted((x['house_code'], x['senate_code']) for x in t.rec.data['committee_counterparts']); old = rows(); more = 'HLT = HHS\nFIN = WAM\nEDN = EDU'
    t.leaf('setup-map'); t.fill('One pair on each line', 'HLT = LUNCH'); t.send(500); ok('Not understood' in t.trouble() and not t.sent('committee_counterparts'), 'map: a committee nobody knows is refused'); t.fill('One pair on each line', more); t.send(600); s = t.text('#leaf'); ok('1 pair new, none gone. 2 pairs stay' in s and not t.sent('committee_counterparts'), 'map: first what changes, and nothing is sent', s); t.shot('map')
    t.send(); w = t.sent('committee_counterparts'); ok([x[0] for x in w] == ['DELETE', 'POST'] and sorted(json.dumps(x, sort_keys=True) for x in w[1][1]) == sorted(json.dumps(dict(house_code=a, senate_code=b), sort_keys=True) for a, b in [('HLT', 'HHS'), ('FIN', 'WAM'), ('EDN', 'EDU')]), 'map: emptied and filled again, as v6 does it', w); t.undo(); ok(rows() == old, 'map: Undo', rows())
    # the second request fails once: the old map is sent again
    n = [0]
    def second(r):
        if r.request.method != 'POST': return r.fallback()
        n[0] += 1; return r.fulfill(status=500, content_type='application/json', body='{"message":"no answer"}') if n[0] == 1 or n[0] in t.lost else r.fallback()
    t.lost = (); t.pg.route('**/rest/v1/committee_counterparts*', second); t.leaf('setup-map'); t.fill('One pair on each line', more); t.send(600); t.send(1200); ok(rows() == old and 'The old one is back' in t.trouble(), 'map: when the new one cannot be saved, the old one is put back, and it is said', [rows(), t.trouble()[-300:]]); t.shut()
    n[0] = 0; t.lost = (2,); t.leaf('setup-map'); t.fill('One pair on each line', more); t.send(600); t.send(1200); ok(rows() == [] and 'may be empty now' in t.trouble(), 'map: when even that fails, it says that the map may be empty', t.trouble()[-300:]); t.shut(); s = t.leaf('setup-map'); ok('The map from before, 2 pairs, is kept here' in s, 'map: the old one is kept', s); t.press('#leaf [data-do=session-mapback]', 900); ok(rows() == old and 'The old map is back' in t.trouble(), 'map: and one press puts it back', rows()); t.done('map', FAILS)

@test
def issues(p):
    def prep(rec):
        base(rec); l = rec.data['issues']; [i.update(published_at='2026-01-01T00:00:00Z', prep_state='todo', archived_at=None, owner_told_at='2026-01-01T00:00:00Z') for i in l]; rec.a, rec.b, rec.c = l[0], l[1], l[2]; kv = by(rec, 'KV')['id']
        rec.a.update(prep_state='ready', proposal='keep', owner_id=kv, owner_told_at=None); rec.b.update(prep_state='ready', proposal='merge', proposal_into=rec.c['id'], owner_id=kv); return rec
    t = Setup(p, 'session', setup=prep); r = t.rec; s = t.leaf('setup-issues'); ok('2 wait for your yes' in s and r.a['name'] in s and 'Tell Kevin' in s, 'issues: who still has work, and what waits for a yes', s[:400]); t.shot('issues')
    s = t.leaf('setup-prep', r.a['id']); ok('It stays as it is' in s and 'Kevin is told in Slack' in s, 'issue: what a yes does', s); t.send(); ok(t.rpc('review_issue') == [{'p_id': r.a['id'], 'p_action': 'approve', 'p_note': None}], 'issue: approved, as v6 does it', t.rpc('review_issue')); t.shut(); t.undo(); ok(t.rpc('review_issue')[-1]['p_action'] == 'undo', 'issue: Undo', t.rpc('review_issue'))
    s = t.leaf('setup-prep', r.b['id']); ok(r.c['name'] in s and 'There is no Undo' in s, 'issue: a merge says where it goes and that it stays so', s); t.send(); ok(t.rpc('review_issue')[-1]['p_id'] == r.b['id'] and not t.pg.locator('#undo [data-do=undo]:visible').count(), 'issue: a merge has no Undo'); t.shut()
    r.a['prep_state'] = 'ready'; t.pg.reload(); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'"); t.pg.wait_for_timeout(600); k = len(t.rpc('review_issue')); t.leaf('setup-prep', r.a['id']); r.a['proposal'] = 'retire'; t.send(); ok(len(t.rpc('review_issue')) == k and 'was changed a moment ago' in t.trouble(), 'issue: a proposal that changed meanwhile is not carried out', t.trouble()[-300:]); t.shut()
    t.leaf('setup-back', r.a['id']); t.send(400); ok(len(t.rpc('review_issue')) == k, 'issue: asking for changes needs words'); t.fill('What should change?', 'A shorter goal'); t.send(); ok(t.rpc('review_issue')[-1] == {'p_id': r.a['id'], 'p_action': 'send_back', 'p_note': 'A shorter goal'}, 'issue: sent back with the words', t.rpc('review_issue')[-1]); t.shut()
    s = t.leaf('setup-tell'); ok('Send 1 message' in s and 'cannot be taken back' in s, 'issues: telling the owners says how many', s); t.send(); ok(len(t.rpc('tell_issue_owners')) == 1, 'issues: told once'); t.done('issues', FAILS)

@test
def personal(p):
    who = 'ana@example.test'
    def people(rec): base(rec); rec.data['people_overview'] = [{'id': 'p1', 'name': 'Ana Example', 'email': who, 'phone': '8085550123', 'last_active': None}]
    t = Setup(p, 'data', setup=people); s = t.text('.ln-in'); ok('Forgetting a person' in s and 'clean-up is off' in s, 'personal data: the page', s); t.leaf('setup-forget'); t.press('#leaf [data-do=data-look]', 500); ok('Write their email' in t.trouble(), 'forget: nothing typed is said'); t.fill('Their email', 'not an address'); t.press('#leaf [data-do=data-look]', 500); ok('does not look like an email' in t.trouble() and not t.rpc('forget_person'), 'forget: a word is no address')
    t.fill('Their email', t.rec.me['email']); t.press('#leaf [data-do=data-look]', 500); ok('somebody of the team' in t.trouble(), 'forget: nobody of the team'); t.fill('Their email', who); t.press('#leaf [data-do=data-look]', 900); s = t.text('#leaf'); t.shot('forget'); ok('Ana Example' in s and 'There is no Undo' in s and not t.rpc('forget_person'), 'forget: first who, and what goes', s); ok(t.text('#leaf .u-send') == 'Forget Ana Example', 'forget: the button names them', t.text('#leaf .u-send'))
    kept = t.pg.evaluate("JSON.stringify([{...localStorage}, {...sessionStorage}, location.href])"); ok(who not in kept, 'forget: the address stays nowhere on the device'); t.rec.down.add('forget_person'); t.send(); ok('They are forgotten' not in t.trouble(), 'forget: a failure is not said to be done'); t.rec.down.clear(); t.send(1200); c = t.rpc('forget_person'); ok(c[-1] == {'p': {'email': who, 'phone': ''}}, 'forget: asked as v6 asks it', c); s = t.text('#leaf'); ok('1 account deleted' in s and '3 emails erased' in s and 'write back' in s, 'forget: what went, and what is left to do', s); ok(not t.pg.locator('#undo [data-do=undo]:visible').count(), 'forget: no Undo is offered'); t.shut()
    s = t.leaf('setup-keep'); ok('7 years. 4 records are past it' in s and 'Phone numbers never confirmed' in s and 'cannot be changed here' in s, 'kept: how long, shown only', s); t.press('#leaf [data-do=data-count]'); ok(t.rpc('retention_run') == [{'p_apply': False}], 'kept: counting deletes nothing', t.rpc('retention_run')); s = t.leaf('setup-clean'); ok('4 records would be deleted tonight' in s and not t.rpc('retention_set'), 'kept: turning it on says first what goes', s); t.send(); ok(t.rpc('retention_set') == [{'p_on': True}], 'kept: on', t.rpc('retention_set')); t.shut(); t.undo(); ok(t.rpc('retention_set')[-1] == {'p_on': False} and 'clean-up is off' in t.text('.ln-in'), 'kept: Undo turns it off again', t.text('.ln-in')); t.done('personal data', FAILS + ('the database refused it',))

@test
def sizes(p):
    LEAVES = [('setup-checks', None), ('setup-days', None), ('setup-often', None), ('setup-load', None), ('setup-list', None), ('setup-map', None), ('setup-issues', None), ('setup-where', None), ('setup-daily', None), ('setup-words', None), ('setup-word', 'hearing_alert'), ('setup-told', None), ('setup-slack', None), ('setup-calendar', None), ('setup-youtube', None), ('setup-keys', 'google'), ('setup-forget', None), ('setup-keep', None), ('setup-clean', None)]
    out = "() => { const l = document.querySelector('#leaf').getBoundingClientRect(); return [...document.querySelectorAll('#leaf *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.sr') && (r.right > l.right + 1 || r.left < l.left - 1); }).slice(0, 4).map(e => e.tagName + '.' + e.className); }"
    low = "m => [...document.querySelectorAll('#leaf :is(button, a, input, textarea, select)')].filter(e => e.getClientRects().length && Math.round(e.getBoundingClientRect().height) < m && !e.closest('p')).map(e => e.innerText || e.id || e.className)"
    tiny = "() => [...document.querySelectorAll('.ln-in *, #leaf *')].filter(e => e.getClientRects().length && !e.closest('.sr') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.innerText.slice(0, 40))"
    for w, h in ((1440, 900), (1024, 768), (390, 844), (360, 740)):
        t = Setup(p, 'session', w=w, h=h); m = 44 if w < 1000 else 32; bad = []
        for v in ('session', 'connect', 'data'):
            t.pg.evaluate('v => { location.hash = `#setup/${v}`; }', v); t.pg.wait_for_timeout(500); x = t.pg.evaluate(WIDER) + t.pg.evaluate(SMALL, m) + t.pg.evaluate(tiny); t.shot(f'{w}-{v}'); bad += [f'{v}: {x}'] if x else []
        for id, a in LEAVES: t.leaf(id, a); x = t.pg.evaluate(out) + t.pg.evaluate(low, m) + t.pg.evaluate(tiny); t.shot(f'{w}-{id}'); bad += [f'{id}: {x}'] if x else []; t.shut()
        ok(not bad, f'{w}x{h}: nothing hangs out, nothing is too small to press or to read', bad); t.done(f'{w}x{h}', FAILS)

@test
def practice(p):
    """the practice copy: every save works, nothing leaves the page, and what cannot be tried is said"""
    b = p.chromium.launch(); pg = b.new_context(viewport={'width': 1440, 'height': 900}).new_page(); pg.set_default_timeout(5000); errs, out = [], []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('request', lambda r: out.append(r.url) if 'supabase.co' in r.url else None)
    pg.goto(BASE + '/nextup2.html?demo=1#setup/session', wait_until='load'); pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000); pg.wait_for_selector('.ln-in .u-rows', timeout=20000); pg.wait_for_timeout(700)
    leaf = lambda *a: (pg.evaluate('a => { window.__nextup.APP.leaf(...a); }', list(a)), pg.wait_for_timeout(450)); text = lambda s: ' '.join(pg.inner_text(s).split()); send = lambda: (pg.click('#leaf .u-send'), pg.wait_for_timeout(700))
    leaf('setup-days'); pg.fill('#leaf textarea', '2026-02-16'); send(); ok('1 day off' in text('.ln-in'), 'practice: the days are saved', text('.ln-in')[:600]); leaf('setup-map'); pg.fill('#leaf textarea', pg.input_value('#leaf textarea') + '\nLAB = TRS'); send(); send(); ok('27 pairs' in text('.ln-in'), 'practice: the map is saved', text('.ln-in')[-200:])
    pg.reload(); pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000); pg.wait_for_selector('.ln-in .u-rows', timeout=20000); pg.wait_for_timeout(700); s = text('.ln-in'); ok('1 day off' in s and '27 pairs' in s, 'practice: both are still there after a reload', s[-300:])
    leaf('setup-list'); pg.set_input_files('#session-file', {'name': 'list.csv', 'mimeType': 'text/csv', 'buffer': b'Bill Number,Coalition,Coalition Position\nHB1523,,Support\n'}); pg.wait_for_timeout(500); s = text('#leaf'); ok('would leave our list' in s, 'practice: what the file would change', s); send(); ok('It cannot replace the list' in text('body'), 'practice: and that it cannot be done here'); pg.evaluate('window.__nextup.APP.close(true)'); pg.wait_for_timeout(300)
    ok(not errs, 'practice: no script error', errs); ok(not out, 'practice: nothing is asked of the real database', out[:3]); b.close()

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if L.ONLY and k not in L.ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
