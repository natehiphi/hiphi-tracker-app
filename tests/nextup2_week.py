# Week, Ahead and a hearing's page of Next Up 2 (R-451): hearings day by day with who goes and how our testimony stands, what is due one press away, the filters, the hearings we only monitor, the plain list,
# the file for a calendar; the days ahead, whose numbers open the lists they count; who decides next, somebody sent there by an admin, and the right video link. What is saved is read on a stand-in database.
#   python3 tests/nextup2_week.py [base] [--shots=folder]     base defaults to http://127.0.0.1:8833
import sys, pathlib, datetime, time, re
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from fake_supa import install
from playwright.sync_api import sync_playwright, TimeoutError as Late
BASE = next((a for a in sys.argv[1:] if not a.startswith('--')), 'http://127.0.0.1:8833').rstrip('/')
SHOTS = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--shots=')), None)
READY = "document.documentElement.dataset.ready === '1'"; SIZES = ((1440, 900), (390, 844)); res = []; errs = []
def ok(c, what, more=''):
    res.append(bool(c)); print('  ok  ' if c else '  FAIL', what, '' if c else more, flush=True)
def page(br, who, size, hash='', c=None):
    w, h = size; c = c or br.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000, accept_downloads=True); pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f'{BASE}/nextup2.html{f"?demo=1&as={who}" if who else ""}{hash}'); pg.wait_for_function(READY, timeout=90000); return pg
# A page that is slow is waited for: every step says what must be true before the next one is looked at.
def till(pg, js, arg=None):
    try: pg.wait_for_function(js, arg=arg, timeout=30000); return True
    except Late: return False
def text(pg, s): return ' '.join(' '.join(pg.locator(s).all_inner_texts()).split())
def to(pg, hash, ready): pg.evaluate("h => window.__nextup.APP.to(h)", hash); return till(pg, "s => !!document.querySelector(s)?.getClientRects().length", ready)
def press(pg, s): pg.locator(s).first.click()
# After a save or an undo the app takes no press for a moment (app.js, APP.rest), so that a double press cannot do two things.
# The keyboard is used where a new button came to lie under the last press: a pointer there is asked first (app.js, unseen).
def calm(pg): till(pg, "() => !window.__nextup.APP.busy()"); pg.wait_for_timeout(500)
CARDS = '#v-week .wk-hear'; N = "s => document.querySelectorAll(s).length"
H1 = "() => document.querySelector('main>.view:not([hidden]) h1').textContent"
def shot(pg, n):
    if SHOTS: pg.screenshot(path=f'{SHOTS}/{n}.png')

with sync_playwright() as p:
    br = p.chromium.launch()
    for size in SIZES:
        w = size[0]; pg = page(br, 'KR', size, '#week'); till(pg, "s => document.querySelectorAll(s).length > 0", CARDS); n = pg.evaluate(N, CARDS)
        ok(pg.evaluate(H1) == f'Your {n} hearings this week', f'{w}: the title counts the hearings that are there', (n, pg.evaluate(H1)))
        ok(pg.locator(f'{CARDS} .wk-who').count() == n and all(re.search(r'going', t) for t in pg.locator(f'{CARDS} .wk-who').all_inner_texts()), f'{w}: each says who goes, and offers "I’m going"')
        ok(pg.evaluate("() => [...document.querySelectorAll('#v-week .wk-hear .wk-bill')].every(b => b.querySelector('.wk-letter')?.textContent.trim())"), f'{w}: each of our bills says how its testimony stands')
        ok(pg.evaluate("() => document.querySelectorAll('#v-week .wk-due1').length") == 0 and 'Today' in text(pg, '#v-week .wk-day.on .wk-head'), f'{w}: what is due is not mixed in, and today is marked')
        ok(pg.evaluate("() => { const M = window.__nextup.M, t = document.querySelector('#v-week').innerText; return !/second look|our side|undefined/i.test(t); }"), f'{w}: approval and position, as everywhere')
        # going, from the card, and Undo
        hid = pg.locator(CARDS).first.get_attribute('data-hearing'); press(pg, f'[data-hearing="{hid}"] .wk-me')
        ok(till(pg, "h => /You are going/.test(document.querySelector(`[data-hearing=\"${h}\"] .wk-who`)?.textContent) && !document.querySelector(`[data-hearing=\"${h}\"] .wk-me`)", hid), f'{w}: "I’m going" is said on the hearing at once')
        calm(pg); press(pg, '#undo [data-do=undo]'); ok(till(pg, "h => (c => !!c?.querySelector('.wk-me') && !c.querySelector('.wk-you'))(document.querySelector(`[data-hearing=\"${h}\"]`))", hid), f'{w}: and Undo takes it back')
        # what is due: the number is the list it opens
        calm(pg); due = int(pg.locator('.wk-due em').inner_text()); press(pg, '.wk-due'); till(pg, "() => !!document.querySelector('#v-week .wk-due1')")
        for i in range(pg.locator('#v-week .wk-fold').count()): pg.locator('#v-week .wk-fold[aria-expanded=false]').first.click() if pg.locator('#v-week .wk-fold[aria-expanded=false]').count() else None
        got = pg.evaluate("() => document.querySelectorAll('#v-week .wk-due1:not(.wk-fold)').length"); done = pg.evaluate("() => [...document.querySelectorAll('#v-week .wk-due1:not(.wk-fold)')].filter(e => e.matches('.done')).length"); ok(got - done == due, f'{w}: "What is due {due}" opens {due} to do, and what is done beside them', [got, done]); shot(pg, f'{w}-due'); press(pg, '.wk-due')
        # everyone
        k = int(re.sub(r'\D', '', pg.locator('#v-week .li-who [data-a=all]').inner_text())); press(pg, '#v-week .li-who [data-a=all]')
        ok(till(pg, "k => document.querySelectorAll('#v-week .wk-hear').length === k", k) and pg.evaluate(H1).startswith(f'Everyone’s {k} '), f'{w}: Everyone {k} shows {k}', pg.evaluate(H1)); shot(pg, f'{w}-everyone')
        # the filters, in the address
        chip = pg.locator('#v-week .li-chip').first; k = int(chip.locator('em').inner_text()); chip.click()
        ok(till(pg, "k => document.querySelectorAll('#v-week .wk-hear').length === k", k) and 'needs=nobody' in pg.url and pg.locator(f'{CARDS} .wk-who span:not(.sr), {CARDS} .wk-you').count() == 0, f'{w}: "Nobody is going {k}" leaves {k}, each of them so')
        to(pg, '#week?who=all&chamber=House', '#v-week .li-chip[data-a=chamber]'); ok(all(t.startswith('House') for t in pg.locator('#v-week .wk-where').all_inner_texts()), f'{w}: one chamber')
        slug = pg.evaluate("() => { const M = window.__nextup.M, b = M.hearings().filter(h => M.dayOf(h.at) < 5).flatMap(h => h.bills).map(n => M.bill(n)).find(b => b.position !== 'm' && b.position != null && b.issues.length); return [b.issues[0].slug || M.slug(b.issues[0].name), b.issues[0].name]; }")
        to(pg, f'#week?who=all&issue={slug[0]}', '#v-week .li-chip[data-a=issue]'); ok(slug[1] in text(pg, '#v-week .li-chip[data-a=issue]') and pg.locator(CARDS).count() > 0, f'{w}: one issue, named on its chip', slug)
        press(pg, '#v-week .li-chip[data-a=issue]'); ok(till(pg, "() => !/issue=/.test(location.hash)"), f'{w}: and the chip takes it off')
        camp = pg.evaluate("() => import('/staff6/data.js').then(({ S }) => { const M = window.__nextup.M; for (const h of M.hearings().filter(h => M.dayOf(h.at) < 5)) for (const n of h.bills) for (const id of S.billCampaigns?.[M.bill(n).id] || []) { const c = S.campaigns.find(c => c.id === id && !c.archived_at); if (c) return [c.slug || c.id, c.id]; } return null; })")
        if camp:
            to(pg, f'#week?who=me&coalition={camp[0]}', '#v-week .li-chip[data-a=coalition]')
            ok(pg.evaluate("c => import('/staff6/data.js').then(({ S }) => [...document.querySelectorAll('#v-week .wk-bill')].every(e => (S.billCampaigns[window.__nextup.M.bill(e.dataset.bill).id] || []).includes(c)))", camp[1]) and 'who=all' in pg.url, f'{w}: a coalition shows its own bills, whoever leads them', pg.url)
        # the hearings we only monitor: a number that opens as many, and it is kept
        to(pg, '#week?who=all', '#v-week .wk-watch'); had = pg.locator(CARDS).count(); k = int(re.search(r'\d+', pg.locator('.wk-watch').inner_text()).group()); press(pg, '.wk-watch')
        ok(till(pg, "k => document.querySelectorAll('#v-week .wk-hear').length === k", had + k) and pg.locator('#v-week .wk-watched .wk-me').count() == 0, f'{w}: {k} hearings on bills we only monitor join on demand'); calm(pg); pg.reload(); pg.wait_for_function(READY, timeout=90000)
        ok(till(pg, "k => document.querySelectorAll('#v-week .wk-hear').length === k", had + k), f'{w}: remembered through a reload'); press(pg, '.wk-watch'); till(pg, "k => document.querySelectorAll('#v-week .wk-hear').length === k", had)
        # other weeks
        calm(pg); press(pg, '.wk-arrow[data-a="+"]'); ok(till(pg, "() => /23 to 27 March/.test(document.querySelector('.wk-span').textContent) && /week=2026-03-23/.test(location.hash)"), f'{w}: the week after, with its own address', pg.url); press(pg, '.wk-now'); ok(till(pg, "() => /16 to 20 March/.test(document.querySelector('.wk-span').textContent)"), f'{w}: and back to this one')
        press(pg, '.wk-arrow[data-a="-"]'); ok(till(pg, "() => /9 to 13 March/.test(document.querySelector('.wk-span').textContent) && /What else happened/.test(document.querySelector('.wk-due').textContent)"), f'{w}: a week that has gone says what happened'); press(pg, '.wk-now'); till(pg, "() => /16 to 20 March/.test(document.querySelector('.wk-span').textContent)")
        ok(pg.evaluate("() => { const b = document.querySelector('#v-week .li-main'); return b.scrollWidth <= b.clientWidth + 1; }"), f'{w}: nothing runs out at the side')
        if w > 1000:
            press(pg, '#v-week [data-do=u-menu]'); press(pg, '#u-menu [data-do=weekas]'); ok(till(pg, "k => [...document.querySelectorAll('#v-week .li-r')].filter(e => e.getClientRects().length).length === k", had) and 'Today' in text(pg, '#v-week .li-g h2'), 'the same hearings as a list, by day'); shot(pg, 'list')
            press(pg, '#v-week [data-do=u-menu]'); press(pg, '#u-menu [data-do=weekas]'); till(pg, "() => !!document.querySelector('#v-week .wk-hear')?.getClientRects().length")
        press(pg, '#v-week [data-do=u-menu]'); press(pg, '#u-menu [data-do=weekissue]')
        ok(till(pg, "() => { const M = window.__nextup.M, l = [...document.querySelectorAll('#v-week .wk-bill')].filter(e => M.bill(e.dataset.bill).issues.length); return l.length && l.every(e => M.bill(e.dataset.bill).issues.some(i => (e.querySelector('.wk-issue')?.textContent || M.bill(e.dataset.bill).name) === i.name)); }"), f'{w}: each hearing named by its issue, when asked'); shot(pg, f'{w}-issues')
        press(pg, '#v-week [data-do=u-menu]'); press(pg, '#u-menu [data-do=weekissue]'); till(pg, "() => !/cols=/.test(location.hash)")
        # the file for a calendar
        pg.evaluate("() => window.__nextup.APP.leaf('cal', 'week')"); till(pg, "() => !!document.querySelector('#leaf [data-do=weekfile]')"); ok('Times can change' in text(pg, '#leaf'), f'{w}: it says that times can change')
        with pg.expect_download() as d: press(pg, '#leaf [data-do=weekfile]')
        raw = pathlib.Path(d.value.path()).read_bytes().decode(); ics = raw.replace('\r\n ', ''); uid = re.findall(r'UID:(.+)', ics)
        ok(raw.startswith('BEGIN:VCALENDAR\r\n') and ics.count('BEGIN:VEVENT') == ics.count('END:VEVENT') == len(set(uid)) and sum('-hearing@' in u for u in uid) == had and all(len(l.encode()) <= 75 for l in raw.split('\r\n')), f'{w}: a hearing each, no two of one name, lines as a calendar wants them', (had, uid[:3]))
        ok(ics.count('TRIGGER:-PT2H') == sum('-due@' in u for u in uid) > 0 and 'DTSTART:20260316T231000Z' in ics and 'Hawaiʻi State Capitol\\, room 225' in ics, f'{w}: 1:10 PM here is 23:10 there, and testimony rings two hours before'); pg.context.close()

        # ---------- a hearing's page ----------
        pg = page(br, 'NT', size, '#week?who=all'); till(pg, "s => document.querySelectorAll(s).length > 0", CARDS); hid = pg.evaluate("() => window.__nextup.M.hearings().find(h => window.__nextup.M.dayOf(h.at) > 1 && h.bills.filter(n => ![null, 'm'].includes(window.__nextup.M.bill(n).position)).length > 1).id")
        press(pg, f'[data-hearing="{hid}"] .wk-open'); ok(till(pg, "h => location.hash === '#hearing/' + h && !!document.querySelector('#v-hearing .ln-list')", hid), f'{w}: a press on a hearing opens its page', pg.url); s = text(pg, '#v-hearing')
        ok(all(x in s for x in ('Our bills', 'Talking points', 'Who decides next', 'Watch', 'I’m going', 'Testimony is due')), f'{w}: when it is, our bills, the points, who decides, the video, who goes', s[:300]); shot(pg, f'{w}-hearing')
        to(pg, f'#hearing/{hid}/decides', '#v-hearing .hd-member'); n = pg.evaluate("h => { const M = window.__nextup.M, x = M.hearing(h); return new Set(x.by.flatMap(c => M.committee(c).members)).size; }", hid)
        if pg.locator('[data-do=heardall]').count(): press(pg, '[data-do=heardall]')
        ok(till(pg, "n => document.querySelectorAll('#v-hearing .hd-member').length === n", n) and 'Chair' in pg.locator('.hd-member').first.inner_text(), f'{w}: every member once, the chair first', (n, pg.locator('.hd-member').count()))
        press(pg, '.hd-stand'); till(pg, "() => !!document.querySelector('.hd-five')"); b = pg.locator('.hd-five').first; b.locator('[data-b="1"]').click(); till(pg, "() => document.querySelector('.hd-five [data-b=\"1\"]').getAttribute('aria-pressed') === 'true'")
        ok('for 1' in pg.locator('.hd-stand').first.inner_text(), f'{w}: leaning yes on one of our bills counts as "for 1"', pg.locator('.hd-stand').first.inner_text()); shot(pg, f'{w}-decides')
        calm(pg); to(pg, f'#hearing/{hid}', '#v-hearing .ln-list'); press(pg, '#v-hearing [data-do=u-menu]'); m = text(pg, '#u-menu'); ok('Send someone' in m and 'admin' in m and 'Put in my calendar' in m and 'video link' in m, f'{w}: More', m); press(pg, '#u-menu [data-do=leaf][data-a=hearingsend]')
        till(pg, "() => !!document.querySelector('#leaf [data-do=heardsend]')"); lead = pg.evaluate("h => { const M = window.__nextup.M; return M.hearing(h).bills.filter(n => M.bill(n).position !== 'm').flatMap(n => M.bill(n).leads).filter(p => p !== 'Nate'); }", hid); first = pg.locator('#leaf [data-do=heardsend]').first.get_attribute('data-b')
        ok(not lead or first in lead, f'{w}: whoever leads its bills stands first', (first, lead)); press(pg, '#leaf [data-do=heardsend]'); ok(till(pg, "p => !!document.querySelector(`#leaf [data-do=heardoff][data-b=\"${p}\"]`) && /They are told on Slack/.test(document.body.innerText)", first), f'{w}: sent, and it says how they hear of it'); shot(pg, f'{w}-send')
        calm(pg); pg.locator('#leaf [data-do=heardoff]').first.press('Enter'); ok(till(pg, "p => !!document.querySelector(`#leaf [data-do=heardsend][data-b=\"${p}\"]`) && /you do not need to go to this hearing any more/.test(window.__nextup.M.state().messages.map(m => m.text).join(' '))", first), f'{w}: taken off, and a message on the bill tells them'); pg.context.close()
        pg = page(br, 'KV', size, f'#hearing/{hid}'); till(pg, "() => !!document.querySelector('#v-hearing [data-do=u-menu]')"); press(pg, '#v-hearing [data-do=u-menu]'); ok('Send someone' not in text(pg, '#u-menu'), f'{w}: only admins send somebody'); pg.context.close()

        # ---------- Ahead ----------
        pg = page(br, 'KR', size, '#ahead?who=all'); till(pg, "() => !!document.querySelector('#v-ahead .ah-line')"); t = pg.evaluate(H1); ok(re.match(r'\d+ of our bills need a hearing', t), f'{w}: Ahead opens with what is at stake', t)
        later = pg.locator('#v-ahead .ah-line[data-a=later]'); ok('Testimony on up to' in later.inner_text() and later.get_attribute('aria-expanded') == 'false', f'{w}: later testimony is one line'); k = int(re.search(r'up to (\d+)', later.inner_text()).group(1)); later.click(); till(pg, "() => document.querySelector('.ah-line[data-a=later]').getAttribute('aria-expanded') === 'true'")
        if pg.locator('.ah-more[data-a=later]').count(): press(pg, '.ah-more[data-a=later]')
        ok(till(pg, "k => document.querySelector('.ah-line[data-a=later]').nextElementSibling.querySelectorAll('.ah-row').length === k", k), f'{w}: that opens to its {k} bills'); shot(pg, f'{w}-ahead')
        g = pg.locator('#v-ahead .ah-line[data-do=togate]', has_text='without a hearing').last; k = int(re.match(r'\d+', g.inner_text().strip()).group()); g.click(); ok(till(pg, "k => /^#bills\\?/.test(location.hash) && document.querySelector('#li-title')?.textContent.includes(` ${k} `)", k), f'{w}: a deadline opens the {k} bills that stop there', pg.url)
        to(pg, '#ahead?who=me', '#v-ahead .ah-line[data-b]'); d = pg.locator('#v-ahead .ah-line', has_text='due this week'); k = int(re.match(r'\d+', d.inner_text().strip()).group()); d.click(); ok(till(pg, "k => +document.querySelector('.wk-due em')?.textContent === k && document.querySelector('.wk-due').getAttribute('aria-pressed') === 'true'", k), f'{w}: "{k} due this week" opens Week with those {k}'); pg.context.close()

    # ---------- what is saved, on the stand-in database ----------
    MARCH = datetime.datetime(2026, 3, 16, 19, 0, tzinfo=datetime.timezone.utc); ISO = lambda d: d.strftime('%Y-%m-%dT%H:%M:%S.000Z')
    c = br.new_context(viewport={'width': 1440, 'height': 900}); c.clock.install(time=MARCH); rec = install(c, me_email='nate@example.test'); rec.shift = MARCH.timestamp() - time.time(); d = rec.data; A = {a['initials']: a for a in d['advocates']}; me = rec.me['id']
    rec.me['prefs'] = {'palette': 'sea'}; two = [b for b in d['bills'] if b.get('tracked') and b['bill_number'].startswith('HB') and b.get('nickname') and b.get('stage') not in ('dead', 'vetoed', 'enacted', 'governor', 'conference')][:3]; at = ISO(MARCH + datetime.timedelta(days=1)); rows = []
    for i, b in enumerate(two):
        d['hearings'][:] = [h for h in d['hearings'] if h['bill_id'] != b['id']]; b['position'] = 'monitor' if i == 2 else 'support'
        rows.append({'id': f'00000000-0000-4000-8000-00000000000{i}', 'bill_id': b['id'], 'committee': 'HLT' if i < 2 else 'EDN', 'scheduled_at': at, 'room': 'Conference Room 329', 'description': 'x', 'status': 'scheduled', 'testimony_deadline': ISO(MARCH + datetime.timedelta(hours=5)), 'notice_url': '', 'stream_url': None, 'stream_auto_url': None, 'notice_posted_at': ISO(MARCH), 'source': 'capitol'})
    d['hearings'] += rows; d['bill_assignments'][:] = [a for a in d['bill_assignments'] if a['bill_id'] != two[0]['id']] + [{'bill_id': two[0]['id'], 'advocate_id': A['KR']['id']}]
    pg = page(br, None, (1440, 900), '#week?who=all', c); till(pg, "() => !!document.querySelector('#v-week .wk-hear')"); hid = pg.evaluate("r => window.__nextup.M.state().hearings.find(h => h.rows.some(x => x.id === r)).id", rows[0]['id'])
    att = lambda m: [x for x in rec.writes_to('hearing_attendance', m)]
    body = lambda x: x['body'][0] if isinstance(x['body'], list) else x['body']
    def saved(f, n):
        for _ in range(100):
            if len(f()) >= n: break
            pg.wait_for_timeout(100)
        return f()
    press(pg, f'[data-hearing="{hid}"] .wk-me'); l = saved(lambda: att('POST'), 1); ok(len(l) == 1 and body(l[0]) == {'hearing_id': rows[0]['id'], 'advocate_id': me}, 'I’m going: one row, on one of the hearing’s bills', l)
    till(pg, "h => /You are going/.test(document.querySelector(`[data-hearing=\"${h}\"] .wk-who`)?.textContent)", hid); to(pg, f'#hearing/{hid}', '#v-hearing .ln-list'); calm(pg); press(pg, '#v-hearing [data-do=heardgoing]'); l = saved(lambda: att('DELETE'), 1); ok(len(l) == 1 and l[0]['query'] == {'hearing_id': f"eq.{rows[0]['id']}", 'advocate_id': f'eq.{me}'}, 'not going: that row is gone', l)
    calm(pg); pg.evaluate("h => window.__nextup.APP.leaf('hearingsend', h)", hid); till(pg, "() => !!document.querySelector('#leaf [data-do=heardsend]')"); press(pg, '#leaf [data-do=heardsend][data-b=Kris]'); l = saved(lambda: att('POST'), 2); ok(len(l) == 2 and body(l[1]) == {'hearing_id': rows[0]['id'], 'advocate_id': A['KR']['id']}, 'somebody is sent with one row, so one message goes', l)
    till(pg, "() => !!document.querySelector('#leaf [data-do=heardoff]')"); calm(pg); pg.locator('#leaf [data-do=heardoff]').first.press('Enter'); l = saved(lambda: att('DELETE'), 2); ok(len(l) == 2 and l[1]['query'] == {'hearing_id': f"eq.{rows[0]['id']}", 'advocate_id': f"eq.{A['KR']['id']}"}, 'and taken off it', l)
    till(pg, "() => !!document.querySelector('#leaf [data-do=heardsend][data-b=Kris]')"); calm(pg); pg.evaluate("h => window.__nextup.APP.leaf('hearingvideo', h)", hid); f = '#leaf .u-form input'; till(pg, "s => !!document.querySelector(s)", f); calls = lambda: rec.rpc_calls('set_hearing_stream')
    pg.fill(f, 'https://example.test/video'); press(pg, '#leaf .u-send'); ok(till(pg, "() => /Use a https link from YouTube/.test(document.querySelector('#undo')?.innerText || '')") and not calls(), 'a link from elsewhere is refused, and nothing is sent')
    calm(pg); pg.fill(f, 'https://www.youtube.com/watch?v=abc'); press(pg, '#leaf .u-send'); l = saved(calls, 2); got = sorted((x['body']['p_hearing'], x['body']['p_url']) for x in l); ok(got == [(r['id'], 'https://www.youtube.com/watch?v=abc') for r in rows[:2]], 'the right video goes to every bill of the hearing, once each', got)
    till(pg, "() => /The video link is changed/.test(document.body.innerText)"); calm(pg); press(pg, '#undo [data-do=undo]'); l = saved(calls, 4); ok(len(l) == 4 and all(x['body']['p_url'] == '' for x in l[2:]), 'Undo puts back that there was none', l[2:])
    calm(pg); to(pg, '#week?who=all', '#v-week .wk-watch'); press(pg, '.wk-watch'); prefs = lambda: [x for x in rec.writes_to('advocates', 'PATCH')]; l = saved(prefs, 1); ok(len(l) == 1 and body(l[0]) == {'prefs': {'palette': 'sea', 'showMonitor': True}} and l[0]['query'].get('id') == f'eq.{me}', 'monitored hearings: kept with the person, and their other settings stay', l); c.close()
    ok(not errs, 'no script error', errs[:3]); br.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
