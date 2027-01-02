# Next Up 2 LIVE (R-438): what migrations 213 to 217 made room for is kept by the tracker and read back. The live code path (no ?demo) against the fake Supabase.
# For each of the five (several leads, who has testimony, which bills alerts are for, notes, the day a chair promised): saved and still there after a reload, a save that fails,
# somebody else first, and Undo. set_letter_holder answers here as migration 214 wrote it (tests/fake_supa.py). No request reaches a real host.
#   python3 tests/nextup2_connect.py [base] [--only=name,name]     base defaults to http://127.0.0.1:8833
import sys, pathlib, datetime, re
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import nextup2_live as L
from nextup2_live import sync_playwright, Page, ok, quiet, lead, by, fresh, hearing, draft, after, key, plain, res, ONLY, ISO, MARCH, signs, soft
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
    def decides(self, b): self.js("n => { const A = window.__nextup.APP; A.close(true); A.to('#bill/' + n.replace(' ', '') + '/decides'); }", key(b)); self.pg.wait_for_selector('#v-bill [data-key^="ans:"]'); self.pg.wait_for_timeout(300)      # what a chair answered stands under Who decides next (R-451)
    def leads_panel(self, b): self.js("n => { const A = window.__nextup.APP; A.close(true); A.leaf('billmenu-lead', n); }", key(b)); self.pg.wait_for_timeout(500)
    def talk(self, a): self.js("a => { const A = window.__nextup.APP; A.close(true); A.leaf('talk', a); }", a); self.pg.wait_for_selector('#leaf #talk-said'); self.pg.wait_for_timeout(300)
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
def second(t): t.press('#leaf .p-second', 400)
@test
def leads_together(p):
    t = P(p, two); b = t.x; kv, pt, me = by(t.rec, 'KV')['id'], by(t.rec, 'PH')['id'], t.rec.me['id']; t.leads_panel(b); second(t); pick(t, 'You')
    w = t.rec.writes_to('bill_assignments'); ok(len(w) == 1 and w[0]['method'] == 'POST' and me in str(w[0]['body']) and kv not in str(w[0]['body']), 'leads: joining writes only the new name', w); ok(t.leads(b) == sorted([kv, me]), 'leads: the tracker has both', t.leads(b)); ok('too' in t.said(), 'leads: the line says it', t.said())
    t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(t.leads(b) == [kv], 'leads: Undo takes only that one off', [t.leads(b), t.said()])
    t.leads_panel(b)
    if t.pg.locator('#leaf .p-second[aria-pressed=false]').count(): t.press('#leaf .p-second', 400)
    pick(t, 'Patti'); t.reload(); ok(t.seen_leads(b) == sorted([kv, pt]), 'leads: both are there after a reload', t.seen_leads(b)); t.leaf(b); ok('Kevin and Patti' in t.text('#v-bill') or 'Patti and Kevin' in t.text('#v-bill'), 'leads: and the bill names both', t.text('#v-bill')[:300]); t.done('leads')
@test
def lead_swapped(p):
    t = P(p, two); b = t.x; kv, pt = by(t.rec, 'KV')['id'], by(t.rec, 'PH')['id']; t.leads_panel(b); pick(t, 'Patti')
    w = [x['method'] for x in t.rec.writes_to('bill_assignments')]; ok(w == ['POST', 'DELETE'] and t.leads(b) == [pt], 'swap: the new lead is written first, then the old one is taken off', [w, t.leads(b)]); ok('not Kevin' in t.said(), 'swap: the line says who does not lead it now', t.said()); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(t.leads(b) == [kv], 'swap: Undo puts it back', t.leads(b)); t.done('swap')
@test
def lead_save_fails(p):
    t = P(p, two); b = t.x; kv, pt = by(t.rec, 'KV')['id'], by(t.rec, 'PH')['id']; t.leads_panel(b); t.breaks('bill_assignments*', 'POST'); pick(t, 'Patti'); ok(t.leads(b) == [kv] and t.seen_leads(b) == [kv] and t.said() and 'Patti leads' not in t.said(), 'lead fails: nothing changed, and it is said', [t.said(), t.seen_leads(b)]); t.mend(); print('   ', t.said())
    t.breaks('bill_assignments*', 'DELETE'); t.leads_panel(b)
    pick(t, 'Patti'); ok(t.leads(b) == sorted([kv, pt]) and 'could not be taken off' in t.said(), 'lead half saved: the line says what is so now', [t.said(), t.leads(b)]); print('   ', t.said()); ok(t.seen_leads(b) == sorted([kv, pt]), 'lead half saved: and the page shows both', t.seen_leads(b)); t.mend(); t.done('lead fails', ('500', 'no answer'))
@test
def lead_somebody_first(p):
    t = P(p, two); b = t.x; kv, pt, me = by(t.rec, 'KV')['id'], by(t.rec, 'PH')['id'], t.rec.me['id']; t.leads_panel(b); second(t); t.rec.data['bill_assignments'].append({'bill_id': b['id'], 'advocate_id': pt}); pick(t, 'You')
    ok(t.leads(b) == sorted([kv, pt]) and 'Patti joined as a lead a moment ago. Nothing was changed' in t.said(), 'lead first: somebody joined meanwhile, and nothing is written over', [t.said(), t.leads(b)]); ok(t.seen_leads(b) == sorted([kv, pt]), 'lead first: the page shows who leads it now', t.seen_leads(b))
    t.leads_panel(b)
    pick(t, 'You'); ok(len(t.leads(b)) == 3, 'lead first: pressed again, all three lead it', [t.leads(b), t.said()]); lead(t.rec, b, kv, me); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(t.leads(b) == sorted([kv, me]) and 'not taken back' in t.said(), 'lead first: Undo leaves what somebody changed since', [t.said(), t.leads(b)]); print('   ', t.said()); t.done('lead first')
@test
def bill_handed_over(p):
    """testimony that has no Google Doc yet goes with its bill: of two leads, only the one who hands it over makes room"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id'], by(rec, 'KV')['id']); hearing(rec, b, days=2); return b
    t = P(p, setup); b = t.x; soft(t.pg, 'nx-give'); ok('Hand over the bill' in t.text('#u-menu'), 'hand over: the button says it is the bill', t.text('#u-menu')); t.pg.keyboard.press('Escape'); t.pg.wait_for_timeout(300); soft(t.pg, 'nx-give').click(); t.pg.wait_for_timeout(400); t.pg.locator('#v-next-up .open [data-do=give]', has_text='Patti').first.click(); t.pg.wait_for_timeout(1300)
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
        pg.context.route('**/nextup2/soon.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body='export const soon = { path: false, order: false, since: true, hearing: false };'))
        # a visit four hours later: written before the page's own code reads it, after the old page has said its goodbye
        pg.add_init_script("if (sessionStorage.getItem('later')) { sessionStorage.removeItem('later'); for (const k of Object.keys(localStorage)) if (k.startsWith('nu2:since:')) { const v = JSON.parse(localStorage.getItem(k)); v.seen -= 4 * 36e5; localStorage.setItem(k, JSON.stringify(v)); } }")
    def later(t): t.js("() => sessionStorage.setItem('later', '1')"); t.reload(); t.pg.wait_for_timeout(600)
    def news(t): t.js("() => window.__nextup.APP.leaf('since')"); t.pg.wait_for_timeout(600); return t.text('#leaf')
    t = P(p, shared, before=on); b, d = t.x; d.update(held_by=None); d.update(held_by=by(t.rec, 'KV')['id'], held_at=after(seconds=-1)); later(t); s = news(t); box = t.text('.nx-since')
    ok('Now with Kevin' in s and 'testimony, which was yours to write' in s and 'Kevin' in box, 'taken over: who and what, on Next Up and in the list', [box, s[:400]]); ok(s.count('Now with Kevin') == 1, 'and on one line', s[:400]); later(t); ok('Now with Kevin' not in news(t), 'told once', t.text('#leaf')[:300]); t.done('taken over')
    def holder(rec): b = fresh(rec); quiet(rec); lead(rec, b, by(rec, 'KV')['id']); h = hearing(rec, b, days=4); return b, h, draft(rec, b, h, held_by=rec.me['id'], held_at=after(hours=-2))
    t = P(p, holder, before=on); b, h, d = t.x; h['status'] = 'cancelled'; later(t); s = news(t)
    ok('Hearing called off' in s and 'You had testimony to write for it' in s and s.count('Hearing called off') == 1, 'called off: said to whoever had the testimony, though they do not lead the bill', s[:400]); later(t); ok('You had testimony' not in news(t), 'called off: once', t.text('#leaf')[:300]); t.done('called off')
    t = P(p, shared, before=on); b, d = t.x; soft(t.pg, 'nx-give').click(); t.pg.wait_for_timeout(400); t.pg.locator('#v-next-up .open [data-do=give]', has_text='Patti').first.click(); t.pg.wait_for_timeout(1300); later(t); s = news(t)
    ok(d['held_by'] == by(t.rec, 'PH')['id'] and 'Now with' not in s and 'your testimony' not in t.text('.nx-since'), 'given by me: not told to me as news', s[:300]); t.done('given')
    def held(rec): b, d = shared(rec); return b, d, next(h for h in rec.data['hearings'] if h['id'] == d['hearing_id'])
    t = P(p, held, before=on); b, d, h = t.x; h.update(scheduled_at=after(hours=-20), testimony_deadline=after(hours=-44)); t.rec.data['activity_log'].append({'id': 990001, 'bill_id': b['id'], 'title': 'The committee on HLT recommend that the measure be deferred.', 'occurred_at': after(hours=-19), 'source': 'capitol'}); later(t); s = news(t)
    ok('On hold' in s and 'You had work on it, and there is nothing more to do now' in s and s.count('On hold') == 1, 'put on hold: said on the line that says so', s[:400]); t.done('on hold')
@test
def given_to_a_person(p):
    t = P(p, shared); b, d = t.x; pt = by(t.rec, 'PH')['id']; soft(t.pg, 'nx-give').click(); t.pg.wait_for_timeout(400); t.pg.locator('#v-next-up .open [data-do=give]', has_text='Patti').first.click(); t.pg.wait_for_timeout(1300)
    ok(d['held_by'] == pt and not t.rec.writes_to('bill_assignments') and 'given to Patti' in t.said(), 'give: the testimony is with Patti, and the bill keeps its leads', [t.said(), t.holds()]); print('   ', t.said()); ok(not [j for j in t.jobs() if j.startswith(key(b))], 'give: off my list', t.jobs()); t.reload(); t.leaf(b); ok('Patti' in t.text('#v-bill .bp-move'), 'give: the bill says who has it, after a reload', t.text('#v-bill .bp-move')); t.done('give')
    t = P(p, shared); b, d = t.x; soft(t.pg, 'nx-give').click(); t.pg.wait_for_timeout(400); t.pg.locator('#v-next-up .open [data-do=give]', has_text='Patti').first.click(); t.pg.wait_for_timeout(1300); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(d['held_by'] is None and [j for j in t.jobs() if j.startswith(key(b))], 'give: Undo', [t.holds(), t.said()])
    soft(t.pg, 'nx-give').click(); t.pg.wait_for_timeout(400); t.pg.locator('#v-next-up .open [data-do=give]', has_text='Patti').first.click(); t.pg.wait_for_timeout(1300); d.update(status='review', submitted_by=d['held_by'], submitted_at=after(minutes=1)); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(d['held_by'] and 'not taken back' in t.said(), 'give: Patti has sent it since, so Undo leaves it', t.said()); print('   ', t.said()); t.done('give undone')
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
    t = P(p, wait); b, d = t.x; t.leaf(b); s = t.text('#v-bill'); ok('Give to someone' not in s and 'Hand over the bill' not in s and 'files it' not in t.text('#v-bill .bp-move .p-quiet'), 'held: while it is read, nobody can be given the approving', s[:400]); t.done('held, read')

# ---------- which bills alerts are for (215) ----------
def alerts_page(t): t.js("() => window.__nextup.APP.go('me/alerts')"); t.pg.wait_for_timeout(500); return t.pg.locator('[data-do=alertfor][data-a=lead]')
@test
def alerts_only_mine(p):
    t = P(p, two); l = alerts_page(t); ok(l.count() == 1, 'alerts: the choice is there', t.text('#v-me-alerts')[:300]); l.click(); t.pg.wait_for_timeout(900); w = t.rec.writes_to('advocates', 'PATCH'); ok(len(w) == 1 and w[0]['body'] == {'alerts_for': 'lead'} and t.rec.me['alerts_for'] == 'lead', 'alerts: only this choice is written', w); ok('if none of its leads would get them' in t.text('#v-me-alerts'), 'alerts: what still comes is said', t.text('#v-me-alerts')[:300])
    t.reload(); l = alerts_page(t); ok(l.get_attribute('aria-pressed') == 'true', 'alerts: still so after a reload'); t.breaks('advocates*', 'PATCH'); t.press('[data-do=alertfor][data-a=both]', 1200); ok(t.rec.me['alerts_for'] == 'lead' and t.pg.locator('[data-do=alertfor][data-a=lead]').get_attribute('aria-pressed') == 'true' and t.said(), 'alerts fail: said, and the page shows what the tracker has', t.said()); print('   ', t.said()); t.done('alerts', ('500', 'no answer'))
    def old(rec): b = two(rec); [a.pop('alerts_for', None) for a in rec.data['advocates']]; return b
    t = P(p, old); ok(alerts_page(t).count() == 0 and 'Alerts' in t.text('#v-me-alerts'), 'alerts: a trial from before the column has no such choice'); t.done('alerts, older trial')

# ---------- notes (216) and the day a chair promised (217) ----------
@test
def note_with_a_teammate(p):
    t = P(p, two); b = t.x; kv, me = by(t.rec, 'KV')['id'], t.rec.me['id']; leg = next(l['id'] for l in t.rec.data['legislators'] if l.get('active') is not False); SAVED = lambda: t.pg.wait_for_function("() => document.querySelector('#leaf').hidden || document.querySelector('#leaf .talk-four')")
    t.talk(f'leg:{leg}|bill:{key(b)}'); t.pg.fill('#talk-said', 'Asked about the cost.'); t.press('#leaf [data-do=talk-team]', 300); t.pg.locator('#leaf [data-do=talk-in]', has_text='Kevin').click(); t.pg.wait_for_timeout(300)
    ok(t.pg.locator('#leaf [data-do=talk-in][aria-pressed=true]').all_inner_texts() == ['You', 'Kevin'], 'note: who was there is marked', t.text('#leaf')[:500]); t.press('#leaf [data-do=talk-save]', 1200)
    n = t.rec.data['legislator_notes'][-1]; ok(sorted(n['talked_with']) == sorted([kv, me]) and n['advocate_id'] == me and n['body'] == 'Asked about the cost.', 'note: saved with both names', n); t.reload(); LIST = lambda: (t.js("n => { const A = window.__nextup.APP; A.close(true); A.to('#bill/' + n.replace(' ', '') + '/decides'); }", key(b)), t.pg.wait_for_timeout(900)) and t.text('#v-bill .talk-block')
    x = LIST(); ok('You and Kevin' in x and 'Asked about the cost.' in x, 'note: read back after a reload', x)
    n['created_at'] = after(days=-3); t.reload(); LIST(); t.talk(f"note:{n['id']}"); t.pg.fill('#talk-said', 'Asked what it costs.'); t.press('#leaf [data-do=talk-save]', 1200); x = LIST(); ok(n['body'] == 'Asked what it costs.' and n['edited_at'] and sorted(n['talked_with']) == sorted([kv, me]) and 'Changed today' in x.replace('changed', 'Changed'), 'note: corrected days later, and marked as changed', [n, x]); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1200); ok(n['body'] == 'Asked about the cost.', 'note: Undo puts the words back', n['body']); t.done('note')
@test
def note_somebody_first(p):
    def setup(rec):
        b = two(rec); lg = next(l for l in rec.data['legislators'] if l.get('active', True)); base = {'legislator_id': lg['id'], 'bill_id': b['id'], 'issue_id': None, 'answer': None, 'committee': None, 'met_on': None, 'promised_on': None, 'talked_with': [], 'edited_at': None}
        rec.data['legislator_notes'] = [{**base, 'id': 'n-mine', 'body': 'Mine.', 'advocate_id': rec.me['id'], 'created_at': after(days=-2)}, {**base, 'id': 'n-kevin', 'body': 'By Kevin.', 'advocate_id': by(rec, 'KV')['id'], 'created_at': after(days=-1)}]; return b
    t = P(p, setup); b = t.x; n = t.rec.data['legislator_notes'][0]; t.js("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/decides')", key(b)); t.pg.wait_for_timeout(900); own = t.pg.locator('#v-bill .talk-block [data-a=talk][data-b^="note:"]'); ok(own.count() == 1 and own.first.get_attribute('data-b') == 'note:n-mine', 'notes: only my own can be changed', t.text('#v-bill .talk-block')); own.first.click(); t.pg.wait_for_timeout(500)
    box = t.pg.locator('#talk-said'); save = t.pg.locator('#leaf [data-do=talk-save]'); box.fill('Mine, and more.')
    n.update(body='Mine, from the phone.', edited_at=after(minutes=-1)); save.click(); t.pg.wait_for_timeout(1200); ok(n['body'] == 'Mine, from the phone.' and 'changed a moment ago' in t.said() and 'nothing was saved' in t.said() and box.input_value() == 'Mine, and more.', 'note first: nothing written over, and what was typed is still there', [t.said(), n['body'], box.input_value() if box.count() else '']); print('   ', t.said())
    save.click(); t.pg.wait_for_timeout(1200); ok(n['body'] == 'Mine, and more.', 'note first: saved on the second press', [t.said(), n['body']])
    t.talk('note:n-mine'); box.fill('Again.'); t.breaks('legislator_notes*', 'PATCH'); save.click(); t.pg.wait_for_timeout(1200); ok(n['body'] == 'Mine, and more.' and box.count() and box.input_value() == 'Again.' and t.said(), 'note fails: said, and what was typed is still there', t.said()); print('   ', t.said()); t.mend(); t.rec.data['legislator_notes'].remove(n); save.click(); t.pg.wait_for_timeout(1200); ok('was removed' in t.said() and 'Nothing was changed' in t.said(), 'note gone: said', t.said()); t.done('note first', ('500', 'no answer', '406'))
def march_ask(rec, who=None):
    """March: a bill before two committees together, and I asked both chairs two days ago"""
    b = next(b for b in rec.data['bills'] if b['bill_number'] == 'HB756'); lead(rec, b, rec.me['id']); at = 'CPN/HHS'; rec.data['legislator_notes'] = []
    for c in at.split('/'): rec.data['legislator_notes'].append({'id': 'ask-' + c, 'legislator_id': next(m['legislator_id'] for m in rec.data['committee_members'] if m['committee'] == c and m['role'] == 'chair'), 'bill_id': b['id'], 'advocate_id': rec.me['id'], 'body': 'Asked.', 'answer': 'asked', 'committee': at, 'created_at': ISO(MARCH - datetime.timedelta(days=2)), 'met_on': None, 'issue_id': None, 'promised_on': None, 'talked_with': [], 'edited_at': None})
    return b
def will_hear(t, b): t.decides(b); t.press('#v-bill [data-key^="ans:"]', 400); t.press('#v-bill [data-do=heard][data-b$="will_schedule"]', 1300); return t.rec.data['legislator_notes'][-1]
@test
def promised_day(p):
    t = P(p, march_ask, march=True); b = t.x; n = will_hear(t, b); ok(n['answer'] == 'will_schedule' and not n.get('promised_on'), 'promise: written down without a day first', n)
    d = t.pg.locator('#v-bill [data-do=theday]'); ok(d.count() >= 5, 'promise: the days stand there at once', t.text('#v-bill')[:500]); ok(t.js("() => [...document.querySelectorAll('#v-bill .p-promise .p-which button')].every(e => { const c = getComputedStyle(e); return c.color !== c.backgroundColor; })"), 'promise: the days can be read on the blue'); x = d.nth(3); x.click(); t.pg.wait_for_timeout(1300); ok(n.get('promised_on') and n['promised_on'] > '2026-03-16', 'promise: the day is on the note', n); ok('promised a' in t.said() and ' for ' in t.said(), 'promise: the line says the day', t.said()); print('   ', t.said(), '|', n['body'])
    t.reload(); t.decides(b); s = t.text('#v-bill'); ok('for ' in s and 'Change the hearing day' in s, 'promise: read back after a reload', s[:500]); day = n['promised_on']
    t.press('#v-bill [data-key^="day:"]', 400); t.breaks('legislator_notes*', 'PATCH'); t.pg.locator('#v-bill [data-do=theday][aria-pressed=false]').first.click(); t.pg.wait_for_timeout(1200); ok(n['promised_on'] == day and t.said(), 'promise fails: said, and the day stays', t.said()); t.mend()
    t.pg.locator('#v-bill [data-do=theday][aria-pressed=false]').first.click(); t.pg.wait_for_timeout(1300); ok(n['promised_on'] != day, 'promise: the day is changed', [n['promised_on'], day]); t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1300); ok(n['promised_on'] == day, 'promise: Undo puts the first day back', [n['promised_on'], t.said()])
    t.decides(b); t.press('#v-bill [data-key^="day:"]', 400); n.update(promised_on='2026-03-31'); t.pg.locator('#v-bill [data-do=theday][aria-pressed=false]').first.click(); t.pg.wait_for_timeout(1300); ok(n['promised_on'] == '2026-03-31' and 'changed' in t.said(), 'promise first: changed on another device, and nothing is written over', [t.said(), n['promised_on']]); print('   ', t.said()); t.done('promise', ('500', 'no answer'))
@test
def promised_to_a_teammate(p):
    """the day on somebody else's note is theirs: what I heard is a note of my own"""
    t = P(p, march_ask, march=True); b = t.x; n = will_hear(t, b); n['advocate_id'] = by(t.rec, 'KV')['id']; k = len(t.rec.data['legislator_notes']); t.reload(); t.decides(b); t.press('#v-bill [data-key^="day:"]', 400); t.pg.locator('#v-bill [data-do=theday]').nth(2).click(); t.pg.wait_for_timeout(1300); l = t.rec.data['legislator_notes']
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
    AGAIN = '#v-bill a.p-quiet:has-text("again")'
    t = P(p, told(0), march=True); ok(t.js(J, 'HB 756') is None, 'promised for today, nothing posted: still not a job', t.js(J, 'HB 756')); t.done('promised today')
    t = P(p, told(-1), march=True); b = t.x; ok(t.js(J, 'HB 756') is None and t.js('n => window.__nextup.M.answer(n).promised', 'HB 756').startswith('Hearing was promised for'), 'promised for yesterday: no job, and the bill says it was promised'); t.decides(b); s = t.text('#v-bill'); ok('promised a hearing for' in s and 'You heard it' in s and 'That day passed with no hearing posted' in s and 'Ask Chairs' not in s, 'and the day that went by is said as a fact', s[:600])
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
    t = P(p, march_ask, march=True); b = t.x; n = will_hear(t, b); t.pg.locator('#v-bill [data-do=theday]').nth(3).click(); t.pg.wait_for_timeout(1200); other = next(x['legislator_id'] for x in t.rec.data['legislator_notes'] if x['legislator_id'] != n['legislator_id']); day = n['promised_on']
    t.talk(f"leg:{n['legislator_id']}|bill:{key(b)}"); t.pg.fill('#talk-said', 'Asked who pays.'); asks = lambda: t.text('#leaf .u-form'); name = t.js("i => window.__nextup.M.legislator(i).name", n['legislator_id']); them = t.js("i => window.__nextup.M.legislator(i).name", other)
    t.talk(f"leg:{n['legislator_id']},{other}|bill:{key(b)}"); q = t.text('#talk-ans'); ok(them in q and name not in q, 'note box: the chair who promised is not asked again, the other one is', q)
    t.pg.fill('#talk-said', 'Asked who pays.'); t.press('#leaf [data-do=talk-answer][data-a=will_schedule]', 300); t.press('#leaf [data-do=talk-save]', 1300); new = [x for x in t.rec.data['legislator_notes'] if x['body'] == 'Asked who pays.']
    ok(sorted(x['legislator_id'] for x in new) == sorted([n['legislator_id'], other]) and [x['legislator_id'] for x in new if x.get('answer') == 'will_schedule'] == [other] and n['promised_on'] == day, 'note box: the answer is written on the one who said so, and the first day stays', [new, t.said()])
    t.talk(f"note:{n['id']}"); t.pg.fill('#talk-on', '2026-03-31' if day != '2026-03-31' else '2026-03-30'); t.press('#leaf [data-do=talk-save]', 1300); ok(n['promised_on'] != day and n['edited_at'], 'note box: another day is saved on the same note', [day, n]); t.done('note box')
@test
def team_names_as_before(p):
    """the names under a message to the team are plain words, not the button of the note box"""
    t = P(p, two, w=390, h=844); t.js("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/messages')", key(t.x)); t.pg.wait_for_timeout(900); t.pg.locator('.view:not([hidden]) textarea[data-draft^="say:"]').fill('Hello '); t.pg.wait_for_timeout(400); l = t.js("() => [...document.querySelectorAll('.p-say .p-who')].map(e => { const c = getComputedStyle(e); return [c.backgroundImage, c.display, e.scrollHeight <= e.clientHeight + 2]; })"); ok(l and all(x == ['none', 'flex', True] for x in l), 'team: the names stand as they did', l); t.done('team')

# ---------- after the review of 24 Dec ----------
def names(t, who): soft(t.pg, 'nx-give').click(); t.pg.wait_for_timeout(400); return t.pg.locator('#v-next-up .open [data-do=%s]' % who[0], has_text=who[1]) if who[1] else t.pg.locator('#v-next-up .open [data-do=%s]' % who[0])
UNDO = '#undo [data-do=undo], #v-next-up [data-do=undo]'
@test
def let_go(p):
    """opened only to look, by one of two leads: it can go back to both, also after a reload"""
    t = P(p, shared); b, d = t.x; me, kv = t.rec.me['id'], by(t.rec, 'KV')['id']; l = names(t, ('nx-letgo', '')); ok(not l.count(), 'let go: not offered while it is still with both'); t.press('#v-next-up .open [data-do=nx-cancel]', 300); write(t); t.reload()
    ok(d['held_by'] == me and 'It has been with you since' in t.text(), 'let go: the page says it is with me', t.text()[:500]); l = names(t, ('nx-letgo', '')); ok(l.inner_text() == 'Leave it to whoever opens it first', 'let go: the words', l.inner_text()); l.click(); t.pg.wait_for_timeout(1200)
    ok(d['held_by'] is None and 'whoever opens it first, you or Kevin' in t.said() and 'Kevin can do it too' in t.text(), 'let go: it is with both leads again', [t.said(), t.holds(), t.text()[:300]]); print('   ', t.said()); t.press(UNDO, 1200); ok(d['held_by'] == me, 'let go: Undo', [t.said(), t.holds()])
    names(t, ('nx-letgo', '')).click(); t.pg.wait_for_timeout(1200); d.update(held_by=kv, held_at=after(seconds=-1)); t.press(UNDO, 1200); ok(d['held_by'] == kv and 'Kevin has it since' in t.said(), 'let go: Kevin opened it since, so Undo leaves it', t.said()); t.done('let go')
    def mine(rec): quiet(rec); plain(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); return b, draft(rec, b, hearing(rec, b, days=2), held_by=rec.me['id'], held_at=after(hours=-2))
    t = P(p, mine); b, d = t.x; l = names(t, ('nx-letgo', '')); ok(l.inner_text() == 'Give it back to Kevin', 'let go: given to somebody who does not lead the bill', l.inner_text()); t.pg.wait_for_timeout(1700); l.click();      # it opens under the finger: sooner than two seconds, that press is held (late press)
    t.pg.wait_for_timeout(1300); ok(d['held_by'] is None and 'is back with Kevin' in t.said() and not [j for j in t.jobs() if j.startswith(key(b))], 'let go: back with Kevin, and off my list', [t.said(), t.jobs()]); print('   ', t.said()); t.done('let go, not a lead')
    t = P(p, mine); b, d = t.x; l = names(t, ('nx-letgo', '')); t.breaks('rpc/set_letter_holder*', 'POST'); t.pg.wait_for_timeout(1700); l.click(); t.pg.wait_for_timeout(1300); ok(d['held_by'] == t.rec.me['id'] and [j for j in t.jobs() if j.startswith(key(b))] and 'back with' not in t.said(), 'let go fails: it is still with me, and the line says so', [t.said(), t.jobs()]); t.done('let go fails', ('500', 'no answer'))
@test
def admins_bill_taken(p):
    """an admin who is away had opened it: whoever takes the bill over has the testimony too"""
    def setup(rec): quiet(rec); plain(rec); rec.me.update(can_approve=True); a = by(rec, 'KV'); a.update(is_admin=True); b = fresh(rec); lead(rec, b, a['id']); return b, draft(rec, b, hearing(rec, b, days=2), held_by=a['id'], held_at=after(hours=-2))
    t = P(p, setup); b, d = t.x; me, kv = t.rec.me['id'], by(t.rec, 'KV')['id']; t.leaf(b); t.press('#v-bill [data-do=takeover]', 1500); ok(t.leads(b) == [me] and d['held_by'] == me and key(b) + ' write' in t.jobs(), 'taken over: the bill and its testimony', [t.leads(b), d['held_by'] == kv, t.jobs(), t.said()]); print('   ', t.said())
    t.press(UNDO, 1600); ok(t.leads(b) == [kv] and d['held_by'] == kv, 'taken over: Undo puts both back', [t.leads(b), t.said()]); t.done('taken over')
@test
def who_came_off(p):
    """somebody who leads neither hands a bill of two leads over: both are named"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id'], by(rec, 'PH')['id']); hearing(rec, b, days=2); return b
    t = P(p, setup); b = t.x; j = t.js("n => window.__nextup.M.jobsFor(n).find(x => x.kind === 'write').id", key(b)); s = t.js("async ([id, who]) => (await (await import('/nextup2/act.js')).give(id, who)).say", [j, 'Rick']); ok(('not Kevin and Patti' in s or 'not Patti and Kevin' in s) and 'Rick leads' in s, 'handed over: who came off is said', s); print('   ', s)
@test
def sent_back_and_given(p):
    """who has it is written on the same row as what was asked for: that is not a new request"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id'], by(rec, 'KV')['id']); return b, draft(rec, b, hearing(rec, b, days=2), review_note='Say what it costs.', submitted_by=rec.me['id'], submitted_at=after(hours=-30), held_by=rec.me['id'], held_at=after(minutes=-3), updated_at=after(minutes=-3))
    t = P(p, setup); b, d = t.x; c = t.js("n => window.__nextup.M.jobsFor(n).find(x => x.kind === 'fix').comment", key(b)); ok(c['text'] == 'Say what it costs.' and c['at'] is None, 'sent back: no time is said when nobody knows it', c); t.leaf(b); ok('asked for a change' in t.text('#v-bill') or 'sent back for a change' in t.text('#v-bill'), 'sent back: the request itself stands', t.text('#v-bill')[:300]); t.done('sent back, given')
@test
def not_an_admin(p):
    """the same for somebody who is no admin and approves nothing: a lead added, testimony opened, the alert choice, a note corrected"""
    def setup(rec): plain(rec); return shared(rec)
    t = P(p, setup); b, d = t.x; me, pt = t.rec.me['id'], by(t.rec, 'PH')['id']; write(t); ok(d['held_by'] == me, 'staff: opened, and it is mine', t.said()); l = alerts_page(t); l.click(); t.pg.wait_for_timeout(900); ok(t.rec.me['alerts_for'] == 'lead', 'staff: alerts for the bills I lead'); t.js("() => window.__nextup.APP.shut?.()")
    t.talk(f"leg:{next(l['id'] for l in t.rec.data['legislators'] if l.get('active') is not False)}|bill:{key(b)}"); t.pg.fill('#talk-said', 'Asked about the cost.'); t.press('#leaf [data-do=talk-save]', 1200); n = [x for x in t.rec.data['legislator_notes'] if x.get('body') == 'Asked about the cost.']; ok(len(n) == 1 and n[0]['advocate_id'] == me, 'staff: a note', t.said()); t.done('staff')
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
    t.js("async () => { await (await import('/nextup2/live.js')).again(); }"); ok(len(seen) == 2 and new(seen[1]), 'read again: the same', seen); t.done('opening')

# ---------- what was switched on for the team on 26 Dec 2026 (nextup2/soon.js, R-440): since your last visit, the hearing's own page, the bill's line and its page's order ----------
LAPTOP, PHONE = (1440, 900), (390, 844)
HOLD = 'The committee on HLT deferred the measure.'
def line_of(rec, b, title, **when): rec.data['activity_log'].append({'id': 900000 + len(rec.data['activity_log']), 'bill_id': b['id'], 'title': title, 'details': None, 'type': 'status', 'source': 'auto', 'advocate_id': None, 'occurred_at': after(**when), 'created_at': after(**when)})
def mine_quiet(rec):
    """one bill of mine, nothing on the calendar, and one line of the Capitol's from two days ago"""
    quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); rec.data['activity_log'][:] = [r for r in rec.data['activity_log'] if r['bill_id'] != b['id']]; line_of(rec, b, HOLD, days=-2); return b
def kept(t): return t.js("() => { const k = Object.keys(localStorage).find(k => k.startsWith('nu2:since:')); return k ? JSON.parse(localStorage.getItem(k)) : null; }")
def come_back(t, hours=5, began=None):
    """leave the page, let time pass on the device's own record, and open it again: a second visit as the device sees one"""
    t.pg.goto(L.BASE + '/nextup2/since.css'); t.js("([h, b]) => { const k = Object.keys(localStorage).find(k => k.startsWith('nu2:since:')), v = JSON.parse(localStorage.getItem(k)); v.seen = Date.now() - h * 36e5; if (b) v.from = Date.now() - b * 36e5; localStorage.setItem(k, JSON.stringify(v)); }", [hours, began])
    t.pg.goto(L.BASE + '/nextup2.html'); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000); t.pg.wait_for_timeout(1500)
news = lambda t: t.js("() => { const s = document.querySelector('.nx-since .sn'); return s ? s.getAttribute('aria-label') + ': ' + s.textContent.replace(/\\s+/g, ' ') : ''; }")
# The phone says the news in one line over the job. The laptop's first page says only what takes work away (work_goes_away); the rest is in the list and on Big Picture (R-451).
def told(t, w): return news(t) if w < 1000 else panel(t)
def panel(t): t.js("() => window.__nextup.APP.leaf('since')"); t.pg.wait_for_timeout(600); return t.text('#leaf')
def wide(t): return t.js("() => document.documentElement.scrollWidth - innerWidth")

@test
def since_second_visit(p):
    for w, h in (LAPTOP, PHONE):
        t = P(p, mine_quiet, w=w, h=h); b = t.x; v = kept(t)
        ok(not news(t) and v and v.get('based'), f'since {w}: the first visit says nothing, and marks what was there', [news(t), v and list(v)])
        line_of(t.rec, b, 'The committee on HLT recommend(s) that the measure be PASSED, unamended. The votes were as follows: 5 Aye(s): a; 0 No(es): none.', minutes=-1); come_back(t)
        if w > 999: ok(not news(t), f'since {w}: a result takes no work away, so the first page of a laptop leaves it to Big Picture', news(t))
        s = told(t, w); ok('Passed' in s and 'On hold' not in s, f'since {w}: the second says what came in between, and not what was there before', s); ok(wide(t) <= 0, f'since {w}: nothing sideways', wide(t))
        r = panel(t); ok('Passed' in r and '1 thing on your bills' in r and 'On hold' not in r, f'since {w}: the panel lists it', r[:300])
        t.pg.reload(); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000); t.pg.wait_for_timeout(1500); ok('Passed' in told(t, w), f'since {w}: a reload is the same visit', told(t, w))
        come_back(t); ok('Passed' not in told(t, w), f'since {w}: the visit after does not tell it again', told(t, w))
        line_of(t.rec, b, 'Act 12, on 12/26/2026 (Gov. Msg. No. 1).', minutes=-1); come_back(t, hours=24 * 30, began=24 * 31); s = told(t, w)
        ok(s.startswith('In the last 7 days') and 'It is law' in s, f'since {w}: after a month away it says how far back it reaches', s); t.done(f'since {w}')

@test
def since_comes_with_the_page(p):
    """the news is worked out from what every load reads anyway: it asks for nothing of its own, so it cannot arrive late and push a button down under a finger. Unread, it does not say nothing happened"""
    import urllib.parse
    asked, how = [], {'do': 'answer'}
    def log(r):
        u = urllib.parse.unquote(r.request.url)
        if 'occurred_at=' in u and 'source=eq.team' not in u: asked.append(u)
        if how['do'] == 'fail' and 'details' in u and 'occurred_at=gt.' in u: return r.fulfill(status=500, content_type='application/json', headers={'access-control-allow-origin': '*'}, body='{"message":"canceling statement due to statement timeout"}')
        return r.fallback()
    t = P(p, mine_quiet, before=lambda pg: pg.route(REST + 'activity_log*', log))
    ok(not [u for u in asked if 'occurred_at=lt.' in u], 'no question of its own: the log is not read a second time for the news', [u[-200:] for u in asked])
    line_of(t.rec, t.x, 'Act 12, on 12/26/2026.', minutes=-1); come_back(t); ok('It is law' in panel(t) and not [u for u in asked if 'occurred_at=lt.' in u], 'a second visit: the news is there, from the load', news(t))
    how['do'] = 'fail'; come_back(t); r = panel(t); ok('Nothing has happened' not in r and 'could not be read' in r, 'failed: it says so, not that nothing happened', r[:200]); ok(t.text(), 'failed: the page itself stands', t.text()[:100])
    t.done('since, unread', ('500', 'statement timeout', 'what changed lately', 'recentEvents'))

PASSED = 'The committee on HLT recommend(s) that the measure be PASSED, unamended. The votes were as follows: 5 Aye(s): a; 0 No(es): none.'
def sight(t, seen): t.js("v => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => v === 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); }", 'visible' if seen else 'hidden')
def later(t, minutes): t.js("m => { const n = Date.now; Date.now = () => n() + m * 6e4; }", minutes)      # the device's clock goes on
def left_open(t, hours=5, during=None):
    """the tab is left open and out of sight, time passes, something happens, and it is looked at again"""
    sight(t, False); later(t, hours * 60)
    if during: during()
    sight(t, True); t.pg.wait_for_timeout(2500)
def looks(t): later(t, 6); sight(t, True); t.pg.wait_for_timeout(2500)      # back to the tab after six minutes: everything is read again (nextup2/live.js)
def elsewhere_and_back(t): t.js("() => window.__nextup.APP.go('week')"); t.pg.wait_for_timeout(500); t.js("() => window.__nextup.APP.go('next-up')"); t.pg.wait_for_timeout(900)
def to_file(rec):
    b = mine_quiet(rec); draft(rec, b, hearing(rec, b), 'approved', submitted_by=rec.me['id'], approved_by=by(rec, 'KR')['id']); return b

@test
def since_waits_on_the_phone(p):
    """the box stands over the open job on the phone: news that arrives by itself waits for a press, or it pushes the job's buttons down under a finger"""
    top = lambda t: t.pg.locator('#v-next-up .open [data-do=finish]').first.bounding_box()['y']
    lines = lambda t: t.js("async () => (await import('/staff6/data.js')).S.recentEvents.filter(e => /PASSED/.test(e.title)).length")
    for w, h in (LAPTOP, PHONE):
        t = P(p, to_file, w=w, h=h); b = t.x; y = top(t); ok(not news(t), f'late news {w}: nothing to tell at first', news(t))
        left_open(t, during=lambda: line_of(t.rec, b, PASSED, seconds=-1))
        ok(lines(t) == 1, f'late news {w}: the page has read the line', lines(t))
        if w > 999: ok(abs(top(t) - y) < 1 and 'Passed' in panel(t), f'late news {w}: it is in the list, and the main button has not moved', [y, top(t), panel(t)[:200]]); t.done(f'late news {w}'); continue
        ok(not news(t) and abs(top(t) - y) < 1, f'late news {w}: the main button has not moved', [y, top(t), news(t)])
        ok('PASSED' not in str(kept(t).get('shown')) and 'Passed' not in str(kept(t).get('shown')), f'late news {w}: and what was held back does not count as told', kept(t).get('shown'))
        looks(t); ok(not news(t) and abs(top(t) - y) < 1, f'late news {w}: nor at the next look', [y, top(t), news(t)])
        elsewhere_and_back(t); ok('Passed' in news(t), f'late news {w}: another page and back, and it is there', news(t))
        y = top(t); left_open(t); s = news(t); ok('Passed' in s and abs(top(t) - y) < 1, f'late news {w}: a new visit does not take the box away under a finger either', [y, top(t), s])
        t.press('.nx-since .sn-one', 900); r = t.text('#leaf'); ok('Passed' in r and 'Nothing' not in r, f'late news {w}: pressing the box held over still opens what it names', r[:200])
        t.js("() => window.__nextup.APP.close()"); t.pg.wait_for_timeout(600); elsewhere_and_back(t); ok(not news(t), f'late news {w}: after that it is gone', news(t)); t.done(f'late news {w}')

@test
def since_posted_and_called_off(p):
    """a hearing posted and called off within one visit: said, not just gone"""
    t = P(p, mine_quiet, w=390, h=844); b = t.x; come_back(t)      # a first visit ever tells nothing, so this is the second
    h = hearing(t.rec, b); h['notice_posted_at'] = after(seconds=-1); h['updated_at'] = after(seconds=1)
    looks(t); elsewhere_and_back(t); ok('Hearing' in news(t) and 'called off' not in news(t), 'called off: first the hearing is posted', news(t))
    h.update(status='cancelled', updated_at=after(seconds=2)); looks(t); elsewhere_and_back(t); s = news(t); ok('Hearing called off' in s, 'called off: the same visit says so', s)
    come_back(t); ok(not news(t), 'called off: told once, the visit after does not say it again', news(t)); t.done('called off')

def shared_meeting(rec):
    """two bills of mine in one meeting; the Capitol took the first off it before anybody looked"""
    quiet(rec); l = [fresh(rec, 0), fresh(rec, 1)]; [lead(rec, b, rec.me['id']) for b in l]; hs = [hearing(rec, b, days=4) for b in l]; hs[1]['scheduled_at'] = hs[0]['scheduled_at']
    for h in hs: h['notice_posted_at'] = after(days=-4)
    hs[0]['status'] = 'cancelled'; return l, hs
@test
def since_one_meeting_two_bills(p):
    """what was on their calendar is the bill in the meeting, not the meeting: an old cancellation is not told as new"""
    t = P(p, shared_meeting, w=390, h=844); (a, b), (ha, hb) = t.x; come_back(t); ok('called off' not in news(t), 'one meeting: a bill taken off before the first visit is not news at the second', news(t))
    hb.update(status='cancelled', updated_at=after(seconds=2)); come_back(t); r = panel(t); ok(r.count('Hearing called off') == 1 and b['nickname'] in r and a['nickname'] not in r, 'one meeting: the other one, called off now, is said, and only it', r[:300]); t.done('one meeting')

@test
def since_moved_then_called_off(p):
    """a hearing moved and then called off is one called-off hearing, at the time it was last set for"""
    day = lambda t, h: t.js("async x => window.__nextup.M.date((await import('/nextup2/time.js')).toT(x))", h['scheduled_at'])
    for across in (False, True):      # moved and called off within one visit, or with a visit beginning in between
        tag = 'moved, then off' + (', over two visits' if across else ''); t = P(p, mine_quiet, w=390, h=844); b = t.x; come_back(t)
        h = hearing(t.rec, b, days=4); h['notice_posted_at'] = after(seconds=-1); looks(t)
        h['status'] = 'cancelled'; new = hearing(t.rec, b, days=5); new['notice_posted_at'] = after(seconds=1)
        if across: come_back(t)
        else: looks(t)
        elsewhere_and_back(t); ok('Hearing moved' in news(t) and 'called off' not in news(t), f'{tag}: first it is moved', news(t))
        new['status'] = 'cancelled'; looks(t); r = panel(t); ok(r.count('Hearing called off') == 1 and f'It was set for {day(t, new)}' in r and f'It was set for {day(t, h)}' not in r, f'{tag}: said once, for the new time', r[:300]); t.done(tag)

def out_of_sight(pg): pg.add_init_script("if (location.pathname.endsWith('nextup2.html') && sessionStorage.getItem('hide')) { sessionStorage.removeItem('hide'); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); }")
def with_hearing(rec):
    """its testimony is already filed: that the hearing was on the calendar is then all that tells it was called off"""
    b = mine_quiet(rec); h = hearing(rec, b, days=4); h['notice_posted_at'] = after(days=-1); draft(rec, b, h, 'filed', submitted_by=rec.me['id'], filed_by=rec.me['id']); return b, h
@test
def since_begun_out_of_sight(p):
    """a second visit that starts in a tab nobody is looking at is one visit: what was called off is still said, and nothing counts as told until the tab is looked at"""
    t = P(p, with_hearing, before=out_of_sight, w=390, h=844); b, h = t.x; come_back(t)
    h.update(status='cancelled', updated_at=after(seconds=2)); t.js("() => sessionStorage.setItem('hide', '1')"); come_back(t)
    t.js("() => window.__nextup.APP.draw()"); t.pg.wait_for_timeout(400); v = kept(t)
    ok(v.get('base') and not v.get('shown'), 'out of sight: drawn again, the calendar of the visit before is still known, and nothing is told', [v.get('base'), v.get('shown')])
    sight(t, True); t.pg.wait_for_timeout(1500); s = news(t); ok('Hearing called off' in s, 'out of sight: looked at, it is said', s)
    ok('called off' in str(kept(t).get('shown')), 'out of sight: and now it counts as told', kept(t).get('shown'))
    come_back(t); ok(not news(t), 'out of sight: the visit after does not say it again', news(t)); t.done('out of sight')

@test
def since_not_under_a_hand(p):
    """a tab left open and typed in again: the new visit is drawn when the box is left, not under the hand"""
    box = lambda t: t.js("() => [document.activeElement.tagName, document.activeElement.value || '']")
    t = P(p, to_file); b = t.x; t.js("n => window.__nextup.APP.leaf('bill', n)", key(b)); t.pg.wait_for_timeout(900)
    t.js("n => window.__nextup.APP.to('#bill/' + n.replace(' ', '') + '/messages')", key(b)); t.pg.wait_for_timeout(700); t.pg.locator('#v-bill textarea').first.click(); t.pg.keyboard.type('Half a sentence ')
    left_open(t, during=lambda: line_of(t.rec, b, PASSED, seconds=-1)); t.pg.keyboard.type('and the rest'); t.pg.wait_for_timeout(300)
    ok(box(t) == ['TEXTAREA', 'Half a sentence and the rest'], 'typing: in a bill, the words stay in order', box(t)); t.done('typing in a bill')
    def review(rec): quiet(rec); rec.me.update(can_approve=True); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); draft(rec, b, hearing(rec, b), 'review', submitted_by=by(rec, 'KV')['id'], submitted_at=after(hours=-2)); return b
    t = P(p, review); t.press('#v-next-up .open [data-do=nx-change]', 600); t.pg.keyboard.type('Say what it ')
    left_open(t); t.pg.keyboard.type('costs'); t.pg.wait_for_timeout(300)
    ok(box(t) == ['TEXTAREA', 'Say what it costs'], 'typing: Ask for a change keeps the box and every word', box(t)); t.done('typing a change')

def not_mine_yet(rec):
    """a bill Kevin leads that passed five days ago, and one of mine with nothing on it"""
    mine = mine_quiet(rec); b = fresh(rec, 1); lead(rec, b, by(rec, 'KV')['id']); rec.data['activity_log'][:] = [r for r in rec.data['activity_log'] if r['bill_id'] != b['id']]; line_of(rec, b, PASSED, days=-5); return mine, b
@test
def since_newly_mine(p):
    """a bill that becomes yours does not bring its old news as new; a late result on a bill that was yours already is still told"""
    t = P(p, not_mine_yet, w=390, h=844); mine, b = t.x; lead(t.rec, b, t.rec.me['id']); come_back(t)
    ok(not news(t), 'newly mine: what happened before the last visit is not news', news(t)); ok('Passed' not in panel(t), 'newly mine: nor in the list', t.text('#leaf')[:300])
    line_of(t.rec, mine, PASSED, days=-3); come_back(t); s = news(t); ok('Passed' in s and mine['nickname'] in s and b['nickname'] not in s, 'newly mine: a late result on a bill of mine is still told', s)
    come_back(t); ok(not news(t), 'newly mine: and the old one stays quiet after', news(t)); t.done('newly mine')

def heard_setup(rec):
    quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id'], by(rec, 'KV')['id']); h = hearing(rec, b, days=1, due=2 / 24); return b, h
def said_at(t): return [x for x in t.rec.data['bill_messages'] if x['bill_id'] == t.x[0]['id'] and str(x['body']).startswith('At the hearing: ')]
@test
def hearing_from_week(p):
    for w, h in (LAPTOP, PHONE):
        t = P(p, heard_setup, w=w, h=h, march=True); b, row = t.x; n = key(b)
        t.js("() => window.__nextup.APP.go('week')"); t.pg.wait_for_timeout(700)
        hid = t.js("n => window.__nextup.M.hearingsOf(n)[0].id", n); t.press(f'#v-week .wk-hear[data-hearing="{hid}"] .wk-open', 700); head = t.text('#v-hearing'); t.js("h => window.__nextup.APP.to(`#hearing/${h}/points`)", hid); t.pg.wait_for_timeout(700)
        if t.pg.locator('#leaf .hd-go').count(): t.press('#leaf .hd-go', 900)
        s = head + t.text('#v-hearing'); ok(t.pg.url.endswith(f'#hearing/{hid}/points') and b['nickname'] in s and '325' in s and 'What did you hear' in s, f'hearing {w}: it opens from Week, with the bill and the box', [t.pg.url, s[:200]]); ok(wide(t) <= 0, f'hearing {w}: nothing sideways', wide(t))
        t.pg.locator('#v-hearing textarea').fill('Chair asked about the cost.'); t.breaks('bill_messages*', 'POST'); t.press('#v-hearing [data-do=heardsave]', 1200)
        ok(not said_at(t) and t.pg.locator('#v-hearing textarea').input_value() == 'Chair asked about the cost.', f'hearing {w}: a save that fails keeps the words', [said_at(t), t.said()]); t.mend()
        t.press('#v-hearing [data-do=heardsave]', 1500); ok(len(said_at(t)) == 1 and said_at(t)[0]['advocate_id'] == t.rec.me['id'] and 'Saved on' in t.said(), f'hearing {w}: the note goes to the bill', [said_at(t), t.said()])
        t.reload(); t.pg.wait_for_timeout(500); ok('Chair asked about the cost.' in t.text('#v-hearing'), f'hearing {w}: and is there after a reload of the page', t.text('#v-hearing')[:300])
        t.press('#v-hearing [data-do=pageback]', 900); ok(t.pg.url.endswith('#week' if w > 1000 else f'#hearing/{hid}'), f'hearing {w}: the button goes back: to Week, on a phone from the line to its hearing', t.pg.url)
        t.done(f'hearing {w}', ('500', 'no answer'))

@test
def bill_page_order(p):
    def setup(rec):
        quiet(rec); a, b = fresh(rec, 0), fresh(rec, 1); [lead(rec, x, rec.me['id']) for x in (a, b)]; hearing(rec, a, days=2); return a, b
    top = lambda t, s: t.js("s => { const e = document.querySelector('#v-bill ' + s); return e && e.getClientRects().length ? e.getBoundingClientRect().top + scrollY : null; }", s)
    for w, h in (LAPTOP, PHONE):
        t = P(p, setup, w=w, h=h, march=True); a, b = t.x      # in session: out of it Bills has no list to say it in
        t.js("n => window.__nextup.APP.open('bill', n)", key(a)); t.pg.wait_for_timeout(1200)
        path, l = top(t, ':is(.pa-full, .pa-bar)'), t.js("() => [...document.querySelectorAll('#v-bill .ln-row b')].map(e => e.innerText.trim())"); ok(path is not None and path < top(t, '.ln-row') and l == ['Testimony', 'Talking points', 'Messages', 'Who decides next', 'History and facts'], f'bill {w}, hearing posted: the way through the session, then the five lines, testimony first', [path, l]); ok(wide(t) <= 0, f'bill {w}: nothing sideways', wide(t))
        t.js("n => window.__nextup.APP.open('bill', n)", key(b)); t.pg.wait_for_timeout(1200)
        ok(t.js("() => [...document.querySelectorAll('#v-bill .ln-row b')].map(e => e.innerText.trim())") == l and re.search('None|earlier one', t.text('#v-bill .ln-row')), f'bill {w}, no hearing: the same lines in the same places, and Testimony says what there was before', t.text('#v-bill .ln-list')[:200])
        t.js("() => window.__nextup.APP.go('bills')"); t.pg.wait_for_timeout(900); ok(t.pg.locator('#v-bills .li-r').count() > 0 and 'by' in t.text('#v-bills .li-r'), f'bill {w}: and the list of Bills says what comes next on each', t.text('#v-bills')[:200]); t.done(f'bill {w}')

GROUPS = [['work_goes_away'], ['kept_in_sight', 'one_count_of_jobs'], ['leads_together', 'lead_swapped', 'lead_save_fails'], ['lead_somebody_first', 'bill_handed_over', 'begun_is_mine', 'begun_undone'], ['begun_by_somebody_first', 'begun_at_the_same_moment', 'begin_fails', 'given_to_a_person'], ['with_who_holds_it', 'alerts_only_mine', 'note_with_a_teammate'], ['note_somebody_first', 'promised_day', 'promised_to_a_teammate'], ['note_box_after_an_answer', 'team_names_as_before', 'promise_not_kept', 'opens_without_the_whole_log'], ['let_go', 'admins_bill_taken', 'who_came_off'], ['sent_back_and_given', 'not_an_admin', 'sent_while_open'], ['since_second_visit', 'since_comes_with_the_page'], ['since_waits_on_the_phone', 'since_posted_and_called_off'], ['since_one_meeting_two_bills', 'since_moved_then_called_off'], ['hearing_from_week', 'bill_page_order'], ['since_begun_out_of_sight', 'since_not_under_a_hand', 'since_newly_mine']]
@test
def kept_in_sight(p):
    """approved and unanswered testimony stays in Team, a miss names who had it, and a job given away can be told there and then (R-440)"""
    def setup(rec):
        quiet(rec); rec.data['bill_assignments'][:] = []; rec.data['testimony_drafts'][:] = []; rec.data['bill_messages'] = []; rec.data['hearings'][:] = []
        me, kv, ph = rec.me['id'], by(rec, 'KV')['id'], by(rec, 'PH')['id']; signs(rec); l = [fresh(rec, i) for i in range(6)]; [lead(rec, b, me) for b in l]; sent = dict(submitted_by=kv, submitted_at=after(days=-2)); ok_ = dict(approved_by=me, approved_at=after(hours=-20))
        draft(rec, l[0], hearing(rec, l[0], days=-0.1), 'approved', **sent, **ok_); draft(rec, l[1], hearing(rec, l[1], days=-0.1), 'filed', filed_by=kv, filed_at=after(hours=-5), **sent, **ok_)
        draft(rec, l[2], hearing(rec, l[2], days=-0.1), held_by=ph, held_at=after(days=-2)); draft(rec, l[3], hearing(rec, l[3], days=-0.1), 'review', **sent)
        for b in l[4:]: draft(rec, b, hearing(rec, b, days=2))
        return l
    t = P(p, setup, march=True); l = t.x; a, f, held, wait, g, h = map(key, l); first = lambda ini: by(t.rec, ini)['full_name'].split()[0]
    t.press('#v-next-up .nx-all', 600); s = t.text('#leaf'); ok('On record' in s and 'Not known if it went in' in s and a in s, 'unknown: whoever approved it is told in All with you', s[-400:]); t.pg.keyboard.press('Escape'); t.pg.wait_for_timeout(300)
    t.js("() => window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(900); s = t.text('#page aside')
    ok(f'Not known if it went in, with {first("KV")}' in s and a in s and f not in s, 'unknown: in the team’s day, with whom to ask, and nothing filed is named', s)
    ok(f'with {first("PH")}' in s and held in s, 'miss: testimony never sent is with whoever it was given to', s)
    ok(re.search(r'waited for approval, with [^,.]+, [A-Z]\w+ or ', s), 'miss: what waited for approval names everybody it waited for', s)
    t.leaf(l[0]); ok(re.search('Not known if it went in|has to say if it was filed|Did it go in', t.text('#v-bill')), 'unknown: the bill says so too', t.text('#v-bill')[:600])
    jid = t.js("n => window.__nextup.M.jobsFor(n).find(x => x.kind === 'write').id", g); j2 = t.js("n => window.__nextup.M.jobsFor(n).find(x => x.kind === 'write').id", h)
    t.js("() => window.__nextup.APP.close(true)"); t.js("([i, w]) => window.__nextup.APP.verbs.give(i, w)", [j2, first('PH')]); t.pg.wait_for_timeout(1500); t.js("([i, w]) => window.__nextup.APP.verbs.give(i, w)", [jid, first('PH')]); t.pg.wait_for_timeout(1500)
    ok('has not been told' in t.said() and f'Tell {first("PH")}' in t.said() and not t.rec.data['bill_messages'], 'tell: offered beside Undo, and nothing is sent by itself', t.said())
    if t.pg.locator('[data-do=tellmate]:visible').count():
        t.press('[data-do=tellmate]:visible', 900); t.press('#leaf [data-do=nudge-gave]', 1500); m = t.rec.data['bill_messages']; ok(len(m) == 1 and f'I gave you {g}' in m[0]['body'] and h not in m[0]['body'], 'tell: one press sends what was written, about the one that was given', m)      # it says what was given, not what else is due (R-451)
        ok(f'{first("PH")} will see it' in t.said(), 'tell: and the line says who sees it', t.said()); t.js("() => window.__nextup.APP.close(true)"); t.pg.wait_for_timeout(500); d = t.text('#v-next-up'); ok(f'{g} given to {first("PH")}. {first("PH")} has not' not in d, 'tell: the done line stops saying it', d[-400:])
    mail = lambda hours: t.js("([n, h]) => { const M = window.__nextup.M, b = M.bill(n); return M.mail({ id: 'x', bill: n, kind: 'ask', ids: [], b: { ...b, gate: { id: 'lateral', name: 'lateral', t: M.now() + h } } }).join(' '); }", [g, hours])
    ok(re.search(r' by \w+day, \w+ \d+, the last day', mail(72)) and ' before ' not in mail(72), 'email: by the last day', mail(72)); ok(re.search(r' today, [A-Z]\w+ \d+, the last day', mail(0)), 'email: on the day itself, today', mail(0))
    t.done('kept in sight')
@test
def one_count_of_jobs(p):
    """“Give it to” and Team count a person's jobs the same way: as many as stand on that person's own Next Up (R-440, R-451)"""
    t = P(p, None, march=True)
    r = t.js("async () => { const M = window.__nextup.M, K = (await import('/nextup2/kit.js')).KIT; return M.people().map(p => ({ p, says: K.jobsOf(p), lines: M.mine(p).length, bills: M.mine(p).reduce((n, j) => n + 1 + (j.more || []).length, 0) })); }")
    ok(any(x['bills'] > x['lines'] for x in r) and all((x['says'].split()[0] == str(x['lines']) if x['lines'] else x['says'].startswith('Nothing due now')) for x in r), 'count: as many as on their own Next Up', r); t.done('one count')

if __name__ == '__main__':
    if '--groups' in sys.argv: print('\n'.join(','.join(g) for g in GROUPS)); assert sorted(sum(GROUPS, [])) == sorted(T), 'a test is in no group'; sys.exit(0)
    with sync_playwright() as p:
        for k, f in T.items():
            if ONLY and k not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
