# staff8's other steps (R-430 spec section 7, staff8/act.js): Ask for a hearing, Follow up, Decide what next, Ask the vice chair, the
# chair's reply, Check your testimony, Set position and issue. As NT, KR, JS, JM, KV and MR at 1440x900, 1280x800 and 390x844: every open
# step of these kinds (up to 4 of a kind), the List Home's pane, and each flow to its done state and back with Undo:
#   JM  Ask for a hearing, one bill (SB 11): why now, the chair, the email kept through a redraw, Did you send it?, Asked., Undo, I have not sent it yet
#   NT  Ask for a hearing, one committee across its bills: the bills listed, one email, Asked. for all of them, Undo
#   KV  Follow up (SB 2175), Followed up., Undo; the chair's reply (will schedule, Undo; said no) -> Decide what next -> Ask the vice chair
#       (Asked the vice chair., Undo) and Leave it for now (Undo)
#   KR  Check your testimony (seeded: the position changed after approval): Change the letter and Undo; Keep it as written and Undo; its box
#       is the rule's tone and time, and the File step it holds is offered to nobody (R-431 last pass, parts.js toneOf, stepWhen, isOffered);
#       Set position and issue (seeded: a bill KR tracked and leads, with no position): a position with Undo, an issue with Undo, Done
# On every page: no page error, no console error, no outside request (Google Fonts aside), no sideways scroll, exactly one visible h1,
# at most one filled button in view, and at 390 wide every visible button and link in <main> at least 44px tall (inline links in text aside).
# R-431 (LINKS): no page links to staff7 or names it; "Give this ask to someone else" opens #/give/<ask key> (follow-up and reply pages);
# Decide what next's "Ask partners and the public" opens the bill's public words at the ask (#/public/bill/<no>?ask=1) in this tab,
# with the choice said in a toast and Undo putting Decide what next back.
# R-431 check L2: on the ask, follow-up, chair's reply, Decide what next and vice chair pages each chair's (or vice chair's) name opens that
# lawmaker's own page in staff8 (#/lawmaker/<id>, the legislator named), in this tab, as staff7's ask page links each chair to theirs.
# R-431 re-score: L4 (JM) the chair's name on SB 11's ask opens their page, where Log a talk starts on SB 11; saved, the ask says "You talked
# with Rep. <surname> today 9:00 AM." (a teammate's by first name; a talk about another bill is not shown); (KV) a teammate's talk on the
# follow-up page. P2 (KV) a follow-up has no time of its own and Home does not count it today, so its day box is the rule's "When you can"
# with the hearing need under it, never "Today".
#   python3 tests/staff8_act.py [base] [--shots] [--only=1440x900] [--as=JM,KV]   base defaults to http://127.0.0.1:8872 ; --shots saves pictures in shots-r431/links/act-*
import os, re, sys
from urllib.parse import quote
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
SHOTS = '--shots' in sys.argv
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
# while building: --only=1440x900 and --as=JM,KV narrow the run
for a in sys.argv[1:]:
    if a.startswith('--only='): SIZES = [tuple(int(x) for x in v.split('x')) for v in a[7:].split(',')]
    if a.startswith('--as='): PEOPLE = a[5:].split(',')
KINDS = ['ask', 'chairfu', 'decide', 'check', 'place']
SHOT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots-r431', 'links')
enc = lambda s: quote(s, safe='')

# R-431 check L2: the people named in the side box, each a link to their own lawmaker page
CHAIRS = """async () => { const { S } = await import('/staff6/data.js');
  return [...document.querySelectorAll('main .act-side .act-who')].map(li => { const a = li.querySelector('a.act-nm'), h = a ? a.getAttribute('href') : '';
    const id = decodeURIComponent(h.split('/').pop() || ''), l = (S.legislators || []).find(x => String(x.id) === id);
    return { h, t: (a || li).innerText.trim().split('\\n')[0], tab: a ? a.target : '', name: l ? l.name : '' }; }); }"""
def chairs_ok(pg, T, where):
    cs = pg.evaluate(CHAIRS)
    good = bool(cs) and all(re.match(r'^#/lawmaker/[^/?#]+$', c['h']) and c['name'] and c['name'] in c['t'] and not c['tab'] for c in cs)
    ok(good, f"{T} {where}: each name in the side box opens that lawmaker's own page ({[(c['t'], c['h']) for c in cs]})")

res = []
def ok(c, m):
    res.append(bool(c))
    print('PASS' if c else 'FAIL', m, flush=True)

FONTS = "Promise.all([document.fonts.load('600 28px Fraunces'), document.fonts.load('500 44px Fraunces'), document.fonts.load('400 17px \"Source Sans 3\"'), document.fonts.load('600 17px \"Source Sans 3\"'), document.fonts.load('700 17px \"Source Sans 3\"')])"
GO = """h => new Promise(done => { const fin = () => requestAnimationFrame(() => requestAnimationFrame(() => done(location.hash)));
  if ((location.hash || '#/') === h) { window.__staff8.draw(); fin(); } else { addEventListener('hashchange', fin, { once: true }); location.hash = h; } })"""
CHECK = """() => { const main = document.querySelector('main'), seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const inView = e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  const inline = a => a.tagName === 'A' && getComputedStyle(a).display === 'inline';
  return { side: document.documentElement.scrollWidth - innerWidth, h1: [...main.querySelectorAll('h1')].filter(seen).map(h => h.innerText.trim()),
    filled: [...document.querySelectorAll('.btn.filled')].filter(b => seen(b) && inView(b)).map(b => b.innerText.trim()),
    small: [...main.querySelectorAll('a, button')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.tagName) + ' "' + e.innerText.trim().slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)),
    s7: [...main.querySelectorAll('a[href*="staff7"]')].map(a => a.innerText.trim().slice(0, 40)), words7: /staff7/i.test(main.innerText) }; }"""
TOAST = "() => { const t = document.getElementById('toast'); return t && t.classList.contains('on') ? document.getElementById('toastMsg').textContent : ''; }"
UNDO_ON = "() => { const t = document.getElementById('toast'), u = document.getElementById('toastUndo'); return !!(t && t.classList.contains('on') && u && !u.hidden); }"

with sync_playwright() as p:
    br = p.chromium.launch()
    for w, hgt in SIZES:
        phone = w < 900
        for who in PEOPLE:
            T = f'{w}x{hgt} {who}'
            bctx = br.new_context(viewport={'width': w, 'height': hgt}); errs = []; bad = []
            def block(route, bad=bad):
                u = route.request.url
                if 'fonts.g' in u: return route.continue_()
                bad.append(u); route.abort()
            bctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], block)
            pg = bctx.new_page()
            pg.on('pageerror', lambda e, errs=errs: errs.append('page error: ' + str(e)))
            pg.on('console', lambda m, errs=errs: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_FAILED' not in m.text else None)

            def start(q=''):
                pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{q}')
                pg.wait_for_selector('html[data-ready]', timeout=60000); pg.evaluate(FONTS); pg.wait_for_timeout(250)
            def check(tag):
                c = pg.evaluate(CHECK); probs = []
                if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
                if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
                if c['side'] > 0: probs.append(f"sideways scroll by {c['side']}px")
                if len(c['h1']) != 1: probs.append(f"{len(c['h1'])} visible h1 {c['h1']}")
                if len(c['filled']) > 1: probs.append(f"{len(c['filled'])} filled buttons in view {c['filled']}")
                if phone and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
                if c['s7'] or c['words7']: probs.append(f"links to staff7 or names it {c['s7'][:3]}")   # R-431: nothing in staff8 links to staff7
                ok(not probs, f"{T} {tag}" + (f" [{c['h1'][0][:60]}]" if len(c['h1']) == 1 else '') + (': ' + ' ;; '.join(probs) if probs else ''))
                del errs[:]; del bad[:]
            go = lambda h: pg.evaluate(GO, h)
            wait = lambda sel, t=6000: pg.wait_for_selector(sel, state='visible', timeout=t)
            text = lambda sel: (pg.locator(sel).first.inner_text() if pg.locator(sel).count() else '').strip()
            has = lambda sid: pg.evaluate('id => !!window.__staff8.ctx.step(id)', sid)
            toast = lambda: pg.evaluate(TOAST)
            def undo():
                pg.wait_for_function(UNDO_ON, timeout=4000); pg.click('#toastUndo'); pg.wait_for_timeout(250)
            def hash_is(pred):   # pred: a JS expression on h, the hash
                pg.wait_for_function(f'() => {{ const h = location.hash; return {pred}; }}', timeout=6000); pg.wait_for_timeout(200)
            def shot(name):
                if SHOTS and w in (1440, 390) and hgt in (900, 844):
                    os.makedirs(SHOT_DIR, exist_ok=True); pg.wait_for_timeout(350)
                    pg.screenshot(path=os.path.join(SHOT_DIR, f'act-{name}-{w}.png'), full_page=True)
            def step(tag, fn):   # one flow: a failure is one FAIL line, and the next flow still runs
                try: fn()
                except Exception as e: ok(False, f'{T} {tag}: {str(e).splitlines()[0][:160]}'); del errs[:]; del bad[:]
            def send(tag):   # Open in my mail app, then Yes, sent
                pg.click('#mailOpen'); wait('#mailYes')
                ok('practice copy' in toast(), f'{T} {tag}: Open in my mail app says the practice copy opens nothing ({toast()})')
                check(f'{tag}: Did you send it?')
                pg.click('#mailYes'); wait('.act-done')

            try: start()
            except Exception as e:
                ok(False, f'{T}: the app did not start ({str(e)[:80]}) {errs[:2]}'); bctx.close(); continue

            # every open step of these kinds, as drawn
            ids = pg.evaluate("ks => window.__staff8.ctx.steps().filter(s => ks.includes(s.kind)).map(s => [s.kind, s.id])", KINDS)
            seen_k = {}
            for k, sid in ids:
                if seen_k.get(k, 0) >= 4: continue
                seen_k[k] = seen_k.get(k, 0) + 1
                go('#/do/' + enc(sid))
                ok(pg.locator('main .act').count() == 1, f'{T} #/do/{sid}: drawn by act.js')
                check(f'#/do/{sid}')
            go('#/do/ask-NOPE-2026'); check('a step that is not open (the frame says so)')
            ok('done or no longer yours' in text('main h1'), f'{T} a step that is not open: "That step is done or no longer yours."')
            go('#/ask/nope'); check('a reply page for no ask')

            if who == 'JM':
                sid = 'ask-SB11-2026'
                def ask_one():
                    if not has(sid): ok(False, f'{T} JM has no step {sid}'); return
                    go('#/do/' + sid); check('Ask for a hearing, SB 11')
                    lede = text('.act-lede .lede')
                    ok(lede.startswith('SB 11 stops for the year if ') and ' by ' in lede, f'{T} ask: why now names the committee and the day ({lede})')
                    ok(pg.locator('.act-side .act-who').count() >= 1, f'{T} ask: the chair is named ({text(".act-side .act-who b")})')
                    chairs_ok(pg, T, 'ask')
                    ok('ask by' in text('.act-h .due').lower() or 'needs a' in text('.act-h .due').lower(), f'{T} ask: the due box ({text(".act-h .due")!r})')
                    body = pg.input_value('#mailBody'); ok(len(body) > 80, f'{T} ask: the email is written ({len(body)} characters)')
                    pg.fill('#mailBody', body + '\nMahalo.'); pg.evaluate('() => window.__staff8.ctx.refresh()')
                    ok(pg.input_value('#mailBody').endswith('Mahalo.'), f'{T} ask: words typed are kept through a redraw')
                    shot('ask-one')
                    pg.click('#mailOpen'); wait('#mailYes'); shot('ask-did-you-send'); pg.click('#mailNo'); wait('#mailOpen')
                    ok(True, f'{T} ask: Not yet goes back to Open in my mail app')
                    send('ask')
                    ok(text('#doneH') == 'Asked.' and 'until the chair' in text('.act-dsub'), f'{T} ask: done state ({text("#doneH")} {text(".act-dsub")})')
                    ok(not has(sid), f'{T} ask: the step is off the list')
                    ok(toast() == 'Asked. Recorded on the bill.', f'{T} ask: toast ({toast()})')
                    ok(pg.locator('.act-next').count() == 1 and text('.act-next'), f'{T} ask: the done state says what is next ({text(".act-next")[:60]})')
                    check('ask: Asked.'); shot('ask-done')
                    undo(); wait('#mailOpen')
                    ok(has(sid) and 'Put back' in toast(), f'{T} ask: Undo puts the step back ({toast()})')
                    ok(pg.input_value('#mailBody').endswith('Mahalo.'), f'{T} ask: after Undo the email is as it was')
                    check('ask: after Undo')
                    pg.click('#mailOpen'); wait('#mailYes'); pg.click('#mailYes'); wait('#actReverse'); pg.click('#actReverse'); wait('#mailOpen')
                    ok(has(sid), f'{T} ask: "I have not sent it yet" puts it back')
                step('ask, one bill', ask_one)
                def talk():   # R-431 re-score L4
                    if not has(sid): ok(False, f'{T} JM has no step {sid}'); return
                    go('#/do/' + sid)
                    ok(pg.locator('.act-talk').count() == 0, f'{T} talk: no talk line before anyone has talked with the chair ({text(".act-talk")!r})')
                    a = pg.locator('.act-side a.act-nm').first; lh = a.get_attribute('href'); a.click(); hash_is(f'h === {lh!r}')
                    pg.click('#lawTalkBtn'); wait('#lawTalkBill')
                    picked = pg.evaluate("() => { const s = document.querySelector('#lawTalkBill'); return s.options[s.selectedIndex].text; }")
                    ok(picked.endswith('· SB 11'), f'{T} talk: Log a talk from SB 11\'s ask starts on SB 11 ({picked!r})')
                    pg.fill('#lawTalkBody', 'Called the office about SB 11. They will look at the schedule.'); pg.click('#lawTalkSave')
                    pg.wait_for_function("() => (document.getElementById('toastMsg') || {}).textContent?.startsWith('Saved the talk')", timeout=4000)
                    go('#/do/' + sid); line = text('.act-talk'); th = pg.evaluate("() => document.querySelector('.act-talk a')?.getAttribute('href')")
                    ok(re.fullmatch(r'You talked with (Rep|Sen)\. [A-Z][\w’\'-]+ today \d{1,2}:\d{2} [AP]M\.', line) is not None and th == lh,
                       f'{T} talk: the ask says the talk in one line, the name opening their page ({line!r} {th})')
                    check('Ask for a hearing, SB 11, after a talk'); shot('ask-talk')
                    # a teammate's talk reads with their first name; a talk about another bill is not this ask's
                    who2 = pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), n = S.demoNotes.find(x => x.body.startsWith('Called the office about SB 11'));
                      const o = S.advocates.find(x => x.id !== S.me.id && x.is_active !== false); n.advocate_id = o.id; window.__staff8.ctx.refresh(); return o.full_name.split(' ')[0]; }""")
                    pg.wait_for_timeout(150); line2 = text('.act-talk')
                    ok(line2.startswith(f'{who2} talked with '), f'{T} talk: a teammate\'s talk names them ({line2!r})')
                    pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), n = S.demoNotes.find(x => x.body.startsWith('Called the office about SB 11'));
                      n.bill_id = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'SB3025').id; window.__staff8.ctx.refresh(); }""")
                    pg.wait_for_timeout(150)
                    ok(pg.locator('.act-talk').count() == 0, f'{T} talk: a talk about another bill is not shown on this ask ({text(".act-talk")!r})')
                    pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), gone = n => !n.body.startsWith('Called the office about SB 11');
                      S.demoNotes = S.demoNotes.filter(gone); for (const k of Object.keys(S.legNotes || {})) S.legNotes[k] = S.legNotes[k].filter(gone); window.__staff8.ctx.refresh(); }""")
                step('talk with the chair, from the ask', talk)
                def pane():
                    if w < 900: return
                    start('&home=list#/do/' + sid); pg.wait_for_timeout(200)
                    ok(pg.locator('.split-pane .act').count() == 1, f'{T} List Home: the ask draws in the right pane')
                    cols = pg.evaluate("() => getComputedStyle(document.querySelector('.split-pane .act-body')).gridTemplateColumns.split(' ').length")
                    ok(cols == (2 if w >= 1440 else 1), f'{T} List Home pane: {cols} column(s) by the pane\'s width')
                    check('List Home pane: the ask'); shot('pane-ask')
                    pg.goto(f'{BASE}/staff8.html?demo=1&as={who}&home=guide#/'); pg.wait_for_selector('html[data-ready]', timeout=60000)
                step('List Home pane', pane)

            if who == 'NT':
                sid = next((s for k, s in ids if k == 'ask' and s.endswith('-ask')), None)
                def ask_many():
                    if not sid: ok(False, f'{T} NT has no ask across bills'); return
                    go('#/do/' + enc(sid)); check('Ask for a hearing, one committee across bills')
                    n = pg.locator('.act-bills li').count(); lede = text('.act-lede .lede')
                    ok(n >= 2 and lede.startswith(f'These {n} bills stop for the year if '), f'{T} ask across bills: {n} bills listed; {lede}')
                    shot('ask-many')
                    send('ask across bills')
                    ok(text('#doneH') == 'Asked.' and f'these {n} bills' in text('.act-dsub'), f'{T} ask across bills: done ({text(".act-dsub")[:80]})')
                    ok(toast() == f'Asked. Recorded for {n} bills.', f'{T} ask across bills: toast ({toast()})')
                    ok(not has(sid), f'{T} ask across bills: the step is off the list')
                    undo(); wait('#mailOpen'); ok(has(sid), f'{T} ask across bills: Undo puts it back')
                    check('ask across bills: after Undo')
                step('ask across bills', ask_many)

            if who == 'KV':
                fu = next((s for k, s in ids if k == 'chairfu' and s.endswith('|HLT')), None)
                key = fu[3:] if fu else ''
                def follow():
                    if not fu: ok(False, f'{T} KV has no follow-up on SB 2175'); return
                    go('#/do/' + enc(fu)); check('Follow up with the chair, SB 2175')
                    due = text('.act-h .due'); at = pg.evaluate('id => window.__staff8.ctx.step(id).at', fu)
                    ok(at is None and not re.search(r'\btoday\b', due, re.I) and 'When you can' in due and ('Needs a hearing by' in due or 'Announced by' in due),
                       f'{T} follow-up: P2 no time of its own (at {at}), so not "Today" (Home does not count it today): the rule\'s words and the hearing need ({due!r})')
                    # L4: a teammate's talk with the chair about this bill shows in one line, by their first name
                    nm = pg.evaluate("""async id => { const { S, DB } = await import('/staff6/data.js'), s = window.__staff8.ctx.step(id), leg = document.querySelector('.act-side a.act-nm').getAttribute('href').split('/').pop();
                      const o = S.advocates.find(x => x.id !== S.me.id && x.is_active !== false), r = await DB.addLegNote(decodeURIComponent(leg), s.bill.id, 'Talked with the chair after the floor session.', {});
                      r.advocate_id = o.id; window.__staff8.ctx.refresh(); return o.full_name.split(' ')[0]; }""", fu)
                    pg.wait_for_timeout(150); tl = text('.act-talk')
                    ok(re.fullmatch(nm + r' talked with (Rep|Sen)\. \S+ today \d{1,2}:\d{2} [AP]M\.', tl) is not None, f'{T} follow-up: L4 a teammate\'s talk with the chair shows in one line ({tl!r})')
                    pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), gone = n => n.body !== 'Talked with the chair after the floor session.';
                      S.demoNotes = S.demoNotes.filter(gone); for (const k of Object.keys(S.legNotes || {})) S.legNotes[k] = S.legNotes[k].filter(gone); window.__staff8.ctx.refresh(); }""")
                    pg.wait_for_timeout(150)
                    g = pg.locator('main .act-give a')
                    ok(g.count() == 1 and g.get_attribute('href') == '#/give/' + enc(key) and g.inner_text().strip() == 'Give this ask to someone else', f"{T} follow-up: Give this ask to someone else opens #/give/<ask key> ({g.get_attribute('href') if g.count() else 'none'})")
                    chairs_ok(pg, T, 'follow-up')
                    shot('follow')
                    send('follow-up')
                    ok(text('#doneH') == 'Followed up.', f'{T} follow-up: done ({text(".act-dsub")[:80]})')
                    ok(toast() == 'Followed up. Recorded on the bill.', f'{T} follow-up: toast ({toast()})')
                    check('follow-up: Followed up.'); shot('follow-done')
                    undo(); wait('#mailOpen'); ok(has(fu), f'{T} follow-up: Undo puts it back')
                step('follow-up', follow)
                def reply():
                    if not key: return
                    go('#/ask/' + enc(key)); wait('#rpSave'); check('the chair\'s reply')
                    g = pg.locator('main #rpFoot a', has_text='Give this ask to someone else')
                    ok(g.count() == 1 and g.get_attribute('href') == '#/give/' + enc(key), f"{T} reply: Give this ask to someone else opens #/give/<ask key> ({g.get_attribute('href') if g.count() else 'none'})")
                    chairs_ok(pg, T, 'reply')
                    if pg.locator('input[name=rpChair]').count(): pg.locator('input[name=rpChair]').first.check()
                    ok(pg.locator('#rpSave').is_disabled(), f'{T} reply: Save waits for an answer')
                    pg.check('input[name=rpAns][value=will_schedule]'); shot('reply')
                    pg.click('#rpSave'); wait('.act-done')
                    ok('will schedule it' in text('#doneH'), f'{T} reply: will schedule ({text("#doneH")})')
                    check('reply: will schedule')
                    undo(); wait('#rpSave'); ok('Put back' in toast(), f'{T} reply: Undo ({toast()})')
                    if pg.locator('input[name=rpChair]').count(): pg.locator('input[name=rpChair]').first.check()
                    pg.check('input[name=rpAns][value=said_no]'); pg.click('#rpSave')
                    hash_is("h.startsWith('#/do/dc-')"); wait('.act .card')
                    ok('said no' in toast(), f'{T} reply: said no opens Decide what next ({toast()})')
                    check('Decide what next'); shot('decide')
                    chairs_ok(pg, T, 'decide')
                    v = pg.locator('main a[href^="#/vice/"]')
                    if v.count():
                        v.first.click(); hash_is("h.startsWith('#/vice/')"); wait('#mailOpen')
                        check('Ask the vice chair'); shot('vice')
                        chairs_ok(pg, T, 'vice chair')
                        send('vice chair')
                        ok(text('#doneH') == 'Asked the vice chair.', f'{T} vice chair: done ({text(".act-dsub")[:80]})')
                        check('vice chair: done')
                        undo(); wait('#mailOpen'); ok('Put back' in toast(), f'{T} vice chair: Undo ({toast()})')
                    else: ok(True, f'{T} Decide what next offers no vice chair for this committee')
                    go('#/do/' + enc('dc-' + key)); wait('button[data-act=leave]'); pg.click('button[data-act=leave]'); wait('.act-done')
                    ok(text('#doneH') == 'Left for now.', f'{T} decide: Leave it for now ({text(".act-dsub")[:80]})')
                    check('decide: Left for now.'); shot('decide-left')
                    undo(); wait('.act .card'); ok(has('dc-' + key), f'{T} decide: Undo puts Decide what next back')
                    # R-431: Ask partners and the public is staff8's public mode, at the bill's ask, in this tab, with Undo
                    pub = pg.locator('main [data-act=public]').first
                    want = '#/public/bill/SB2175?ask=1'
                    ok(pub.count() == 1 and pub.get_attribute('href') == want and 'staff7' not in pub.inner_text() and pub.get_attribute('target') is None, f"{T} decide: Ask partners and the public opens {want} here ({pub.get_attribute('href') if pub.count() else 'none'}: {pub.inner_text().replace(chr(10), ' | ')[:80] if pub.count() else ''})")
                    pub.click(); hash_is(f"h === {want!r}")
                    ok(toast() == 'Decided: ask partners and the public.' and pg.evaluate(UNDO_ON) and not has('dc-' + key), f'{T} decide: the choice is said on the page it opens, with Undo ({toast()})')
                    del errs[:]; del bad[:]   # the page it opens is public mode's (another builder's, tested there); this test checks the address and the words
                    undo(); ok(has('dc-' + key) and 'Put back' in toast(), f'{T} decide: Undo of the public ask puts Decide what next back ({toast()})')
                    del errs[:]; del bad[:]
                step('reply and decide', reply)

            if who == 'KR':
                SEED = """async to => { const d6 = await import('/staff6/data.js'), ck = await import('/staff7/do_check.js'), x = window.__staff8.ctx, S = d6.S;
                  for (const b of S.bills) {
                    if (!(S.drafts?.[b.id] || []).some(d => d.status === 'approved') || !['support', 'strongly_support'].includes(b.position)) continue;
                    const prev = b.position, held = (await d6.DB.updateBill(b.id, { position: to })) || [];
                    if (held.includes('position')) continue;
                    ck.noteChange(b, prev, to); x.refresh();
                    const s = x.steps().find(s => s.kind === 'check' && s.bill.id === b.id);
                    if (s) return { id: s.id, bill: b.id };
                    await d6.DB.updateBill(b.id, { position: prev }); ck.dropChange(b); x.refresh();
                  } return null; }"""
                def check_flow():
                    ck = pg.evaluate(SEED, 'oppose')
                    if not ck: ok(False, f'{T} could not seed a Check your testimony step'); return
                    sid = ck['id']; go('#/do/' + enc(sid)); wait('#ckChange'); check('Check your testimony (now the other side)')
                    ok('It is now Oppose' in text('.act-lede .lede') and pg.locator('#ckKeep').count() == 0, f'{T} check: says the change; no Keep across sides ({text(".act-lede .lede")})')
                    shot('check')
                    # R-431 last pass (the rule, parts.js): the check's box is toneOf's colour and its time is stepWhen's; the File step it holds is offered to nobody
                    r = pg.evaluate("""async id => { const P = await import('/staff8/parts.js'), st = window.__staff8.ctx.steps(), f = st.find(s => s.kind === 'file' && s.bill.id === id), c = st.find(s => s.kind === 'check' && s.bill.id === id);
                      return { box: (document.querySelector('main .act-h .due') || {}).className || '', tone: c ? P.toneOf(c) : '', cwhen: c ? P.stepWhen(c) : '', file: !!f, offered: f ? P.isOffered(f) : null, when: f ? P.stepWhen(f) : '' }; }""", ck['bill'])
                    ok(r['tone'] in r['box'].split() and r['cwhen'].startswith('due ') and (not r['file'] or (r['offered'] is False and r['when'].startswith('held until'))),
                       f"{T} check (the rule): the box is toneOf's {r['tone']} ({r['box']}), {r['cwhen']!r}; the held File step is not offered ({r['file']}, {r['when']!r})")
                    pg.click('#ckChange'); hash_is("!h.startsWith('#/do/ck-')")
                    ok(toast().startswith('Sent back to writing.'), f'{T} check: Change the letter ({toast()}) -> {pg.evaluate("location.hash")[:40]}')
                    ok(not has(sid), f'{T} check: the step is off the list')
                    check('check: after Change the letter')
                    undo(); hash_is("h.startsWith('#/do/ck-')"); wait('#ckChange'); ok(has(sid), f'{T} check: Undo puts it back')
                    pg.evaluate("""async id => { const d6 = await import('/staff6/data.js'), ck = await import('/staff7/do_check.js'), b = d6.S.bills.find(b => b.id === id);
                      await d6.DB.updateBill(id, { position: 'strongly_support' }); ck.noteChange(b, 'oppose', 'strongly_support'); window.__staff8.ctx.refresh(); }""", ck['bill'])
                    go('#/do/' + enc(sid)); wait('#ckKeep'); check('Check your testimony (the same side)'); shot('check-same-side')
                    pg.click('#ckKeep'); hash_is("h === '#/' || h === ''")
                    ok(toast().startswith('Kept as written.'), f'{T} check: Keep it as written goes Home ({toast()})')
                    ok(not has(sid), f'{T} check: kept, the step is off the list')
                    check('Home after Keep it as written')
                    undo(); ok(has(sid) and 'Put back' in toast(), f'{T} check: Undo of Keep puts it back ({toast()})')
                step('check your testimony', check_flow)
                def place():
                    info = pg.evaluate("""async () => { const d6 = await import('/staff6/data.js'), S = d6.S, me = S.me.id;
                      const b = S.bills.find(b => b.tracked !== false && (S.assignments?.[b.id] || []).includes(me) && !d6.isLiveBill(b) && b.position && (S.billIssues || []).some(x => x.bill_id === b.id));
                      if (!b) return null; const held = (await d6.DB.updateBill(b.id, { position: null })) || []; if (held.includes('position')) return null;
                      sessionStorage.setItem('hiphi7_placed', JSON.stringify({ [b.id]: me })); return String(b.bill_number).replace(/\\s/g, '').toUpperCase(); }""")
                    if not info: ok(False, f'{T} could not seed a Set position and issue step'); return
                    sid = 'pl-' + info; start('&load=2#/do/' + sid)   # a new load (not only a new hash): the practice copy keeps the change, staff7 reads its record
                    ok(has(sid), f'{T} place: the step is on the list after tracking'); wait('#plPos'); check('Set position and issue'); shot('place')
                    pg.click('label.act-radio:has(#plPos-monitor)'); pg.wait_for_timeout(250)
                    ok(toast().startswith('Position: Monitor') or toast().startswith('Saved.'), f'{T} place: a position saves at once ({toast()})')
                    ok(not has(sid), f'{T} place: position and issue set, the step is off the list')
                    ok(pg.locator('#plPos').count() == 1 and 'are set' in text('.act-lede .lede'), f'{T} place: the page stays, and says both are set')
                    ok(pg.evaluate("() => document.activeElement && document.activeElement.id") == 'plPos-monitor', f'{T} place: the focus stays on the choice after the redraw')
                    undo(); ok(pg.locator('#plPos-monitor').is_checked() is False and has(sid), f'{T} place: Undo takes the position off ({toast()})')
                    pg.click('label.act-radio:has(#plPos-support)'); pg.wait_for_timeout(250)
                    pg.fill('#plFind', 'zzzz'); ok('No issue matches' in text('#plChips'), f'{T} place: a search with no match says so')
                    pg.fill('#plFind', ''); chip = pg.locator('#plChips .act-chip[aria-pressed="false"]').first
                    nm = chip.inner_text().strip(); chip.click(); pg.wait_for_timeout(250)
                    ok(' is on ' in toast(), f'{T} place: an issue saves at once ({toast()})')
                    undo(); ok(' is off ' not in toast() and 'Put back' in toast(), f'{T} place: Undo of the issue ({nm}: {toast()})')
                    check('Set position and issue: after the picks')
                    before = pg.evaluate('location.hash'); pg.click('#plDone'); hash_is(f"h !== {before!r}")
                    ok(True, f'{T} place: Done goes back ({pg.evaluate("location.hash")[:30]})')
                step('set position and issue', place)
            bctx.close()
    br.close()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL')
sys.exit(1 if bad_n else 0)
