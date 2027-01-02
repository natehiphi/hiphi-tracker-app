# Next Up 2, the last pieces (R-451): the note pinned on a bill, the stage corrected by an admin, following an issue, a new issue and its words, a talk about an issue (more-1, 2, 3, 4, 13), what of the
# issues stands in Setup (issues-11, issues-21, more-5), and what other pages put on an admin's first page: a teammate's change that waits for a yes, a supporter's follow-up that is due, and what of a new session is not ready.
# Then who is not shown Setup and Supporters, and every place and every kind of page once: no error, nothing beyond the edge.
# For each save: what is sent is what v6 sends, then Undo, then the same with the save failing. The live code path against tests/fake_supa.py, and the practice copy.
#   python3 tests/nextup2_last.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, json, uuid, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import nextup2_live as L, nextup2_setup1 as S1, nextup2_setup2 as S2
from nextup2_live import Page, ok, quiet, fresh, lead, plain, by, key, after, BASE, SHOTS
from nextup2_setup1 import told, undo, leaf, click, rpc, trouble, OURS
from nextup2_frame import WIDER
T = {}
def test(f): T[f.__name__] = f; return f
W = lambda t, table, m=None: t.rec.writes_to(table, m)
one = lambda b: b[0] if isinstance(b, list) else b

def to(t, h, see): t.pg.evaluate("h => { const A = window.__nextup.APP; A.close(true); A.to(h); }", h); t.pg.wait_for_selector(see)
def till(t, js, arg=None): t.pg.wait_for_function(js, arg=arg, timeout=15000)
def menu(t, scope, words):
    """More, and one of its lines"""
    click(t, f'{scope} [data-do=u-menu]:is(:has-text("This "), :has-text("More"))'); t.pg.wait_for_selector('#u-menu:not([hidden]) [role=menuitem]'); l = t.pg.eval_on_selector_all('#u-menu [role=menuitem]', 'l => l.map(b => b.innerText.replace(/\\s+/g, " ").trim())')
    if words: t.pg.locator('#u-menu [role=menuitem]', has_text=words).first.click()
    else: t.pg.keyboard.press('Escape')
    return l
def refuse(t, table, *methods): t.pg.route(f'**/rest/v1/{table}*', lambda r: r.fulfill(status=500, content_type='application/json', headers={'access-control-allow-origin': '*'}, body='{"message":"no answer"}') if r.request.method in methods else r.fallback())
def mine(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); return b
def at_bill(b, line=''): return f"#bill/{key(b).replace(' ', '')}{line}"

# ---------- more-1 ----------
@test
def pinned_note(p):
    """the team's note on a bill stands above its messages, and anybody on the team reads and changes it"""
    def f(rec): b = mine(rec); b['internal_notes'] = 'The clerk wants copies by noon.'; plain(rec); return b
    t = Page(p, setup=f, march=True); b = t.x; to(t, at_bill(b, '/messages'), '#v-bill .billmsg-pin'); ok('The clerk wants copies by noon.' in t.text('#v-bill .billmsg-pin'), 'the note: it can be read, by somebody who is no admin', t.text('#v-bill .billmsg-pin'))
    click(t, '#v-bill [data-a=pinned]'); leaf(t, 'The pinned note'); t.pg.fill('#leaf textarea', 'Copies by noon, room 325.'); click(t, '#leaf .u-send'); told(t, 'the note is pinned'); w = W(t, 'bills', 'PATCH'); ok(len(w) == 1 and w[0]['body'] == {'internal_notes': 'Copies by noon, room 325.'} and w[0]['query'].get('id') == f"eq.{b['id']}", 'the note: bills.internal_notes, once', w)
    till(t, "() => /room 325/.test(document.querySelector('#v-bill .billmsg-pin').innerText)"); undo(t); till(t, "() => /clerk wants/.test(document.querySelector('#v-bill .billmsg-pin').innerText)"); ok(b['internal_notes'] == 'The clerk wants copies by noon.', 'the note: Undo brings the earlier words', b['internal_notes'])
    refuse(t, 'bills', 'PATCH'); click(t, '#v-bill [data-a=pinned]'); leaf(t, 'The pinned note'); t.pg.fill('#leaf textarea', 'Kept words'); click(t, '#leaf .u-send'); trouble(t); ok(t.pg.input_value('#leaf textarea') == 'Kept words' and 'clerk wants' in t.text('#v-bill .billmsg-pin'), 'the note: a save that fails keeps the words in the box, and the page as it was'); t.done('note', allow=OURS)

# ---------- more-2 ----------
@test
def stage_by_hand(p):
    """an admin corrects a wrong stage; nobody else is offered it"""
    t = Page(p, setup=mine, march=True); b = t.x; to(t, at_bill(b), '#v-bill [data-do=u-menu]'); menu(t, '#v-bill', 'Correct the stage'); leaf(t, 'Where the bill really is'); ok('Capitol’s record says' in t.text('#leaf'), 'the stage: it says what the Capitol has', t.text('#leaf')[:200])
    v = t.pg.evaluate("was => [...document.querySelectorAll('#leaf select option')].map(o => o.value).find(x => x && x !== was)", b.get('stage')); t.pg.select_option('#leaf select', v); click(t, '#leaf .u-send'); told(t, 'set by hand'); w = W(t, 'bills', 'PATCH'); ok(len(w) == 1 and w[0]['body'] == {'stage_override': v} and w[0]['query'].get('id') == f"eq.{b['id']}", 'the stage: stage_override, never stage', w)
    to(t, at_bill(b, '/facts'), '#v-bill .ln-open'); ok('by hand' in t.text('#v-bill'), 'the stage: the bill says that it was set by hand', t.text('#v-bill .ln-open')[:500]); undo(t); till(t, "n => !window.__nextup.M.bill(n).raw.stage_override", key(b)); ok(W(t, 'bills', 'PATCH')[-1]['body'] == {'stage_override': None}, 'the stage: Undo is Automatic again', W(t, 'bills', 'PATCH')[-1])
    refuse(t, 'bills', 'PATCH'); t.pg.evaluate("n => window.__nextup.APP.leaf('billmenu-stage', n)", key(b)); leaf(t, 'Where the bill really is'); t.pg.select_option('#leaf select', v); click(t, '#leaf .u-send'); trouble(t); ok(t.pg.evaluate("n => !window.__nextup.M.bill(n).raw.stage_override", key(b)), 'the stage: a save that fails changes nothing on the page'); t.done('stage', allow=OURS)
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=lambda r: (mine(r), plain(r))[0], march=True); to(t, at_bill(t.x), '#v-bill [data-do=u-menu]'); l = menu(t, '#v-bill', ''); to(t, at_bill(t.x, '/facts'), '#v-bill .ln-open'); ok(not any('stage' in x for x in l) and not t.pg.locator('#v-bill [data-a=billmenu-stage]').count(), f'{w}: whoever is no admin is not offered it', l)
        t.pg.evaluate("n => window.__nextup.APP.leaf('billmenu-stage', n)", key(t.x)); leaf(t, 'Only for admins'); ok(not t.pg.locator('#leaf select').count(), f'{w}: nor by its address'); t.done(f'no stage {w}')

# ---------- more-3, more-4 ----------
def an_issue(rec):
    quiet(rec); plain(rec); live = [i for i in rec.data['issues'] if not i.get('archived_at')]; n = lambda i: len([x for x in rec.data['bill_issues'] if x['issue_id'] == i['id']]); i = max(live, key=n); i.update(owner_id=by(rec, 'KV')['id'], published_at=None); rec.data['issue_helpers'] = []; rec.data['staff_issue_follows'] = []; return i
@test
def follow_an_issue(p):
    t = Page(p, setup=an_issue, march=True); i = t.x; me = t.rec.me['id']; to(t, f"#issue/{i['slug']}", '#v-issue [data-do=issue-follow]'); click(t, '#v-issue [data-do=issue-follow]'); told(t, 'You follow'); w = W(t, 'staff_issue_follows'); ok(len(w) == 1 and w[0]['method'] == 'POST' and one(w[0]['body']) == {'advocate_id': me, 'issue_id': i['id']}, 'following: one row, your own', w)
    ok(t.pg.get_attribute('#v-issue [data-do=issue-follow]', 'aria-pressed') == 'true', 'following: the button says so'); undo(t); till(t, "() => document.querySelector('#v-issue [data-do=issue-follow]').getAttribute('aria-pressed') === 'false'"); w = W(t, 'staff_issue_follows', 'DELETE'); ok(len(w) == 1 and w[0]['query'].get('issue_id') == f"eq.{i['id']}" and w[0]['query'].get('advocate_id') == f'eq.{me}', 'following: Undo takes that row off', w)
    refuse(t, 'staff_issue_follows', 'POST'); click(t, '#v-issue [data-do=issue-follow]'); trouble(t); ok(t.pg.get_attribute('#v-issue [data-do=issue-follow]', 'aria-pressed') == 'false', 'following: a save that fails leaves the button as it was'); t.done('follow', allow=OURS)

@test
def an_issue_and_its_words(p):
    t = Page(p, setup=an_issue, march=True); i = t.x; to(t, '#bills/issues', '#v-bills-issues .li-r'); menu(t, '#v-bills-issues', 'New issue'); leaf(t, 'What would change'); t.pg.fill('#leaf [data-key=name]', 'Sample issue'); t.pg.fill('#leaf [data-key=description]', 'One sentence.')
    click(t, '#leaf .u-send'); ok(not W(t, 'issues', 'POST') and 'Choose one first' in t.text('#leaf'), 'a new issue: nobody chooses our position for you', t.text('#leaf')[:300]); click(t, '#leaf .u-chip:has-text("We support it")'); t.pg.locator('#leaf [data-key=category]').first.evaluate("e => { if (e.tagName === 'SELECT') { e.selectedIndex = 1; e.dispatchEvent(new Event('change', { bubbles: true })); } else e.querySelector('button').click(); }")
    click(t, '#leaf .u-send'); told(t, 'is an issue now'); w = W(t, 'issues', 'POST'); b = one(w[0]['body']); ok(len(w) == 1 and {k: b.get(k) for k in ('slug', 'name', 'description', 'stance', 'owner_id', 'sort_order')} == {'slug': 'sample-issue', 'name': 'Sample issue', 'description': 'One sentence.', 'stance': 'support', 'owner_id': t.rec.me['id'], 'sort_order': 100} and b.get('category'), 'a new issue: v6’s row, and it is yours', w)
    till(t, "() => location.hash === '#issue/sample-issue'"); menu(t, '#v-issue', 'Change the words'); leaf(t, 'Change the words'); t.pg.fill('#leaf [data-key=name]', 'Sample issue, better said'); click(t, '#leaf .u-send'); told(t, 'words are changed'); w = W(t, 'issues', 'PATCH'); b = {k: v for k, v in w[-1]['body'].items() if k != 'updated_at'}; ok(b.pop('wording_checked_at', None) and b == {'name': 'Sample issue, better said'}, 'its words: only what was changed, and that somebody looked at them', w[-1])
    undo(t); till(t, "() => window.__nextup.M.issueRow('Sample issue')"); ok(W(t, 'issues', 'PATCH')[-1]['body'].get('name') == 'Sample issue', 'its words: Undo brings the earlier name', W(t, 'issues', 'PATCH')[-1])
    refuse(t, 'issues', 'PATCH'); menu(t, '#v-issue', 'Change the words'); leaf(t, 'Change the words'); t.pg.fill('#leaf [data-key=name]', 'Lost name'); click(t, '#leaf .u-send'); trouble(t); ok(t.pg.input_value('#leaf [data-key=name]') == 'Lost name' and 'Lost name' not in t.text('#v-issue'), 'its words: a save that fails keeps them in the box only'); t.done('issue', allow=OURS)

# ---------- more-13 ----------
@test
def talk_about_an_issue(p):
    """from the issue's page, and from a legislator's by choosing the issue: one note, on the issue and on no bill"""
    t = Page(p, setup=an_issue, march=True); i = t.x; to(t, f"#issue/{i['slug']}/decides", '#v-issue .ln-open [data-a=talk]'); click(t, '#v-issue .ln-open [data-a=talk]'); t.pg.wait_for_selector('#leaf #talk-said'); ok(t.pg.input_value('#talk-about') == f"i:{i['id']}", 'a talk from the issue’s page is about the issue', t.pg.input_value('#talk-about'))
    leg = t.pg.evaluate("() => { const l = window.__nextup.M.legs()[3]; return [String(l.id), l.name]; }"); t.pg.evaluate("a => { const A = window.__nextup.APP; A.close(true); A.leaf('talk', a); }", f"leg:{leg[0]}|issue:{i['slug']}"); t.pg.wait_for_selector('#leaf #talk-said'); t.pg.fill('#talk-said', 'Sample: wants to hear more.'); click(t, '#leaf [data-do=talk-save]'); till(t, "() => document.querySelector('#leaf').hidden || !document.querySelector('#leaf #talk-said')")
    w = W(t, 'legislator_notes', 'POST'); b = one(w[0]['body']) if w else {}; ok(len(w) == 1 and b.get('issue_id') == i['id'] and not b.get('bill_id') and str(b.get('legislator_id')) == leg[0] and b.get('advocate_id') == t.rec.me['id'], 'a talk: one note, on the issue and on no bill', w)
    to(t, f"#issue/{i['slug']}/decides", '#v-issue .ln-open'); till(t, "() => document.querySelector('#v-issue').innerText.includes('Sample: wants to hear more.')"); ok(leg[1] in t.text('#v-issue .ln-open'), 'a talk: the issue’s page has it, with who it was', t.text('#v-issue .ln-open')[:500]); undo(t); till(t, "() => !document.querySelector('#v-issue').innerText.includes('Sample: wants to hear more.')"); ok(True, 'a talk: Undo takes it off'); t.done('talk', allow=OURS)

# ---------- issues-11, issues-21, more-5 ----------
@test
def issues_in_setup(p):
    t = Page(p, setup=S1.two_issues, march=True); a, b, n = t.x; S1.go(t, '#setup/records?show=issues'); S1.row(t, a['name']); leaf(t, 'Our position on the whole issue'); s = t.text('#leaf'); ok('Belongs with' in s and 'Join it with another' in s and 'Put' in s, 'Setup, an issue: our position, what it belongs with, join it, put it away', s[:600])
    against = t.pg.evaluate("n => window.__nextup.M.billsOn(n).filter(b => b.position === 'support' || b.position > 0).map(b => b.number)", a['name']); click(t, '#leaf [data-do=setup-side][data-b=oppose]'); told(t, 'oppose'); s = t.text('#leaf'); ok(not against or against[0] in s, 'Setup, an issue: the bills that go against the position are named', [against, s[:500]]); t.done('issues in Setup')

# ---------- the first page of an admin ----------
LINES = "() => window.__nextup.APP.extra.flatMap(f => f() || []).map(x => x.id)"
def waits(rec):
    quiet(rec); b = fresh(rec); b['nickname'] = 'Old name'; rec.data['public_changes'] = [{'id': str(uuid.uuid4()), 'kind': 'bill', 'target_id': b['id'], 'fields': {'nickname': 'New name'}, 'before': {'nickname': 'Old name'}, 'proposed_by': by(rec, 'KV')['id'], 'proposed_at': after(hours=-3), 'status': 'waiting', 'decided_by': None, 'decided_at': None, 'note': None}]; return b
@test
def a_yes_on_the_first_page(p):
    """setup-24, bill-50, more-7: it comes up by itself, is not counted as a job, and goes once it is answered"""
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=waits, march=True); b = t.x; n = f'Short name of {key(b)}: yes or no?'; till(t, "n => document.querySelector('#v-next-up').innerText.includes(n)", n); ok(True, f'{w}: a teammate’s new short name stands on the first page')
        ok(t.pg.evaluate("() => { const M = window.__nextup.M; return M.jobCount(M.me()) === M.mine(M.me()).length && !M.mine(M.me()).some(j => /^x:|^yes/.test(j.id)); }"), f'{w}: it is not counted among the jobs'); to(t, '#next-up/all', '#v-next-up-all h1'); ok(n in t.text('#v-next-up-all'), f'{w}: All with you has it too', t.text('#v-next-up-all')[:600]); t.shot(f'all-with-you-{w}')
        t.pg.locator('#v-next-up-all [data-do=wy-x]', has_text='yes or no').first.click(); t.pg.wait_for_function("() => /New name/.test(document.querySelector('#leaf').innerText) || /yes or no/.test(document.querySelector('#v-next-up').innerText)")
        if t.pg.locator('#leaf').is_hidden(): click(t, '#v-next-up .open .acts .btn.main')
        leaf(t, 'New name'); click(t, '#leaf [data-do=setup-yesgo]'); told(t, 'Yes.'); ok([x['p_approve'] for x in rpc(t, 'decide_public_change')] == [True] and b['nickname'] == 'New name', f'{w}: a yes from there', rpc(t, 'decide_public_change')); to(t, '#next-up', '#v-next-up h1'); till(t, "() => !/yes or no/.test(document.querySelector('#v-next-up').innerText)"); ok(not [x for x in t.pg.evaluate(LINES) if x.startswith('yes')], f'{w}: and the line is gone', t.pg.evaluate(LINES)); t.done(f'yes {w}')
    t = Page(p, setup=lambda r: (waits(r), plain(r))[0], march=True); t.pg.wait_for_timeout(600); ok(not [x for x in t.pg.evaluate(LINES) if x.startswith('yes')] and 'yes or no' not in t.text(), 'whoever is no admin is not asked'); t.done('no yes')

def met(rec): quiet(rec); me = rec.me['id']; rec.data['people_followups'] = [{'id': 9100, 'person_id': 'demo-p2', 'advocate_id': me, 'what': 'Thank her for coming', 'due': '2026-03-16', 'created_by': me, 'created_at': '2026-03-10T19:00:00+00:00', 'done_at': None, 'person': {'id': 'demo-p2', 'name': 'Malia Mock', 'email': 'malia@example.org', 'phone': '808-555-0100'}},
  {'id': 9101, 'person_id': 'demo-p2', 'advocate_id': me, 'what': 'Later', 'due': '2026-03-20', 'created_by': me, 'created_at': '2026-03-10T19:00:00+00:00', 'done_at': None, 'person': {'id': 'demo-p2', 'name': 'Malia Mock', 'email': 'malia@example.org', 'phone': '808-555-0100'}}]; return rec.data['people_followups'][0]
@test
def a_follow_up_due_today(p):
    """home-24: on its day it is on the first page of the admin who took it, with Done"""
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=met, march=True); f = t.x; till(t, "() => /Follow up with Malia Mock/.test(document.querySelector('#v-next-up').innerText)"); s = t.text(); ok('Thank her for coming' in s and 'Later' not in s, f'{w}: the one that is due today, and only that one', s[:500]); ok('malia.mock@example.com' in t.text('#v-next-up .sheet'), f'{w}: how to reach her stands beside it', t.text('#v-next-up .sheet')); ok(not t.pg.evaluate(WIDER), f'{w}: nothing hangs out', t.pg.evaluate(WIDER)); t.shot(f'follow-up-{w}')
        ok('Malia' not in t.pg.title() and 'Malia' not in t.pg.url, f'{w}: neither the window nor the address names her'); click(t, '#v-next-up [data-do=supporters-done]'); told(t, 'Followed up with'); wr = W(t, 'people_followups'); ok(len(wr) == 1 and wr[0]['method'] == 'PATCH' and list(wr[0]['body']) == ['done_at'] and '9100' in str(wr[0]['query']), f'{w}: done, sent as v6 does', wr)
        till(t, "() => !/Thank her/.test(document.querySelector('#v-next-up').innerText)"); undo(t); till(t, "() => /Follow up with Malia Mock/.test(document.querySelector('#v-next-up').innerText)"); ok(f['done_at'] is None and len(t.rec.data['people_followups']) == 2, f'{w}: Undo opens the same one again', t.rec.data['people_followups'])
        refuse(t, 'people_followups', 'PATCH'); click(t, '#v-next-up [data-do=supporters-done]'); trouble(t); ok('Follow up with Malia Mock' in t.text(), f'{w}: a save that fails leaves it there'); t.done(f'follow-up {w}', allow=OURS)

@test
def getting_ready(p):
    """home-45: between two sessions an admin's first page says what of the new session is not ready, and opens the list; nobody else is told"""
    dec = L.datetime.datetime(2026, 12, 14, 19, 0); new = lambda r: (quiet(r), S2.base(r))[1]
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=new, on=dec); till(t, "() => /Get ready for the 2027 session/.test(document.querySelector('main>.view:not([hidden])').innerText)"); ok('not ready' in t.text(), f'{w}: it says what is urgent', t.text()[:400]); ok(not t.pg.evaluate(WIDER), f'{w}: nothing hangs out', t.pg.evaluate(WIDER)); t.shot(f'ready-{w}')
        t.pg.evaluate("() => { const f = window.__nextup.APP.extra.flatMap(f => f() || []).find(x => x.id === 'setup-ready'); window.__nextup.APP.to(f.press[1]); }"); t.pg.wait_for_selector('#v-setup .s2-rows'); ok('not signed in yet' in t.text('#v-setup'), f'{w}: and opens the list', t.text('#v-setup')[:500]); t.done(f'ready {w}')
    t = Page(p, setup=lambda r: (new(r), plain(r))[0], on=dec); t.pg.wait_for_timeout(600); ok('setup-ready' not in t.pg.evaluate(LINES) and 'Get ready' not in t.text(), 'whoever is no admin is not told'); t.done('not ready')

# ---------- what stands across two parts ----------
@test
def across_parts(p):
    """issues-27, issues-26, issues-23: the update from a coalition's page, its bills after Follow, and an issue's own steps from Setup: each opens what another part of the app made"""
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1440, 'height': 900}); errs = []; pg.on('pageerror', lambda x: errs.append(str(x))); pg.goto(f'{BASE}/nextup2.html?demo=1&as=NT#coalition/heal/update', timeout=30000); pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=60000)
    def close(h): pg.evaluate("h => { window.__nextup.APP.close(true); location.hash = h; }", h); pg.wait_for_timeout(900)      # a page that just opened takes no press for its first moments
    pg.locator('#v-coalition .ln-open .btn', has_text='Write an update').click(); pg.wait_for_selector('#leaf .update-doc a[href]'); s = pg.inner_text('#leaf .update-doc'); l = pg.eval_on_selector_all('#leaf .update-doc a[href]', 'l => l.map(a => a.href)'); ok(s.startswith('Healthy Eating, Active Living') and l and all(x.startswith('https://www.capitol.hawaii.gov/') for x in l), 'the update opens on that coalition, and its links go to the Capitol', [s[:80], l[:3]])
    close('#coalition/heal'); pg.locator('#v-coalition button', has_text='Follow').first.click(); pg.wait_for_function("() => /You follow Healthy Eating, Active Living/.test(document.querySelector('#undo').innerText)"); close('#bills'); pg.wait_for_function("() => /Your coalitions/.test(document.querySelector('#v-bills').innerText)"); ok(True, 'after Follow its bills are in Bills, under Your coalitions')
    close('#setup/session'); pg.locator('#v-setup button', has_text='Issues for 2027').click(); pg.wait_for_function("() => /Everybody’s issues/.test(document.querySelector('#leaf').innerText)"); pg.wait_for_timeout(700); pg.locator('#leaf .s2-rows button').first.click(); pg.wait_for_function("() => /’s issues/.test(document.querySelector('#leaf').innerText.slice(0, 60))"); pg.wait_for_timeout(700); pg.locator('#leaf .s2-rows button').first.click()
    pg.locator('#leaf button', has_text='Fill in what is missing').click(); pg.wait_for_function("() => /Keep it, join it or put it away/.test(document.querySelector('#leaf').innerText)"); ok(not errs, 'Setup opens the steps of an issue’s owner', errs); b.close()

# ---------- one name, one panel ----------
@test
def one_name_each(p):
    """two parts of the app that call a panel by the same name: the later one silently takes the place of the other (Setup's two issue panels did, before they were joined)"""
    src = (pathlib.Path(__file__).resolve().parent.parent / 'nextup2/app.js').read_text(); a = 'views: {}, places: {}'; trap = lambda n: "new Proxy({}, { set(o, k, v) { if (k in o) (window.__twice ||= []).push('" + n + " ' + k); o[k] = v; return true; } })"
    b = p.chromium.launch(); pg = b.new_page(); pg.route('**/nextup2/app.js*', lambda r: r.fulfill(body=src.replace(a, f"views: {trap('page')}, places: {trap('panel')}", 1), content_type='text/javascript')); pg.goto(f'{BASE}/nextup2.html?demo=1&as=NT', timeout=30000); pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=60000)
    n = pg.evaluate("Object.keys(window.__nextup.APP.places).length"); ok(src.count(a) == 1 and n > 60 and not pg.evaluate("window.__twice || []"), f'each of {n} panels and every page has a name of its own', pg.evaluate("window.__twice || []")); b.close()

# ---------- who is not shown what ----------
@test
def closed_to_others(p):
    """no admin: nothing leads to Setup or the supporters' list, and their addresses answer with one plain line"""
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=plain, march=True)
        for a, v, say in (('#setup', 'lost', 'Only admins can open Setup'), ('#setup/data', 'lost', 'Only admins can open Setup'), ('#supporters', 'supporters', 'Only admins see the supporters'), ('#supporter/demo-p2', 'supporter', 'Only admins see the supporters')):
            t.pg.evaluate("h => { window.__nextup.APP.close(true); location.hash = h; }", a); till(t, "v => window.__nextup.APP.at.v === v", v); s = t.text('main>.view:not([hidden])'); ok(say in s and len(s) < 220 and not t.pg.locator('main>.view:not([hidden]) :is(.li-r, .ln-row)').count(), f'{w} {a}: one plain line', s)
        t.pg.evaluate("() => window.__nextup.APP.go('coalitions')"); t.pg.wait_for_selector('#v-coalitions .li-r'); ok('Supporters' not in t.text('.view:not([hidden]) .u-tops, #tops') and 'Supporters' not in t.text('#v-coalitions'), f'{w}: not among the pages of People'); t.pg.evaluate("() => window.__nextup.APP.leaf('me')"); leaf(t, 'Alerts'); ok('Setup' not in t.text('#leaf') and 'supporters' not in t.text('#leaf').lower(), f'{w}: not under the name', t.text('#leaf')[:500]); t.pg.keyboard.press('Escape')
        t.pg.evaluate("() => window.__nextup.APP.to('#find')"); till(t, "() => window.__nextup.APP.at.v === 'find'"); t.pg.wait_for_timeout(300); s = t.text('main>.view:not([hidden])') + (t.text('#find-list') if t.pg.locator('#find-list').is_visible() else ''); ok('Coalitions' in s and 'Supporters' not in s and 'Setup' not in s, f'{w}: Find does not list them', s)
        for q in ('supporters', 'setup'): t.pg.fill('#find-box', q); till(t, "() => /Nothing|\\w/.test(document.querySelector('#find-list').innerText)"); t.pg.wait_for_timeout(500); l = t.pg.eval_on_selector_all('#find-list [role=option] .s-t', 'l => l.map(e => e.textContent)'); ok(not [x for x in l if x in ('Supporters', 'Setup')], f'{w}: nor finds "{q}"', l)
        ok(not [x for x in t.rec.rpcs if 'team_' in x['path']] and t.pg.evaluate("async () => { const { S } = await import('/staff6/data.js'); return !S.peopleLoaded; }"), f'{w}: and nothing of them is asked for'); t.done(f'closed {w}')

# ---------- every place, every kind of page ----------
TOUR = ['#next-up', '#next-up/all', '#picture', '#picture/yours', '#picture/team', '#week', '#ahead', '#bills', '#bills?who=all', '#bills/issues', '#bills/testimony', '#bills/new', '#legislators', '#committees', '#team', '#coalitions', '#supporters', '#find', '#me', '#me/messages', '#me/alerts', '#me/help',
  '#setup', '#setup/team', '#setup/yes', '#setup/records', '#setup/records?show=issues', '#setup/connect', '#setup/data', '#bill/HB1523', '#bill/HB1523/testimony', '#bill/HB1523/points', '#bill/HB1523/messages', '#bill/HB1523/decides', '#bill/HB1523/facts', '#bill/HB2300', '#committee/HLT', '#teammate/kv', '#coalition/heal', '#coalition/heal/hearings', '#coalition/heal/bills',
  '#coalition/heal/team', '#coalition/heal/update', '#coalition/chw', '#supporter/demo-p3', '#supporter/demo-p3/talks', '#supporter/demo-p3/follow', '#supporter/demo-p3/facts', '#supporter/demo-p3/agreed', '#supporter/demo-p3/history', '#nowhere']
@test
def tour(p):
    """as Kris and as Nate, on two laptops and a phone: every place and every kind of page opens, without an error and without anything beyond the edge"""
    b = p.chromium.launch()
    for who in ('KR', 'NT'):
        for w, h in ((1440, 900), (1280, 720), (390, 844)):
            c = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000, reduced_motion='reduce'); pg = c.new_page(); errs = []; pg.on('console', lambda m, e=errs: e.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda x, e=errs: e.append(str(x))); tag = f'{who} {w}'; wide, empty, odd = {}, [], {}
            pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}', timeout=30000); pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=60000)
            more = pg.evaluate("() => { const M = window.__nextup.M, i = M.issueNames().find(n => M.billsOn(n).length > 2), h = M.hearings()[0], l = M.legs().find(x => x.chairsAll.length); const s = `#issue/${M.slug(i)}`, g = `#legislator/${M.slug(l.name.replace(/^\\S+ /, ''))}`; return [s, ...['bills', 'testimony', 'points', 'messages', 'decides', 'goal'].map(x => `${s}/${x}`), `#hearing/${h.id}`, `#hearing/${h.id}/points`, `#hearing/${h.id}/decides`, g, `${g}/talks`, `${g}/bills`, `${g}/about`]; }")
            for a in TOUR + more:
                n = len(errs); pg.evaluate("h => { window.__nextup.APP.close(true); location.hash = h; }", a); pg.wait_for_timeout(60); pg.wait_for_function("() => { const v = document.querySelector('main>.view:not([hidden])'); return v && v.innerText.trim().length > 8 && !v.querySelector('[role=status]'); }", timeout=15000) if a != '#find' else pg.wait_for_timeout(100)
                x = pg.evaluate(WIDER); s = pg.inner_text('main>.view:not([hidden])')
                if x: wide[a] = x
                if any(k in s for k in ('undefined', 'NaN', '[object', 'Invalid Date')): odd[a] = next(l for l in s.split('\n') if any(k in l for k in ('undefined', 'NaN', '[object', 'Invalid Date')))
                if len(errs) > n: empty.append([a, errs[n:]])
                if SHOTS and who == 'NT' and w != 1280: pg.screenshot(path=f"{SHOTS}/tour-{w}-{a[1:].replace('/', '_').replace('?', '-')}.png")
            ok(not empty, f'{tag}: {len(TOUR + more)} addresses, no error in the console', empty[:4]); ok(not wide, f'{tag}: nothing hangs out at the side', wide); ok(not odd, f'{tag}: no broken words', odd); c.close()
    b.close()

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if L.ONLY and k not in L.ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
