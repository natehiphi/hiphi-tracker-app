# Next Up 2, People (R-451): legislators and committees as lists, a page for each, the team, and a talk written down in one panel from everywhere.
# The first half runs on the practice copy; the second on the stand-in database (tests/fake_supa.py): what is sent for a talk is what v6 sends, one row for each legislator with one conversation_id.
#   python3 tests/nextup2_people.py [base] [--only=name] [--shots=folder]
import sys, re, datetime
import nextup2_live as L
from nextup2_live import Page, ok, quiet, lead, by, sync_playwright, fake_supa
BASE = L.BASE; T = {}
def test(f): T[f.__name__] = f; return f
STREET = '1234 Sample Street'      # an address that is nobody's
fake_supa.RPC['address_suggest'] = lambda body, rec: [{'label': f'{STREET}, Hilo', 'lat': 19.7, 'lon': -155.1}] if 'sample' in body['q'].lower() else []
fake_supa.RPC['districts_at'] = lambda body, rec: [{'sd': 1, 'hd': 2}]
fake_supa.RPC.setdefault('address_suggest', None)

A = 'window.__nextup.APP'; M = 'window.__nextup.M'; V = '.view:not([hidden]) '
class Practice(Page):
    """the practice copy, signed in as somebody of its team"""
    def __init__(self, p, w=1440, h=900, who='KR', at=''):
        self.b = p.chromium.launch(); c = self.b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); self.pg = c.new_page(); self.pg.set_default_timeout(20000); self.errs = []
        self.pg.on('pageerror', lambda e: self.errs.append(str(e))); self.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}{at}'); self.pg.wait_for_function("document.documentElement.dataset.ready === '1'")
    def done(self, tag): ok(not self.errs, f'{tag}: no script error', self.errs); self.b.close()
def until(t, js, arg=None):
    """waits for what it needs; false when it does not come"""
    try: t.pg.wait_for_function(js, arg=arg, timeout=30000); return True
    except Exception: return False
def go(t, h, v): t.pg.evaluate('h => new Promise(r => { if (location.hash === h) return r(); addEventListener("hashchange", () => setTimeout(r), { once: true }); location.hash = h; })', h); return until(t, "v => { const e = document.querySelector('#v-' + v); return e && !e.hidden && e.querySelector('h1'); }", v)
def tap(t, el, js, arg=None):
    """a press right after a save is held back by the page on purpose (app.js, unseen): whoever presses again a moment later is heard"""
    for _ in range(8):
        el.click()
        try: t.pg.wait_for_function(js, arg=arg, timeout=3000); return True
        except Exception:
            if not el.count(): break
    return until(t, js, arg)
def writes(t, *m): return [x for x in t.rec.writes_to('legislator_notes') if not m or x['method'] in m]
def wrote(t, n, *m):
    """until so many writes have gone"""
    for _ in range(300):
        if len(writes(t, *m)) >= n: return writes(t, *m)
        t.pg.wait_for_timeout(100)
    return writes(t, *m)
SIDE = "() => { const w = innerWidth; return [...document.querySelectorAll('.view:not([hidden]) *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.right > w + 1 && !e.closest('.u-tops,.sr') && getComputedStyle(e).visibility !== 'hidden'; }).slice(0, 4).map(e => e.className || e.tagName); }"
SMALL = "m => [...document.querySelectorAll('.view:not([hidden]) :is(.btn,.li-chip,.u-chip,.people-find input,.pn-stand,.ln-row,.talk-open)')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.height < m; }).map(e => e.className + Math.round(e.getBoundingClientRect().height)).slice(0, 5)"
def ready(): return "document.querySelector('#leaf:not([hidden]) #talk-said')"
def opened(t, arg=''): t.pg.evaluate(f"a => {A}.leaf('talk', a)", arg); until(t, f'() => !!{ready()}')
def chairs(t): return t.pg.evaluate(f"() => {M}.legs().filter(l => l.chairs).slice(0, 3).map(l => [l.id, l.name])")

# ---------- the practice copy ----------
@test
def lists(p):
    for w, h in ((1440, 900), (1024, 768), (390, 844), (360, 740)):
        t = Practice(p, w, h, at='#legislators'); pg = t.pg; tag = f'legislators {w}'; until(t, "document.querySelector('#v-legislators .li-r')")
        n = pg.evaluate(f"{M}.matters().filter(p => {M}.legislator(p.id)).length"); s = t.text('#v-legislators h1'); ok(s == f'{n} legislators matter to your bills now', f'{tag}: opens on the ones that matter now', s)
        ok(pg.locator('#v-legislators .li-r').count() == n and 'By ' in t.text('#v-legislators .li-r >> nth=0') and re.search('hears|By |ask', t.text('#v-legislators .li-r >> nth=-1')), f'{tag}: whom one asks stands first, with the day, and each says what it is about', [t.text('#v-legislators .li-r >> nth=0'), t.text('#v-legislators .li-r >> nth=-1')])
        ok(not pg.evaluate(SIDE), f'{tag}: nothing hangs out at the side', pg.evaluate(SIDE)); ok(not pg.evaluate(SMALL, 44 if w < 1000 else 32), f'{tag}: a thumb’s height', pg.evaluate(SMALL, 44 if w < 1000 else 32))
        box = pg.locator('#people-q-legislators'); box.fill('chang'); ok(until(t, "document.querySelectorAll('#v-legislators .li-r').length === 1") and 'words=chang' in pg.evaluate('location.hash') and 'who=all' in pg.evaluate('location.hash'), f'{tag}: a name is searched among everybody, and is in the address', pg.evaluate('location.hash')); ok(pg.evaluate("document.activeElement.id") == 'people-q-legislators', f'{tag}: the hand stays in the box')
        box.fill(''); ok(until(t, "n => document.querySelectorAll('#v-legislators .li-r').length === n", n), f'{tag}: emptied, the list is as it was', t.text('#v-legislators h1'))
        box.fill('1234'); box.fill(STREET); ok(until(t, "document.querySelector('#v-legislators .people-sug:not([hidden]) p')") and 'practice copy' in t.text('#v-legislators .people-sug') and '1234' not in pg.evaluate('location.href'), f'{tag}: a street address is not looked up here, and never in the address bar', pg.evaluate('location.href'))
        box.fill('zzzz'); ok(until(t, "/Nobody fits/.test(document.querySelector('#v-legislators .li-t').textContent)"), f'{tag}: nobody fits is said'); pg.locator('#v-legislators .li-none [data-do=li-clear]').click(); ok(until(t, "document.querySelectorAll('#v-legislators .li-r').length > 1") and box.input_value() == '', f'{tag}: and one press shows everybody', box.input_value())
        go(t, '#legislators?who=all&hears=week', 'legislators'); a = pg.evaluate(f"() => {{ const ids = new Set({M}.hearings().filter(h => {M}.dayOf(h.at) < 7 && h.bills.some(n => {M}.bill(n) && {M}.bill(n).position !== 'm')).flatMap(h => h.by.flatMap(c => {M}.committee(c).members))); return ids.size; }}"); s = t.text('#v-legislators h1'); ok(s == f'{a} legislators hear our bills this week', f'{tag}: who hears our bills this week', [a, s])
        go(t, '#committees', 'committees'); s = t.text('#v-committees h1'); ok('committees have a bill of yours' in s and pg.locator('#v-committees .li-r').count() > 0, f'{tag}: committees, yours first', s); ok(not pg.evaluate(SIDE), f'{tag}: committees, nothing hangs out', pg.evaluate(SIDE))
        if w < 1000: ok(pg.evaluate("[...document.querySelectorAll('.view:not([hidden]) .u-tops a')].map(a => a.textContent.trim())") == ['Legislators', 'Committees', 'Team', 'Coalitions'], f'{tag}: the four words are on top, Supporters only for admins'); go(t, '#coalitions', 'coalitions'); ok(until(t, "(() => { const a = document.querySelector('#v-coalitions .u-tops [aria-current], #tops [aria-current]'), r = a && a.getBoundingClientRect(); return r && r.left >= 0 && r.right <= innerWidth + 1; })()"), f'{tag}: and the open one is in sight')
        t.shot(f'people-{w}'); t.done(tag)

@test
def pages(p):
    for w, h in ((1440, 900), (390, 844)):
        t = Practice(p, w, h, at='#legislators'); pg = t.pg; tag = f'page {w}'; until(t, "document.querySelector('#v-legislators .li-r')")
        i = pg.evaluate(f"() => {M}.matters().find(p => p.why.some(x => x.kind === 'ask' && x.job) && !p.why.some(x => x.kind === 'hear')).id"); go(t, f'#legislator/{i}', 'legislator'); s = t.text('#v-legislator'); ok('Yours: ask for' in t.text('#v-legislator .ln-do') and 'need' in t.text('#v-legislator .ln-say'), f'{tag}: a legislator’s page begins with what to do', s[:300])
        for k, want in (('talks', 'Write down a talk'), ('about', 'Committees'), ('bills', 'Where they stand')): go(t, f'#legislator/{i}/{k}', 'legislator'); ok(until(t, "w => document.querySelector('#v-legislator').textContent.includes(w)", want), f'{tag}: {k} has its line'); ok(not pg.evaluate(SIDE), f'{tag}: {k}, nothing hangs out', pg.evaluate(SIDE)); ok(not pg.evaluate(SMALL, 44 if w < 1000 else 32), f'{tag}: {k}, a thumb’s height', pg.evaluate(SMALL, 44 if w < 1000 else 32))
        key = pg.get_attribute('#v-legislator [data-do=pnstand]', 'data-a'); pg.locator('#v-legislator [data-do=pnstand]').first.click(); pg.locator('#v-legislator .pn-five button').nth(1).click(); n, who = key.split('|'); ok(until(t, f"a => ({M}.stance(a[0], a[1]) || {{}}).v === 1", [n, who]) and until(t, "document.querySelector('#v-legislator .pn-add')"), f'{tag}: where they stand is set in two presses')
        tap(t, pg.locator('#v-legislator .pn-add').first, f'() => !!{ready()}'); ok(t.text('#leaf .u-chip[aria-pressed=true] >> nth=0').startswith(pg.evaluate(f"i => {M}.legislator(i).name", who)) and pg.input_value('#talk-about') == f'b:{n}', f'{tag}: what they said opens the talk, about that bill', [t.text('#leaf')[:160], pg.input_value('#talk-about'), n, who]); pg.keyboard.press('Escape'); until(t, "document.querySelector('#leaf').hidden && !location.hash.includes('nobody')"); pg.wait_for_timeout(300)
        t.pg.evaluate("() => { location.hash = '#legislator/nobody'; }"); ok(until(t, "/No legislator here is called/.test(document.querySelector('.view:not([hidden])').textContent)"), f'{tag}: a wrong address is said', t.text('.view:not([hidden])')[:200])
        c = pg.evaluate(f"() => {M}.hearings().find(h => h.bills.some(n => {M}.bill(n).position !== 'm')).by[0]"); go(t, f'#committee/{c}', 'committee'); s = t.text('#v-committee'); ok(pg.evaluate(f"c => {M}.committee(c).full", c) in s and 'Hears' in t.text('#v-committee .ln-say') and 'members' in s and 'Our bills there' in s, f'{tag}: a committee’s page', s[:300]); ok(not pg.evaluate(SIDE), f'{tag}: committee, nothing hangs out', pg.evaluate(SIDE)); t.shot(f'committee-{w}')
        go(t, '#team', 'team'); r = pg.evaluate(f"() => {M}.working().filter(b => b.leads.includes({M}.me())).length"); ok(f'Leads {r} bill' in t.text('#v-team .people-team li'), f'{tag}: the team, and who leads what', t.text('#v-team')[:200]); ok(not pg.evaluate(SIDE), f'{tag}: team, nothing hangs out', pg.evaluate(SIDE))
        pg.locator('#v-team .people-team li:first-child [data-do=to]').first.click(); ok(until(t, f"n => {A}.view === 'bills' && location.hash.includes('lead=')", r), f'{tag}: a press shows the bills they lead', pg.evaluate('location.hash')); t.done(tag)

@test
def talk_from_everywhere(p):
    """the panel never says by itself who it was; the button beside somebody's number brings them; typed words are kept"""
    for w, h in ((1280, 720), (390, 844)):
        t = Practice(p, w, h); pg = t.pg; tag = f'talk {w}'; n = pg.evaluate(f"() => {M}.bills().find(b => {M}.isLead(b) && {M}.stands(b) === 'needs' && {M}.chairsOf(b).length).number")
        opened(t, f'bill:{n}'); ok(not pg.locator('#leaf [data-do=talk-who][aria-pressed=true]').count() and ', chair' in t.text('#leaf .talk-offers'), f'{tag}: the chair is offered and not chosen', t.text('#leaf')[:200])
        pg.locator('#leaf [data-do=talk-save]').click(); ok(pg.locator('#leaf .u-miss:visible').count() == 1 and 'who it was' in t.text('#leaf [data-talk=who]'), f'{tag}: without a name nothing is saved, and it says so')
        pg.locator('#leaf .talk-offers button').first.click(); until(t, "document.querySelector('#leaf [data-do=talk-answer]')"); ok('Did' in t.text('#leaf') and 'answer about a hearing' in t.text('#leaf'), f'{tag}: with the chair of a bill that needs a hearing it asks what came of it'); pg.fill('#talk-said', 'Sample words of a talk'); ok(pg.evaluate("(() => { const r = document.querySelector('#leaf').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && [...document.querySelectorAll('#leaf .talk *')].every(e => e.getBoundingClientRect().right <= innerWidth); })()"), f'{tag}: it stays inside the screen')
        pg.keyboard.press('Escape'); until(t, "document.querySelector('#leaf').hidden"); opened(t, f'bill:{n}'); ok(pg.input_value('#talk-said') == 'Sample words of a talk' and pg.locator('#leaf [data-do=talk-who][aria-pressed=true]').count() == 1, f'{tag}: closed and opened again, the words and the name are there')
        pg.locator('#leaf [data-do=talk-save]').click(); until(t, "document.querySelector('#leaf .talk-four')"); ok('stand on ' + n in t.text('#leaf'), f'{tag}: then one question, where they stand', t.text('#leaf')[:200]); ok(tap(t, pg.locator('#leaf .talk-four button').nth(1), "document.querySelector('#leaf').hidden") and pg.evaluate(f"n => ({M}.stance(n, {M}.notesAbout(t => t.bill === n)[0].leg) || {{}}).v", n) == 1, f'{tag}: one press answers it, and the panel closes', [t.text('#leaf')[:200], pg.evaluate(f"n => {M}.notesAbout(t => t.bill === n).map(t => [t.leg, t.said, ({M}.stance(n, t.leg) || {{}}).v])", n)])
        x = pg.evaluate(f"() => {{ const h = {M}.hearings().find(h => h.bills.length === 1); return [h.id, h.bills[0], {M}.committee(h.by[0]).chairId]; }}"); pg.evaluate(f"i => {A}.to(`#hearing/${{i}}/decides`)", x[0]); pg.locator('#v-hearing [data-do=talkto]').first.click(); until(t, f'() => !!{ready()}'); ok(pg.input_value('#talk-about') == f'b:{x[1]}' and pg.locator(f'#leaf [data-do=talk-who][data-a="{x[2]}"][aria-pressed=true]').count() == 1, f'{tag}: beside a hearing it is about the bill heard there, with its chair')
        t.done(tag)

# ---------- what is sent ----------
def calm(rec): quiet(rec); rec.data['legislator_notes'] = []; b = L.fresh(rec); lead(rec, b, rec.me['id']); return b
DAY = '2026-03-16'
@test
def talk_sends(p):
    t = Page(p, setup=calm, march=True); b = t.x; pg = t.pg; n = re.sub(r'(\D+)(\d+)', r'\1 \2', b['bill_number']); c = chairs(t); opened(t, f'leg:{c[0][0]}'); pg.locator('#leaf [data-do=talk-more]').click(); pg.fill('#talk-find', c[1][1].split()[-1]); pg.locator(f'#leaf .talk-offers [data-a="{c[1][0]}"]').click()
    pg.fill('#talk-said', 'They want the numbers first'); pg.select_option('#talk-about', f'b:{n}'); pg.locator('#leaf [data-do=talk-save]').click(); w = wrote(t, 2, 'POST'); body = [x['body'] for x in w]
    ok(sorted(str(x['legislator_id']) for x in body) == sorted(x[0] for x in c[:2]) and len({x['conversation_id'] for x in body}) == 1 and body[0]['conversation_id'], 'sends: a row for each of them, one conversation', body)
    ok(all(x['bill_id'] == b['id'] and x['body'] == 'They want the numbers first' and x['advocate_id'] == t.rec.me['id'] and x['met_on'] == DAY and not x.get('issue_id') and not x.get('answer') for x in body), 'sends: bill, words, who wrote it and the day, as v6 does', body)
    until(t, "document.querySelector('#leaf .talk-four')"); pg.locator('#undo [data-do=undo]').click(); w = wrote(t, 2, 'DELETE'); ok(len(w) == 2 and not t.rec.data['legislator_notes'], 'sends: Undo takes both rows off', t.said()); t.done('sends')
    # about an issue, yesterday, with a teammate; and about neither
    t = Page(p, setup=calm, march=True); pg = t.pg; c = chairs(t); i = pg.evaluate(f"() => {{ const n = {M}.issueNames()[0]; return [{M}.slug(n), n]; }}"); opened(t, f'issue:{i[0]}'); ok(pg.evaluate("document.querySelector('#talk-about').selectedOptions[0].text") == i[1], 'issue: the panel is about it', i); pg.fill('#talk-find', c[2][1].split()[-1]); pg.locator(f'#leaf .talk-offers [data-a="{c[2][0]}"]').click(); pg.fill('#talk-said', 'About the issue')
    pg.locator('#leaf [data-do=talk-day]').nth(1).click(); more = pg.locator('#leaf [data-do=talk-team]').count()
    if more: pg.locator('#leaf [data-do=talk-team]').click(); pg.locator('#leaf [data-do=talk-in]').nth(1).click()
    pg.locator('#leaf [data-do=talk-save]').click(); w = wrote(t, 1, 'POST'); x = w[0]['body'] if w else {}; ok(bool(x.get('issue_id')) and not x.get('bill_id') and x.get('met_on') == '2026-03-15' and (not more or len(x.get('talked_with') or []) == 2), 'issue: its id, no bill, the day before, and who was there', x); ok(until(t, "document.querySelector('#leaf').hidden"), 'issue: no question about a bill after it'); t.done('issue')

@test
def talk_promise(p):
    """a bill before two chairs: the yes of one is written on that chair only, with its committee; an ask closes the to-do somebody had for it"""
    def joint(rec): quiet(rec); b = next(b for b in rec.data['bills'] if b['bill_number'] == 'HB756'); lead(rec, b, rec.me['id']); rec.data['legislator_notes'] = []; return b, [next(m['legislator_id'] for m in rec.data['committee_members'] if m['committee'] == k and m['role'] == 'chair') for k in ('CPN', 'HHS')]
    for which, both in (('will_schedule', False), ('asked', True)):
        t = Page(p, setup=joint, march=True); pg = t.pg; b, c = t.x; opened(t, f'leg:{c[0]}' + (f',{c[1]}' if both else '') + '|bill:HB 756'); pg.locator(f'#leaf [data-do=talk-answer][data-a={which}]').click(); pg.locator('#leaf [data-do=talk-save]').click(); w = [x['body'] for x in wrote(t, 2 if both else 1, 'POST')]
        ok(sorted(str(x['legislator_id']) for x in w) == sorted(map(str, c if both else c[:1])) and all(x.get('answer') == which and x['bill_id'] == b['id'] and x.get('committee') and x['body'] for x in w), f'promise: {which} goes to whoever was asked, with our own sentence when nothing was typed', w)
        until(t, "document.querySelector('#leaf .talk-four')"); said = pg.evaluate(f"c => c.map(i => {M}.wordOf({M}.bill('HB 756'), String(i)) || '')", c); ok(said == ([which, which] if both else [which, '']), f'promise: {which} is known of that chair only', said); t.done(f'promise {which}')

@test
def talk_halves(p):
    """the second row is refused: the first is taken back, it is said, and what was typed is still there"""
    t = Page(p, setup=calm, march=True); pg = t.pg; c = chairs(t); seen = []
    def second(r):
        if r.request.method == 'POST': seen.append(1)
        return r.fulfill(status=500, content_type='application/json', body='{"message":"no answer"}') if r.request.method == 'POST' and len(seen) == 2 else r.fallback()
    pg.route('**/rest/v1/legislator_notes*', second); opened(t, f'leg:{c[0][0]},{c[1][0]}'); pg.fill('#talk-said', 'Half of it'); pg.locator('#leaf [data-do=talk-save]').click(); w = wrote(t, 1, 'DELETE')
    ok(len(w) == 1 and not t.rec.data['legislator_notes'] and until(t, "document.querySelector('#undo') && !document.querySelector('#undo').hidden"), 'halves: the row that went through is taken back', t.said()); ok(pg.input_value('#talk-said') == 'Half of it' and 'written down' not in t.said(), 'halves: the words are still in the box', t.said()); t.done('halves', allow=('500', 'no answer'))

@test
def talk_changes(p):
    def two(rec):
        b = calm(rec); l = [x for x in rec.data['legislators'] if x.get('active') is not False][:2]
        rec.data['legislator_notes'] = [{'id': f'00000000-0000-4000-8000-00000000000{i}', 'legislator_id': x['id'], 'bill_id': None, 'advocate_id': rec.me['id'], 'body': 'First words', 'issue_id': None, 'met_on': '2026-03-12', 'conversation_id': 'c0000000-0000-4000-8000-000000000001', 'created_at': '2026-03-12T20:00:00Z', 'edited_at': None, 'talked_with': [], 'promised_on': None, 'answer': None, 'committee': None} for i, x in enumerate(l)]; return l
    t = Page(p, setup=two, march=True); pg = t.pg; l = t.x; i = str(l[0]['id']); go(t, f'#legislator/{i}/talks', 'legislator'); ok(until(t, "/First words/.test(document.querySelector('#v-legislator').textContent)") and 'there too' in t.text('#v-legislator'), 'change: the talk is read, and who else was there', t.text('#v-legislator')[-300:])
    pg.locator('#v-legislator .talk-open').first.click(); until(t, f'() => !!{ready()}'); pg.fill('#talk-said', 'Better words'); pg.locator('#leaf [data-do=talk-save]').click(); w = wrote(t, 2, 'PATCH'); ok(len(w) == 2 and {x['body'] for x in t.rec.data['legislator_notes']} == {'Better words'} and all(set(x['body']) <= {'body', 'met_on', 'bill_id', 'issue_id', 'talked_with'} for x in w), 'change: every row of the talk is corrected', w)
    until(t, "/is changed/.test(document.querySelector('#undo').textContent)"); pg.locator('#undo [data-do=undo]').click(); w = wrote(t, 4, 'PATCH'); ok({x['body'] for x in t.rec.data['legislator_notes']} == {'First words'}, 'change: Undo brings the first words back', w)
    # removed: gone here at once, from the tracker after the time to undo
    def gone(): tap(t, pg.locator('#v-legislator .talk-open').first, f'() => !!{ready()}'); return tap(t, pg.locator('#leaf [data-do=talk-gone]'), "!/First words/.test(document.querySelector('#v-legislator').textContent)")
    until(t, "/First words/.test(document.querySelector('#v-legislator').textContent)"); ok(gone() and not writes(t, 'DELETE'), 'remove: off the page at once, and nothing sent yet'); pg.locator('#undo [data-do=undo]').click(); ok(until(t, "/First words/.test(document.querySelector('#v-legislator').textContent)"), 'remove: Undo has it back'); pg.clock.fast_forward(20000); pg.wait_for_timeout(300); ok(not writes(t, 'DELETE'), 'remove: and nothing was ever sent', writes(t, 'DELETE'))
    ok(gone(), 'remove: again'); pg.clock.fast_forward(20000); w = wrote(t, 2, 'DELETE'); ok(len(w) == 2 and not t.rec.data['legislator_notes'], 'remove: then both rows go', w); t.done('change')
    t = Page(p, setup=two, march=True); pg = t.pg; go(t, f'#legislator/{i}/talks', 'legislator'); until(t, "/First words/.test(document.querySelector('#v-legislator').textContent)"); pg.route('**/rest/v1/legislator_notes*', lambda r: r.fulfill(status=500, content_type='application/json', body='{"message":"no answer"}') if r.request.method == 'DELETE' else r.fallback()); gone(); pg.clock.fast_forward(20000); ok(until(t, "/First words/.test(document.querySelector('#v-legislator').textContent)") and until(t, "/It is back/.test(document.querySelector('#undo').textContent)"), 'remove: refused, it is back and it is said', t.said()); t.done('remove refused', allow=('500', 'no answer'))

@test
def last_talk(p):
    def some(rec): b = calm(rec); l = [x for x in rec.data['legislators'] if x.get('active') is not False]; rec.data['legislator_notes'] = [{'id': '00000000-0000-4000-8000-000000000009', 'legislator_id': l[0]['id'], 'bill_id': None, 'advocate_id': by(rec, 'KV')['id'], 'body': 'x', 'issue_id': None, 'met_on': '2026-03-10', 'conversation_id': None, 'created_at': '2026-03-14T20:00:00Z', 'edited_at': None, 'talked_with': [], 'promised_on': None, 'answer': None, 'committee': None}]; return str(l[0]['id'])
    t = Page(p, setup=some, march=True, at='#legislators?who=all'); r = f'#v-legislators .li-r[data-key="{t.x}"]'; ok(until(t, "s => /Tue 10 March, Kevin/.test(document.querySelector(s)?.textContent || '')", r), 'last talk: the day of the talk and who had it', t.text(r)); ok('None yet' in t.text('#v-legislators .li-t'), 'last talk: the others have none yet')
    go(t, '#legislators?who=all&talk=none', 'legislators'); ok(until(t, "s => !document.querySelector(s) && document.querySelectorAll('#v-legislators .li-r').length > 5", r), 'last talk: whom nobody has talked with'); t.done('last talk')
    t = Page(p, setup=some, march=True, at='#legislators?who=all', before=lambda pg: pg.route(re.compile(r'legislator_notes\?select=id(%2C|,)legislator_id(%2C|,)advocate_id(%2C|,)met_on'), lambda r: r.fulfill(status=500, content_type='application/json', body='{"message":"no answer"}'))); ok(until(t, "/could not be loaded/.test(document.querySelector('#v-legislators').textContent)") and 'None yet' not in t.text('#v-legislators .li-t'), 'last talk: not loaded is never called none', t.text('#v-legislators')[:300]); t.done('last talk lost', allow=('500', 'no answer'))

@test
def address(p):
    t = Page(p, setup=calm, march=True, at='#legislators'); pg = t.pg; until(t, "document.querySelector('#people-q-legislators')"); want = pg.evaluate(f"() => {M}.legs().filter(l => l.chamber === 'Senate' && String(l.district) === '1' || l.chamber === 'House' && String(l.district) === '2').map(l => l.name).sort()")
    pg.locator('#people-q-legislators').press_sequentially(STREET, delay=30); ok(until(t, "document.querySelector('#v-legislators .people-sug [data-do=people-home]')"), 'address: it is offered'); pg.locator('#v-legislators [data-do=people-home]').first.click(); until(t, "document.querySelector('#v-legislators .people-sug [data-do=to]')"); s = t.text('#v-legislators .people-sug'); ok(len(want) == 2 and all(x in s for x in want) and 'Senate district 1, House district 2' in s, 'address: the two who serve it, with their districts', [want, s])
    ok('1234' not in pg.evaluate('location.href') and '1234' not in pg.evaluate("JSON.stringify([{...localStorage}, {...sessionStorage}, history.state])"), 'address: not in the address bar and kept nowhere'); ok(not t.rec.writes, 'address: nothing is written', t.rec.writes[:2]); pg.locator('#v-legislators .people-sug [data-do=to]').first.click(); until(t, f"{A}.view === 'legislator'"); go(t, '#legislators', 'legislators'); ok(pg.input_value('#people-q-legislators') == '' and not pg.locator('#v-legislators .people-sug:visible').count(), 'address: forgotten when the page is left', pg.input_value('#people-q-legislators')); t.done('address')

@test
def january(p):
    def none(rec): calm(rec); rec.data['committee_members'] = []
    t = Page(p, setup=none, at='#legislators'); ok(until(t, "/not posted yet/.test(document.querySelector('#v-legislators').textContent)"), 'january: committees are not posted yet, said once', t.text('#v-legislators')[-200:]); go(t, '#committees', 'committees'); ok('not posted yet' in t.text('#v-committees'), 'january: on the committees too'); go(t, f"#legislator/{t.pg.evaluate(M + '.legs()[0].id')}/about", 'legislator'); ok('not posted yet' in t.text('#v-legislator'), 'january: and on a legislator’s page'); t.done('january')

if __name__ == '__main__':
    with sync_playwright() as p:
        for n, f in T.items():
            if not L.ONLY or n == L.ONLY: f(p)
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
