# The page for a hearing (R-438): the button in the hearing's panel, the page on a phone and a laptop, "What did you hear?" kept and saved and taken back,
# a hearing with many of our bills, one with only monitored ones, and an address that leads nowhere.
#   python3 tests/nextup_heard.py [base] [--shots=folder]     base defaults to http://127.0.0.1:8833
import sys, pathlib, datetime, time, re
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from fake_supa import install
from playwright.sync_api import sync_playwright
BASE = next((a for a in sys.argv[1:] if not a.startswith('--')), 'http://127.0.0.1:8833').rstrip('/')
SHOTS = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--shots=')), None)
res = []
def ok(c, what, more=''):
    res.append(bool(c)); print('  ok  ' if c else '  FAIL', what, '' if c else more, flush=True)
READY = "document.documentElement.dataset.ready === '1'"
def shot(pg, n):
    if SHOTS: pg.screenshot(path=f'{SHOTS}/{n}.png')
def text(pg, s='#v-hearing'): return ' '.join(pg.inner_text(s).split())
def page(br, who, size, errs, hash=''):
    w, h = size; c = br.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f'{BASE}/nextup.html?demo=1&as={who}{hash}'); pg.wait_for_function(READY, timeout=60000); pg.wait_for_timeout(800); return pg

with sync_playwright() as p:
    br = p.chromium.launch(); errs = []
    for who in ('KV', 'SY'):
        for size in ((375, 812), (1440, 900)):
            pg = page(br, who, size, errs); tag = f'{who} {size[0]}'
            hid = pg.evaluate("window.__nextup.M.hearingsOf('SB 3076')[0].id")
            pg.evaluate("id => window.__nextup.APP.leaf('hearing', id)", hid); pg.wait_for_timeout(600)
            b = pg.locator('#leaf [data-do=athearing]'); ok(b.count() == 1 and b.bounding_box()['height'] >= 44, f'{tag}: the panel of tomorrow\'s hearing has "At the hearing"')
            b.click(); pg.wait_for_timeout(800); s = text(pg)
            ok(pg.url.endswith('#hearing/' + hid) and pg.locator('#v-hearing').is_visible() and not pg.locator('#v-lost').is_visible(), f'{tag}: it has its own address', pg.url)
            ok('Tue 17 March, 2:00 PM' in s and 'Room 325' in s and 'Judiciary' in s and 'Tomorrow' in s and 'Watch on YouTube' in s, f'{tag}: time, clock, room, committee, YouTube', s[:200])
            ok('We support it' in s and 'Talking points' in s and 'Where members stand' in s and 'What did you hear?' in s, f'{tag}: side, talking points, stands and the box', s[:400])
            ok(pg.evaluate("document.querySelector('#v-hearing .pg').scrollWidth <= document.querySelector('#v-hearing .pg').clientWidth + 1"), f'{tag}: no sideways scroll')
            if size[0] < 1000:
                h = pg.evaluate("document.querySelector('#v-hearing .pg').scrollHeight / document.querySelector('#v-hearing .pg').clientHeight"); print(f'       one bill: {h:.2f} phone screens')
            shot(pg, f'{size[0]}-{who}-hearing')
            pg.locator('[data-do=heardfold]').click(); pg.wait_for_timeout(500)
            ok(pg.locator('#v-hearing [data-do=pnstand], #v-hearing [data-do=stance]').count() > 3 and pg.locator('[data-do=heardfold]').get_attribute('aria-expanded') == 'true', f'{tag}: the members unfold, each can be written down')
            shot(pg, f'{size[0]}-{who}-members')
            box = pg.locator('#v-hearing textarea[data-draft^="heard:"]'); box.fill('Chair asked about enforcement.'); pg.wait_for_timeout(300)
            pg.reload(); pg.wait_for_function(READY, timeout=60000); pg.wait_for_timeout(900)
            ok(pg.locator('#v-hearing textarea[data-draft^="heard:"]').input_value() == 'Chair asked about enforcement.', f'{tag}: what is typed is kept through a reload')
            sv = pg.locator('[data-do=heardsave]'); ok(sv.bounding_box()['height'] >= 44 and sv.inner_text().startswith('Save'), f'{tag}: the button says what it does', sv.inner_text())
            ok(pg.evaluate("document.querySelector('.hd-say .p-reach').getBoundingClientRect().bottom <= document.querySelector('.hd-say textarea').getBoundingClientRect().top"), f'{tag}: who gets it stands above the box')
            ok(pg.locator('.hd-say .p-who button').count() > 3 and pg.locator('.hd-going .p-going').count() == 1, f'{tag}: names to press, and who is going in the head')
            sv.click(); pg.wait_for_timeout(1200); s = text(pg)
            ok('At the hearing: Chair asked about enforcement.' in s and pg.locator('#v-hearing textarea[data-draft^="heard:"]').input_value() == '', f'{tag}: saved, stands as written, box empty', s[-300:])
            ok(pg.evaluate("window.__nextup.M.talk('SB 3076').some(t => t.text === 'At the hearing: Chair asked about enforcement.')"), f'{tag}: it is a message to the team on the bill')
            shot(pg, f'{size[0]}-{who}-saved')
            pg.locator('#v-hearing [data-do=untell]').first.click(); pg.wait_for_timeout(900)
            ok('At the hearing: Chair asked' not in text(pg), f'{tag}: taken back')
            pg.locator('[data-do=pageback]').click(); pg.wait_for_timeout(800)
            ok(pg.locator('#v-next-up').is_visible() and not pg.locator('#v-hearing').is_visible(), f'{tag}: Back leaves it')
            pg.context.close()
    # the button's words: nobody, one, two, many, and after typing @Kris; and what is said after
    for size in ((375, 812), (1440, 900)):
        pg = page(br, 'KV', size, errs); tag = f'words {size[0]}'
        hid = pg.evaluate("window.__nextup.M.hearingsOf('SB 3076')[0].id")
        def lead(*who):
            pg.evaluate("""w=>{const {M,APP}=window.__nextup, b=M.bill('SB 3076'); b.leads=w; b.followers=[]; const S=M.state(); S.messages=S.messages.filter(t=>t.bill!=='SB 3076'); APP.draw()}""", list(who)); pg.wait_for_timeout(300)
        pg.evaluate("id => window.__nextup.APP.verbs.athearing(id)", hid); pg.wait_for_timeout(900)
        sv = pg.locator('[data-do=heardsave]'); box = pg.locator('.hd-say textarea'); hts = []
        for who, want in (((), 'Save'), (('Kris',), 'Save and tell Kris'), (('Kris', 'Lauren'), 'Save and tell Kris and Lauren'), (('Kris', 'Lauren', 'Saya', 'Nate'), 'Save and tell 4 people')):
            lead(*who); hts.append(sv.bounding_box()['height']); ok(sv.inner_text().strip() == want, f'{tag}: "{want}"', sv.inner_text())
        lead(); box.fill('Room was full. @Kris'); pg.wait_for_timeout(300); hts.append(sv.bounding_box()['height'])
        ok(sv.inner_text().strip() == 'Save and tell Kris' and 'to Kris' in pg.inner_text('.hd-say .p-reach'), f'{tag}: typing @Kris changes the button', sv.inner_text())
        box.fill('Room was full.'); pg.wait_for_timeout(200); pg.locator('.hd-say .p-who button', has_text='@Lauren').click(); pg.wait_for_timeout(300)
        ok(box.input_value() == 'Room was full. @Lauren ' and sv.inner_text().strip() == 'Save and tell Lauren', f'{tag}: a name pressed goes into the box', (box.input_value(), sv.inner_text()))
        ok(len(set(hts)) == 1, f'{tag}: the button never changes height', hts); shot(pg, f'{size[0]}-names')
        sv.click(); pg.wait_for_timeout(900); s = text(pg, 'body'); ok('Saved on SB 3076. Told Lauren.' in s, f'{tag}: it says who was told', s[-200:]); shot(pg, f'{size[0]}-told')
        box.fill('Nothing else.'); sv.press('Enter'); pg.wait_for_timeout(900)      # the undo line may lie over the button for a while
        ok(pg.evaluate("window.__nextup.M.talk('SB 3076').some(t => t.text === 'At the hearing: Nothing else.')"), f'{tag}: saved')
        pg.context.close()
    # nobody at all
    pg = page(br, 'KV', (375, 812), errs)
    hid = pg.evaluate("window.__nextup.M.hearingsOf('SB 3076')[0].id")
    pg.evaluate("id => window.__nextup.APP.verbs.athearing(id)", hid); pg.wait_for_timeout(900)
    pg.evaluate("(()=>{const {M,APP}=window.__nextup, b=M.bill('SB 3076'); b.leads=[]; b.followers=[]; const S=M.state(); S.messages=S.messages.filter(t=>t.bill!=='SB 3076'); APP.draw()})()")
    pg.locator('.hd-say textarea').fill('Quiet room.'); pg.locator('[data-do=heardsave]').click(); pg.wait_for_timeout(900)
    ok('Saved on SB 3076. Nobody else was told.' in text(pg, 'body'), 'nobody: it says nobody else was told', text(pg, 'body')[-200:]); shot(pg, '375-nobody'); pg.context.close()
    # many of our bills
    for size in ((375, 812), (1280, 860)):
        pg = page(br, 'KV', size, errs)
        h = pg.evaluate("(()=>{const M=window.__nextup.M; const h=M.state().hearings.filter(h=>!h.cancelled && h.bills.filter(n=>M.bill(n).position!=='m').length>=3).sort((a,b)=>b.bills.filter(n=>M.bill(n).position!=='m').length-a.bills.filter(n=>M.bill(n).position!=='m').length)[0]; return [h.id, h.bills.filter(n=>M.bill(n).position!=='m').length]})()")
        pg.evaluate("id => window.__nextup.APP.verbs.athearing(id)", h[0]); pg.wait_for_timeout(900)
        ok(pg.evaluate("document.querySelector('.hd-jump').getBoundingClientRect().top < innerHeight * .8"), f'{size[0]}: the row to jump stands at the top')
        ok(pg.locator('#v-hearing .hd-bill').count() == h[1] and pg.locator('#v-hearing .hd-jump button').count() == h[1], f'{size[0]}: {h[1]} bills, each a section, with a row to jump', h)
        last = pg.locator('#v-hearing .hd-jump button').last; n = last.get_attribute('data-a'); last.click(); pg.wait_for_timeout(1200)
        ok(pg.evaluate("n => { const r = document.querySelector(`#v-hearing .hd-bill[data-bill=\"${n}\"]`).getBoundingClientRect(); return r.top < innerHeight * .7 && r.top > -20 }", n), f'{size[0]}: the row jumps to the bill')
        labels = pg.locator('#v-hearing .hd-say label').all_inner_texts(); ok(all(l.startswith('What did you hear on ') and l.endswith('?') for l in labels), f'{size[0]}: each box says which bill', labels)
        if size[0] < 1000:
            pg.locator('#v-hearing .hd-jump button').first.click(); pg.wait_for_timeout(900); last.click(); pg.wait_for_timeout(1200); shot(pg, f'{size[0]}-jumped')
            m = pg.evaluate("n => { const j=document.querySelector('.hd-jump').getBoundingClientRect(), p=document.querySelector('#v-hearing .pg').getBoundingClientRect(), h=document.querySelector('.hd-bill[data-bill=\"'+n+'\"] h2').getBoundingClientRect(); return [j.top - p.top, h.top - j.bottom, Math.min(...[...document.querySelectorAll('.hd-jump button')].map(b=>b.getBoundingClientRect().height))] }", n)
            ok(abs(m[0]) < 2 and m[1] >= 0 and m[2] >= 44, f'{size[0]}: after scrolling to the last bill the row stays at the top, covers no heading, a finger high', m)
            pg.locator('#v-hearing textarea').last.focus(); pg.wait_for_timeout(300)
            ok(pg.evaluate("getComputedStyle(document.querySelector('.hd-jump')).position") == 'static', f'{size[0]}: while typing the row steps aside')
        shot(pg, f'{size[0]}-many'); pg.context.close()
    # only monitored bills, a wrong id, a hearing called off
    pg = page(br, 'KV', (375, 812), errs)
    mon = pg.evaluate("(()=>{const M=window.__nextup.M; return M.hearings().find(h=>h.bills.every(n=>M.bill(n).position==='m')).id})()")
    pg.evaluate("id => window.__nextup.APP.verbs.athearing(id)", mon); pg.wait_for_timeout(800)
    ok('We only monitor it' in text(pg) and pg.locator('#v-hearing textarea').count() == 0, 'none of ours to speak for: one line each, no box', text(pg)[:200]); shot(pg, '375-monitor')
    pg.context.close()
    pg = page(br, 'KV', (375, 812), errs, '#hearing/XYZ-1')
    ok('not on the calendar' in text(pg) and pg.locator('#v-hearing [data-do=go]').count() == 1, 'a wrong address says so and offers Week', text(pg)); pg.locator('#v-hearing [data-do=go]').click(); pg.wait_for_timeout(700)
    ok(pg.locator('#v-week').is_visible() and not pg.locator('#v-hearing').is_visible(), 'and goes there'); pg.context.close()
    pg = page(br, 'KV', (375, 812), errs)
    off = pg.evaluate("(()=>window.__nextup.M.state().hearings.find(h=>h.cancelled).id)()")
    pg.evaluate("id => window.__nextup.APP.verbs.athearing(id)", off); pg.wait_for_timeout(800)
    ok('called off' in text(pg), 'a hearing that was called off says so at the top', text(pg)[:200]); shot(pg, '375-called-off'); pg.context.close()
    # testimony filed with the same committee for an earlier day is said; a job still open for it next; only then "nobody"
    for size in ((1440, 900), (375, 812)):
        w = size[0]; pg = page(br, 'KR', size, errs); pg.goto(f'{BASE}/nextup-weeks.html?week=2026-03-02&as=KR'); pg.wait_for_function("window.HIPHI_WEEK && " + READY, timeout=90000); pg.wait_for_timeout(2500)
        for stop in (3, 6):
            pg.locator(f'#wk button[data-to="{stop}"]').click(); pg.wait_for_function(f"window.HIPHI_WEEK && window.HIPHI_WEEK.stop === {stop} && !document.documentElement.dataset.moving && " + READY, timeout=150000); pg.wait_for_timeout(2500)
        hid = pg.evaluate("(()=>{const M=window.__nextup.M; return M.state().hearings.find(h=>h.bills.includes('HB 2306') && Math.abs(M.dayOf(h.at))<1).id})()")
        pg.evaluate("id => window.__nextup.APP.verbs.athearing(id)", hid); pg.wait_for_timeout(900)
        for n in ('HB 2306', 'HB 2049', 'HB 2007'):
            s = text(pg, f'#v-hearing .hd-bill[data-bill="{n}"]')
            ok('Testimony filed by you for Tue 3 March. Read it' in s and 'Nobody writes' not in s, f'{w}: {n}, decided today, says what was filed for 3 March', s[:200])
        ok('For decision only' in text(pg, '.hd-bill[data-bill="HB 2306"]') and 'For decision only' not in text(pg, '.hd-head'), f'{w}: a mixed sitting says "For decision only" bill by bill')
        shot(pg, f'{w}-filed-earlier')
        pg.evaluate("id => { const {M,APP}=window.__nextup, h=M.hearing(id), b=M.bill('HB 2306'); h.rows.filter(r=>r.bill_id===b.raw.id).forEach(r=>{ r.committee='XYZ' }); APP.draw() }", hid); pg.wait_for_timeout(500)
        ok('Nobody writes testimony for it yet' in text(pg, '.hd-bill[data-bill="HB 2306"]'), f'{w}: another committee: only then "nobody"')
        pg.context.close()
        # a job still open for the same committee, on a row that is not this one
        pg = page(br, 'KV', size, errs)
        found = pg.evaluate("""(()=>{const {M,APP}=window.__nextup; for (const h of M.state().hearings.filter(h=>!h.cancelled && h.at > M.now())) for (const n of h.bills) { const b=M.bill(n), ids=h.rows.filter(r=>r.bill_id===b.raw.id).map(r=>r.id);
          if (b.position!=='m' && !b.past.some(p=>ids.includes(p.h?.id)) && M.jobsFor(n).some(j=>!j.done && /^(write|fix|approve|second|file|late|check)$/.test(j.kind) && ids.includes(j.h?.id)) && !b.past.some(p=>h.rows.some(r=>r.committee===p[0]))) { APP.verbs.athearing(h.id); return [h.id, n] } } return null})()"""); pg.wait_for_timeout(900)
        ok(bool(found), f'{w}: a bill with testimony to do, to try with')
        if found:
            sel = f'#v-hearing .hd-bill[data-bill="{found[1]}"] > h2 ~ p:nth-of-type(2)'; was = text(pg, sel)
            pg.evaluate("a => { const {M,APP}=window.__nextup, h=M.hearing(a[0]), b=M.bill(a[1]); h.rows.filter(r=>r.bill_id===b.raw.id).forEach(r=>{ r.id='another-day' }); APP.draw() }", found); pg.wait_for_timeout(500)
            ok(text(pg, sel) == was and 'Nobody writes' not in was, f'{w}: the job for the same committee is said', (was, text(pg, sel)))
        pg.context.close()

    # who a message reaches, by the database's rule, on the real code path against the stand-in (the hearing page's switch turned on for the test)
    MARCH = datetime.datetime(2026, 3, 16, 19, 0)
    ISO = lambda d: d.strftime('%Y-%m-%dT%H:%M:%S.000Z')
    for size in ((1440, 900), (375, 812)):
        w, ht = size; c = br.new_context(viewport={'width': w, 'height': ht}, has_touch=w < 1000, is_mobile=w < 1000); pg = c.new_page(); errs2 = []
        pg.on('pageerror', lambda e: errs2.append(str(e))); pg.clock.install(time=MARCH.replace(tzinfo=datetime.timezone.utc))
        rec = install(c, me_email='nate@example.test'); rec.shift = MARCH.replace(tzinfo=datetime.timezone.utc).timestamp() - time.time()
        d = rec.data; A = {a['initials']: a for a in d['advocates']}; me = rec.me['id']
        bills = [b for b in d['bills'] if b.get('tracked') and b['bill_number'].startswith('HB') and b.get('nickname') and b.get('stage') not in ('dead', 'vetoed', 'enacted', 'governor', 'conference')]
        b = bills[0]; b['position'] = 'support'; mon = bills[1]; mon['position'] = 'monitor'
        for x in (b, mon):
            d['bill_assignments'][:] = [a for a in d['bill_assignments'] if a['bill_id'] != x['id']] + [{'bill_id': x['id'], 'advocate_id': A['KR']['id']}]
            d['bill_issues'][:] = [r for r in d['bill_issues'] if r['bill_id'] != x['id']]
            d['hearings'].append({'id': f'00000000-0000-4000-8000-0000000{x["bill_number"][2:]:0>5}', 'bill_id': x['id'], 'committee': 'HLT', 'scheduled_at': ISO(MARCH + datetime.timedelta(days=1)), 'room': 'Conference Room 325', 'description': 'x', 'status': 'scheduled',
                'testimony_deadline': ISO(MARCH), 'notice_url': '', 'stream_url': None, 'stream_auto_url': None, 'notice_posted_at': ISO(MARCH), 'source': 'capitol'})
        issue = d['issues'][0]; issue['owner_id'] = A['LR']['id']; issue['archived_at'] = None; d['bill_issues'].append({'bill_id': b['id'], 'issue_id': issue['id']})
        d.setdefault('bill_follows', []).append({'bill_id': b['id'], 'advocate_id': A['SY']['id']}); d.setdefault('bill_mutes', []).append({'bill_id': b['id'], 'advocate_id': A['SY']['id'], 'unmuted_at': None})
        d.setdefault('bill_messages', [])[:] = [m for m in d.get('bill_messages', []) if m['bill_id'] not in (b['id'], mon['id'])]
        for a in d['advocates']: a['prefs'] = {}; a['slack_dm'] = True
        pg.route('**/nextup/soon.js', lambda r: r.fulfill(content_type='text/javascript', body='export const soon = { path: true, order: true, since: true, hearing: true };'))
        pg.goto(BASE + '/nextup.html'); pg.wait_for_function(READY, timeout=60000); pg.wait_for_timeout(1500)
        N = lambda x: x['bill_number'][:2] + ' ' + x['bill_number'][2:]; n, m = N(b), N(mon)
        def openh(x):
            pg.evaluate("n => window.__nextup.APP.verbs.athearing(window.__nextup.M.hearingsOf(n)[0].id)", x); pg.wait_for_timeout(800)
        def line(): return ' '.join(pg.inner_text(f'#v-hearing .hd-bill[data-bill="{cur}"] .p-reach').split())
        def btn(): return pg.locator(f'#v-hearing .hd-bill[data-bill="{cur}"] [data-do=heardsave]').inner_text().strip()
        def box(t): pg.locator(f'#v-hearing .hd-bill[data-bill="{cur}"] textarea').fill(t); pg.wait_for_timeout(200)
        def alerts(ini, on):
            pg.evaluate("a => { const {M,APP}=window.__nextup; return import('/staff6/data.js').then(x => { x.S.advocates.find(v=>v.initials===a[0]).prefs = a[1] ? {} : {workflow:{chat:false}}; APP.draw() }) }", [ini, on]); pg.wait_for_timeout(400)
        cur = n; openh(n)
        l = line(); ok('to Kris and Lauren' in l or 'to Lauren and Kris' in l, f'{w}: lead with alerts on and the issue owner are the ones told', l); ok('Kris' in l and 'Lauren' in l and btn() in ('Save and tell Kris and Lauren', 'Save and tell Lauren and Kris'), f'{w}: the button names the same two', (l, btn()))
        MUTED = 'Somebody who muted this bill gets it only if you name them.'; ok(MUTED in l and 'Saya' not in l and 'Saya' not in btn(), f'{w}: a follower who muted the bill is left out, and it is said without their name', (l, btn()))
        box('@Saya'); ok('Saya' in btn() or '3 people' in btn(), f'{w}: named, they get it all the same', btn()); ok('muted' not in line(), f'{w}: and nothing says anybody is left out', line()); box('')
        alerts('KR', False); l = line(); ok('Kris has alerts for messages off.' in l and 'to Kris' not in l and btn() == 'Save and tell Lauren', f'{w}: lead with alerts off is left out, and it is said', (l, btn()))
        shot(pg, f'{w}-alerts-off')
        pg.evaluate("() => import('/staff6/data.js').then(x => { x.S.advocates.find(v=>v.initials==='KR').prefs = {route:{chat:[]}}; window.__nextup.APP.draw() })"); pg.wait_for_timeout(400)
        ok('Kris has alerts for messages off.' in line(), f'{w}: the newer setting turns them off too', line())
        box('Full room. @Kris'); ok('Kris has alerts for messages off.' in line() and 'Kris' not in btn(), f'{w}: a name typed whose alerts are off is not promised', (line(), btn()))
        pg.locator(f'#v-hearing .hd-bill[data-bill="{n}"] [data-do=heardsave]').click(); pg.wait_for_timeout(1500); s = text(pg, 'body')
        ok(f'Saved on {n}. Told ' in s and 'Kris has alerts for messages off.' in s and 'Told Kris' not in s, f'{w}: the bar after saving says who was told and who was not', s[-260:])
        ok(MUTED in s and not re.search(r'Saya[^.]{0,40}muted|Told [^.]*Saya', s), f'{w}: the bar never names who muted it', s[-320:])
        alerts('KR', True)
        cur = m; openh(m)
        if pg.locator(f'#v-hearing .hd-bill[data-bill="{m}"]').count() == 0:
            pg.evaluate("n => window.__nextup.APP.leaf('told', n)", m); pg.wait_for_timeout(700); SAY, SEND = '#leaf .p-say .p-reach', '#leaf .p-say textarea'
        rl = lambda: ' '.join(pg.inner_text(SAY).split())
        ok('We only monitor this bill, so nobody is told unless you name them with @.' == rl(), f'{w}: monitored bill, no name: nobody', rl())
        pg.locator(SEND).fill('@Kris look'); pg.wait_for_timeout(200); ok('to Kris' in rl() and 'Lauren' not in rl(), f'{w}: monitored bill with a name: that person only', rl())
        pg.locator(SEND).fill('look'); pg.wait_for_timeout(200); ok('nobody is told' in rl(), f'{w}: a name taken out again is gone from the line', rl()); shot(pg, f'{w}-monitor-box')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300); pg.evaluate("n => window.__nextup.APP.leaf('told', n)", n); pg.wait_for_timeout(700)
        ok('Kris' in rl() and 'Lauren' in rl() and MUTED in rl() and 'Saya' not in rl(), f'{w}: the message box on the bill says the same people, and never who muted it', rl()); shot(pg, f'{w}-bill-box')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        pg.evaluate("n => import('/staff6/data.js').then(x => { const {M,APP}=window.__nextup, b=M.bill(n); b.leads=[]; b.followers=[]; x.S.billIssues=[]; M.state().messages.length=0; APP.leaf('told', n) })", n); pg.wait_for_timeout(700)
        ok(rl() == 'Nobody else gets this yet. Name someone with @ and it goes to them by Slack or email.', f'{w}: nobody', rl())
        ok(not errs2, f'{w}: no script error on the live path', errs2[:3]); c.close()
    ok(not errs, 'no script error', errs[:3]); br.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
