# Next Up 2 LIVE (R-438): the live code path (no ?demo) against the fake Supabase (tests/fake_supa.py), which answers locally and records every write.
# Proves that each action on the page sends the one right write to the database, that Undo sends the one that takes it back, and that a quiet
# time of the year, a failed save and somebody else being first are said plainly. No request reaches a real Supabase host: any that tries fails the run.
#   python3 tests/nextup2_live.py [base] [--only=name]     base defaults to http://127.0.0.1:8833
import sys, json, pathlib, uuid, datetime, time, re
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import fake_supa
from fake_supa import install, RPC

BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/')
ONLY = next((a[7:] for a in sys.argv if a.startswith('--only=')), None); SHOTS = next((a[8:] for a in sys.argv if a.startswith('--shots=')), None)
res = []
def ok(c, m, note=''):
    res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  [{str(note)[:400]}]' if note and not c else ''), flush=True)
ISO = lambda dt: dt.strftime('%Y-%m-%dT%H:%M:%S.000Z')
TODAY = NOW = datetime.datetime.utcnow(); MARCH = datetime.datetime(2026, 3, 16, 19, 0)      # the snapshot's own Monday, 9:00 AM in Hawaii: the middle of a session, with every hearing and letter in it
def after(**k): return ISO(NOW + datetime.timedelta(**k))

def fail(pg, *tables):
    for t in tables: pg.route(f'**/rest/v1/{t}*', lambda r: r.fulfill(status=500, content_type='application/json', body='{"message":"no answer"}') if r.request.method == 'GET' else r.fallback())

def quiet(rec):
    """nothing on the calendar: the snapshot's hearings are January to March, and its letters belong to them"""
    rec.data['hearings'][:] = [h for h in rec.data['hearings'] if h['scheduled_at'] < ISO(NOW)]
    rec.data['session_calendar'] = [c for c in rec.data['session_calendar'] if c['session_year'] != 2027] + [{'session_year': 2027, 'opening_day': '2027-01-20', 'sine_die': '2027-05-07', 'off_days': []}]
def lead(rec, bill, *who): rec.data['bill_assignments'][:] = [a for a in rec.data['bill_assignments'] if a['bill_id'] != bill['id']] + [{'bill_id': bill['id'], 'advocate_id': w} for w in who]
def signs(rec): rec.me.update(can_approve=True)      # R-439: an approval is on the approver's list, not on an admin's
def plain(rec): rec.me.update(is_admin=False, can_approve=False, is_reviewer=False)      # the signed-in person is somebody who approves nothing
def by(rec, ini): return next(a for a in rec.data['advocates'] if a['initials'] == ini)
def fresh(rec, n=0, position='support'):
    """a bill in committee that nobody has touched"""
    l = [b for b in rec.data['bills'] if b.get('tracked') and b['bill_number'].startswith('HB') and b.get('nickname') and b.get('stage') not in ('dead', 'vetoed', 'enacted', 'governor', 'conference')]
    b = l[n]; b['position'] = position; return b
def hearing(rec, bill, days=6, committee='HLT', due=1):
    h = {'id': str(uuid.uuid4()), 'bill_id': bill['id'], 'committee': committee, 'scheduled_at': after(days=days), 'room': 'Conference Room 325', 'description': 'x', 'status': 'scheduled',
         'testimony_deadline': after(days=days - due), 'notice_url': 'https://www.capitol.hawaii.gov/sessions/x.htm', 'stream_url': None, 'stream_auto_url': None, 'notice_posted_at': after(days=-1), 'source': 'capitol'}
    rec.data['hearings'].append(h); return h
def draft(rec, bill, h, status='draft', **k):
    d = {'id': str(uuid.uuid4()), 'bill_id': bill['id'], 'committee': h['committee'], 'hearing_id': h['id'], 'doc_url': 'https://docs.google.com/document/d/abc/edit', 'folder_id': None, 'status': status, 'version': 1,
         'first_for_bill': False, 'review_note': None, 'created_at': after(hours=-5), 'updated_at': after(hours=-5), 'submitted_by': None, 'submitted_at': None, 'approved_by': None, 'approved_at': None,
         'second_approved_by': None, 'second_approved_at': None, 'filed_by': None, 'filed_at': None, 'filed_url': None}; d.update(k)
    rec.data['testimony_drafts'].append(d); return d

_moves = fake_supa.RPC['testimony_transition']
def _more(body, rec):
    """the steps back, as migration 098 does them"""
    d = _moves(body, rec)
    if body.get('p_action') == 'unfile': x = next(x for x in rec.data['testimony_drafts'] if x['id'] == body['p_draft']); x.update(status='approved', filed_by=None, filed_at=None, filed_url=None); return dict(x)
    return d
fake_supa.RPC['testimony_transition'] = _more

class Page:
    def __init__(self, p, w=1440, h=900, setup=None, email='nate@example.test', at='', march=False, before=None, on=None):
        global NOW; on = MARCH if march else on; NOW = on or TODAY
        self.b = p.chromium.launch(); c = self.b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); self.pg = c.new_page(); self.pg.set_default_timeout(5000); self.errs = []
        if on: self.pg.clock.install(time=on.replace(tzinfo=datetime.timezone.utc))
        self.pg.on('console', lambda m: self.errs.append(m.text) if m.type == 'error' else None); self.pg.on('pageerror', lambda e: self.errs.append(str(e)))
        self.rec = install(c, me_email=email); self.rec.shift = (on.replace(tzinfo=datetime.timezone.utc).timestamp() - time.time()) if on else 0; self.x = setup(self.rec) if setup else None
        if before: before(self.pg)
        self.pg.goto(BASE + '/nextup2.html' + at, wait_until='load', timeout=20000)
        try: self.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000)
        except Exception: pass
        self.pg.wait_for_timeout(500)
    def text(self, s='#v-next-up'): return ' '.join(self.pg.inner_text(s).split()) if self.pg.locator(s).count() else ''
    def press(self, s, wait=900): self.pg.locator(s).first.click(); self.pg.wait_for_timeout(wait)
    def bill(self, n, line='', wait=900):
        """the bill's page, or one of its lines, opened as a link opens it"""
        self.pg.evaluate("([n, l]) => { const A = window.__nextup.APP; A.close(true); A.to('#bill/' + n.replace(' ', '') + (l ? '/' + l : '')); }", [n, line]); self.pg.wait_for_timeout(wait); return self.text('#v-bill')
    def talk(self, a): self.pg.evaluate("a => { const A = window.__nextup.APP; A.close(true); A.leaf('talk', a); }", a); self.pg.wait_for_selector('#leaf #talk-said'); self.pg.wait_for_timeout(300)
    def lead_of(self, n): self.pg.evaluate("n => { const A = window.__nextup.APP; A.close(true); A.leaf('billmenu-lead', n); }", n); self.pg.wait_for_timeout(500)
    def said(self): return self.text('#undo') if self.pg.locator('#undo').is_visible() else ''
    def shot(self, name):
        if SHOTS: self.pg.screenshot(path=f'{SHOTS}/{name}.png')
    def done(self, tag, allow=()):
        bad = [e for e in self.errs if 'favicon' not in e and not any(a in e for a in allow)]; ok(not bad, f'{tag}: no script error', ' | '.join(bad)); ok(not self.rec.blocked and not self.rec.unknown, f'{tag}: nothing blocked, no unknown request', str(self.rec.blocked[:3]) + str(self.rec.unknown[:3])); self.b.close()

def soft(g, *do):
    """an item of "Not now, or not me" under the open job, where these stand since R-451: its menu opened, the item in sight (the first of these that is there)"""
    g.wait_for_selector('#v-next-up .open [data-do=u-menu]'); m = g.locator('#v-next-up .open [data-do=u-menu]').first; m.scroll_into_view_if_needed(); m.click(); g.wait_for_selector('#u-menu [data-do]')
    return g.locator(next(q for q in (f'#u-menu [data-do={d}]' for d in do) if g.locator(q).count())).first
def offers(g):
    """what "Not now, or not me" holds under the open job"""
    g.locator('#v-next-up .open [data-do=u-menu]').first.click(); g.wait_for_selector('#u-menu [data-do]'); l = g.evaluate("() => [...document.querySelectorAll('#u-menu [data-do]')].map(e => e.dataset.do)"); g.keyboard.press('Escape'); g.wait_for_selector('#u-menu [data-do]', state='detached'); return l

PAIR = ('HB1732', 'HB2444')      # two bills before the same chair on the March day
T = {}
def test(f): T[f.__name__] = f; return f

@test
def off_season(p):
    t = Page(p, setup=quiet); s = t.text(); t.shot('off-season'); print('   ', s[:300]); ok(len(s) > 20 and 'undefined' not in s and 'NaN' not in s and ('20 Jan' in s or NOW.year > 2026), 'off season: the page says something whole', s)
    if t.pg.locator('#v-next-up .nx-rest').count(): h, r = t.text('#v-next-up .stage h1'), t.text('#v-next-up .nx-rest'); ok(h == 'Nothing due' and h != r, 'off season: the heading is not the line under it said twice', [h, r])
    t.done('off season')
    # A message waiting out of session: the heading says so (R-440).
    def note(rec): quiet(rec); rec.data['bill_messages'] = []; rec.data['bill_message_reads'] = []; say(rec, fresh(rec), 'KV', f'@{rec.me["full_name"].split()[0]} a question', hours=-2)
    t = Page(p, setup=note); h = t.text('#v-next-up .nx-letter'); ok(t.text('#word') == '1' and 'Kevin wrote: a question' in h and 'Answer Kevin' in h, 'off season: a message waiting stands under the heading, with who wrote it', h or t.text()[:300]); t.shot('off-season-message'); t.done('off season, message')

@test
def file_it(p):
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b); return b, draft(rec, b, h, 'approved', submitted_by=rec.me['id'], approved_by=by(rec, 'KR')['id'])
    t = Page(p, setup=setup); b, d = t.x; s = t.text(); t.shot('file'); ok('File the testimony' in s, 'file: the job is there', s[:300]); n = len(t.rec.writes)
    t.press('#v-next-up .open [data-do=finish]', 1600); c = t.rec.rpc_calls('testimony_transition'); ok(len(c) == 1 and c[0]['body'].get('p_draft') == d['id'] and c[0]['body'].get('p_action') == 'file', 'file: testimony_transition file', c or t.said())
    ok('filed' in t.said() and 'Undo' in t.text('#undo') and 'File the testimony' not in t.text(), 'file: the page says it is filed, with an Undo, and the job is gone', [t.said(), t.text()[:200]]); t.press('#v-next-up [data-do=undo], #undo [data-do=undo]', 1500); c = t.rec.rpc_calls('testimony_transition'); print('   after undo', [x['body'].get('p_action') for x in c]); ok(len(c) == 2, 'file: Undo reaches the database', t.said()); t.done('file')

@test
def early_undo(p):
    """an Undo that can be seen never does nothing: pressed while the page still rests after a save, it is carried out a moment later. A second press on the same spot is the end of the first one, and takes nothing back"""
    def setup(rec):
        quiet(rec); l = [fresh(rec), fresh(rec, 1)]
        for i, b in enumerate(l): lead(rec, b, rec.me['id']); draft(rec, b, hearing(rec, b, days=6 + i, committee=['HLT', 'FIN'][i]), 'approved', submitted_by=rec.me['id'], approved_by=by(rec, 'KR')['id'])
        return l
    calls = lambda t: [x['body'].get('p_action') for x in t.rec.rpc_calls('testimony_transition')]; mid = lambda b: (b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); U = '#undo [data-do=undo]:visible, #v-next-up [data-do=undo]:visible'
    def seen(t): return t.pg.evaluate("() => { for (const b of document.querySelectorAll('#undo [data-do=undo], #v-next-up [data-do=undo]')) { const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (r.width && b.contains(document.elementFromPoint(x, y))) return [x, y]; } return null; }") or (1, 1)      # the one a person can see and reach
    def file(t, at=mid): f = t.pg.locator('#v-next-up .open [data-do=finish]').first; f.scroll_into_view_if_needed(); xy = at(f.bounding_box()); t.pg.mouse.click(*xy); t.pg.locator(U).first.wait_for(state='visible'); return xy
    for w, h in ((1440, 900), (390, 844)):
        for ms in (100, 300, 500, 700):
            t = Page(p, w, h, setup=setup); file(t); t.pg.wait_for_timeout(ms); xy = seen(t); t.pg.mouse.click(*xy); t.pg.wait_for_timeout(1700); c = calls(t); ok(c == ['file', 'unfile'], f'early undo: {ms} ms after, at {w}', [c, xy, t.said()]); t.b.close()
        for ms in (120, 300):
            t = Page(p, w, h, setup=setup); xy = file(t, lambda b: (b['x'] + b['width'] - 24, b['y'] + b['height'] / 2)); t.pg.wait_for_timeout(ms); t.pg.mouse.click(*xy); t.pg.wait_for_timeout(1500); ok(calls(t) == ['file'], f'early undo: a double press, {ms} ms apart at {w}, files and leaves it filed', calls(t)); t.b.close()
    # twice on Undo: only the last thing done is taken back, not the one before it, whose Undo moves to the same spot
    t = Page(p, setup=setup); file(t); t.pg.wait_for_timeout(1200); t.pg.evaluate("window.__nextup.APP.go('next-up', window.__nextup.M.nextUp()[0].id)"); t.pg.wait_for_timeout(4200); file(t);      # five seconds on: sooner, the same spot on another bill is held once (late press)
    t.pg.wait_for_timeout(200); xy = seen(t); t.pg.mouse.click(*xy); t.pg.wait_for_timeout(450); t.pg.mouse.click(*xy); t.pg.wait_for_timeout(1700); ok(calls(t) == ['file', 'file', 'unfile'], 'early undo: pressed twice, it takes back one thing', calls(t)); t.done('early undo')

@test
def late_second_press(p):
    """a second press on the same spot does nothing to another job, whichever comes next: testimony was marked as filed that had not gone in (R-438)"""
    def two(kind):
        def f(rec):
            quiet(rec); signs(rec); rec.me.update(is_reviewer=True); me, kr, kv = rec.me['id'], by(rec, 'KR')['id'], by(rec, 'KV')['id']; mine = kind not in ('approve', 'back'); l = []; gone = kind in ('check', 'missed')
            for i in range(2):
                b = fresh(rec, i); lead(rec, b, me if mine else kv); k = dict(submitted_by=me if mine else kv, submitted_at=after(hours=-4)); st = {'send': 'draft', 'approve': 'review', 'back': 'review'}.get(kind, 'approved')
                if st == 'approved': k.update(approved_by=kr, approved_at=after(hours=-3))
                if kind == 'send': k['review_note'] = 'Say what it costs.'
                h = hearing(rec, b, days=6 + i, committee=['HLT', 'FIN'][i]); l.append(draft(rec, b, h, st, **k))
                if gone: h.update(scheduled_at=after(hours=i - 3), testimony_deadline=after(hours=i - 27))
            return l
        return f
    def middle(loc): loc.scroll_into_view_if_needed(); b = loc.bounding_box(); return [b['x'] + b['width'] / 2, b['y'] + b['height'] / 2]
    LAPTOP, PHONE = (1440, 900), (390, 844); HELD = 'Press again for HB 1518'; acts = lambda t: [x['body']['p_action'] for x in t.rec.rpc_calls('testimony_transition')]; tapper = lambda g, w: g.touchscreen.tap if w < 1000 else g.mouse.click
    once = {'file': ['file'], 'check': ['file'], 'missed': [], 'send': ['submit'], 'approve': ['approve'], 'give': [], 'back': ['request_changes']}
    # What was done stands for a moment with the name of the next job; then that one is there, with its own button.
    def arrived(t): t.pg.wait_for_function("() => !document.querySelector('#v-next-up .filed') && !!document.querySelector('#v-next-up .open [data-do=finish]') && !document.getAnimations().some(a => a.playState === 'running')")
    # on the real path, against the stand-in database: each kind of job with another like it behind; beside: 24 px off, as a finger does
    for kind, gaps in (('file', (300, 1000, 2000, 4000)), ('send', (1000, 2000)), ('approve', (1000,)), ('give', (1000,)), ('check', (1000,)), ('missed', (1000,)), ('back', (1000,))):
        for w, h in (LAPTOP, PHONE):
            for ms, beside in [(g, 0) for g in gaps] + [(1000, 24)]:
                tag = f'late press: {kind} at {w}, {ms} ms' + (', 24 px beside it' if beside else ''); t = Page(p, w, h, setup=two(kind)); tap = tapper(t.pg, w)
                if kind == 'give': soft(t.pg, 'nx-give').click(); t.pg.wait_for_timeout(700)
                if kind == 'back': t.press('#v-next-up .open [data-do=nx-change]', 600); t.pg.keyboard.type('Say what it costs.')
                x, y = middle(t.pg.locator('#v-next-up .open [data-do=%s]' % {'approve': 'main', 'check': 'main', 'missed': 'notfiled', 'give': 'give', 'back': 'nx-send'}.get(kind, 'finish')).first); tap(x, y); t.pg.wait_for_timeout(ms); tap(x + beside, y); t.pg.wait_for_timeout(1300)
                n = t.pg.evaluate("window.__nextup.M.logOf().length"); ok(acts(t) == once[kind] and n == 1, f'{tag}: only the first is done', [acts(t), n, t.said()]); t.done(tag)
    # one Send after another down a list: once the next piece has stood long enough to be seen, the first press counts; sooner it was meant for the piece before (held above at 1 and 2 seconds) (R-440)
    for w, h in (LAPTOP, PHONE):
        t = Page(p, w, h, setup=two('send')); tap = tapper(t.pg, w); xy = middle(t.pg.locator('#v-next-up .open [data-do=finish]').first); tap(*xy); t.pg.wait_for_timeout(4000); tap(*middle(t.pg.locator('#v-next-up .open [data-do=finish]').first)); t.pg.wait_for_timeout(1300)      # where the button is now: a longer date ("Sat 2 Jan 2027") puts it a line lower
        ok(acts(t) == ['submit', 'submit'] and 'Press again' not in t.said(), f'late press at {w}: one Send after another, four seconds apart, both go', [acts(t), t.said()]); t.done(f'late press send send {w}')
    # what it says, that it is read out, that Undo still belongs to what was done, and that it goes away by itself
    for w, h in (LAPTOP, PHONE):
        t = Page(p, w, h, setup=two('file')); tap = tapper(t.pg, w); xy = middle(t.pg.locator('#v-next-up .open [data-do=finish]').first); tap(*xy); arrived(t); tap(*xy); t.pg.wait_for_timeout(500)
        ok(HELD in t.said() and HELD in (t.pg.text_content('#say') or ''), f'late press at {w}: it says how to go on, and reads it out', [t.said(), t.pg.text_content('#say')]); ok('HB 108 filed' in t.said(), f'late press at {w}: and what the first one did', t.said()); ok(w > 1000 or t.pg.locator('#undo [data-do=undo]:visible').count() == 1, f'late press at {w}: its Undo is in sight', t.said()); t.shot(f'late-{w}')
        u = t.pg.locator('#v-next-up [data-do=undo]:visible, #undo [data-do=undo]:visible'); ok(u.count() >= 1, f'late press at {w}: there is an Undo for the filing', u.count()); t.pg.wait_for_timeout(16500); ok(HELD not in t.said(), f'late press at {w}: the line goes away by itself', t.said()); t.press('#v-next-up .nx-all', 600); t.press('#leaf [data-key="wy:done"]', 400); t.press('#leaf [data-do=undo]', 1300);      # after the line, Undo stands under All with you for the day
        ok(acts(t) == ['file', 'unfile'], f'late press at {w}: and Undo takes back the filing', acts(t)); t.done(f'late press says {w}')
    # it stands in nobody's way: another spot, the keyboard, and the same spot once there was time to read
    t = Page(p, setup=two('file')); f = t.pg.locator('#v-next-up .open [data-do=finish]').first; b = f.bounding_box(); y = b['y'] + b['height'] / 2; t.pg.mouse.click(b['x'] + 30, y); arrived(t); t.pg.mouse.click(b['x'] + b['width'] - 30, y); t.pg.wait_for_timeout(1200); ok(acts(t) == ['file', 'file'], 'late press: another spot works at once', acts(t)); t.done('late press: another spot')
    for key in ('Enter', 'Space'): t = Page(p, setup=two('file')); t.pg.mouse.click(*middle(t.pg.locator('#v-next-up .open [data-do=finish]').first)); arrived(t); t.pg.locator('#v-next-up .open [data-do=finish]').first.focus(); t.pg.keyboard.press(key); t.pg.wait_for_timeout(1200); ok(acts(t) == ['file', 'file'], f'late press: {key} on a button that was reached works at once', acts(t)); t.done(f'late press: {key}')
    t = Page(p, setup=two('file')); xy = middle(t.pg.locator('#v-next-up .open [data-do=finish]').first); t.pg.mouse.click(*xy); t.pg.wait_for_timeout(5800); t.pg.mouse.click(*xy); t.pg.wait_for_timeout(1200); ok(acts(t) == ['file', 'file'], 'late press: after five seconds the same spot works', acts(t)); t.done('late press: after five seconds')
    # somebody quick reads the line and presses again; a burst, once a second, does nothing however long it goes on
    for w, h in (LAPTOP, PHONE):
        t = Page(p, w, h, setup=two('file')); tap = tapper(t.pg, w); xy = middle(t.pg.locator('#v-next-up .open [data-do=finish]').first); tap(*xy); t.pg.wait_for_timeout(1300); tap(*xy); t.pg.wait_for_timeout(1400); n = len(acts(t)); tap(*xy); t.pg.wait_for_timeout(1300); ok(n == 1 and acts(t) == ['file', 'file'], f'late press at {w}: pressed again after the line was read, it counts', [n, acts(t), t.said()]); t.done(f'late press again {w}')
        t = Page(p, w, h, setup=two('file')); tap = tapper(t.pg, w); xy = middle(t.pg.locator('#v-next-up .open [data-do=finish]').first)
        for _ in range(8): tap(*xy); t.pg.wait_for_timeout(1000)
        ok(acts(t) == ['file'], f'late press at {w}: eight presses, one a second, file one', acts(t)); t.done(f'late press burst {w}')
    t = Page(p, setup=two('file'))
    for _ in range(2): soft(t.pg, 'notnow').click(); t.pg.wait_for_timeout(1000)
    ok('Press again' not in t.said() and t.pg.evaluate("window.__nextup.M.logOf().filter(e => e.notNow).length") == 2, 'late press: Not now can be pressed through a list', t.said()); t.done('late press: Not now')
    # what lies under the hand depends on which job comes next: the practice copy's week has every kind
    def practice(w, h, who='KR'):
        c = p.chromium.launch(); g = c.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000).new_page(); g.set_default_timeout(5000); g.goto(BASE + f'/nextup2.html?demo=1&as={who}', wait_until='load'); g.wait_for_function("document.documentElement.dataset.ready === '1'"); g.wait_for_timeout(600)
        return c, g, tapper(g, w), lambda: g.evaluate("window.__nextup.M.logOf().map(e => e.say)"), lambda k: (g.evaluate("i => window.__nextup.APP.go('next-up', i)", g.evaluate("k => window.__nextup.M.nextUp().find(j => j.kind === k).id", k)), g.wait_for_timeout(500))
    for w, h in (LAPTOP, PHONE):
        for kind, sel, i in (('position', 'position', 0), ('position', 'position', 3), ('assign', 'assign', 0), ('assign', 'assign', 1), ('assign', 'assign', 10), ('ask', 'finish', 0)):
            c, g, tap, log, go = practice(w, h); go(kind)
            if kind == 'ask': g.evaluate("() => window.__nextup.APP.verbs.mailed(window.__nextup.APP.openJob)"); g.wait_for_timeout(400)
            xy = middle(g.locator(f'#v-next-up .open [data-do={sel}]').nth(i)); tap(*xy); g.wait_for_timeout(1000); tap(*xy); g.wait_for_timeout(700); ok(len(log()) == 1, f'late press: {kind}, button {i + 1}, at {w}: nothing is done to the next job', log()); c.close()
        for ms in (1000, 3000):
            c, g, tap, log, go = practice(w, h); go('file'); g.locator('#v-next-up .open [data-do=finish]').first.click(); g.wait_for_timeout(1000); xy = middle(g.locator('#v-next-up [data-do=undo]:visible, #undo [data-do=undo]:visible').first); tap(*xy); g.wait_for_timeout(ms); tap(*xy); g.wait_for_timeout(700); ok(log() == [], f'late press: Undo at {w}, then the same spot after {ms} ms, does not file it again', log()); c.close()
    # on a phone the menu of the next job can come to lie there (Not now itself, until R-451): opening it decides nothing
    c, g, tap, log, go = practice(*PHONE); g.evaluate("window.__nextup.APP.go('next-up', 'dd2')"); g.wait_for_timeout(1200)      # just opened, the page takes no press yet, here and on the team's page alike
    xy = middle(g.locator('#v-next-up .open [data-do=finish]').first); tap(*xy); g.wait_for_timeout(900); ok(len(log()) == 1, 'late press: Not now under the finger, the first press counts', log()); xy = [xy[0], xy[1] + 30]      # beside the first press, as a finger lands: the next piece says one line more in its last hour (R-440), so Not now lies that much lower
    tap(*xy); g.wait_for_timeout(600); ok(len(log()) == 1, 'late press: beside the first press, a second one decides nothing about the next job', log()); c.close()
    # the switch, turned off (nextup2/can.js, once): the page is as it was, nothing is held, and no such line
    off = lambda pg: pg.route('**/nextup2/can.js*', lambda r: (lambda a: r.fulfill(response=a, body=a.text().replace('once: true', 'once: false')))(r.fetch()))
    t = Page(p, before=off, setup=two('file')); xy = middle(t.pg.locator('#v-next-up .open [data-do=finish]').first); t.pg.mouse.click(*xy); arrived(t); t.pg.mouse.click(*xy); t.pg.wait_for_timeout(1200); ok(acts(t) == ['file', 'file'] and 'Press again' not in t.said(), 'late press: with the switch off the page is as it was', [acts(t), t.said()]); t.done('late press: off')

@test
def choice_pressed_twice(p):
    """on a phone the names open where "Give to someone" was, and a second press gave the testimony to whoever lay there; "No testimony this time" the same. And no second press opens a question about the next bill (R-438)"""
    AGAIN = 'Press again if you meant it'; under = "([x, y]) => document.elementFromPoint(x, y)?.closest('[data-do]')?.dataset.do || ''"
    def middle(loc): loc.scroll_into_view_if_needed(); b = loc.bounding_box(); return [b['x'] + b['width'] / 2, b['y'] + b['height'] / 2]
    def practice(w, h):
        c = p.chromium.launch(); g = c.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000).new_page(); g.set_default_timeout(5000); g.goto(BASE + '/nextup2.html?demo=1&as=KR', wait_until='load'); g.wait_for_function("document.documentElement.dataset.ready === '1'"); g.wait_for_timeout(600)
        return c, g, (g.touchscreen.tap if w < 1000 else g.mouse.click), lambda: g.evaluate("window.__nextup.M.logOf().map(e => e.say)"), lambda n: (g.evaluate("i => window.__nextup.APP.go('next-up', i)", g.evaluate("n => window.__nextup.M.nextUp().find(j => j.bill === n).id", n)), g.wait_for_timeout(500)), lambda: g.evaluate("() => { const u = document.querySelector('#undo'); return u && !u.hidden ? u.innerText : ''; }")
    for w, h in ((390, 844), (1440, 900)):
        for bill, do in (('SB 3025', 'nx-give'), ('HB 1523', 'nx-give'), ('HB 1965', 'nx-give'), ('HB 1839', 'nx-give'), ('HB 1839', 'nt-open'), ('HB 1523', 'nx-change')):
            for ms in (300, 700, 1000, 1500):
                c, g, tap, log, go, says = practice(w, h); go(bill); xy = middle(g.locator(f'#v-next-up .open [data-do={do}]').first if do == 'nx-change' else soft(g, do)); tap(*xy); g.wait_for_timeout(ms); on = g.evaluate(under, xy); who = g.evaluate("([x, y]) => document.elementFromPoint(x, y)?.closest('[data-do]')?.dataset.b || ''", xy); tap(*xy); g.wait_for_timeout(700); ok(log() == [], f'choice twice: {do} on {bill} at {w}, {ms} ms, nothing is decided', [on, log()])
                if on in ('give', 'nt-save') and ms > 700: ok(AGAIN in says(), f'choice twice: {do} on {bill} at {w}, {ms} ms, it says what to do', says()); g.wait_for_timeout(900); xy = g.evaluate("""s => { const l = [...document.querySelectorAll('#v-next-up .open [data-do=' + s[0] + ']')], b = l.find(x => x.dataset.b === s[1]) || l[0], r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }""", [on, who]); ok(g.evaluate(under, xy) == on, f'choice twice: {do} on {bill} at {w}, {ms} ms, the message does not lie over it', g.evaluate(under, xy)); tap(*xy); g.wait_for_timeout(900); ok(len(log()) == 1, f'choice twice: {do} on {bill} at {w}, {ms} ms, pressed again it is meant', log())
                c.close()
            c, g, tap, log, go, says = practice(w, h); go(bill); xy = middle(g.locator(f'#v-next-up .open [data-do={do}]').first if do == 'nx-change' else soft(g, do)); tap(*xy); g.wait_for_timeout(2500); on = g.evaluate(under, xy); tap(*xy); g.wait_for_timeout(900)
            if on in ('give', 'nt-save'): ok(len(log()) == 1 and AGAIN not in says(), f'choice twice: {do} on {bill} at {w}, after two and a half seconds the first press counts', [on, log(), says()])
            c.close()
        c, g, tap, log, go, says = practice(w, h); go('HB 1839'); soft(g, 'nt-open').click(); g.wait_for_timeout(400); xy = middle(g.locator('#v-next-up .open [data-do=nt-cancel]').first); tap(*xy); g.wait_for_timeout(1000); tap(*xy); g.wait_for_timeout(700); ok(log() == [], f'choice twice: the choice closed at {w}, and the same spot does nothing', log()); c.close()
        # a name beside the spot is a choice, at once
        c, g, tap, log, go, says = practice(w, h); go('SB 3025'); soft(g, 'nx-give').click(); g.wait_for_timeout(500); tap(*middle(g.locator('#v-next-up .open [data-do=give]').nth(5))); g.wait_for_timeout(900); ok(len(log()) == 1, f'choice twice: another name works at once at {w}', log()); c.close()
        # the same testimony, one button after another on one spot: "Take it over" and then "Mark as filed", "Take it back" and then Send, handed over and then "Lead this bill"
        for show, bill, first, sel in (("APP.open('bill', n)", 'HB 2121', None, '#v-bill [data-do=takeover]'), ("APP.to('#bill/' + n.replace(' ', '') + '/testimony')", 'HB 1591', None, '#v-bill [data-do=recall]'), ("APP.open('bill', n)", 'HB 2121', '#v-bill [data-do=unfold][data-a^="hand:"]', '#v-bill [data-do=handto]')):
            for ms in (1200, 2500):
                c, g, tap, log, go, says = practice(w, h); g.evaluate('n => { const APP = window.__nextup.APP; ' + show + '; }', bill); g.wait_for_timeout(700)
                if first and g.locator(first).count(): g.locator(first).first.click(); g.wait_for_timeout(500)
                l = g.locator(sel); ok(l.count() > 0, f'choice twice: {sel} is there on {bill} at {w}'); xy = middle(l.first); tap(*xy); g.wait_for_timeout(ms); n = len(log()); on = g.evaluate(under, xy); tap(*xy); g.wait_for_timeout(800); ok(len(log()) == n <= 1, f'choice twice: {sel} on {bill} at {w}, {ms} ms, and nothing after it', [on, log()]); c.close()
        # Kris's day in its own order: when HB 1839 is sent HB 1886 comes, on a phone with "No testimony this time" and "Give to someone" where Send was
        c, g, tap, log, go, says = practice(w, h); click = lambda d: g.evaluate("d => { const b = document.querySelector(`#v-next-up [data-do=${d}]`); if (b) b.click(); return !!b; }", d); bill = lambda: g.evaluate("() => { const e = document.querySelector('#v-next-up .job.open'), j = e && window.__nextup.M.job(e.dataset.k.slice(4)); return j ? j.bill : ''; }")
        for _ in range(16):
            if g.locator('#v-next-up [data-do=nx-next]').count(): click('nx-next'); g.wait_for_timeout(900)
            if bill() == 'HB 1839' and g.locator('#v-next-up .open [data-do=finish]').count(): break
            click('finish') or click('position') or click('main'); g.wait_for_timeout(1100)
            if g.evaluate("!document.querySelector('#leaf').hidden"): g.keyboard.press('Escape'); g.wait_for_timeout(500)
        n = len(log()); xy = middle(g.locator('#v-next-up .open [data-do=finish]').first); tap(*xy); g.wait_for_timeout(1000); on = g.evaluate(under, xy); tap(*xy); g.wait_for_timeout(700)
        ok(bill() == 'HB 1886' and len(log()) == n + 1 and not g.locator('#v-next-up .open :is([data-do=nx-cancel],[data-do=nt-cancel])').count(), f'choice twice: HB 1839 sent at {w}, then the same spot opens no question about HB 1886', [bill(), on, log()[n:]]); c.close()

@test
def next_pressed_twice(p):
    """Next brings another bill, and its button comes to lie where Next was: a second press there, seconds later, chose our position on a bill nobody had read yet (R-438)"""
    under = "([x, y]) => { const e = document.elementFromPoint(x, y)?.closest('[data-do]'); return e ? e.dataset.do : ''; }"
    for w, h in ((390, 844), (1440, 900)):
        for ms in (1000, 2000, 4000):
            c = p.chromium.launch(); g = c.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000).new_page(); g.set_default_timeout(8000); g.goto(BASE + '/nextup2.html?demo=1&as=KR', wait_until='load'); g.wait_for_function("document.documentElement.dataset.ready === '1'"); g.wait_for_timeout(600)
            # Kris's day as far as HB 1523: the two jobs before it are done with a script's press, which the page never holds. HB 1562 is opened first, since what the Capitol closes soonest now stands above it (R-451)
            g.evaluate("window.__nextup.APP.go('next-up', 'dd2')")
            for bill, do in (('HB 1562', 'finish'), ('SB 3025', 'finish'), ('HB 1523', 'main')):
                g.wait_for_function("n => { const e = document.querySelector('#v-next-up .job.open:not(.nx-held)'), j = e && window.__nextup.M.job(e.dataset.k.slice(4)); return !!j && j.bill === n; }", arg=bill); g.wait_for_timeout(1000); g.evaluate("d => document.querySelector(`#v-next-up .open [data-do=${d}]`).click()", do)
            l = g.locator('#v-next-up [data-do=nx-next]').first; l.wait_for(); g.wait_for_timeout(900); l.scroll_into_view_if_needed(); b = l.bounding_box(); xy = [b['x'] + b['width'] / 2, b['y'] + b['height'] / 2]; tap = g.touchscreen.tap if w < 1000 else g.mouse.click; log = lambda: g.evaluate("window.__nextup.M.logOf().map(e => e.say)"); n = log()
            tap(*xy); g.wait_for_timeout(ms); on = g.evaluate(under, xy); tap(*xy); g.wait_for_timeout(900); ok(on == 'position', f'next twice: at {w}, {ms} ms, a position of HB 1965 lies where Next was', on); ok(log() == n, f'next twice: at {w}, {ms} ms, nothing is chosen for the bill it brought', [on, log()[len(n):]]); c.close()

@test
def own_letter_pressed_twice(p):
    """approving your own testimony in the panel, on a bill somebody else leads: "Lead this bill" then lies under the hand, and a second press made you its lead (R-438)"""
    def setup(rec):
        quiet(rec); rec.me.update(can_approve=True, is_admin=True, is_reviewer=True); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); return b, draft(rec, b, hearing(rec, b), 'review', submitted_by=rec.me['id'], submitted_at=after(hours=-2))
    for w, h in ((1440, 900), (390, 844)):
        for ms in (1000, 2000, 4000):
            tag = f'own letter twice: at {w}, {ms} ms'; t = Page(p, w, h, setup=setup); t.bill(key(t.x[0]), 'testimony')
            l = t.pg.locator('#v-bill [data-do=approveown]').first; l.scroll_into_view_if_needed(); b = l.bounding_box(); xy = [b['x'] + b['width'] / 2, b['y'] + b['height'] / 2]; tap = t.pg.touchscreen.tap if w < 1000 else t.pg.mouse.click
            tap(*xy); t.pg.wait_for_timeout(ms); tap(*xy); t.pg.wait_for_timeout(1200); n = t.pg.evaluate("window.__nextup.M.logOf().map(e => e.say)"); a = [x['body']['p_action'] for x in t.rec.rpc_calls('testimony_transition')]
            ok(a == ['approve'] and len(n) == 1, f'{tag}: approved, and nothing else', [a, n, t.said()]); t.done(tag)

@test
def newest_first(p):
    """the keyboard's Undo takes back what was done last, not the one that stands first on the page; held down, it is still one"""
    ids = lambda t: [(x['body'].get('p_action'), x['body'].get('p_draft')) for x in t.rec.rpc_calls('testimony_transition')]; day = lambda t, w=1500: t.pg.wait_for_timeout(w)
    def letters(status, n, **k):
        def f(rec): quiet(rec); signs(rec); l = [fresh(rec, i) for i in range(n)]; [lead(rec, b, rec.me['id'] if status == 'approved' else by(rec, 'KV')['id']) for b in l]; return [draft(rec, b, hearing(rec, b, days=6 + i, committee=['HLT', 'FIN', 'EDN'][i]), status, submitted_by=rec.me['id'] if status == 'approved' else by(rec, 'KV')['id'], submitted_at=after(hours=-2), **({'approved_by': by(rec, 'KR')['id']} if status == 'approved' else {})) for i, b in enumerate(l)]
        return f
    t = Page(p, setup=letters('approved', 2)); a, b = t.x; soft(t.pg, 'notnow', 'nx-pause').click(); t.pg.wait_for_timeout(1500); t.press('#v-next-up .open [data-do=finish]', 1700); t.pg.keyboard.press('Control+z'); day(t); c = ids(t); ok(c == [('file', b['id']), ('unfile', b['id'])], 'newest: after Not now and a filing, the filing', [c, a['id']]); t.done('newest')
    t = Page(p, setup=letters('review', 3)); a, b, _ = t.x; t.press('#v-next-up .open [data-do=main]', 1700); t.press('#v-next-up [data-do=nx-next]', 1300); t.press('#v-next-up .open [data-do=main]', 1700); t.pg.keyboard.press('Control+z'); day(t); c = ids(t); ok(c == [('approve', a['id']), ('approve', b['id']), ('unapprove', b['id'])], 'newest: of two approvals, the second', c); t.done('newest approval')
    t = Page(p, setup=letters('approved', 2)); a, b = t.x; t.press('#v-next-up .open [data-do=finish]', 1700); t.pg.evaluate("window.__nextup.APP.go('next-up', window.__nextup.M.nextUp()[0].id)"); day(t, 4000); t.press('#v-next-up .open [data-do=finish]', 1700); t.pg.keyboard.down('Control'); t.pg.keyboard.down('z'); day(t); t.pg.keyboard.down('z'); t.pg.keyboard.down('z'); day(t); t.pg.keyboard.up('z'); t.pg.keyboard.up('Control'); c = ids(t); ok([x[0] for x in c] == ['file', 'file', 'unfile'] and c[2][1] == c[1][1], 'newest: held down, one thing', c); t.done('newest held')

@test
def saved_while_reading(p):
    """the window comes back and everything is read again: what is saved meanwhile is newer than what was read, and stays on the page"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); return draft(rec, b, hearing(rec, b), 'approved', submitted_by=rec.me['id'], approved_by=by(rec, 'KR')['id'])
    def back(t, newer=None):
        """six minutes later the window comes back; the letters as they are now are held until let go. newer: what becomes of the look that follows"""
        t.pg.clock.fast_forward(6 * 60 * 1000); t.pg.wait_for_timeout(900); held = []; old = json.dumps(t.rec.data['testimony_drafts'])
        def r1(r):
            u = r.request.url
            if r.request.method != 'GET' or 'bill_id=' in u: return r.fallback()
            if 'updated_at=gt' in u: return newer(r) if newer and held else r.fallback()
            if held: return r.fallback()
            held.append(r)
        t.pg.route('**/rest/v1/testimony_drafts*', r1); t.pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); t.pg.wait_for_timeout(700); ok(len(held) == 1, 'reading: the letters are being read again', len(held)); return lambda: held[0].fulfill(status=200, headers=fake_supa.CORS, content_type='application/json', body=old)
    kind = lambda t: t.pg.evaluate("window.__nextup.M.nextUp().filter(j => j.d).map(j => j.kind)"); at = MARCH.replace(month=1, day=26)
    t = Page(p, setup=setup, on=at); go = back(t); t.press('#v-next-up .open [data-do=finish]', 1500); ok(kind(t) == [], 'reading: filed meanwhile', kind(t)); go(); t.pg.wait_for_timeout(1500); ok(kind(t) == [] and 'File the testimony' not in t.text(), 'reading: and it stays filed when the older rows arrive', [kind(t), t.text()[:200]]); t.done('reading')
    t = Page(p, setup=setup, on=at); t.press('#v-next-up .open [data-do=finish]', 1500); go = back(t); t.press('#v-next-up .nx-all', 600); t.press('#leaf [data-key="wy:done"]', 400); t.press('#leaf [data-do=undo]', 1500); t.pg.keyboard.press('Escape'); go(); t.pg.wait_for_timeout(1500); ok(kind(t) == ['file'] and 'File the testimony' in t.text(), 'reading: taken back meanwhile, it is there to be filed', [kind(t), t.text()[:200], t.said()]); t.done('reading, Undo')
    # a save still on its way when the reading ends
    t = Page(p, setup=setup, on=at); go = back(t); slow = []; t.pg.route('**/rest/v1/rpc/testimony_transition*', lambda r: slow.append(r)); t.press('#v-next-up .open [data-do=finish]', 300); go(); t.pg.wait_for_timeout(1200); slow[0].fallback(); t.pg.wait_for_timeout(2000); ok(kind(t) == [] and len(slow) == 1, 'reading: a save that ends after the reading stays too', [kind(t), t.text()[:200]]); t.done('reading, slow save')
    # the look that follows fails, or never answers: the page is drawn all the same, and the next look works
    # (a held request is answered here before the end: with its route taken away it would go out to the real address)
    for say in ('fails', 'never answers'):
        kept, on = [], [True]
        def how(r):
            if not on[0]: return r.fallback()
            if say == 'fails': return r.fulfill(status=500, headers=fake_supa.CORS, content_type='application/json', body='{"message":"no answer"}')
            kept.append(r)
        t = Page(p, setup=setup, on=at); go = back(t, how); t.rec.data['bills'][0]['nickname'] = 'Renamed meanwhile'; go(); t.pg.wait_for_timeout(5200); ok(kind(t) == ['file'] and 'File the testimony' in t.text(), f'reading: the look after it {say}, and the page stands', [kind(t), t.said()])
        ok(len(kept) == (say != 'fails'), f'reading: it {say}, asked once', len(kept)); on[0] = False; t.x.update(status='filed', filed_by=by(t.rec, 'KR')['id'], filed_at=after(minutes=7), updated_at=ISO(datetime.datetime.utcnow())); t.pg.clock.fast_forward(61 * 1000); t.pg.wait_for_timeout(1500); [r.fulfill(status=200, headers=fake_supa.CORS, content_type='application/json', body='[]') for r in kept]; t.pg.wait_for_timeout(300); ok(kind(t) == [], f'reading: it {say}, and the next look still brings what is new', kind(t)); t.done(f'reading, {say}', allow=('500',))

@test
def hawaii_in_a_point(p):
    """the database writes Hawaii with its okina as it saves (migration 139): that is nobody's change, so Undo works and nothing is said to wait"""
    six = {'Hawaii': 'Hawai\u02bbi', 'Oahu': 'O\u02bbahu', 'Kauai': 'Kaua\u02bbi', 'Molokai': 'Moloka\u02bbi', 'Waianae': 'Wai\u02bbanae', 'Pomaikai': 'P\u014dmaika\u02bbi'}
    def fix(x): return re.sub(r'\b(' + '|'.join(six) + r')\b', lambda m: six[m.group(1)], x)
    def okina(t, table):
        def f(r):
            if r.request.method != 'PATCH': return r.fallback()
            b = json.loads(r.request.post_data); b['talking_points'] = [fix(x) for x in b['talking_points']] if b.get('talking_points') else b.get('talking_points'); r.fallback(post_data=json.dumps(b))
        t.pg.route(f'**/rest/v1/{table}*', f)
    def issue(published, admin):
        def f(rec): (None if admin else plain(rec)); on = {x['issue_id'] for x in rec.data['bill_issues']}; i = next(x for x in rec.data['issues'] if x['id'] in on); i.update(published_at=published, archived_at=None, talking_points=['One sample']); return i
        return f
    V = '.view:not([hidden]) '; says = 'Families in Hawaii and on Oahu need this. See hawaii.gov, Hawaiian and Molokai\u2019s.'; want = fix(says)
    for pub, admin in (('2026-01-01T00:00:00Z', True), (None, False)):
        t = Page(p, setup=issue(pub, admin), march=True); i = t.x; okina(t, 'issues'); t.pg.evaluate("n => { location.hash = '#issue/' + window.__nextup.M.slug(n) + '/points'; }", i['name']); t.pg.wait_for_timeout(700); t.press(V + '[data-do=is-new]', 400); t.pg.locator(V + 'textarea.is-ta').fill(says); t.press(V + '.is-edit [data-do=is-keep]', 1400); w = t.rec.writes_to('issues', 'PATCH')
        ok('point added' in t.said() and 'waits' not in t.said() and i['talking_points'] == ['One sample', want], f'okina: added, admin {admin}', [t.said(), i['talking_points']]); ok(want in t.text(V + '.is-points'), f'okina: shown as it is stored, admin {admin}', t.text(V + '.is-points')[:300])
        t.press('#undo [data-do=undo]', 1400); ok(i['talking_points'] == ['One sample'] and 'teammate' not in t.said(), f'okina: Undo takes it back, admin {admin}', [t.said(), i['talking_points']]); t.done(f'okina, admin {admin}')
    def bill(rec): b = next(b for b in rec.data['bills'] if b['bill_number'] == 'HB2121'); b['talking_points'] = ['First sample point']; return b
    t = Page(p, setup=bill, march=True); b = t.x; okina(t, 'bills'); t.bill(key(b), 'points'); t.press('#v-bill [data-do=newpoint]', 300); t.pg.keyboard.type('Kauai needs it'); t.pg.keyboard.press('Enter'); t.pg.wait_for_timeout(1300); ok(b['talking_points'] == ['First sample point', fix('Kauai needs it')] and 'point added' in t.said(), 'okina: on a bill', [t.said(), b['talking_points']])
    t.press('#undo [data-do=undo]', 1400); ok(b['talking_points'] == ['First sample point'] and 'teammate' not in t.said(), 'okina: Undo on a bill', [t.said(), b['talking_points']]); t.done('okina on a bill')

@test
def late_and_waiting(p):
    """on the phone the large block is the only one that names a letter past its deadline, so it says that it is late; and the middle of every name in a panel is its own"""
    def late(rec): quiet(rec); plain(rec); b = fresh(rec); lead(rec, b, rec.me['id']); return draft(rec, b, hearing(rec, b, days=3 / 24, due=1), 'review', submitted_by=rec.me['id'], submitted_at=after(hours=-2))
    for w, h in ((1440, 900), (375, 667), (360, 740)):
        t = Page(p, w, h, setup=late, on=MARCH.replace(month=1, day=26)); s = t.text(); ok('Accepted until' in t.text('#v-next-up .nx-out') and 'left' not in t.text('#v-next-up .nx-out .say'), f'late: said in the large block at {w}', s[:300]); ok(t.pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'late: nothing runs off at {w}'); t.shot(f'late{w}'); t.done(f'late {w}')
    OWN = """() => { const bad = []; let n = 0; for (const b of document.querySelectorAll(':is(#v-bill, #v-hearing):not([hidden]) :is(.p-go, .billpage-link1, .ln-say button, .ln-say a, .bp-say button, .bp-say a, .hd-top button, .hd-top a, [data-do=page])')) { b.scrollIntoView({ block: 'center' }); for (const r of b.getClientRects()) { if (r.width < 5) continue; n++; const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!h || !b.contains(h)) bad.push(b.textContent.trim().slice(0, 30)); } } return [n, bad]; }"""
    for w, h in ((360, 740), (390, 844)):
        t = Page(p, w, h, march=True); t.pg.emulate_media(reduced_motion='reduce'); l = t.pg.evaluate("() => { const M = window.__nextup.M, h = M.hearings().slice(0, 12); return h.map(x => ['hearing', x.id]).concat([...new Set(h.flatMap(x => x.bills))].slice(0, 25).map(n => ['bill', n])); }"); n = 0; bad = []
        for k, i in l: t.pg.evaluate("([k, i]) => { window.__nextup.APP.close(true); window.__nextup.APP.leaf(k, i); }", [k, i]); t.pg.wait_for_timeout(120); r = t.pg.evaluate(OWN); n += r[0]; bad += [(i, x) for x in r[1]]
        ok(n > 20 and not bad, f'taps: {n} names on {len(l)} pages are their own at {w}', [n, bad[:4]]); t.done(f'taps {w}')

@test
def what_is_still_yours(p):
    """what is late and what comes after sending, said where it is read (R-440): filing is still yours; a deadline that passed today; the Capitol's last hour; anybody may email a chair; yours to approve later"""
    morning = dict(on=MARCH)      # Monday, 9:00 AM in Hawaii
    def mine_due(status, mins, sent=True):
        def f(rec):
            quiet(rec); plain(rec); me = rec.me['id']; rec.data['bill_assignments'][:] = [a for a in rec.data['bill_assignments'] if a['advocate_id'] != me]; b = fresh(rec); lead(rec, b, me)
            h = hearing(rec, b, days=(mins / 60 + 24) / 24, due=1); return b, draft(rec, b, h, status, submitted_by=me if sent else None, submitted_at=after(hours=-2) if sent else None)
        return f
    # sent from the phone: the line says that filing is still yours, and so does the block that counts down
    for w, h in ((390, 844), (1440, 900)):
        t = Page(p, w, h, setup=mine_due('draft', 180, sent=False), **morning); b, d = t.x; t.press('#v-next-up .open [data-do=finish]', 1800); s = t.said() + ' | ' + t.text(); t.shot(f'yours-to-file-{w}')
        ok('Then you file it by' in s and 'then you file it' in t.text(), f'sent at {w}: filing is still yours, said at once and where it waits', s[:500]); t.done(f'yours to file {w}')
    # the last hour: what comes after it; three hours off, not yet
    for mins, is_said in ((40, True), (180, False)):
        t = Page(p, setup=mine_due('draft', mins, sent=False), **morning); s = t.text('#v-next-up .open'); t.shot(f'last-hour-{mins}'); ok(bool(re.search(r'After [0-9:]+ [AP]M it counts as late, accepted until', s)) == is_said and ('testimony is due in' in s.lower() or 'due at the capitol in' in s.lower()), f'last hour: {mins} minutes off', s[:500]); t.done(f'last hour {mins}')
    # the deadline passed this morning: it stays in the line that counts down, and says until when it is still taken
    for w, h in ((390, 844), (1440, 900)):
        t = Page(p, w, h, setup=mine_due('review', -60), **morning); b, d = t.x; s = t.text(); t.shot(f'shut-today-{w}')
        ok('Not approved yet' in s and 'Accepted late until' in s and 'tomorrow' in s, f'shut today at {w}: said until when it is taken', s[:500]); t.done(f'shut today {w}')
        # Nudge, then Send in the box it opened, on the bill's panel and in the large block: one press each. Where the page scrolled, Send has come under the finger: put there here
        for where, first, send in (('page', '#v-bill [data-do=leaf][data-a=nudge]', '#leaf [data-do=nudge-send]'), ('block', '#v-next-up [data-do=nx-nudge]', '#v-next-up [data-do=nudge1]')):
            t = Page(p, w, h, setup=mine_due('review', 180), **morning); tap = t.pg.touchscreen.tap if w < 1000 else t.pg.mouse.click
            if where == 'page': t.bill(key(t.x[0]))
            n = t.pg.locator(first).first; n.scroll_into_view_if_needed(); a = n.bounding_box(); x, y = a['x'] + a['width'] / 2, a['y'] + a['height'] / 2; tap(x, y); t.pg.wait_for_timeout(900)
            t.pg.locator(send).first.evaluate("(e, y) => { const r = e.getBoundingClientRect(); e.style.position = 'relative'; e.style.top = `${y - r.y - r.height / 2}px`; e.style.zIndex = 99; }", y); tap(x, y); t.pg.wait_for_timeout(1500)
            ok('Press again' not in t.said() and not t.pg.locator(send).count(), f'nudge {where} at {w}: Send is taken at the first press', [t.said(), t.text()[:300]]); t.done(f'nudge send {where} {w}')
    # one passed an hour ago and another closes in 20 minutes, both with the same approver: what can still go in is counted down, the other is one quiet line (R-440)
    def two_waiting(mins, job):
        def f(rec):
            quiet(rec); plain(rec); me = rec.me['id']; rec.data['bill_assignments'][:] = [a for a in rec.data['bill_assignments'] if a['advocate_id'] != me]; l = []
            for n, m in enumerate((-60, mins)):
                b = fresh(rec, n); lead(rec, b, me); draft(rec, b, hearing(rec, b, days=(m / 60 + 24) / 24, due=1), 'review', submitted_by=me, submitted_at=after(hours=-3)); l.append(b)
            if job: b = fresh(rec, 2); lead(rec, b, me); draft(rec, b, hearing(rec, b, days=4, due=1))
            return l
        return f
    for w, h in ((390, 844), (1280, 800)):
        for job, mins, left in ((False, 20, '20 minutes left'), (True, 20, '20 minutes left'), (True, 300, '5 hours left')):
            t = Page(p, w, h, setup=two_waiting(mins, job), **morning); gone, soon = (key(b) for b in t.x); tag = f'one passed, one in {mins} minutes at {w}, ' + ('a job open' if job else 'nothing open')
            said = f'{gone}: not approved yet. Accepted late until 8:00 AM tomorrow'; block = t.text('#v-next-up .nx-yellow' if job else '#v-next-up .nx-out'); s = t.text(); t.shot(f'two-{mins}-{w}-{int(job)}')
            # beside open work it is one line, for the one that can still go in; the passed one stands under All with you
            if job: ok(soon in block and left in block and gone not in block if mins == 20 else not block, f'{tag}: the time left is counted down in one line, within two hours', [block, s[:600]])
            else: ok(left in block and soon in block and said in block and s.count('Accepted late until') == 1, f'{tag}: the time left is counted down, the passed one is said once', [block, s[:600]])
            if not job: ok(t.pg.locator('#v-next-up .nx-out [data-do=nx-nudge]').is_visible(), f'{tag}: Nudge stands for the one that can still go in', block)
            else: t.pg.evaluate("window.__nextup.APP.go('next-up/all')"); t.pg.wait_for_timeout(700); t.press('#v-next-up-all [data-key="wy:wait"]', 500); hot = t.text('#v-next-up-all'); ok(gone in hot and soon in hot and 'Late, still accepted until 8:00 AM tomorrow' in hot, f'{tag}: both stand under All with you, and which is late', hot[:500])
            t.done(tag)
    # a called-off hearing: finished and sent is not "started"
    def off(rec): b, d = mine_due('review', 3000)(rec); rec.data['hearings'][-1]['status'] = 'cancelled'; return b, d
    t = Page(p, setup=off, **morning); b, d = t.x; t.bill(key(b), 'testimony'); s = t.text('#v-bill'); ok('The testimony was waiting for approval' in s and 'was started' not in s, 'called off: it was waiting for approval', s[:600]); t.done('called off sent')
    # somebody else's ask: anybody may send it, said on their page and on the bill, with the button beside it
    def asks_of_kris(rec):
        quiet(rec); plain(rec); me, kr = rec.me['id'], by(rec, 'KR')['id']; rec.data['bill_assignments'][:] = [a for a in rec.data['bill_assignments'] if a['advocate_id'] != me]; b = fresh(rec); lead(rec, b, kr); return b
    for w, h in ((390, 844), (1440, 900)):
        t = Page(p, w, h, setup=asks_of_kris, **morning); who, bill = t.pg.evaluate("() => { const M = window.__nextup.M, j = M.state().jobs.find(j => j.kind === 'ask' && !j.done && !j.soon && !M.has(j) && j.ids.length === 1); return j ? [M.nameOfId(j.ids[0]), j.bill] : ['', '']; }"); ok(bool(who), 'anyone: there is an ask with somebody else', who)
        for kind, arg in (('bill', bill),):
            t.pg.evaluate("([k, a]) => { window.__nextup.APP.close(true); window.__nextup.APP.leaf(k, a); }", [kind, arg]); t.pg.wait_for_timeout(700); s = t.text('#v-bill .bp-move'); t.shot(f'anyone-{kind}-{w}')
            ok(f'Anyone may send this. It then comes off {who}’s list' in s and 'Email the chair' in s, f'anyone: on the {kind} at {w}', s[:600])
        # "Open the full page" from that panel must not lose it
        t.pg.evaluate("n => { window.__nextup.APP.close(true); window.__nextup.APP.open('bill', n); }", bill); t.pg.wait_for_timeout(900); s = t.text('#v-bill .bp-move'); t.shot(f'anyone-page-{w}'); ok(f'Anyone may send this. It then comes off {who}’s list' in s and 'Email the chair' in s, f'anyone: on the full page at {w}', s[:600])
        t.done(f'anyone {w}')
    # waiting for the approver, and yours to approve once the deadline is near
    def waits(rec):
        quiet(rec); plain(rec); me, kv = rec.me['id'], by(rec, 'KV')['id']; rec.me.update(is_reviewer=True); rec.data['bill_assignments'][:] = [a for a in rec.data['bill_assignments'] if a['advocate_id'] != me]; b = fresh(rec); lead(rec, b, kv)
        return draft(rec, b, hearing(rec, b, days=2, due=1), 'review', submitted_by=kv, submitted_at=after(hours=-2))
    for w, h in ((390, 844), (1440, 900)):
        t = Page(p, w, h, setup=waits, **morning); s = t.text(); t.shot(f'yours-later-{w}'); ok('You can approve it from 3:00 AM tomorrow' in s and '1 waits for' in s, f'yours later at {w}: said', s[:500])
        if '1 waits for' in s: t.press('#v-next-up .nx-yours', 900); ok(t.pg.locator('#v-bills-testimony').is_visible(), f'yours later at {w}: and it opens them', t.pg.url)
        t.done(f'yours later {w}')

@test
def write_and_send(p):
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b); return b, draft(rec, b, h)
    t = Page(p, setup=setup); b, d = t.x; s = t.text(); t.shot('write'); ok('Write the testimony' in s, 'write: the job is there', s[:300])
    a = t.pg.locator('#v-next-up .open .acts a.btn').first; ok(a.get_attribute('href') == d['doc_url'] and a.get_attribute('target') == '_blank', 'write: the main button opens the Google Doc', a.get_attribute('href'))
    t.press('#v-next-up .open [data-do=finish]', 1600); c = t.rec.rpc_calls('testimony_transition'); ok(len(c) == 1 and c[0]['body'].get('p_action') == 'submit', 'write: testimony_transition submit', c or t.said())
    t.press('[data-do=undo]', 1500); c = t.rec.rpc_calls('testimony_transition'); ok(len(c) == 2 and c[1]['body'].get('p_action') == 'withdraw', 'write: Undo withdraws it', [x['body'] for x in c]); ok('Taken back' in t.said() and 'already told' in t.said(), 'write: Undo says who was told already', t.said()); t.done('write')

@test
def own_sent(p):
    """the approver sends their own (R-439, migration 212): the second lookers were told as well, so the line under Undo names them; with a second approver they were not, and it does not"""
    def setup(rec, other=False):
        quiet(rec); rec.me.update(is_admin=False, can_approve=True, is_reviewer=False); b = fresh(rec); lead(rec, b, rec.me['id'])
        for a in rec.data['advocates']:
            if a['id'] != rec.me['id']: a.update(can_approve=False)
        if other: by(rec, 'KV').update(can_approve=True)
        return draft(rec, b, hearing(rec, b)), [a['full_name'].split(' ')[0] for a in rec.data['advocates'] if a.get('is_reviewer') and not a.get('is_admin') and a.get('is_active') is not False and a['id'] != rec.me['id']]
    for other in (False, True):
        t = Page(p, setup=lambda rec: setup(rec, other)); d, looks = t.x; t.press('#v-next-up .open [data-do=finish]', 1600); t.press('[data-do=undo]', 1500); s = t.said()
        ok(len(looks) > 0 and 'already told' in s and all((n in s) != other for n in looks), 'own: ' + ('with a second approver the second lookers are not named' if other else 'Undo names the second lookers, who were told'), [looks, s]); t.done('own')

@test
def own_read(p):
    """the approver's own testimony, days before its deadline, is on a second looker's list and their Approve is saved; a teammate's is not on it, nor is it theirs to approve"""
    def setup(rec, who):
        quiet(rec); rec.me.update(is_admin=False, can_approve=False, is_reviewer=True)
        for a in rec.data['advocates']:
            if a['id'] != rec.me['id']: a.update(can_approve=a['initials'] == 'KR')
        b = fresh(rec); s = by(rec, who)['id']; lead(rec, b, s); return draft(rec, b, hearing(rec, b), 'review', submitted_by=s, submitted_at=after(hours=-2))
    t = Page(p, setup=lambda rec: setup(rec, 'KR')); s = t.text(); ok('Approve Kris' in s, "own: a second looker is asked to approve the approver's own", s[:300]); t.shot('own-read')
    t.press('#v-next-up .open [data-do=main]', 1600); c = t.rec.rpc_calls('testimony_transition'); ok(len(c) == 1 and c[0]['body'].get('p_action') == 'approve' and c[0]['body'].get('p_draft') == t.x['id'], 'own: their Approve is saved', c or t.said()); t.done('own read')
    t = Page(p, setup=lambda rec: setup(rec, 'KV')); s = t.text(); may = t.pg.evaluate("() => { const M = window.__nextup.M; return M.state().jobs.filter(j => j.kind === 'approve').map(j => [M.has(j), M.may(j)]); }"); ok('Approve Kevin' not in s and may == [[False, False]], "own: a teammate's is still the approver's", [may, s[:300]]); t.done('own read, a teammate')

@test
def fix_again(p):
    """sending a fixed letter clears the approver's words in the tracker, so nothing offers to take that back"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b); return b, draft(rec, b, h, 'draft', review_note='Say what it costs.', submitted_by=rec.me['id'])
    t = Page(p, setup=setup); s = t.text(); ok('Fix the testimony' in s and 'Say what it costs.' in s, 'fix: the job and the words asked for', s[:300]); t.press('#v-next-up .open [data-do=finish]', 1600); c = t.rec.rpc_calls('testimony_transition'); ok(len(c) == 1 and c[0]['body'].get('p_action') == 'submit', 'fix: testimony_transition submit', c or t.said())
    ok(not t.pg.locator('[data-do=undo]:visible').count(), 'fix: no Undo is offered', t.text()[:200]); t.pg.keyboard.press('Meta+z'); t.pg.wait_for_timeout(800); ok(len(t.rec.rpc_calls('testimony_transition')) == 1, 'fix: the keyboard does not take it back either'); t.done('fix')

@test
def approve(p):
    def setup(rec): quiet(rec); signs(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); h = hearing(rec, b); return b, draft(rec, b, h, 'review', submitted_by=by(rec, 'KV')['id'], submitted_at=after(hours=-2))
    t = Page(p, setup=setup); b, d = t.x; s = t.text(); t.shot('approve'); ok('Approve ' in s, 'approve: the job is there for the admin', s[:300])
    t.press('#v-next-up .open [data-do=nx-change], #v-next-up .open button.second', 500); print('   change:', t.text('#v-next-up .open')[:300])
    box = t.pg.locator('#v-next-up .open textarea'); ok(box.count() == 1, 'approve: Ask for a change opens one box')
    if box.count(): box.fill('Please say what it costs.'); t.press('#v-next-up .open .btn.main', 1500); c = t.rec.rpc_calls('testimony_transition'); ok(len(c) == 1 and c[0]['body'].get('p_action') == 'request_changes' and c[0]['body'].get('p_note') == 'Please say what it costs.', 'approve: request_changes with the note', c or t.said())
    t.done('approve')

@test
def approve_yes(p):
    def setup(rec): quiet(rec); signs(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); h = hearing(rec, b); return b, draft(rec, b, h, 'review', submitted_by=by(rec, 'KV')['id'], submitted_at=after(hours=-2))
    t = Page(p, setup=setup); t.press('#v-next-up .open [data-do=main]', 1600); c = t.rec.rpc_calls('testimony_transition'); ok(len(c) == 1 and c[0]['body'].get('p_action') == 'approve', 'approve: testimony_transition approve', c or t.said()); t.shot('approved')
    t.press('[data-do=undo]', 1500); c = t.rec.rpc_calls('testimony_transition'); ok(len(c) == 2 and c[1]['body'].get('p_action') == 'unapprove', 'approve: Undo takes it back', [x['body'].get('p_action') for x in c] or t.said()); t.done('approve yes')

@test
def other_side(p):
    def setup(st, made='Support', pos='oppose'):
        def f(rec):
            quiet(rec); signs(rec); b = fresh(rec, position=pos); lead(rec, b, by(rec, 'KV')['id']); h = hearing(rec, b)
            return draft(rec, b, h, st, header={'{{POSITION}}': made}, submitted_by=rec.me['id'] if st == 'approved' else by(rec, 'KV')['id'], submitted_at=after(hours=-2), approved_by=by(rec, 'KR')['id'] if st == 'approved' else None, approved_at=after(hours=-1) if st == 'approved' else None)
        return f
    for st, tag in (('approved', 'file'), ('review', 'approve')):
        t = Page(p, setup=setup(st)); o = '#v-next-up .open '; s = t.text(o); t.shot('otherside-' + tag); ok('Started when our position was “Support”. It is now “Oppose”. Check that the testimony says so' in s, tag + ': says the letter was written for the other side', s[:300])
        m = t.pg.locator(o + '.btn.main'); ok(m.count() == 1 and 'Open the testimony' in m.first.inner_text() and 'docs.google.com' in (m.first.get_attribute('href') or ''), tag + ': the main button opens the letter', m.first.inner_text() if m.count() else s[:200]); t.done('other side, ' + tag)
    t = Page(p, setup=setup('approved', 'Strongly support', 'support')); m = t.pg.locator('#v-next-up .open .btn.main'); ok('File at the Capitol' in m.first.inner_text(), 'file: the same side, only weaker, changes nothing'); t.done('same side')

@test
def choose_position(p):
    def setup(rec): quiet(rec); b = fresh(rec); b['position'] = None; b['is_public'] = False; lead(rec, b, rec.me['id']); hearing(rec, b); return b
    t = Page(p, setup=setup); b = t.x; s = t.text(); t.shot('position'); ok('Choose our position' in s, 'position: the job is there', s[:300]); t.press('#v-next-up .open [data-do=position][data-b="1"]', 1500)
    w = t.rec.writes_to('bills', 'PATCH'); ok(len(w) == 1 and w[0]['body'].get('position') == 'support', 'position: PATCH bills position=support', w or t.said()); t.press('[data-do=undo]', 1500); w = t.rec.writes_to('bills', 'PATCH'); ok(len(w) == 2 and w[1]['body'].get('position') is None, 'position: Undo puts it back', w); t.done('position')

@test
def take_a_lead(p):
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b); hearing(rec, b); return b
    t = Page(p, setup=setup); b = t.x; t.lead_of(key(b)); t.shot('leaf-nolead'); print('   ', t.text('#leaf')[:400])
    t.pg.locator('#leaf .p-pick button', has_text='You').first.click(); t.pg.wait_for_timeout(1200); w = t.rec.rpc_calls('set_bill_leads') + t.rec.writes_to('bill_assignments'); ok(len(w) >= 1, 'lead: one write says who leads', t.said() or str(t.rec.writes)); print('   ', [x.get('body') for x in w], t.said()); t.done('lead')

@test
def note_and_message(p):
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); hearing(rec, b); return b
    t = Page(p, setup=setup); b = t.x; leg = next(l['id'] for l in t.rec.data['legislators'] if l.get('active') is not False); t.talk(f'leg:{leg}|bill:{key(b)}'); ok(t.pg.locator('#talk-said').count() == 1, 'note: the box is there', t.text('#leaf')[:300])
    t.pg.fill('#talk-said', 'Asked about the cost.'); t.press('#leaf [data-do=talk-save]', 1300); w = t.rec.writes_to('legislator_notes', 'POST'); ok(len(w) == 1 and 'Asked about the cost.' in str(w[0]['body']) and str(leg) in str(w[0]['body']), 'note: one POST holds the words', str(t.rec.writes) + t.said()); print('   ', w[:1] and w[0]['path'], t.said())
    t.done('note')

@test
def somebody_was_first(p):
    def setup(rec): quiet(rec); signs(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); h = hearing(rec, b); return b, draft(rec, b, h, 'review', submitted_by=by(rec, 'KV')['id'], submitted_at=after(hours=-2))
    t = Page(p, setup=setup); b, d = t.x; d.update(status='approved', approved_by=by(t.rec, 'KR')['id'], approved_at=after(minutes=-1)); t.press('#v-next-up .open [data-do=main]', 1600); c = t.rec.rpc_calls('testimony_transition')
    ok(len(c) == 0, 'first: nothing is written when somebody approved it a moment ago', c); ok(by(t.rec, 'KR')['full_name'].split()[0] in t.said(), 'first: it says who was first', t.said()); t.shot('first'); t.done('first')

@test
def save_fails(p):
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b); return b, draft(rec, b, h)
    t = Page(p, setup=setup); t.pg.route('**/rest/v1/rpc/testimony_transition*', lambda r: r.abort()); t.press('#v-next-up .open [data-do=finish]', 1600); ok('shows what was saved' in t.said() and 'Write the testimony' in t.text(), 'fails: it says so and the job stays', t.said()); t.shot('fails'); t.done('fails', allow=('Failed to', 'fetch', 'ERR_FAILED', 'TypeError'))

def key(b): return b['bill_number'][:2] + ' ' + str(int(b['bill_number'][2:]))
def body(l): return [x.get('body') for x in l]

def say(rec, b, ini, body, **ago):
    m = {'id': str(uuid.uuid4()), 'bill_id': b['id'], 'advocate_id': by(rec, ini)['id'], 'body': body, 'created_at': after(**ago), 'deleted_at': None}; rec.data.setdefault('bill_messages', []).append(m); return m

@test
def message_lines(p):
    """a message unread for you is a line on Next Up, by the rule its writer is told, and the day is not said to be done over it; old, other people's and done ones are not (R-440)"""
    def setup(rec):
        quiet(rec); plain(rec); rec.data['bill_assignments'][:] = []; rec.data['bill_messages'] = []; rec.data['bill_message_reads'] = []
        b, old, other, watched, asked = [fresh(rec, i) for i in range(5)]; watched['position'] = 'monitor'
        rec.data['bill_follows'] = [{'advocate_id': rec.me['id'], 'bill_id': x['id']} for x in (b, old, watched, asked)]
        say(rec, b, 'KV', 'Chair Todd wants a cost page by 5 PM today', hours=-2); say(rec, old, 'KV', f'@{rec.me["full_name"].split()[0]} an old note', days=-8)
        say(rec, other, 'KV', 'not a bill of yours', hours=-2); say(rec, watched, 'KV', 'only watched', hours=-2)
        h = hearing(rec, asked); draft(rec, asked, h, 'approved', submitted_by=by(rec, 'KV')['id'], submitted_at=after(hours=-30), approved_by=by(rec, 'KR')['id'], approved_at=after(hours=-1))
        say(rec, asked, 'KV', f'@{by(rec, "KR")["full_name"].split()[0]} please approve my testimony: {key(asked)}, {asked["nickname"]}. 3 hours left.', hours=-3)
        return b, old, asked
    for w, h in ((1440, 900), (390, 844)):
        look = "() => { const s = getComputedStyle(document.querySelector('#v-next-up .stage h1')); return [s.color, s.display, s.borderTopWidth]; }"
        t = Page(p, w, h, setup=setup, march=True); b, old, asked = t.x; line = t.pg.locator('#v-next-up :is(.nx-letter, .nx-strip):visible'); tag = f'message lines {w}'      # with nothing due the message itself stands on the page; beside work it is a line on the phone and a number on the laptop (R-451)
        x = ' '.join(line.first.inner_text().split()) if line.count() else ''; ok(line.count() == 1 and re.search(r'Kevin( wrote)?: Chair Todd wants a cost page', x) and '@' not in x and (w < 1000 or key(b) in x), f'{tag}: one, without an @, with its first words', x or t.text()[:300])
        ok(t.text('#word') == '1', f'{tag}: the number at the top agrees', t.text('#word')); s = t.text('#v-next-up .stage'); ok('Nothing due today' in s and 'on top of it' not in s, f'{tag}: the day is not said to be done', s[:200]); unread = t.pg.evaluate(look); t.shot(f'msg-lines-{w}')
        t.press('#v-next-up :is(.nx-letter .btn, .nx-strip)', 900); ok('Chair Todd' in t.text('#leaf') and 'Kevin' in t.text('#leaf') and key(b) in t.text('#leaf'), f'{tag}: the line opens what the number opens', t.text('#leaf')[:300]); t.pg.keyboard.press('Escape'); t.pg.wait_for_timeout(600)
        ok(not line.count() and not t.pg.locator('#word:visible').count() and 'Nothing due today' in t.text('#v-next-up .stage'), f'{tag}: opened, it is gone from both', t.text()[:200])
        done = t.pg.evaluate(look); ok(unread == done, f'{tag}: the heading over a message looks like any other heading', [unread, done])
        t.bill(key(asked), 'messages'); x = t.text('#v-bill .p-talk, #v-bill .billpage-part'); ok(f'{by(t.rec, "KR")["full_name"].split()[0]} approved it' in x, f'{tag}: under the request stands what became of it', x[:400]); t.shot(f'msg-done-{w}'); t.done(tag)

@test
def not_yours(p):
    """a nudge to a teammate is theirs alone, also to a follower and a second lead; "No testimony this time" with no reason is nobody's words, with one it says the reason; a nudge's countdown is not repeated; a called-off hearing ends it (R-440)"""
    def setup(rec):
        quiet(rec); plain(rec); rec.data['bill_assignments'][:] = []; rec.data['bill_messages'] = []; rec.data['bill_message_reads'] = []
        followed, second, bare, why, off, live, moved = [fresh(rec, i) for i in range(7)]; me = rec.me['id']; first, rick = rec.me['full_name'].split()[0], by(rec, 'RK')['full_name'].split()[0]
        rec.data['bill_follows'] = [{'advocate_id': me, 'bill_id': x['id']} for x in (followed, bare, why)]; lead(rec, second, by(rec, 'RK')['id'], me)
        def nudge(b, who, title, ago=-4): say(rec, b, 'KV', f'@{who} {title}: {key(b)}, {b["nickname"]}. 12 hours left.', hours=ago)
        nudge(followed, rick, 'write the testimony'); nudge(second, rick, 'write the testimony'); say(rec, second, 'KV', f'@{rick} From Team: the testimony is not written. Can you get it in?', hours=-3)
        say(rec, bare, 'KV', 'No testimony this time: HLT, Wed 18 March 9:00 AM.', hours=-2); say(rec, why, 'KV', 'No testimony this time: HLT, Wed 18 March noon. We said it all in the House.', hours=-2)
        h = hearing(rec, off); h['status'] = 'cancelled'; draft(rec, off, h, 'approved', submitted_by=me, submitted_at=after(hours=-30), approved_by=by(rec, 'KR')['id'], approved_at=after(hours=-6)); nudge(off, first, 'file the testimony', -1)
        lead(rec, moved, me); hearing(rec, moved)['status'] = 'cancelled'; hearing(rec, moved, days=8); nudge(moved, first, 'write the testimony')
        lead(rec, live, me); hearing(rec, live); nudge(live, first, 'write the testimony')
        return [key(b) for b in (followed, second, bare, why, off, live, moved)]
    t = Page(p, setup=setup, march=True); followed, second, bare, why, off, live, moved = t.x
    got, number = t.pg.evaluate("() => window.__nextup.M.unread().map(m => m.bill)"), t.text('#word')
    t.pg.evaluate("location.hash = '#me/messages'"); t.pg.wait_for_timeout(900); x = t.text('.view:not([hidden])').replace('\xa0', ' ').split('Answered or read')[0]      # beside work the first page of a laptop gives the number (R-451); what they say stands here
    ok(followed not in got and second not in got, 'not yours: a nudge to a teammate is no line for a follower or a second lead', [got, x])
    ok(bare not in x, 'not yours: the button\'s own line, no reason typed, is no message', x)
    ok(re.search(re.escape(why) + ' No testimony this time: We said it all in the House\\.', x) and 'HLT' not in x, 'not yours: with a reason the line says the reason and no committee code', x)
    ok(off not in got and off not in x, 'not yours: a nudge about a called-off hearing is not still to do', [got, x])
    ok(moved in got, 'not yours: a hearing moved to another day keeps its nudge', got)
    ok(re.search(re.escape(live) + ' write the testimony: ', x) and 'left' not in x, 'not yours: a nudge is said without its old countdown', x)
    ok(number == '3' and sorted(got) == sorted([why, live, moved]), 'not yours: the number agrees', [t.text('#word'), got]); t.shot('not-yours')
    s = t.bill(off, 'messages'); s = t.text('#v-bill .billpage-part'); ok(s.count('The hearing was cancelled') == 1, 'not yours: under the request it says once that the hearing was cancelled', s[:400]); t.shot('not-yours-cancelled'); t.done('not yours')

@test
def nudge_done(p):
    """a nudge stops counting when the thing it asked for is done, for each kind, and not before: another letter on the same bill is not it (R-440)"""
    def setup(rec):
        quiet(rec); rec.data['bill_assignments'][:] = []; rec.data['bill_messages'] = []; rec.data['bill_message_reads'] = []
        first, kv, kr = rec.me['full_name'].split()[0], by(rec, 'KV')['id'], by(rec, 'KR')['id']; l = [fresh(rec, i) for i in range(8)]
        def nudge(b, title): say(rec, b, 'KV', f'@{first} {title}: {key(b)}, {b["nickname"]}. 3 hours left.', hours=-3)
        def letter(b, status, committee='HLT', days=6, **k): return draft(rec, b, hearing(rec, b, days=days, committee=committee), status, submitted_by=kv, submitted_at=after(hours=-4), **k)
        two, back, side, led, went, looked, wrote, ask = l
        letter(two, 'approved', approved_by=kr, approved_at=after(hours=-1)); letter(two, 'review', 'FIN', days=7); nudge(two, 'please approve my testimony')
        letter(back, 'draft', review_note='Add the cost', updated_at=after(hours=-1)); nudge(back, 'please approve my testimony')
        nudge(side, 'choose our side')
        lead(rec, led, kv); nudge(led, 'choose who leads it')
        letter(went, 'filed', days=-2, approved_by=kr, approved_at=after(days=-3), filed_by=kr, filed_at=after(hours=-1)); nudge(went, 'did it go in?')
        letter(looked, 'approved', approved_by=kr, approved_at=after(hours=-5), second_approved_by=kr, second_approved_at=after(hours=-1)); nudge(looked, 'give it a second look')
        letter(wrote, 'review').update(submitted_at=after(hours=-1)); nudge(wrote, 'write the testimony')
        lead(rec, ask, rec.me['id']); nudge(ask, 'ask the chair for a hearing')
        return [key(b) for b in l]
    t = Page(p, setup=setup, march=True); two, back, side, led, went, looked, wrote, ask = t.x
    said = lambda: t.pg.evaluate("() => { const M = window.__nextup.M, u = M.unread(); return Object.fromEntries(M.state().messages.map(m => [m.bill, [M.became(m), u.includes(m)]])); }")
    r = said(); ok(r[two] == ['', True], 'nudge done: the other letter on the bill is approved, the one still waiting is not', r[two])
    for n, words, what in ((back, 'sent it back', 'a letter sent back'), (side, 'Our position is chosen', 'our side'), (led, 'Kevin leads it now', 'who leads it'), (went, 'filed it', 'did it go in'), (looked, 'gave it the second approval', 'a second approval'), (wrote, 'wrote it', 'writing it')):
        ok(words in r[n][0] and not r[n][1], f'nudge done: {what}', r[n])
    ok(r[ask] == ['', True], 'nudge done: a chair not asked yet', r[ask])
    k = t.pg.evaluate("n => ['Fix it and send it back', 'Fix it and send it again', 'Fix the testimony', 'Choose who leads it', 'Choose a lead'].map(w => window.__nextup.M.nudgeOf({ bill: n, text: `@Kris ${w[0].toLowerCase()}${w.slice(1)}: ${n}, its name. 3 hours left.` }))", ask); ok(k == ['fix', 'fix', 'fix', 'assign', 'assign'], 'nudge done: a reminder that was sent with the older words is still known as one (R-451)', k)
    t.pg.evaluate("async n => { const M = window.__nextup.M, A = await import('/nextup2/act.js'); await A.finish(M.state().jobs.find(j => j.bill === n && j.kind === 'ask' && !j.done).id); M.refresh('own'); }", ask); t.pg.wait_for_timeout(600)
    r = said(); ok('asked' in r[ask][0] and not r[ask][1], 'nudge done: a chair asked', r[ask])
    j = t.pg.evaluate("n => { const M = window.__nextup.M, j = M.state().jobs.find(j => j.bill === n && j.kind === 'ask' && j.done); return j && [j.at ?? null, j.b.ask.at]; }", ask); ok(j and j[0] is not None and j[0] == j[1], 'nudge done: the finished ask keeps the time it was asked', j)
    t.done('nudge done')

@test
def nudge_as_written(p):
    """a nudge in the words the page itself writes, for one bill and for several, is known as one, and counts until all of it is done (R-440: the words were changed in one place and read in another)"""
    def setup(rec):
        quiet(rec); rec.data['bill_assignments'][:] = []; rec.data['bill_messages'] = []; rec.data['bill_message_reads'] = []; kv = by(rec, 'KV')['id']; l = [fresh(rec, i) for i in range(5)]
        for i, (b, st) in enumerate(zip(l[:4], ('review', 'review', 'review', 'approved'))): lead(rec, b, kv); draft(rec, b, hearing(rec, b, days=2 + i % 2, committee=['HLT', 'FIN', 'EDN', 'JHA'][i]), st, submitted_by=kv, submitted_at=after(hours=-5), **({'approved_by': by(rec, 'KR')['id'], 'approved_at': after(hours=-4), 'second_approved_at': after(hours=-4), 'held_by': rec.me['id'], 'held_at': after(hours=-4)} if st == 'approved' else {}))
        return [key(b) for b in l]
    t = Page(p, setup=setup, march=True); one, two, three, filed, other = t.x
    # The words are made by act.js for these jobs, put on the bill as Kevin's message, and read back.
    r = t.pg.evaluate("""async ([one, two, three, filed]) => { const M = window.__nextup.M, A = await import('/nextup2/act.js'), B = await import('/nextup2/build.js'), { S } = await import('/staff6/data.js'), kv = M.idOf('Kevin'), me = M.meId(), first = M.personOf(M.me()).full_name.split(' ')[0];
      const job = n => M.jobsFor(n).find(j => !j.done && /^(approve|file)$/.test(j.kind)), J = [one, two, three, filed].map(job), v = j => B.nudgeVerbs(j, kv), by = j => ` by ${M.when(j.cap)}`;
      const body = [`@${first} please ${v(J[0])[0]} ${one}, ${J[0].b.name},${by(J[0])}.`, `@${first} please ${v(J[1])[1]}: ${two}${by(J[1])}, ${three}${by(J[2])}.`, `@${first} please: ${v(J[3])[0]} ${filed}${by(J[3])}, ${v(J[0])[0]} ${one}${by(J[0])}.`];
      const mine = A.nudgeSays(J[0], M.me()), shape = /^@\S+ please(:| approve)/.test(mine);
      window.__put = [[one, body[0]], [two, body[1]], [filed, body[2]]]; window.__put.forEach(([n, b], i) => { const id = M.bill(n).id; (S.messages[id] ||= []).push({ id: 'nw' + i, bill_id: id, advocate_id: kv, body: b, created_at: new Date(Date.now() - 6e5).toISOString() }); }); M.refresh('own');
      window.__say = () => M.state().messages.filter(m => String(m.id).startsWith('nw')).sort((a, b) => a.id < b.id ? -1 : 1).map(m => [M.asksIn(m).map(a => a.kind + ' ' + a.bill).join(' + '), M.became(m), M.unread().some(u => u.id === m.id), M.lineSays(m)]); return { shape, mine, now: window.__say() }; }""", [one, two, three, filed])
    ok(r['shape'], 'nudge as written: the page still writes "please"', r['mine']); w = r['now']; ok([x[0] for x in w] == [f'approve {one}', f'approve {two} + approve {three}', f'file {filed} + approve {one}'], 'nudge as written: every bill in it and what it asks for', w)
    ok(all(x[1] == '' and x[2] for x in w), 'nudge as written: counts while nothing is done', w); ok(one not in w[0][3] and 'by' in w[0][3] and two in w[1][3] and three in w[1][3], 'nudge as written: the line does not give its bill twice, and keeps the others', [x[3] for x in w])
    step = """async n => { const M = window.__nextup.M, { S } = await import('/staff6/data.js'), d = S.drafts[M.bill(n).id].find(x => /^(review|approved)$/.test(x.status) && x.submitted_at > '2026-03'); if (d.status === 'approved') Object.assign(d, { status: 'filed', filed_by: M.meId(), filed_at: new Date().toISOString() }); else Object.assign(d, { status: 'approved', approved_by: M.meId(), approved_at: new Date().toISOString(), second_approved_at: new Date().toISOString() }); M.refresh('own'); return window.__say(); }"""
    w = t.pg.evaluate(step, one); ok('You approved it' in w[0][1] and not w[0][2], 'nudge as written: one approval asked for and given', w[0]); ok(w[2][1] == '' and w[2][2], 'nudge as written: of two things one is done, so it still counts', w[2])
    w = t.pg.evaluate(step, two); ok(w[1][1] == '' and w[1][2], 'nudge as written: the second of two bills still waits', w[1]); w = t.pg.evaluate(step, three); ok(w[1][1] == 'Nothing here is left to do' and not w[1][2], 'nudge as written: both are done', w[1]); w = t.pg.evaluate(step, filed); ok(w[2][1] == 'Nothing here is left to do' and not w[2][2], 'nudge as written: filed and approved', w[2])
    t.done('nudge as written')

@test
def first_button_in_sight(p):
    """a phone with three messages above the work: the open job's first button is in the first screen, above the menu; the first message is spelled out and the others are counted (R-440)"""
    for kind, ini, st, extra in (('write', 'KV', 'draft', {}), ('approve', 'KR', 'review', {'submitted_by': 'KV', 'submitted_at': -4}), ('fix', 'KV', 'draft', {'submitted_by': 'KV', 'submitted_at': -6, 'review_note': 'Say what it costs.'})):
        def setup(rec):
            quiet(rec); rec.data['bill_assignments'][:] = []; rec.data['bill_messages'] = []; rec.data['bill_message_reads'] = []; l = [fresh(rec, i) for i in range(4)]; lead(rec, l[0], by(rec, 'KV')['id']); me = rec.me['full_name'].split()[0]
            draft(rec, l[0], hearing(rec, l[0], days=30 / 24), st, **{k: by(rec, v)['id'] if k.endswith('_by') else after(hours=v) if k.endswith('_at') else v for k, v in extra.items()})
            for i, (b, who) in enumerate(zip(l[1:], ('RK', 'SY', 'JM'))): say(rec, b, who, f'@{me} the chair wants a shorter version of the second page, and could you say what the program costs the state each year, please?', hours=-1 - i)
        for h in (664, 844):
            t = Page(p, 390, h, setup=setup, email='kevin@example.com' if ini == 'KV' else 'kris@example.com', march=True); tag = f'phone {h}, {kind}'
            r = t.pg.evaluate("""() => { const b = [...document.querySelectorAll('#v-next-up .job.open .acts .btn')].find(e => e.offsetParent), n = document.querySelector('nav').getBoundingClientRect(), m = [...document.querySelectorAll('#v-next-up .nx-msg')].filter(e => e.offsetParent), q = b && b.getBoundingClientRect(); return { button: b && [b.innerText.trim(), Math.round(q.top), Math.round(q.bottom)], menu: Math.round(n.top), said: m.map(e => e.innerText.trim().slice(0, 60)), tall: m.map(e => Math.round(e.getBoundingClientRect().height)), wide: document.documentElement.scrollWidth - innerWidth }; }""")
            ok(r['button'] and r['button'][2] <= r['menu'], f'{tag}: the first button is above the menu', r); ok(r['said'][0].startswith('Rick wrote: the chair wants a shorter version') and (len(r['said']) >= 3 or r['said'][1] == 'and 2 more'), f'{tag}: the first message is spelled out, the others are there or counted', r['said']); ok(min(r['tall']) >= 44, f'{tag}: every line is tall enough for a finger', r['tall']); ok(r['wide'] <= 0, f'{tag}: nothing off to the side', r['wide'])
            if len(r['said']) == 2: t.pg.locator('#v-next-up .nx-msg-more').click(); t.pg.wait_for_timeout(900); ok('Saya' in t.text('#leaf') or 'James' in t.text('#leaf'), f'{tag}: "and 2 more" opens one that is not spelled out', t.text('#leaf')[:200])
            t.shot(f'phone-first-{kind}-{h}'); t.done(tag)

@test
def saved_late_on_a_phone(p):
    """a nudge the server answers late brings the green line, and the page makes room for it: "Mark as filed" came to lie where a finger was on its way to "File at the Capitol", and testimony was marked as filed (R-440, found in review)"""
    def two(rec):
        quiet(rec); rec.data['bill_assignments'][:] = []; rec.data['bill_messages'] = []; rec.data['bill_message_reads'] = []; kv = by(rec, 'KV')['id']; l = [fresh(rec, i) for i in range(4)]; me = rec.me['full_name'].split()[0]
        for x in l[:2]: lead(rec, x, kv)
        draft(rec, l[0], hearing(rec, l[0], days=30 / 24), 'review', submitted_by=kv, submitted_at=after(hours=-4)); draft(rec, l[1], hearing(rec, l[1], days=44 / 24, committee='FIN'), 'approved', submitted_by=kv, approved_by=by(rec, 'KR')['id'], approved_at=after(hours=-3))
        for i, (b, who) in enumerate(zip(l[2:], ('RK', 'SY'))): say(rec, b, who, f'@{me} the chair wants a shorter version of the second page, and could you say what the program costs?', hours=-1 - i)
        return l
    AT = "() => [...document.querySelectorAll('#v-next-up .job.open .acts>.btn')].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })[0]"
    for ms in (300, 650, 1600):
        t = Page(p, 390, 664, setup=two, email='kevin@example.com', march=True); held = []; t.pg.route('**/rest/v1/bill_messages*', lambda r: r.fallback() if r.request.method in ('GET', 'OPTIONS', 'HEAD') else held.append(r))
        j = t.pg.evaluate("n => window.__nextup.M.jobsFor(n)[0].id", key(t.x[0])); t.pg.evaluate("i => window.__nextup.APP.leaf('nudge', i)", j); t.pg.wait_for_timeout(700); t.pg.locator('#leaf [data-do=nudge-send]:visible').first.click(); t.pg.wait_for_timeout(200); t.pg.go_back(); t.pg.wait_for_timeout(700)
        xy = t.pg.evaluate(AT); [r.fallback() for r in held]; t.pg.wait_for_function("!document.querySelector('#undo').hidden", timeout=4000); t.pg.wait_for_timeout(ms); now = t.pg.evaluate(AT); t.pg.mouse.click(*(xy if ms < 1200 else now)); t.pg.wait_for_timeout(1300)
        ok(held and abs(now[1] - xy[1]) < 1, f'saved late, {ms} ms: the line that says so moves nothing on the page (R-451)', [xy, now])
        if ms < 1200: ok(not t.rec.rpc_calls('testimony_transition'), f'saved late, {ms} ms: a finger on its way marks nothing as filed', [[c['body'].get('p_action') for c in t.rec.rpc_calls('testimony_transition')], t.said()])
        else: ok('Nothing was pressed' not in t.said() and not t.rec.rpc_calls('testimony_transition'), 'saved late: once seen, the button works as always', t.said())
        t.done(f'saved late {ms}')

@test
def refused_and_typed_on(p):
    """a nudge that is refused still knows whom you chose, and words typed on in a talk while it is saved stay in the box (R-440)"""
    def setup(rec):
        quiet(rec); rec.data['bill_assignments'][:] = []; rec.data['bill_messages'] = []; rec.data['bill_message_reads'] = []; kv = by(rec, 'KV')['id']; b = fresh(rec); lead(rec, b, kv); draft(rec, b, hearing(rec, b, days=30 / 24), 'review', submitted_by=kv, submitted_at=after(hours=-4)); return b
    t = Page(p, 1280, 800, setup=setup, email='kevin@example.com', march=True); b = t.x; mode = ['fail']; held = []
    def on(r):
        if r.request.method in ('GET', 'OPTIONS', 'HEAD') or mode[0] == 'ok': return r.fallback()
        if mode[0] == 'hold': return held.append(r)
        return r.fulfill(status=500, content_type='application/json', headers=fake_supa.CORS, body='{"message":"no answer"}')
    for x in ('bill_messages', 'legislator_notes'): t.pg.route(f'**/rest/v1/{x}*', on)
    t.press('#v-next-up .open [data-do=nx-nudge]', 600); t.pg.locator('[data-nudgeto]').select_option(label='Jess'); t.pg.wait_for_timeout(500); t.press('#v-next-up [data-do=nudge1]', 1500)
    ok('Send to Jess' in t.text('#v-next-up .nx-words') and '@Jess' in t.text('#v-next-up .nx-words'), 'refused nudge: whom you chose is still chosen', t.text('#v-next-up .open .acts')); mode[0] = 'ok'; t.press('#v-next-up [data-do=nudge1]', 1500)
    w = [m['body'] for m in t.rec.data['bill_messages'] if m['advocate_id'] == t.rec.me['id']]; ok(len(w) == 1 and w[0].startswith('@Jess'), 'refused nudge: the second press sends it once, to them', w)
    # a talk that is refused: nothing is lost, and the second press saves it once, about the legislator who was chosen
    leg = next(l['id'] for l in t.rec.data['legislators'] if l.get('active') is not False); t.talk(f'leg:{leg}|bill:{key(b)}'); t.pg.fill('#talk-said', 'She said it goes in early April'); n = len(t.rec.data.get('legislator_notes', [])); mode[0] = 'fail'; t.press('#leaf [data-do=talk-save]', 1500)
    ok(len(t.rec.data.get('legislator_notes', [])) == n and t.pg.locator('#talk-said').count() and t.pg.input_value('#talk-said') == 'She said it goes in early April' and t.said(), 'refused talk: said, and the words are still there', t.said()); mode[0] = 'ok'; t.press('#leaf [data-do=talk-save]', 1600)
    w = t.rec.data['legislator_notes'][n:]; ok([(str(x['legislator_id']), x['body']) for x in w] == [(str(leg), 'She said it goes in early April')], 'refused talk: the second press saves it once, about the legislator you chose', w)
    # typed on while it is being saved: what was there at the press is saved, the rest stays in the box, about the same legislator
    for more, at, left in ((' or May', 'end', 'or May'), ('Also: ', 'start', 'Also: second note')):
        t.talk(f'leg:{leg}|bill:{key(b)}'); t.pg.fill('#talk-said', 'second note'); n = len(t.rec.data['legislator_notes']); held.clear(); mode[0] = 'hold'; t.press('#leaf [data-do=talk-save]', 500)
        t.pg.locator('#talk-said').evaluate("(e, at) => { e.focus(); const n = at === 'end' ? e.value.length : 0; e.setSelectionRange(n, n); }", at); t.pg.keyboard.type(more); mode[0] = 'ok'; [r.fallback() for r in held]; t.pg.wait_for_timeout(1700)
        w = [x['body'] for x in t.rec.data['legislator_notes'][n:]]; ok(w == ['second note'], f'typed on at the {at}: what was there at the press is saved', w); ok(t.pg.locator('#talk-said').count() and t.pg.input_value('#talk-said').strip() == left and t.pg.locator(f'#leaf [data-do=talk-who][data-a="{leg}"]').count(), f'typed on at the {at}: the rest stays in the box, about the same legislator', t.text('#leaf')[:300])
    t.done('refused and typed on', allow=('500', 'no answer'))

@test
def ask_for_hearings(p):
    """two bills of one chair in one email: written down once, on both, and taken back from both"""
    t = Page(p, march=True); t.shot('march'); print('   ', t.text()[:300]); js = t.pg.evaluate("() => { const M = window.__nextup.M; return M.state().jobs.filter(j => j.kind === 'ask' && !j.done && M.has(j)).map(j => [j.id, j.bill, M.alsoAsk(j).map(x => x.id)]); }")
    ok(any(j[2] for j in js), 'ask: a bill with another before the same chair', js[:4])
    j = next((j for j in js if j[2]), None)
    if j:
        t.pg.evaluate("i => window.__nextup.APP.leaf('outside', i)", j[0]); t.pg.wait_for_timeout(600); g = lambda: t.pg.locator('#leaf a[data-gmail]').get_attribute('href'); a = g(); ok(a.startswith('https://mail.google.com/mail/?view=cm') and 'hearings%20on' in a and len(j[2]) == 1, 'ask: the email names both bills from the start', a); t.press('#leaf [data-do=also]', 500); a = g(); ok('Request%20for%20a%20hearing' in a, 'ask: one press takes the other out', a); t.press('#leaf [data-do=also]', 500); ok('hearings%20on' in g(), 'ask: and one press puts it back', g())
        n = len(t.rec.writes); t.press('#leaf [data-do=finish]', 1500); w = t.rec.writes_to('legislator_notes', 'POST'); chairs = len(set(x['body']['legislator_id'] for x in w)); ok(len(w) == 2 * chairs and len(set(x['body']['bill_id'] for x in w)) == 2 and all(x['body'].get('answer') == 'asked' for x in w), 'ask: one note for each bill, marked as asked', body(w) or t.said()); print('   ', t.said())
        t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1500); d = [x for x in t.rec.writes_to('legislator_notes') if x['method'] in ('DELETE', 'PATCH')]; ok(len(d) == len(w), 'ask: Undo takes both back', [x['method'] for x in t.rec.writes[n:]])
    t.done('ask')

@test
def tell_the_team(p):
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); return b
    t = Page(p, setup=setup, at=''); b = t.x; t.pg.evaluate("n => { location.hash = '#bill/' + n + '/messages'; }", b['bill_number']); t.pg.wait_for_timeout(700); x = t.pg.locator('.view:not([hidden]) textarea[data-draft^="say:"]'); ok(x.count() == 1, 'tell: the box is there')
    x.fill('Can you read this? @' + by(t.rec, 'KV')['full_name'].split()[0]); t.press('.view:not([hidden]) .p-say button.btn', 1300); w = t.rec.writes_to('bill_messages', 'POST'); ok(len(w) == 1 and 'Can you read this?' in w[0]['body']['body'] and w[0]['body']['advocate_id'] == t.rec.me['id'], 'tell: one message is written', body(w) or t.said()); print('   ', t.said())
    ok(t.pg.locator('.view:not([hidden]) textarea[data-draft^="say:"]').input_value() == '', 'tell: the box is empty again'); t.press('#undo [data-do=undo], [data-do=untell]', 1300); w = t.rec.writes_to('bill_messages', 'PATCH'); ok(len(w) == 1 and w[0]['body'].get('deleted_at'), 'tell: taking it back marks it as deleted', body(w)); t.done('tell')

@test
def follow_and_stand(p):
    t = Page(p, march=True); b = next(b for b in t.rec.data['bills'] if b['bill_number'] == 'HB2121'); t.pg.evaluate("n => { location.hash = '#bill/' + n; }", b['bill_number']); t.pg.wait_for_timeout(700); t.press('.view:not([hidden]) [data-do=follow]', 1200); w = t.rec.writes_to('bill_follows'); ok(len(w) == 1 and w[0]['method'] == 'POST', 'follow: one row', body(w) or t.said()); t.press('.view:not([hidden]) [data-do=follow]', 1200); w = t.rec.writes_to('bill_follows'); ok(len(w) == 2 and w[1]['method'] == 'DELETE', 'follow: and gone again', [x['method'] for x in w])
    s = t.pg.locator('.view:not([hidden]) .ct button'); print('    stands on the page:', s.count())
    if s.count(): s.first.click(); t.pg.wait_for_timeout(1200); w = t.rec.writes_to('legislator_stances', 'POST'); ok(len(w) == 1 and w[0]['body'].get('stance') in ('yes', 'no'), 'stand: one row says where they stand', body(w) or t.said()); t.shot('stand')
    t.done('follow')

NEW = [{'id': str(uuid.uuid4()), 'bill_number': f'HB{n}', 'chamber': 'House', 'title': 'RELATING TO HEALTH.', 'description': d, 'introduced_at': None, 'companions': [], 'matches': [{'campaign_id': None, 'name': 'x', 'terms': ['health']}], 'lookalike': None} for n, d in ((9001, 'Funds community health centers.'), (9002, 'Names the state health day.'), (9003, 'Licenses health aides.'))]
@test
def sort_new_bills(p):
    was = {k: RPC.get(k) for k in ('triage_queue', 'triage_track_team', 'triage_skip')}
    def setup(rec):
        rec.me['can_approve'] = True      # these match no issue's lead, so they are the approver's to sort (R-440)
        RPC['triage_queue'] = lambda body, rec: [dict(x) for x in NEW]; RPC['triage_track_team'] = lambda body, rec: (rec.data['bills'].append({**{k: None for k in rec.data['bills'][0]}, **{k: v for k, v in NEW[0].items() if k not in ('matches', 'lookalike', 'introduced_at')}, 'id': body['p_bill'], 'session_year': rec.data['bills'][0]['session_year'], 'tracked': True, 'is_public': False, 'position': body.get('p_position'), 'stage': 'introduced', 'referrals': [], 'sponsors': []}) or {'bill': body['p_bill'], 'tracked': True})
    t = Page(p, setup=setup, march=True); t.pg.wait_for_timeout(1500); print('    to sort:', t.pg.evaluate('window.__nextup.APP.toSort')); ok(t.pg.evaluate('window.__nextup.APP.toSort') == 3, 'sort: the count is the queue', t.pg.evaluate('window.__nextup.APP.toSort'))
    if t.pg.evaluate('window.__nextup.APP.toSort'):
        t.pg.evaluate("window.__nextup.APP.leaf('sort')"); t.pg.wait_for_timeout(600); t.press('#leaf [data-do=sort][data-b=watch]', 1500); c = t.rec.rpc_calls('triage_track_team'); ok(len(c) == 1 and c[0]['body'].get('p_position') == 'monitor' and c[0]['body'].get('p_bill') == NEW[0]['id'], 'sort: Only watch it tracks it at Monitor', body(c) or t.said()); t.press('#leaf [data-do=sort][data-b=skip]', 1500); print('   ', [(x['path'][:60], x.get('body')) for x in t.rec.writes[-2:]], t.text('#leaf')[:200])
        ok(any(NEW[1]['id'] in str(x) for x in t.rec.writes + t.rec.rpcs), 'sort: Not for us is written down', str(t.rec.rpcs[-2:]))
    for k, v in was.items(): RPC.pop(k, None) if v is None else RPC.__setitem__(k, v)
    t.done('sort')

@test
def sort_is_quiet_when_over(p):
    was = RPC['triage_queue']; RPC['triage_queue'] = lambda body, rec: [dict(x) for x in NEW]; t = Page(p, setup=quiet); t.pg.wait_for_timeout(1500); over = t.pg.evaluate('window.__nextup.M.state().over'); ok(not over or t.pg.evaluate('window.__nextup.APP.toSort') == 0, 'sort: no old bills are called new when the session is over'); RPC['triage_queue'] = was; t.done('sort over')

@test
def alerts(p):
    t = Page(p, setup=quiet); t.pg.evaluate("window.__nextup.APP.go('me/alerts')"); t.pg.wait_for_timeout(600); n = len(t.rec.writes); b = t.pg.locator('#v-me-alerts [data-do=alert]'); ok(b.count() > 0, 'alerts: the switches are there', t.text('#v-me-alerts')[:300]); t.shot('alerts')
    if b.count(): b.first.click(); t.pg.wait_for_timeout(1200); w = t.rec.writes_to('advocates', 'PATCH'); ok(len(w) == 1 and set(w[0]['body']) <= {'prefs', 'slack_dm', 'email_digest'}, 'alerts: only my own settings are written', body(w) or t.said()); ok(rec_id(w[0]) == t.rec.me['id'] if w else False, 'alerts: on my own row', w and w[0]['path'])
    t.done('alerts')
def rec_id(w): return str(w['query'].get('id', '')).replace('eq.', '')

@test
def talking_point(p):
    t = Page(p, setup=quiet); slug = t.pg.evaluate("() => { const M = window.__nextup.M; return M.slug(M.issueNames()[0]); }"); t.pg.evaluate("s => { location.hash = '#issue/' + s + '/points'; }", slug); t.pg.wait_for_timeout(700); t.press('.view:not([hidden]) [data-do=is-new]', 500); t.pg.locator('.view:not([hidden]) textarea.is-ta').fill('It saves families money.'); t.press('.view:not([hidden]) .is-edit [data-do=is-keep]', 1500)
    w = [x for x in t.rec.writes if 'issue' in x['path']]; ok(len(w) == 1 and 'It saves families money.' in str(w[0]['body']), 'points: one write holds the words', str(t.rec.writes)[:400] + t.said()); print('   ', w[:1], t.said()); t.done('points')

@test
def signed_out(p):
    """the sign-in runs out while a letter is on the screen: the words typed stay, and it is said"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); return b
    t = Page(p, setup=setup); b = t.x; t.pg.evaluate("n => { location.hash = '#bill/' + n + '/messages'; }", b['bill_number']); t.pg.wait_for_timeout(700); t.pg.route('**/rest/v1/bill_messages*', lambda r: r.fulfill(status=401, content_type='application/json', body='{"code":"PGRST301","message":"JWT expired"}') if r.request.method == 'POST' else r.fallback())
    x = t.pg.locator('.view:not([hidden]) textarea[data-draft^="say:"]'); x.fill('Words worth keeping'); t.press('.view:not([hidden]) .p-say button.btn', 1500); ok('signed out' in t.said(), 'signed out: it says so', t.said()); ok(t.pg.locator('.view:not([hidden]) textarea[data-draft^="say:"]').input_value() == 'Words worth keeping', 'signed out: the words stay'); t.shot('signed-out')
    t.pg.reload(); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000); t.pg.wait_for_timeout(600); ok(t.pg.locator('.view:not([hidden]) textarea[data-draft^="say:"]').input_value() == 'Words worth keeping', 'signed out: and are there after a reload'); t.done('signed out', allow=('401', 'JWT'))

@test
def answer_lost(p):
    """it was saved, and only the answer went missing: the page looks it up, never says it was not saved, and nothing is written twice"""
    def setup(rec): quiet(rec); signs(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); h = hearing(rec, b); return draft(rec, b, h, 'review', submitted_by=by(rec, 'KV')['id'], submitted_at=after(hours=-2))
    t = Page(p, setup=setup); d = t.x; n = []
    def lose(r): n.append(1); d.update(status='approved', approved_by=t.rec.me['id'], approved_at=after(minutes=0)); r.abort()
    t.pg.route('**/rest/v1/rpc/testimony_transition*', lose); ok('Approve ' in t.text(), 'lost: the job is there', t.text()[:200]); t.press('#v-next-up .open [data-do=main]', 2500)
    ok('It was not saved' not in t.said() and ('shows what was saved' in t.said() or 'You approved it' in t.said()), 'lost: it does not claim that nothing was saved', t.said()); ok('Approve ' not in t.text() and len(n) == 1, 'lost: the page shows what was saved, after one write', [t.text()[:200], n]); t.shot('lost'); t.done('lost', allow=('Failed to', 'fetch', 'ERR_FAILED', 'TypeError'))

@test
def save_hangs(p):
    """a save that gets no answer: said after a few seconds, with a way on after twenty; and the line goes when the answer comes"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b); return draft(rec, b, h)
    t = Page(p, setup=setup); held = []; t.pg.route('**/rest/v1/rpc/testimony_transition*', lambda r: held.append(r)); t.press('#v-next-up .open [data-do=finish]', 7000)
    ok('Still saving' in t.said(), 'hangs: it says that it is still saving', t.said()); t.pg.wait_for_timeout(14500); ok('has not answered' in t.said() and t.pg.locator('#undo button', has_text='Reload').count() == 1, 'hangs: then what to do', t.said()); t.shot('hangs')
    ok(len(held) == 1, 'hangs: one write', len(held)); held[0].fallback(); t.pg.wait_for_timeout(1500); ok('has not answered' not in t.said() and 'Still saving' not in t.said(), 'hangs: the line goes when the answer comes', t.said()); t.done('hangs')

@test
def ask_given_meanwhile(p):
    """somebody else gave this ask to a teammate a moment ago: it says who has it, and no second to-do is written"""
    t = Page(p, march=True); j = t.pg.evaluate("() => { const M = window.__nextup.M, j = M.state().jobs.find(j => j.kind === 'ask' && !j.done && M.has(j) && !j.todo); return j && [j.id, j.b.id, j.b.raw.bill_number]; }"); ok(j, 'given: an ask that is mine')
    give = "async ([id, who]) => { const A = await import('/nextup2/act.js'); return !!(await window.__nextup.APP.change(() => A.give(id, who))); }"; kv, kr = by(t.rec, 'KV'), by(t.rec, 'KR'); first = lambda a: t.pg.evaluate("i => window.__nextup.M.nameOfId(i)", a['id'])
    t.rec.data.setdefault('bill_todos', []).append({'id': str(uuid.uuid4()), 'bill_id': j[1], 'title': f'Ask the chair for a hearing on {j[2]}', 'assignee_id': kv['id'], 'due_date': None, 'done': False, 'sort_order': 0, 'created_at': after(minutes=-1)})
    did = t.pg.evaluate(give, [j[0], first(kr)]); t.pg.wait_for_timeout(600); ok(not did and first(kv) in t.said() and 'Nothing was changed' in t.said(), 'given: it says who has it now', t.said()); ok(not t.rec.writes_to('bill_todos'), 'given: nothing is written', body(t.rec.writes_to('bill_todos'))); t.shot('given'); t.done('given')

@test
def last_years_chair(p):
    """the Senate's members are posted and the House's are not: nobody's chair of last session is named, called or written to"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); hearing(rec, b, committee='HLT'); rec.data['committee_members'] = [{**m, 'session_year': 2027} for m in rec.data['committee_members'] if m['committee'] not in ('HLT',)]; return rec.data['committees']
    t = Page(p, setup=setup); c = t.pg.evaluate("() => { const c = window.__nextup.M.committee('HLT'); return [c.full, c.chair, c.chairId, c.email]; }"); ok(c[0] and not c[1] and not c[2] and not c[3], 'chair: the committee has a name and no chair yet', c); t.shot('last-years-chair'); t.done('chair')

@test
def hearings_as_they_come(p):
    """posted too late to be on time, cancelled after the letter was approved, approved and never marked as filed, and two hearings of one bill"""
    def setup(rec):
        quiet(rec); l = [fresh(rec, n) for n in range(4)]; me = rec.me['id']; [lead(rec, b, me) for b in l]; kr = by(rec, 'KR')['id']
        h0 = hearing(rec, l[0], days=1, due=1 - 3 / 24); h0['notice_posted_at'] = after(minutes=-20)                                    # its deadline is in three hours, and it was posted twenty minutes ago
        h1 = hearing(rec, l[1]); h1['status'] = 'cancelled'; draft(rec, l[1], h1, 'approved', submitted_by=me, submitted_at=after(days=-1), approved_by=kr, approved_at=after(hours=-20))
        h2 = hearing(rec, l[2], days=-4); draft(rec, l[2], h2, 'approved', submitted_by=me, submitted_at=after(days=-6), approved_by=kr, approved_at=after(days=-6))
        rec.data['testimony_drafts'][:] = [d for d in rec.data['testimony_drafts'] if d['bill_id'] != l[3]['id']]; hearing(rec, l[3], days=6, committee='HLT'); hearing(rec, l[3], days=6.05, committee='FIN'); return [b['bill_number'][:2] + ' ' + str(int(b['bill_number'][2:])) for b in l]
    t = Page(p, setup=setup); n = t.x; js = t.pg.evaluate("n => { const M = window.__nextup.M; return n.map(x => M.jobsFor(x).map(j => [j.kind, !!j.behind, j.code])); }", n)
    ok(js[0] and not js[0][0][1], 'come: nobody is behind on a hearing posted after the time to hand the letter on', js[0]); ok([j[0] for j in js[2]] == ['check'], 'come: a letter approved and never marked is asked about four days later', js[2]); ok(len(js[3]) == 2, 'come: two hearings, two letters', js[3])
    t.pg.evaluate("window.__nextup.APP.go('next-up/all')"); t.pg.wait_for_timeout(700); s = t.text('#v-next-up-all'); ok(s.count('For House ') == 2 and 'For House Health' in s and 'For House Finance' in s, 'come: the two say for whom each is', s[:900]); t.shot('come'); t.bill(n[1], 'testimony'); l = t.text('#v-bill'); ok('ancelled' in l and 'The testimony was approved' in l, 'come: the letter of a cancelled hearing is still there', l[:700]); t.shot('come-cancelled'); t.done('come')

@test
def not_filed_after_all(p):
    """marked as filed by mistake: the letter and the bill still say who filed it, and it can be put right until its hearing"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); h = hearing(rec, b); me = rec.me['id']; return b, draft(rec, b, h, 'filed', submitted_by=me, approved_by=by(rec, 'KR')['id'], filed_by=me, filed_at=after(hours=-0.01))
    t = Page(p, setup=setup); b, d = t.x; n = b['bill_number'][:2] + ' ' + str(int(b['bill_number'][2:])); t.bill(n, 'testimony'); ok('Testimony filed by you' in t.text('#v-bill'), 'unfile: the bill says who filed it', t.text('#v-bill')[:500])
    t.press('#v-bill [data-do=unfile]', 1400); c = t.rec.rpc_calls('testimony_transition'); ok(len(c) == 1 and c[0]['body'].get('p_action') == 'unfile', 'unfile: one step back', c or t.said()); ok('still to file' in t.said() and t.pg.evaluate("n => window.__nextup.M.jobsFor(n).map(j => j.kind).join()", n) == 'file', 'unfile: it is to file again', t.said()); t.shot('unfile')
    t.press('#undo [data-do=undo]', 1400); c = t.rec.rpc_calls('testimony_transition'); ok([x['body'].get('p_action') for x in c] == ['unfile', 'file'], 'unfile: and Undo marks it again', c); t.done('unfile')

@test
def which_chair_said_no(p):
    """two chairs: the no is written on the one who said it, never on the first of them"""
    def setup(rec):
        quiet(rec); me = rec.me['id']; b = next(b for b in rec.data['bills'] if b['bill_number'] == 'HB756'); lead(rec, b, me); at = 'CPN/HHS'
        ids = [next(m['legislator_id'] for m in rec.data['committee_members'] if m['committee'] == c and m['role'] == 'chair') for c in at.split('/')]
        for i in ids: rec.data.setdefault('legislator_notes', []).append({'id': str(uuid.uuid4()), 'legislator_id': i, 'bill_id': b['id'], 'advocate_id': me, 'body': 'Asked.', 'answer': 'asked', 'committee': at, 'created_at': after(days=-2), 'met_on': None, 'issue_id': None, 'private': False})
        return b, ids
    t = Page(p, setup=setup, march=True); b, ids = t.x; n = b['bill_number'][:2] + ' ' + str(int(b['bill_number'][2:])); t.bill(n, 'decides'); ok('said no' not in t.text('#v-bill .bp-move').lower(), 'no: nothing reads as an answer nobody gave', t.text('#v-bill')[:500]); t.press('#v-bill .p-promise [data-do=unfold]', 400); l = t.pg.locator('#v-bill [data-do=heard]'); ok(l.count() == 4, 'no: a choice for each chair', t.text('#v-bill')[:500])
    if l.count() == 4: l.nth(3).click(); t.pg.wait_for_timeout(1300); w = t.rec.writes_to('legislator_notes', 'POST'); ok(len(w) == 1 and str(w[0]['body'].get('legislator_id')) == str(ids[1]) and w[0]['body'].get('answer') == 'said_no', 'no: written once, on the second chair', body(w) or t.said()); x = t.text('#v-bill'); ok('has not answered' in x and 'said no, today' in x and 'You asked' in x and 'Write down their answer' in x, 'no: each chair has a line, and the other can still be written down', x[:600]); print('   ', t.said())
    # The bill can still stop: whoever leads it has it to pass on, until the team has been told
    t.pg.evaluate("window.__nextup.APP.close()"); t.pg.wait_for_timeout(500); told = lambda: t.pg.evaluate("n => window.__nextup.M.tellTeam().some(j => j.bill === n)", n); ok(told() and not t.pg.evaluate("window.__nextup.M.mine(window.__nextup.M.me()).some(j => j.kind === 'no')"), 'no: not a job in Next Up, and kept as something still to tell the team')      # R-439
    ok('One chair said no' in t.pg.evaluate("n => { const { M } = window.__nextup, w = [0, 1, 2, 3, 4].map(i => M.week('all', i)).flat().filter(e => e.bill === n && e.type === 'capitol'); return w.length === 1 && w[0].asked ? M.askSays(M.bill(n)) : JSON.stringify(w.map(e => e.type)); }", n), 'no: Week keeps the day it stops')
    t.pg.evaluate("async ([n, who]) => { const m = await import('./staff6/data.js'), b = window.__nextup.M.bill(n); (m.S.messages[b.id] = m.S.messages[b.id] || []).push({ id: 'stray', bill_id: b.id, advocate_id: who, body: 'Does anybody have the flyer?', created_at: new Date(Date.now() + 1000).toISOString() }); window.__nextup.M.refresh('own'); }", [n, by(t.rec, 'KV')['id']]); t.pg.wait_for_timeout(400); ok(told(), 'no: a teammate writing about something else does not end it')
    for v in ('', 'lead', 'issue', 'by'): t.pg.evaluate("v => { location.hash = '#bills?who=me' + (v ? '&group=' + v : ''); }", v); t.pg.wait_for_timeout(500); l = [' '.join(x.split()) for x in t.pg.locator('#v-bills .li-r[data-key="%s"]' % n).all_inner_texts()]; ok(len(l) == 1 and 'Ask by' not in l[0] and 'said no' in l[0], f'no: Bills, {v or "as it opens"}, does not ask again', l)
    t.pg.evaluate("n => window.__nextup.APP.open('bill', n)", n); t.pg.wait_for_timeout(900); t.press('#v-bill .bp-word [data-do=tellno]', 900); v = t.pg.input_value('#v-bill [data-draft^="say:"]'); ok('said no' in v and 'stops on' in v, 'no: the words for the team are written already', v); t.press('#v-bill .p-say [data-do=tell]', 1300); w = t.rec.writes_to('bill_messages', 'POST'); ok(len(w) == 1 and 'said no' in str(w[0]['body'].get('body')) and not told(), 'no: the team is told once, and that is the end of it', body(w) or t.said())
    t.done('no')

@test
def for_a_teammate(p):
    """somebody is away: whoever may is offered their job, with the steps the database takes from anybody, and approving is offered to nobody it would refuse"""
    def setup(rec):
        quiet(rec); kv = by(rec, 'KV')['id']; b, c = fresh(rec), fresh(rec, 1); lead(rec, b, kv); draft(rec, b, hearing(rec, b), 'draft', review_note='Say what it costs.', submitted_by=kv); lead(rec, c, kv); draft(rec, c, hearing(rec, c, committee='FIN'), 'second_review', submitted_by=kv, submitted_at=after(hours=-5), approved_by=by(rec, 'KR')['id'], approved_at=after(hours=-2)); return b, c
    t = Page(p, setup=setup); b, c = t.x; t.pg.evaluate("p => window.__nextup.APP.leaf('person', p)", t.pg.evaluate("window.__nextup.M.nameOfId(%s)" % json.dumps(by(t.rec, 'KV')['id']))); t.pg.wait_for_timeout(500); ok(t.pg.locator('#v-teammate [data-do=leaf][data-a=team-take]').count() == 1, 'away: the testimony to fix is offered', t.text('#v-teammate')[:400]); t.press('#v-teammate [data-do=leaf][data-a=team-take]', 600); l = t.pg.locator('#leaf [data-do=takeover]'); ok(l.count() == 1 and re.search('omeone else|to someone|Give', t.text('#leaf')), 'away: to me, or to somebody', t.text('#leaf')[:400])
    l.first.click(); t.pg.wait_for_timeout(900); s = t.text('#v-next-up .open'); t.shot('for-a-teammate'); h = t.rec.rpc_calls('set_letter_holder'); ok('Fix the testimony' in s and key(b) in s and 'can do it too' not in s and 'is with you now' in t.said() and len(h) == 1 and h[0]['body']['p_to'] == t.rec.me['id'] and not t.rec.writes_to('testimony_drafts'), 'away: it is in my Next Up, and says whose it is', s[:300] + ' | ' + t.said())
    t.pg.reload(); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000); t.pg.wait_for_timeout(500); ok(t.pg.evaluate("n => window.__nextup.M.nextUp().some(j => j.bill === n)", key(b)), 'away: still there after a reload')
    t.pg.evaluate("n => window.__nextup.APP.go('next-up', window.__nextup.M.job(n).id)", key(b)); t.pg.wait_for_timeout(600); t.press('#v-next-up .open [data-do=finish]', 1500); r = t.rec.rpc_calls('testimony_transition'); ok(len(r) == 1 and r[0]['body'].get('p_action') == 'submit', 'away: sent on in their place', r or t.said()); t.done('away')
    t = Page(p, setup=lambda rec: (x := setup(rec), plain(rec))[0]); t.bill(key(t.x[0])); ok(key(t.x[0]) in t.text('#v-bill') and not t.pg.evaluate('window.__nextup.M.canApprove() || window.__nextup.M.admin()') and not t.pg.locator('#v-bill [data-do=takeover]').count(), 'away: not offered to everybody', t.text('#v-bill')[:200]); t.b.close()
    # what was taken over stays when it moves a step: a letter that did not exist yet gets its own id when it is made, and one to file turns late
    mine = lambda t: t.pg.evaluate("window.__nextup.M.mine(window.__nextup.M.me()).map(j => j.kind)")
    def unmade(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'PT')['id']); return b, hearing(rec, b, days=4)
    t = Page(p, setup=unmade); b, h = t.x; t.bill(key(b)); t.press('#v-bill [data-do=takeover]', 900); ok(mine(t) == ['write'] and 'on this device' in t.said(), 'away: a letter not made yet is mine', [mine(t), t.said()])
    draft(t.rec, b, h); t.pg.evaluate("async id => { const m = await import('./staff6/data.js'); await m.DB.reloadDrafts(id); window.__nextup.M.refresh('own'); }", b['id']); t.pg.wait_for_timeout(600); ok(mine(t) == ['write'] and 'Write the testimony' in t.text(), 'away: still mine when the letter is made', [mine(t), t.text()[:200]]); t.done('away, made')
    def filing(rec): quiet(rec); b = fresh(rec); pt = by(rec, 'PT')['id']; lead(rec, b, pt); h = hearing(rec, b, days=1); h['testimony_deadline'] = after(minutes=30); return b, draft(rec, b, h, 'approved', submitted_by=pt, submitted_at=after(hours=-9), approved_by=by(rec, 'KR')['id'], approved_at=after(hours=-8))
    t = Page(p, setup=filing, on=datetime.datetime(2026, 12, 22, 19, 0)); b, d = t.x; t.bill(key(b)); t.press('#v-bill [data-do=takeover]', 900); a = mine(t); t.pg.clock.fast_forward(40 * 60 * 1000); t.pg.evaluate("window.__nextup.M.refresh('clock')"); t.pg.wait_for_timeout(700); ok(a == ['file'] and mine(t) == ['late'], 'away: a filing that turns late is still mine', [a, mine(t), t.text()[:200]]); t.b.close()

@test
def past_week(p):
    """a week that has gone says what happened to our bills, read once from the Capitol's own lines; when they cannot be read it says so instead of saying nothing happened"""
    t = Page(p, march=True, at='#week'); go = lambda k: (t.pg.evaluate("h => window.__nextup.APP.to(h)", f"#week?who=all&due=1&week={'2026-03-09' if k == -1 else '2026-03-02'}"), t.pg.wait_for_timeout(1200)); go(-1); s = t.text('#v-week'); t.shot('past-week'); ok('passed the full House' in s and 'passed the full Senate' in s, 'past week: the votes are there', s[:400])
    f = t.pg.locator('#v-week .wk-fold').first; n = t.pg.locator('#v-week .wk-due1').count(); f.click(); t.pg.wait_for_timeout(400); ok(t.pg.locator('#v-week .wk-due1').count() > n and t.pg.evaluate("document.activeElement.classList.contains('wk-fold')"), 'past week: many of one kind open, and the keyboard stays on the line'); go(-2); s = t.text('#v-week'); ok(' stopped' in s and 'Passed' in s, 'past week: what stopped, and what the committees did', s[:400]); t.done('past week')
    t = Page(p, march=True, at='#week'); t.pg.route('**/rest/v1/activity_log*', lambda r: r.fulfill(status=500, content_type='application/json', body='{"message":"no answer"}') if 'lt.' in r.request.url else r.fallback()); t.pg.evaluate("window.__nextup.APP.to('#week?week=2026-03-09')"); t.pg.wait_for_timeout(1500); s = t.text('#v-week'); ok('could not be read' in s and 'Nothing happened' not in s, 'past week: a failed read is said', s[:300]); t.b.close()

@test
def a_point_of_the_bill(p):
    """a talking point added on a bill joins the bill's own list as it is now, and Undo never takes a teammate's change with it"""
    def setup(rec): b = next(b for b in rec.data['bills'] if b['bill_number'] == 'HB2121'); b['talking_points'] = ['First sample point']; return b
    t = Page(p, setup=setup, march=True); b = t.x; t.bill(key(b), 'points'); b['talking_points'] = ['First sample point', 'A teammate adds this']; t.press('#v-bill [data-do=newpoint]', 300); t.pg.keyboard.type('A sample point'); t.pg.keyboard.press('Enter'); t.pg.wait_for_timeout(1300)
    w = [x for x in t.rec.writes_to('bills', 'PATCH') if 'talking_points' in x['body']]; ok(len(w) == 1 and w[0]['body']['talking_points'] == ['First sample point', 'A teammate adds this', 'A sample point'], 'point: it joins what is there now', [w, t.said()]); ok('A sample point' in t.text('#v-bill') and 'talking point added' in t.said(), 'point: shown, and said', t.said())
    b['talking_points'] = b['talking_points'] + ['Another from a teammate']; t.press('#undo [data-do=undo]', 1300); w = [x for x in t.rec.writes_to('bills', 'PATCH') if 'talking_points' in x['body']]; ok(len(w) == 1 and 'a teammate changed the talking points' in t.said(), 'point: Undo leaves a teammate\'s change alone', [w, t.said()]); t.done('point', allow=('teammate changed',))
    # from anyone but an admin it waits, and the tracker keeps one waiting list for each bill: a second point joins the first, or the first would be lost
    def waits(rec): b = setup(rec); plain(rec); rec.data['public_changes'] = [{'id': str(uuid.uuid4()), 'kind': 'bill', 'target_id': b['id'], 'status': 'waiting', 'fields': {'talking_points': ['First sample point', 'A point that waits']}, 'before': {'talking_points': ['First sample point']}, 'proposed_by': by(rec, 'KV')['id'], 'proposed_at': after(hours=-3), 'decided_by': None, 'decided_at': None, 'note': None}]; return b
    t = Page(p, setup=waits, march=True); b = t.x; ok(not t.pg.evaluate('window.__nextup.M.admin()'), 'point: this one is no admin'); t.bill(key(b), 'points'); ok('A point that waits' in t.text('#v-bill') and 'aits for an admin' in t.text('#v-bill'), 'point: one that waits is shown as waiting', t.text('#v-bill')[:300])
    t.press('#v-bill [data-do=newpoint]', 300); t.pg.keyboard.type('A second point'); t.pg.keyboard.press('Enter'); t.pg.wait_for_timeout(1300); w = [x for x in t.rec.writes_to('bills', 'PATCH') if 'talking_points' in x['body']]; ok(len(w) == 1 and w[0]['body']['talking_points'] == ['First sample point', 'A point that waits', 'A second point'], 'point: the second joins the one that waits', [w, t.said()]); t.done('point that waits')
    # a published issue: the database keeps the old list and files the new one for an admin, and answers as if all was well (migration 204)
    def issue(rec): plain(rec); on = {x['issue_id'] for x in rec.data['bill_issues']}; i = next(x for x in rec.data['issues'] if x['id'] in on); i.update(published_at='2026-01-01T00:00:00Z', archived_at=None, talking_points=['One sample']); return i
    t = Page(p, setup=issue, march=True); i = t.x
    def keep(r):
        if r.request.method != 'PATCH': return r.fallback()
        t.rec.data.setdefault('public_changes', []).append({'id': str(uuid.uuid4()), 'kind': 'issue', 'target_id': i['id'], 'status': 'waiting', 'fields': {'talking_points': json.loads(r.request.post_data)['talking_points']}, 'before': {'talking_points': ['One sample']}, 'proposed_by': t.rec.me['id'], 'proposed_at': after(), 'decided_by': None, 'decided_at': None, 'note': None}); return r.fulfill(status=204, headers=fake_supa.CORS)
    t.pg.route('**/rest/v1/issues*', keep); t.pg.evaluate("n => { location.hash = '#issue/' + window.__nextup.M.slug(n) + '/points'; }", i['name']); t.pg.wait_for_timeout(700); t.press('.view:not([hidden]) [data-do=is-new]', 400); t.pg.locator('.view:not([hidden]) textarea.is-ta').fill('Two sample'); t.press('.view:not([hidden]) .is-edit [data-do=is-keep]', 1400)
    ok('waits for an admin' in t.said() and 'Undo' not in t.said(), 'point: kept back on an issue, and that is what is said', t.said()); s = t.text('.view:not([hidden]) .is-points'); ok('Two sample Waits for an admin' in s and t.pg.evaluate("n => window.__nextup.M.issue(window.__nextup.M.slug(n)).points.length", i['name']) == 1, 'point: shown as waiting, not as a point', s[:300]); t.done('point kept back')
    # somebody's point waits on an issue: an admin answers it first, because the yes puts the whole waiting list in place; anyone else's joins it, with what came onto the page since
    def held(who):
        def f(rec):
            i = issue(rec); i['talking_points'] = ['One sample', 'Live since']; rec.me.update(is_admin=who, can_approve=who)
            rec.data['public_changes'] = [{'id': str(uuid.uuid4()), 'kind': 'issue', 'target_id': i['id'], 'status': 'waiting', 'fields': {'talking_points': ['A sample that waits']}, 'before': {'talking_points': ['One sample']}, 'proposed_by': by(rec, 'KV')['id'], 'proposed_at': after(hours=-3), 'decided_by': None, 'decided_at': None, 'note': None}]; return i
        return f
    for who in (True, False):
        t = Page(p, setup=held(who), march=True); i = t.x; t.pg.evaluate("n => { location.hash = '#issue/' + window.__nextup.M.slug(n) + '/points'; }", i['name']); t.pg.wait_for_timeout(700); t.press('.view:not([hidden]) [data-do=is-new]', 400); t.pg.locator('.view:not([hidden]) textarea.is-ta').fill('Mine'); t.press('.view:not([hidden]) .is-edit [data-do=is-keep]', 1400); w = [x['body'].get('talking_points') for x in t.rec.writes_to('issues', 'PATCH')]
        if who: ok(not w and 'waits for your yes' in t.text('body') and t.pg.locator('.view:not([hidden]) textarea.is-ta').input_value() == 'Mine', 'point: an admin answers the waiting one first, and keeps their words', [w, t.said()])
        else: ok(w == [['A sample that waits', 'Live since', 'Mine']], 'point: joins the waiting list, with what is new on the page and without what it took off', [w, t.said()])
        t.done('point beside a waiting one', allow=('waits for your yes',))

@test
def your_own_letter(p):
    """a letter you sent yourself is with whoever else may approve it; approving it yourself is there, but it is no job of yours"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); return b, draft(rec, b, hearing(rec, b), 'review', submitted_by=rec.me['id'], submitted_at=after(hours=-2))
    t = Page(p, setup=setup); b, d = t.x; ok(not t.pg.evaluate("n => window.__nextup.M.nextUp().some(j => j.bill === n)", key(b)), 'own letter: not in my Next Up', t.text()[:200]); t.bill(key(b), 'testimony'); s = t.text('#v-bill'); t.shot('own-letter'); ok(re.search('to approve|can approve|aiting for approval', s) and 'You sent it' in s and 'Approve it yourself' in s, 'own letter: with the others, and a quiet way to do it yourself', s[:300])
    t.press('#v-bill [data-do=approveown]', 1500); r = t.rec.rpc_calls('testimony_transition'); ok(len(r) == 1 and r[0]['body'].get('p_action') == 'approve' and r[0]['body'].get('p_draft') == d['id'], 'own letter: approved with the same step', r or t.said()); t.done('own letter')

@test
def this_choice_only(p):
    """an alert chosen here never writes back what was chosen on another device since the page was loaded, and neither does its Undo"""
    t = Page(p, setup=quiet); me = next(a for a in t.rec.data['advocates'] if a['id'] == t.rec.me['id']); t.pg.evaluate("window.__nextup.APP.go('me/alerts')"); t.pg.wait_for_timeout(600)
    me['prefs'] = {**(me.get('prefs') or {}), 'route': {'chat': [], 'hearings': []}, 'reminders': {'morning': '06:00'}, 'other': 1}; t.press('#v-me-alerts [data-do=alert][data-a=given]', 1200); w = t.rec.writes_to('advocates', 'PATCH'); x = w[-1]['body']['prefs'] if w else {}
    ok(len(w) == 1 and x['route'].get('chat') == [] and x['route'].get('hearings') == [] and x['reminders'].get('morning') == '06:00' and x.get('other') == 1, 'one alert: what was chosen elsewhere stays', x or t.said())
    t.press('#v-me-alerts [data-do=alloff]', 1200); me['prefs'] = {**me['prefs'], 'other': 2}; t.press('#undo [data-do=undo]', 1300); w = t.rec.writes_to('advocates', 'PATCH'); y = w[-1]['body']['prefs'] if len(w) == 3 else {}; ok(y.get('other') == 2 and y.get('route') == x.get('route'), 'one alert: Undo puts back the alerts and nothing else', y or t.said()); t.done('one alert')

@test
def only_what_was_mailed(p):
    """the email names the bills it named: one that joins the same chair later is not marked as asked, nor is a chair with no address"""
    pair = lambda rec: [next(b for b in rec.data['bills'] if b['bill_number'] == n) for n in PAIR]
    def setup(rec): quiet(rec); a, b = pair(rec); lead(rec, a, rec.me['id']); lead(rec, b, by(rec, 'KR')['id']); return a, b
    t = Page(p, setup=setup, march=True); a, b = t.x; i = t.pg.evaluate("n => { const M = window.__nextup.M, j = M.state().jobs.find(j => j.bill === n && j.kind === 'ask'); window.__nextup.APP.verbs.mailed(j.id); return [j.id, M.withIt(j).length]; }", key(a)); ok(i[1] == 1, 'mailed: one bill in it', i)
    lead(t.rec, b, t.rec.me['id']); t.pg.evaluate('() => window.__nextup.APP.again()'); t.pg.wait_for_timeout(1500); ok(t.pg.evaluate("i => window.__nextup.M.alsoAsk(window.__nextup.M.job(i)).length", i[0]) == 1, 'mailed: a second bill has joined the same chair'); t.pg.evaluate("i => window.__nextup.APP.leaf('outside', i)", i[0]); t.pg.wait_for_timeout(500); t.press('#leaf [data-do=finish]', 1500)
    w = t.rec.writes_to('legislator_notes', 'POST'); ok(w and set(x['body']['bill_id'] for x in w) == {a['id']}, 'mailed: only the bill in the email is marked', body(w) or t.said()); t.done('mailed')
    def joint(rec): quiet(rec); b = next(b for b in rec.data['bills'] if b['bill_number'] == 'HB756'); lead(rec, b, rec.me['id']); rec.data['legislator_notes'] = [x for x in rec.data.get('legislator_notes', []) if x.get('bill_id') != b['id']]; c = [next(m['legislator_id'] for m in rec.data['committee_members'] if m['committee'] == k and m['role'] == 'chair') for k in ('CPN', 'HHS')]; next(l for l in rec.data['legislators'] if l['id'] == c[1])['email'] = None; return b, c
    t = Page(p, setup=joint, march=True); b, c = t.x; i = t.pg.evaluate("n => { const j = window.__nextup.M.state().jobs.find(j => j.bill === n && j.kind === 'ask'); window.__nextup.APP.verbs.mailed(j.id); return j.id; }", key(b)); t.pg.evaluate("i => window.__nextup.APP.leaf('outside', i)", i); t.pg.wait_for_timeout(500); t.press('#leaf [data-do=finish]', 1500)
    w = t.rec.writes_to('legislator_notes', 'POST'); ok([str(x['body']['legislator_id']) for x in w] == [str(c[0])] and 'no email here' in t.said(), 'mailed: the chair without an address is still to ask', body(w) + [t.said()]); t.done('mailed, one address')

@test
def refusal_says_why(p):
    """what the database refuses is said in its own words, never as Try again"""
    def setup(rec): quiet(rec); signs(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); h = hearing(rec, b); return b, draft(rec, b, h, 'review', submitted_by=by(rec, 'KV')['id'], submitted_at=after(hours=-2))
    for code, words, want in (('P0001', 'Someone else has to approve testimony you sent for review', 'Someone else has to approve'), ('42501', 'permission denied for table x', 'does not let you do this')):
        t = Page(p, setup=setup); t.pg.route('**/rest/v1/rpc/testimony_transition*', lambda r: r.fulfill(status=400, content_type='application/json', body=json.dumps({'code': code, 'message': words, 'details': None, 'hint': None}))); t.press('#v-next-up .open [data-do=main]', 1600); ok(want in t.said() and 'Try again' not in t.said(), f'refused {code}: it says why', t.said()); t.done('refused', allow=('400', words, 'Object'))

@test
def take_it_back(p):
    """sent for approval too soon: it is yours again, and Undo sends it once more. A bill with a filed letter is never offered to be dropped"""
    def setup(rec): quiet(rec); rec.data['bill_assignments'][:] = []; next(a for a in rec.data['advocates'] if a['id'] == rec.me['id']).update(is_admin=False, can_approve=False, is_reviewer=False); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b); b2 = fresh(rec, 1); b2['is_public'] = False; lead(rec, b2, rec.me['id']); draft(rec, b2, hearing(rec, b2, days=-3), 'filed', submitted_by=rec.me['id'], filed_by=rec.me['id'], filed_at=after(days=-4)); return b, draft(rec, b, h, 'review', submitted_by=rec.me['id'], submitted_at=after(hours=-1)), b2
    t = Page(p, setup=setup); b, d, b2 = t.x; t.bill(key(b), 'testimony'); t.press('#v-bill [data-do=recall]', 1400); acts = lambda: [x['body'].get('p_action') for x in t.rec.rpc_calls('testimony_transition')]; ok(acts() == ['withdraw'] and 'yours to finish again' in t.said(), 'back: one step, and it is yours', acts() or t.said()); t.press('#undo [data-do=undo]', 1400); ok(acts() == ['withdraw', 'submit'], 'back: Undo sends it again', acts())
    ok(t.pg.evaluate("n => window.__nextup.M.canDrop(n)", key(b2)) is False, 'back: a bill with a filed letter stays on the list'); t.done('back')

@test
def back_from_second(p):
    """approved once and waiting for the second look: whoever sent it can still take it back, and sees when it comes back to be filed"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b); return b, draft(rec, b, h, 'second_review', submitted_by=rec.me['id'], submitted_at=after(hours=-3), approved_by=by(rec, 'KR')['id'], approved_at=after(hours=-1), first_for_bill=True)
    t = Page(p, setup=setup); b, d = t.x; t.bill(key(b), 'testimony'); s = t.text('#v-bill'); ok(re.search('hen yours to file|ou file it after that', s) and 'has to be approved again' in s, 'second: says what comes next', s[:500]); ok(not t.pg.locator('#v-bill [data-do=unfold][data-a^="next:"]').count(), 'second: who files it cannot be changed yet on the real tracker, so it is not offered')
    t.press('#v-bill [data-do=recall]', 1400); acts = [x['body'].get('p_action') for x in t.rec.rpc_calls('testimony_transition')]; ok(acts == ['withdraw'] and 'yours to finish again' in t.said(), 'second: one step, and it is yours', acts or t.said()); ok(not t.pg.locator('#undo [data-do=undo]').count(), 'second: no Undo, because the first approval cannot be put back'); t.shot('second-back'); t.done('second')

@test
def plain_sign_in(p):
    """no connection, a wrong password and an address that is not on the team are said in plain words"""
    t = Page(p, setup=quiet); t.pg.evaluate("import('/nextup2/signin.js').then(m => m.show())"); t.pg.wait_for_selector('#siForm'); t.pg.fill('#siEmail', 'somebody@example.test'); t.pg.fill('#siPass', 'not-a-real-password')
    t.pg.route('**/auth/v1/token*', lambda r: r.abort()); t.pg.click('#siGo'); t.pg.wait_for_timeout(900); ok('No connection. Check your signal' in t.text('#siErr'), 'sign-in: no connection', t.text('#siErr'))
    t.pg.unroute('**/auth/v1/token*'); t.pg.route('**/auth/v1/token*', lambda r: r.fulfill(status=400, content_type='application/json', body='{"code":"invalid_credentials","message":"Invalid login credentials"}')); t.pg.click('#siGo'); t.pg.wait_for_timeout(900); ok('do not match' in t.text('#siErr'), 'sign-in: a wrong password', t.text('#siErr')); t.shot('sign-in')
    t.pg.evaluate("import('/nextup2/signin.js').then(m => m.notTeammate())"); t.pg.wait_for_timeout(300); s = t.text('main'); ok('nate@example.test' in s and 'Ask Nate' in s, 'sign-in: says which address, and whom to ask', s); t.done('sign-in', allow=('ERR_FAILED', '400', 'Failed to fetch'))

@test
def given_and_back(p):
    """an ask given to a teammate, and taken back: the to-do made for it goes too, and is never left ticked as done"""
    def setup(rec): quiet(rec); b = next(b for b in rec.data['bills'] if b['bill_number'] == PAIR[0]); lead(rec, b, rec.me['id']); rec.data['bill_todos'] = [x for x in rec.data.get('bill_todos', []) if x['bill_id'] != b['id']]; return b
    t = Page(p, setup=setup, march=True); b = t.x; t.pg.evaluate("n => { const j = window.__nextup.M.state().jobs.find(j => j.bill === n && j.kind === 'ask'); return window.__nextup.APP.verbs.give(j.id, 'Kevin'); }", key(b)); t.pg.wait_for_timeout(1400); w = t.rec.writes_to('bill_todos'); ok([x['method'] for x in w] == ['POST', 'PATCH'] and w[1]['body'].get('assignee_id') == by(t.rec, 'KV')['id'], 'given: a to-do for Kevin', [x['method'] for x in w] + [t.said()])
    t.press('#undo [data-do=undo], #v-next-up [data-do=undo]', 1500); ok(not [x for x in t.rec.data['bill_todos'] if x['bill_id'] == b['id']], 'given: and Undo leaves no to-do behind', [x['method'] for x in t.rec.writes_to('bill_todos')] + [t.said()]); t.done('given')

@test
def nudge_shows_its_words(p):
    """nothing left of mine, and a letter of mine is with its approver on its last day: the words of a nudge are read before they go, and what was read is what goes"""
    def setup(rec): quiet(rec); rec.data['bill_assignments'][:] = []; next(a for a in rec.data['advocates'] if a['id'] == rec.me['id']).update(is_admin=False, can_approve=False, is_reviewer=False); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b, days=1.2); return b, draft(rec, b, h, 'review', submitted_by=rec.me['id'], submitted_at=after(hours=-1))
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=setup, march=True); t.press('#v-next-up [data-do=nx-nudge]', 500); x = t.text('#v-next-up .nx-words p').strip('“”'); ok(x.startswith('@') and key(t.x[0]) in x and not t.rec.writes_to('bill_messages'), 'nudge: its words first, and nothing sent', x or t.text()[:300]); t.shot('nudge'); t.press('#v-next-up .nx-words .btn', 1300); m = t.rec.writes_to('bill_messages', 'POST'); ok(len(m) == 1 and x == m[0]['body'].get('body'), 'nudge: what was read is what went', [x, body(m)]); t.done('nudge')

@test
def who_said_who_filed(p):
    """one chair's yes is written on that chair only and said the same everywhere; the letter names whoever filed it, and a wrong mark is not put back in somebody else's name"""
    def joint(rec): quiet(rec); b = next(b for b in rec.data['bills'] if b['bill_number'] == 'HB756'); lead(rec, b, rec.me['id']); rec.data['legislator_notes'] = [x for x in rec.data.get('legislator_notes', []) if x.get('bill_id') != b['id']]; return b, [next(m['legislator_id'] for m in rec.data['committee_members'] if m['committee'] == k and m['role'] == 'chair') for k in ('CPN', 'HHS')]
    t = Page(p, setup=joint, march=True); b, c = t.x; t.pg.evaluate("i => { location.hash = '#legislator/' + i; }", c[0]); t.pg.wait_for_timeout(800); v = '.view:not([hidden]) '; t.press(v + '[data-do=talkto]', 600); t.pg.fill('#talk-said', 'Said it on the phone')      # since R-451 a talk is written down in one panel (nextup2/talk.js)
    t.pg.select_option('#talk-about', 'b:HB 756'); t.press('#leaf [data-do=talk-answer][data-a=will_schedule]', 400); t.press('#leaf [data-do=talk-save]', 1500); w = t.rec.writes_to('legislator_notes', 'POST')
    ok([str(x['body']['legislator_id']) for x in w] == [str(c[0])] and w[0]['body'].get('answer') == 'will_schedule', 'who said: only the chair who said it', body(w) or t.said())
    for h, sel in (('#bill/HB756/decides', '.p-promise'), ('#ahead', '.ah-row:has-text("HB 756")')):
        t.pg.evaluate("h => { location.hash = h; }", h); t.pg.wait_for_timeout(700)
        for _ in range(20 if h == '#ahead' else 0):      # its lines are folded on Ahead
            b = t.pg.locator('#v-ahead .ah-line[aria-expanded=false]')
            if t.pg.locator(sel).count() or not b.count(): break
            b.first.click(); t.pg.wait_for_timeout(200)
        x = t.text(v + sel); ok('promised a hearing' in x, f'who said: {h} says it', x[:200])
    t.done('who said')
    def done(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); h = hearing(rec, b); return b, draft(rec, b, h, 'filed', submitted_by=by(rec, 'KV')['id'], submitted_at=after(hours=-9), approved_by=by(rec, 'KR')['id'], filed_by=by(rec, 'PT')['id'], filed_at=after(hours=-5))
    t = Page(p, setup=done); b, d = t.x; t.bill(key(b), 'testimony'); name = by(t.rec, 'PT')['full_name'].split()[0]; ok(f'filed by {name}' in t.text('#v-bill .p-filed'), 'who filed: whoever marked it, not whoever wrote it', t.text('#v-bill .p-filed'))
    t.press('#v-bill [data-do=unfile]', 1300); r = next(x for x in t.rec.data['testimony_drafts'] if x['id'] == d['id']); ok(r['status'] == 'approved' and not t.pg.locator('#undo:not([hidden]) [data-do=undo]').count(), 'who filed: no Undo that would put another name on it', [r['status'], t.said()]); t.done('who filed')

@test
def this_session_only(p):
    """search among the bills that are not ours lists this session's only: the numbers start again every year"""
    def setup(rec): quiet(rec); o = next(b for b in rec.data['bills'] if b.get('tracked')); y = o['session_year']; rec.data['bills'] += [dict(o, id=str(uuid.uuid4()), bill_number=n, session_year=s, tracked=False, nickname=None, title=w, description=w) for n, s, w in (('HB9991', y - 1, 'Relating to sunscreen.'), ('HB9992', y - 1, 'Relating to sunscreen.'), ('HB9992', y, 'Relating to taxation.'))]
    t = Page(p, setup=setup); box = t.pg.locator('#find-box')
    for q, want in (('HB 9991', None), ('HB 9992', 'Taxation')): box.fill(q); t.pg.wait_for_timeout(900); x = t.pg.locator('#find-list').inner_text(); ok('unscreen' not in x and (want in x if want else 'Nothing for' in x), f'this session: {q}', x[:200])
    t.done('this session')

@test
def reload_while_waiting(p):
    """a save that hangs: the Reload it offers works while it still waits"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); return b
    held = []; t = Page(p, setup=setup); b = t.x; t.pg.evaluate("n => { location.hash = '#bill/' + n + '/messages'; }", b['bill_number']); t.pg.wait_for_timeout(700); t.pg.route('**/rest/v1/bill_messages*', lambda r: held.append(r) if r.request.method == 'POST' else r.fallback())
    t.pg.locator('.view:not([hidden]) textarea[data-draft^="say:"]').fill('Hello'); t.press('.view:not([hidden]) .p-say button.btn', 400); t.pg.evaluate("() => { window.__old = 1; document.body.insertAdjacentHTML('beforeend', '<button data-do=reload id=again>Reload</button>'); document.querySelector('#again').click(); }"); t.pg.wait_for_timeout(500); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000); ok(t.pg.evaluate('() => !window.__old'), 'reload: works while a save hangs'); t.pg.unroute_all(behavior='ignoreErrors'); t.done('reload', allow=('Failed to fetch',))

@test
def offline(p):
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b); return b, draft(rec, b, h)
    t = Page(p, setup=setup); t.pg.route('**/rest/v1/**', lambda r: r.abort()); t.pg.context.set_offline(True); t.pg.wait_for_timeout(400); ok('This is how it stood at' in t.said(), 'offline: the page says how old it is', t.said()); t.pg.wait_for_timeout(300); t.shot('offline-first'); r = t.pg.evaluate(LAPS); ok(not r, 'offline: no words under a button', r); t.press('#v-next-up .open [data-do=finish]', 1500); ok('offline' in t.said().lower() or 'offline' in t.text('body').lower(), 'offline: it says so', t.said()); ok('Write the testimony' in t.text(), 'offline: and the job stays'); t.shot('offline'); t.pg.context.set_offline(False); t.pg.wait_for_timeout(300); ok('offline' not in t.said(), 'offline: gone when it is back', t.said()); t.done('offline', allow=('ERR_', 'fetch', 'Failed'))

OVER = """() => { const u = document.querySelector('#undo').getBoundingClientRect(); return [...document.querySelectorAll('#page button, #page a')].filter(e => { const b = e.getBoundingClientRect(), v = e.closest('main'), m = document.querySelector('main').getBoundingClientRect(); return b.width && v && b.top < u.bottom && Math.min(b.bottom, m.bottom) > u.top + 2 && b.top < innerHeight; }).map(e => e.innerText.slice(0, 30)); }"""
LAPS = """() => { const box = document.querySelector('#v-next-up .open'), bs = [...box.querySelectorAll('.acts > *')].map(e => e.getBoundingClientRect()); return [...box.querySelectorAll('.time *')].filter(e => !e.children.length || e.matches('.nx-note')).filter(e => { const r = e.getBoundingClientRect(); return r.width && bs.some(b => r.bottom > b.top + 1 && r.top < b.bottom && r.right > b.left && r.left < b.right); }).map(e => e.textContent.slice(0, 40)); }"""
UNDO = '#undo [data-do=undo], #v-next-up [data-do=undo]'
@test
def undo_leaves_theirs(p):
    """a teammate did something between a change and its Undo: theirs stands, and it is said"""
    def letter(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b); return b, draft(rec, b, h)
    t = Page(p, setup=letter); b, d = t.x; t.press('#v-next-up .open [data-do=finish]', 1500); d.update(status='second_review', approved_by=by(t.rec, 'KR')['id'], approved_at=after(minutes=0)); t.press(UNDO, 1300)
    c = [x['body']['p_action'] for x in t.rec.rpc_calls('testimony_transition')]; ok(c == ['submit'] and 'Kris approved it since' in t.said(), 'undo: a letter Kris has approved is not pulled back', str(c) + t.said()); t.done('undo letter')
    def pos(rec): quiet(rec); b = fresh(rec); b['position'] = None; b['is_public'] = False; lead(rec, b, rec.me['id']); hearing(rec, b); return b
    t = Page(p, setup=pos); b = t.x; t.press('#v-next-up .open [data-do=position][data-b="1"]', 1400); b['position'] = 'oppose'; t.press(UNDO, 1300); w = t.rec.writes_to('bills', 'PATCH'); ok(len(w) == 1 and 'Oppose' in t.said(), 'undo: a position somebody changed since stays', t.said()); t.done('undo position')

@test
def undo_leaves_the_lead(p):
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b); hearing(rec, b); return b
    t = Page(p, setup=setup); b = t.x; t.lead_of(key(b)); t.pg.locator('#leaf .p-pick button', has_text='You').first.click(); t.pg.wait_for_timeout(1200); n = len(t.rec.writes_to('bill_assignments')); lead(t.rec, b, by(t.rec, 'PL')['id'] if any(a['initials'] == 'PL' for a in t.rec.data['advocates']) else by(t.rec, 'KV')['id'])
    t.press('#undo [data-do=undo]', 1300); ok(len(t.rec.writes_to('bill_assignments')) == n and 'since' in t.said(), 'undo: a lead somebody took since stays theirs', t.said()); t.done('undo lead')

@test
def points_together(p):
    """two people at one issue's talking points: a new one joins theirs, a changed one waits until it is seen"""
    t = Page(p, setup=quiet); name, slug = t.pg.evaluate("() => { const M = window.__nextup.M, n = M.issueNames()[0]; return [n, M.slug(n)]; }"); i = next(x for x in t.rec.data['issues'] if x['name'] == name); i['talking_points'] = ['Theirs, a moment ago.']
    t.pg.evaluate("s => { location.hash = '#issue/' + s + '/points'; }", slug); t.pg.wait_for_timeout(600); t.press('.view:not([hidden]) [data-do=is-new]', 400); t.pg.locator('.view:not([hidden]) textarea.is-ta').fill('Mine.'); t.press('.view:not([hidden]) .is-edit [data-do=is-keep]', 1300); w = [x for x in t.rec.writes if 'issue' in x['path']]
    ok(len(w) == 1 and w[0]['body']['talking_points'] == ['Theirs, a moment ago.', 'Mine.'], 'points: mine joins theirs', body(w) or t.said()); i['talking_points'] = ['Theirs, changed.', 'Mine.']; t.press('#undo [data-do=undo]', 1300); w = [x for x in t.rec.writes if 'issue' in x['path']]; ok(len(w) == 1 and 'since' in t.said(), 'points: Undo leaves what a teammate changed since', t.said()); t.done('points together')

def wait_said(t, on, most=12):
    """the line that says from when the page is: until it is there (or gone), a busy machine takes longer"""
    end = time.time() + most
    while time.time() < end and ('how it stood' in t.said()) != on: t.pg.wait_for_timeout(200)
    t.pg.wait_for_timeout(300)

@test
def cannot_read(p, w=1440, h=900):
    """a part of the tracker does not answer: the page never takes that for "there is none" """
    t = Page(p, w, h, setup=quiet, before=lambda pg: fail(pg, 'testimony_drafts')); ok('did not load' in t.text('main') and t.pg.locator('button', has_text='Try again').count() == 1, 'cannot read: without the letters the page does not open, and says so', t.text('main')[:200]); t.shot(f'cannot-read{w}'); t.done('cannot read', allow=('500', 'could not read'))
    def letters(rec): b = fresh(rec); lead(rec, b, rec.me['id']); draft(rec, b, hearing(rec, b))
    t = Page(p, w, h, setup=letters, march=True); fail(t.pg, 'testimony_drafts'); t.pg.clock.fast_forward(16 * 60 * 1000); wait_said(t, True); ok('This is how it stood at 9:0' in t.said() and t.pg.locator('#undo [data-do=reload]').count() == 1, 'cannot read: later on it says from when it is', t.said() or t.text()[:200]); r = t.pg.evaluate(OVER); ok(not r, 'cannot read: the line lies over no button', r); ok(t.pg.evaluate("window.__nextup.M.state().jobs.filter(j => j.d).length") == 1, 'cannot read: and the letters stay'); t.shot(f'stale{w}')
    t.pg.unroute_all(); t.pg.clock.fast_forward(61 * 1000); wait_said(t, False); ok('how it stood' not in t.said(), 'cannot read: gone when it answers again', t.said()); t.done('cannot read later', allow=('500',))

@test
def cannot_read_phone(p): cannot_read(p, 390, 844)

@test
def alerts_off(p):
    """what is said about reaching a teammate follows that teammate's own alerts"""
    def setup(rec): b = next(b for b in rec.data['bills'] if b['bill_number'] == 'SB3234'); a = next(x for x in rec.data['advocates'] if x['full_name'].startswith('Lauren')); a['prefs'] = {**(a.get('prefs') or {}), 'route': {'chat': []}}; return b
    t = Page(p, setup=setup, march=True); t.pg.evaluate("window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(900); b = t.pg.locator('#v-picture-team [data-do=leaf][data-a=nudge][data-b$="|Lauren"]'); ok(b.count() >= 1 and 'Slack' not in t.text('#v-picture-team'), 'alerts off: the button does not promise Slack', t.text('#v-picture-team')[:300]); b.first.click(); t.pg.wait_for_timeout(500); x = t.text('#leaf'); ok('@Lauren' in x and 'SB 3234' in x and not t.rec.writes_to('bill_messages') and 'on Slack' not in x, 'alerts off: the words are shown before anything goes', x); t.press('#leaf [data-do=nudge-send]', 1300); ok('alerts for messages are off' in t.said() and 'on Slack' not in t.said(), 'alerts off: it says the message is only on the bill', t.said()); t.shot('alerts-off'); t.done('alerts off')

@test
def sittings_and_who_goes(p):
    """today's and tomorrow's hearings are never folded away, say who goes, and take "I'm going" on the card; Team lists the day's; a hearing you go to is on Next Up whoever leads the bill (R-440)"""
    def setup(rec):
        rec.data['hearings'][:] = [h for h in rec.data['hearings'] if h['scheduled_at'] < ISO(NOW)]; kv = by(rec, 'KV')
        next(c for c in rec.data['session_calendar'] if c['session_year'] == 2026)['off_days'] = ['2026-03-16', '2026-03-20']
        def sit(i, hours, going=()):      # hours from Monday 9 AM; our testimony for it is filed
            b = fresh(rec, i); lead(rec, b, kv['id']); h = hearing(rec, b, days=hours / 24, committee=['HLT', 'FIN', 'CPC', 'JHA'][i % 4]); h['room'] = f'Conference Room {300 + i}'
            draft(rec, b, h, 'filed', filed_by=kv['id'], filed_at=after(hours=-2), submitted_by=kv['id'], approved_by=by(rec, 'KR')['id'])
            rec.data.setdefault('hearing_attendance', []).extend({'hearing_id': h['id'], 'advocate_id': w} for w in going); return b, h
        today = [sit(i, 5 + i / 4, going=[kv['id']] if i == 0 else []) for i in range(4)]; later = [sit(i + 4, 49 + i / 4) for i in range(4)]
        return today, later
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=setup, march=True); (today, later), tag = t.x, f'sittings {w}'; wk = lambda: t.text('#v-week'); t.pg.evaluate("window.__nextup.APP.go('week')"); t.pg.wait_for_timeout(700); t.press('#v-week .li-who [data-a=all]', 700)
        ids = [t.pg.evaluate("r => window.__nextup.M.hearings().find(h => h.rows.some(x => x.id === r)).id", x['id']) for _, x in today]; ok(all(t.pg.locator(f'#v-week .wk-hear[data-hearing="{i}"]').count() == 1 for i in ids), f'{tag}: none of today\'s four hearings is folded away', wk()[:600])
        day = lambda: t.text('#v-week .wk-day.on'); ok('Kevin is going' in day() and 'Nobody is going yet' not in day() and t.pg.locator('#v-week .wk-day.on .wk-me').count() == 4, f'{tag}: who goes, on each card of today', wk()[:900])
        ok('No floor session' in wk() and wk().count('Recess day') == 1, f'{tag}: a day with hearings says there is no floor session, one without stays a recess day', wk()[:900])
        ok(t.pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'{tag}: no sideways scroll'); t.shot(f'week{w}')
        t.press(f'#v-week [data-do=weekgo][data-a="{ids[1]}"]', 1200); body = [x['body'][0] if isinstance(x['body'], list) else x['body'] for x in t.rec.writes_to('hearing_attendance', 'POST')]
        ok(len(body) == 1 and body[0]['advocate_id'] == t.rec.me['id'] and body[0]['hearing_id'] == today[1][1]['id'], f'{tag}: "I\'m going" on the card writes my own row', body)
        ok('You are going: 2:15 PM, room 301' in t.said(), f'{tag}: the confirmation names its hearing', t.said()); ok('You are going' in day() and t.pg.locator('#v-week .wk-day.on .wk-me').count() == 3, f'{tag}: the card says so', wk()[:900])
        t.pg.evaluate("h => window.__nextup.APP.leaf('hearing', h)", ids[2]); t.pg.wait_for_timeout(900); ok('You are going' not in t.said(), f'{tag}: it does not stay under another hearing', t.said())
        t.pg.evaluate("window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(700); l = [' '.join(x.split()) for x in t.pg.locator('#v-picture-team aside button.team-h[data-b]').all_inner_texts() if re.match(r'\d+:\d\d', x)]
        ok(len(l) == 4 and l[0].startswith('2:00 PM Room 300') and 'Kevin is going' in l[0] and 'You are going' in l[1] and 'Nobody is going yet' in l[2], f'{tag}: Team lists the day\'s hearings in time order, with who goes', l); t.shot(f'team{w}')
        t.pg.evaluate("window.__nextup.APP.go('next-up')"); t.pg.wait_for_timeout(900); s = t.text(); t.shot(f'next{w}')
        ok('You are going' in s and 'room 301' in s, f'{tag}: a hearing I go to is on Next Up, though Kevin leads its bill', s[:500]); t.done(tag)
    def busy(rec):
        x = setup(rec); b = fresh(rec, 9); lead(rec, b, rec.me['id']); draft(rec, b, hearing(rec, b, days=3), 'approved', submitted_by=rec.me['id'], approved_by=by(rec, 'KR')['id'])
        rec.data['hearing_attendance'].append({'hearing_id': x[0][1][1]['id'], 'advocate_id': rec.me['id']}); return x
    t = Page(p, setup=busy, march=True); g = t.text('#v-next-up .nx-goes'); t.shot('next-busy')
    ok(t.pg.locator('#v-next-up .open [data-do=finish]').count() == 1 and g == 'You are going: 2:15 PM, room 301', 'sittings: on the day one quiet line stands beside the open work', (g, t.text()[:300])); t.done('sittings beside work')

@test
def where_you_go_is_off_or_moved(p):
    """today's or tomorrow's hearing you said you are going to, on a bill that is not yours, does not vanish from Next Up when it is called off or moved (R-440)"""
    def setup(rec, mine=False):
        rec.data['hearings'][:] = [h for h in rec.data['hearings'] if h['scheduled_at'] < ISO(NOW)]; kv = by(rec, 'KV'); l = []
        for i, (hours, com) in enumerate([(4, 'HLT'), (5, 'FIN'), (24, 'CPC')]):
            b = fresh(rec, i); lead(rec, b, kv['id']); h = hearing(rec, b, days=hours / 24, committee=com); h['room'] = f'Conference Room {308 + i}'; l.append((b, h))
        l[0][1]['status'] = 'cancelled'; l[1][1]['status'] = 'cancelled'; new = hearing(rec, l[1][0], days=1, committee='FIN'); new['room'] = 'Conference Room 430'
        rec.data.setdefault('hearing_attendance', []).extend({'hearing_id': h['id'], 'advocate_id': rec.me['id']} for _, h in l[:2])
        if mine: b = fresh(rec, 9); lead(rec, b, rec.me['id']); draft(rec, b, hearing(rec, b, days=3), 'approved', submitted_by=rec.me['id'], approved_by=by(rec, 'KR')['id'])
        return l
    for tag, w, h, mine in (('off 1440', 1440, 900, False), ('off 390 beside work', 390, 844, True)):
        t = Page(p, w, h, setup=lambda rec: setup(rec, mine), march=True); s = t.text(); t.shot(f'off{w}'); ok('The hearing moved' in s and 'It was 2:00 PM today. You said you would go' in s and (mine or 'Now 9:00 AM tomorrow, room 430' in s), f'{tag}: the one that moved is on the first page, with the old time', s[:600])
        ok(mine or 'Not 1:00 PM The hearing was called off' in s, f'{tag}: the one called off too, where there is room', s[:600]); t.press('#v-next-up .nx-all', 600); a = t.text('#leaf'); ok('2:00 PM The hearing moved' in a and '1:00 PM The hearing was called off' in a, f'{tag}: both are in All with you', a[:600]); t.press('#leaf .wy-row:has-text("called off")', 700); s = t.text(); ok('Not 1:00 PM today, room 308' in s and 'I have seen it' in s, f'{tag}: and the one called off says which it was', s[:300]); t.done(tag)

@test
def one_bill_off_the_sitting(p):
    """one bill taken off a hearing, or set again for later, does not call the hearing off or move it: who said "I'm going" on that bill's row is still going (R-440)"""
    def setup(rec, again):
        rec.data['hearings'][:] = [h for h in rec.data['hearings'] if h['scheduled_at'] < ISO(NOW)]; kv = by(rec, 'KV'); l = []
        for i in range(3):
            b = fresh(rec, i); lead(rec, b, kv['id']); h = hearing(rec, b, days=4 / 24); h['room'] = 'Conference Room 308'; draft(rec, b, h, 'filed', filed_by=kv['id'], filed_at=after(hours=-2), submitted_by=kv['id'], approved_by=by(rec, 'KR')['id']); l.append((b, h))
        rec.data.setdefault('hearing_attendance', []).append({'hearing_id': l[0][1]['id'], 'advocate_id': rec.me['id']}); l[0][1]['status'] = 'cancelled'
        if again: hearing(rec, l[0][0], days=1)['room'] = 'Conference Room 430'
        return l
    for tag, again in (('one taken off', False), ('one set again for tomorrow', True)):
        t = Page(p, setup=lambda rec: setup(rec, again), march=True); l = t.x; s = t.text(); off = 'The hearing moved' in s or 'called off' in s
        ok(not off and 'You are going' in s and 'room 308' in s, f'{tag}: the hearing is not said to be off or moved, and I am still going', (off, s[:400]))
        t.pg.evaluate("window.__nextup.APP.go('week')"); t.pg.wait_for_timeout(700); t.press('#v-week .li-who [data-a=all]', 700); w = t.text('#v-week')
        ok('You are going' in w and 'Nobody is going yet' not in w and 'Hearing cancelled' not in w, f'{tag}: the week says the same', w[:700]); ok(again or 'Taken off the hearing' in w, f'{tag}: the bill that came off says only that', w[:700])
        if not again:
            off = t.pg.evaluate("r => window.__nextup.M.state().hearings.find(h => h.cancelled && h.rows.some(x => x.id === r)).id", l[0][1]['id']); t.pg.evaluate("h => window.__nextup.APP.leaf('hearing', h)", off); t.pg.wait_for_timeout(900); o = t.text('#v-hearing')
            ok('taken off this hearing, which still takes place' in o and 'called off' not in o.lower() and 'ancelled' not in o, f'{tag}: its own page says the same', o[:300])
        live = t.pg.evaluate("r => window.__nextup.M.hearings().find(h => h.rows.some(x => x.id === r)).id", l[1][1]['id']); t.pg.evaluate("h => window.__nextup.APP.leaf('hearing', h)", live); t.pg.wait_for_timeout(700)
        t.press('#v-hearing [data-do=heardgoing]', 1200); d = t.rec.writes_to('hearing_attendance', 'DELETE'); ok(len(d) == 1 and l[0][1]['id'] in str(d[0]), f'{tag}: "I\'m not going" takes my row off the bill that came off', d)
        ok('You are going' not in t.text('#v-hearing') and re.search('Nobody', t.text('#v-hearing')), f'{tag}: and then I am not going', t.text('#v-hearing')[:400]); t.done(tag)

@test
def moved_from_another_day(p):
    """a hearing moved from a later day says which day it was, so the old time does not read as today's (R-440)"""
    def setup(rec):
        rec.data['hearings'][:] = [h for h in rec.data['hearings'] if h['scheduled_at'] < ISO(NOW)]; kv = by(rec, 'KV'); b = fresh(rec); lead(rec, b, kv['id'])
        old = hearing(rec, b, days=3 + 5 / 24); old['status'] = 'cancelled'; hearing(rec, b, days=1)['room'] = 'Conference Room 430'; rec.data.setdefault('hearing_attendance', []).append({'hearing_id': old['id'], 'advocate_id': rec.me['id']})
    t = Page(p, setup=setup, march=True); s = t.text()
    ok('The hearing moved' in s and 'Now 9:00 AM tomorrow, room 430' in s and 'It was Thu 2:00 PM. You said you would go' in s, 'moved: the old day is named', s); t.done('moved from Thursday')

@test
def who_goes_not_read(p):
    """the list of who goes cannot be read: nobody is said to be missing, an earlier list stays, and the page says it is behind (R-440)"""
    def setup(rec):
        rec.data['hearings'][:] = [h for h in rec.data['hearings'] if h['scheduled_at'] < ISO(NOW)]; kv = by(rec, 'KV'); b = fresh(rec); lead(rec, b, kv['id']); h = hearing(rec, b, days=4 / 24)
        draft(rec, b, h, 'filed', filed_by=kv['id'], filed_at=after(hours=-2), submitted_by=kv['id'], approved_by=by(rec, 'KR')['id']); rec.data.setdefault('hearing_attendance', []).append({'hearing_id': h['id'], 'advocate_id': kv['id']})
        mine = fresh(rec, 1); lead(rec, mine, rec.me['id']); m = hearing(rec, mine, days=5 / 24); draft(rec, mine, m, 'filed', filed_by=rec.me['id'], filed_at=after(hours=-2), submitted_by=rec.me['id'], approved_by=by(rec, 'KR')['id']); return h      # mine has nobody going
    def looks(t):
        t.pg.evaluate("window.__nextup.APP.go('week')"); t.pg.wait_for_timeout(700); t.press('#v-week .li-who [data-a=all]', 700); w = t.text('#v-week')
        t.pg.evaluate("window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(700); m = t.text('#v-picture-team')
        t.pg.evaluate("window.__nextup.APP.leaf('hearing', window.__nextup.M.hearings()[0].id)"); t.pg.wait_for_timeout(900); one = t.text('#v-hearing')
        t.pg.evaluate("window.__nextup.APP.leaf('other')"); t.pg.wait_for_timeout(700); return w, m, one, t.text('#leaf')
    t = Page(p, setup=setup, march=True, before=lambda pg: fail(pg, 'hearing_attendance')); said = t.said(); w, m, one, other = looks(t)
    ok('could not be read' in said, 'not read at first: the page says so', said)
    ok('Nobody is going' not in w + m and not any(x in one + other for x in ('Nobody has said', 'Nobody is going')) and 'Who is going could not be read' in one, 'not read at first: nobody is said to be missing', (w[:300], m[:300], one[:300], other[:300])); t.done('not read at first', allow=('500',))
    t = Page(p, setup=setup, march=True); fail(t.pg, 'hearing_attendance'); bad = t.pg.evaluate("() => window.__nextup.APP.again()"); t.pg.wait_for_timeout(1500); w, m, one, other = looks(t)
    ok('Kevin is going' in w and 'Kevin is going' in m and 'Kevin' in one and 'Nobody has said they are going' in other, 'not read later: the earlier list stays, and mine still has nobody', (bad, w[:300], m[:300], one[:300])); t.done('not read later', allow=('500',))

@test
def long_day_and_the_joined_card(p):
    """a long day in Team is all there; a teammate going to a bill we only monitor is seen; a card that stands for its hearing says who goes and takes "I'm going" (R-440)"""
    def setup(rec):
        rec.data['hearings'][:] = [h for h in rec.data['hearings'] if h['scheduled_at'] < ISO(NOW)]; kv = by(rec, 'KV')
        def sit(i, hours, position='support', who=None, going=()):
            b = fresh(rec, i, position); lead(rec, b, who or kv['id']); h = hearing(rec, b, days=hours / 24, committee=['HLT', 'FIN', 'CPC', 'JHA'][i % 4]); h['room'] = f'Conference Room {300 + i}'
            rec.data.setdefault('hearing_attendance', []).extend({'hearing_id': h['id'], 'advocate_id': w} for w in going); return b, h
        for i in range(5): sit(i, -1.5 + i / 20, going=[kv['id']] if i == 0 else [])
        for i in range(3): sit(5 + i, 1 + i)
        sit(8, 4, position='m', going=[kv['id']])      # 1:00 PM, on a bill we only monitor
        b, h = sit(9, 5, who=rec.me['id']); h['testimony_deadline'] = h['scheduled_at']; draft(rec, b, h, 'approved', submitted_by=rec.me['id'], approved_by=by(rec, 'KR')['id'])      # due as it starts: one card
        return h
    for w, h in ((1280, 800), (390, 844)):
        t = Page(p, w, h, setup=setup, march=True); late, tag = t.x, f'long day {w}'
        t.pg.evaluate("window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(900); r = [' '.join(x.split()) for x in t.pg.locator('#v-picture-team aside button.team-h[data-b]').all_inner_texts() if re.match(r'\d+:\d\d|noon', x)]; l = [x for x in r if re.match('1[0-2]:|[1-6]:|noon', x) and ' AM' not in x[:8] or x.startswith('10:00 AM') or x.startswith('11:00 AM')]
        ok(len(r) == 10 and len(l) == 5 and l[0].startswith('10:00 AM') and l[-1].startswith('2:00 PM'), f'{tag}: the whole day stands there, in time order', r); ok(any(x.startswith('1:00 PM Room 308') and 'Kevin is going' in x for x in r), f'{tag}: Team shows where Kevin is, on a bill we only monitor', r)
        ok('Kevin' in r[0] and 'going' not in r[0] and 'Kevin' not in r[1] and 'Nobody' not in r[1], f'{tag}: one already begun keeps its names, and says nothing where there are none', r[:2]); t.shot(f'long-team{w}')
        t.pg.evaluate("window.__nextup.APP.go('week')"); t.pg.wait_for_timeout(700); t.press('#v-week .li-who [data-a=all]', 700); ok('Kevin is going' in t.text('#v-week'), f'{tag}: and so does everybody\'s week', t.text('#v-week')[:600]); t.press('#v-week .li-who [data-a=me]', 700)
        box = t.pg.locator('#v-week .wk-hear').filter(has=t.pg.locator('.wk-letter.yours')); ok(box.count() == 1 and 'is going' not in box.first.inner_text() and box.locator('.wk-me').count() == 1, f'{tag}: the hearing with your job on it says who goes and takes the press', t.text('#v-week')[:600])
        t.shot(f'long-week{w}')
        if box.count():
            box.locator('.wk-me').first.click(); t.pg.wait_for_timeout(1200); ok('You are going: 2:00 PM, room 309' in t.said(), f'{tag}: the press names its hearing', t.said())
        t.done(tag)

@test
def who_is_going(p):
    """I am going: my own row for the hearing, and Undo takes that row away again"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); return hearing(rec, b)
    t = Page(p, setup=setup, march=True); h = t.pg.evaluate("() => window.__nextup.M.hearings()[0].id"); t.pg.evaluate("h => window.__nextup.APP.leaf('hearing', h)", h); t.pg.wait_for_timeout(900); t.press('#v-hearing [data-do=heardgoing]', 1000); w = t.rec.writes_to('hearing_attendance', 'POST')
    ok(len(w) == 1 and (w[0]['body'][0] if isinstance(w[0]['body'], list) else w[0]['body'])['advocate_id'] == t.rec.me['id'] and 'You are going' in t.said(), 'going: one row, for me', body(w) or t.said()); t.press(UNDO, 1200); d = t.rec.writes_to('hearing_attendance', 'DELETE'); ok(len(d) == 1 and t.rec.me['id'] in str(d[0]), 'going: Undo takes away only mine', d); t.done('going')

@test
def not_filed_line(p):
    """both apps know that a letter was not filed by one line on the bill, so they must write it the same, for every committee"""
    t = Page(p, march=True); r = t.pg.evaluate("""async () => { const [N, S6, D] = await Promise.all([import('./nextup2/reach.js'), import('./staff6/steps.js'), import('./staff6/data.js')]); const S = D.S, bad = [], codes = [...new Set([...Object.keys(S.committees), ...Object.keys(S6.COMMITTEES), ...S.hearings.map(h => h.committee)])];
      for (const c of codes) { const h = { ...S.hearings[0], id: 'x' + c, committee: c }; S.hearings.push(h); const d = { id: 'd', bill_id: h.bill_id, hearing_id: h.id, committee: c }, a = N.notFiledLine(c, h.scheduled_at), b = S6.noFileTitle(d); S.hearings.pop(); if (a !== b) bad.push([a, b]); } return [codes.length, bad]; }"""); ok(r[0] > 30 and not r[1], 'not filed: the same line in both apps', r); t.b.close()

CHECK = """() => { const V = window.__nextup.APP.verbs, r = [], vis = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden', root = document.querySelector('#leaf:not([hidden])') || document.body;
  root.querySelectorAll('[data-do]').forEach(e => { if (!V[e.dataset.do]) r.push('nothing answers ' + e.dataset.do); });
  root.querySelectorAll('button,a,input,textarea,select').forEach(e => { if (!vis(e)) return; const n = (e.getAttribute('aria-label') || e.innerText || e.placeholder || (e.labels && e.labels[0] && e.labels[0].innerText) || '').trim(); if (!n) r.push('no name ' + e.outerHTML.slice(0, 80)); });
  if (document.documentElement.scrollWidth > innerWidth + 1) r.push('sideways ' + document.documentElement.scrollWidth); const w = root.innerText.match(/.{0,30}(undefined|NaN|\\[object|Invalid|null).{0,20}/); if (w) r.push('bad word ' + w[0]); return [...new Set(r)]; }"""
VIEWS = ['#week', '#ahead', '#bills', '#bills/testimony', '#legislators', '#committees', '#nowhere']
def views(p, w, h, setup, tag, march=False):
    t = Page(p, w, h, setup=setup, march=march)
    more = t.pg.evaluate("() => { const M = window.__nextup.M, B = M.bills(), k = f => { const b = B.find(f); return b && '#bill/' + b.number.replace(' ', ''); }; return [k(b => b.position > 0), k(b => b.position === 'm'), k(b => b.stage === 'stopped' && b.past.length), k(b => b.position == null), '#legislator/' + M.slug(M.legs()[0].name.replace(/^\\S+ /, '')), '#issue/' + M.slug(M.issueNames()[0])].filter(Boolean); }")
    for v in VIEWS + more:
        t.pg.evaluate("h => { location.hash = h; }", v); t.pg.wait_for_timeout(450); bad = t.pg.evaluate(CHECK); s = t.text('.view:not([hidden])'); ok(not bad and len(s) > 12, f'{tag} {v}: whole, named, answered', bad or s[:120]); t.shot(f'{tag}{v}'.replace('#', '-').replace('/', '-')); print('    ', v, s[:170])
    for l in ['me', 'withyou', 'help', 'sort', 'other', 'way', 'start']:
        t.pg.evaluate("l => { const A = window.__nextup.APP; A.close(true); A.leaf(l); }", l); t.pg.wait_for_timeout(350); bad = t.pg.evaluate(CHECK); ok(not bad, f'{tag} panel {l}: whole, named, answered', bad); t.shot(f'{tag}-panel-{l}')
    t.done(tag, allow=())
@test
def december_wide(p): views(p, 1440, 900, quiet, 'december')
@test
def march_wide(p): views(p, 1440, 900, None, 'march', march=True)
@test
def march_phone(p): views(p, 390, 844, None, 'march-phone', march=True)
@test
def december_phone(p): views(p, 390, 844, quiet, 'december-phone')
def january(rec):
    """opening week: the new year's bills are in, no committees, no chairs, no hearings yet"""
    quiet(rec); rec.data['committee_members'][:] = []
    for s in rec.data['committee_slots']: s['chair_legislator_id'] = None
@test
def january_wide(p): views(p, 1440, 900, january, 'january')

# ---------- opening week of 2027: last session's bills, chairs and members are still in the tracker beside the new ones ----------
JAN = datetime.datetime(2027, 1, 21, 19, 0)
DATES = [('first_triple', 'Triple filing', '02-10'), ('first_lateral', 'Lateral', '02-19'), ('first_decking', 'Decking', '03-05'), ('first_crossover', 'Crossover', '03-11'), ('second_triple', 'Triple filing', '03-18'), ('second_lateral', 'Lateral', '03-29'),
         ('second_decking', 'Decking', '04-09'), ('second_crossover', 'Cross back', '04-15'), ('final_decking', 'Final decking', '04-28'), ('sine_die', 'Sine die', '05-07')]
def new_session(rec):
    quiet(rec); rec.data['session_deadlines'] += [dict(session_year=2027, key=k, label=l, deadline_date='2027-' + d, gates=[], sort_order=i + 1, chamber=None, bills=None, replaces=None) for i, (k, l, d) in enumerate(DATES)]
    for b in rec.data['bills']:
        if b['stage'] not in ('enacted', 'vetoed', 'governor', 'dead'): b.update(died_at_stage=b['stage'], stage='dead', died_deadline=None)
def of_2027(rec, num, **k):
    b = dict(next(b for b in rec.data['bills'] if b['bill_number'] == 'HB1779'), id=str(uuid.uuid4()), bill_number=num, session_year=2027, stage='introduced', died_at_stage=None, died_deadline=None, final=None, committee=None, referrals=[], origin_stops=0, second_stops=0, companions=None, stage_override=None,
             current_version=None, position=None, nickname=None, public_summary=None, last_action='Introduced and Pass First Reading.', last_action_date='2027-01-21', tracked=True, title='RELATING TO LIBRARIES.', description='A bill about libraries.'); b.update(k); rec.data['bills'].append(b); return b
@test
def opening_week(p):
    def setup(rec): new_session(rec); next(b for b in rec.data['bills'] if b['bill_number'] == 'HB1779')['stage'] = 'enacted'; return of_2027(rec, 'HB1779', tracked=False)
    t = Page(p, setup=setup, on=JAN, at='#bill/HB1779'); t.pg.wait_for_timeout(1200); b = t.text('#page'); ok('Libraries' in b and 'Stopped' not in b and 'It is law' not in b, "a number used again opens this session's bill, not last session's", b[:300])
    t.pg.evaluate("location.hash = '#next-up'"); t.pg.wait_for_timeout(500); t.pg.keyboard.press('/'); t.pg.keyboard.type('HB 1779'); t.pg.wait_for_timeout(1500); l = t.text('#find-list'); ok('of 2026' in l and 'ibraries' in l, "searching offers both, last session's with its year", l[:300])
    t.pg.keyboard.press('Escape'); t.pg.keyboard.press('Escape'); t.pg.evaluate("location.hash = '#bills'"); t.pg.wait_for_timeout(700); b = t.text('#page'); ok('Stopped in It' not in b and ' stopped' not in b, "last session's bills are not counted as stopped this year", b[:300]); t.done('opening week')
@test
def new_chairs(p):
    def setup(rec, both=True):
        new_session(rec); cm = rec.data['committee_members']
        for m in cm: m['session_year'] = 2026
        old = next(m for m in cm if m['committee'] == 'HLT' and m['role'] == 'chair'); new = next(m for m in cm if m['committee'] == 'HLT' and m['role'] == 'member'); name = lambda m: next(l['name'] for l in rec.data['legislators'] if l['id'] == m['legislator_id'])
        if both: cm.extend([dict(m, session_year=2027, role='chair' if m is new else 'member' if m is old else m['role']) for m in cm])
        b = of_2027(rec, 'HB2', position='support', referrals=['HLT'], committee='HLT', origin_stops=1, stage='first_decking'); lead(rec, b, rec.me['id']); return b, name(old), name(new), sum(m['committee'] == 'HLT' and m['session_year'] == 2026 for m in cm)
    t = Page(p, setup=setup, on=JAN, at='#bill/HB2'); b, old, new, n = t.x; s = t.text('#page'); ok(new in s and old not in s, "a bill's page names this session's chair", s[:500])
    t.pg.evaluate("window.__nextup.APP.leaf('committee', 'HLT')"); t.pg.wait_for_timeout(900); l = t.text('#v-committee'); ok(l.count(old) == 1 and l.count(new) >= 1, 'and the committee lists each member once', l[:500]); t.done('new chairs')
    t = Page(p, setup=lambda rec: setup(rec, False), on=JAN, at='#bill/HB2'); s = t.text('#page'); ok(old not in s, "before the new committees are posted nobody is named as chair", s[:500]); ok(not t.pg.locator('a[href*="mail"]:visible').count(), 'and no email is offered')
    t.pg.evaluate("location.hash = '#legislators'"); t.pg.wait_for_timeout(600); ok('not posted yet' in t.text('#page'), 'the legislators page says the committees are not posted yet', t.text('#page')[:300]); t.done('no chairs yet')
@test
def nobody_writes(p):
    def setup(rec): quiet(rec); signs(rec); b = fresh(rec); lead(rec, b); return b, hearing(rec, b)      # R-439: a bill with no lead goes to whoever approves, not to an admin
    t = Page(p, setup=setup); b, h = t.x; s = t.text(); ok('Choose a lead' in s, 'a hearing on a bill nobody leads is a job for whoever may approve', s[:300]); t.shot('nobody-writes')
    t.pg.evaluate("location.hash = '#bills/testimony'"); t.pg.wait_for_timeout(700); s = t.text('#page'); ok('Every letter is filed' not in s and 'To write' in s, 'it stands in Testimony under To write', s[:300]); t.pg.evaluate("location.hash = '#next-up'"); t.pg.wait_for_timeout(500)
    k = by(t.rec, 'KV'); t.press('#v-next-up .open [data-do=assign][data-b="Kevin"]'); w = [x for x in t.rec.writes_to('bill_assignments') if x['method'] == 'POST']; ok(w and k['id'] in str(w[-1]['body']), 'choosing somebody makes them the lead', str(w)[:300]); ok('Choose a lead' not in t.text(), 'and the job is done'); t.done('nobody writes')
    def member(rec): x = setup(rec); rec.me.update(is_admin=False, can_approve=False, is_reviewer=False); return x
    t = Page(p, setup=member); s = t.text(); ok('with no lead' not in s and 'Choose who' not in s, 'who may not choose is not told of it at the side', s[:300]); t.pg.evaluate("location.hash = '#bills/testimony'"); t.pg.wait_for_timeout(600); t.pg.locator('#v-bills-testimony .li-who button', has_text='Everyone').click(); t.pg.wait_for_timeout(400); s = t.text('#page'); ok('Nobody yet' in s, 'Testimony says nobody writes it yet', s[:300]); t.done('nobody writes, a member')
IN_SIGHT = "() => { const h = document.querySelector('#v-next-up .open h1').getBoundingClientRect(), u = document.querySelector('#undo'), r = u.getBoundingClientRect(); return { h1: h.top > 40 && h.bottom < innerHeight * .75, undo: !u.hidden && r.top > 0 && r.bottom < innerHeight && /Undo/.test(u.innerText) }; }"
@test
def phone_in_sight(p):
    def setup(rec):      # Kris leads the bills without a coalition since R-441: a March list of several jobs for the one signed in
        for n in ('HB1562', 'SB3025', 'HB1523', 'HB1965'): lead(rec, next(b for b in rec.data['bills'] if b['bill_number'] == n), rec.me['id'])
    t = Page(p, 390, 844, setup=setup, march=True); l = t.pg.locator('#v-next-up .nx-side [data-do=nx-open]:visible'); l.last.scroll_into_view_if_needed(); l.last.click(); t.pg.clock.run_for(1500); t.pg.wait_for_timeout(300); s = t.pg.evaluate(IN_SIGHT); ok(s['h1'], 'phone: the job that was opened stands under the header', s)
    soft(t.pg, 'notnow', 'nx-pause').click(); t.pg.clock.run_for(1500); t.pg.wait_for_timeout(300); s = t.pg.evaluate(IN_SIGHT); ok(s['h1'] and s['undo'], 'phone: after Not now the next job and Undo are both in sight', s); t.shot('phone-not-now'); t.done('phone in sight')

@test
def after_the_join(p):
    """what a second look at the joined build found: an old reminder, a hearing that was not moved, lines that stayed live or were said twice, and words lost or left wrong after a save (R-440)"""
    def setup(rec):
        quiet(rec); rec.data['bill_assignments'][:] = []; rec.data['bill_messages'] = []; rec.data['bill_message_reads'] = []; rec.data['hearings'][:] = [h for h in rec.data['hearings'] if h['scheduled_at'] < ISO(NOW)]
        me, kv, kr = rec.me['id'], by(rec, 'KV')['id'], by(rec, 'KR')['id']; first = rec.me['full_name'].split()[0]; l = [fresh(rec, i) for i in range(8)]
        again, told, shut, none, over, wrote, moved, heard = l
        def nudge(b, title, who='KV', to=None, ago=-3): say(rec, b, who, f'@{to or first} {title}: {key(b)}, {b["nickname"]}. 3 hours left.', hours=ago)
        for b, sent in ((again, -1), (told, -5)): lead(rec, b, me); draft(rec, b, hearing(rec, b, days=2), 'review', submitted_by=me, submitted_at=after(hours=sent)); nudge(b, 'please approve', to='Kris', ago=-3)
        lead(rec, shut, me); h = hearing(rec, shut, days=20 / 24); h['testimony_deadline'] = after(hours=-1); draft(rec, shut, h, 'approved', submitted_by=me, submitted_at=after(hours=-6), approved_by=kr, approved_at=after(hours=-5), held_by=kr, held_at=after(hours=-2))
        h = hearing(rec, none, days=2); nudge(none, 'write the testimony', ago=-4); say(rec, none, 'KV', 'No testimony this time: HLT, Wed 18 March 9:00 AM.', hours=-1)
        hearing(rec, over, days=-1); nudge(over, 'write the testimony', ago=-48)
        draft(rec, wrote, hearing(rec, wrote, days=3), 'review', submitted_by=kv, submitted_at=after(hours=-1)); nudge(wrote, 'write the testimony', who='KV', ago=-3)
        old = hearing(rec, moved, days=-10); old['status'] = 'cancelled'; hearing(rec, moved, days=-7); hearing(rec, moved, days=1)
        was = hearing(rec, heard, days=3, committee='FIN'); was['status'] = 'cancelled'; hearing(rec, heard, days=2, committee='FIN')
        for x in (old, was): rec.data.setdefault('hearing_attendance', []).append({'hearing_id': x['id'], 'advocate_id': me})
        return [key(b) for b in l]
    t = Page(p, setup=setup, march=True); again, told, shut, none, over, wrote, moved, heard = t.x; ev = t.pg.evaluate
    rem = ev("() => Object.fromEntries(window.__nextup.M.state().jobs.filter(j => j.kind === 'approve').map(j => [j.bill, Object.keys(j.reminded || {})]))")
    ok(rem.get(again) == [] and rem.get(told) == ['Kris'], 'reminder: one from before it was sent again does not count, one since does', [rem.get(again), rem.get(told)])
    ev("n => { const M = window.__nextup.M, j = M.state().jobs.find(j => j.bill === n && !j.done); window.__nextup.APP.go('next-up', j.id); }", shut); t.pg.wait_for_timeout(900); s = t.text(); ok(s.count('not filed yet') == 1 and 'Kris: testimony for ' + shut in s, 'passed today: beside the work it is said once who has not filed', s)
    t.bill(shut); s = t.text('#v-bill .bp-move'); ok('Kris has it to file' in s and s.count('accepted until') == 1, 'passed today: and on the bill until when it is taken late, once', s)
    r = ev("() => { const M = window.__nextup.M; return Object.fromEntries(M.state().messages.filter(m => M.nudgeOf(m)).map(m => [m.bill, [M.became(m), M.lineSays(m)]])); }")
    ok('decided: no testimony this time' in r[none][0], 'nudge: the lead said no testimony', r[none]); ok(r[over][0] == 'The hearing is over', 'nudge: the hearing has been held', r[over]); ok(r[wrote][1].count(wrote) == 0, 'nudge: the line does not give the bill number twice', r[wrote])
    t.bill(wrote, 'messages'); s = t.text('#v-bill .billpage-part'); ok('wrote it' in s and 'Since then' not in s, 'messages: that it was written is said once', s)
    moves = lambda: ev("() => window.__nextup.M.movedAway().map(x => x.h.bills[0])")
    ok(moves() == [heard], 'moved: not when the bill was heard in between', moves())
    ev("async n => { const M = window.__nextup.M, A = await import('/nextup2/act.js'), h = () => M.hearings().find(h => h.bills.includes(n)); await A.going(h(), true); await A.going(h(), false); M.refresh('own'); }", heard); t.pg.wait_for_timeout(600)
    ok(moves() == [], 'moved: "I am not going" answers it for good', moves())
    ev("() => window.__nextup.APP.trouble({ plain: true, message: 'That did not go through. Try again.' })"); ev("async n => { const A = await import('/nextup2/act.js'); await window.__nextup.APP.change(async () => Object.assign(await A.follow(n, true), { quiet: true })); }", over); t.pg.wait_for_timeout(600)
    ok(not t.pg.locator('#undo.bad:visible').count(), 'a press that saves takes the earlier failure down', t.said())
    t.bill(wrote, 'messages'); box = f'#v-bill [data-draft="say:{wrote}"]'; t.pg.fill(box, 'Chair asked about cost.')
    ev("n => { document.querySelector('#v-bill .p-say [data-do=tell]').click(); const b = document.querySelector(`#v-bill [data-draft=\"say:${n}\"]`); b.value += ' And Rep. Lee said yes.'; b.dispatchEvent(new Event('input', { bubbles: true })); }", wrote); t.pg.wait_for_timeout(1500)
    ok(t.pg.input_value(box) == 'And Rep. Lee said yes.', 'what was typed on while the message saved stays', t.pg.input_value(box))
    t.pg.keyboard.press('Escape'); t.pg.wait_for_timeout(600); ev("() => { localStorage.clear(); window.__nextup.APP.stale('The tracker is not answering.'); window.__nextup.APP.leaf('since'); }"); t.pg.wait_for_timeout(900); s = t.text('#leaf')
    ok('could not be read' in s and 'Nothing has happened' not in s, 'since: out of date, it does not say nothing happened', s); t.done('after the join', allow=('500',))

@test
def after_a_week_out(p):
    """from a practice week in which somebody was suddenly out: a miss says with whom it stopped, a decision that was put off says so on its next hearing, and one email says one description once (R-440)"""
    AT = lambda h: datetime.datetime.strptime(h['scheduled_at'], '%Y-%m-%dT%H:%M:%S.000Z') - datetime.timedelta(hours=10)      # the hearing on Hawaii's clock, as the Capitol writes it
    def line(rec, bill, title, **ago): rec.data['activity_log'].append({'id': len(rec.data['activity_log']) + 9000, 'bill_id': bill['id'], 'type': 'status_auto', 'title': title, 'details': None, 'occurred_at': after(**ago), 'source': 'auto', 'advocate_id': None})
    def setup(rec):
        quiet(rec); rec.data['bill_messages'] = []; rec.data['testimony_drafts'][:] = []; rec.data['hearings'][:] = []; rec.data['bill_assignments'][:] = []
        me, kv, kr = rec.me['id'], by(rec, 'KV')['id'], by(rec, 'KR')['id']; l = [fresh(rec, i) for i in range(10)]
        for b, k in zip(l, (dict(status='review', submitted_by=kv), dict(status='second_review', submitted_by=kv, approved_by=kr), dict(status='approved', submitted_by=kv, approved_by=kr), dict(status='draft', submitted_by=kv, review_note='Say what it costs.'), dict(status='draft', submitted_by=kv), None, None)):
            h = hearing(rec, b, days=-1)
            if k: draft(rec, b, h, **k)
        lead(rec, l[5], me); put, other, chair = l[7], l[8], l[9]
        for b, code, off, words in ((put, 'HLT', 0, 'recommend(s) that the measure be deferred until {d} at {t}.'), (other, 'HLT', 1, 'deferred the measure until {d} {t}; CR 325.'), (chair, 'FIN', 0, 'deferred the measure until {d} {t}; CR 308.')):
            hearing(rec, b, days=-1); n = AT(hearing(rec, b, days=5)) + datetime.timedelta(days=off); line(rec, b, f'The committee(s) on {code} ' + words.format(d=n.strftime('%m-%d-%y'), t=n.strftime('%I:%M%p')), hours=-20)
        return [key(b) for b in l]
    t = Page(p, setup=setup, march=True); n = t.x; ev = t.pg.evaluate
    ev("""async n => { const M = window.__nextup.M, [{ S }, R] = await Promise.all([import('/staff6/data.js'), import('/nextup2/reach.js')]), b = M.bill(n), h = S.hearings.find(h => h.bill_id === b.id); S.recentEvents = [...(S.recentEvents || []), { bill_id: b.id, title: R.notFiledLine(h.committee, h.scheduled_at) }]; M.refresh('own'); }""", n[2])
    ev("window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(900); t.shot('out-team'); team = t.text('#v-picture-team')
    how = ev("() => Object.fromEntries(window.__nextup.M.missedLately().map(x => [x.bill, x.how]))")
    for i, want in enumerate(('waited for approval, with Kris, Jaylen or Jess', 'waited for a second approval, with Jaylen or Jess', 'was approved and not filed, with Kevin', 'was sent back to be fixed, with Kevin', 'was not sent for approval, with Kevin', 'was not sent for approval, with you', 'was not sent for approval')):
        ok(how.get(n[i]) == want and 'It ' + want in team, f'missed: {want}', how.get(n[i]))
    for i, said in ((7, True), (8, False), (9, False)):
        what = ('its committee put the decision off to this day', 'the record names another day', 'the record is another committee’s')[i - 7]
        ev("n => { location.hash = '#bill/' + n.replace(' ', ''); }", n[i]); t.pg.wait_for_timeout(1200); s = t.text('.view:not([hidden]) .ln-say'); ok(re.search('hears it|decides on it', s) and s.count('The decision was put off to this day') == int(said), f'put off, bill page: {what}', s[:400])
        if said: t.shot('out-put-off-page')
        ev("() => { location.hash = '#next-up'; }"); t.pg.wait_for_timeout(500)
    t.done('after a week out')
    pair = lambda rec: [next(b for b in rec.data['bills'] if b['bill_number'] == x) for x in PAIR]
    def same(rec, words):
        quiet(rec); a, b = pair(rec)
        for x, w in zip((a, b), words): x['public_summary'] = w; lead(rec, x, rec.me['id'])
        return a, b
    twin = 'Lets people start crossing during the countdown. It applies statewide.'
    for tag, words in (('same', (twin, twin)), ('not the same', (twin, 'Requires a study of crossings.'))):
        t = Page(p, setup=lambda rec, w=words: same(rec, w), march=True); a, b = t.x
        s = t.pg.evaluate("n => { const M = window.__nextup.M, j = M.state().jobs.find(j => j.bill === n && j.kind === 'ask'); return M.mail(j)[1]; }", key(a)); l = [x for x in s.split('\n') if x.startswith('- ')]
        if tag == 'same': ok(s.count('start crossing during the countdown') == 1 and len(l) == 1 and key(a) in l[0] and key(b) in l[0] and ': each lets people' in l[0], 'email: two bills with one description, said once for both', s)
        else: ok(len(l) == 2 and 'lets people' in s and 'requires a study' in s, 'email: two descriptions, a line each', s)
        t.done(f'email {tag}')

GROUPS = [['own_sent', 'own_read', 'message_lines', 'not_yours', 'nudge_done', 'nudge_as_written'], ['first_button_in_sight', 'refused_and_typed_on', 'saved_late_on_a_phone'], ['early_undo', 'late_and_waiting'], ['newest_first', 'hawaii_in_a_point'], ['saved_while_reading'], ['save_hangs', 'last_years_chair'], ['ask_given_meanwhile', 'hearings_as_they_come'], ['opening_week', 'new_chairs', 'not_filed_after_all', 'which_chair_said_no'], ['for_a_teammate'], ['past_week'], ['a_point_of_the_bill', 'your_own_letter'], ['nobody_writes', 'phone_in_sight'], ['this_choice_only', 'only_what_was_mailed'], ['refusal_says_why', 'take_it_back', 'back_from_second', 'plain_sign_in', 'given_and_back', 'nudge_shows_its_words', 'who_said_who_filed', 'this_session_only', 'reload_while_waiting'], ['off_season', 'file_it', 'write_and_send', 'fix_again', 'sort_new_bills'], ['sittings_and_who_goes'], ['one_bill_off_the_sitting', 'moved_from_another_day', 'who_goes_not_read'], ['where_you_go_is_off_or_moved', 'long_day_and_the_joined_card'], ['approve', 'other_side', 'who_is_going', 'approve_yes', 'choose_position', 'alerts', 'talking_point'], ['take_a_lead', 'note_and_message', 'somebody_was_first', 'answer_lost', 'save_fails', 'offline'], ['december_wide', 'signed_out'], ['undo_leaves_theirs', 'undo_leaves_the_lead', 'points_together'], ['cannot_read', 'cannot_read_phone', 'alerts_off', 'not_filed_line'], ['march_wide'], ['march_phone'], ['december_phone', 'sort_is_quiet_when_over'], ['january_wide', 'ask_for_hearings', 'tell_the_team', 'follow_and_stand'], ['what_is_still_yours', 'after_the_join', 'after_a_week_out'], ['late_second_press', 'choice_pressed_twice', 'next_pressed_twice', 'own_letter_pressed_twice']]   # to run side by side
if __name__ == '__main__':
    if '--groups' in sys.argv: print('\n'.join(','.join(g) for g in GROUPS)); assert sorted(sum(GROUPS, [])) == sorted(T), 'a test is in no group'; sys.exit(0)
    with sync_playwright() as p:
        for k, f in T.items():
            if ONLY and k not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
