# Next Up 2 LIVE (R-440): "I am away until" on the real path (no ?demo), at ?try=1, against the fake Supabase. The table team_away answers here as migration 224 made it (tests/fake_supa.py).
# Each press is one write, it is read back after a reload, Undo takes it back, somebody else first and a failed save are said, and off (no ?try=1) the table is not even asked for.
#   python3 tests/nextup2_away.py [base] [--only=name,name]     base defaults to http://127.0.0.1:8833
import sys, pathlib, uuid, datetime
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import nextup2_live as L
from nextup2_live import sync_playwright, ok, quiet, lead, by, fresh, hearing, draft, after, key, plain, res, ONLY
from nextup2_connect import P
T = {}
def test(f): T[f.__name__] = f; return f
HST = lambda days: (datetime.datetime.utcnow() - datetime.timedelta(hours=10) + datetime.timedelta(days=days)).strftime('%Y-%m-%d')
KEYS = {'id', 'advocate_id', 'until', 'takes', 'set_by'}

class A(P):
    def __init__(self, p, setup, at='?try=1', **k): super().__init__(p, setup, at=at, **k)
    def rows(self): return self.rec.data.get('team_away', [])
    def sent(self, method): return [w['body'] for w in self.rec.writes_to('team_away', method)]
    def of(self, who): return sorted(self.js("p => window.__nextup.M.state().jobs.filter(j => !j.done && !j.soon && j.ids.includes(p)).map(j => j.bill + ' ' + j.kind)", by(self.rec, who)['id'] if len(who) < 4 else who))
    def me_leaf(self): self.pg.keyboard.press('Escape'); self.pg.wait_for_timeout(500); self.press('#me', 600)
    def mate(self, who): self.pg.keyboard.press('Escape'); self.pg.wait_for_timeout(500); self.js("w => window.__nextup.APP.leaf('person', w)", who); self.pg.wait_for_timeout(700)
    def fill(self, to, day=2):
        if to is not None: self.pg.select_option('#away-to', by(self.rec, to)['id'] if to else '')
        self.pg.wait_for_timeout(250); self.pg.select_option('#away-until', index=day); self.pg.wait_for_timeout(250); return self.pg.input_value('#away-until')
    def look(self): self.js("() => document.dispatchEvent(new Event('visibilitychange'))"); self.pg.wait_for_timeout(1500)
    def undo(self): self.press('#undo [data-do=undo]', 1300)
def row(rec, who, to=None, until=3, since=-24, said=None, **k):
    s = after(hours=since); r = {'id': str(uuid.uuid4()), 'advocate_id': by(rec, who)['id'] if len(who) < 4 else who, 'since': s, 'until': HST(until), 'takes': by(rec, to)['id'] if to and len(to) < 4 else to, 'set_by': (by(rec, said)['id'] if said and len(said) < 4 else said) or (by(rec, who)['id'] if len(who) < 4 else who), 'set_at': s, 'ended_at': None, 'taken_back_at': None, **k}
    rec.data.setdefault('team_away', []).append(r); return r
# My own page is a panel; a teammate's is a page since R-451. The form stands on whichever is open.
AT = ':is(#leaf:not([hidden]), #v-teammate:not([hidden]))'
GO, BACK, CHANGE = f'{AT} .nx-awaybox button.btn.main', f'{AT} .nx-awaybox [data-do=away-back]', f'{AT} .nx-awaybox [data-do=away-change]'

def mine(rec, **k): quiet(rec); plain(rec); b = fresh(rec); lead(rec, b, rec.me['id']); return b, draft(rec, b, hearing(rec, b, days=2), **k)
def kevins(rec, **k): quiet(rec); plain(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); return b, draft(rec, b, hearing(rec, b, days=2), **k)

@test
def off_for_the_team(p):
    def setup(rec): x = kevins(rec); row(rec, 'KV', rec.me['id']); return x
    t = A(p, setup, at=''); t.me_leaf(); ok('away' not in t.text('#leaf').lower(), 'off: not a word of it under my name', t.text('#leaf')[:300]); t.mate('Kevin'); ok('is out' not in t.text('#v-teammate') and 'away' not in t.text('#v-teammate').lower() and 'Kevin' in t.text('#v-teammate'), 'off: nor on a teammate’s page', t.text('#v-teammate')[:300])
    ok(not [r for r in t.rec.reads if 'team_away' in r['path']], 'off: the table is not asked for'); ok(key(t.x[0]) + ' write' in t.of('KV') and not t.of(t.rec.me['id']), 'off: Kevin’s work stays Kevin’s, whatever the table says', t.of('KV')); t.look(); ok(not [r for r in t.rec.reads if 'team_away' in r['path']], 'off: nor once a minute'); t.done('off')

@test
def said_and_back(p):
    t = A(p, mine); b, d = t.x; me, jm = t.rec.me['id'], by(t.rec, 'JM')['id']; had = t.of(me); ok(key(b) + ' write' in had, 'I have testimony to write', had)
    t.me_leaf(); t.press('#leaf [data-do=away-open]', 500); day = t.fill('JM'); s = t.text('#leaf .nx-awaypre'); ok('to James' in s and 'Emails and Slack messages still go to you.' in s and not t.rows(), 'the form says what goes to whom, and that messages do not', s); t.shot('form')
    t.press(GO, 1300); w = t.sent('POST'); ok(len(w) == 1 and set(w[0]) == KEYS and [w[0][k] for k in ('advocate_id', 'until', 'takes', 'set_by')] == [me, day, jm, me], 'one press is one row, with nothing in it the database would refuse', w)
    ok(not t.of(me) and key(b) + ' write' in t.of(jm) and 'You are away, back on' in t.text('#leaf .nx-awaybox') and 'You are away, back on' in t.said(), 'the work is with James, and the page says so', [t.of(me), t.of(jm), t.said()])
    t.reload(); ok(not t.of(me) and key(b) + ' write' in t.of(jm) and t.pg.locator('#v-next-up [data-do=away-back]').count() == 1, 'after a reload too, with “I am back” on my own page', [t.of(me), t.text()[:300]]); t.shot('away-self')
    t.press('#v-next-up [data-do=away-back]', 1300); w = t.sent('PATCH'); ok(w == [{'ended_at': 'now'}] and t.rows()[0]['ended_at'] and t.of(me) == had, '“I am back”: one write, by the database’s clock, and it is mine again', [w, t.of(me)])
    t.undo(); ok(t.rows()[0]['ended_at'] is None and not t.of(me), 'Undo: away again', [t.rows(), t.said()]); ok('That did not' not in t.said(), 'and nothing complains', t.said())
    t.press('#v-next-up [data-do=away-back]', 1300); t.reload(); ok(t.of(me) == had and len(t.rows()) == 1, 'back, after a reload', [t.of(me), len(t.rows())]); t.done('said')

@test
def undone(p):
    t = A(p, mine); b, d = t.x; me = t.rec.me['id']; had = t.of(me); t.me_leaf(); t.press('#leaf [data-do=away-open]', 500); t.fill('JM'); t.press(GO, 1300); t.undo()
    ok(t.sent('PATCH') == [{'taken_back_at': 'now'}] and t.rows()[0]['taken_back_at'] and t.of(me) == had and 'I am away until' in t.text('#leaf'), 'Undo: marked as taken back, nothing removed, and I never left', [t.sent('PATCH'), t.of(me)]); t.reload(); ok(t.of(me) == had and 'While you were away' not in t.text(), 'after a reload too, and nobody asks about it', t.text()[:300]); t.done('undone')

@test
def changed(p):
    """“Change” is a new row that carries the start of the first, to the last digit; whoever chose the name stays named; Undo brings the one before back"""
    def setup(rec): x = kevins(rec); row(rec, 'KV', 'JM', until=2, said='LR', since=-30); r = rec.data['team_away'][0]; r['since'] = r['since'].replace('.000Z', '.123456+00:00'); return x
    t = A(p, setup); b, d = t.x; me, first = t.rec.me['id'], dict(t.rows()[0]); ok(key(b) + ' write' in t.of('JM'), 'Kevin’s work is with James', t.of('JM')); t.mate('Kevin'); ok('Set by Lauren' in t.text(f'{AT} .nx-awaybox'), 'it says who said so', t.text(f'{AT} .nx-awaybox'))
    t.press(CHANGE, 500); day = t.fill(None, 5); t.press(GO, 1300); w = t.sent('POST'); ok(len(w) == 1 and set(w[0]) == KEYS | {'since'} and w[0]['since'] == first['since'] and w[0]['until'] == day and w[0]['set_by'] == me, 'only the day: a new row with the same start', w); ok(t.rows()[0] == first and 'Set by Lauren' in t.text(f'{AT} .nx-awaybox'), 'the first row stands untouched, and Lauren still chose James', t.text(f'{AT} .nx-awaybox'))
    t.press(CHANGE, 500); t.pg.select_option('#away-to', me); t.pg.wait_for_timeout(300); t.press(GO, 1300); ok('Set by you' in t.text(f'{AT} .nx-awaybox') and key(b) + ' write' in t.of(me), 'another name: chosen by me, and the work is mine', [t.text(f'{AT} .nx-awaybox'), t.of(me)])
    t.press(CHANGE, 500); t.press(GO, 1300); ok(len(t.sent('POST')) == 2, 'nothing changed in the form: nothing is written', len(t.sent('POST')))
    t.reload(); t.mate('Kevin'); ok(key(b) + ' write' in t.of(me) and 'Set by you' in t.text(f'{AT} .nx-awaybox'), 'all of it after a reload', t.text(f'{AT} .nx-awaybox'))
    t.press(CHANGE, 500); t.pg.select_option('#away-to', by(t.rec, 'LR')['id']); t.pg.wait_for_timeout(300); t.press(GO, 1300); ok(key(b) + ' write' in t.of('LR'), 'to Lauren', t.of('LR')); t.undo(); ok(key(b) + ' write' in t.of(me) and not t.of('LR') and len([r for r in t.rows() if r['taken_back_at']]) == 1, 'Undo of a change: the one before holds again', [t.of(me), t.said()]); t.done('changed')

@test
def somebody_first(p):
    t = A(p, kevins); b, d = t.x; me = t.rec.me['id']; t.mate('Kevin'); t.press(f'{AT} [data-do=away-open]', 500); t.fill('JM'); row(t.rec, 'KV', 'LR', since=0, until=3); t.press(GO, 1300)
    ok(not t.sent('POST') and 'Kevin said that they are away, back' in t.said() and 'Nothing was changed' in t.said() and key(b) + ' write' in t.of('LR'), 'Kevin said it meanwhile: nothing is written over, and the page shows what Kevin said', [t.said(), t.of('LR')]); print('   ', t.said())
    t.rows()[0]['ended_at'] = after(seconds=1); t.press(BACK, 1300); ok(not t.sent('PATCH') and 'Kevin is back already. Nothing was changed.' in t.said() and key(b) + ' write' in t.of('KV'), 'back already: said, and nothing written', [t.said(), t.sent('PATCH')]); print('   ', t.said())
    t.press(f'{AT} [data-do=away-open]', 500); t.fill('JM'); t.press(GO, 1300); ok(len(t.sent('POST')) == 1 and key(b) + ' write' in t.of('JM'), 'said again: a new time away', t.said()); ok('since' not in t.sent('POST')[0], 'with a start of its own', t.sent('POST'))
    row(t.rec, 'KV', 'PH', since=0, until=4, said='LR', set_at=after(minutes=1)); t.undo(); ok(not [r for r in t.rows() if r['taken_back_at']] and 'Lauren said that Kevin is away, back' in t.said() and key(b) + ' write' in t.of('PH'), 'Undo leaves what Lauren said since', [t.said(), t.of('PH')]); print('   ', t.said()); t.done('first')

@test
def not_saved(p):
    t = A(p, mine); me = t.rec.me['id']; had = t.of(me); t.me_leaf(); t.press('#leaf [data-do=away-open]', 500); day = t.fill('JM', 4); t.breaks('team_away*', 'POST'); t.press(GO, 1500); s = t.said()
    ok('did not go through' in s and t.of(me) == had and not t.rows(), 'a save that fails is said, and I am still here', [s, t.of(me)]); ok(t.pg.locator('#away-until').count() == 1 and t.pg.input_value('#away-until') == day and t.pg.input_value('#away-to') == by(t.rec, 'JM')['id'], 'what I chose is still in the form'); t.mend(); t.press(GO, 1300); ok(len(t.rows()) == 1 and not t.of(me), 'pressed again, it is saved', t.said())
    t.breaks('team_away*', 'PATCH'); t.press(BACK, 1500); ok('did not go through' in t.said() and not t.of(me) and t.rows()[0]['ended_at'] is None, '“I am back” that fails: still away, and said', t.said()); t.mend(); t.done('not saved', ('500', 'no answer'))

@test
def not_read(p):
    def setup(rec): x = kevins(rec); row(rec, 'KV', rec.me['id']); return x
    t = A(p, setup, before=lambda pg: L.fail(pg, 'team_away')); ok('could not be read' in t.said() and key(t.x[0]) + ' write' in t.of('KV'), 'the table cannot be read: the page opens, says a part is missing, and moves no work', [t.said(), t.of('KV')]); t.done('not read', ('500', 'no answer'))
    t = A(p, setup); ok(key(t.x[0]) + ' write' in t.of(t.rec.me['id']), 'read once'); L.fail(t.pg, 'team_away'); t.look(); ok(key(t.x[0]) + ' write' in t.of(t.rec.me['id']), 'a look that fails later: what was read before stands', t.of(t.rec.me['id'])); t.done('not read later', ('500', 'no answer'))

@test
def seen_by_everybody(p):
    """somebody says it on another computer: this page has it at its next look, and the line is read once"""
    t = A(p, kevins); b, d = t.x; me = t.rec.me['id']; r = row(t.rec, 'KV', me, since=0); t.look(); ok(key(b) + ' write' in t.of(me), 'the next look brings it', t.of(me)); t.reload(); s = t.text()
    ok('Kevin is away, back' in s and ('of theirs now' in s or t.pg.locator('.nx-awayshort').count()), 'one line says that I have it', s[:400]); ok('For Kevin, back' in s, 'and the job says for whom', s[:500]); t.shot('stand-in')
    if t.pg.locator('.nx-awayshort').count(): t.press('.nx-awayshort', 700)
    t.press('[data-do=away-saw]:visible', 900); t.reload(); ok('of theirs now' not in t.text() and not t.pg.locator('.nx-awayshort').count() and 'For Kevin, back' in t.text(), 'read once, also after a reload, and the work is still mine', t.text()[:400]); ok(not t.rec.writes_to('team_away'), 'reading it writes nothing')
    r['taken_back_at'] = after(); t.look(); ok(not t.of(me) and key(b) + ' write' in t.of('KV'), 'taken back on the other computer: it goes', [t.of(me), t.of('KV')]); t.done('seen')

@test
def what_was_half_done(p):
    """opened, sent and filed for somebody: while they are away it says for whom; on their return what is still open is theirs, though the tracker has the stand-in's name"""
    me = lambda rec: rec.me['id']
    def opened(rec): x = kevins(rec, held_by=me(rec), held_at=after(hours=-2)); return (*x, row(rec, 'KV', me(rec), since=-5))
    t = A(p, opened); b, d, r = t.x; k = key(b); ok(k + ' write' in t.of(me(t.rec)) and 'For Kevin, back' in t.text(), 'opened by me for Kevin: it says for whom', t.text()[:400]); r['ended_at'] = after(hours=-1); t.look(); ok(k + ' write' in t.of('KV') and not t.of(me(t.rec)), 'Kevin is back: Kevin’s again', [t.of('KV'), t.of(me(t.rec))]); t.done('opened')
    def before(rec): x = kevins(rec, held_by=me(rec), held_at=after(hours=-30)); return (*x, row(rec, 'KV', me(rec), since=-5, ended_at=after(hours=-1)))
    t = A(p, before); ok(key(t.x[0]) + ' write' in t.of(me(t.rec)) and not t.of('KV'), 'mine by name before Kevin left: mine still', [t.of(me(t.rec)), t.of('KV')]); t.done('before')
    def later(rec): x = kevins(rec, held_by=me(rec), held_at=after(minutes=-20)); return (*x, row(rec, 'KV', 'JM', since=-5, ended_at=after(hours=-1)))
    t = A(p, later); ok(key(t.x[0]) + ' write' in t.of(me(t.rec)) and not t.of('KV'), 'given to me by Kevin after coming back: mine', [t.of(me(t.rec)), t.of('KV')]); t.done('later')
    def two(rec): x = kevins(rec, held_by=me(rec), held_at=after(hours=-2)); lead(rec, x[0], by(rec, 'KV')['id'], me(rec)); return (*x, row(rec, 'KV', 'JM', since=-5, ended_at=after(hours=-1)))
    t = A(p, two); ok(key(t.x[0]) + ' write' in t.of(me(t.rec)) and not t.of('KV'), 'two leads, and I opened it: mine, as without anybody away', [t.of(me(t.rec)), t.of('KV')]); t.done('two leads')
    def sent(rec): x = kevins(rec, status='approved', submitted_by=me(rec), submitted_at=after(hours=-3), approved_by=by(rec, 'KR')['id'], approved_at=after(hours=-2)); return (*x, row(rec, 'KV', me(rec), since=-5))
    t = A(p, sent); b, d, r = t.x; k = key(b); ok(k + ' file' in t.of(me(t.rec)) and 'For Kevin, back' in t.text(), 'sent by me for Kevin, approved: I file it, for Kevin', [t.of(me(t.rec)), t.text()[:300]]); r['ended_at'] = after(hours=-1); t.look(); ok(k + ' file' in t.of('KV') and not t.of(me(t.rec)), 'Kevin is back: Kevin files it', [t.of('KV'), t.of(me(t.rec))])
    d.update(held_by=me(t.rec), held_at=after(minutes=-5), updated_at=after()); t.look(); ok(k + ' file' in t.of(me(t.rec)) and not t.of('KV'), 'unless Kevin then gives it to me', [t.of('KV'), t.of(me(t.rec))]); t.done('sent')
    def own(rec): x = kevins(rec, status='approved', submitted_by=me(rec), submitted_at=after(hours=-30), approved_by=by(rec, 'KR')['id'], approved_at=after(hours=-2)); return (*x, row(rec, 'KV', 'JM', since=-5, ended_at=after(hours=-1)))
    t = A(p, own); ok(key(t.x[0]) + ' file' in t.of(me(t.rec)) and not t.of('KV'), 'sent by me before Kevin left: I file it, as always', [t.of('KV'), t.of(me(t.rec))]); t.done('own')

@test
def away_again(p):
    """what somebody sent for Kevin the last time is Kevin's again; when Kevin leaves once more it goes to whoever Kevin chose now, and until it is approved the page names the right one to file it"""
    me = lambda rec: rec.me['id']
    def second(status, now=True):
        def setup(rec):
            x = kevins(rec, status=status, submitted_by=me(rec), submitted_at=after(hours=-100)); row(rec, 'KV', me(rec), since=-110, until=1, ended_at=after(hours=-80)); d = x[1]
            if status == 'approved': d.update(approved_by=by(rec, 'KR')['id'], approved_at=after(hours=-90))
            if now: row(rec, 'KV', 'JM', since=-5, until=4)
            return x
        return setup
    t = A(p, second('approved')); k = key(t.x[0]) + ' file'; ok(k in t.of('JM') and k not in t.of(me(t.rec)) and k not in t.of('KV'), 'away again, James chosen: James files it, not whoever sent it the last time', [t.of('JM'), t.of(me(t.rec)), t.of('KV')]); t.done('again')
    FILES = "n => { const M = window.__nextup.M, j = M.state().jobs.find(j => j.bill === n && j.kind === 'approve'); return j && M.filesNext(j); }"
    t = A(p, second('review')); ok(t.js(FILES, key(t.x[0])) == 'James', 'waiting for approval meanwhile: James files it next', t.js(FILES, key(t.x[0]))); t.done('again, waiting')
    t = A(p, second('review', now=False)); ok(t.js(FILES, key(t.x[0])) == 'Kevin', 'Kevin is back: Kevin files it next, as the page will then show', t.js(FILES, key(t.x[0]))); t.done('back, waiting')
    def still(rec): x = kevins(rec, status='review', submitted_by=by(rec, 'JM')['id'], submitted_at=after(hours=-2)); row(rec, 'KV', 'JM', since=-5, until=4); return x
    t = A(p, still); ok(t.js(FILES, key(t.x[0])) == 'James', 'Kevin is still away: whoever sent it files it', t.js(FILES, key(t.x[0]))); t.done('still away')

@test
def away_again_in_practice(p):
    """the same in the practice copy, where it is written down and not read from the testimony"""
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1440, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(L.BASE + '/nextup2.html?demo=1&as=JM', timeout=20000); pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000)
    r = pg.evaluate("""async () => { const { M } = window.__nextup, AW = await import('/nextup2/away.js'), act = await import('/nextup2/act.js'), me = M.meId(), LR = M.idOf('Lauren'), day = '2099-01-01';
      const j = M.state().jobs.find(j => /^(write|fix)$/.test(j.kind) && !j.done && !j.soon && j.d && j.b.leadIds.length === 1 && j.ids.length === 1 && ![me, LR].includes(j.ids[0])); if (!j) return 'nothing to write';
      const p = j.ids[0], next = () => { M.refresh('own'); return M.filesNext(M.state().jobs.find(x => x.d?.id === j.d.id && !x.done)); }, out = [M.nameOfId(p)];
      await AW.set(p, day, me); M.refresh('own'); await act.finish(j.id); out.push(next()); await AW.end(p); out.push(next()); await AW.set(p, day, LR); out.push(next()); return out; }""")
    ok(isinstance(r, list) and r[1] == 'James' and r[2] == r[0] and r[3] == 'Lauren', 'practice: James while away, then theirs, then Lauren the next time', r); ok(not errs, 'practice: no script error', errs[:2]); b.close()

@test
def answer_lost(p):
    """saved, and only the answer went missing: the page shows that I am away, not the form again, and nothing is written twice"""
    t = A(p, mine); me = t.rec.me['id']; n = []; t.me_leaf(); t.press('#leaf [data-do=away-open]', 500); day = t.fill('JM')
    def lose(r):
        if r.request.method != 'POST': return r.fallback()
        n.append(1); w = r.request.post_data_json; s = after(seconds=0); t.rec.data.setdefault('team_away', []).append({**w, 'since': s, 'set_at': s, 'ended_at': None, 'taken_back_at': None}); r.abort()
    t.pg.route(L.fake_supa.HOST + '/rest/v1/team_away*', lose); t.press(GO, 2500); s = t.said()
    ok('shows what was saved' in s and len(n) == 1, 'it does not claim that nothing was saved', [s, n]); ok('You are away, back on' in t.text('#leaf .nx-awaybox') and not t.pg.locator('#away-until').count() and not t.of(me), 'and shows that I am away', [t.text('#leaf .nx-awaybox'), t.of(me)]); t.done('lost', ('Failed to', 'fetch', 'ERR_FAILED', 'TypeError'))

@test
def over_midnight(p):
    """the form was opened yesterday: the day that is shown is the day that is saved, and a press on a day that is gone saves nothing"""
    t = A(p, mine); me = t.rec.me['id']; t.me_leaf(); t.press('#leaf [data-do=away-open]', 500); t.fill('JM', 0); old = t.pg.input_value('#away-until')
    t.js("() => { const now = Date.now; Date.now = () => now() + 864e5 * 4; }"); t.press(GO, 1000); s = t.said(); new = t.pg.input_value('#away-until')
    ok(not t.rows() and 'A new day has begun' in s and new > old and t.pg.input_value('#away-to') == by(t.rec, 'JM')['id'], 'the day is gone: nothing is saved, it says so, and the next one is shown with the name still chosen', [t.rows(), s, old, new]); print('   ', s)
    t.press(GO, 1300); ok(len(t.rows()) == 1 and t.rows()[0]['until'] == new and not t.of(me), 'pressed again: the day that was shown', [t.rows(), t.said()]); t.done('midnight')

@test
def change_beside_the_work(p):
    """on a laptop “Change” in the margin opens the form where it has room; on a phone it opens where it stands"""
    def away(rec): x = mine(rec); row(rec, rec.me['id'], 'JM', since=-2, until=3); return x
    for w, h in ((1280, 650), (1366, 768)):
        t = A(p, away, w=w, h=h); t.press('#v-next-up [data-do=away-change]', 1100); r = t.pg.eval_on_selector('#leaf .nx-awaybox', 'e => [e.clientWidth, e.querySelector(".btn.main").getBoundingClientRect().bottom, innerHeight]'); ok(r[0] > 400 and r[1] <= r[2] and not t.pg.locator('#v-next-up form').count(), f'{w}x{h}: the form is wide and its button in sight', r)
        t.pg.select_option('#away-to', by(t.rec, 'LR')['id']); t.pg.wait_for_timeout(300); t.press(GO, 1300); ok(key(t.x[0]) + ' write' in t.of('LR'), f'{w}x{h}: and it saves', t.said()); t.done(f'change {w}')
    t = A(p, away); t.press('#v-next-up [data-do=away-change]', 900); t.pg.keyboard.press('Escape'); t.pg.wait_for_timeout(700); t.press('#v-next-up [data-do=away-back]', 1300); t.me_leaf()
    ok(t.pg.locator('#leaf [data-do=away-open]').count() == 1 and not t.pg.locator('#away-until').count(), 'the form was closed and “I am back” pressed: the old form does not come back', t.text('#leaf')[:300]); t.done('change, closed')
    t = A(p, away, w=390, h=780); t.press('#v-next-up [data-do=away-change]', 900); ok(t.pg.locator('#v-next-up #away-until').is_visible() and not t.js('() => window.__nextup.APP.leafOpen'), 'phone: where it stands'); t.done('change, phone')

@test
def slow_read(p):
    """the table answers after the page gave up waiting: it opens without it, says so, and its next look draws it"""
    import time as clock
    slow = []
    def before(pg):
        def h(r):
            if not slow: slow.append(1); clock.sleep(0.1); held.append(r); return
            r.fallback()
        pg.context.route(L.fake_supa.HOST + '/rest/v1/team_away*', h)
    held = []
    def setup(rec): x = kevins(rec); row(rec, 'KV', rec.me['id']); return x
    t = A(p, setup, before=before); k = key(t.x[0]) + ' write'; ok('could not be read' in t.said() and k in t.of('KV'), 'no answer yet: the page opens and says a part is missing', [t.said(), t.of('KV')]); held[0].fallback(); t.pg.wait_for_timeout(1200); t.look(); ok(k in t.of(t.rec.me['id']) and 'For Kevin, back' in t.text(), 'the answer came: drawn at the next look', [t.of(t.rec.me['id']), t.text()[:300]]); t.done('slow')

@test
def while_you_were_away(p):
    def setup(rec):
        b, d = mine(rec); jm, kr = by(rec, 'JM')['id'], by(rec, 'KR')['id']; d.update(status='approved', submitted_by=jm, submitted_at=after(hours=-40), approved_by=kr, approved_at=after(hours=-30)); b2 = fresh(rec, 1); lead(rec, b2, rec.me['id']); h = hearing(rec, b2, days=1); draft(rec, b2, h, 'filed', submitted_by=jm, submitted_at=after(hours=-44), approved_by=kr, approved_at=after(hours=-42), filed_by=jm, filed_at=after(hours=-20))
        b3 = fresh(rec, 2); lead(rec, b3, by(rec, 'KV')['id']); draft(rec, b3, hearing(rec, b3, days=3), 'review', submitted_by=jm, submitted_at=after(hours=-20)); return b, b2, b3, row(rec, rec.me['id'], 'JM', since=-60, until=2, ended_at=after(hours=-1))
    t = A(p, setup); b, b2, b3, r = t.x
    if t.pg.locator('.nx-awayshort').count(): t.press('.nx-awayshort', 700)
    s = t.text('#leaf') or t.text(); ok('While you were away' in s and f'James sent {key(b)} for approval' in s and f'James filed {key(b2)}' in s and f'{key(b2)} by James' in s, 'back: who sent and filed what, read from the testimony itself', s[:600]); ok(key(b3) not in s, 'and nothing of anybody else’s', s[:600]); ok('approved' not in s.split('is still open')[0], 'nor an approval that was never mine to give', s[:600]); t.shot('while-away'); print('   ', s[:420])
    ok(key(b) + ' file' in t.of(t.rec.me['id']), 'what James sent is mine to file', t.of(t.rec.me['id'])); t.press('[data-do=away-seen]:visible', 900); t.reload(); ok('While you were away' not in t.text() and not t.pg.locator('.nx-awayshort').count(), 'read once, also after a reload', t.text()[:300]); t.me_leaf(); ok('Back since today. James had your work.' in t.text('#leaf') or 'James had your work' in t.text('#leaf'), 'under my name it still says who had the work', t.text('#leaf')[:400]); t.done('back')
    def old(rec): x = mine(rec); row(rec, rec.me['id'], 'JM', since=-24 * 25, until=-16); return x
    t = A(p, old); ok('While you were away' not in t.text() and not t.pg.locator('.nx-awayshort').count(), 'back for more than two weeks: a new phone does not tell it again', t.text()[:300]); t.done('old')

@test
def did_it_go_in(p):
    """the hearing was while Kevin was away: asked of whoever had it to file at that moment, not of the one chosen first"""
    def setup(rec):
        quiet(rec); plain(rec); b = fresh(rec); kv = by(rec, 'KV')['id']; lead(rec, b, kv); h = hearing(rec, b, days=2); h.update(scheduled_at=after(hours=-20), testimony_deadline=after(hours=-44)); d = draft(rec, b, h, 'approved', submitted_by=kv, submitted_at=after(hours=-90), approved_by=by(rec, 'KR')['id'], approved_at=after(hours=-80))
        a = row(rec, 'KV', 'JM', since=-70, until=3); row(rec, 'KV', rec.me['id'], since=-70, until=3, said='LR', set_at=after(hours=-50), ended_at=after(hours=-2)); return b, a
    t = A(p, setup); b, a = t.x; k = key(b) + ' check'; ok(k in t.of('KV') and k in t.of(t.rec.me['id']) and k not in t.of('JM'), 'Kevin and I are asked, James is not', [t.of('KV'), t.of(t.rec.me['id']), t.of('JM')]); t.done('did it go in')
    def by_james(rec): b, a = setup(rec); next(d for d in rec.data['testimony_drafts'] if d['bill_id'] == b['id'] and d['status'] == 'approved').update(submitted_by=by(rec, 'JM')['id'], submitted_at=after(hours=-60)); return b, a
    t = A(p, by_james); b, a = t.x; k = key(b) + ' check'; ok(k in t.of('KV') and k in t.of('JM') and k not in t.of(t.rec.me['id']), 'James had sent it for Kevin, so James had it to file: James is asked, and I am not, though I was chosen since', [t.of('KV'), t.of('JM'), t.of(t.rec.me['id'])]); t.done('sent by James')

@test
def approver_away(p):
    """Kris is out: approvals go only to somebody the tracker lets approve, whoever was chosen; Kris's return list says who approved"""
    def setup(rec):
        x = kevins(rec, status='review', submitted_by=by(rec, 'KV')['id'], submitted_at=after(hours=-3)); rec.me.update(is_admin=True); [a.update(is_admin=False) for a in rec.data['advocates'] if a['id'] != rec.me['id']]; return (*x, row(rec, 'KR', 'JM', since=-5))
    t = A(p, setup); b, d, r = t.x; me = t.rec.me['id']; ok(key(b) + ' approve' in t.of(me) and key(b) + ' approve' not in t.of('JM'), 'Kris is out: it is mine to approve, not James’s', [t.of(me), t.of('JM')]); ok('For Kris, back' in t.text(), 'and says for whom', t.text()[:300]); t.done('approver')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if ONLY and k not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
