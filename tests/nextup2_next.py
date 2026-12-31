# Next Up 2, the first page (R-451): "All with you", filing with the Capitol's questions, one approval after another, a hearing that moved, a chair who did not answer, and suggestions that can be put away.
# The live code path against tests/fake_supa.py: what a press saves is checked field by field. The ceilings and the order are in nextup2_first.py.
#   python3 tests/nextup2_next.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, uuid, pathlib, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import nextup2_live as L
from nextup2_live import Page, ok, quiet, fresh, lead, by, hearing, draft, after, signs, SHOTS
T = {}
def test(f): T[f.__name__] = f; return f
AT = 'HOU'      # on the March day HB 1732 and HB 2444 wait before one chair, in Senate Housing
V, O = '#v-next-up ', '#v-next-up .open '
def until(t, js, arg=None): t.pg.wait_for_function(js, arg=arg)
def acts(t): return [x['body'] for x in t.rec.rpc_calls('testimony_transition')]
def rows(t, table, method): return [b for w in t.rec.writes_to(table, method) for b in (w['body'] if isinstance(w['body'], list) else [w['body']])]
def name_is(t, n): until(t, "n => document.querySelector('#v-next-up .open .name')?.innerText.replace(/\\u00a0/g, ' ').includes(n)", n)
def rest(t): t.pg.wait_for_timeout(900)      # after a save the page takes no press for a moment
def num(b): return b['bill_number'][:2] + ' ' + b['bill_number'][2:]
def ready(rec, i=0, days=6, com='HLT', **k): b = fresh(rec, i); lead(rec, b, rec.me['id']); h = hearing(rec, b, days=days, committee=com); return b, h, draft(rec, b, h, 'approved', submitted_by=rec.me['id'], approved_by=by(rec, 'KR')['id'], **k)
def asked(rec, b, answer='asked', **ago):
    ids = [m['legislator_id'] for m in rec.data['committee_members'] if m['committee'] in AT.split('/') and m.get('role') == 'chair']
    for i in ids: rec.data.setdefault('legislator_notes', []).append({'id': str(uuid.uuid4()), 'legislator_id': i, 'bill_id': b['id'], 'advocate_id': rec.me['id'], 'body': 'Asked for a hearing.', 'answer': answer, 'committee': AT, 'created_at': after(**ago), 'met_on': None, 'issue_id': None, 'private': False})
    return ids
def one(rec, n='HB1732'): b = next(b for b in rec.data['bills'] if b['bill_number'] == n); lead(rec, b, rec.me['id']); rec.data['legislator_notes'] = []; return b

calm = lambda t: t.pg.wait_for_function("() => !window.__nextup.APP.resting()")      # no press is taken while a change of page settles

@test
def filing(p):
    """the Capitol's questions with our answers, the PDF, who testifies, and the confirmation link in the same save that marks it filed"""
    def setup(rec):
        quiet(rec); b, h, d = ready(rec, days=1.2, due=0) if False else ready(rec); rec.data['bill_campaigns'] = [{'bill_id': b['id'], 'campaign_id': c['id']} for c in rec.data['campaigns'] if c['slug'] in ('chw', 'general-hiphi')]
        rec.data.setdefault('hearing_attendance', []).append({'hearing_id': h['id'], 'advocate_id': by(rec, 'KR')['id']}); return b, h, d
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=setup, march=True); d = t.x[2]; tag = f'filing, {w}'; t.pg.evaluate("() => { navigator.clipboard.writeText = async x => { (window.__copied ||= []).push(x); }; }")
        t.pg.click(O + '.btn.main'); t.pg.wait_for_selector('#leaf .fl-steps'); s = t.text('#leaf'); t.shot(f'filing-{w}')
        ok(all(x in s for x in ('Position Support', 'Organization Hawaiʻi Public Health Institute', 'Signed with HIPHI', 'Or for CHW Community Health Workers', 'In person: Kris is going', 'Speaking by video instead? Choose Remote.')), f'{tag}: the questions with our answers', s); ok('General' not in s, f'{tag}: we are not our own coalition', s)
        a = t.pg.locator('#leaf a', has_text='Get the PDF'); ok(a.get_attribute('href') == 'https://docs.google.com/document/d/abc/export?format=pdf' and a.get_attribute('target') == '_blank', f'{tag}: the PDF of the Doc', a.get_attribute('href'))
        t.pg.locator('#leaf .fl-row', has_text='Organization').get_by_role('button').click(); until(t, "() => !!window.__copied"); ok(t.pg.evaluate("window.__copied") == ['Hawaiʻi Public Health Institute'], f'{tag}: Copy copies that answer', t.pg.evaluate("window.__copied")); rest(t)
        t.pg.fill('#leaf .fl-link input', 'www.capitol.hawaii.gov/x'); t.pg.click('#leaf [data-do=fl-done]'); t.pg.wait_for_selector('#fl-bad'); ok(not acts(t) and t.pg.input_value('#leaf .fl-link input') == 'www.capitol.hawaii.gov/x', f'{tag}: a link that is none is said, and nothing is saved', acts(t))
        url = 'https://www.capitol.hawaii.gov/testimony/confirm/12345'; t.pg.fill('#leaf .fl-link input', url); t.pg.click('#leaf [data-do=fl-done]'); until(t, "() => document.querySelector('#undo')?.innerText.includes('filed')")
        ok(acts(t) == [{'p_draft': d['id'], 'p_action': 'file', 'p_note': None, 'p_url': url}], f'{tag}: one step, with the link', acts(t)); rest(t); t.pg.click('#undo [data-do=undo]'); until(t, "() => !!document.querySelector('#v-next-up .open [data-do=finish]')"); ok([x['p_action'] for x in acts(t)] == ['file', 'unfile'], f'{tag}: Undo', acts(t))
        rest(t); t.pg.click(O + '[data-do=finish]'); until(t, "() => document.querySelector('#undo')?.innerText.includes('filed')"); ok(acts(t)[2:] == [{'p_draft': d['id'], 'p_action': 'file', 'p_note': None, 'p_url': None}], f'{tag}: marked on the first page, without a link', acts(t)); t.done(tag); t.b.close()
    def alone(rec): x = setup(rec); rec.data['hearing_attendance'] = []; x[2]['doc_url'] = 'https://drive.google.com/file/x'; x[0]['position'] = None; return x
    t = Page(p, setup=lambda rec: (alone(rec), rec.data['bills'])[0], march=True)
    if t.pg.locator(O + '[data-do=leaf][data-a=filing]').count(): t.pg.click(O + '.btn.main'); t.pg.wait_for_selector('#leaf .fl-steps'); s = t.text('#leaf'); ok('Written testimony only' in s and 'Someone speaking? Choose In person, or Remote by video.' in s, 'filing, nobody goes: written testimony only', s); ok('In the Doc: File, Download, PDF.' in s, 'filing: no PDF address, so it says how', s)
    t.done('filing, nobody goes')

@test
def approvals(p):
    """one after another: the count is fixed when it begins, Skip saves nothing, and the keys approve only on purpose"""
    def setup(rec):
        quiet(rec); signs(rec); kv = by(rec, 'KV'); l = []
        for i, com in enumerate(('HLT', 'FIN', 'CPC')): b = fresh(rec, i); lead(rec, b, kv['id']); h = hearing(rec, b, days=5 + i, committee=com); l.append((b, draft(rec, b, h, 'review', submitted_by=kv['id'], submitted_at=after(hours=-4))))
        return l
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=setup, march=True); l = t.x; tag = f'approvals, {w}'; ok('1 of 3 to approve' in t.text(O) and num(l[0][0]) in t.text(O), f'{tag}: 1 of 3, the soonest first', t.text(O)[:300]); t.shot(f'approvals-{w}')
        t.pg.click(O + '[data-do=nx-skip]'); name_is(t, num(l[1][0])); ok('2 of 3 to approve' in t.text(O) and not acts(t), f'{tag}: Skip goes on and saves nothing', [t.text(O)[:200], acts(t)])
        t.pg.wait_for_timeout(1200); t.pg.click(O + '.btn.main'); until(t, "() => !!document.querySelector('#v-next-up [data-do=nx-next]')"); ok(acts(t) == [{'p_draft': l[1][1]['id'], 'p_action': 'approve', 'p_note': None, 'p_url': None}], f'{tag}: Approve sends that one', acts(t)); ok('3 of 3' in t.text(O + '[data-do=nx-next]'), f'{tag}: the next one is named', t.text(O + '[data-do=nx-next]')); rest(t)
        t.pg.click(O + '[data-do=nx-next]'); name_is(t, num(l[2][0])); ok('3 of 3 to approve' in t.text(O), f'{tag}: the list stays as it was when it began', t.text(O)[:200]); t.done(tag); t.b.close()
    t = Page(p, setup=setup, march=True); l = t.x; t.pg.keyboard.press('ArrowRight'); name_is(t, num(l[1][0])); t.pg.keyboard.press('Shift+A'); t.pg.wait_for_timeout(400); ok(not acts(t), 'keys: an approval that has just come up takes no key', acts(t))
    t.pg.wait_for_timeout(1000); t.pg.keyboard.press('a'); t.pg.wait_for_timeout(300); ok(not acts(t), 'keys: a plain a approves nothing', acts(t)); t.pg.keyboard.press('r'); t.pg.wait_for_selector('#nx-words'); t.pg.keyboard.type('A'); t.pg.wait_for_timeout(300); ok(not acts(t) and t.pg.input_value('#nx-words') == 'A', 'keys: R asks for a change, and typing is typing', acts(t)); t.pg.keyboard.press('Escape'); t.pg.wait_for_timeout(1100)
    t.pg.keyboard.press('Shift+A'); until(t, "() => !!document.querySelector('#v-next-up [data-do=nx-next]')"); ok([(x['p_draft'], x['p_action']) for x in acts(t)] == [(l[1][1]['id'], 'approve')], 'keys: Shift and A approves what is open', acts(t)); t.done('keys, approvals')

@test
def moving_focus(p):
    """J opens the next job of the list and K the one before; both stop at the ends, say so, and save nothing"""
    def setup(rec): quiet(rec); return [ready(rec, i, days=6 + i, com=c) for i, c in enumerate(('HLT', 'FIN', 'CPC'))]
    t = Page(p, setup=setup, march=True); l = [num(x[0]) for x in t.x]; name_is(t, l[0])
    for n in l[1:]: calm(t); t.pg.keyboard.press('j'); name_is(t, n)
    calm(t); t.pg.keyboard.press('j'); until(t, "() => /last one/.test(document.querySelector('#undo').innerText) && /last one/.test(document.querySelector('#say').textContent)"); name_is(t, l[-1]); ok(True, 'J: from job to job to the last, and it stays there and says so', l)
    for n in l[-2::-1]: calm(t); t.pg.keyboard.press('k'); name_is(t, n)
    calm(t); t.pg.keyboard.press('k'); until(t, "() => /first one/.test(document.querySelector('#say').textContent)"); name_is(t, l[0]); ok(not t.rec.writes and not acts(t), 'K: back to the first, and nothing is saved', t.rec.writes); t.done('J and K')

@test
def with_you(p):
    """one list, one number; what I did in the last seven days, each with its Undo"""
    def setup(rec):
        quiet(rec); l = [ready(rec, i, days=6 + i, com=c) for i, c in enumerate(('HLT', 'FIN'))]; b = fresh(rec, 3); lead(rec, b, rec.me['id']); h = hearing(rec, b, days=4, committee='CPC'); kr = by(rec, 'KR')['id']
        f = draft(rec, b, h, 'filed', submitted_by=rec.me['id'], submitted_at=after(days=-3), approved_by=kr, approved_at=after(days=-3), filed_by=rec.me['id'], filed_at=after(days=-2)); b2 = fresh(rec, 4); lead(rec, b2, rec.me['id']); h2 = hearing(rec, b2, days=5, committee='CPC'); draft(rec, b2, h2, 'filed', filed_by=kr, filed_at=after(days=-9), submitted_by=kr, approved_by=rec.me['id'], approved_at=after(days=-9))
        q = one(rec, 'HB2444'); n = asked(rec, q, days=-1); return l, b, f, q, n
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=setup, march=True); _, b, f, q, notes = t.x; tag = f'with you, {w}'; n = t.pg.evaluate("window.__nextup.M.mine(window.__nextup.M.me()).length"); line = t.text(V + '.nx-all'); t.pg.click(V + '.nx-all'); t.pg.wait_for_selector('#leaf .wy'); s = t.text('#leaf'); t.shot(f'with-you-{w}')
        ok(line.split()[1] in s.split('with you')[0], f'{tag}: the panel says the number of the line', [line, s[:80], n]); t.pg.locator('#leaf .wy-more', has_text='done').click(); s = t.text('#leaf .wy-foot'); ok(num(b) + ': filed' in s and 'asked' in s and 'What the Capitol has, it keeps' in s, f'{tag}: what I did', s); ok(num(fresh(t.rec, 4)) not in s, f'{tag}: nothing older than seven days', s); rest(t)
        t.pg.locator('#leaf li', has_text=num(b) + ': filed').locator('.wy-undo').click(); until(t, "() => document.querySelector('#undo')?.innerText.trim().length > 5"); ok([(x['p_draft'], x['p_action']) for x in acts(t)] == [(f['id'], 'unfile')], f'{tag}: Undo of what was filed two days ago', acts(t)); t.pg.wait_for_timeout(5000)      # a press on the same spot is held for a while after a save, so that a double press never does two things
        t.pg.locator('#leaf li', has_text=num(q) + ': asked').first.locator('.wy-undo').click(); t.pg.wait_for_timeout(900); d = t.rec.writes_to('legislator_notes', 'DELETE'); ok(len(d) == 1, f'{tag}: Undo of an ask takes back that one note', d); t.done(tag); t.b.close()

@test
def moved(p):
    """a hearing I said I would go to has moved: move me too, or not; on the new one first, then off the old one"""
    def setup(rec, off=False):
        rec.data['hearings'][:] = [h for h in rec.data['hearings'] if h['scheduled_at'] < L.ISO(L.NOW)]; b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); old = hearing(rec, b, days=5 / 24, committee='FIN'); old['status'] = 'cancelled'; new = None
        if not off: new = hearing(rec, b, days=1, committee='FIN'); new['room'] = 'Conference Room 430'
        rec.data.setdefault('hearing_attendance', []).append({'hearing_id': old['id'], 'advocate_id': rec.me['id']}); return b, old, new
    steps = lambda t: [(w['method'], x) for w in t.rec.writes_to('hearing_attendance') for x in (('new' if t.x[2] and t.x[2]['id'] in str(w) else 'old' if t.x[1]['id'] in str(w) else '?'),)]
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=setup, march=True); s = t.text(O); tag = f'moved, {w}'; t.shot(f'moved-{w}'); ok('The hearing moved' in s and 'Now 9:00 AM tomorrow, room 430' in s and 'It was 2:00 PM today' in s, f'{tag}: it says where and when now, and when it was', s)
        t.pg.click(O + '[data-do=moved-me]'); until(t, "() => document.querySelector('#undo')?.innerText.includes('You are going')"); ok(steps(t) == [('POST', 'new'), ('DELETE', 'old')], f'{tag}: on the new one, then off the old one', steps(t)); rest(t); t.pg.click('#undo [data-do=undo]'); t.pg.wait_for_timeout(1200); ok(steps(t)[2:] == [('DELETE', 'new'), ('POST', 'old')], f'{tag}: Undo turns both back', steps(t)); t.done(tag); t.b.close()
    t = Page(p, setup=setup, march=True); t.pg.click(O + '[data-do=moved-no]'); until(t, "() => document.querySelector('#undo')?.innerText.includes('not going')"); ok(steps(t) == [('DELETE', 'old')], 'moved, no: only the old one is taken off', steps(t)); ok('The hearing moved' not in t.text(V), 'moved, no: it does not come again', t.text(V)[:200]); t.done('moved, no')
    t = Page(p, setup=lambda rec: setup(rec, True), march=True); s = t.text(O); ok('The hearing was called off' in s, 'called off: it is said', s); t.pg.click(O + '[data-do=off-seen]'); t.pg.wait_for_timeout(500); ok('called off' not in t.text(V) and not t.rec.writes_to('hearing_attendance'), 'called off: seen, and nothing is saved', [t.text(V)[:200], steps(t)]); t.done('called off')

@test
def no_answer(p):
    """three working days without an answer: email again with the approved words, a message left begins the days again, and rest for two weeks"""
    def setup(rec, days=-6): quiet(rec); b = one(rec); return b, asked(rec, b, days=days)
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=setup, march=True); b, ids = t.x; tag = f'no answer, {w}'; s = t.text(O); t.shot(f'no-answer-{w}'); ok('No answer from' in s and 'HB 1732 stops on' in s, f'{tag}: it is there', s or t.text(V)[:300]); href = urllib.parse.unquote(t.pg.locator(O + 'a.btn.main').get_attribute('href')); ok('Following up: Request for a hearing on HB1732' in href and 'Mahalo,' in href, f'{tag}: the approved email once more', href)
        t.pg.click(O + '[data-do=ask-left]'); until(t, "() => document.querySelector('#undo')?.innerText.includes('left a message')"); r = rows(t, 'legislator_notes', 'POST'); ok(len(r) == len(ids) and all(x['answer'] == 'left_message' and x['bill_id'] == b['id'] and x['committee'] == AT and x['advocate_id'] == t.rec.me['id'] and x['body'].startswith('Left a message for ') and x['body'].endswith(f"about a hearing on HB1732 ({AT}).") for x in r), f'{tag}: the row Staff v6 writes', r); ok('No answer from' not in t.text(V), f'{tag}: the days begin again', t.text(V)[:300]); t.done(tag); t.b.close()
    t = Page(p, setup=setup, march=True); t.pg.locator(O + '.nx-else', has_text='Ask me in two weeks').click(); until(t, "() => document.querySelector('#undo')?.innerText.includes('two weeks')"); r = rows(t, 'advocates', 'PATCH'); k = list(r[-1]['prefs']['sugg'].items()) if r else []; ok(len(k) == 1 and k[0][1]['state'] == 'later' and t.x[0]['id'] in k[0][0], 'no answer, later: kept in my own settings', r); ok('No answer from' not in t.text(V), 'no answer, later: it is gone', t.text(V)[:200]); t.done('no answer, later')
    t = Page(p, setup=lambda rec: setup(rec, -1), march=True); ok('No answer from' not in t.text(V), 'no answer: not after one day', t.text(V)[:200]); t.done('no answer, too soon')
    def no(rec): quiet(rec); b = one(rec); asked(rec, b, days=-6); asked(rec, b, 'said_no', days=-1); return b
    t = Page(p, setup=no, march=True); t.pg.evaluate("() => { const {APP} = window.__nextup; APP.go('next-up', 'x:no:HB 1732'); }"); t.pg.wait_for_timeout(600); s = t.text(O); t.shot('said-no'); ok('said no' in s and 'Ask the vice chair' in s and 'Stop pushing this bill' in s and 'Leave it' in s, 'said no: what is still possible', s); t.done('said no')

@test
def rest_an_ask(p):
    """an ask put off for two weeks, under the name Staff v6 gives it; and a bill I no longer push"""
    def setup(rec): quiet(rec); b = one(rec); return b, ready(rec, 2, days=20)
    def ask(t): t.pg.evaluate("() => { const {APP, M} = window.__nextup; APP.go('next-up', M.jobsFor('HB 1732').find(M.asking).id); }"); name_is(t, 'HB 1732'); t.pg.wait_for_timeout(500); t.pg.click(O + '.nx-else[data-do=u-menu]'); t.pg.wait_for_selector('[role=menuitem]')
    t = Page(p, setup=setup, march=True); b = t.x[0]; ask(t); t.pg.locator('[role=menuitem]', has_text='In two weeks').click(); until(t, "() => document.querySelector('#undo')?.innerText.includes('comes back')"); r = rows(t, 'advocates', 'PATCH'); gate = t.pg.evaluate("window.__nextup.M.bill('HB 1732').gate.key"); day = next(d['deadline_date'] if 'deadline_date' in d else d['date'] for d in t.rec.data['session_deadlines'] if d.get('key', d.get('deadline_key')) == gate)
    k = f"sg:chair:{b['id']}:{day}"; ok(r and r[-1]['prefs']['sugg'].get(k, {}).get('state') == 'later', 'rest: the same mark as in Staff v6', [r, k]); ok('HB 1732' not in t.text(O + '.name'), 'rest: another job is open now', t.text(O + '.name')); t.done('rest')
    t = Page(p, setup=setup, march=True); L.fake_supa.RPC['set_bill_mute'] = None; ask(t); t.pg.locator('[role=menuitem]', has_text='Stop pushing this bill').click(); until(t, "() => document.querySelector('#undo')?.innerText.includes('no more asks')"); c = [x['body'] for x in t.rec.rpc_calls('set_bill_mute')]; ok(c == [{'p_bill': t.x[0]['id'], 'p_muted': True}], 'mute: one call', c); rest(t); t.pg.click('#undo [data-do=undo]'); t.pg.wait_for_timeout(1000); c = [x['body'] for x in t.rec.rpc_calls('set_bill_mute')]; ok(c[1:] == [{'p_bill': t.x[0]['id'], 'p_muted': False}], 'mute: Undo', c); t.done('mute')

@test
def suggestions(p):
    """each line can be put away for good; thanks to the chair is a mail with its subject and no words"""
    def setup(rec): quiet(rec); b = one(rec); asked(rec, b, days=-6); hearing(rec, b, days=3, committee=AT, due=1); return b
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=setup, march=True); b = t.x; tag = f'suggestions, {w}'; t.pg.evaluate("window.__nextup.APP.leaf('other')"); t.pg.wait_for_selector('#leaf .ot-group'); g = t.pg.locator('#leaf [data-group=thanks] li').first; t.shot(f'suggestions-{w}')
        href = g.locator('a').get_attribute('href') if g.count() else ''; ok('Mahalo for scheduling HB1732' in urllib.parse.unquote(href) and 'body=' not in href, f'{tag}: thanks, with a subject and no words', [href, t.text('#leaf')[:400]])
        g.locator('[data-do=u-menu]').click(); t.pg.locator('[role=menuitem]', has_text='Done').click(); t.pg.wait_for_timeout(900); r = rows(t, 'advocates', 'PATCH'); k = [(a, v['state']) for a, v in (r[-1]['prefs']['sugg'].items() if r else [])]; ok(len(k) == 1 and k[0][0].startswith(f"sg:thx:{b['id']}:") and k[0][1] == 'done', f'{tag}: done, in my own settings', r); ok(not t.pg.locator('#leaf [data-group=thanks]').count(), f'{tag}: and it is gone', t.text('#leaf')[:300]); t.done(tag); t.b.close()

@test
def put_in(p):
    """what another page puts in stands among the next ones and is not counted; and a newer version of the bill is said without a word on what changed"""
    def setup(rec): quiet(rec); x = ready(rec); x[0]['current_version'] = 'HD1'; x[2]['version'] = None; return x
    t = Page(p, setup=setup, march=True); line = t.text(V + '.nx-all'); ok('A newer version of the bill came out' in t.text(V + '.sheet'), 'newer version: one line on the paper', t.text(V + '.sheet')[:200])
    t.pg.evaluate("() => { const {APP} = window.__nextup; APP.extra.push(() => [{ id: 'yes', title: 'Say yes to 2 changes', say: 'Kevin asked', label: 'Open them', press: ['leaf', 'other'] }]); APP.draw(); }"); s = t.text('.nx-side'); ok('Say yes to 2 changes' in s and t.text(V + '.nx-all') == line, 'put in: it stands there and is not counted', [s, line]); t.pg.locator('.nx-card .cover', has_text='Say yes').click(); t.pg.wait_for_timeout(700); ok('Open them' in t.text(O), 'put in: it opens like a job', t.text(O)); t.done('put in')

if __name__ == '__main__':
    with sync_playwright() as p:
        for n, f in T.items():
            if L.ONLY and L.ONLY not in n: continue
            try: f(p)
            except Exception as e: ok(False, f'{n}: ran to its end', repr(e)[:600])
    bad = L.res.count(False); print(f'{len(L.res)} checks, {bad} failed'); sys.exit(1 if bad else 0)
