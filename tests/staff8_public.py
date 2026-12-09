# staff8 public mode (R-431, BUILD.md "PUBLIC"): the Public builder's own browser test.
# As NT, KR, JS, JM, KV and MR at 1440x900, 1280x800 and 390x844, on Public words (#/public), a bill's public words, two waiting changes
# (words, and a position), an issue's public page and a page that is not there: no page error, no console error, no request outside this
# server and Google Fonts, no sideways scroll, exactly one visible h1, at most one filled button in view, the mode mark with "Leave public
# mode" on every page, and at 390 every visible button and link in <main> at least 44px tall (inline links in running text left out).
# The minute's tick runs once on each page. Then what the pages do:
#   - the list's counts (Waiting for you, Bills to write, Your changes) match staff7's own Public words list for the same practice person
#   - the dock: on a phone the buttons alone (two rows at most) with the line above them; on a laptop one row with its line; a field
#     brought into view or being typed in with the keyboard up (a 390 x 460 view) stands clear of it (checker P1, 8 Dec)
#   - a writer (KR): typing shows in the picture at once; a short nickname and a missing talking point switch the button off and say why;
#     Send shows its toast and Undo takes it back; sent and left for 10 seconds it is held for an admin (the public site unchanged), with
#     Take back on the bill's page and on the list
#   - arriving from the ask step (?ask=1) folds the words and lands on the ask; staff7's own address (#/public/HB1518) opens the same page
#   - an admin (NT): Approve moves on to the next waiting change with a toast, and Undo comes back; Send back keeps its note through Undo;
#     approved and left for 10 seconds the words are on the public site and the list's numbers move; taking HIPHI's words down and Undo
#   - an admin's own position change: listed under Bills to write, published from position-<bill number> after 10 seconds
#   - anyone else on an admin's page is told calmly; an issue comes off the public site (and, missing its goal and talking points, cannot
#     go back on but by Undo); given them, it is published and taken back with Undo
#   - Back and Close, and "Leave public mode" goes back to the tracker page the person came from (else the page's own tracker place)
# R-431 fix round (the six reviewers): the mode strip is one slim line, pinned under the bar at every scroll position on a laptop and a
# phone, with "Leave public mode" as a link (STRUCT-2, CR-1, CR-5, STRUCT-7); Leave goes back to where public mode was entered, and so
# does Back after Approve (WALKA-5); the dock sits on paper at the foot (CR-9) and sets --dock-h, so the toast stands above it; staff8's
# day words (WALKL-2); "Approve two changes" and "Approve both" (WALKA-8); the topic with "and" (WALKA-9); the list's kicker labels (CR-7).
# Second pass (WALKA-9): every issue's public page, a new draft and a waiting topic change name the topic and the issue with "and".
# Last fix round (two cold reviewers): the hearing's deadline is said as the public's time, never "testimony due" (F9), on every page;
# on a phone a grey main button's reason is one small line under the docked buttons, and the dock is its usual size once it turns on (F10).
# Pictures of each page at 1440x900 and 390x844 go to shots-r431/public/.
#   python3 tests/staff8_public.py [base]        base defaults to http://127.0.0.1:8872
import os, sys
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
SHOTS = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots-r431', 'public'))
SHOOT = {'NT', 'KR'}
BILL = 'HB1518'                 # KR leads it; its words are written and not on the public site (practice copy)
WORDS_CHANGE = 'pc-seed-1'      # Kevin's change to HB 10's summary, waiting for an admin
POS_CHANGE = 'pc-seed-2'        # Kevin's change to HB 1075's position, waiting for an admin
ISSUE = '17191959-2852-4300-8a2d-4ed924eeed2e'   # an issue on the public site
PAGES = [('#/public', 'list'), (f'#/public/bill/{BILL}', 'bill'), (f'#/public/change/{WORDS_CHANGE}', 'change-words'),
         (f'#/public/change/{POS_CHANGE}', 'change-position'), (f'#/public/issue/{ISSUE}', 'issue'), ('#/public/change/none-such', 'gone')]

res = []
def ok(c, m):
    res.append(bool(c))
    print('PASS' if c else 'FAIL', m, flush=True)

FONTS = "Promise.all([document.fonts.load('600 28px Fraunces'), document.fonts.load('500 32px Fraunces'), document.fonts.load('400 17px \"Source Sans 3\"'), document.fonts.load('600 17px \"Source Sans 3\"'), document.fonts.load('700 17px \"Source Sans 3\"')])"
GO = """h => new Promise(done => { const fin = () => requestAnimationFrame(() => requestAnimationFrame(() => done(location.hash)));
  if ((location.hash || '#/') === h) { window.__staff8.draw(); fin(); } else { addEventListener('hashchange', fin, { once: true }); location.hash = h; } })"""
CHECK = """() => { const main = document.querySelector('main'), seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const inView = e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  const inline = a => a.tagName === 'A' && getComputedStyle(a).display === 'inline';
  const leave = document.querySelector('#pubLeave'), mode = document.querySelector('.pub-mode');
  return { side: document.documentElement.scrollWidth - innerWidth, h1: [...main.querySelectorAll('h1')].filter(seen).map(h => h.innerText.trim()),
    filled: [...document.querySelectorAll('.btn.filled')].filter(b => seen(b) && inView(b)).map(b => b.innerText.trim()),
    small: [...main.querySelectorAll('a, button')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.tagName) + ' "' + e.innerText.trim().slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)),
    mark: (document.querySelector('.pub-mode')?.innerText || '').replace(/\\s+/g, ' '), leave: leave ? leave.getAttribute('href') : null,
    leaveName: leave ? (leave.getAttribute('aria-label') || leave.innerText.trim()) : '', markH: Math.round(mode?.getBoundingClientRect().height || 0),
    markPos: mode ? getComputedStyle(mode).position : '', leaveSolid: leave ? (leave.classList.contains('btn') || getComputedStyle(leave).backgroundColor !== 'rgba(0, 0, 0, 0)') : true,
    back: !!main.querySelector('.backbar a[data-back]'), close: !!main.querySelector('.backbar button[data-back]'),
    text: main.innerText } }"""
TXT = "s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\\s+/g, ' ').trim() : null; }"
VIS = "s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }"
ROWS8 = "() => Object.fromEntries(['pubWaiting', 'pubToWrite', 'pubYours'].map(id => [id, document.querySelectorAll('#' + id + ' .pub-r').length]))"
ROWS7 = """() => { const o = { pubWaiting: 0, pubToWrite: 0, pubYours: 0 }, names = { 'Waiting for you': 'pubWaiting', 'Bills to write': 'pubToWrite', 'Your changes': 'pubYours' };
  document.querySelectorAll('#pubRoot .pl-sec').forEach(s => { const k = names[s.querySelector('h2').innerText.trim()]; if (k) o[k] = s.querySelectorAll('.pl-row').length; }); return o; }"""
TOAST = "() => { const t = document.querySelector('#toast'); return t && t.classList.contains('on') ? { msg: document.querySelector('#toastMsg').innerText.trim(), undo: !document.querySelector('#toastUndo').hidden } : null; }"
# the part of the dock that stays in view: the whole dock on a laptop, the buttons alone on a phone (its wrappers step aside there)
STUCK = "() => [document.querySelector('#pubDock'), document.querySelector('.pub-dock-b')].find(e => e && getComputedStyle(e).position === 'sticky' && getComputedStyle(e).display !== 'contents')"
DOCKM = """() => { const st = (%s)(), b = document.querySelector('.pub-dock-b'), l = document.querySelector('.pub-dock-line'); if (!st) return null; const r = st.getBoundingClientRect();
  return { h: Math.round(r.height), lineIn: st.contains(l), rows: new Set([...b.children].filter(e => e.getBoundingClientRect().height > 0).map(e => Math.round(e.getBoundingClientRect().top))).size }; }""" % STUCK
# text: the bottom of the box's words (inside its padding and border), where the last line being typed sits
CLEAR = """s => { const e = document.querySelector(s), st = (%s)(), r = e.getBoundingClientRect(), top = st.getBoundingClientRect().top, cs = getComputedStyle(e);
  return { top: Math.round(r.top), bottom: Math.round(r.bottom), text: Math.round(r.bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth)), dock: Math.round(top),
    clear: r.top >= (document.querySelector('.pub-mode')?.getBoundingClientRect().bottom || 0) - 0.5 && r.bottom <= top + 0.5, act: document.activeElement.id }; }""" % STUCK   # clear of the strip above and the dock below

def check(pg, errs, bad, tag, h, phone):
    pg.wait_for_timeout(120)
    c = pg.evaluate(CHECK)
    pg.evaluate('() => window.__staff8.tick()')   # the minute must not break the page or take what is on it away
    pg.wait_for_timeout(60)
    c2 = pg.evaluate(CHECK)
    probs = []
    if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
    if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
    if c['side'] > 0: probs.append(f"sideways scroll by {c['side']}px")
    if len(c['h1']) != 1: probs.append(f"{len(c['h1'])} visible h1 {c['h1']}")
    if c2['h1'] != c['h1']: probs.append(f"the minute changed the h1 {c2['h1']}")
    if len(c['filled']) > 1: probs.append(f"{len(c['filled'])} filled buttons in view {c['filled']}")
    if 'public mode' not in c['mark'].lower() or 'you are changing the public site' not in c['mark'].lower() or c['leaveName'] != 'Leave public mode': probs.append(f"no mode mark [{c['mark'][:60]}] [{c['leaveName']}]")
    if c['markH'] > 50 or c['markPos'] != 'sticky' or 'Leave public mode' not in c['mark']: probs.append(f"the strip is {c['markH']}px tall, {c['markPos']} [{c['mark'][:70]}]")
    if c['leaveSolid']: probs.append('Leave public mode is a solid button, not a link')
    if not c['leave'] or c['leave'].startswith('#/public'): probs.append(f"Leave public mode goes to {c['leave']}")
    if not (c['back'] and c['close']): probs.append('no Back or no Close')
    low = c['text'].lower()
    if 'vape' in low or 'vaping' in low: probs.append('says "vape"')
    if 'staff7' in low: probs.append('names staff7')
    if 'testimony due' in low or 'testimony was due' in low: probs.append('says "testimony due", the team\'s own time on Home (F9)')
    if phone and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
    ok(not probs, f"{tag} {h}" + (f" [{c['h1'][0][:60]}]" if len(c['h1']) == 1 else '') + (': ' + ' ;; '.join(probs) if probs else ''))
    del errs[:]; del bad[:]

def start(br, who, w=1440, hgt=900, h='', app='staff8'):
    ctx = br.new_context(viewport={'width': w, 'height': hgt}); errs = []; bad = []
    def block(route, bad=bad):
        u = route.request.url
        if 'fonts.g' in u: return route.continue_()
        bad.append(u); route.abort()
    ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], block)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e, errs=errs: errs.append('page error: ' + str(e)))
    pg.on('console', lambda m, errs=errs: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_FAILED' not in m.text else None)
    pg.goto(f'{BASE}/{app}.html?demo=1&as={who}{h}')
    pg.wait_for_selector('html[data-ready]', timeout=60000)
    if app == 'staff8': pg.evaluate(FONTS)
    pg.wait_for_timeout(250)
    return ctx, pg, errs, bad

def go(pg, h):
    pg.evaluate(GO, h); pg.wait_for_timeout(150)

def click_to(pg, sel):
    """click something that changes the address, and wait for the new page"""
    before = pg.evaluate('() => location.hash')
    pg.click(sel)
    pg.wait_for_function('h => location.hash !== h', arg=before, timeout=10000)
    pg.wait_for_timeout(250)
    return pg.evaluate('() => location.hash')

os.makedirs(SHOTS, exist_ok=True)
with sync_playwright() as p:
    br = p.chromium.launch()

    # ---------------------------------------------------------------- every page, every person, three sizes
    for w, hgt in SIZES:
        phone = w < 900
        for who in PEOPLE:
            tag = f'{w}x{hgt} {who}'
            try: ctx, pg, errs, bad = start(br, who, w, hgt)
            except Exception as e:
                ok(False, f'{tag}: the app did not start ({str(e)[:80]})'); continue
            shoot = who in SHOOT and (w, hgt) in [(1440, 900), (390, 844)]
            for h, name in PAGES:
                go(pg, h); check(pg, errs, bad, tag, h, phone)
                if shoot:
                    pg.evaluate(FONTS); pg.wait_for_timeout(120)
                    pg.screenshot(path=os.path.join(SHOTS, f'{w}-{who}-{name}.png'), full_page=False)
            ctx.close()

    # ---------------------------------------------------------------- the list's counts match staff7's
    for who in PEOPLE:
        ctx, pg, errs, bad = start(br, who, h='#/public')
        mine = pg.evaluate(ROWS8); ctx.close()
        try:
            ctx, pg, errs, bad = start(br, who, h='#/public', app='staff7'); pg.wait_for_selector('#pubRoot', timeout=20000)
            theirs = pg.evaluate(ROWS7); ctx.close()
        except Exception as e:
            theirs = {'error': str(e)[:80]}
        ok(mine == theirs, f'{who}: Public words rows match staff7 {mine}' + ('' if mine == theirs else f' against {theirs}'))

    # ---------------------------------------------------------------- the dock (checker P1, 8 Dec): on a phone the buttons alone, two rows at
    # most, with the line above them (design 5); on a laptop one row with its line. A field brought into view, and one being typed in with
    # the keyboard up (a 390 x 460 view, about what a phone shows above its keyboard), stands clear of the dock.
    for w, hgt, who, h, most in [(390, 844, 'KR', f'#/public/bill/{BILL}', 120), (320, 640, 'KR', f'#/public/bill/{BILL}', 120),
                                 (390, 844, 'NT', f'#/public/change/{WORDS_CHANGE}', 70), (1440, 900, 'KR', f'#/public/bill/{BILL}', 100)]:   # a laptop's dock: its card and the paper under it (CR-9)
        ctx, pg, errs, bad = start(br, who, w, hgt, h=h)
        d = pg.evaluate(DOCKM); phone = w < 900
        ok(d and d['h'] <= most and d['lineIn'] != phone and d['rows'] <= (2 if phone else 1),
           f"{w}x{hgt} {who} {h}: the dock is {d and d['h']}px, " + ('the buttons alone' if phone else 'one row with its line') + f' {d}')
        if phone:
            pg.evaluate('() => scrollTo(0, document.documentElement.scrollHeight)'); pg.wait_for_timeout(120)
            lb = pg.evaluate("() => { const l = document.querySelector('.pub-dock-line').getBoundingClientRect(), b = document.querySelector('.pub-dock-b').getBoundingClientRect(); return { line: Math.round(l.bottom), dock: Math.round(b.top), h: Math.round(l.height) }; }")
            ok(lb['h'] > 0 and lb['line'] <= lb['dock'], f'{w}x{hgt} {who}: at the end of the page the line sits just above the dock {lb}')
        ctx.close()
    for w in (390, 1440):
        ctx, pg, errs, bad = start(br, 'KR', w, 460, h=f'#/public/bill/{BILL}')
        for f in ['pNick', 'pSum', 'pPt0', 'pAsk', 'pUntil']:
            pg.evaluate('() => scrollTo(0, 0)'); pg.focus(f'#{f}'); pg.wait_for_timeout(100)
            c = pg.evaluate(CLEAR, f'#{f}')
            ok(c['clear'] and c['act'] == f, f'{w}x460 KR (the keyboard up): #{f} brought into view stands clear of the dock {c}')
        pg.focus('#pSum'); pg.evaluate("() => { const t = document.querySelector('#pSum'); t.setSelectionRange(t.value.length, t.value.length); }")
        pg.keyboard.type(' People leave with food help in place, and fewer go hungry in their first weeks home.'); pg.wait_for_timeout(600)
        c = pg.evaluate(CLEAR, '#pSum')
        ok(c['act'] == 'pSum' and 0 < c['text'] <= c['dock'], f'{w}x460 KR: typing at the end of the summary, the line being typed stays above the dock {c}')
        if w == 390: pg.screenshot(path=os.path.join(SHOTS, '390x460-KR-typing.png'))
        ok(not errs and not bad, f'{w}x460 KR: no error while typing {errs[:2]} {bad[:2]}')
        ctx.close()

    # ---------------------------------------------------------------- a writer (KR) writes, sends, takes back
    ctx, pg, errs, bad = start(br, 'KR', h=f'#/public/bill/{BILL}')
    ok('HB 1518' in pg.evaluate(TXT, '#pubH1') and 'SNAP' in pg.evaluate(TXT, '#pubH1'), f"KR bill: the h1 leads with our name and shows the number [{pg.evaluate(TXT, '#pubH1')}]")
    ok(pg.evaluate("() => document.querySelector('#pubLeave').getAttribute('href')") == f'#/bill/{BILL}', 'KR bill: Leave public mode goes to the bill\'s own page')
    ok("the Legislature's title only" in pg.evaluate(TXT, '#pubStatus'), f"KR bill: says what the public site shows now [{pg.evaluate(TXT, '#pubStatus')}]")
    ok(pg.evaluate(TXT, '#pubGo') == 'Send to Nate to publish' and pg.get_attribute('#pubGo', 'aria-disabled') == 'false', 'KR bill: the button is "Send to Nate to publish", on')
    ok('Nate approves before the public sees them' in pg.evaluate(TXT, '#pubLine'), f"KR bill: the line says what the press does [{pg.evaluate(TXT, '#pubLine')}]")
    ok('Not on the public site yet' in pg.evaluate(TXT, '#pubCard') and 'HIPHI supports this bill' in pg.evaluate(TXT, '#pubCard'), 'KR bill: the picture is tagged "Not on the public site yet" and shows the position')
    pg.fill('#pNick', 'Food help before release')
    ok('Food help before release' in pg.evaluate(TXT, '#pubCard') and pg.evaluate("() => document.activeElement.id") == 'pNick', 'KR bill: typing a nickname shows in the picture at once and the field keeps the focus')
    ok(pg.evaluate("() => document.querySelector('#pNick').classList.contains('pub-chg')"), 'KR bill: the changed field is marked')
    pg.evaluate('() => window.__staff8.tick()'); pg.wait_for_timeout(60)
    ok(pg.input_value('#pNick') == 'Food help before release', 'KR bill: the minute leaves what was typed alone')
    pg.fill('#pNick', 'Fo')
    ok(pg.evaluate(VIS, '#wNick') and pg.get_attribute('#pubGo', 'aria-disabled') == 'true' and 'at least 3 characters' in pg.evaluate(TXT, '#pubLine'), 'KR bill: a two-letter nickname switches the button off and says why')
    pg.fill('#pNick', 'Food help before release')
    pg.click('[data-rm="2"]'); pg.wait_for_timeout(120)
    ok('2 so far' in pg.evaluate(TXT, '#pubBarBox') and pg.get_attribute('#pubGo', 'aria-disabled') == 'true' and '1 thing still needed' in pg.evaluate(TXT, '#pubLine'), f"KR bill: with two talking points the bar says so and the button is off [{pg.evaluate(TXT, '#pubLine')}]")
    pg.click('#pubAddPt'); pg.wait_for_timeout(120)
    ok(pg.evaluate("() => document.activeElement.id") == 'pPt2', 'KR bill: Add a point opens a new box with the focus in it')
    pg.fill('#pPt2', 'People should not leave prison hungry.')
    ok(pg.get_attribute('#pubGo', 'aria-disabled') == 'false', 'KR bill: three talking points again and the button is on')
    pg.click('#pubGo'); pg.wait_for_timeout(200)
    t = pg.evaluate(TOAST)
    ok(t and t['msg'] == 'Sent to Nate. The public site has not changed.' and t['undo'], f'KR bill: Send shows its toast with Undo at once {t}')
    tb = pg.evaluate("() => ({ toast: Math.round(document.querySelector('#toast').getBoundingClientRect().bottom), dock: Math.round((%s)().getBoundingClientRect().top), dh: getComputedStyle(document.documentElement).getPropertyValue('--dock-h').trim() })" % STUCK)
    ok(tb['toast'] <= tb['dock'] and tb['dh'], f'KR bill: the toast stands above the dock (--dock-h set) {tb}')
    ok(pg.get_attribute('#pubGo', 'aria-disabled') == 'true', 'KR bill: the button is off while the 10 seconds run')
    pg.click('#toastUndo'); pg.wait_for_timeout(250)
    ok(pg.get_attribute('#pubGo', 'aria-disabled') == 'false' and not pg.evaluate(VIS, '#pubTake') and pg.input_value('#pNick') == 'Food help before release', 'KR bill: Undo takes the send back and keeps the words')
    pg.click('#pubGo'); pg.wait_for_timeout(10800)
    st = pg.evaluate(TXT, '#pubStatus')
    ok('Waiting on Nate to publish · sent today' in st and "the Legislature's title only" in st and pg.evaluate(VIS, '#pubTake'), f'KR bill: after 10 seconds the change is held for an admin (sent today, staff8\'s day words) and the public site is unchanged [{st}]')
    ok(not errs, f'KR bill: no error through the send {errs[:2]}'); del errs[:]
    go(pg, '#/public')
    rows = pg.evaluate(ROWS8)
    ok(rows['pubYours'] == 1 and rows['pubToWrite'] == 2 and 'Waiting on Nate to publish' in pg.evaluate(TXT, '#pubYours'), f'KR list: the sent bill is under Your changes, no longer under Bills to write {rows}')
    ok(pg.evaluate("() => document.querySelector('.backbar .back').innerText.trim()").startswith('Back to'), 'KR list: Back says where it goes')
    pg.click('#pubYours [data-take]'); pg.wait_for_timeout(300)
    t = pg.evaluate(TOAST); rows = pg.evaluate(ROWS8)
    ok(t and 'Taken back' in t['msg'] and rows['pubToWrite'] == 3, f'KR list: Take back says so and the bill is back under Bills to write {rows} {t}')
    h = click_to(pg, f'#pubToWrite a[href="#/public/bill/{BILL}"]')
    ok(h == f'#/public/bill/{BILL}' and pg.input_value('#pNick') == 'Food help before release', 'KR: the taken back words are kept on the bill\'s page')
    ok(pg.evaluate("() => document.querySelector('.backbar .back').innerText.trim()") == 'Back to Public words', 'KR bill: Back to Public words')
    pg.click('.backbar .back'); pg.wait_for_function("() => location.hash === '#/public'", timeout=10000)
    ok(True, 'KR bill: Back returns to the list')
    h = click_to(pg, f'#pubToWrite a[href="#/public/bill/{BILL}"]')
    pg.click('.backbar .xbtn'); pg.wait_for_function("() => location.hash === '#/public'", timeout=10000)
    ok(True, 'KR bill: Close returns to the list')
    ok(not errs and not bad, f'KR: no error and no outside request through the flow {errs[:2]} {bad[:2]}')
    ctx.close()

    # arriving from the ask step, staff7's own address, someone else's page; Leave goes back where KR came from
    ctx, pg, errs, bad = start(br, 'KR', h='#/')
    go(pg, f'#/public/bill/{BILL}?ask=1'); pg.wait_for_timeout(200)
    ok(pg.evaluate("() => document.querySelector('#pubLeave').getAttribute('href')") == '#/', 'KR bill from Home: Leave public mode goes back to Home')
    ok(not pg.evaluate(VIS, '#pubFields') and pg.evaluate("() => document.activeElement.id") == 'pAsk', 'KR bill ?ask=1: the words are folded and the ask has the focus')
    pg.click('#pubUnfold'); pg.wait_for_timeout(150)
    ok(pg.evaluate(VIS, '#pubFields') and pg.evaluate("() => document.activeElement.id") == 'pNick', 'KR bill ?ask=1: "Change them" opens the words')
    pg.fill('#pAsk', 'Tell the committee why this matters to you.')
    ok('HIPHI asks: Tell the committee' in pg.evaluate(TXT, '#pubCard'), 'KR bill: the ask shows in the picture as "HIPHI asks:"')
    go(pg, f'#/public/{BILL}')
    ok('HB 1518' in (pg.evaluate(TXT, '#pubH1') or ''), "staff7's own address for a bill's public words opens the same page")
    go(pg, '#/bills'); go(pg, '#/public')
    ok(pg.evaluate("() => document.querySelector('#pubLeave').getAttribute('href')") == '#/bills', 'KR list from Bills: Leave public mode goes back to Bills')
    h = click_to(pg, '#pubLeave')
    ok(h == '#/bills' and not pg.evaluate("() => !!document.querySelector('.pub-mode')"), f'KR: Leave public mode leaves it [{h}]')
    go(pg, f'#/public/change/{WORDS_CHANGE}')
    ok('Only an admin decides a public change.' in pg.evaluate(TXT, 'main') and not pg.evaluate(VIS, '#pcGo'), 'KR on a waiting change: told only an admin decides, with no button')
    go(pg, f'#/public/issue/{ISSUE}')
    ok('Only Nate publishes an issue.' in pg.evaluate(TXT, '#pubH1') and not pg.evaluate(VIS, '#piOff'), 'KR on an issue\'s public page: only Nate publishes')
    go(pg, '#/public/bill/HB10')
    ok(pg.evaluate("() => document.querySelector('#pNick').readOnly") and 'Kevin' in pg.evaluate(TXT, '#pubLine') and pg.get_attribute('#pubGo', 'aria-disabled') == 'true', f"KR on a bill with Kevin's change waiting: read only, and it says whose change waits [{pg.evaluate(TXT, '#pubLine')}]")
    ok(not errs, f'KR: no error on these pages {errs[:2]}')
    ctx.close()

    # ---------------------------------------------------------------- an admin (NT) approves, sends back, publishes, takes down
    ctx, pg, errs, bad = start(br, 'NT', h=f'#/public/change/{WORDS_CHANGE}')
    ok(pg.evaluate(TXT, '#pubH1') == 'Approve a public change' and 'HB 10' in pg.evaluate(TXT, '.pub-about'), 'NT change: "Approve a public change" and the bill by name and number')
    ok(pg.evaluate("() => !!document.querySelector('.pub-c.is-new ins')") and 'After you approve' in pg.evaluate(TXT, '#pubCard'), 'NT change: the new words are marked beside the public site\'s, and the picture is tagged "After you approve"')
    ok(pg.evaluate(TXT, '#pcGo') == 'Approve' and pg.evaluate(VIS, '#pcSendOpen'), 'NT change: Approve and Send back')
    h = click_to(pg, '#pcGo'); t = pg.evaluate(TOAST)
    ok(h == f'#/public/change/{POS_CHANGE}' and t and t['msg'] == 'Approved. On the public site in 10 seconds.' and t['undo'], f'NT change: Approve moves on to the next waiting change with its toast and Undo [{h}] {t}')
    ok('Position' in pg.evaluate(TXT, '.pub-pair') and 'Oppose' in pg.evaluate(TXT, '.pub-c.is-new') and 'The team already sees' in pg.evaluate(TXT, 'main'), 'NT position change: the position now and the change, and what the team already sees')
    pg.click('#toastUndo'); pg.wait_for_function("h => location.hash === h", arg=f'#/public/change/{WORDS_CHANGE}', timeout=10000); pg.wait_for_timeout(250)
    ok(pg.evaluate(TXT, '#pcGo') == 'Approve', 'NT change: Undo comes back to the change, still waiting')
    pg.click('#pcSendOpen'); pg.wait_for_timeout(150)
    ok(pg.evaluate("() => document.activeElement.id") == 'pcNote' and pg.evaluate(TXT, '#pcSendBack') == 'Send back' and 'Kevin hears it with your note' in pg.evaluate(TXT, 'main'), 'NT change: Send back opens the note, and says who hears it')
    pg.fill('#pcNote', 'Drop the last sentence.')
    h = click_to(pg, '#pcSendBack'); t = pg.evaluate(TOAST)
    ok(t and t['msg'] == 'Sent back.' and t['undo'], f'NT change: Send back shows its toast with Undo {t}')
    pg.click('#toastUndo'); pg.wait_for_function("h => location.hash === h", arg=f'#/public/change/{WORDS_CHANGE}', timeout=10000); pg.wait_for_timeout(250)
    ok(pg.evaluate(VIS, '#pcNote') and pg.input_value('#pcNote') == 'Drop the last sentence.', 'NT change: Undo comes back with the note still there')
    pg.click('#pcCancel'); pg.wait_for_timeout(150)
    ok(not pg.evaluate(VIS, '#pcNote') and pg.evaluate(VIS, '#pcGo'), 'NT change: Cancel closes the note')
    pg.click('.backbar .xbtn'); pg.wait_for_timeout(300)
    go(pg, f'#/public/change/{WORDS_CHANGE}')
    click_to(pg, '#pcGo'); pg.wait_for_timeout(10800)
    go(pg, '#/public')
    rows = pg.evaluate(ROWS8)
    pg.evaluate("() => { document.querySelector('#pubRecent').open = true; }")
    ok(rows['pubWaiting'] == 1 and 'Approved by Nate' in pg.evaluate(TXT, '#pubRecent'), f"NT list: after 10 seconds one change waits and the record says Approved by Nate {rows}")
    g = pg.evaluate("() => [...document.querySelectorAll('#pubRoot h2')].map(h => ({ t: h.innerText.replace(/\\s+/g, ' ').trim(), w: getComputedStyle(h).fontWeight, s: getComputedStyle(h).fontSize, u: getComputedStyle(h).textTransform }))")
    ok(g and all(x['w'] == '700' and x['s'] == '14px' and x['u'] == 'uppercase' for x in g) and any(' · 1' in x['t'] for x in g), f"NT list: the group labels are Issues' small-capital kickers with ' · N' (CR-7) {[x['t'] for x in g]}")
    go(pg, f'#/public/change/{WORDS_CHANGE}')
    ok(pg.evaluate(TXT, '#pubH1') == 'Already decided by Nate' and 'HB 10' in (pg.evaluate(TXT, '.pub-about') or ''), f"NT: a change already decided says so on its h1, the bill under it [{pg.evaluate(TXT, '#pubH1')}]")
    go(pg, '#/public')
    pg.evaluate("() => { document.querySelector('#pubRecent').open = true; }")
    h = click_to(pg, '#pubRecent a[href="#/public/bill/HB10"]')
    ok('Ask your legislators to take a stand.' in pg.input_value('#pSum') and "HIPHI's words" in pg.evaluate(TXT, '#pubStatus'), f"NT bill: the approved words are on the public site [{pg.evaluate(TXT, '#pubStatus')}]")
    ok(pg.evaluate(TXT, '#pubGo') == 'Publish to the public site' and pg.get_attribute('#pubGo', 'aria-disabled') == 'true' and 'Nothing new to publish' in pg.evaluate(TXT, '#pubLine'), 'NT bill: an admin\'s button is "Publish to the public site", off while nothing changed')
    pg.click('#pubDown'); pg.wait_for_timeout(250)
    t = pg.evaluate(TOAST)
    ok(t and "HIPHI's words are off the public site." == t['msg'] and t['undo'] and "the Legislature's title only" in pg.evaluate(TXT, '#pubStatus'), f"NT bill: Take HIPHI's words down is at once, with Undo {t}")
    pg.click('#toastUndo'); pg.wait_for_timeout(300)
    ok("HIPHI's words" in pg.evaluate(TXT, '#pubStatus') and pg.evaluate(VIS, '#pubDown'), 'NT bill: Undo puts the words back on the public site')
    ok(not errs and not bad, f'NT: no error and no outside request through the flow {errs[:2]} {bad[:2]}'); del errs[:]

    # an admin's own position change on a bill whose words are public: saved for the team on the bill page (the data layer's own call,
    # DB.updateBill, as staff7/bill_edit.js makes it), then listed under Bills to write and published from public mode
    pos = pg.evaluate("""async () => { const d = await import('./staff6/data.js'), w = await import('./staff7/public_data.js'), S = d.S;
      const b = S.bills.find(x => d.isLiveBill(x) && x.position === 'support' && x.public_position === 'support' && w.barMet(x) && !d.heldFor('bill', x.id) && !d.waitingPosition(x.id));
      if (!b) return null; await d.DB.updateBill(b.id, { position: 'strongly_support' });
      return { no: b.bill_number.replace(/\\s/g, ''), pub: b.public_position, team: b.position, pending: d.publicPositionPending(b) }; }""")
    ok(pos and pos['pub'] == 'support' and pos['team'] == 'strongly_support' and pos['pending'], f'NT: an admin\'s position change on a public bill is the team\'s only {pos}')
    if pos:
        go(pg, '#/public')
        href = f"#/public/change/position-{pos['no']}"
        ok(pg.evaluate("h => !!document.querySelector(`#pubToWrite a[href=\"${h}\"]`)", href), f'NT list: the own position is under Bills to write, opening {href}')
        h = click_to(pg, f'#pubToWrite a[href="{href}"]')
        ok(pg.evaluate(TXT, '#pubH1') == 'Publish a public change' and pg.evaluate(TXT, '#pcGo') == 'Publish to the public site' and not pg.evaluate(VIS, '#pcSendOpen')
           and 'You changed our position' in pg.evaluate(TXT, 'main'), f"NT position: \"Publish a public change\" with one button [{pg.evaluate(TXT, '#pubH1')}]")
        h = click_to(pg, '#pcGo'); t = pg.evaluate(TOAST)
        ok(t and t['msg'] == 'On the public site in 10 seconds.' and t['undo'], f'NT position: Publish toasts at once, with Undo, and moves on [{h}] {t}')
        pg.wait_for_timeout(10800)
        now = pg.evaluate("""async no => { const d = await import('./staff6/data.js'); const b = d.S.bills.find(x => x.bill_number.replace(/\\s/g, '') === no); return b.public_position; }""", pos['no'])
        ok(now == 'strongly_support', f'NT position: after 10 seconds the public site shows the new position [{now}]')
    ok(not errs and not bad, f'NT position: no error and no outside request {errs[:2]} {bad[:2]}'); del errs[:]

    # an issue: off the public site and back on
    go(pg, f'#/public/issue/{ISSUE}')
    ok('On the public site' in pg.evaluate(TXT, '#piStatus') and pg.evaluate(TXT, '#piOff') == 'Take it off the public site' and 'Follow this issue' in pg.evaluate(TXT, '#pubCard'), 'NT issue: on the public site, with its picture and "Take it off the public site"')
    k, bx, pv = pg.evaluate(TXT, '.pub-form .kick'), pg.evaluate(TXT, '.pub-box'), pg.evaluate(TXT, '.pub-pv-pos')
    ok('&' not in k + bx and ' AND ' in k.upper() and '&' in pv, f'NT issue: the topic says "and" where staff read it, the preview keeps the public site\'s spelling (WALKA-9) [{k}] [{pv}]')
    pg.click('#piOff'); pg.wait_for_timeout(300)
    t = pg.evaluate(TOAST)
    ok(t and t['msg'].endswith('is off the public site.') and t['undo'] and pg.evaluate(TXT, '#piGo') == 'Publish to the public site', f'NT issue: taken off at once, with Undo, and the button is now Publish {t}')
    ok(pg.get_attribute('#piGo', 'aria-disabled') == 'true' and 'It needs a goal and three talking points before it can be published.' in pg.evaluate(TXT, '#pubLine'),
       f"NT issue: off the site, it cannot go back on without a goal and three talking points, and says so [{pg.evaluate(TXT, '#pubLine')}]")
    pg.click('#toastUndo'); pg.wait_for_timeout(300)
    ok(pg.evaluate(VIS, '#piOff') and 'On the public site' in pg.evaluate(TXT, '#piStatus'), 'NT issue: Undo puts it back on the public site')
    # given a goal and three talking points (the issue page's own call, DB.updateIssue), it can be published again
    pg.evaluate("""async id => { const d = await import('./staff6/data.js');
      await d.DB.updateIssue(id, { goal: 'Keep rent within reach.', talking_points: ['Rent rose faster than pay.', 'A cap keeps families housed.', 'Other states cap rent.'] }); }""", ISSUE)
    go(pg, f'#/public/issue/{ISSUE}')
    pg.click('#piOff'); pg.wait_for_timeout(300)
    ok(pg.get_attribute('#piGo', 'aria-disabled') == 'false' and 'The public can find and follow it from then on.' in pg.evaluate(TXT, '#pubLine'), 'NT issue: complete and off the site, Publish is on')
    pg.click('#piGo'); pg.wait_for_timeout(300)
    t = pg.evaluate(TOAST)
    ok(t and t['msg'].startswith('Published. The public can find and follow') and t['undo'] and pg.evaluate(VIS, '#piOff'), f'NT issue: Publish is at once, with Undo {t}')
    pg.click('#toastUndo'); pg.wait_for_timeout(300)
    ok(pg.evaluate(VIS, '#piGo') and 'Not on the public site yet' in pg.evaluate(TXT, '#piStatus'), 'NT issue: Undo makes it a draft again')
    go(pg, '#/public')
    ok(pg.evaluate("() => document.querySelectorAll('#pubDrafts .pub-r').length") == 1 and 'Ready to publish' in pg.evaluate(TXT, '#pubDrafts'), 'NT list: the draft issue is listed as Ready to publish')
    h = click_to(pg, f'#pubDrafts a[href="#/public/issue/{ISSUE}"]')
    ok(h == f'#/public/issue/{ISSUE}' and pg.evaluate(VIS, '#piGo'), 'NT list: the draft opens its public-mode page')
    ok(not errs and not bad, f'NT issue: no error and no outside request {errs[:2]} {bad[:2]}')
    ctx.close()

    # ---------------------------------------------------------------- the R-431 fix round: the strip, the dock, the ways out
    STRIP = """() => { const m = document.querySelector('.pub-mode'), r = m.getBoundingClientRect(), above = ['#bar-slot .bar', '#band-slot .band'].map(s => document.querySelector(s))
        .filter(e => e && e.getBoundingClientRect().height > 0).reduce((a, e) => Math.max(a, e.getBoundingClientRect().bottom + scrollY), 0);
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)), h1 = document.querySelector('#pubH1');
      return { top: Math.round(r.top), h: Math.round(r.height), under: Math.round(above), onTop: m.contains(hit), y: Math.round(scrollY), h1: Math.round(h1.getBoundingClientRect().top + scrollY),
        text: m.innerText.replace(/\\s+/g, ' ').trim() }; }"""
    UNDER = """() => { const st = (%s)(), tb = document.querySelector('.tabbar'), tr = tb && tb.getBoundingClientRect(), floor = tr && tr.height > 0 ? tr.top : innerHeight;
      const card = st.id === 'pubDock' ? document.querySelector('.pub-dock-in') : st, c = card.getBoundingClientRect(), hit = document.elementFromPoint(Math.round(c.left + c.width / 2), Math.round((c.bottom + floor) / 2));
      return { gap: Math.round(floor - c.bottom), under: hit ? String(hit.className || hit.tagName) : '', paper: !!hit && st.contains(hit), stH: Math.round(st.getBoundingClientRect().height), stBottom: Math.round(st.getBoundingClientRect().bottom), floor: Math.round(floor),
        dh: getComputedStyle(document.documentElement).getPropertyValue('--dock-h').trim(), stuck: st.id === 'pubDock' ? 'dock' : 'buttons' }; }""" % STUCK
    for w, hgt in [(1440, 900), (390, 844)]:
        phone = w < 900
        ctx, pg, errs, bad = start(br, 'KR', w, hgt, h='#/bill/HB1562')
        go(pg, '#/public/bill/HB1562'); pg.wait_for_timeout(150)
        s0 = pg.evaluate(STRIP)
        ok(s0['top'] == s0['under'] and s0['h'] <= 50 and s0['onTop'] and ('Public mode: you are changing the public site' in s0['text'] if not phone else s0['text'].startswith('Public mode')) and 'Leave public mode' in s0['text']
           and (phone or s0['h1'] <= 250), f'{w}x{hgt} KR HB 1562: one slim strip right under the ' + ('band' if phone else 'bar') + f', the h1 under it (STRUCT-2, CR-1, CR-5) {s0}')
        if not phone: ok(pg.evaluate(TXT, '.pub-hear') == 'Hearing today 1:10 PM. The Capitol’s deadline passed Sun 1:10 PM; the public can still send testimony, marked late, until the hearing starts.',
                         f"KR HB 1562: today and the passed deadline in staff8's day words (WALKL-2), said as the public's time, never \"testimony due\" (F9) [{pg.evaluate(TXT, '.pub-hear')}]")
        pg.focus('#pAsk'); pg.evaluate("() => document.querySelector('#pAsk').scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(150)
        s1 = pg.evaluate(STRIP)
        pg.evaluate('() => scrollTo(0, 1e6)'); pg.wait_for_timeout(150)
        s2 = pg.evaluate(STRIP)
        ok(all(x['top'] == 0 and x['onTop'] and x['y'] > 300 for x in (s1, s2)), f'{w}x{hgt} KR HB 1562: typing the ask and at the end of the page the strip is pinned at the top, on top {s1} {s2}')
        pg.evaluate('() => scrollTo(0, 400)'); pg.wait_for_timeout(150)
        u = pg.evaluate(UNDER)
        ok(u['paper'] and u['gap'] > 0 and abs(int(float(u['dh'][:-2] or 0)) - (u['stH'] + (8 if phone else 0))) <= 1 and (phone or u['stBottom'] == u['floor']),
           f'{w}x{hgt} KR HB 1562: nothing shows through under the dock (CR-9), and --dock-h is its height {u}')
        h = click_to(pg, '#pubLeave')
        b = pg.evaluate("() => ({ back: window.__staff8.ctx.backHref(), dh: getComputedStyle(document.documentElement).getPropertyValue('--dock-h').trim(), mode: !!document.querySelector('.pub-mode') })")
        ok(h == '#/bill/HB1562' and not b['back'].startswith('#/public') and not b['dh'] and not b['mode'], f'{w}x{hgt} KR: Leave public mode goes back to the bill it was entered from; its Back does not lead into public mode, and --dock-h is gone [{h}] {b}')
        ok(not errs and not bad, f'{w}x{hgt} KR: no error on the strip and dock checks {errs[:2]} {bad[:2]}')
        ctx.close()
    # opened from an address, an issue's public page leaves for the issue's own page, in its place in the trail
    ctx, pg, errs, bad = start(br, 'NT', h=f'#/public/issue/{ISSUE}')
    ok(pg.evaluate("() => document.querySelector('#pubLeave').getAttribute('href')") == f'#/issue/{ISSUE}', 'NT issue opened from its address: Leave public mode goes to the issue\'s own page')
    h = click_to(pg, '#pubLeave')
    ok(h == f'#/issue/{ISSUE}' and not pg.evaluate("() => window.__staff8.ctx.backHref()").startswith('#/public'), f'NT: Leave lands on the issue, whose Back does not lead into public mode [{h}]')
    ctx.close()
    # STRUCT-7: More > Public words > a change, on a phone; Leave goes back to More
    ctx, pg, errs, bad = start(br, 'KR', 390, 844, h='#/')
    go(pg, '#/more'); go(pg, '#/public'); go(pg, f'#/public/change/{POS_CHANGE}')
    ok(pg.evaluate("() => document.querySelector('#pubLeave').getAttribute('href')") == '#/more' and pg.evaluate(TXT, '#pubLeave') == 'Leave public mode', 'KR 390 a change from More: "Leave public mode" in full, going back to More (STRUCT-7)')
    h = click_to(pg, '#pubLeave')
    ok(h == '#/more' and not pg.evaluate("() => window.__staff8.ctx.backHref()").startswith('#/public'), f'KR 390: Leave lands on More, whose Back does not lead into public mode [{h}]')
    ctx.close()
    # WALKA-5: Approve opens the next change in the decided one's place; Undo gives it back
    ctx, pg, errs, bad = start(br, 'NT', h='#/')
    go(pg, '#/public')
    ok('sent today' in (pg.evaluate(TXT, '#pubWaiting') or ''), f"NT list: the rows say the day in staff8's words (WALKL-2) [{(pg.evaluate(TXT, '#pubWaiting') or '')[:120]}]")
    go(pg, f'#/public/change/{POS_CHANGE}')
    h = click_to(pg, '#pcGo'); pg.wait_for_timeout(150)
    bk, lv = pg.evaluate("() => document.querySelector('.backbar .back').innerText.trim()"), pg.evaluate("() => document.querySelector('#pubLeave').getAttribute('href')")
    ok(h == f'#/public/change/{WORDS_CHANGE}' and bk == 'Back to Public words' and lv == '#/', f'NT: after Approve the next change says Back to Public words, and Leave goes Home (WALKA-5) [{h}] [{bk}] [{lv}]')
    pg.click('#toastUndo'); pg.wait_for_function("h => location.hash === h", arg=f'#/public/change/{POS_CHANGE}', timeout=10000); pg.wait_for_timeout(250)
    ok(pg.evaluate("() => document.querySelector('.backbar .back').innerText.trim()") == 'Back to Public words', 'NT: Undo gives the change its place back (Back to Public words)')
    ctx.close()
    # WALKA-8: Kevin's words and Nate's own position on one page
    ctx, pg, errs, bad = start(br, 'NT', h='#/')
    two = pg.evaluate("""async () => { const d = await import('./staff6/data.js'), b = d.S.bills.find(x => x.bill_number.replace(/\\s/g, '') === 'HB10');
      await d.DB.updateBill(b.id, { position: b.position === 'oppose' ? 'support' : 'oppose' }); return d.positionIsMine(b, d.S.me); }""")
    for hh in [f'#/public/change/{WORDS_CHANGE}', '#/public/change/position-HB10']:
        go(pg, hh)
        ok(two and pg.evaluate(TXT, '#pubH1') == 'Approve two changes' and pg.evaluate(TXT, '#pcGo') == 'Approve both' and len(pg.evaluate("() => [...document.querySelectorAll('.pub-part-h')]")) == 2,
           f"NT {hh}: two changes on one page say so on the h1 and the button (WALKA-8) [{pg.evaluate(TXT, '#pubH1')}] [{pg.evaluate(TXT, '#pcGo')}]")
    ok(not errs and not bad, f'NT: no error on the two-change page {errs[:2]} {bad[:2]}')
    ctx.close()
    # ---------------------------------------------------------------- R-431 last fix round (two cold reviewers)
    # F9: public mode says the hearing's deadline as the public's time ("The public can send testimony until ..."), never "testimony due",
    # which is the team's own earlier time on Home. F10: on a phone a grey main button's reason shows in the dock, one small line under the
    # buttons (the line at the foot steps out of sight; the button still names it with aria-describedby, and the copy is aria-hidden); the
    # dock stays near its earlier size and is that size again once the button turns on; on a laptop the line stays beside the button.
    F9 = 'Hearing Wed 1:00 PM. The public can send testimony until tomorrow 1:00 PM.'
    WHY = """() => { const b = document.querySelector('.pub-dock-b'), y = document.querySelector('.pub-dock-why'), g = document.querySelector('.pub-dock-b .btn.filled'), l = document.querySelector('.pub-dock-line'), st = (%s)();
      const seen = e => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 1;
      const btns = [...b.children].filter(e => e !== y && e.getBoundingClientRect().height > 0), low = Math.max(...btns.map(e => e.getBoundingClientRect().bottom));
      return { off: g ? g.getAttribute('aria-disabled') : null, desc: g ? g.getAttribute('aria-describedby') : null, why: seen(y) ? y.innerText.replace(/\\s+/g, ' ').trim() : '',
        whyIn: !!y && !!st && st.contains(y), under: seen(y) && y.getBoundingClientRect().top >= low - 0.5, hidden: y ? y.getAttribute('aria-hidden') : null,
        line: l.textContent.replace(/\\s+/g, ' ').trim(), lineSeen: seen(l), h: st ? Math.round(st.getBoundingClientRect().height) : 0,
        inView: !!st && st.getBoundingClientRect().top >= 0 && st.getBoundingClientRect().bottom <= innerHeight + 0.5 }; }""" % STUCK
    # on: the dock's usual height once a change turns the button on, with Discard changes beside it (two rows at 390; at 320 "Discard changes"
    # and "See the preview" need about 291px side by side in a 266px dock, so they take a row each, as they did before this round)
    for w, hgt, most, on in [(390, 844, 114, 120), (320, 640, 160, 170), (1440, 900, 100, None)]:
        phone = w < 900
        ctx, pg, errs, bad = start(br, 'KR', w, hgt, h='#/public/bill/HB1591')
        hear = pg.evaluate(TXT, '.pub-hear')
        ok(hear == F9 and 'testimony due' not in pg.evaluate(TXT, 'main').lower(), f'{w}x{hgt} KR HB 1591: the deadline is the public\'s, said as theirs (F9) [{hear}]')
        y = pg.evaluate(WHY)
        if phone:
            ok(y['off'] == 'true' and y['desc'] == 'pubLine' and y['why'] == y['line'] and 'Change anything to send it to Nate' in y['why'] and y['whyIn'] and y['under'] and y['hidden'] == 'true'
               and not y['lineSeen'] and y['h'] <= most and y['inView'], f'{w}x{hgt} KR HB 1591: the grey button\'s reason is one small line under it in the dock, the button still described by the line, the dock {y["h"]}px (F10) {y}')
            if w == 390: pg.screenshot(path=os.path.join(SHOTS, '390-KR-grey-button-reason.png'))
            pg.focus('#pSum'); pg.evaluate("() => { const t = document.querySelector('#pSum'); t.setSelectionRange(t.value.length, t.value.length); }")
            pg.keyboard.type(' More.'); pg.wait_for_timeout(250)
            y2 = pg.evaluate(WHY)
            ok(y2['off'] == 'false' and not y2['why'] and y2['hidden'] is None and y2['h'] <= on and 'Sending: the summary' in y2['line'] and pg.evaluate("() => document.activeElement.id") == 'pSum',
               f'{w}x{hgt} KR HB 1591: changed, the button is on, the reason under it is gone and the dock is its usual size again (F10) {y2}')
            pg.evaluate('() => scrollTo(0, 1e6)'); pg.wait_for_timeout(150)
            ok(pg.evaluate(WHY)['lineSeen'], f'{w}x{hgt} KR HB 1591: with the button on, the line at the foot shows again')
        else:
            ok(y['off'] == 'true' and not y['why'] and y['lineSeen'] and y['h'] <= most and 'Change anything to send it to Nate' in y['line'], f'{w}x{hgt} KR HB 1591: on a laptop the reason is the line beside the button, not said twice (F10) {y}')
        ok(not errs and not bad, f'{w}x{hgt} KR HB 1591: no error {errs[:2]} {bad[:2]}')
        ctx.close()
    # the button off while writing (a side bill one talking point short): the reason docked, a field brought into view with the keyboard up
    # (390 x 460) still stands clear of the taller dock, the line being typed stays above it, and a toast stands above it (--dock-h)
    ctx, pg, errs, bad = start(br, 'KR', 390, 460, h=f'#/public/bill/{BILL}')
    pg.click('[data-rm="2"]'); pg.wait_for_timeout(200)
    y = pg.evaluate(WHY)
    ok(y['off'] == 'true' and y['why'] == '1 thing still needed' and y['under'], f'390x460 KR: a talking point short, the button is off and the dock says why under it (F10) {y}')
    for f in ['pNick', 'pSum', 'pPt0', 'pPt1', 'pAsk', 'pUntil']:
        pg.evaluate('() => scrollTo(0, 0)'); pg.focus(f'#{f}'); pg.wait_for_timeout(100)
        c = pg.evaluate(CLEAR, f'#{f}')
        ok(c['clear'] and c['act'] == f, f'390x460 KR (the keyboard up, the reason docked): #{f} brought into view stands clear of the dock {c}')
    pg.focus('#pPt1'); pg.evaluate("() => { const t = document.querySelector('#pPt1'); t.setSelectionRange(t.value.length, t.value.length); }")
    pg.keyboard.type(' And people leave with food help in place, so fewer go hungry in their first weeks home.'); pg.wait_for_timeout(500)
    c = pg.evaluate(CLEAR, '#pPt1')
    ok(c['act'] == 'pPt1' and 0 < c['text'] <= c['dock'], f'390x460 KR (the reason docked): the line being typed stays above the dock {c}')
    pg.screenshot(path=os.path.join(SHOTS, '390x460-KR-typing-reason-docked.png'))
    pg.click('#pubSecond'); pg.wait_for_timeout(250)
    tb = pg.evaluate("() => ({ toast: Math.round(document.querySelector('#toast').getBoundingClientRect().bottom), dock: Math.round((%s)().getBoundingClientRect().top), dh: getComputedStyle(document.documentElement).getPropertyValue('--dock-h').trim(), on: document.querySelector('#toast').classList.contains('on') })" % STUCK)
    ok(tb['on'] and tb['toast'] <= tb['dock'], f'390x460 KR: Save for later\'s toast stands above the dock with its reason (--dock-h) {tb}')
    ok(not errs and not bad, f'390x460 KR: no error with the reason docked {errs[:2]} {bad[:2]}')
    ctx.close()
    # WALKA-9, second pass: the topic and the issue's name say "and" wherever staff read them in public mode, on every issue's public page,
    # a new draft (the reviewer's own steps) and a topic change waiting for an admin; only the preview keeps the public site's own "&"
    ctx, pg, errs, bad = start(br, 'NT', h='#/public')
    sw = pg.evaluate("""async () => { const d = await import('./staff6/data.js'), out = { n: 0, bad: [] };
      const t = s => (document.querySelector(s)?.innerText || '').replace(/\\s+/g, ' ').trim();
      for (const i of d.S.issues.filter(x => !x.archived_at)) {
        await new Promise(r => { addEventListener('hashchange', () => requestAnimationFrame(() => requestAnimationFrame(r)), { once: true }); location.hash = '#/public/issue/' + encodeURIComponent(i.id); });
        out.n++;
        const cat = (d.S.categories.find(c => c.key === i.category) || {}).name || '', said = cat.replace(/\\s&\\s/g, ' and ').toUpperCase();
        const k = t('.pub-form .kick'), h = t('#pubH1'), tp = t('.pub-box .pub-t'), pv = t('.pub-pv-pos');
        if (/&/.test(k + h + tp) || (said && !(k.toUpperCase().endsWith(' · ' + said) && tp.toUpperCase() === said)) || (cat.includes('&') && !pv.includes('&')))
          out.bad.push([i.id.slice(0, 8), k, h, tp, pv].join(' | '));
      } return out; }""")
    ok(sw['n'] > 50 and not sw['bad'], f"NT: all {sw['n']} issues' public pages say the topic with \"and\" in the kicker and the Topic line, and the preview keeps \"&\" (WALKA-9) {sw['bad'][:3]}")
    dr = pg.evaluate("""async () => { const d = await import('./staff6/data.js');
      const i = await d.DB.createIssue({ name: 'Food & water at school', description: 'Clean water and fresh food at every public school.', category: 'food' }); return i ? i.id : null; }""")
    go(pg, f'#/public/issue/{dr}')
    k, h1, tp, pv = (pg.evaluate(TXT, s) or '' for s in ['.pub-form .kick', '#pubH1', '.pub-box .pub-t', '.pub-pv-pos'])
    ok(bool(dr) and k.upper() == 'ISSUE · FOOD AND NUTRITION' and h1 == 'Food and water at school' and tp == 'Food and Nutrition' and '&' in pv,
       f'NT a new draft in Food: the kicker, the h1 and the Topic line say "and", and the preview keeps the site\'s "&" (WALKA-9) [{k}] [{h1}] [{tp}] [{pv}]')
    go(pg, '#/public')
    rows = pg.evaluate("id => [...document.querySelectorAll('main a:not([data-back])')].filter(a => (a.getAttribute('href') || '').endsWith(encodeURIComponent(id))).map(a => a.textContent.replace(/\\s+/g, ' ').trim())", dr)
    ok(rows and all('Food and water at school' in r and '&' not in r for r in rows), f'NT list: the new draft is named with "and" [{rows[:1]}]')
    ok(not errs and not bad, f'NT: no error on the issue sweep {errs[:2]} {bad[:2]}')
    ctx.close()
    # Kevin changes a published issue's topic; it waits for an admin, and Nate reads it as "Topic", by its name, never "Category" or its key
    ctx, pg, errs, bad = start(br, 'KV', h='#/')
    held = pg.evaluate("""async id => { const d = await import('./staff6/data.js'); await d.DB.updateIssue(id, { category: 'food' }); d.savePractice();
      const pc = (d.S.publicChanges || []).find(x => x.kind === 'issue' && x.target_id === id && x.status === 'waiting' && 'category' in (x.fields || {})); return pc ? pc.id : null; }""", ISSUE)
    pg.goto(f'{BASE}/staff8.html?demo=1&as=NT#/public'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(250)
    wt = pg.evaluate("() => (document.querySelector('#pubWaiting')?.textContent || '').replace(/\\s+/g, ' ')")
    ok(held and 'Topic' in wt and 'Category' not in wt, f'NT list: the waiting topic change is named "Topic" (WALKA-9) [{held}] [{wt[:200]}]')
    go(pg, f'#/public/change/{held}')
    tx = pg.evaluate("() => { const m = document.querySelector('main').cloneNode(true); m.querySelectorAll('#pubCard').forEach(e => e.remove()); return m.textContent.replace(/\\s+/g, ' '); }")
    ok(pg.evaluate(TXT, '#pubH1') == 'Approve a public change' and 'Topic' in tx and 'Category' not in tx and 'Family and Economic Security' in tx and 'Food and Nutrition' in tx and '&' not in tx
       and not pg.evaluate("() => !!document.querySelector('main .pub-pair del, main .pub-pair ins, main .pub-pair mark')"),
       f'NT the topic change: the card says "Topic" with both topics\' whole names, "and", no word marks (WALKA-9) [{tx[:400]}]')
    pg.screenshot(path=os.path.join(SHOTS, 'nt-1440-change-topic.png'))
    ok(not errs and not bad, f'NT: no error on the topic change {errs[:2]} {bad[:2]}')
    ctx.close()
    # R-431 re-score P7: the tick list of what a side bill needs names each thing and whether it is there for a screen reader ("A nickname,
    # done"), never "(done)" alone, as the letter's stepper names its stages; the tick is the only mark drawn
    for w, hgt in [(390, 844), (1440, 900)]:
        ctx, pg, errs, bad = start(br, 'NT', w, hgt, h='#/public/bill/SB3025')
        t = pg.evaluate("() => [...document.querySelectorAll('main .pub-ticks li')].map(li => [li.classList.contains('is-done'), li.textContent.replace(/\\s+/g, ' ').trim(), (li.querySelector('.vh') || {}).textContent || ''])")
        snap = pg.locator('main .pub-ticks').aria_snapshot() if t else ''
        ok(len(t) >= 3 and all(txt.endswith(', done' if dn else ', not yet') and vh == (', done' if dn else ', not yet') and len(txt) > len(vh) + 3 for dn, txt, vh in t) and '(done)' not in snap and '(not yet)' not in snap,
           f'P7 {w} NT SB 3025: each tick reads "<the thing>, done" or ", not yet" ({t}; {snap[:200]!r})')
        ok(not errs and not bad, f'P7 {w} NT: no errors {errs[:2]} {bad[:2]}')
        ctx.close()
    # Nate, 9 Dec: public mode needs "a more dramatic color change". On a public-mode page the strip is plum, the page behind the forms a plum
    # wash and a plum frame runs round the screen; fields stay white; leaving public mode gives the paper back with no frame
    PLUM = """() => { const cs = (e, p) => e ? getComputedStyle(e)[p] : null, f = getComputedStyle(document.body, '::after');
      return { strip: cs(document.querySelector('.pub-mode'), 'backgroundColor'), body: cs(document.body, 'backgroundColor'), frame: f.content !== 'none' && f.content !== 'normal' ? f.borderTopColor + ' ' + f.borderTopWidth : '',
        field: cs(document.querySelector('main textarea, main input[type=text]'), 'backgroundColor'), side: document.documentElement.scrollWidth - innerWidth }; }"""
    for w, hgt in [(390, 844), (1440, 900)]:
        ctx, pg, errs, bad = start(br, 'KR', w, hgt, h='#/public/bill/HB1562')
        r = pg.evaluate(PLUM)
        ok(r['strip'] == 'rgb(61, 26, 71)' and r['body'] == 'rgb(241, 228, 239)' and r['frame'].startswith('rgb(61, 26, 71) ' + ('4px' if w < 900 else '6px'))
           and r['field'] in (None, 'rgb(255, 253, 249)', 'rgb(255, 255, 255)') and r['side'] <= 0, f'PLUM {w} KR: public mode is plum, strip, wash and frame; fields stay white ({r})')
        pg.click('#pubLeave'); pg.wait_for_timeout(500); r2 = pg.evaluate(PLUM)
        ok(r2['strip'] is None and r2['body'] == 'rgb(245, 240, 230)' and not r2['frame'], f'PLUM {w} KR: leaving public mode gives the paper back, no frame ({r2})')
        ok(not errs and not bad, f'PLUM {w} KR: no errors {errs[:2]} {bad[:2]}')
        ctx.close()
    br.close()

print(f"\n{sum(res)} of {len(res)} checks passed")
sys.exit(0 if all(res) else 1)
