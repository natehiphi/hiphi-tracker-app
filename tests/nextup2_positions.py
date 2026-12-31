# Positions to publish (R-438): who may approve publishes a changed position or sends it back. It is on in the practice copy only (nextup2/can.js, positions).
# The practice copy (?demo=1&as=..), and the live code path against the fake database with the switch turned on inside the test. Helpers from nextup2_live.py.
#   python3 tests/nextup2_positions.py [base] [--only=name,name] [--shots=folder]     base defaults to http://127.0.0.1:8833
import sys, pathlib, datetime, re, uuid
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
exec((HERE / 'nextup2_live.py').read_text().split('\nPAIR = ')[0])      # Page, ok, and the helpers that build a day; its tests are not run
T = {}
def test(f): T[f.__name__] = f; return f
LAPTOP, PHONE = (1440, 900), (390, 844)
exec('class Practice:' + (HERE / 'nextup2_todo.py').read_text().split('\nclass Practice:')[1].split('\nTITLES = ')[0])      # one person's page in the practice copy
SAYS = '“HIPHI {}”'.format
def opened(t): t.pg.evaluate("location.hash = '#public'"); t.pg.wait_for_timeout(900)
# How many wait stands on All with you since R-451; until then it was a line in the margin of the first page.
def allwith(t): t.pg.evaluate("() => { const A = window.__nextup.APP; A.close(true); A.to('#next-up/all'); }"); t.pg.wait_for_selector('#v-next-up-all h1'); t.pg.wait_for_timeout(400); return ' '.join(t.text('#v-next-up-all').replace('\xa0', ' ').split())
def side(t, n): return t.pg.evaluate("async n => { const { S } = await import('./staff6/data.js'); const b = S.bills.filter(x => x.bill_number === n).sort((a, z) => z.session_year - a.session_year)[0]; return [b.position, b.public_position]; }", n)

# ---------- the practice copy ----------
ROW = '#leaf .ps-one[data-bill="{}"]'.format
@test
def kris_publishes(p):
    t = Practice(p, 'KR'); allwith(t); f = t.pg.locator('#v-next-up-all .wy-row', has_text='to publish'); ok(f.inner_text().split() == '2 Positions to publish'.split(), 'Next Up says quietly how many wait', f.inner_text() if f.count() else 'no line')
    f.click(); t.pg.wait_for_timeout(900); l = t.text('#leaf'); ok('Positions to publish' in l and 'there is no Undo' in l and 'change our position on the bill' in l, 'the panel says what publishing does, and how it is changed later', l[:200])
    ok(re.search(r'HB 2121.*Kevin changed it.*Hearing .*The public reads now HIPHI supports It would read HIPHI strongly supports.*HB 108.*Rick changed it.*HIPHI has comments It would read HIPHI opposes', l), 'the next hearing first; each says who changed it, what the public reads and what it would read', l); t.shot('panel')
    names = [t.pg.locator('#leaf .ps-do button').nth(i).get_attribute('aria-label') for i in range(4)]; ok(len(set(names)) == 4 and names[0] == 'Publish it, HB 2121, HIPHI strongly supports', 'a screen reader hears which bill each button is for', names)
    ok(side(t, 'HB2121') == ['strongly_support', 'support'], 'nothing is changed by looking'); b = t.pg.locator(ROW('HB 2121') + ' [data-do=pubpos]').bounding_box(); x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2; low = t.pg.locator(ROW('HB 108')).bounding_box()['y']
    t.pg.mouse.click(x, y); t.pg.wait_for_timeout(600); t.pg.mouse.click(x, y); t.pg.wait_for_timeout(700); t.pg.mouse.click(x, y); t.pg.wait_for_timeout(700)
    ok(side(t, 'HB2121') == ['strongly_support'] * 2, 'the public reads our side now', side(t, 'HB2121')); ok(side(t, 'HB108') == ['oppose', 'neutral'], 'pressing again on the same spot does not publish the next bill', side(t, 'HB108')); ok(abs(t.pg.locator(ROW('HB 108')).bounding_box()['y'] - low) < 2, 'nothing below it has moved')
    l = t.text(ROW('HB 2121')); ok('The public reads now HIPHI strongly supports' in l and 'Published' in l and not t.pg.locator(ROW('HB 2121') + ' .ps-do').count(), 'what was done stands where the buttons were', l); ok('Published' in t.text('#undo') and SAYS('strongly supports') in t.text('#undo'), 'and is said', t.text('#undo')); t.shot('published')
    ok(t.pg.locator('#undo [data-do=undo]').count() == 0, 'no Undo is offered: the tracker has none for this'); t.pg.keyboard.press('Meta+z'); t.pg.keyboard.press('Control+z'); t.pg.wait_for_timeout(500); ok(side(t, 'HB2121') == ['strongly_support'] * 2, 'nor does the keyboard take it back')
    t.pg.focus(ROW('HB 108') + ' [data-do=pubpos]'); t.pg.keyboard.press('Enter'); t.pg.wait_for_timeout(1300); ok(t.pg.evaluate("document.activeElement.className") == 'ps-did', 'the keyboard stands on the words that say so', t.pg.evaluate("document.activeElement.outerHTML.slice(0, 80)")); l = t.text('#leaf'); ok('All decided' in l and not t.pg.locator('#leaf [data-do=pubpos]').count(), 'after the last one the panel says so', l); t.shot('done')
    t.press('#leaf [data-do=close]', 700); ok('to publish' not in allwith(t), 'and the quiet line is gone', t.text('#v-next-up-all')); opened(t); ok('No position waits' in t.text('#leaf') and not t.pg.locator('#leaf .ps-one').count(), 'opened again, it is empty', t.text('#leaf')); t.done('kris publishes')

@test
def kris_sends_back(p):
    t = Practice(p, 'KR'); opened(t); n = ROW('HB 108'); t.press(n + ' [data-do=posback]', 500); box = n + ' .ps-back textarea'; go = n + ' [data-do=posbackgo]'
    ok(t.pg.evaluate("document.activeElement.tagName") == 'TEXTAREA', 'the box for the reason has the keyboard'); ok('Rick' in t.text(n + ' .ps-back label') and t.text(go) == 'Send back to Rick', 'it says who gets the words', t.text(n + ' .ps-back')); ok(t.pg.locator(go).is_disabled(), 'nothing goes back without a reason'); t.pg.fill(box, 'Wait for the call on Friday'); ok(t.pg.locator(go).is_enabled(), 'with one, it can')
    t.press('#leaf [data-do=close]', 700); opened(t); t.press(n + ' [data-do=posback]', 500)
    ok(t.pg.locator(box).count() and t.pg.input_value(box) == 'Wait for the call on Friday' and t.pg.locator(go).is_enabled(), 'what was typed is kept when the panel is closed'); t.press(go, 1300)
    ok(side(t, 'HB108') == ['oppose', 'neutral'], 'the public reads what it read, and our own side stays', side(t, 'HB108')); l = t.text(n); ok('Sent back to Rick' in l and 'Wait for the call on Friday' in l and not t.pg.locator(n + ' .btn').count(), 'the bill says so in its place, with the reason', l)
    ok(t.pg.locator('#undo [data-do=undo]').count() == 0 and 'Rick' in t.text('#undo'), 'it says to whom, and offers no Undo', t.text('#undo')); t.shot('back')
    t.press('#leaf [data-do=close]', 700); ok(re.search(r'1 Position to publish', allwith(t)), 'the quiet line counts one less', t.text('#v-next-up-all')); opened(t); l = t.text('#leaf'); ok(t.pg.locator('#leaf .ps-one').count() == 1 and re.search(r'Sent back.*HB 108.*You sent it back.*Wait for the call on Friday', l), 'opened again, it stands under Sent back', l); t.press('#leaf [data-do=close]', 700)
    t.go('bill', 'HB 108'); l = t.text('.bp-public'); ok('You sent this change back' in l and SAYS('has comments') in l, 'the bill’s page says so', l); t.done('kris sends back')

@test
def who_sees_it(p):
    t = Practice(p, 'NT'); t.press('#me', 600); ok('Positions to publish 2 wait for a yes' in t.text('#leaf'), 'the admin finds it under their name', t.text('#leaf')); t.press('#leaf [data-a=positions]', 900); ok(t.pg.locator('#leaf [data-do=pubpos]').count() == 2, 'and may publish'); ok(t.pg.locator('#leaf [data-do=back]').count() == 1, 'and Back leads to their name again'); t.press('#leaf [data-do=close]', 700)
    t.pg.fill('#find input', 'publish'); t.pg.wait_for_timeout(500); t.pg.locator('#find [role=option]', has_text='Positions to publish').first.click(); t.pg.wait_for_timeout(900); ok(t.pg.locator('#leaf .ps-one').count() == 2, 'the search opens it'); t.done('who NT')
    t = Practice(p, 'RK'); t.press('#me', 600); ok('publish' not in t.text('#leaf') and 'to publish' not in t.text('#v-next-up'), 'a colleague has no line and no row', t.text('#leaf')); t.pg.keyboard.press('Escape'); t.pg.fill('#find input', 'publish'); t.pg.wait_for_timeout(500)
    ok('Positions to publish' not in t.text('#find'), 'nor does the search offer it', t.text('#find')); t.pg.keyboard.press('Escape'); opened(t); l = t.text('#leaf'); ok('Kris or Nate can publish' in l and not t.pg.locator('#leaf [data-do=pubpos]').count(), 'from a link it says who can', l); ok(re.search(r'You changed.*HB 108.*The public still reads “HIPHI has comments”.*Waiting: “HIPHI opposes”', l) and 'HB 2121' not in l, 'and shows whoever changed one where it stands', l); t.press('#leaf [data-do=close]', 700)
    t.go('bill', 'HB 108'); l = t.text('.bp-public'); ok(SAYS('has comments') in l and 'waits for Kris or Nate' in l and not t.pg.locator('.bp-public button').count(), 'the bill’s page tells whoever changed it what the public reads, and who it waits for', l); t.done('who RK')

@test
def a_teammate_changes_it(p):
    """what the page's own control does on a public bill: the public keeps its side, and it waits for a yes"""
    t = Practice(p, 'RK'); n = 'HB 108'; t.pg.evaluate("async n => { const A = await import('./nextup2/act.js'); await window.__nextup.APP.change(() => A.position(n, 1), { stay: true }); }", n); t.pg.wait_for_timeout(900); s = side(t, 'HB108'); ok(s[0] not in ('oppose', 'neutral') and s[1] == 'neutral', 'our side is changed and the public’s is not', s)
    t.go('bill', n); ok('The public still reads' in t.text('.bp-public'), 'the bill’s page says so at once', t.text('.bp-public')); t.pg.goto(f'{BASE}/nextup2.html?demo=1&as=KR#public'); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'"); t.pg.wait_for_timeout(900)
    x = t.text('#leaf .ps-one[data-bill="HB 108"]'); ok('Rick changed it' in x and 'HIPHI opposes' not in x, 'and it waits for Kris, with the newest side', x); t.done('a teammate changes it')

@test
def words_first(p):
    """a side is not published before the public page has its three things (R-398)"""
    t = Practice(p, 'KR'); t.pg.evaluate("async () => { const { S } = await import('./staff6/data.js'); S.bills.filter(x => x.bill_number === 'HB108').forEach(b => { b.talking_points = null; }); }"); opened(t)
    x = t.text('#leaf .ps-one[data-bill="HB 108"]'); ok('needs 3 talking points first' in x and not t.pg.locator('#leaf .ps-one[data-bill="HB 108"] [data-do=pubpos]').count(), 'it says what is missing and has no button to publish', x); t.shot('lacks')
    t.press('#leaf .ps-one[data-bill="HB 108"] .btn.main', 900); ok('HB 108' in t.text('#v-bill'), 'the button opens the bill', t.text('#v-bill')[:120]); t.done('words first')

@test
def on_a_phone(p):
    t = Practice(p, 'KR', PHONE); opened(t); t.press('#leaf [data-do=posback]', 500); t.pg.fill('.ps-back textarea', 'Not yet')
    wide = t.pg.evaluate("[document.documentElement.scrollWidth <= innerWidth, ...[...document.querySelectorAll('#leaf *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className)]"); ok(wide == [True], 'nothing is wider than the phone', wide)
    small = t.pg.evaluate("[...document.querySelectorAll('#leaf button')].map(e => [e.innerText || e.getAttribute('aria-label'), Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < 44)"); ok(not small, 'every button is as high as a thumb', small)
    ok(t.pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.ps-back textarea')).fontSize)") >= 16, 'the box does not make an iPhone zoom in'); t.shot('phone'); t.done('phone')

# ---------- the real path, against the fake database ----------
def on(pg):
    """the switch, turned on for this test only"""
    def turn(r): x = r.fetch(); s = x.text(); assert 'positions: DEMO,' in s, 'the switch is not where it was'; r.fulfill(response=x, body=s.replace('positions: DEMO,', 'positions: true,'))
    pg.route('**/nextup2/can.js', turn)
def changed(rec, n=0, was='neutral', now='oppose', row=True):
    """a bill the public sees, on which a teammate has changed our side"""
    b = [b for b in rec.data['bills'] if b.get('tracked') and b.get('is_public') and b.get('nickname') and b.get('public_summary') and len(b.get('talking_points') or []) >= 3 and b.get('stage') not in ('dead', 'vetoed', 'enacted')][n]; who = by(rec, 'RK')['id']; b.update(position=now, public_position=was, position_changed_by=who)
    for x in rec.data['bills']:
        if x is not b: x['public_position'] = x.get('position')      # as the database keeps them
    rows = rec.data.setdefault('public_changes', []); r = {'id': str(uuid.uuid4()), 'kind': 'position', 'target_id': b['id'], 'fields': {'position': now}, 'before': {'position': was}, 'proposed_by': who, 'proposed_at': after(hours=-3), 'status': 'waiting', 'decided_by': None, 'decided_at': None, 'note': None}
    if row: rows.append(r)
    return b, r
def _publish(body, rec):
    """publish_position, as 04_publish_position.sql writes it"""
    b = next(x for x in rec.data['bills'] if x['id'] == body['p_bill'])
    if not (rec.me.get('is_admin') or rec.me.get('can_approve')): raise fake_supa.Refused('Only an admin or the approver publishes a position.')
    if b['position'] != body.get('p_expected'): raise fake_supa.Refused('This changed since you opened it')
    b['public_position'] = b['position']
    for r in rec.data['public_changes']:
        if r['target_id'] == b['id'] and r['kind'] == 'position' and r['status'] == 'waiting': r.update(status='approved', decided_by=rec.me['id'], decided_at=after())
def _decide(body, rec):
    r = next(x for x in rec.data['public_changes'] if x['id'] == body['p_id'])
    if r['status'] != 'waiting': raise fake_supa.Refused('This change was already decided.')
    r.update(status='approved' if body['p_approve'] else 'sent_back', decided_by=rec.me['id'], decided_at=after(), note=body.get('p_note'))
fake_supa.RPC['publish_position'] = _publish; fake_supa.RPC['decide_public_change'] = _decide
def approver(rec): rec.me.update(is_admin=False, can_approve=True)
def day(rec, **k): quiet(rec); approver(rec); return changed(rec, **k)
def calls(t): return [(r['path'].split('/')[-1], r['body']) for r in t.rec.rpcs if r['path'].endswith(('/publish_position', '/decide_public_change'))]
ONE = '#leaf .ps-one'

@test
def live_publish(p):
    t = Page(p, setup=day, before=on, at='#public'); b, r = t.x; ok(b['nickname'] in t.text(ONE) and 'HIPHI has comments' in t.text(ONE) and 'HIPHI opposes' in t.text(ONE) and 'Rick changed it' in t.text(ONE), 'live: the message’s link opens what waits', t.text('#leaf')); n = len(t.rec.writes)
    t.press('#leaf [data-do=pubpos]', 1500); ok(calls(t) == [('publish_position', {'p_bill': b['id'], 'p_expected': 'oppose'})], 'live: one call, with the side that was shown', calls(t)); ok(len(t.rec.writes) == n, 'live: nothing else is written', t.rec.writes[n:])
    ok('Published' in t.said() and SAYS('opposes') in t.said() and 'Published' in t.text(ONE) and not t.pg.locator(ONE + ' .btn').count(), 'live: it says so, here and in its place', [t.said(), t.text(ONE)]); t.shot('live'); t.done('live publish')

@test
def live_send_back(p):
    t = Page(p, setup=day, before=on, at='#public'); b, r = t.x; t.press('#leaf [data-do=posback]', 500); t.pg.fill('.ps-back textarea', 'Not yet'); t.press('#leaf [data-do=posbackgo]', 1500)
    ok(calls(t) == [('decide_public_change', {'p_id': r['id'], 'p_approve': False, 'p_note': 'Not yet'})], 'live: one call sends it back, with the reason', calls(t)); ok(b['public_position'] == 'neutral' and b['position'] == 'oppose', 'live: both sides stay as they were'); ok('Sent back to Rick' in t.text(ONE) and 'Not yet' in t.text(ONE), 'live: the bill says so in its place', t.text('#leaf')); t.done('live send back')
    t = Page(p, setup=lambda rec: (day(rec), rec.data['public_changes'][0].update(status='sent_back', decided_by=by(rec, 'NT')['id'], decided_at=after(hours=-1), note='Ask Nate first'))[0], before=on, at='#public'); ok(not t.pg.locator(ONE).count() and 'Ask Nate first' in t.text('#leaf'), 'live: what was sent back earlier is read from the tracker and does not wait', t.text('#leaf')); t.done('live sent back before')

@test
def live_somebody_first(p):
    t = Page(p, setup=day, before=on, at='#public'); b, r = t.x; b['public_position'] = 'oppose'; r.update(status='approved', decided_by=by(t.rec, 'NT')['id'], decided_at=after()); t.press('#leaf [data-do=pubpos]', 1500)
    ok(not calls(t) and 'settled a moment ago' in t.said(), 'live: published by somebody else meanwhile: nothing is sent, and it says so', [calls(t), t.said()]); t.done('live first')
    t = Page(p, setup=day, before=on, at='#public'); b, r = t.x; b['position'] = 'support'; r['fields'] = {'position': 'support'}; t.press('#leaf [data-do=pubpos]', 1500); ok(not calls(t) and 'changed again' in t.said(), 'live: our side was changed again: it is looked at first', [calls(t), t.said()])
    ok('HIPHI supports' in t.text(ONE), 'live: and the panel shows the new one', t.text(ONE))
    t.pg.wait_for_timeout(700); t.press('#leaf [data-do=pubpos]', 1500);      # the panel changed under the finger: sooner than two seconds, the same spot is held once (late press)
    ok([c[1]['p_expected'] for c in calls(t)] == ['support'], 'live: which can then be published', calls(t)); t.done('live changed again')

@test
def live_fails(p):
    t = Page(p, setup=day, before=on, at='#public'); b, r = t.x; t.pg.route('**/rest/v1/rpc/publish_position*', lambda x: x.abort()); t.press('#leaf [data-do=pubpos]', 1800); ok('shows what was saved' in t.said() and t.pg.locator('#leaf [data-do=pubpos]').count() == 1 and b['public_position'] == 'neutral', 'live: no answer: it says so and it still waits', [t.said(), t.text('#leaf')]); t.done('live fails', allow=('Failed to', 'fetch', 'ERR_FAILED', 'TypeError'))
    was = fake_supa.RPC['publish_position']
    def no(body, rec): raise fake_supa.Refused('This bill is no longer tracked, so its position cannot be published.')
    fake_supa.RPC['publish_position'] = no; t = Page(p, setup=day, before=on, at='#public'); t.press('#leaf [data-do=pubpos]', 1500); fake_supa.RPC['publish_position'] = was; ok('no longer tracked' in t.said() and t.pg.locator(ONE).count() == 1, 'live: a refusal is told in the tracker’s own words', t.said()); t.done('live refused', allow=('400', 'no longer tracked'))

@test
def live_an_admins_own(p):
    """an admin's change files no row: it is a difference between the two sides, and only publishing answers it"""
    def setup(rec): quiet(rec); return changed(rec, row=False)
    t = Page(p, setup=setup, before=on, at='#public'); b, r = t.x; ok(t.pg.locator(ONE).count() == 1 and not t.pg.locator('#leaf [data-do=posback]').count(), 'live: it is listed, with nobody to send it back to', t.text('#leaf')); t.press('#leaf [data-do=pubpos]', 1500); ok([c[0] for c in calls(t)] == ['publish_position'], 'live: and can be published', calls(t)); t.done('live own')

@test
def live_may_not(p):
    def setup(rec): quiet(rec); x = changed(rec); plain(rec); return x
    t = Page(p, setup=setup, before=on, at='#public'); b, r = t.x; ok('can publish' in t.text('#leaf') and not t.pg.locator('#leaf [data-do=pubpos]').count(), 'live: whoever may not is told who can', t.text('#leaf')); t.press('#leaf [data-do=close]', 700); ok('to publish' not in allwith(t), 'live: and has no line', t.text('#v-next-up-all')); t.done('live may not')

@test
def off_on_the_real_tracker(p):
    """until Nate turns it on there is no word of it, for anybody"""
    t = Page(p, setup=day); b, r = t.x; n = f"{b['bill_number'][:2]} {int(b['bill_number'][2:])}"; ok('to publish' not in t.text('#v-next-up') and 'to publish' not in allwith(t), 'off: no line on Next Up', t.text('#v-next-up-all')); t.press('#me', 600); ok('publish' not in t.text('#leaf').lower(), 'off: no row under the name', t.text('#leaf')); t.pg.keyboard.press('Escape')
    t.pg.fill('#find input', 'publish'); t.pg.wait_for_timeout(600); ok('Positions to publish' not in t.text('#find'), 'off: the search does not know it'); t.pg.keyboard.press('Escape'); t.pg.evaluate("n => window.__nextup ? window.__nextup.APP.open('bill', n) : (location.hash = '#bill/' + n.replace(' ', ''))", n); t.pg.wait_for_timeout(900)
    ok(b['nickname'] in t.text('#v-bill') and not t.pg.locator('.bp-public').count() and 'public still reads' not in t.text('#v-bill'), 'off: no line on the bill’s page', t.text('#v-bill')[:200]); t.pg.evaluate("location.hash = '#public'"); t.pg.wait_for_timeout(900); ok(not t.pg.locator('#leaf:not([hidden])').count() and t.pg.locator('#v-lost:not([hidden])').count() == 1, 'off: its address is not known'); ok(not calls(t), 'off: nothing is called'); t.done('off')

if __name__ == '__main__':
    with sync_playwright() as p:
        for name, f in T.items():
            if ONLY and name not in ONLY.split(','): continue
            print('--', name, flush=True)
            try: f(p)
            except Exception as e: ok(False, f'{name} ran to the end', repr(e))
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
