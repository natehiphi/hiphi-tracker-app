# staff8's switches (R-434): a change being tried is on in the practice copy and OFF in the live app, until Nate says Keep.
# Three short parts, run side by side by default: the rule itself; the practice copy (and ?off=); the live app (the fake database).
#   python3 tests/staff8_switches.py [base]     base defaults to http://127.0.0.1:8874
import sys, pathlib, subprocess
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = (args[0] if args else 'http://127.0.0.1:8874').rstrip('/')
part = next((a[7:] for a in sys.argv if a.startswith('--part=')), '')
if not part:
    runs = [subprocess.Popen([sys.executable, __file__, BASE, '--part=' + x], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for x in ('rule', 'practice', 'live', 'phone-find', 'hearing-chair', 'team-first', 'week-list', 'log-talk', 'sort-watch', 'word-dates', 'ask-by', 'earlier-letters', 'alerts-few')]
    out = [r.communicate()[0] for r in runs]; print(''.join(out), end='')
    bad = [r for r in runs if r.returncode]; n = sum(o.count('PASS ') for o in out)
    print(f'{n} passed, {len(bad)} part(s) failed'); sys.exit(1 if bad else 0)

res = []
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + f'{part}: {m}' + (f'  [{note}]' if note and not c else ''), flush=True)
READY = "() => window.__staff8 && window.__staff8.ctx && window.__staff8.ctx.me && document.querySelector('main h1, main .msg')"
STATE = """async () => { const m = await import('/staff8/switches.js'); return { all: m.SWITCHES, on: Object.keys(m.SWITCHES).filter(m.on), html: document.documentElement.dataset.on, unknown: m.on('no-such'), proto: m.on('constructor') }; }"""
with sync_playwright() as p:
    if part == 'phone-find':   # the search box at the top of Bills on a phone (task T11)
        b = p.chromium.launch(); BOX = '() => { const f = document.querySelector("main .bl-find #findIn"); return f ? f.getBoundingClientRect() : null; }'
        def bills(w, h, q=''):
            pg = b.new_page(viewport={'width': w, 'height': h}); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
            pg.goto(f'{BASE}/staff8.html?demo=1&as=KV{q}#/bills'); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(300); return pg
        for w, h in ((390, 844), (320, 700)):
            pg = bills(w, h); r = pg.evaluate(BOX); ok(r and r['top'] < 200 and r['height'] >= 43.5, f'{w}: the box is at the top of Bills, 44px tall', str(r))
            ok(pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'{w}: no sideways scroll'); ok(pg.locator('#findIn').count() == 1, f'{w}: one box, not a copy')
            pg.fill('#findIn', '1563'); pg.locator('#findPanel a', has_text='HB 1563').first.click(); pg.wait_for_function("location.hash.startsWith('#/bill/')"); ok('1563' in pg.evaluate('location.hash'), f'{w}: a number opens its bill')
            pg.go_back(); pg.wait_for_function("location.hash === '#/bills'"); pg.wait_for_timeout(300); ok(pg.evaluate(BOX), f'{w}: Back brings Bills and the box again')
            pg.locator('.bl-head .tabs a').nth(2).click(); pg.wait_for_function("location.hash.includes('f=all')"); pg.wait_for_timeout(300); ok(pg.evaluate(BOX), f'{w}: it stays on All tracked')
            pg.evaluate("location.hash = '#/more'"); pg.wait_for_selector('main [data-find] #findIn'); ok(True, f'{w}: More still has it'); ok(not pg.errs, f'{w}: no page error', str(pg.errs)); pg.close()
        TOP = '() => document.querySelector("main .bl-groups").getBoundingClientRect().top + scrollY'
        pg = bills(390, 844); new = pg.evaluate(TOP); pg.fill('#findIn', 'tobacco'); pg.wait_for_selector('#findPanel a'); ph = pg.evaluate("() => { const p = document.querySelector('#findPanel'), r = p.getBoundingClientRect(); p.scrollTop = 9999; const a = [...p.querySelectorAll('a')].pop().getBoundingClientRect(); return [r.height, a.bottom <= r.bottom + 1]; }")
        ok(ph[0] <= 342 and ph[1], 'the suggestions fit above a keyboard and their last line can be reached', str(ph)); pg.close()
        pg = bills(390, 844, '&off=phone-find'); ok(not pg.evaluate(BOX) and pg.is_visible('.bl-head .lede') , 'switched off, Bills on a phone is as before'); old = pg.evaluate(TOP); pg.close()
        ok(new <= old, 'the bills start no lower than before', f'{new} now, {old} before')
        pg = bills(1440, 900); ok(not pg.evaluate(BOX) and pg.is_visible('.find #findIn'), 'a laptop is unchanged: the box stays in the bar')
    elif part == 'hearing-chair':   # who chairs the committee, in the open on a hearing's page (task T16)
        b = p.chromium.launch()
        HS = "async () => { const { S } = await import('/staff6/data.js'), hs = S.hearings || Object.values(S.bills).flatMap(x => x.hearings || []), now = Date.parse('2026-03-16T19:00:00Z'), ok = h => String(h.committee || '').split('/').every(c => S.committeeMembers.some(m => m.committee === c.trim() && m.role === 'chair')); const f = t => hs.find(h => h.status === 'scheduled' && ok(h) && t(h, new Date(h.scheduled_at).getTime() > now))?.id; return { one: f((h, a) => a && !h.committee.includes('/')), joint: f((h, a) => a && h.committee.includes('/')), past: f((h, a) => !a && !h.committee.includes('/')) }; }"
        SEE = """() => { const s = document.querySelector('main .cal-chairs'), bg = document.querySelector('#calBg'); return { h: s && s.closest('section, details')?.querySelector('.sec-h')?.innerText.trim(), n: s ? s.querySelectorAll('a[href^="#/lawmaker/"]').length : 0, tel: s ? s.querySelectorAll('a[href^="tel:"]').length : 0, shown: !!s && s.getBoundingClientRect().height > 0,
          tall: !s || [...s.querySelectorAll('.law-reach')].every(a => a.getBoundingClientRect().height >= 43.5), bgChair: [...bg.querySelectorAll('dt')].some(e => e.textContent === 'Chair'), vice: bg.textContent.includes('Vice chair'), wide: document.documentElement.scrollWidth > innerWidth }; }"""
        def hearing(pg, i): pg.evaluate("h => { location.hash = h; }", f'#/calendar/hearing/{i}'); pg.wait_for_selector('main .cal-pg #calBg', state='attached'); pg.wait_for_timeout(300); return pg.evaluate(SEE)
        for w, h, q in ((1440, 900, ''), (390, 844, ''), (320, 700, ''), (1440, 900, '&off=hearing-chair')):
            pg = b.new_page(viewport={'width': w, 'height': h}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto(f'{BASE}/staff8.html?demo=1&as=KV{q}#/calendar'); pg.wait_for_function(READY, timeout=20000); ids = pg.evaluate(HS); ok(all(ids.values()), f'{w}{q}: a hearing of each kind to look at', str(ids))
            for k, i in ids.items():
                s = hearing(pg, i)
                if q: ok(not s['n'] and s['bgChair'], f'{k}: switched off, the chair is in Background as before', str(s)); continue
                ok(s['shown'] and s['n'] == (2 if k == 'joint' else 1) and s['h'] == ('The chairs' if k == 'joint' else 'The chair'), f'{w} {k}: the chair is named in the open', str(s))
                ok(s['tel'] == s['n'] and s['tall'], f'{w} {k}: with a phone number, 44px tall', str(s)); ok(not s['bgChair'] and s['vice'], f'{w} {k}: said once; the vice chair stays in Background', str(s)); ok(not s['wide'], f'{w} {k}: no sideways scroll')
            for no, want in (('SB3234', 1), ('HB2121', 2), ('SB2175', 1)):   # a hearing ahead, a joint one, waiting for a hearing
                pg.evaluate("h => { location.hash = h; }", f'#/bill/{no}'); pg.wait_for_function("n => document.querySelector('main .bill-where') && location.hash.endsWith(n)", arg=no); pg.wait_for_timeout(400)
                s = pg.evaluate("() => { const c = document.querySelector('.bill-where .bw-chair'); return { n: c ? c.querySelectorAll('a[href^=\"#/lawmaker/\"]:not([data-talk])').length : 0, tel: c ? c.querySelectorAll('a[href^=\"tel:\"]').length : 0, tall: !c || [...c.querySelectorAll('a')].every(a => a.getBoundingClientRect().height >= 43.5), wide: document.documentElement.scrollWidth > innerWidth, y: c ? c.getBoundingClientRect().top + scrollY : 0, next: (document.querySelector('.bill-where .bnext') || { getBoundingClientRect: () => ({ top: -scrollY }) }).getBoundingClientRect().top + scrollY }; }")
                if w < 700: ok(s['y'] > s['next'] > 0, f'{w} {no}: the chair is under the next step, never above it', str(s))
                ok((s['n'], s['tel']) == ((0, 0) if q else (want, want)) and s['tall'] and not s['wide'], f"{w}{q} {no}: {'no chair on the bill page, as before' if q else 'the bill page names the chair and the phone'}", str(s))
            ok(not errs, f'{w}{q}: no page error', str(errs)); pg.close()
    elif part in ('team-first', 'week-list', 'log-talk'):   # 21 Dec 2026, run 3: each on, and off again (the pages' own tests look closer)
        b = p.chromium.launch()
        def at(w, h, who, hash_, q=''):
            pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=w < 700); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
            pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{q}{hash_}'); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(400); return pg
        WIDE = 'document.documentElement.scrollWidth <= innerWidth'
        for w, h in ((1440, 900), (390, 844), (320, 700)):
            for q in ('', f'&off={part}'):
                T = f"{w} {'off' if q else 'on'}"
                if part == 'team-first':
                    pg = at(w, h, 'NT', '#/', q); n = pg.locator('.home-team a').count(); ok(n == (1 if q else 2), f'{T}: Home has {1 if q else 2} team link(s)', str(n))
                    pg.locator('.home-team a').first.click(); pg.wait_for_selector('.team-list'); top = pg.locator('.team-list a.team-row').first.inner_text(); ok(('HB 1562' if q else 'SB 3234') in top, f'{T}: the top row', top)
                elif part == 'week-list':
                    pg = at(w, h, 'LR', '#/calendar', q); d = pg.locator('main .cal-pday').count(); hr = pg.locator('main .cal-hr:visible').count()
                    if w > 700: ok(d == 0 and pg.locator('main .cal-wk').count() == 1, f'{T}: a laptop keeps its week grid')
                    else: ok((d == 1 and hr == 1) if q else (d == 5 and hr == 5), f"{T}: {'one day' if q else 'the whole week and its 5 hearings'}", f'{d} days, {hr} hearings')
                else:
                    pg = at(w, h, 'KV', '#/bill/SB2175', q); a = pg.locator('.bw-chair a[href*="talk=1"]'); ok(a.count() == (0 if q else 1), f"{T}: {'no link' if q else 'Log a talk is beside the chair'}")
                    if not q:
                        a.click(); pg.wait_for_selector('#lawTalk'); s = pg.evaluate("() => { const x = document.querySelector('#lawTalkBill'); return x.options[x.selectedIndex].textContent; }"); ok('2175' in s, f'{T}: the form opens with the bill chosen', s)
                ok(pg.evaluate(WIDE), f'{T}: no sideways scroll'); ok(not pg.errs, f'{T}: no page error', str(pg.errs)); pg.close()
    elif part in ('sort-watch', 'word-dates', 'ask-by'):   # 22 Dec 2026, run 4: each on, and off again
        b = p.chromium.launch(); WIDE = 'document.documentElement.scrollWidth <= innerWidth'
        def at(w, h, who, hash_, q=''):
            pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=w < 700); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
            pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{q}{hash_}'); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(400); return pg
        BILL = """async no => { const { S } = await import('/staff6/data.js'), x = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === no && b.tracked !== false); if (!x) return null;
          return { pos: x.position, lead: (S.assignments[x.id] || []).length, issue: (S.billIssues || []).some(i => i.bill_id === x.id) }; }"""
        for w, h in ((1440, 900), (390, 844), (320, 700)):
            for q in ('', f'&off={part}'):
                T = f"{w} {'off' if q else 'on'}"
                if part == 'sort-watch':
                    pg = at(w, h, 'KR', '#/sort', q); pg.wait_for_selector('#sortDock'); btn = pg.locator('#sortWatch'); ok(btn.count() == (0 if q else 1), f"{T}: {'no button, as before' if q else 'Only watch it is there'}")
                    if not q:
                        no = pg.locator('.sort-no').inner_text().replace(' ', '').replace('\u00a0', ''); r = btn.evaluate('e => { const r = e.getBoundingClientRect(); return [r.top, r.bottom, r.height, innerHeight]; }')
                        ok(btn.is_enabled() and pg.locator('#sortTrack').is_disabled(), f'{T}: it can be pressed with no issue picked, where Track cannot'); ok(r[0] > 0 and r[1] <= r[3] and (w > 700 or r[2] >= 43.5), f'{T}: in view on arrival', str(r))
                        btn.click(); pg.wait_for_function("n => document.querySelector('.sort-no') && document.querySelector('.sort-no').innerText.replace(/\\s/g, '') !== n", arg=no); x = pg.evaluate(BILL, no)
                        ok(x == {'pos': 'monitor', 'lead': 1, 'issue': False}, f'{T}: {no} is on the list as Monitor, with no issue and the lead its field said', str(x))
                        pg.locator('button', has_text='Undo').last.click(); pg.wait_for_function("n => document.querySelector('.sort-no') && document.querySelector('.sort-no').innerText.replace(/\\s/g, '') === n", arg=no); ok(pg.evaluate(BILL, no) is None, f'{T}: Undo brings it back to sort')
                elif part == 'word-dates':
                    pg = at(w, h, 'MR', '#/help/words?q=crossover', q); t = pg.locator('#hwList .help-w', has_text='Crossed to the other chamber').first.inner_text(); ok(('Mar 12' in t) == (not q), f"{T}: {'no date, as before' if q else 'Crossover says Thu, Mar 12'}", t)
                    pg.evaluate("location.hash = '#/search?q=crossover'"); pg.wait_for_timeout(900); a = pg.locator('main a.sr-row[href^="#/help/words"]'); ok(a.count() == (0 if q else 1), f"{T}: Search {'does not find' if q else 'finds'} the word", str(a.count()))
                    if not q: ok('Mar 12' in a.inner_text(), f'{T}: with its date', a.inner_text()); a.click(); pg.wait_for_selector('#hwList .help-w'); ok(pg.locator('#hwList .help-w').count() < 18, f'{T}: and opens it')
                else:
                    pg = at(w, h, 'JM', '#/', q); t = ' '.join(pg.locator('main').inner_text().replace('\u00a0', ' ').split()); new = 'by tomorrow 8:30 AM. It stops for the year if it is not heard by Thu, Mar 19.'; old = 'by tomorrow 8:30 AM, or it stops for the year.'
                    ok((old in t, new in t) == ((True, False) if q else (False, True)), f"{T}: {'one date, as before' if q else 'the day to ask and the day it stops'}", t[:400])
                ok(pg.evaluate(WIDE), f'{T}: no sideways scroll'); ok(not pg.errs, f'{T}: no page error', str(pg.errs)); pg.close()
    elif part in ('earlier-letters', 'alerts-few'):   # 22 Dec 2026, run 5: each on, and off again
        b = p.chromium.launch(); WIDE = 'document.documentElement.scrollWidth <= innerWidth'
        def at(w, h, who, hash_, q=''):
            pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=w < 700); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
            pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{q}{hash_}'); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(400); return pg
        ROUTE = "async () => { const D = await import('/staff7/me_alerts_data.js'), { S } = await import('/staff6/data.js'); return Object.fromEntries(D.kindsFor(S.me).map(r => [r.k, D.rowPlaces(S.me, r)])); }"
        # the bill whose own letters are none and whose issue has a filed one: worked out from the data, not typed here
        PICK = """async () => { const { S } = await import('/staff6/data.js'), filed = id => (S.drafts[id] || []).some(d => d.status === 'filed' && d.doc_url), sib = id => { const is = S.billIssues.filter(x => x.bill_id === id).map(x => x.issue_id); return S.billIssues.filter(x => is.includes(x.issue_id) && x.bill_id !== id).map(x => x.bill_id); };
          const x = S.bills.find(b => b.tracked !== false && /support|oppose/.test(b.position || '') && !(S.drafts[b.id] || []).length && sib(b.id).some(filed)); return x && x.bill_number.replace(/\\s/g, ''); }"""
        for w, h in ((1440, 900), (390, 844), (320, 700)):
            for q in ('', f'&off={part}'):
                T = f"{w} {'off' if q else 'on'}"
                if part == 'earlier-letters':
                    pg = at(w, h, 'PT', '#/bill/HB1671', q); none = pg.evaluate(PICK); ok(none, f'{T}: a bill with no letter of its own and one in its issue', str(none))
                    for no in ('HB1671', none):
                        pg.evaluate("h => { location.hash = h; }", f'#/bill/{no}'); pg.wait_for_function("n => (document.querySelector('main .bill-head') || {}).innerText && document.querySelector('main .bill-head').innerText.replace(/\\s/g, '').includes(n)", arg=no); pg.wait_for_timeout(500)
                        box = pg.locator('#b8Earlier'); ok(box.count() == (0 if q else 1), f"{T} {no}: {'no list, as before' if q else 'letters to borrow from are listed'}", str(box.count()))
                        if q: continue
                        r = pg.evaluate("""n => { const e = document.querySelector('#b8Earlier'), li = [...e.querySelectorAll('li')]; return { inside: !!e.closest('.bill-test'), n: li.length, docs: li.every(x => x.querySelector('a[href^="https://docs.google.com/"]')), bills: li.every(x => x.querySelector('a[href^="#/bill/"]')), own: li.some(x => x.querySelector('a[href="#/bill/' + n + '"]')), filed: li.every(x => /Filed/.test(x.innerText) || x.hidden || !x.offsetParent) }; }""", no)
                        ok(r['inside'] and r['n'] > 0 and r['docs'] and r['bills'] and not r['own'] and r['filed'], f'{T} {no}: in Our testimony, each names its bill, is filed and opens its Google Doc; never this bill itself', str(r))
                else:
                    pg = at(w, h, 'JM', '#/alerts', q); pg.locator('#alKindsF summary').click(); btn = pg.locator('#alFew'); ok(btn.count() == (0 if q else 1), f"{T}: {'no button, as before' if q else 'Only testimony deadlines is there'}")
                    if not q:
                        was = pg.evaluate(ROUTE); ok(btn.evaluate('e => e.getBoundingClientRect().height') >= (43.5 if w < 700 else 24), f'{T}: tall enough to press'); btn.click(); pg.wait_for_timeout(700); now = pg.evaluate(ROUTE)
                        ok(now['deadlines'] == was['deadlines'] == ['slack'] and all(v == [] for k, v in now.items() if k != 'deadlines'), f'{T}: only testimony deadlines still reach James', str(now)); ok(pg.locator('#alKindsF').get_attribute('open') is not None, f'{T}: the fold stays open')
                        pg.locator('button', has_text='Undo').last.click(); pg.wait_for_timeout(700); ok(pg.evaluate(ROUTE) == was, f'{T}: Undo puts every kind back', str(pg.evaluate(ROUTE)))
                ok(pg.evaluate(WIDE), f'{T}: no sideways scroll'); ok(not pg.errs, f'{T}: no page error', str(pg.errs)); pg.close()
    elif part == 'live':
        from fake_supa import install
        b = p.chromium.launch(); cx = b.new_context(); pg = cx.new_page(); rec = install(cx, me_email='nate@example.test')   # nothing reaches the real database
        for r in rec.data['bills']: r['public_position'] = r.get('position')   # as staff8_live.py: the snapshot is older than migration 204
        pg.goto(BASE + '/staff8.html#/'); pg.wait_for_function(READY, timeout=20000); s = pg.evaluate(STATE)
        ok(pg.evaluate('() => !!window.__staff8.ctx.me') and 'demo' not in pg.url, 'the live app opened, not the practice copy')
        want = [k for k, v in s['all'].items() if v == 'keep']
        ok(s['on'] == want, 'only what Nate kept is on', str(s)); ok(s['html'] == ' '.join(want), 'the page says the same', s['html'])
        pg.goto(BASE + '/staff8.html?off=all#/'); pg.wait_for_function(READY); ok(pg.evaluate(STATE)['on'] == want, '?off= does nothing to the live app')
    else:
        b = p.chromium.launch(); pg = b.new_page()
        def go(q=''): pg.goto(f'{BASE}/staff8.html?demo=1&as=KV{q}#/'); pg.wait_for_function(READY, timeout=20000); return pg.evaluate(STATE)
        s = go(); ids = list(s['all'])
        if part == 'rule':
            R = lambda st, demo, off='': pg.evaluate("async a => (await import('/staff8/switches.js')).isOn(a[0], a[1], a[2] ? a[2].split(',') : [], 'x')", [st, demo, off])
            for st, demo, off, want in [('try', True, '', True), ('try', False, '', False), ('try', True, 'x', False), ('try', True, 'all', False), ('try', True, 'y', True), ('try', False, 'x', False),
                                        ('keep', True, '', True), ('keep', False, '', True), ('keep', False, 'x', True), ('keep', True, 'x', False), ('', True, '', False), ('', False, '', False), ('typo', False, '', False)]:
                got = R(st, demo, off); ok(got is want, f"{st or 'no switch'}, {'practice' if demo else 'live'}, off={off or '-'} is {'on' if want else 'off'}", str(got))
            ok(not s['unknown'] and not s['proto'], 'a name that is not a switch is off')
            ok(all(v in ('try', 'keep') for v in s['all'].values()), 'every switch is try or keep', str(s['all']))
        else:
            ok(s['on'] == ids, 'every change is on', str(s)); ok(s['html'] == ' '.join(ids), 'the page says the same', s['html'])
            ok(go('&off=all')['on'] == [], '&off=all shows none')
            for i in ids: ok(go('&off=' + i)['on'] == [x for x in ids if x != i], f'&off={i} hides only that one')
    b.close()
sys.exit(0 if all(res) else 1)
