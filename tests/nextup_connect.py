# Next Up LIVE (R-438): what migrations 213 to 217 made room for is kept by the tracker and read back. The live code path (no ?demo) against the fake Supabase.
# For each of the five (several leads, who has testimony, which bills alerts are for, notes, the day a chair promised): saved and still there after a reload, a save that fails,
# somebody else first, and Undo. set_letter_holder answers here as migration 214 wrote it (tests/fake_supa.py). No request reaches a real host.
#   python3 tests/nextup_connect.py [base] [--only=name,name]     base defaults to http://127.0.0.1:8833
import sys, pathlib, datetime
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import nextup_live as L
from nextup_live import sync_playwright, Page, ok, quiet, lead, by, fresh, hearing, draft, after, key, plain, res, ONLY, ISO, MARCH
T = {}
def test(f): T[f.__name__] = f; return f
REST = '**/rest/v1/'

class P(Page):
    """a page of the real path, with a few short ways to get about"""
    def __init__(self, p, setup, **k):
        super().__init__(p, setup=setup, **k); self.pg.context.route('https://docs.google.com/**', lambda r: r.fulfill(status=200, body='a doc'))
    def said(self):
        """the line that says what was done: at the foot, or in the page where a job was"""
        return self.js("() => { const u = document.querySelector('#undo:not([hidden])') || [...document.querySelectorAll('#v-next-up [data-do=undo]')].find(x => x.offsetParent); return u ? (u.id === 'undo' ? u : u.parentElement).innerText.replace(/\\s+/g, ' ') : ''; }")
    def js(self, s, *a): return self.pg.evaluate(s, *a)
    def leaf(self, b): self.js("n => window.__nextup.APP.leaf('bill', n)", key(b)); self.pg.wait_for_timeout(500)
    def person(self, id): self.js("id => window.__nextup.APP.open ? window.__nextup.APP.open('legislator', id) : 0", id); self.pg.wait_for_timeout(700)
    def reload(self): self.pg.reload(timeout=20000); self.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000); self.pg.wait_for_timeout(500)
    def leads(self, b): return sorted(a['advocate_id'] for a in self.rec.data['bill_assignments'] if a['bill_id'] == b['id'])
    def seen_leads(self, b): return sorted(self.js("n => window.__nextup.M.bill(n).leadIds", key(b)))
    def jobs(self): return self.js("() => window.__nextup.M.mine(window.__nextup.M.me()).map(j => j.bill + ' ' + j.kind)")
    def holds(self): return [x['body'] for x in self.rec.rpc_calls('set_letter_holder')]
    def breaks(self, what, method, status=500):
        """the next answers to this are a failure, until mended"""
        def h(r): return r.fulfill(status=status, content_type='application/json', headers={'access-control-allow-origin': '*'}, body='{"message":"no answer"}') if r.request.method == method else r.fallback()
        self._h = (REST + what, h); self.pg.route(*self._h)
    def mend(self): self.pg.unroute(self._h[0])

# ---------- several leads (213) ----------
def two(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); hearing(rec, b); return b
def pick(t, name): t.pg.locator('#leaf .p-pick [data-do=togglelead]', has_text=name).first.click(); t.pg.wait_for_timeout(1000)
def second(t): t.press('#leaf [data-key=lead]', 400); t.press('#leaf .p-second', 400)
@test
def leads_together(p):
    t = P(p, two); b = t.x; kv, pt, me = by(t.rec, 'KV')['id'], by(t.rec, 'PH')['id'], t.rec.me['id']; t.leaf(b); second(t); pick(t, 'You')
    w = t.rec.writes_to('bill_assignments'); ok(len(w) == 1 and w[0]['method'] == 'POST' and me in str(w[0]['body']) and kv not in str(w[0]['body']), 'leads: joining writes only the new name', w); ok(t.leads(b) == sorted([kv, me]), 'leads: the tracker has both', t.leads(b)); ok('too' in t.said(), 'leads: the line says it', t.said())
    t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(t.leads(b) == [kv], 'leads: Undo takes only that one off', [t.leads(b), t.said()])
    t.leaf(b); 
    if not t.pg.locator('#leaf .p-second').count(): t.press('#leaf [data-key=lead]', 400)
    if t.pg.locator('#leaf .p-second[aria-pressed=false]').count(): t.press('#leaf .p-second', 400)
    pick(t, 'Patti'); t.reload(); ok(t.seen_leads(b) == sorted([kv, pt]), 'leads: both are there after a reload', t.seen_leads(b)); t.leaf(b); ok('Kevin and Patti' in t.text('#leaf') or 'Patti and Kevin' in t.text('#leaf'), 'leads: and the bill names both', t.text('#leaf')[:300]); t.done('leads')
@test
def lead_swapped(p):
    t = P(p, two); b = t.x; kv, pt = by(t.rec, 'KV')['id'], by(t.rec, 'PH')['id']; t.leaf(b); t.press('#leaf [data-key=lead]', 400); pick(t, 'Patti')
    w = [x['method'] for x in t.rec.writes_to('bill_assignments')]; ok(w == ['POST', 'DELETE'] and t.leads(b) == [pt], 'swap: the new lead is written first, then the old one is taken off', [w, t.leads(b)]); ok('not Kevin' in t.said(), 'swap: the line says who does not lead it now', t.said()); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(t.leads(b) == [kv], 'swap: Undo puts it back', t.leads(b)); t.done('swap')
@test
def lead_save_fails(p):
    t = P(p, two); b = t.x; kv, pt = by(t.rec, 'KV')['id'], by(t.rec, 'PH')['id']; t.leaf(b); t.press('#leaf [data-key=lead]', 400); t.breaks('bill_assignments*', 'POST'); pick(t, 'Patti'); ok(t.leads(b) == [kv] and t.seen_leads(b) == [kv] and t.said() and 'Patti leads' not in t.said(), 'lead fails: nothing changed, and it is said', [t.said(), t.seen_leads(b)]); t.mend(); print('   ', t.said())
    t.breaks('bill_assignments*', 'DELETE'); t.leaf(b)
    if not t.pg.locator('#leaf .p-pick').count(): t.press('#leaf [data-key=lead]', 400)
    pick(t, 'Patti'); ok(t.leads(b) == sorted([kv, pt]) and 'could not be taken off' in t.said(), 'lead half saved: the line says what is so now', [t.said(), t.leads(b)]); print('   ', t.said()); ok(t.seen_leads(b) == sorted([kv, pt]), 'lead half saved: and the page shows both', t.seen_leads(b)); t.mend(); t.done('lead fails', ('500', 'no answer'))
@test
def lead_somebody_first(p):
    t = P(p, two); b = t.x; kv, pt, me = by(t.rec, 'KV')['id'], by(t.rec, 'PH')['id'], t.rec.me['id']; t.leaf(b); second(t); t.rec.data['bill_assignments'].append({'bill_id': b['id'], 'advocate_id': pt}); pick(t, 'You')
    ok(t.leads(b) == sorted([kv, pt]) and 'Patti joined as a lead a moment ago. Nothing was changed' in t.said(), 'lead first: somebody joined meanwhile, and nothing is written over', [t.said(), t.leads(b)]); ok(t.seen_leads(b) == sorted([kv, pt]), 'lead first: the page shows who leads it now', t.seen_leads(b))
    t.leaf(b)
    if not t.pg.locator('#leaf .p-pick').count(): t.press('#leaf [data-key=lead]', 400)
    pick(t, 'You'); ok(len(t.leads(b)) == 3, 'lead first: pressed again, all three lead it', [t.leads(b), t.said()]); lead(t.rec, b, kv, me); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(t.leads(b) == sorted([kv, me]) and 'not taken back' in t.said(), 'lead first: Undo leaves what somebody changed since', [t.said(), t.leads(b)]); print('   ', t.said()); t.done('lead first')
@test
def bill_handed_over(p):
    """testimony that has no Google Doc yet goes with its bill: of two leads, only the one who hands it over makes room"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id'], by(rec, 'KV')['id']); hearing(rec, b, days=2); return b
    t = P(p, setup); b = t.x; ok('Hand over the bill' in t.text(), 'hand over: the button says it is the bill', t.text()[:400]); t.pg.locator('#v-next-up .open [data-do=nx-give]').click(); t.pg.wait_for_timeout(400); t.pg.locator('#v-next-up .open [data-do=give]', has_text='Patti').first.click(); t.pg.wait_for_timeout(1300)
    ok(t.leads(b) == sorted([by(t.rec, 'KV')['id'], by(t.rec, 'PH')['id']]), 'hand over: Patti leads it with Kevin now', [t.leads(b), t.said()]); print('   ', t.said()); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(t.leads(b) == sorted([by(t.rec, 'KV')['id'], t.rec.me['id']]), 'hand over: Undo', t.leads(b)); t.done('hand over')

# ---------- who has testimony (214) ----------
def shared(rec, **k): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id'], by(rec, 'KV')['id']); return b, draft(rec, b, hearing(rec, b, days=2), **k)
def write(t):
    """press the link that opens the Google Doc, in its own tab"""
    with t.pg.context.expect_page() as n: t.pg.locator('#v-next-up .open .acts a.btn.main').first.click()
    n.value.close(); t.pg.wait_for_timeout(1100)
@test
def begun_is_mine(p):
    t = P(p, shared); b, d = t.x; me, kv = t.rec.me['id'], by(t.rec, 'KV')['id']; ok('Kevin can do it too. Whoever opens it first has it' in t.text(), 'begin: it is for both leads, and says what opening it does', t.text()[:500]); write(t)
    ok(t.holds() == [{'p_draft': d['id'], 'p_to': me, 'p_expect': None}], 'begin: opening the Google Doc says who has it', t.holds()); ok('can do it too' not in t.text() and 'is with you now' in t.said(), 'begin: and it is mine', [t.said(), t.text()[:300]]); write(t); ok(len(t.holds()) == 1, 'begin: opened again, nothing more is written', t.holds())
    t.reload(); ok('Fix it' in t.text() or 'Write' in t.text(), 'begin: still on my list', t.text()[:200]); ok('can do it too' not in t.text(), 'begin: still mine alone after a reload', t.text()[:300])
    t.done('begin')
@test
def begun_undone(p):
    t = P(p, shared); b, d = t.x
    with t.pg.context.expect_page() as n: t.pg.locator('#v-next-up .open a.k-open').click()      # the other link to the same Google Doc
    n.value.close(); t.pg.wait_for_timeout(1100); ok(d['held_by'] == t.rec.me['id'], 'begin: “Write it in Google Docs” says so too', t.holds()); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(d['held_by'] is None and 'Kevin can do it too' in t.text(), 'begin: Undo lets it go, for both leads again', [t.holds(), t.said()]); t.done('begin undone')
@test
def begun_by_somebody_first(p):
    t = P(p, shared); b, d = t.x; kv = by(t.rec, 'KV')['id']; d.update(held_by=kv, held_at=after(minutes=-2)); write(t); ok(not t.holds() and 'Kevin has this testimony, since' in t.said() and 'Nothing was changed' in t.said(), 'first: Kevin began it before the page knew, and the line names Kevin', [t.said(), t.holds()]); print('   ', t.said()); ok(d['held_by'] == kv and not [j for j in t.jobs() if j.startswith(key(b))], 'first: it is not on my list any more', t.jobs()); t.done('first')
@test
def begun_at_the_same_moment(p):
    """both press at once: the page's own look came before, so it is the database that refuses"""
    t = P(p, shared); b, d = t.x; kv = by(t.rec, 'KV')['id']; real = L.fake_supa.RPC['set_letter_holder']
    def late(body, rec): d.update(held_by=kv, held_at=after(seconds=-1)); return real(body, rec)
    L.fake_supa.RPC['set_letter_holder'] = late
    try: write(t)
    finally: L.fake_supa.RPC['set_letter_holder'] = real
    ok(d['held_by'] == kv and 'Kevin has this testimony' in t.said() and 'Nothing was changed' in t.said(), 'same moment: the refusal of the database is said, with the name', t.said()); print('   ', t.said()); ok(not [j for j in t.jobs() if j.startswith(key(b))], 'same moment: the page shows it is with Kevin', t.jobs()); t.done('same moment', ('400',))
@test
def begin_fails(p):
    t = P(p, shared); b, d = t.x; t.breaks('rpc/set_letter_holder*', 'POST'); write(t); ok(not d.get('held_by') and 'Kevin can do it too' in t.text() and t.said() and 'with you now' not in t.said(), 'begin fails: said, and it is still with both', [t.said(), t.text()[:200]]); print('   ', t.said()); t.done('begin fails', ('500', 'no answer'))
@test
def work_goes_away(p):
    """Nate, 26 Dec: say when work goes away. One line, once: a teammate has your testimony, its hearing is called off, its bill is put on hold. Not what you handed over yourself"""
    def on(pg):
        pg.context.route('**/nextup/soon.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body='export const soon = { path: false, order: false, since: true, hearing: false };'))
        # a visit four hours later: written before the page's own code reads it, after the old page has said its goodbye
        pg.add_init_script("if (sessionStorage.getItem('later')) { sessionStorage.removeItem('later'); for (const k of Object.keys(localStorage)) if (k.startsWith('nextup:since:')) { const v = JSON.parse(localStorage.getItem(k)); v.seen -= 4 * 36e5; localStorage.setItem(k, JSON.stringify(v)); } }")
    def later(t): t.js("() => sessionStorage.setItem('later', '1')"); t.reload(); t.pg.wait_for_timeout(600)
    def news(t): t.js("() => window.__nextup.APP.leaf('since')"); t.pg.wait_for_timeout(600); return t.text('#leaf')
    t = P(p, shared, before=on); b, d = t.x; d.update(held_by=None); d.update(held_by=by(t.rec, 'KV')['id'], held_at=after(seconds=-1)); later(t); s = news(t); box = t.text('.nx-since')
    ok('Now with Kevin' in s and 'testimony, which was yours to write' in s and 'Kevin' in box, 'taken over: who and what, on Next Up and in the list', [box, s[:400]]); ok(s.count('Now with Kevin') == 1, 'and on one line', s[:400]); later(t); ok('Now with Kevin' not in news(t), 'told once', t.text('#leaf')[:300]); t.done('taken over')
    def holder(rec): b = fresh(rec); quiet(rec); lead(rec, b, by(rec, 'KV')['id']); h = hearing(rec, b, days=4); return b, h, draft(rec, b, h, held_by=rec.me['id'], held_at=after(hours=-2))
    t = P(p, holder, before=on); b, h, d = t.x; h['status'] = 'cancelled'; later(t); s = news(t)
    ok('Hearing called off' in s and 'You had testimony to write for it' in s and s.count('Hearing called off') == 1, 'called off: said to whoever had the testimony, though they do not lead the bill', s[:400]); later(t); ok('You had testimony' not in news(t), 'called off: once', t.text('#leaf')[:300]); t.done('called off')
    t = P(p, shared, before=on); b, d = t.x; t.pg.locator('#v-next-up .open [data-do=nx-give]').click(); t.pg.wait_for_timeout(400); t.pg.locator('#v-next-up .open [data-do=give]', has_text='Patti').first.click(); t.pg.wait_for_timeout(1300); later(t); s = news(t)
    ok(d['held_by'] == by(t.rec, 'PH')['id'] and 'Now with' not in s and 'your testimony' not in t.text('.nx-since'), 'given by me: not told to me as news', s[:300]); t.done('given')
    def held(rec): b, d = shared(rec); return b, d, next(h for h in rec.data['hearings'] if h['id'] == d['hearing_id'])
    t = P(p, held, before=on); b, d, h = t.x; h.update(scheduled_at=after(hours=-20), testimony_deadline=after(hours=-44)); t.rec.data['activity_log'].append({'id': 990001, 'bill_id': b['id'], 'title': 'The committee on HLT recommend that the measure be deferred.', 'occurred_at': after(hours=-19), 'source': 'capitol'}); later(t); s = news(t)
    ok('On hold' in s and 'You had work on it, and there is nothing more to do now' in s and s.count('On hold') == 1, 'put on hold: said on the line that says so', s[:400]); t.done('on hold')
@test
def given_to_a_person(p):
    t = P(p, shared); b, d = t.x; pt = by(t.rec, 'PH')['id']; t.pg.locator('#v-next-up .open [data-do=nx-give]').click(); t.pg.wait_for_timeout(400); t.pg.locator('#v-next-up .open [data-do=give]', has_text='Patti').first.click(); t.pg.wait_for_timeout(1300)
    ok(d['held_by'] == pt and not t.rec.writes_to('bill_assignments') and 'given to Patti' in t.said(), 'give: the testimony is with Patti, and the bill keeps its leads', [t.said(), t.holds()]); print('   ', t.said()); ok(not [j for j in t.jobs() if j.startswith(key(b))], 'give: off my list', t.jobs()); t.reload(); t.leaf(b); ok('Patti' in t.text('#leaf .p-move'), 'give: the bill says who has it, after a reload', t.text('#leaf .p-move')); t.done('give')
    t = P(p, shared); b, d = t.x; t.pg.locator('#v-next-up .open [data-do=nx-give]').click(); t.pg.wait_for_timeout(400); t.pg.locator('#v-next-up .open [data-do=give]', has_text='Patti').first.click(); t.pg.wait_for_timeout(1300); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(d['held_by'] is None and [j for j in t.jobs() if j.startswith(key(b))], 'give: Undo', [t.holds(), t.said()])
    t.pg.locator('#v-next-up .open [data-do=nx-give]').click(); t.pg.wait_for_timeout(400); t.pg.locator('#v-next-up .open [data-do=give]', has_text='Patti').first.click(); t.pg.wait_for_timeout(1300); d.update(status='review', submitted_by=d['held_by'], submitted_at=after(minutes=1)); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(d['held_by'] and 'not taken back' in t.said(), 'give: Patti has sent it since, so Undo leaves it', t.said()); print('   ', t.said()); t.done('give undone')
@test
def with_who_holds_it(p):
    """the holder sees it whether or not they lead the bill; once somebody else has sent it, it is with whoever sent it"""
    def mine(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); return b, draft(rec, b, hearing(rec, b, days=2), held_by=rec.me['id'], held_at=after(hours=-2))
    t = P(p, mine); b, d = t.x; ok(key(b) + ' write' in t.jobs() and 'It has been with you since' in t.text(), 'held: on my list though Kevin leads it, and it says since when', [t.jobs(), t.text()[:400]]); t.done('held')
    def none(rec): x = mine(rec); lead(rec, x[0]); return x
    t = P(p, none); ok(key(t.x[0]) + ' write' in t.jobs(), 'held: also when nobody leads the bill', t.jobs()); t.b.close()
    def sent(rec): b, d = mine(rec); d.update(status='draft', review_note='Say what it costs.', submitted_by=by(rec, 'KV')['id'], submitted_at=after(hours=-1)); return b, d
    t = P(p, sent); b, d = t.x; ok(not [j for j in t.jobs() if j.startswith(key(b))], 'held: Kevin sent it since, so what comes back is for Kevin', t.jobs()); t.b.close()
    def wait(rec): b, d = mine(rec); d.update(status='review', submitted_by=rec.me['id'], submitted_at=after(hours=-1)); plain(rec); return b, d
    t = P(p, wait); b, d = t.x; t.leaf(b); s = t.text('#leaf'); ok('Give to someone' not in s and 'Hand over the bill' not in s and 'files it' not in t.text('#leaf .p-quiet'), 'held: while it is read, nobody can be given the approving', s[:400]); t.done('held, read')

# ---------- which bills alerts are for (215) ----------
def alerts_page(t): t.js("() => window.__nextup.APP.leaf('me')"); t.pg.wait_for_timeout(500); return t.pg.locator('[data-do=alertfor][data-a=lead]')
@test
def alerts_only_mine(p):
    t = P(p, two); l = alerts_page(t); ok(l.count() == 1, 'alerts: the choice is there', t.text('#leaf')[:300]); l.click(); t.pg.wait_for_timeout(900); w = t.rec.writes_to('advocates', 'PATCH'); ok(len(w) == 1 and w[0]['body'] == {'alerts_for': 'lead'} and t.rec.me['alerts_for'] == 'lead', 'alerts: only this choice is written', w); ok('if none of its leads would get them' in t.text('#leaf'), 'alerts: what still comes is said', t.text('#leaf')[:300])
    t.reload(); l = alerts_page(t); ok(l.get_attribute('aria-pressed') == 'true', 'alerts: still so after a reload'); t.breaks('advocates*', 'PATCH'); t.press('[data-do=alertfor][data-a=both]', 1200); ok(t.rec.me['alerts_for'] == 'lead' and t.pg.locator('[data-do=alertfor][data-a=lead]').get_attribute('aria-pressed') == 'true' and t.said(), 'alerts fail: said, and the page shows what the tracker has', t.said()); print('   ', t.said()); t.done('alerts', ('500', 'no answer'))
    def old(rec): b = two(rec); [a.pop('alerts_for', None) for a in rec.data['advocates']]; return b
    t = P(p, old); ok(alerts_page(t).count() == 0 and 'Alerts' in t.text('#leaf'), 'alerts: a trial from before the column has no such choice'); t.done('alerts, older trial')

# ---------- notes (216) and the day a chair promised (217) ----------
@test
def note_with_a_teammate(p):
    t = P(p, two); b = t.x; kv, me = by(t.rec, 'KV')['id'], t.rec.me['id']; t.leaf(b); t.pg.locator('#leaf textarea[data-draft^="talk:"]').fill('Asked about the cost.'); t.press('#leaf .p-inwho', 400); t.pg.locator('#leaf [data-do=wasin]', has_text='Kevin').click(); t.pg.wait_for_timeout(300); ok('You and Kevin' in t.text('#leaf .p-inwho'), 'note: who was there is in the sentence', t.text('#leaf .p-inwho')); t.press('#leaf .p-add .btn.main', 1200)
    n = t.rec.data['legislator_notes'][-1]; ok(sorted(n['talked_with']) == sorted([kv, me]) and n['advocate_id'] == me and n['body'] == 'Asked about the cost.', 'note: saved with both names', n); t.reload(); t.leaf(b)
    if not t.pg.locator('#leaf .p-notes').count(): t.pg.wait_for_timeout(800)
    ok('You and Kevin, today' in t.text('#leaf .p-notes'), 'note: read back after a reload', t.text('#leaf .p-notes'))
    n['created_at'] = after(days=-3); t.reload(); t.leaf(b); t.pg.wait_for_timeout(500); t.press('#leaf .p-notes .p-pen', 400); t.pg.locator('#leaf textarea[data-draft^="edit:"]').fill('Asked what it costs.'); t.pg.locator('#leaf .p-notes .btn.main').click(); t.pg.wait_for_timeout(1200); s = t.text('#leaf .p-notes'); ok(n['body'] == 'Asked what it costs.' and n['edited_at'] and sorted(n['talked_with']) == sorted([kv, me]) and 'Changed today' in s, 'note: corrected days later, and marked as changed', [n, s]); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(n['body'] == 'Asked about the cost.', 'note: Undo puts the words back', n['body']); t.done('note')
@test
def note_somebody_first(p):
    def setup(rec):
        b = two(rec); lg = next(l for l in rec.data['legislators'] if l.get('active', True)); base = {'legislator_id': lg['id'], 'bill_id': b['id'], 'issue_id': None, 'answer': None, 'committee': None, 'met_on': None, 'promised_on': None, 'talked_with': [], 'edited_at': None}
        rec.data['legislator_notes'] = [{**base, 'id': 'n-mine', 'body': 'Mine.', 'advocate_id': rec.me['id'], 'created_at': after(days=-2)}, {**base, 'id': 'n-kevin', 'body': 'By Kevin.', 'advocate_id': by(rec, 'KV')['id'], 'created_at': after(days=-1)}]; return b
    t = P(p, setup); b = t.x; n = t.rec.data['legislator_notes'][0]; t.leaf(b); t.pg.wait_for_timeout(600); ok(t.pg.locator('#leaf .p-notes .p-pen').count() == 1, 'notes: only my own can be changed', t.text('#leaf .p-notes')); t.press('#leaf .p-notes .p-pen', 400); box = t.pg.locator('#leaf textarea[data-draft^="edit:"]'); save = t.pg.locator('#leaf .p-notes .btn.main'); box.fill('Mine, and more.')
    n.update(body='Mine, from the phone.', edited_at=after(minutes=-1)); save.click(); t.pg.wait_for_timeout(1200); ok(n['body'] == 'Mine, from the phone.' and 'changed on another device' in t.said() and box.input_value() == 'Mine, and more.', 'note first: nothing written over, and what was typed is still there', [t.said(), n['body'], box.input_value()]); print('   ', t.said())
    save.click(); t.pg.wait_for_timeout(1200); ok(n['body'] == 'Mine, and more.', 'note first: saved on the second press', [t.said(), n['body']])
    t.press('#leaf .p-notes .p-pen', 400); box.fill('Again.'); t.breaks('legislator_notes*', 'PATCH'); save.click(); t.pg.wait_for_timeout(1200); ok(n['body'] == 'Mine, and more.' and box.count() and box.input_value() == 'Again.' and t.said(), 'note fails: said, and what was typed is still there', t.said()); print('   ', t.said()); t.mend(); t.rec.data['legislator_notes'].remove(n); save.click(); t.pg.wait_for_timeout(1200); ok('taken off' in t.said(), 'note gone: said', t.said()); t.done('note first', ('500', 'no answer', '406'))
def march_ask(rec, who=None):
    """March: a bill before two committees together, and I asked both chairs two days ago"""
    b = next(b for b in rec.data['bills'] if b['bill_number'] == 'HB756'); lead(rec, b, rec.me['id']); at = 'CPN/HHS'; rec.data['legislator_notes'] = []
    for c in at.split('/'): rec.data['legislator_notes'].append({'id': 'ask-' + c, 'legislator_id': next(m['legislator_id'] for m in rec.data['committee_members'] if m['committee'] == c and m['role'] == 'chair'), 'bill_id': b['id'], 'advocate_id': rec.me['id'], 'body': 'Asked.', 'answer': 'asked', 'committee': at, 'created_at': ISO(MARCH - datetime.timedelta(days=2)), 'met_on': None, 'issue_id': None, 'promised_on': None, 'talked_with': [], 'edited_at': None})
    return b
def will_hear(t, b): t.leaf(b); t.press('#leaf [data-key^="ans:"]', 400); t.press('#leaf [data-do=heard][data-b$="will_schedule"]', 1300); return t.rec.data['legislator_notes'][-1]
@test
def promised_day(p):
    t = P(p, march_ask, march=True); b = t.x; n = will_hear(t, b); ok(n['answer'] == 'will_schedule' and not n.get('promised_on'), 'promise: written down without a day first', n)
    d = t.pg.locator('#leaf [data-do=theday]'); ok(d.count() >= 5, 'promise: the days stand there at once', t.text('#leaf')[:500]); ok(t.js("() => [...document.querySelectorAll('#leaf .p-promise .p-which button')].every(e => { const c = getComputedStyle(e); return c.color !== c.backgroundColor; })"), 'promise: the days can be read on the blue'); x = d.nth(3); x.click(); t.pg.wait_for_timeout(1300); ok(n.get('promised_on') and n['promised_on'] > '2026-03-16', 'promise: the day is on the note', n); ok('promised a' in t.said() and ' for ' in t.said(), 'promise: the line says the day', t.said()); print('   ', t.said(), '|', n['body'])
    t.reload(); t.leaf(b); s = t.text('#leaf'); ok('for ' in s and 'Change the hearing day' in s, 'promise: read back after a reload', s[:500]); day = n['promised_on']
    t.press('#leaf [data-key^="day:"]', 400); t.breaks('legislator_notes*', 'PATCH'); t.pg.locator('#leaf [data-do=theday][aria-pressed=false]').first.click(); t.pg.wait_for_timeout(1200); ok(n['promised_on'] == day and t.said(), 'promise fails: said, and the day stays', t.said()); t.mend()
    t.pg.locator('#leaf [data-do=theday][aria-pressed=false]').first.click(); t.pg.wait_for_timeout(1300); ok(n['promised_on'] != day, 'promise: the day is changed', [n['promised_on'], day]); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1300); ok(n['promised_on'] == day, 'promise: Undo puts the first day back', [n['promised_on'], t.said()])
    t.leaf(b); t.press('#leaf [data-key^="day:"]', 400); n.update(promised_on='2026-03-31'); t.pg.locator('#leaf [data-do=theday][aria-pressed=false]').first.click(); t.pg.wait_for_timeout(1300); ok(n['promised_on'] == '2026-03-31' and 'changed' in t.said(), 'promise first: changed on another device, and nothing is written over', [t.said(), n['promised_on']]); print('   ', t.said()); t.done('promise', ('500', 'no answer'))
@test
def promised_to_a_teammate(p):
    """the day on somebody else's note is theirs: what I heard is a note of my own"""
    t = P(p, march_ask, march=True); b = t.x; n = will_hear(t, b); n['advocate_id'] = by(t.rec, 'KV')['id']; k = len(t.rec.data['legislator_notes']); t.reload(); t.leaf(b); t.press('#leaf [data-key^="day:"]', 400); t.pg.locator('#leaf [data-do=theday]').nth(2).click(); t.pg.wait_for_timeout(1300); l = t.rec.data['legislator_notes']
    ok(len(l) == k + 1 and not n.get('promised_on') and l[-1]['promised_on'] and l[-1]['advocate_id'] == t.rec.me['id'] and l[-1]['answer'] == 'will_schedule', 'promise, Kevin wrote it: a note of my own holds the day', l[-1]); t.done('promise, teammate')

@test
def promise_not_kept(p):
    """a chair who was asked is never asked again by Next Up (Nate, 26 Dec): not on or after the day they named, not near the last day. The bill says so as a fact, and a person may still choose to write"""
    def told(day, ago=2, word='will_schedule'):
        def f(rec, who=None):
            b = march_ask(rec)
            for n in rec.data['legislator_notes']: n.update(answer=word, promised_on=(MARCH + datetime.timedelta(days=day)).strftime('%Y-%m-%d') if word == 'will_schedule' else None, created_at=ISO(MARCH - datetime.timedelta(days=ago)))
            return b
        return f
    J = "n => { const M = window.__nextup.M, j = M.jobsFor(n).find(j => /^(ask|vote)$/.test(j.kind) && !j.done); return j ? M.titleOf(j) : null; }"
    AGAIN = '#leaf a.p-quiet:has-text("again")'
    t = P(p, told(0), march=True); ok(t.js(J, 'HB 756') is None, 'promised for today, nothing posted: still not a job', t.js(J, 'HB 756')); t.done('promised today')
    t = P(p, told(-1), march=True); b = t.x; ok(t.js(J, 'HB 756') is None and t.js('n => window.__nextup.M.answer(n).promised', 'HB 756').startswith('Hearing was promised for'), 'promised for yesterday: no job, and the bill says it was promised'); t.leaf(b); s = t.text('#leaf'); ok('promised a hearing for' in s and 'You heard it' in s and 'That day passed with no hearing posted' in s and 'Ask Chairs' not in s, 'and the day that went by is said as a fact', s[:600])
    a = t.pg.locator(AGAIN); h = a.first.get_attribute('href') if a.count() else ''; ok('following%20up' in h and 'hearing' in h, 'a person can still choose to write to them again, with the words ready', [a.count(), h[:200]]); t.done('promise not kept')
    # two working days before the last day and after, asked and no answer: nothing comes back
    t = P(p, told(0, 9, 'asked'), march=True); l = t.js("() => window.__nextup.M.state().jobs.filter(j => !j.done && (j.kind === 'ask' || j.kind === 'vote') && j.b.asked).length"); ok(t.js(J, 'HB 756') is None and l == 0, 'asked long ago and no answer: not asked again', l); t.done('asked long ago')
    # one chair of two asked: only the other is named and written to
    def half(rec, who=None):
        b = told(0, 2, 'asked')(rec); rec.data['legislator_notes'] = [n for n in rec.data['legislator_notes'] if n['id'] == 'ask-CPN']; return b
    t = P(p, half, march=True); s = t.js("n => { const M = window.__nextup.M, j = M.jobsFor(n).find(j => j.kind === 'ask' && !j.done), ch = M.chairsOf(j.b).map(x => M.legislator(x)), a = j.b.ask; return [M.titleOf(j), ch.filter(l => !a.missing.includes(l.id)).map(l => l.last), ch.filter(l => a.missing.includes(l.id)).map(l => l.last), M.mail(j)[0], M.raise(ch.find(l => !a.missing.includes(l.id)).id).asks.filter(x => x.bill === j.b).map(x => x.done)]; }", 'HB 756')
    ok(s[1][0] not in s[0] and s[2][0] in s[0] and s[1][0] not in s[3] and s[4] == ['asked'], 'one chair of two asked: the job, the email and the chair\'s own page name only who was not', s); print('   ', s); t.done('one of two asked')
    # the promise was kept: the hearing was held on Friday and no vote is recorded, so the vote is asked for, and that is a first ask of another step
    def held(rec, who=None):
        b = told(-3, 5)(rec); h = dict(next(h for h in rec.data['hearings'] if h.get('committee'))); h.update(id='held-756', bill_id=b['id'], committee='CPN/HHS', scheduled_at=ISO(MARCH - datetime.timedelta(days=3)), status='scheduled', description='', testimony_deadline=None); rec.data['hearings'] = [x for x in rec.data['hearings'] if x['bill_id'] != b['id']] + [h]; return b
    t = P(p, held, march=True); s = t.js("n => { const M = window.__nextup.M, b = M.bill(n); return [!!b.heard, b.promised, M.jobsFor(n).map(j => [j.kind, M.titleOf(j)])]; }", 'HB 756'); ok(s[0] and not s[1] and s[2] and s[2][0][0] == 'vote' and 'for a vote' in s[2][0][1], 'the promise was kept and the hearing held: now the vote is asked for', s); print('   ', s); t.done('held')
    def one(rec, who=None):
        b = held(rec); rec.data['legislator_notes'].append(dict(rec.data['legislator_notes'][0], id='vote-CPN', created_at=ISO(MARCH - datetime.timedelta(days=2)), promised_on=None)); return b
    t = P(p, one, march=True); s = t.js("n => { const M = window.__nextup.M, b = M.bill(n); return [b.promised, b.ask && b.ask.partial, M.jobsFor(n).map(j => j.kind)]; }", 'HB 756'); ok(s == [False, True, ['vote']], 'two chairs, and after the hearing only one has promised the vote: the other is still to ask', s); t.done('held, one')
    def asked(rec, who=None):
        b = held(rec); [n.update(answer='asked', promised_on=None) for n in rec.data['legislator_notes']]; return b
    t = P(p, asked, march=True); j = t.js(J, 'HB 756'); ok(j and 'for a vote' in j, 'asked for a hearing, no answer, and it was held: the vote is asked for too', j); t.done('held, asked')
@test
def note_box_after_an_answer(p):
    """a chair who has answered is not asked again in the note box, or a day they named would be lost; the other chair still is"""
    t = P(p, march_ask, march=True); b = t.x; n = will_hear(t, b); t.pg.locator('#leaf [data-do=theday]').nth(3).click(); t.pg.wait_for_timeout(1200); box = t.pg.locator('#leaf textarea[data-draft^="talk:"]'); box.fill('Asked who pays.'); t.pg.wait_for_timeout(300); s = t.pg.locator('#leaf select[data-draft$=":leg"]'); s.select_option(str(n['legislator_id'])); t.pg.wait_for_timeout(400); ok(t.pg.locator('#leaf [data-do=promise]').count() == 0, 'note box: the chair who promised is not asked again')
    other = next(x['legislator_id'] for x in t.rec.data['legislator_notes'] if x['legislator_id'] != n['legislator_id']); s.select_option(str(other)); t.pg.wait_for_timeout(400); ok(t.pg.locator('#leaf [data-do=promise]').count() == 1, 'note box: the chair who has not answered still is'); t.press('#leaf [data-do=promise]', 400); ok(t.pg.locator('#leaf [data-do=whichchair]').count() == 0, 'note box: with one chair left, nobody asks which'); t.press('#leaf .p-add .btn.main', 1200); m = t.rec.data['legislator_notes'][-1]; ok(m['legislator_id'] == other and m['answer'] == 'will_schedule' and m['body'] == 'Asked who pays.' and n['promised_on'], 'note box: written on the one who said so, and the first day stays', [m, t.said()])
    e = t.pg.locator('#leaf .p-notes li', has_text='will schedule a hearing').first; e.locator('.p-pen').click(); t.pg.wait_for_timeout(500); x = t.pg.locator('#leaf textarea[data-draft^="edit:"]'); was = x.input_value(); t.pg.locator('#leaf .p-notes [data-do=promiseday][aria-pressed=false]').first.click(); t.pg.wait_for_timeout(400); now = x.input_value(); ok(was != now and 'will schedule a hearing' in now, 'note box: another day is in the words at once', [was, now]); t.pg.locator('#leaf .p-notes .btn.main').click(); t.pg.wait_for_timeout(1200); ok(n['body'] == now and n['edited_at'], 'note box: and that is what is saved', n['body']); t.done('note box')
@test
def team_names_as_before(p):
    """the names under a message to the team are plain words, not the button of the note box"""
    t = P(p, two, w=390, h=844); t.js("n => window.__nextup.APP.open('bill', n)", key(t.x)); t.pg.wait_for_timeout(900); t.pg.locator('.view:not([hidden]) textarea[data-draft^="say:"]').fill('Hello '); t.pg.wait_for_timeout(400); l = t.js("() => [...document.querySelectorAll('.p-say .p-who')].map(e => { const c = getComputedStyle(e); return [c.backgroundImage, c.display, e.scrollHeight <= e.clientHeight + 2]; })"); ok(l and all(x == ['none', 'flex', True] for x in l), 'team: the names stand as they did', l); t.done('team')

# ---------- after the review of 24 Dec ----------
def names(t, who): t.pg.locator('#v-next-up .open [data-do=nx-give]').click(); t.pg.wait_for_timeout(400); return t.pg.locator('#v-next-up .open [data-do=%s]' % who[0], has_text=who[1]) if who[1] else t.pg.locator('#v-next-up .open [data-do=%s]' % who[0])
UNDO = '#undo [data-do=undo], #v-next-up [data-do=undo]'
@test
def let_go(p):
    """opened only to look, by one of two leads: it can go back to both, also after a reload"""
    t = P(p, shared); b, d = t.x; me, kv = t.rec.me['id'], by(t.rec, 'KV')['id']; l = names(t, ('nx-letgo', '')); ok(not l.count(), 'let go: not offered while it is still with both'); t.press('#v-next-up .open [data-do=nx-cancel]', 300); write(t); t.reload()
    ok(d['held_by'] == me and 'It has been with you since' in t.text(), 'let go: the page says it is with me', t.text()[:500]); l = names(t, ('nx-letgo', '')); ok(l.inner_text() == 'Leave it to whoever opens it first', 'let go: the words', l.inner_text()); l.click(); t.pg.wait_for_timeout(1200)
    ok(d['held_by'] is None and 'whoever opens it first, you or Kevin' in t.said() and 'Kevin can do it too' in t.text(), 'let go: it is with both leads again', [t.said(), t.holds(), t.text()[:300]]); print('   ', t.said()); t.press(UNDO, 1200); ok(d['held_by'] == me, 'let go: Undo', [t.said(), t.holds()])
    names(t, ('nx-letgo', '')).click(); t.pg.wait_for_timeout(1200); d.update(held_by=kv, held_at=after(seconds=-1)); t.press(UNDO, 1200); ok(d['held_by'] == kv and 'Kevin has it since' in t.said(), 'let go: Kevin opened it since, so Undo leaves it', t.said()); t.done('let go')
    def mine(rec): quiet(rec); plain(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); return b, draft(rec, b, hearing(rec, b, days=2), held_by=rec.me['id'], held_at=after(hours=-2))
    t = P(p, mine); b, d = t.x; l = names(t, ('nx-letgo', '')); ok(l.inner_text() == 'Give it back to Kevin', 'let go: given to somebody who does not lead the bill', l.inner_text()); l.click(); t.pg.wait_for_timeout(1300); ok(d['held_by'] is None and 'is back with Kevin' in t.said() and not [j for j in t.jobs() if j.startswith(key(b))], 'let go: back with Kevin, and off my list', [t.said(), t.jobs()]); print('   ', t.said()); t.done('let go, not a lead')
    t = P(p, mine); b, d = t.x; l = names(t, ('nx-letgo', '')); t.breaks('rpc/set_letter_holder*', 'POST'); l.click(); t.pg.wait_for_timeout(1300); ok(d['held_by'] == t.rec.me['id'] and [j for j in t.jobs() if j.startswith(key(b))] and 'back with' not in t.said(), 'let go fails: it is still with me, and the line says so', [t.said(), t.jobs()]); t.done('let go fails', ('500', 'no answer'))
@test
def admins_bill_taken(p):
    """an admin who is away had opened it: whoever takes the bill over has the testimony too"""
    def setup(rec): quiet(rec); plain(rec); rec.me.update(can_approve=True); a = by(rec, 'KV'); a.update(is_admin=True); b = fresh(rec); lead(rec, b, a['id']); return b, draft(rec, b, hearing(rec, b, days=2), held_by=a['id'], held_at=after(hours=-2))
    t = P(p, setup); b, d = t.x; me, kv = t.rec.me['id'], by(t.rec, 'KV')['id']; t.leaf(b); t.press('#leaf [data-do=takeover]', 1500); ok(t.leads(b) == [me] and d['held_by'] == me and key(b) + ' write' in t.jobs(), 'taken over: the bill and its testimony', [t.leads(b), d['held_by'] == kv, t.jobs(), t.said()]); print('   ', t.said())
    t.press(UNDO, 1600); ok(t.leads(b) == [kv] and d['held_by'] == kv, 'taken over: Undo puts both back', [t.leads(b), t.said()]); t.done('taken over')
@test
def who_came_off(p):
    """somebody who leads neither hands a bill of two leads over: both are named"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id'], by(rec, 'PH')['id']); hearing(rec, b, days=2); return b
    t = P(p, setup); b = t.x; j = t.js("n => window.__nextup.M.jobsFor(n).find(x => x.kind === 'write').id", key(b)); s = t.js("async ([id, who]) => (await (await import('/nextup/act.js')).give(id, who)).say", [j, 'Rick']); ok(('not Kevin and Patti' in s or 'not Patti and Kevin' in s) and 'Rick leads' in s, 'handed over: who came off is said', s); print('   ', s)
@test
def sent_back_and_given(p):
    """who has it is written on the same row as what was asked for: that is not a new request"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id'], by(rec, 'KV')['id']); return b, draft(rec, b, hearing(rec, b, days=2), review_note='Say what it costs.', submitted_by=rec.me['id'], submitted_at=after(hours=-30), held_by=rec.me['id'], held_at=after(minutes=-3), updated_at=after(minutes=-3))
    t = P(p, setup); b, d = t.x; c = t.js("n => window.__nextup.M.jobsFor(n).find(x => x.kind === 'fix').comment", key(b)); ok(c['text'] == 'Say what it costs.' and c['at'] is None, 'sent back: no time is said when nobody knows it', c); t.leaf(b); ok('asked for a change' in t.text('#leaf') or 'sent back for a change' in t.text('#leaf'), 'sent back: the request itself stands', t.text('#leaf')[:300]); t.done('sent back, given')
@test
def not_an_admin(p):
    """the same for somebody who is no admin and approves nothing: a lead added, testimony opened, the alert choice, a note corrected"""
    def setup(rec): plain(rec); return shared(rec)
    t = P(p, setup); b, d = t.x; me, pt = t.rec.me['id'], by(t.rec, 'PH')['id']; write(t); ok(d['held_by'] == me, 'staff: opened, and it is mine', t.said()); l = alerts_page(t); l.click(); t.pg.wait_for_timeout(900); ok(t.rec.me['alerts_for'] == 'lead', 'staff: alerts for the bills I lead'); t.js("() => window.__nextup.APP.shut?.()")
    t.leaf(b); t.pg.locator('#leaf textarea[data-draft^="talk:"]').fill('Asked about the cost.'); t.press('#leaf .p-send .main', 1000); n = [x for x in t.rec.data['legislator_notes'] if x.get('body') == 'Asked about the cost.']; ok(len(n) == 1 and n[0]['advocate_id'] == me, 'staff: a note', t.said()); t.done('staff')
@test
def sent_while_open(p):
    """Kevin has it open: sending it from Next Up is refused, so whoever sends it is always the one the tracker names (the reminders go by that name)"""
    t = P(p, shared); b, d = t.x; kv = by(t.rec, 'KV')['id']; d.update(held_by=kv, held_at=after(minutes=-2)); t.pg.locator('#v-next-up .open .acts .btn.second').first.click(); t.pg.wait_for_timeout(1300)
    ok(d['status'] == 'draft' and d['held_by'] == kv and 'Kevin has this testimony' in t.said() and not t.rec.rpc_calls('testimony_transition'), 'sent while Kevin has it: nothing is sent, and the line names Kevin', [t.said(), d['status']]); print('   ', t.said()); t.done('sent while open')

@test
def opens_without_the_whole_log(p):
    """the shared loader asks for everything the Capitol did since your last visit. Next Up shows none of it: asked from 1970 on, the real tracker gave up after 8 seconds, the page waited for that and then said that a part could not be read"""
    import urllib.parse, re
    seen = []; since = lambda u: re.search(r'created_at=gt\.([^&]+)', urllib.parse.unquote(u)).group(1)
    def log(r):
        if 'source=eq.auto' not in r.request.url or 'created_at=gt.' not in r.request.url: return r.fallback()
        seen.append(since(r.request.url)); return r.fulfill(status=500, content_type='application/json', headers={'access-control-allow-origin': '*'}, body='{"message":"canceling statement due to statement timeout"}') if seen[-1] < '2026' else r.fallback()
    t = P(p, two, before=lambda pg: pg.route(REST + 'activity_log*', log)); new = lambda x: x > after(minutes=-5)[:19]
    ok(len(seen) == 1 and new(seen[0]), 'opening: the log is asked for from now on, not from the start', seen); ok(not t.js("async () => (await import('/staff6/data.js')).S.loadFailed.length") and 'could not be read' not in t.pg.inner_text('body'), 'opening: nothing is said to be missing', t.pg.inner_text('body')[:300])
    t.js("async () => { await (await import('/nextup/live.js')).again(); }"); ok(len(seen) == 2 and new(seen[1]), 'read again: the same', seen); t.done('opening')

GROUPS = [['work_goes_away'], ['leads_together', 'lead_swapped', 'lead_save_fails'], ['lead_somebody_first', 'bill_handed_over', 'begun_is_mine', 'begun_undone'], ['begun_by_somebody_first', 'begun_at_the_same_moment', 'begin_fails', 'given_to_a_person'], ['with_who_holds_it', 'alerts_only_mine', 'note_with_a_teammate'], ['note_somebody_first', 'promised_day', 'promised_to_a_teammate'], ['note_box_after_an_answer', 'team_names_as_before', 'promise_not_kept', 'opens_without_the_whole_log'], ['let_go', 'admins_bill_taken', 'who_came_off'], ['sent_back_and_given', 'not_an_admin', 'sent_while_open']]
if __name__ == '__main__':
    if '--groups' in sys.argv: print('\n'.join(','.join(g) for g in GROUPS)); assert sorted(sum(GROUPS, [])) == sorted(T), 'a test is in no group'; sys.exit(0)
    with sync_playwright() as p:
        for k, f in T.items():
            if ONLY and k not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
