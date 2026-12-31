# Next Up 2 (R-451): Find, and what stands behind your own name: messages, alerts, colours, keys, getting started, help. What is found is tried on the practice copy, what is saved on
# tests/fake_supa.py, where each request is compared with what Staff v6 sends.
#   python3 tests/nextup2_find.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import nextup2_live as L, fake_supa
from nextup2_live import Page, ok, quiet, fresh, lead, plain, say, BASE, SHOTS
T = {}
def test(f): T[f.__name__] = f; return f
def body(w): b = w.get('body'); return json.loads(b) if isinstance(b, str) else b
class Practice:
    """the practice copy, as one of the people in it"""
    def __init__(self, p, who='KR', w=1440, h=900, at=''):
        self.b = p.chromium.launch(); c = self.b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); self.pg = c.new_page(); self.pg.set_default_timeout(20000); self.errs = []; self.phone = w < 1000
        self.pg.on('console', lambda m: self.errs.append(m.text) if m.type == 'error' else None); self.pg.on('pageerror', lambda e: self.errs.append(str(e)))
        self.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}{at}'); self.wait("document.documentElement.dataset.ready === '1'")
    def wait(self, js, arg=None):
        try: self.pg.wait_for_function(js, arg=arg, timeout=20000); return True
        except Exception: return False
    def text(self, s): return ' '.join(self.pg.inner_text(s).split()) if self.pg.locator(s).count() else ''
    def type(self, q):
        """the words, and wait until the answers are the ones for them"""
        box = self.pg.locator('#find input'); box.click(); box.fill(q); self.wait("q => document.querySelector('#find input').value === q && !document.querySelector('#find-list').hidden && !/^Looking/.test(document.querySelector('#find-list .s-none')?.textContent || '')", q); return self.pg.inner_text('#find-list')
    def groups(self): return self.pg.eval_on_selector_all('#find-list .fd-g', "l => l.map(g => [g.getAttribute('aria-label'), [...g.querySelectorAll('.s-t')].map(e => e.textContent)])")
    def shot(self, n): SHOTS and self.pg.screenshot(path=f'{SHOTS}/{n}.png')
    def done(self, tag): ok(not self.errs, f'{tag}: no script error', ' | '.join(self.errs)); self.b.close()
def wait(t, js, arg=None):
    try: t.pg.wait_for_function(js, arg=arg, timeout=20000); return True
    except Exception: return False
def writes(t, n, what=lambda t: t.rec.writes):
    """wait until n requests have come"""
    for _ in range(100):
        if len(what(t)) >= n: break
        t.pg.wait_for_timeout(100)
    return what(t)

@test
def words(p):
    """everyday words: what the bill says instead is looked for too, and the word that matched is marked (bills-6)"""
    t = Practice(p); s = t.type('lunch'); g = dict(t.groups()); ok('Also looked for school meals' in s, 'lunch: it says what else it looked for', s[:200]); ok(any('school meals' in x for x in g.get('Bills', [])), 'lunch: school meals are found', g)
    ok('school meals' in [x.lower() for x in t.pg.eval_on_selector_all('#find-list .s-t mark', 'l => l.map(e => e.textContent)')], 'lunch: the words that matched are marked')
    for q, w in (('soda', 'sugary drink'), ('keiki', 'kids'), ('food stamps', 'SNAP')): t.type(q); g = dict(t.groups()); ok(any(w.lower() in x.lower() for l in g.values() for x in l) or w.lower() in t.text('#find-list').lower(), f'{q}: finds {w}', g)
    s = t.type('vape'); ok('e-cigarettes' in s and 'vape' not in s.lower(), 'an old word for e-cigarettes finds them, and is not repeated', s[:300])
    # the number on "All N as a list" is the list it opens
    t.type('housing'); b = t.pg.locator('#find-list .fd-all', has_text='as a list'); n = int(b.inner_text().split()[1]); b.click(); t.wait("window.__nextup.APP.at.v === 'bills'"); t.wait("document.querySelector('#v-bills #li-title')"); ok(f' {n} ' in f" {t.text('#v-bills #li-title')} ", 'housing: the list has as many bills as Find said', [n, t.text('#v-bills #li-title')]); t.done('words')

@test
def questions(p):
    """a plain question opens the right list with its filter, and its number is that list's (FINDINGS 6)"""
    t = Practice(p)
    for q, title, want in (('food bills that still need a hearing', 'Food bills that need a hearing', {'subject': 'food', 'hearing': 'need'}), ('my bills that have a hearing', 'Your bills that have a hearing', {'who': 'me', 'hearing': 'have'}), ('bills jess leads', 'Bills that Jess leads', {'lead': 'JF'})):
        t.type(q); g = t.groups(); ok(g and g[0][0] == 'Answer' and g[0][1][0] == title, f'{q}: the answer stands first', g[:2]); n = t.pg.inner_text('#find-list [role=option] .s-n').split(',')[0].split()[0]; t.pg.keyboard.press('Enter'); t.wait("window.__nextup.APP.at.v === 'bills'"); at = t.pg.evaluate('window.__nextup.APP.at.q')
        same = {k: v for k, v in want.items() if k != 'lead'}; ok(all(at.get(k) == v for k, v in same.items()) and ('lead' not in want or at.get('lead')), f'{q}: its filter', at); rows = t.pg.evaluate("async () => (await import('/nextup2/list.js')).LIST.rows('bills', window.__nextup.APP.at.q).length"); ok(str(rows) == n or n == 'None' and not rows, f'{q}: the number is the list’s', [n, rows])
    t.type('who is going'); g = t.groups(); ok(g[0][1][0] == 'Who is going to which hearing' and any(k == 'Hearings' and l for k, l in g), 'who is going: the next hearings', g[:2]); t.pg.keyboard.press('Enter'); ok(t.wait("window.__nextup.APP.at.v === 'week'"), 'who is going: opens Week')
    t.type('since friday'); t.pg.keyboard.press('Enter'); ok(t.wait("window.__nextup.APP.at.v === 'picture'") and not t.pg.evaluate('window.__nextup.APP.at.q').get('since'), 'since Friday, on a Monday, is what Big Picture opens with, the last working day', t.pg.evaluate('window.__nextup.APP.at.q')); t.done('questions')

@test
def kinds(p):
    """people, committees, messages, testimony and things to do each under their own name; supporters for admins only (bills-10, bills-11, testimony-29)"""
    t = Practice(p); s = t.type('chang'); g = dict(t.groups()); ok('Sen. Stanley Chang' in g.get('People', []) and g.get('Committees'), 'a name: the person and the committee', g); ok(t.pg.locator('#find-list a[href^="tel:"]').count() > 0, 'a legislator can be called from there')
    t.pg.click('#find-list .fd-tabs [data-a=people]'); t.wait("document.querySelectorAll('#find-list .fd-g').length === 1"); ok([x[0] for x in t.groups()] == ['People'] and t.pg.evaluate("document.activeElement.closest('#find input') !== null"), 'only people, and the box keeps the focus', t.groups())
    t.type('fiscal note'); g = dict(t.groups()); ok(any('fiscal note' in x for x in g.get('Messages', [])), 'words of a message find it', g); t.pg.locator('#find-list .fd-g[aria-label=Messages] [role=option]').first.click(); ok(t.wait("window.__nextup.APP.at.v === 'bill' && window.__nextup.APP.at.line === 'messages'"), 'and it opens the bill at its messages', t.pg.evaluate('location.hash'))
    t.type('give HB 1562 to kevin'); g = t.groups(); ok(g[0] == ['Do', ['Give HB 1562 to Kevin']], 'a thing to do stands first', g)
    who = t.pg.evaluate("async () => { const d = await import('/staff6/data.js'); return [window.__nextup.M.admin(), (d.S.people || []).find(p => (p.name || '').split(' ').length > 1)?.name || '']; }"); t.done('kinds')
    if who[1]:
        for w in ('KR', 'KV'):
            t = Practice(p, w); adm = t.pg.evaluate('window.__nextup.M.admin()'); t.type(who[1]); n = t.pg.evaluate("n => [...document.querySelectorAll('#find-list .fd-g[aria-label=People] .s-t')].some(e => e.textContent === n)", who[1]); ok(n == adm, f'{w}: a supporter is found by an admin and by nobody else', [adm, t.groups()]); t.done(f'supporters {w}')

@test
def outside(p):
    """a bill we do not track can be opened from Find, with what the Capitol has on it (bills-7), and nothing is typed into the page's address that is somebody's (supporters)"""
    t = Practice(p); t.type('historic preservation'); t.wait("document.querySelector('#find-list .fd-g[aria-label=\"Not on our list\"] [role=option]')"); l = t.pg.locator('#find-list .fd-g[aria-label="Not on our list"] [role=option]'); ok(l.count() > 0 and 'We do not track it' in l.first.inner_text(), 'not on our list: it says so', t.groups()); l.first.click()
    ok(t.wait("window.__nextup.APP.at.v === 'bill' && !!document.querySelector('#v-bill .fd-capitol')"), 'its page opens, with a place for the Capitol’s facts', t.text('#v-bill')[:200]); t.done('outside')
    f = "async f => { const K = (await import('/nextup2/kit.js')).KIT; return K.capitol(f); }"; t = Practice(p); s = t.pg.evaluate(f, {'last_action': 'Referred to HLT, FIN', 'last_action_date': '2026-01-26', 'sponsors': ['Garrett'], 'companions': ['SB 77']}); ok(all(x in s for x in ('Referred to HLT, FIN', 'Mon 26 Jan', 'Garrett', 'SB 77')), 'its last action and day, who introduced it, its twin', s[:400]); t.done('capitol')
    # on the real tracker: what is read of a bill that is not on our list, and nothing is saved by looking
    def far(rec): quiet(rec); b = next(b for b in rec.data['bills'] if b['bill_number'].startswith('SB')); n = {**b, 'id': '00000000-0000-4000-8000-0000000000f1', 'bill_number': 'SB3999', 'title': 'RELATING TO LIGHTHOUSES.', 'description': 'Lighthouses.', 'nickname': None, 'tracked': False, 'last_action': 'Referred to WTL.', 'last_action_date': '2026-01-26'}; rec.data['bills'].append(n); rec.data['hearings'].append({**rec.data['hearings'][0], 'id': '00000000-0000-4000-8000-0000000000f2', 'bill_id': n['id'], 'committee': 'HLT', 'scheduled_at': '2026-02-04T23:00:00+00:00', 'status': 'scheduled', 'description': ''}); return n
    t = Page(p, setup=far, at='#bill/SB3999', march=True); ok(wait(t, "/Hearings it had/.test(document.querySelector('#v-bill')?.innerText || '')"), 'on the real tracker: the hearings it had are read', t.text('#v-bill')[:500]); s = t.text('#v-bill'); ok('Referred to WTL' in s and 'Wed 4 Feb' in s, 'with the last action and the day', s[:700]); ok(not t.rec.writes, 'and looking saves nothing', t.rec.writes); t.shot('untracked'); t.done('not on our list, live')
    t = Practice(p, w=390, h=844, at='#find'); t.type('someone@example.test'); ok('example' not in t.pg.evaluate('location.href'), 'phone: an email address stays out of the page’s address', t.pg.evaluate('location.href')); t.type('lunch'); ok(t.wait("location.hash === '#find?q=lunch'"), 'phone: other words stand in it, for Back', t.pg.evaluate('location.href')); t.done('phone')

@test
def empty(p):
    """before a word is typed: People, what one can do, and help, on a laptop under the box and on a phone as a page"""
    t = Practice(p); t.pg.keyboard.press('/'); t.wait("!document.querySelector('#find-list').hidden"); g = dict(t.groups()); ok(g.get('People') == ['Legislators', 'Committees', 'Team', 'Coalitions'] + (['Supporters'] if t.pg.evaluate('!!window.__nextup.APP.views.supporters.top') else []) and 'Say that I am away' in g.get('Do', []) and 'How do I…' in g.get('Help', []), 'laptop: the same as drawn', g); t.shot('find-empty'); t.done('empty')
    for w, h in ((390, 844), (360, 740)):
        t = Practice(p, w=w, h=h, at='#find'); s = t.text('#v-find'); ok(all(x in s for x in ('Legislators', 'Coalitions', 'Say that I am away', 'Capitol words and dates')), f'phone {w}: the same page', s); t.type('housing'); x = t.pg.evaluate("[document.documentElement.scrollWidth, innerWidth, ...[...document.querySelectorAll('#find-list :is(button, a)')].filter(e => e.getBoundingClientRect().height < 43.5).map(e => e.textContent)]"); ok(x[0] <= x[1] and len(x) == 2, f'phone {w}: nothing hangs out, a thumb’s height', x); t.shot(f'find-phone-{w}'); t.done(f'phone {w}')

NOTES = lambda b: [{'key': 'n:1', 'kind': 'testimony', 'direct': True, 'bill_id': b['id'], 'bill_number': b['bill_number'], 'title': 'Changes requested: ' + b['bill_number'], 'body': 'Kevin asked for changes\n> Name the fund', 'at': L.after(hours=-3), 'unread': True}, {'key': 'n:2', 'kind': 'deadline', 'direct': True, 'bill_id': b['id'], 'bill_number': b['bill_number'], 'title': 'Testimony due', 'body': '', 'at': L.after(hours=-3), 'unread': True}]
@test
def messages(p):
    """one list of what teammates and the tracker wrote: read, not read, no answer needed (setup-25, testimony-40, home-13)"""
    def one(rec): quiet(rec); rec.data['bill_messages'] = []; rec.data['bill_message_reads'] = []; b = fresh(rec); lead(rec, b, rec.me['id']); m = say(rec, b, 'KV', f'@{rec.me["full_name"].split()[0]} the chair called back', hours=-2); return b, m
    was = fake_supa.RPC.get('my_inbox')
    def inbox(b, rec): bill = rec.data['bill_messages'][0]; row = next(x for x in rec.data['bills'] if x['id'] == bill['bill_id']); return NOTES(row) + [{'key': f"m:{bill['id']}", 'kind': 'message', 'direct': True, 'bill_id': row['id'], 'bill_number': row['bill_number'], 'title': 'Kevin wrote', 'body': bill['body'], 'at': bill['created_at'], 'unread': True}]
    fake_supa.RPC['my_inbox'] = inbox
    try:
        t = Page(p, setup=one, at='#me/messages'); b, m = t.x; pg = t.pg; V = '#v-me-messages'; pg.set_default_timeout(20000); wait(t, "document.querySelectorAll('#v-me-messages .li-r').length === 2"); s = t.text(V); q = t.rec.rpc_calls('my_inbox'); ok(q and all(body(x) == {'p_limit': 300} for x in q), 'messages: the inbox is read as v6 reads it', q)
        ok('Not answered 1' in s and 'the chair called back' in s and 'Name the fund' in s and 'Testimony due' not in s, 'messages: the teammate and the tracker, without the deadline that is a job already', s[:500]); ok(not t.rec.writes and not t.rec.rpc_calls('inbox_mark'), 'messages: looking at the list marks nothing')
        k = f"m:{m['id']}"; marks = lambda t: t.rec.rpc_calls('inbox_mark'); pg.locator(V + ' .li-r .li-go').first.click(); l = writes(t, 1, marks); ok(len(l) == 1 and body(l[0]) == {'p_keys': [k]}, 'opened: read in the inbox, by its key', l); w = t.rec.writes_to('bill_message_reads', 'POST'); w = writes(t, 1, lambda t: t.rec.writes_to('bill_message_reads', 'POST')); x = body(w[0]) if w else {}; x = x[0] if isinstance(x, list) else x; ok(len(w) == 1 and x.get('bill_id') == b['id'] and x.get('advocate_id') == t.rec.me['id'] and x.get('seen_at'), 'opened: and on the bill, as v6 does', x)
        ok('Not answered 1' in t.text(V), 'opened: it stays under Not answered', t.text(V)[:300]); t.shot('message-open')
        pg.click(V + ' [data-do=ms-unread]'); l = writes(t, 1, lambda t: t.rec.rpc_calls('inbox_unmark')); ok(len(l) == 1 and body(l[0]) == {'p_keys': [k]}, 'mark as not read: the opposite call, the same key', l); ok(wait(t, "document.querySelector('header').innerText.trim().endsWith('1')"), 'and the number at the name is back', t.text('header')); wait(t, "!document.querySelector('#v-me-messages .li-side').offsetWidth")
        pg.wait_for_timeout(700); pg.locator(V + ' .li-r .li-go').first.click(); wait(t, "document.querySelector('#v-me-messages [data-do=ms-done]')"); pg.wait_for_timeout(700); pg.click(V + ' [data-do=ms-done]'); w = writes(t, 1, lambda t: t.rec.writes_to('advocates', 'PATCH')); d = body(w[-1])['prefs'].get('msgdone') if w else None; ok(d and list(d) == [b['id']], 'no answer needed: kept in my own settings, beside the others', w); ok(wait(t, "!document.querySelector('#v-me-messages .li-t').innerText.includes('Not answered')"), 'no answer needed: off the pile', t.text(V)[:300])
        n = len(marks(t)); pg.wait_for_timeout(700); pg.click(V + ' .li-foot [data-do=ms-all]'); l = writes(t, n + 1, marks); ok(body(l[-1]) == {'p_keys': ['n:1']}, 'mark all as read: only what is not read and stands there', l[-1]); pg.wait_for_timeout(700); pg.click('#undo [data-do=undo]'); u = writes(t, 2, lambda t: t.rec.rpc_calls('inbox_unmark')); ok(body(u[-1]) == {'p_keys': ['n:1']}, 'mark all as read: Undo is the opposite call', u[-1]); t.done('messages')
        t = Page(p, 390, 844, setup=one, at='#me/messages'); wait(t, "document.querySelectorAll('#v-me-messages .li-r').length === 2"); t.pg.locator(V + ' .li-r .li-go').first.click(); ok(wait(t, "document.querySelector('#leaf:not([hidden]) textarea') && document.querySelector('#leaf').innerText.includes('No answer needed')"), 'phone: a message opens with its answer box', t.text('#leaf')[:200]); t.shot('message-phone'); t.done('messages, phone')
    finally: fake_supa.RPC['my_inbox'] = was

@test
def alerts(p):
    """when to be reminded, all at once, and a test: what v6 sends (setup-9, setup-10, setup-11, testimony-43)"""
    V = '#v-me-alerts'; patch = lambda t: t.rec.writes_to('advocates', 'PATCH')
    def mine(rec): quiet(rec); rec.me.update(prefs={'other': 1}, slack_dm=True)
    t = Page(p, setup=mine, at='#me/alerts'); pg = t.pg; pg.set_default_timeout(20000); pg.wait_for_selector(V + ' [data-remind=before]'); s = t.text(V); ok('cannot be reached' in s and 'only an admin can settle' in s, 'alerts: the rows for a stand-in and for admins', s[:600])
    pg.fill(V + ' [data-remind=before]', '2.5'); pg.keyboard.press('Tab'); w = writes(t, 1, patch); x = body(w[0])['prefs'] if w else {}; ok(len(w) == 1 and x.get('other') == 1 and x['reminders'].get('hours_before') == 2.5 and set(x['reminders']) == {'morning_on', 'morning', 'before_on', 'hours_before', 'after_on', 'after'}, 'hours before: saved whole, the rest of the settings stays', x)
    pg.wait_for_timeout(700); pg.fill(V + ' [data-remind=before]', '50'); pg.keyboard.press('Tab'); ok(wait(t, "/from 0.5 to 48/.test(document.querySelector('#undo').innerText)"), 'hours before: 50 is refused in plain words', t.said()); ok(len(patch(t)) == 1, 'and nothing is saved')
    for i, k in enumerate(('morning', 'before', 'after')): pg.wait_for_timeout(700); pg.click(f'{V} [data-do=remind][data-a={k}]'); w = writes(t, 2 + i, patch)
    x = body(w[-1])['prefs']; ok(x['route']['deadlines'] == [] and not any(x['reminders'][k] for k in ('morning_on', 'before_on', 'after_on')), 'the last reminder off: testimony that is due reminds nobody', x)
    pg.wait_for_timeout(700); pg.click(V + ' [data-do=alerttest][data-a=slack]'); r = writes(t, 1, lambda t: t.rec.rpc_calls('alert_test')); ok(len(r) == 1 and body(r[0]) == {'p_place': 'slack'}, 'a test: as v6 asks for it', r); ok(wait(t, "/on its way/.test(document.querySelector('#undo').innerText)"), 'a test: it says no more than it knows', t.said()); t.done('alerts')
    def helper(rec): plain(rec); quiet(rec)
    t = Page(p, setup=helper, at='#me/alerts'); t.pg.wait_for_selector(V + ' [data-remind=before]'); ok('only an admin can settle' not in t.text(V), 'not an admin: no row for admins', t.text(V)[:400]); t.done('alerts, not an admin')

@test
def yours(p):
    """colours, the keys and their switch, getting started (setup-8, setup-12, setup-28, bills-52, home-38)"""
    patch = lambda t: t.rec.writes_to('advocates', 'PATCH')
    def mine(rec): quiet(rec); rec.me.update(prefs={'other': 1})
    t = Page(p, setup=mine); pg = t.pg; pg.set_default_timeout(20000); ok(not patch(t), 'opening the tracker saves nothing of mine', patch(t)); pg.evaluate("window.__nextup.APP.leaf('colours')"); pg.wait_for_selector('#leaf [data-a=hibiscus]'); pg.wait_for_timeout(500); pg.click('#leaf [data-a=hibiscus]'); w = writes(t, 1, patch); ok(len(w) == 1 and body(w[0]) == {'prefs': {'other': 1, 'palette': 'hibiscus'}}, 'colours: the same setting as in v6, nothing else', w)
    ok(wait(t, "getComputedStyle(document.documentElement).getPropertyValue('--now').trim().toLowerCase() !== '#ef6735'"), 'colours: worn at once'); pg.wait_for_timeout(700); pg.click('#leaf [data-a=hiphi-family]'); ok(wait(t, "getComputedStyle(document.documentElement).getPropertyValue('--now').trim() === '#EF6735'"), 'colours: and back to the usual ones')
    bad = pg.evaluate("""async () => { const { offered, colours, contrast } = await import('/nextup2/me.js'), o = []; for (const p of offered) { const c = colours(p.id); if (!c) continue;
      for (const [a, b] of [['ink', 'now'], ['ink', 'today'], ['ink', 'later'], ['ink', 'far'], ['ink', 'field'], ['ink', 'field-lift'], ['ink', 'shore'], ['on-sea', 'sea'], ['on-leaf', 'leaf'], ['quiet', 'field']]) if (contrast(c[a], c[b]) < 4.5) o.push([p.id, a, b, contrast(c[a], c[b])]); if (contrast(c.ink, '#F4C030') < 4.5 || contrast(c.quiet, '#ffffff') < 4.5) o.push([p.id, 'mate or quiet']); } return [offered.length, o]; }"""); ok(bad[0] > 8 and not bad[1], 'colours: words can be read on each of them', bad); t.done('colours')
    t = Page(p, setup=mine); pg = t.pg; pg.set_default_timeout(20000); pg.keyboard.press('?'); ok(wait(t, "window.__nextup.APP.at.v === 'me/help' && document.activeElement?.dataset?.do === 'keysoff'"), '?: the list of keys, at its switch'); s = t.text('#keys'); ok(all(x in s for x in ('Next Up', 'Find', 'Undo what you just did')), 'keys: each is listed', s)
    pg.wait_for_timeout(500); pg.click('[data-do=keysoff]'); w = writes(t, 1, patch); ok(body(w[0]) == {'prefs': {'other': 1, 'keys': 'off'}}, 'keys: the switch is my own setting', w); wait(t, "document.querySelector('[data-do=keysoff]').getAttribute('aria-checked') === 'false'"); pg.evaluate('document.activeElement.blur()'); pg.keyboard.press('3'); pg.wait_for_timeout(300); ok(pg.evaluate('window.__nextup.APP.at.v') == 'me/help', 'keys: 3 does nothing now'); pg.keyboard.press('ControlOrMeta+k'); ok(wait(t, "document.activeElement === document.querySelector('#find input')"), 'keys: Cmd K still does'); t.done('keys')
    t = Page(p, setup=mine); pg = t.pg; pg.set_default_timeout(20000); pg.evaluate("window.__nextup.APP.leaf('start')"); pg.wait_for_selector('#leaf .hp-step'); w = writes(t, 1, patch); ok(set(body(w[0])['prefs']) == {'other', 'started_at'}, 'getting started: the day it began, once, as in v6', w); wait(t, "true"); pg.wait_for_timeout(700); pg.evaluate("window.__nextup.APP.close(true); window.__nextup.APP.go('bills/issues')"); w = writes(t, 2, patch) if pg.evaluate("window.__nextup.M.season().over") else w; x = body(w[-1])['prefs']; ok('started_at' in x and (len(w) == 1 or x.get('firstrun') == {'issues': 1}), 'getting started: a page that was opened ticks its step', x); t.done('getting started')

@test
def helped(p):
    """help: what the tracker does by itself says how the switches stand, and the old names lead to the new places (setup-29, setup-31, more-15)"""
    t = Practice(p, at='#me/help'); t.pg.click('[data-key="hp:self"]'); t.wait("/Email to supporters/.test(document.querySelector('#v-me-help').innerText)"); s = t.text('#v-me-help'); ok('It is switched off. The tracker sends supporters nothing.' in s and 'public page' not in s, 'by itself: email to supporters is said to be off', s[:900])
    t.pg.wait_for_timeout(400); t.pg.click('[data-key="hp:moved"]'); t.wait("document.querySelector('.hp-moved')"); n = t.pg.evaluate("[...document.querySelectorAll('.hp-moved button')].filter(b => !window.__nextup.APP.verbs[b.dataset.do] || b.dataset.do === 'go' && !window.__nextup.APP.views[b.dataset.a]).map(b => b.textContent)"); ok(not n and 'staff' not in t.pg.evaluate("[...document.querySelectorAll('.hp-moved a')].map(a => a.href).join(' ')"), 'where did it go: every line leads somewhere, none to the old tracker', n)
    a = t.pg.locator('[data-do=asknate]'); ok(a.count() == 1 and 'slack.com' in a.get_attribute('href'), 'ask Nate: opens Slack'); t.done('help'); t = Practice(p, 'NT', at='#me/help'); ok(t.pg.locator('[data-do=asknate]').count() == 0, 'ask Nate: not for Nate'); t.done('help, Nate')
    t = Practice(p, w=1280, h=650); t.pg.click('#me'); t.pg.wait_for_selector('#leaf [data-do="away-open"]'); y = t.pg.evaluate("[...document.querySelectorAll('#leaf [data-a=\"me/messages\"], #leaf [data-do=away-open]')].map(e => e.getBoundingClientRect()).map(r => [r.top, r.bottom])"); ok(y[0][0] < y[1][0] and y[1][1] < 650, 'the name: Messages first, and the button for being away is in sight at 1280 by 650 (setup-18, home-36)', y); t.done('name')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if L.ONLY and k not in L.ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
