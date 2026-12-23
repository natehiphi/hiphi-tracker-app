# staff8's bill page (R-430 spec sections 1 and 8): #/bill/<ref>, as six practice people at three sizes.
# Every page: no page error, no console error, no request outside this server and Google Fonts, no sideways scroll, one visible h1 that
# always holds the bill's number, at most one filled button on the whole page, Back top left and Close top right, at 390 wide every
# button and link at least 44px tall (inline links in running text left out), "and" never "&" in our words, never "vape".
# The Next box agrees with the person's own steps (its button opens #/do/<that step>; with none, "Nothing to do on it now."). Per page:
# a hearing this week with a letter (HB 1562, SB 3025), an ask at risk (SB 11), a stopped bill (HB 10), Monitor bills (SB 17 with a hearing,
# HB 1079 in conference), public words (HB 2300, HB 2121), an unknown number (HB 9999) and an untracked one (GM 1101).
# As KR at each size: Show all and its redraw, a team note added and undone, the Legislature's record loading, failing and Try again.
# The R-430 fix round: a coming hearing's row opens the hearing page and its letter's state opens the letter page (S8); the Google Doc is
# "Open the letter" (WALKH-4); the boxes' headings use --h3.
# Fix round 2, at 1440x900: the Next box gives the exact time left, as Home does (P3: KR's HB 2116 "Due today 4:00 PM · 6 hr 59 min left");
# who approves a letter is named as its letter page names them, the same people in the same order, the stand-ins in brackets (P2: MR on
# HB 1523, "approval from Kris or Nate (Jaylen or Jess can stand in)"; KR's HB 1562 once resubmitted on the practice copy, "Nate’s approval").
# Screenshots of each page as KR at 1440x900 and 390x844 go to shots-r430/bill/.
# R-431 (BILLS): nothing on the page opens staff7. An untracked bill offers Track here; What the public sees opens staff8's public mode
# (#/public/bill/<no>); and a second part at the end of this file, r431(), tries the page's new controls: Change position or lead (who may,
# open, pick, Save, Undo, the lead change on the admins' look-over, the record that makes Check your testimony follow), the bill's issues
# (a chip on and off, Undo, the search), Track on an untracked bill and its Undo, and Take it / Give to… on a bill with no lead.
# Pictures of those go to shots-r431/bills/.
# R-431 re-score P5 (KR): SB 3025's hearing line carries one quiet Write the public ask (#/public/bill/SB3025?ask=1), near the top on a phone;
# none on a Monitor bill or once an ask is up.
#   python3 tests/staff8_bill.py [base]      base defaults to http://127.0.0.1:8872
import os, sys, re
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
PAGES = ['HB1562', 'SB3025', 'SB11', 'HB10', 'SB17', 'HB1079', 'HB2300', 'HB2121', 'HB9999', 'GM1101']
SHOTS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'shots-r431', 'bills')
os.makedirs(SHOTS, exist_ok=True)

res = []
def ok(c, m):
    res.append(bool(c))
    print('PASS' if c else 'FAIL', m, flush=True)

FONTS = "Promise.all([document.fonts.load('600 28px Fraunces'), document.fonts.load('500 32px Fraunces'), document.fonts.load('400 17px \"Source Sans 3\"'), document.fonts.load('600 17px \"Source Sans 3\"'), document.fonts.load('700 17px \"Source Sans 3\"')])"
GO = """h => new Promise(done => { const fin = () => requestAnimationFrame(() => requestAnimationFrame(() => done(location.hash)));
  if ((location.hash || '#/') === h) { window.__staff8.draw(); fin(); } else { addEventListener('hashchange', fin, { once: true }); location.hash = h; } })"""
# the record lands a moment after the first draw and the page draws itself again: wait for that
SETTLED = "() => !document.querySelector('.bill8 .b8-skel')"
CHECK = """() => { const main = document.querySelector('main'), seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const inline = a => a.tagName === 'A' && getComputedStyle(a).display === 'inline';
  const txt = sel => [...main.querySelectorAll(sel)].map(e => e.innerText).join(' ');
  // our own words: everything but the Legislature's (the official title, what it does, the public card's title)
  const clone = main.cloneNode(true); clone.querySelectorAll('.bh-title, .b8-desc, .b8-pub.off, .msg p').forEach(e => e.remove());
  const bar = main.querySelector('.backbar'), back = bar && bar.querySelector('a.back'), x = bar && bar.querySelector('.xbtn');
  return { side: document.documentElement.scrollWidth - innerWidth, h1: [...main.querySelectorAll('h1')].filter(seen).map(h => h.innerText.trim()),
    filled: [...document.querySelectorAll('.btn.filled')].filter(seen).map(b => b.innerText.trim()),
    small: [...main.querySelectorAll('a, button')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.tagName) + ' "' + e.innerText.trim().slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)),
    back: !!back && /^Back to /.test(back.innerText.trim()) && back.getBoundingClientRect().left < innerWidth / 2, close: !!x && x.getBoundingClientRect().left > innerWidth / 2,
    amp: /&/.test(txt('.bill-where, .bill-hear, .bill-test, .bill-leg, .bill-notes .b8-s')), vape: /\\bvap(e|es|ing)\\b/i.test(clone.innerText), title: document.title }; }"""
# the Next box against the person's own steps on this bill
NEXT = """() => { const el = document.querySelector('.bill8[data-bill]'); if (!el) return null;
  const id = el.dataset.bill, on = s => String(s.bill?.id) === id || (s.bills || []).some(x => String(x.bill?.id) === id) || (s.members || []).some(x => String(x.bill?.id) === id);
  const mine = window.__staff8.ctx.steps().filter(on), box = el.querySelector('.bnext'), go = box && box.querySelector('.btn.filled');
  return { steps: mine.map(s => '#/do/' + encodeURIComponent(s.id)), href: go ? go.getAttribute('href') : null, label: go ? go.innerText.trim() : '', none: !!(box && box.classList.contains('none')),
    words: box ? box.innerText.replace(/\\s+/g, ' ').trim() : '', tone: box ? [...box.classList].filter(c => c !== 'bnext').join(' ') : '', hot: !!(go && go.classList.contains('hot')) }; }"""
FACTS = """() => { const q = s => document.querySelector(s), t = s => ((q(s) || {}).innerText || '').replace(/\\u00a0/g, ' ');
  return { mark: (q('.bill-where .bx-top [data-mark]') || {}).dataset?.mark || '', l1: t('.bw-l1'), l2: [...document.querySelectorAll('.bw-l2')].map(e => e.innerText.replace(/\\u00a0/g, ' ')).join(' | '),
    now: document.querySelectorAll('.btrack .tk.now').length, x: document.querySelectorAll('.btrack .tk.x').length, stops: document.querySelectorAll('.btrack .tk').length,
    coming: [...document.querySelectorAll('.bill-hear .b8-hrow')].map(r => [(r.querySelector('a.b8-hl') || {}).getAttribute?.('href') || '', (r.querySelector('a.b8-hs') || {}).getAttribute?.('href') || '', r.innerText.replace(/\\s+/g, ' ').trim()]),
    docs: [...document.querySelectorAll('.bill-test a.b8-out')].map(a => a.innerText.trim()), boxH: [...document.querySelectorAll('.bill8 .bx-top .sec-h')].map(h => getComputedStyle(h).fontSize),
    test: t('.bill-test'), pub: t('.bill-pub'), pubHref: (q('.bill-pub .b8-go a') || {}).getAttribute?.('href') || '', leg: document.querySelectorAll('.bill-leg .b8-log > li').length,
    legShown: [...document.querySelectorAll('.bill-leg .b8-log > li')].filter(li => !li.hidden).length, notes: t('.bill-notes'), facts: !!q('#b8Facts'), h1: t('main h1') }; }"""

def check(pg, errs, bad, tag, h, phone):
    c = pg.evaluate(CHECK)
    probs = []
    if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
    if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
    if c['side'] > 0: probs.append(f"sideways scroll by {c['side']}px")
    if len(c['h1']) != 1: probs.append(f"{len(c['h1'])} visible h1 {c['h1']}")
    if len(c['filled']) > 1: probs.append(f"{len(c['filled'])} filled buttons {c['filled']}")
    if not c['back'] or not c['close']: probs.append('no Back top left or Close top right')
    if phone and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
    if c['amp']: probs.append('an "&" in our words')
    if c['vape']: probs.append('"vape" in our words')
    ok(not probs, f"{tag} {h}" + (f" [{c['h1'][0]}]" if len(c['h1']) == 1 else '') + (': ' + ' ;; '.join(probs) if probs else ''))
    del errs[:]; del bad[:]
    return c

def go(pg, h):
    pg.evaluate(GO, h)
    try: pg.wait_for_function(SETTLED, timeout=8000)
    except Exception: pass
    pg.wait_for_timeout(150)

# P2: on the letter page now open, who approves it ("Kris or Nate approves it (Jaylen or Jess can stand in)"); then the bill page's two lines
# (no step of mine: "The letter for the hearing … waits for <want>."; Our testimony: "Waiting for <want>") name the same people in that order
LETTER_SAYS = r"([A-Z][^()·.]*?) approves? it(?: \(([^)]*)\))?"
def approval_agrees(pg, tag, bill_h, want):
    said = pg.evaluate("() => [...document.querySelectorAll('main p, main li, main div')].map(e => e.innerText).filter(t => / approves? it/.test(t) && t.length < 200).pop() || ''")
    m = re.search(LETTER_SAYS, said); who_ = (m.group(1), m.group(2) or '') if m else ('', '')
    go(pg, bill_h)
    d = pg.evaluate("() => [...document.querySelectorAll('.bnext .bn-d')].map(e => e.innerText.replace(/\\u00a0/g, ' ')).join(' / ')")
    hold = pg.evaluate("() => [...document.querySelectorAll('.bill-test .b8-s')].map(e => e.innerText).filter(t => /approv/.test(t)).join(' / ')")
    same = bool(m) and who_[0].replace('You', 'you') in want and (who_[1] in want)
    ok(same and f'waits for {want}.' in d and f'Waiting for {want}' in hold, f'{tag} {bill_h}: who approves, as the letter page says it ({said[:70]!r}): {d[-90:]!r} · {hold!r}')

def number_of(ref):
    m = re.match(r'^([A-Z]+)(\d+)$', ref); return f'{m.group(1)} {m.group(2)}'

with sync_playwright() as p:
    br = p.chromium.launch()
    for w, hgt in SIZES:
        phone = w < 900
        for who in PEOPLE:
            tag = f'{w}x{hgt} {who}'
            ctx = br.new_context(viewport={'width': w, 'height': hgt}); errs = []; bad = []
            def block(route, bad=bad):
                u = route.request.url
                if 'fonts.g' in u: return route.continue_()
                bad.append(u); route.abort()
            ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], block)
            pg = ctx.new_page()
            pg.on('pageerror', lambda e, errs=errs: errs.append('page error: ' + str(e)))
            pg.on('console', lambda m, errs=errs: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_FAILED' not in m.text else None)
            pg.goto(f'{BASE}/staff8.html?demo=1&as={who}')
            try: pg.wait_for_selector('html[data-ready]', timeout=60000)
            except Exception as e:
                ok(False, f'{tag}: the app did not start ({str(e)[:80]}) {errs[:2]}'); ctx.close(); continue
            pg.evaluate(FONTS); pg.wait_for_timeout(300)

            for ref in PAGES:
                h = f'#/bill/{ref}'
                go(pg, h)
                c = check(pg, errs, bad, tag, h, phone)
                f = pg.evaluate(FACTS)
                if ref in ('HB9999', 'GM1101'):
                    if ref == 'HB9999':
                        ok(c['h1'] == ['We could not find that bill.'] and pg.locator('main a[href="#/search?q=HB9999"]').count() == 1, f'{tag} {h}: the calm "not found" page offers Search')
                    else:
                        ok(c['h1'] == ['GM 1101 is not one we track.'] and pg.locator('main #b8TrackGo.btn.filled', has_text='Track this bill').count() == 1 and pg.locator('main a[href*="staff7"]').count() == 0, f'{tag} {h}: an untracked bill offers Track this bill, here')
                else:
                    ok(number_of(ref) in f['h1'], f'{tag} {h}: the h1 holds the number ({f["h1"]!r})')
                    n = pg.evaluate(NEXT)
                    if n['steps']:
                        ok(n['href'] == n['steps'][0] and not n['none'], f'{tag} {h}: Next opens my step {n["steps"][0]} ("{n["label"]}", {n["tone"]})')
                    else:
                        ok(n['none'] and n['href'] is None and 'Nothing to do on it now.' in n['words'], f'{tag} {h}: no step of mine, so "Nothing to do on it now."')
                    ok(f['stops'] >= 2 and (f['now'] == 1 or f['x'] == 1), f'{tag} {h}: the track ({f["stops"]} stops, one marked now or stopped)')
                    ok(f['facts'] and f['leg'] >= 1 and f['legShown'] <= 5, f'{tag} {h}: the folded facts, and the Legislature\'s newest {f["legShown"]} of {f["leg"]}')
                    ok(f['pubHref'] == f'#/public/bill/{ref}' and pg.locator('.bill-pub .b8-go a', has_text='Change it in public mode').count() == 1 and pg.locator('main a[href*="staff7"]').count() == 0, f"{tag} {h}: What the public sees opens staff8's public mode ({f['pubHref']}), and nothing on the page opens staff7")
                    ok(all(d == 'Open the letter' for d in f['docs']) and f['boxH'] and all(x == '20px' for x in f['boxH']), f"{tag} {h}: the Doc is 'Open the letter' ({len(f['docs'])}), the boxes' headings at 20px (--h3)")
                # what each bill should say, whoever looks
                if ref == 'HB1562':
                    ok(f['mark'] == 'hearing' and 'hears it today at 1:10 PM' in f['l1'], f'{tag} {h}: a hearing today, said in Where it stands ({f["l1"]!r})')
                    ok(any(a.startswith('#/calendar/hearing/') and l.startswith('#/letter/') and ('Late' in t or 'Sent back' in t or 'Writing' in t) for a, l, t in f['coming']), f'{tag} {h}: the coming hearing opens the hearing page, its letter\'s state the letter page {f["coming"]}')
                if ref == 'HB1562' and who == 'KR':
                    hl = pg.locator('.bill-hear a.b8-hl').first; want = hl.get_attribute('href'); hl.click(); pg.wait_for_timeout(500)
                    ok(pg.evaluate("() => location.hash") == want and pg.locator('main h1').count() >= 1 and 'not find' not in pg.locator('main h1').first.inner_text(), f'{tag} {h}: the hearing row opens the hearing page ({want}, {pg.locator("main h1").first.inner_text()[:50]!r})')
                    go(pg, h)
                    n = pg.evaluate(NEXT)
                    ok(n['tone'] == 'amber' and 'Late, still accepted' in n['words'] and n['label'] == 'Resubmit testimony' and not n['hot'], f'{tag} {h}: KR\'s Next is amber, late but still accepted ({n["words"][:80]!r})')
                if ref == 'SB3025' and who == 'KR':
                    n = pg.evaluate(NEXT)
                    ok(n['tone'] == 'hot' and n['hot'] and n['label'] == 'File testimony', f'{tag} {h}: KR\'s Next is coral, due within hours ({n["words"][:60]!r})')
                if ref == 'SB11':
                    ok(f['mark'] == 'risk' and 'stops for the year if WAL/PBS does not hear it by' in f['l2'], f'{tag} {h}: at risk, with the date it must be heard by')
                if ref == 'SB11' and who == 'JM':
                    n = pg.evaluate(NEXT)
                    ok(n['label'] == 'Ask for a hearing' and 'to hear it by' in n['words'], f'{tag} {h}: JM\'s Next is the ask ({n["words"][:80]!r})')
                if ref == 'HB10':
                    ok(f['mark'] == 'stopped' and 'No hearing in House Health (HLT).' in f['l2'] and f['x'] == 1, f'{tag} {h}: stopped, "No hearing in House Health (HLT)."')
                if ref == 'SB17':
                    ok(any(a.startswith('#/calendar/hearing/') and not l and 'No letter' in t for a, l, t in f['coming']) and 'We monitor this bill' in f['test'], f'{tag} {h}: a Monitor bill\'s hearing opens the hearing, no letter planned')
                if ref == 'HB1079':
                    ok('in conference' in f['l1'] and 'We monitor this bill' in f['test'], f'{tag} {h}: a Monitor bill in conference')
                if ref in ('HB2300', 'HB2121'):
                    ok("Now on the public site: HIPHI's words" in f['pub'] and 'talking point' in f['pub'], f'{tag} {h}: the public words, read only')
                if who == 'KR' and w in (1440, 390) and hgt in (900, 844):
                    pg.screenshot(path=os.path.join(SHOTS, f'bill_{ref}_{who}_{w}.png'), full_page=True)

            # ---- the controls, as KR at each size ----
            if who == 'KR':
                go(pg, '#/bill/HB1562')
                ctl = pg.locator('.bill-leg [data-toggle]')
                ok(ctl.count() == 1 and ctl.get_attribute('aria-expanded') == 'false', f'{tag}: the Legislature\'s list has one Show all')
                ctl.click(); pg.wait_for_timeout(100)
                f = pg.evaluate(FACTS)
                ok(f['legShown'] == f['leg'] and pg.locator('.bill-leg [data-toggle]').get_attribute('aria-expanded') == 'true', f'{tag}: Show all shows all {f["leg"]} lines')
                pg.evaluate('() => window.__staff8.draw()'); pg.wait_for_timeout(150)
                f = pg.evaluate(FACTS)
                ok(f['legShown'] == f['leg'], f'{tag}: Show all stays open when the page draws again')
                pg.locator('.bill-leg [data-toggle]').click(); pg.wait_for_timeout(100)
                ok(pg.evaluate(FACTS)['legShown'] == 5, f'{tag}: Show fewer goes back to 5')

                # a team note, added and undone (practice memory)
                note = 'A practice note from the bill test'
                inp = pg.locator('#b8Note'); inp.fill(note)
                ok(pg.locator('.bill-notes [data-submit]').is_enabled(), f'{tag}: Add note is ready once something is typed')
                inp.press('Enter'); pg.wait_for_timeout(250)
                first = pg.locator('.bill-notes .b8-notes > li').first.inner_text()
                ok(note in first and pg.locator('#toast.on').count() == 1 and 'Note added.' in pg.locator('#toastMsg').inner_text(), f'{tag}: the note shows first, with a toast and Undo')
                ok(pg.locator('#b8Note').input_value() == '', f'{tag}: the field is empty again')
                pg.locator('#toastUndo').click(); pg.wait_for_timeout(300)
                ok(note not in pg.locator('.bill-notes').inner_text() and pg.locator('#toastMsg').inner_text().strip() == 'Put back.', f"{tag}: Undo takes the note away and says so ('Put back.', R-431 CODE-7)")
                check(pg, errs, bad, tag, '#/bill/HB1562 after the note', phone)

                # the record loading (a calm skeleton, no layout jump of the Legislature box), then failing, then Try again
                pg.evaluate("""async () => { const D = await import('/staff6/data.js'), X = await import('/staff7/bill_data.js'), M = await import('/staff6/model.js');
                  const b = M.billByRef('HB2121'); window.__b8 = { tl: D.DB.timeline, id: b.id }; X.cache.delete(b.id);
                  D.DB.timeline = () => new Promise(() => {}); }""")
                pg.evaluate(GO, '#/bill/HB2121'); pg.wait_for_timeout(200)
                skel = pg.evaluate("() => { const s = document.querySelector('.bill-leg .b8-skel'); return s ? { busy: s.getAttribute('aria-busy'), rows: s.querySelectorAll('li[aria-hidden]').length, h: Math.round(document.querySelector('.bill-leg').getBoundingClientRect().height) } : null; }")
                ok(skel and skel['busy'] == 'true' and skel['rows'] == 5, f'{tag}: while the record loads, five quiet rows ({skel})')
                if w == 1440: pg.screenshot(path=os.path.join(SHOTS, f'bill_loading_{who}_{w}.png'), full_page=True)
                if w == 390: pg.screenshot(path=os.path.join(SHOTS, f'bill_loading_{who}_{w}.png'), full_page=True)
                pg.evaluate("""async () => { const D = await import('/staff6/data.js'), X = await import('/staff7/bill_data.js');
                  X.cache.delete(window.__b8.id); D.DB.timeline = () => Promise.reject(new Error('practice failure')); window.__staff8.draw(); }""")
                try: pg.wait_for_selector('.bill-leg [data-retry]', timeout=5000)
                except Exception: pass
                ok(pg.locator('.bill-leg [data-retry]').count() == 1 and 'could not load' in pg.locator('.bill-leg').inner_text(), f'{tag}: a failed record says so calmly, with Try again')
                ok(pg.locator('.bill-notes .b8-notes > li, .bill-notes .b8-pin, .bill-notes .quietline').count() >= 1, f'{tag}: Team notes still show from memory')
                if w in (1440, 390): pg.screenshot(path=os.path.join(SHOTS, f'bill_failed_{who}_{w}.png'), full_page=True)
                pg.evaluate("async () => { const D = await import('/staff6/data.js'); D.DB.timeline = window.__b8.tl; }")
                pg.locator('.bill-leg [data-retry]').click()
                try: pg.wait_for_function("() => document.querySelectorAll('.bill-leg .b8-log:not(.b8-skel) > li').length > 0", timeout=8000)
                except Exception: pass
                ok(pg.locator('.bill-leg .b8-log:not(.b8-skel) > li').count() > 0, f'{tag}: Try again loads the record and the page draws itself again')
                check(pg, errs, bad, tag, '#/bill/HB2121 after Try again', phone)

            # ---- fix round 2 (P2, P3), once on a laptop ----
            if w == 1440 and who == 'KR':
                go(pg, '#/bill/HB2116'); n = pg.evaluate(NEXT); words = n['words'].replace(' ', ' ')
                ok('Due today 4:00 PM · 6 hr 59 min left' in words, f'{tag} #/bill/HB2116: the exact time left, as Home says it ({words[:70]!r})')
                go(pg, '#/bill/HB1562'); step = pg.evaluate(NEXT)['href']
                go(pg, step); pg.locator('.lt-foot .btn.filled, .lt-foot .btn.hot').first.click(); pg.wait_for_timeout(600)   # Resubmit, on the practice copy
                approval_agrees(pg, tag, '#/bill/HB1562', 'Nate’s approval (Jaylen or Jess can stand in)')
            if w == 1440 and who == 'MR':
                go(pg, '#/bill/HB1523')
                pg.evaluate(GO, pg.evaluate("() => document.querySelector('.bill-hear a.b8-hs[href^=\"#/letter/\"]').getAttribute('href')")); pg.wait_for_timeout(300)
                approval_agrees(pg, tag, '#/bill/HB1523', 'approval from Kris or Nate (Jaylen or Jess can stand in)')
            ctx.close()
    br.close()

# ---------------------------------------------------------------------------------- R-431: the page's own controls
STATE = """async no => { const D = await import('/staff6/data.js'), V = await import('/staff8/bill_view.js'), T = await import('/staff7/team_data.js'), K = await import('/staff7/do_check.js'), P = await import('/staff8/parts.js');
  const S = D.S, b = S.bills.find(x => x.bill_number === no && x.tracked !== false), me = window.__staff8.ctx.me; if (!b) return null;
  return { id: b.id, pos: b.position || '', label: P.posWords(b.position || ''), leads: [...(S.assignments[b.id] || [])], may: V.mayEdit(b, me), me: me.id, noLead: T.isNoLead(b),
    issues: (S.billIssues || []).filter(x => x.bill_id === b.id).map(x => String(x.issue_id)), recs: (S.leadChanges || []).filter(r => r.bill_id === b.id).length, holds: K.holdsOf(b).length,
    place: window.__staff8.ctx.steps().filter(s => s.kind === 'place' && s.bill && s.bill.id === b.id).map(s => s.id) }; }"""
TOAST = "() => { const t = document.querySelector('#toast.on'); return t ? { text: document.getElementById('toastMsg').textContent, undo: !document.getElementById('toastUndo').hidden } : { text: '', undo: false }; }"
# a bill whose approved letter would be held if its position crossed sides (found by trying it in memory and putting it straight back)
HOLD_BILL = """async () => { const D = await import('/staff6/data.js'), K = await import('/staff7/do_check.js'), S = D.S;
  for (const b of S.bills) { if (b.tracked === false || !['support', 'strongly_support', 'oppose', 'strongly_oppose'].includes(b.position) || !(S.drafts?.[b.id] || []).length || K.holdsOf(b).length) continue;
    const was = b.position, to = /support/.test(was) ? 'oppose' : 'support'; K.noteChange(b, was, to); b.position = to; const n = K.holdsOf(b).length; b.position = was; K.dropChange(b);
    if (n) return { no: b.bill_number, to }; }
  return null; }"""
NOLEAD = "async () => { const D = await import('/staff6/data.js'), T = await import('/staff7/team_data.js'); const b = D.S.bills.find(x => T.isNoLead(x)); return b ? { no: b.bill_number, id: b.id } : null; }"

def open_as(br, who, w, hgt):
    ctx = br.new_context(viewport={'width': w, 'height': hgt}); errs = []; bad = []
    def block(route, bad=bad):
        u = route.request.url
        if 'fonts.g' in u: return route.continue_()
        bad.append(u); route.abort()
    ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], block)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e, errs=errs: errs.append('page error: ' + str(e)))
    pg.on('console', lambda m, errs=errs: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_FAILED' not in m.text else None)
    pg.goto(f'{BASE}/staff8.html?demo=1&as={who}'); pg.wait_for_selector('html[data-ready]', timeout=60000)
    pg.evaluate(FONTS); pg.wait_for_timeout(300)
    return ctx, pg, errs, bad
def shot(pg, name, w):
    pg.screenshot(path=os.path.join(SHOTS, f'{name}_{w}.png'), full_page=True)
def undo(pg):
    pg.locator('#toastUndo').click(); pg.wait_for_timeout(450)

def edit_flow(pg, errs, bad, tag, w, phone):
    h = '#/bill/HB1562'; go(pg, h); st = pg.evaluate(STATE, 'HB1562')
    pg.locator('#b8EditGo').click(); pg.wait_for_timeout(200)
    f = pg.evaluate("() => ({ form: !!document.querySelector('#b8Edit'), dis: document.querySelector('#b8Save')?.disabled, exp: document.querySelector('#b8EditGo')?.getAttribute('aria-expanded'), inForm: !!document.activeElement.closest('#b8Edit'), labels: [...document.querySelectorAll('#b8Edit label')].length, radios: document.querySelectorAll('#b8Edit input[type=radio]').length })")
    ok(f['form'] and f['dis'] is True and f['exp'] == 'true' and f['inForm'] and f['radios'] == 8, f'{tag} {h}: step 1, Change position or lead opens the form in place (Save waits for a change, the focus is in the form) {f}')
    check(pg, errs, bad, tag, h + ' with the form open', phone)
    shot(pg, 'bill_edit_open_KR', w)
    new = 'oppose' if st['pos'] != 'oppose' else 'support'
    pg.locator(f'#b8p-{new}').check(); pg.wait_for_timeout(80)
    ok(pg.evaluate("() => document.querySelector('#b8Save').disabled") is False, f'{tag} {h}: step 2, a pick lets Save be pressed')
    pg.locator('#b8Save').click(); pg.wait_for_timeout(500)
    s2 = pg.evaluate(STATE, 'HB1562'); t = pg.evaluate(TOAST); pill = pg.evaluate("() => (document.querySelector('.bill-head .bh-tags .pill') || {}).innerText || ''")
    gone = pg.locator('#b8Edit').count() == 0
    if s2['pos'] == new:
        ok(gone and pill.strip() == s2['label'] and t['undo'] and ('Position: ' in t['text'] or t['text'].startswith('Saved.')), f"{tag} {h}: step 3, Save: the page shows {pill.strip()!r} at once, the toast offers Undo ({t['text'][:70]!r})")
        undo(pg); s3 = pg.evaluate(STATE, 'HB1562')
        ok(s3['pos'] == st['pos'] and pg.evaluate("() => (document.querySelector('.bill-head .bh-tags .pill') || {}).innerText || ''").strip() == st['label'], f"{tag} {h}: Undo puts the position back ({st['label']})")
    else:
        ok(gone and 'waits for an admin' in t['text'], f"{tag} {h}: step 3, Save: the position is held for an admin's yes, and the toast says so ({t['text'][:70]!r})")
    # the lead: saved through the data layer's setLeads, so the admins' look-over holds a record
    pg.locator('#b8EditGo').click(); pg.wait_for_timeout(200)
    to = pg.evaluate("cur => { const o = [...document.querySelectorAll('#b8Lead option')].filter(x => x.value && x.value !== cur)[0]; return o ? { v: o.value, name: o.textContent.replace(' (you)', '') } : null; }", (st['leads'] or [''])[0])
    pg.select_option('#b8Lead', to['v']); pg.locator('#b8Save').click(); pg.wait_for_timeout(500)
    s4 = pg.evaluate(STATE, 'HB1562'); t = pg.evaluate(TOAST); lead = pg.evaluate("() => (document.querySelector('.bill-head .bh-lead') || {}).innerText || ''")
    ok(s4['leads'] == [to['v']] and s4['recs'] == st['recs'] + 1 and (to['name'] in lead or 'You lead it' in lead) and f"Lead: {to['name']}" in t['text'] and (t['undo'] or len(st['leads']) > 1),
       f"{tag} {h}: the lead changes at once ({lead.strip()!r}), with a record for the admins' look-over ({s4['recs'] - st['recs']} new) and a toast ({t['text'][:60]!r})")
    if t['undo']:
        undo(pg); s5 = pg.evaluate(STATE, 'HB1562')
        ok(s5['leads'] == st['leads'] and s5['recs'] == st['recs'], f"{tag} {h}: Undo puts the lead back and takes the record away")
    pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150); pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    ok(pg.locator('#b8Edit').count() == 0 and pg.evaluate("() => document.activeElement.id") == 'b8EditGo', f'{tag} {h}: Escape closes the form and the focus goes back to its button')
    check(pg, errs, bad, tag, h + ' after the saves', phone)

def issue_flow(pg, errs, bad, tag, w, phone):
    h = '#/bill/HB1562'; go(pg, h); st = pg.evaluate(STATE, 'HB1562')
    pg.locator('#b8IssGo').click(); pg.wait_for_timeout(200)
    chips = pg.evaluate("() => [...document.querySelectorAll('#b8IssChips .b8-chip')].map(c => [c.dataset.issue, c.getAttribute('aria-pressed'), c.innerText.trim()])")
    on = [c for c in chips if c[1] == 'true']; off = [c for c in chips if c[1] == 'false']
    ok(len(chips) > 0 and sorted(c[0] for c in on) == sorted(st['issues']) and pg.evaluate("() => document.activeElement.id") == 'b8IssIn', f"{tag} {h}: the issues open in place: {len(chips)} chips, the bill's own {len(on)} picked first")
    check(pg, errs, bad, tag, h + ' with the issues open', phone)
    shot(pg, 'bill_issues_open_JM', w)
    pick = off[0]
    pg.locator(f'.b8-chip[data-issue="{pick[0]}"]').click(); pg.wait_for_timeout(450)
    s2 = pg.evaluate(STATE, 'HB1562'); t = pg.evaluate(TOAST)
    pressed = pg.evaluate("id => document.querySelector(`.b8-chip[data-issue=\"${id}\"]`)?.getAttribute('aria-pressed')", pick[0])
    ok(pick[0] in s2['issues'] and pressed == 'true' and t['undo'] and t['text'].startswith('HB 1562 is on '), f"{tag} {h}: a pick saves at once ({t['text'][:70]!r})")
    undo(pg); s3 = pg.evaluate(STATE, 'HB1562')
    ok(sorted(s3['issues']) == sorted(st['issues']), f'{tag} {h}: Undo takes the bill off that issue again')
    if on:
        pg.locator(f'.b8-chip[data-issue="{on[0][0]}"]').click(); pg.wait_for_timeout(450)
        s4 = pg.evaluate(STATE, 'HB1562'); t = pg.evaluate(TOAST)
        ok(on[0][0] not in s4['issues'] and t['text'].startswith('HB 1562 is off '), f"{tag} {h}: a picked chip taken again takes the bill off ({t['text'][:60]!r})")
        undo(pg); ok(sorted(pg.evaluate(STATE, 'HB1562')['issues']) == sorted(st['issues']), f'{tag} {h}: and Undo puts it back on')
    pg.fill('#b8IssIn', 'zzqx'); pg.wait_for_timeout(100); none = pg.locator('#b8IssChips', has_text='No issue matches that.').count() == 1
    pg.fill('#b8IssIn', ''); pg.wait_for_timeout(100)
    ok(none and pg.locator('#b8IssChips .b8-chip').count() == len(chips), f'{tag} {h}: the search narrows the chips, and clearing it brings them back')
    pg.locator('#b8IssDone').click(); pg.wait_for_timeout(150)
    ok(pg.locator('#b8Iss').count() == 0 and pg.evaluate("() => document.activeElement.id") == 'b8IssGo', f'{tag} {h}: Close the issues closes them')

def track_flow(pg, errs, bad, tag, w, phone):
    h = '#/bill/GM1101'; go(pg, h); shot(pg, 'bill_untracked_JM', w)
    pg.locator('#b8TrackGo').click(); pg.wait_for_timeout(700)
    st = pg.evaluate(STATE, 'GM1101'); t = pg.evaluate(TOAST)
    line = pg.evaluate("() => (document.querySelector('#b8Tracked') || {}).innerText || ''")
    ok(bool(st) and st['leads'] == [st['me']] and 'HIPHI now tracks GM 1101. You lead it.' in line and t['undo'] and 'HIPHI now tracks GM 1101' in t['text'], f"{tag} {h}: Track this bill: tracked, you lead it, the page says so ({line.strip()[:70]!r})")
    ok(pg.evaluate("() => document.querySelectorAll('#toast, #toastMsg, #toastUndo, #trackUndo').length") == 3, f"{tag} {h}: one toast on the page, no stand-in copy or button (R-431 CODE-4)")
    ok(bool(st) and st['place'] == ['pl-GM1101'] and pg.locator('main a[href="#/do/pl-GM1101"]').count() == 1, f"{tag} {h}: the step Set position and issue follows, and the page opens it ({st and st['place']})")
    check(pg, errs, bad, tag, h + ' just tracked', phone)
    shot(pg, 'bill_tracked_JM', w)
    undo(pg); pg.wait_for_timeout(500)
    ok(pg.evaluate(STATE, 'GM1101') is None and pg.locator('main h1').inner_text().strip() == 'GM 1101 is not one we track.' and 'Not tracked again.' in pg.locator('#toastMsg').inner_text(), f'{tag} {h}: Undo takes it off the tracker again, and says so')
    pg.locator('#b8TrackGo').click(); pg.wait_for_timeout(700)
    pg.evaluate(GO, '#/do/pl-GM1101'); pg.wait_for_timeout(400)
    ok(pg.locator('main h1').count() >= 1 and 'GM 1101' in pg.locator('main').inner_text() and not errs, f"{tag} #/do/pl-GM1101: tracked again, the step's own page opens ({pg.locator('main h1').first.inner_text().strip()[:50]!r}) {errs[:2]}")
    del errs[:]; del bad[:]

# R-431 CODE-1: a bill nobody leads, put on an issue whose owner then leads it (the database's 091); Undo puts the lead back too
LEADPICK = """async () => { const D = await import('/staff6/data.js'), S = D.S, me = window.__staff8.ctx.me;
  const b = S.bills.find(x => x.tracked !== false && !(S.assignments[x.id] || []).length && !(S.billIssues || []).some(y => y.bill_id === x.id));
  const i = (S.issues || []).find(x => !x.archived_at && x.owner_id && x.owner_id !== me.id && S.advocates.some(a => a.id === x.owner_id && a.is_active !== false));
  if (!b || !i) return null; const o = S.advocates.find(a => a.id === i.owner_id);
  return { no: b.bill_number.replace(/\\s/g, ''), id: b.id, issue: String(i.id), name: i.name, owner: i.owner_id, first: (o.full_name || '').split(' ')[0] }; }"""
LEADS = "async id => { const D = await import('/staff6/data.js'); return { leads: [...(D.S.assignments[id] || [])], issues: (D.S.billIssues || []).filter(x => x.bill_id === id).map(x => String(x.issue_id)) }; }"
def lead_issue_flow(pg, errs, bad, tag, w, phone):
    p = pg.evaluate(LEADPICK)
    if not p: ok(False, f'{tag}: no bill nobody leads and on no issue to try (R-431 CODE-1)'); return
    lead = "() => ((document.querySelector('.bill-head .bh-lead') || {}).innerText || '').trim()"
    h = '#/bill/' + p['no']; go(pg, h); head0 = pg.evaluate(lead)
    pg.locator('#b8IssGo').click(); pg.wait_for_timeout(200); pg.fill('#b8IssIn', p['name']); pg.wait_for_timeout(200)
    pg.locator(f'.b8-chip[data-issue="{p["issue"]}"]').click(); pg.wait_for_timeout(450)
    s1 = pg.evaluate(LEADS, p['id']); t = pg.evaluate(TOAST); head1 = pg.evaluate(lead)
    ok(head0 == '' and head1.endswith(f"{p['first']} leads it") and s1['leads'] == [p['owner']] and p['issue'] in s1['issues'] and f"{p['first']} now leads it" in t['text'] and t['undo'],
       f"{tag} {h}: a bill nobody leads goes on {p['name'][:30]!r}; its owner now leads it and the toast says so ({t['text'][:90]!r})")
    undo(pg); pg.wait_for_timeout(200)
    s2 = pg.evaluate(LEADS, p['id']); t2 = pg.evaluate(TOAST); head2 = pg.evaluate(lead)
    ok(s2['leads'] == [] and p['issue'] not in s2['issues'] and head2 == '' and t2['text'].startswith('Put back'),
       f"{tag} {h}: Undo takes it off the issue and puts the lead back: nobody leads it, the head names no lead again ({head1!r} before Undo; {t2['text'][:60]!r}) (R-431 CODE-1)")
    check(pg, errs, bad, tag, h + ' after the issue Undo', phone)

# R-431 WALKA-6: an admin reads someone else's waiting change as his to approve, with the way straight to it; anyone else keeps the wait
def pub_wait(pg, tag, who):
    go(pg, '#/bill/HB10'); txt = pg.locator('.bill-pub').inner_text()
    href = pg.evaluate("() => { const a = document.querySelector('#b8PubWait a'); return a ? a.getAttribute('href') : ''; }")
    if who == 'NT':
        ok('Waiting for you to approve' in txt and href.endswith('/public/change/pc-seed-1') and 'Waiting on Nate' not in txt, f"{tag} #/bill/HB10: the admin reads the waiting change as his to approve, with Open it straight to it ({href!r}) (R-431 WALKA-6)")
    else:
        ok('Waiting on Nate to publish' in txt and not href, f"{tag} #/bill/HB10: anyone else keeps 'Waiting on Nate to publish' (R-431 WALKA-6)")
        # R-431 re-score, last reader: the waiting change says when it was sent in public mode's day words ("sent today 4:00 AM", parts.js
        # dayTime), never staff7's "sent Mon 4:00 AM" beside public mode's "sent today 4:00 AM" for the same change
        ok(re.search(r'Waiting on Nate to publish · sent today \d', txt) and not re.search(r'sent (Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b', txt),
           f"{tag} #/bill/HB10: the waiting change says 'sent today …' as public mode does ({txt[:120]!r})")

# R-431 WALKL-4: the lead choices name each person once; the empty choice says who stands in and comes last
# R-431 F1 and F2: a position change after a letter was approved holds its filing (staff7/do_check.js holdFor, staff7/bill.js:92). The bill
# page then never says "Ready to file": the chip reads "Held until checked", one line under the position names who checks it, the Next box
# never offers File for it, the save toast says so; and Check your testimony's time is the filing deadline its own page counts down to.
HELD = """() => { const t = s => [...document.querySelectorAll(s)].map(e => e.innerText.replace(/\\s+/g, ' ').trim()).join(' | ');
  return { hold: t('#b8Hold'), test: t('.bill-test .b8-lets > li'), heldTest: document.querySelectorAll('.bill-test [data-state="held"]').length, heldHear: document.querySelectorAll('.bill-hear [data-state="held"]').length,
    ready: document.querySelectorAll('.bill-test [data-state="ready"], .bill-hear [data-state="ready"]').length, amber: !!document.querySelector('.bill-test [data-state="held"].st-gold'),
    holdTone: getComputedStyle(document.querySelector('#b8Hold') || document.body).color }; }"""
# fix round 2 (a checker's note): on a phone a coming hearing's letter state takes its own line under the time, lined up with the row's words,
# so "Held until checked" no longer squeezes the time onto three lines
HROW = """() => { const r = document.querySelector('.bill-hear .b8-hrow'), R = e => e.getBoundingClientRect(); if (!r) return null;
  const s = r.querySelector('.row-s'), t = r.querySelector('.row-t'), c = r.querySelector('a.b8-hs'); if (!s || !t || !c) return null;
  return { below: R(c).top >= R(s).bottom - 1, timeLines: Math.round(R(s).height / parseFloat(getComputedStyle(s).lineHeight)), chipH: Math.round(R(c).height),
    chipX: Math.round(R(c).left + parseFloat(getComputedStyle(c).paddingLeft)), textX: Math.round(R(t).left) }; }"""
LEFT = r"(?:(\d+) hr)? ?(?:(\d+) min)? left"
def mins(txt):
    m = re.search(LEFT, txt or '')
    return None if not m or not (m.group(1) or m.group(2)) else int(m.group(1) or 0) * 60 + int(m.group(2) or 0)
def save_pos(pg, pos, lead=None):
    pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150); pg.locator(f'#b8p-{pos}').check()
    if lead: pg.select_option('#b8Lead', lead)
    pg.locator('#b8Save').click(); pg.wait_for_timeout(600)
# R-431 last pass: the page asks parts.js, the ONE rule (CONTRACT.md), never a copy: the held line's last sentence is heldOf's line, the chip is
# heldMark's markup, and the Next box offers what isOffered offers (a held File step to nobody)
RULE = """async no => { const P = await import('/staff8/parts.js'), D = await import('/staff6/data.js'), S = D.S, b = S.bills.find(x => x.bill_number === no && x.tracked !== false);
  const hs = (S.drafts?.[b.id] || []).map(d => P.heldOf({ bill: b, draft: d })).filter(Boolean), chip = document.querySelector('.bill-hear [data-state="held"]');
  const mine = window.__staff8.ctx.steps().filter(s => s.bill?.id === b.id), box = document.querySelector('.bnext'), go = box && box.querySelector('.btn.filled, .btn.hot');
  const also = box ? [...box.querySelectorAll('.bn-d a')].map(a => a.getAttribute('href')) : [];
  const shown = [go ? go.getAttribute('href') : null, ...also].filter(Boolean), kindOf = h => (mine.find(s => '#/do/' + encodeURIComponent(s.id) === h) || {}).kind;
  return { line: hs[0] ? hs[0].line : '', chip: chip ? chip.outerHTML : '', mark: (tp => { tp.innerHTML = P.heldMark(true); return tp.innerHTML; })(document.createElement('template')), offered: mine.filter(P.isOffered).map(s => s.kind), all: mine.map(s => s.kind), next: shown.map(kindOf) }; }"""
def hold_flow(pg, errs, bad, tag, w, phone):
    h = '#/bill/SB3025'; go(pg, h); st = pg.evaluate(STATE, 'SB3025'); n0 = pg.evaluate(NEXT); x0 = pg.evaluate(HELD)
    ok(st and st['holds'] == 0 and n0['label'] == 'File testimony' and x0['ready'] >= 1 and not x0['hold'], f"{tag} {h}: before, the approved letter is Ready to file and KR's Next is File testimony")
    save_pos(pg, 'oppose')
    t = pg.evaluate(TOAST); x = pg.evaluate(HELD); n = pg.evaluate(NEXT); words = n['words'].replace('\u00a0', ' ')
    r = pg.evaluate(RULE, 'SB3025')
    ok(t['text'].endswith('Filing is held until you check it.') and t['undo'], f"{tag} {h} F1: the save toast says filing is held, in parts.js heldOf's words ({t['text'][:110]!r})")
    ok(bool(r['line']) and x['hold'].endswith(' ' + r['line']) and r['chip'] == r['mark'] and r['next'] == r['offered'] and 'file' not in r['offered'] and 'file' in r['all'],
       f"{tag} {h} last pass: the page asks the ONE rule: its line ends with heldOf's line, its chip is heldMark's markup, Next offers isOffered's steps ({r['offered']} of {r['all']})")
    ok(x['hold'] == '1 approved letter says Support. Filing is held until you check it.', f"{tag} {h} F1: one line under the position ({x['hold']!r})")
    ok(x['heldTest'] == 1 and x['heldHear'] == 1 and x['ready'] == 0 and x['amber'] and 'Filing is held until you check it' in x['test'] and 'Ready for you to file' not in x['test'],
       f"{tag} {h} F1: the letter's chip reads Held until checked, amber, in Our testimony and Hearings; nothing says Ready to file ({x['test'][:90]!r})")
    ok(n['label'] == 'Check your testimony' and 'File testimony' not in words and 'Past due' not in words and '12:00 AM' not in words and 'Due today 10:00 AM · ' in words and mins(words) is not None,
       f"{tag} {h} F1/F2: Next is Check your testimony, due at the filing deadline it holds up, and never offers File ({words[:110]!r})")
    check(pg, errs, bad, tag, h + ' with a letter held', phone)
    shot(pg, 'bill_held_KR', w)
    if phone:
        g = pg.evaluate(HROW)
        ok(bool(g) and g['below'] and g['timeLines'] == 1 and g['chipH'] >= 44 and abs(g['chipX'] - g['textX']) <= 1,
           f"{tag} {h}: on a phone the held letter's state has its own line under the hearing's time, lined up with its words; the time keeps one line ({g})")
    if t['undo']: undo(pg)
    x2 = pg.evaluate(HELD); n2 = pg.evaluate(NEXT)
    ok(pg.evaluate(STATE, 'SB3025')['holds'] == 0 and not x2['hold'] and x2['ready'] >= 1 and n2['label'] == 'File testimony', f"{tag} {h} F1: Undo, and the letter is Ready to file again and Next is File testimony")
    # F2: the check page's own time (its Capitol's deadline and the time left) is the one the bill page says
    save_pos(pg, 'oppose'); n = pg.evaluate(NEXT); words = n['words'].replace('\u00a0', ' ')
    if n['href'] and n['href'].startswith('#/do/ck-'):
        go(pg, n['href']); cp = pg.evaluate("() => document.querySelector('main').innerText.replace(/\\s+/g, ' ')")
        a1, b1 = mins(words), mins(cp)
        ok('The Capitol’s deadline is today 10:00 AM' in cp and a1 is not None and b1 is not None and abs(a1 - b1) <= 1,
           f"{tag} {h} F2: the bill page and the check page say one due time (bill: {a1} min left; check page: {b1} min left; today 10:00 AM)")
        go(pg, h)
    else: ok(False, f"{tag} {h} F2: after the change KR's Next is not Check your testimony ({n['href']!r})")
    # R-431 re-score: the lead alone given to James while the letter is held moves its check to him; the toast says so in heldOf's line
    pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150)
    jm0 = pg.evaluate("() => { const o = [...document.querySelectorAll('#b8Lead option')].find(x => x.textContent.trim() === 'James'); return o ? o.value : ''; }")
    pg.locator('#b8Cancel').click(); pg.wait_for_timeout(150)
    save_pos(pg, 'oppose', jm0); t = pg.evaluate(TOAST)
    ok(bool(jm0) and t['text'].startswith('Lead: James.') and t['text'].endswith('Filing is held until James checks it.') and 'Position' not in t['text'],
       f"{tag} {h} re-score: a lead change alone on a held letter says who checks it now ({t['text'][:110]!r})")
    if t['undo']: undo(pg)
    go(pg, h)
    save_pos(pg, st['pos'] or 'support'); go(pg, h)   # put back by hand: the position goes back, so the hold ends by itself (staff7 S-10)
    ok(pg.evaluate(STATE, 'SB3025')['holds'] == 0 and not pg.evaluate(HELD)['hold'], f"{tag} {h} F1: the position put back by hand ends the hold")
    # the same change with the lead given to James in one Save: Kris is offered nothing, and the page names James
    pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150)
    jm = pg.evaluate("() => { const o = [...document.querySelectorAll('#b8Lead option')].find(x => x.textContent.trim() === 'James'); return o ? o.value : ''; }")
    pg.locator('#b8Cancel').click(); pg.wait_for_timeout(150)
    save_pos(pg, 'oppose', jm)
    t = pg.evaluate(TOAST); x = pg.evaluate(HELD); n = pg.evaluate(NEXT); words = n['words'].replace('\u00a0', ' ')
    ok(bool(jm) and 'Lead: James' in t['text'] and t['text'].endswith('Filing is held until James checks it.'), f"{tag} {h} F1: with the lead given to James, the toast says filing is held until James checks it ({t['text'][:110]!r})")
    stay = pg.evaluate("() => ((document.querySelector('#b8Stay') || {}).innerText || '').trim()")
    ok('File testimony' not in stay, f"{tag} {h} X8: what stays where never names the held File step ({stay[:110]!r})")
    ok(x['hold'] == '1 approved letter says Support. Filing is held until James checks it.' and 'Filing is held until James checks it' in x['test'] and x['ready'] == 0,
       f"{tag} {h} F1: the page names James as the one who checks it ({x['hold']!r})")
    ok(n['none'] and 'File testimony' not in words and 'is held until James checks it.' in words, f"{tag} {h} F1: KR's Next offers no File for the held letter ({words[:110]!r})")
    shot(pg, 'bill_held_lead_JM_KR', w)
    if t['undo']: undo(pg)
    back = pg.evaluate(STATE, 'SB3025')
    ok(back['pos'] == st['pos'] and back['leads'] == st['leads'] and back['holds'] == 0, f"{tag} {h}: Undo puts the position and the lead back, and nothing is held")
# R-431 last pass (X3): the Next box's time is the ONE rule's (parts.js nowOf, nowWords, stepWhen). When the team's own time has gone it says
# "<verb> now" and the Capitol's deadline, the very words of the step's own due box, never a calm "Due today 2:00 PM · 4 hr 59 min left":
# KV's SB 3076 (sent back: "Resubmit now") and HB 1523 after Take it back on its letter page ("Send for approval now")
BNT = "() => { const e = document.querySelector('.bnext .bn-t'); return e ? e.innerText.replace(/\\u00a0/g, ' ').replace(/\\s+/g, ' ').trim() : ''; }"
DUEBOX = "() => { const d = document.querySelector('main .due'); return d ? { cls: d.className, b: (d.querySelector('b') || {}).innerText || '', small: [...d.querySelectorAll('small')].map(e => e.innerText.replace(/\\u00a0/g, ' ').trim()) } : null; }"
def now_case(pg, errs, bad, tag, no, verb, cap, phone, w):
    h = f'#/bill/{no}'; go(pg, h); n = pg.evaluate(NEXT); line = pg.evaluate(BNT)
    ok(line.startswith(f'{verb} · The Capitol’s deadline is today {cap}, in ') and mins(line.replace(', in ', ' ') + ' left') is not None and n['tone'] == 'hot' and n['hot'] and 'left' not in line,
       f"{tag} {h} X3: Next says {verb!r} and the Capitol's deadline, in coral ({line!r}, {n['tone']})")
    check(pg, errs, bad, tag, h + ' with a step due now', phone)
    if no == 'SB3076': shot(pg, 'bill_now_KV', w)
    if n['href']:
        go(pg, n['href']); d = pg.evaluate(DUEBOX)
        ok(bool(d) and 'now' in d['cls'].split() and d['small'] and line == f"{d['b']} · {d['small'][0]}", f"{tag} {h} X3: the bill page says what the step's own due box says ({d and d['b']!r} · {d and d['small'][:1]!r})")
        go(pg, h)
# R-431 re-score P5: a bill we take a side on, with a hearing ahead and no public ask up, carries one quiet "Write the public ask" on the
# hearing line under Where it stands, to #/public/bill/<no>?ask=1 (Home's Suggested address), never a filled button; on a phone it sits
# near the top, well above What the public sees (the scorer: "Change it in public mode" about 2,564px down SB 3025). A Monitor bill has
# none, and once an ask is up (public_action until a day ahead) the link goes.
DOOR = """() => { const a = [...document.querySelectorAll('.bill-where a')].filter(x => x.innerText.trim() === 'Write the public ask'), pub = document.querySelector('.bill-pub');
  const y = e => Math.round(e.getBoundingClientRect().top + scrollY);
  return { n: a.length, href: a[0] ? a[0].getAttribute('href') : '', link: !!a[0] && a[0].classList.contains('link') && !a[0].classList.contains('filled'),
    under: !!a[0] && !!a[0].closest('.bw-ask') && a[0].closest('.bw-ask').previousElementSibling?.classList.contains('bw-l1'), y: a[0] ? y(a[0]) : -1, pub: pub ? y(pub) : -1 }; }"""
def ask_door(pg, errs, bad, tag, w, phone):
    h = '#/bill/SB3025'; go(pg, h); d = pg.evaluate(DOOR)
    ok(d['n'] == 1 and d['href'] == '#/public/bill/SB3025?ask=1' and d['link'] and d['under'], f"{tag} {h}: P5 the hearing line carries one quiet Write the public ask to the ask ({d})")
    if phone: ok(0 <= d['y'] < 1300 and d['y'] < d['pub'], f"{tag} {h}: P5 on a phone it sits {d['y']}px down, above What the public sees ({d['pub']}px)")
    check(pg, errs, bad, tag, h + ' (the public ask link)', phone)
    go(pg, '#/bill/SB17'); ok(pg.evaluate(DOOR)['n'] == 0, f'{tag} #/bill/SB17: P5 a Monitor bill has no public ask link')
    put = pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), b = S.bills.find(x => x.bill_number.replace(/\\s/g, '') === 'SB3025');
      const was = [b.public_action, b.public_action_until]; b.public_action = 'Testify in support.'; b.public_action_until = '2026-12-31'; window.__p5 = was; return true; }""")
    go(pg, h); up = pg.evaluate(DOOR)['n']
    pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), b = S.bills.find(x => x.bill_number.replace(/\\s/g, '') === 'SB3025'); [b.public_action, b.public_action_until] = window.__p5; }""")
    go(pg, h); again = pg.evaluate(DOOR)['n']
    ok(put and up == 0 and again == 1, f'{tag} {h}: P5 with a public ask up there is no link ({up}); taken down, it is back ({again})')
    # a teammate's words waiting for an admin (public mode shows them read-only) hide it; my own waiting words without an ask do not
    held = pg.evaluate("""async () => { const { S } = await import('/staff6/data.js'), b = S.bills.find(x => x.bill_number.replace(/\\s/g, '') === 'SB3025');
      const o = S.advocates.find(x => x.id !== S.me.id && x.is_active !== false), pc = { id: 'p5-test', kind: 'bill', target_id: b.id, status: 'waiting', proposed_by: o.id, fields: { public_summary: 'A short summary.' } };
      S.publicChanges = [...(S.publicChanges || []), pc]; return true; }""")
    go(pg, h); theirs = pg.evaluate(DOOR)['n']
    pg.evaluate("async () => { const { S } = await import('/staff6/data.js'); S.publicChanges.find(x => x.id === 'p5-test').proposed_by = S.me.id; }")
    go(pg, h); mine = pg.evaluate(DOOR)['n']
    pg.evaluate("async () => { const { S } = await import('/staff6/data.js'); S.publicChanges = S.publicChanges.filter(x => x.id !== 'p5-test'); }")
    go(pg, h); back = pg.evaluate(DOOR)['n']
    ok(held and theirs == 0 and mine == 1 and back == 1, f"{tag} {h}: P5 a teammate's waiting words hide the link ({theirs}); my own without an ask keep it ({mine}); gone, it is back ({back})")

def now_flow(pg, errs, bad, tag, w, phone):
    now_case(pg, errs, bad, tag, 'SB3076', 'Resubmit now', '2:00 PM', phone, w)
    go(pg, '#/bill/HB1523'); n0 = pg.evaluate(NEXT)
    href = pg.evaluate("() => { const a = document.querySelector('.bill-hear a.b8-hs'); return a ? a.getAttribute('href') : ''; }")
    if not href: ok(False, f'{tag} #/bill/HB1523: no letter page to take the letter back on'); return
    go(pg, href); tb = pg.locator('[data-act="take-back"]')
    if tb.count() != 1: ok(False, f'{tag} {href}: no Take it back ({n0["words"][:80]!r})'); return
    tb.first.click(); pg.wait_for_timeout(500)
    now_case(pg, errs, bad, tag, 'HB1523', 'Send for approval now', '3:00 PM', phone, w)

# R-431 last pass (X8): a lead changed on the bill page says, in one line under the lead, which open steps stay where they were, in Team's done
# page's own words (team_kit.js openSteps and stayHTML): NT gives HB 1562 to James, and Kris keeps the late Resubmit (James has it too)
STAY = """async no => { const D = await import('/staff6/data.js'), K = await import('/staff8/team_kit.js'), P = await import('/staff8/parts.js'), S = D.S;
  const b = S.bills.find(x => x.bill_number === no && x.tracked !== false), lead = (S.assignments[b.id] || [])[0], me = window.__staff8.ctx.me;
  const tp = document.createElement('template'); tp.innerHTML = K.stayHTML(K.openSteps([b.id]).filter(e => P.isOffered(e.s)), lead ? D.advocate(lead) : null, me) || '';
  const team = [...tp.content.querySelectorAll('li')].map(li => (li.querySelector('span') || li).textContent.replace(/\\s+/g, ' ').trim()).join(' ');
  const el = document.querySelector('#b8Stay'), lt = el && document.querySelector('.bill-head .bh-tags'), line = el ? el.innerText.replace(/\\u00a0/g, ' ').replace(/\\s+/g, ' ').trim() : '';
  const when = K.openSteps([b.id]).filter(e => e.holders.some(a => a.id !== lead)).map(e => P.stepWhen(e.s));
  return { line, team: team.replace(/\\u00a0/g, ' '), under: !!el && !!lt && el.getBoundingClientRect().top >= lt.getBoundingClientRect().bottom - 1, when }; }"""
def stay_flow(pg, errs, bad, tag, w, phone):
    h = '#/bill/HB1562'; go(pg, h); st = pg.evaluate(STATE, 'HB1562')
    pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150)
    jm = pg.evaluate("() => { const o = [...document.querySelectorAll('#b8Lead option')].find(x => x.textContent.trim() === 'James'); return o ? o.value : ''; }")
    pg.select_option('#b8Lead', jm); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
    t = pg.evaluate(TOAST); x = pg.evaluate(STAY, 'HB1562')
    ok(t['text'].startswith('Lead: James.') and t['undo'] and x['under'] and x['line'] == x['team'] and x['line'].startswith('Kris still has Resubmit testimony on HB 1562, ') and x['line'].endswith('James has it too.'),
       f"{tag} {h} X8: Lead James, and one line under the lead says what stays where, in Team's words ({x['line'][:120]!r})")
    if x['when'] and not all(wd in x['line'] for wd in x['when']): print(f"NOTE {tag} {h} X8: Team's words for the step's time ({x['line'][:120]!r}) are not parts.js stepWhen's ({x['when']}): team_kit.js whenWords (TEAM's X7)")
    check(pg, errs, bad, tag, h + ' after a lead change', phone)
    shot(pg, 'bill_lead_stay_NT', w)
    if t['undo']: undo(pg)
    s2 = pg.evaluate(STATE, 'HB1562'); gone = pg.locator('#b8Stay').count() == 0
    ok(s2['leads'] == st['leads'] and gone, f"{tag} {h} X8: Undo puts the lead back, and the line goes with it")
    pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150); pg.select_option('#b8Lead', jm); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
    on = pg.locator('#b8Stay').count() == 1; go(pg, '#/'); go(pg, h)
    ok(on and pg.locator('#b8Stay').count() == 0, f"{tag} {h} X8: the line is said for that visit only; back on the page later it is gone")
    pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150); pg.select_option('#b8Lead', st['leads'][0] if st['leads'] else ''); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)   # put back by hand

def lead_choices(pg, tag):
    go(pg, '#/bill/HB1562'); pg.locator('#b8EditGo').click(); pg.wait_for_timeout(200)
    opts = pg.evaluate("() => [...document.querySelectorAll('#b8Lead option')].map(o => [o.value, o.textContent.trim()])")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    names = [o[1].replace(' (you)', '') for o in opts if o[0]]; last = opts[-1][1] if opts else ''
    ok(bool(opts) and opts[-1][0] == '' and last.startswith('No one') and len(names) == len(set(names)) and not any('who leads the issue' in o[1] for o in opts),
       f"{tag} #/bill/HB1562: the lead choices name each person once; the empty one comes last ({last!r}) (R-431 WALKL-4)")

def admin_flow(pg, errs, bad, tag, w, phone):
    c = pg.evaluate(HOLD_BILL)
    if c:
        h = '#/bill/' + c['no']; go(pg, h); before = pg.evaluate(STATE, c['no'])
        pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150); pg.locator(f"#b8p-{c['to']}").check(); pg.locator('#b8Save').click(); pg.wait_for_timeout(500)
        after = pg.evaluate(STATE, c['no'])
        ok(before['holds'] == 0 and after['pos'] == c['to'] and after['holds'] >= 1, f"{tag} {h}: the position crossed sides after a letter was approved, so Check your testimony follows ({after['holds']} held)")
        undo(pg); back = pg.evaluate(STATE, c['no'])
        ok(back['pos'] == before['pos'] and back['holds'] == 0, f'{tag} {h}: Undo puts the position back and the letter is no longer held')
    else: ok(True, f'{tag}: no bill on the practice copy has an approved letter to hold (nothing to try)')
    nl = pg.evaluate(NOLEAD)
    if nl:
        h = '#/bill/' + nl['no']; go(pg, h)
        a = pg.evaluate("() => ({ take: document.querySelector('#b8Take')?.getAttribute('href'), give: document.querySelector('#b8Give')?.getAttribute('href'), words: [...document.querySelectorAll('.bh-acts .btn')].map(x => x.innerText.trim()) })")
        ok(a['take'] == f"#/team/bill/{nl['id']}" and a['give'] == f"#/team/give/{nl['id']}" and 'Change position' in a['words'] and 'Take it' in a['words'] and 'Give to…' in a['words'], f"{tag} {h}: a bill with no lead offers Take it and Give to… (Team's pages) and Change position {a['words']}")
        check(pg, errs, bad, tag, h + ' (no lead)', phone)
    else: ok(True, f'{tag}: every tracked bill has a lead on the practice copy (nothing to try)')

with sync_playwright() as p:
    br = p.chromium.launch()
    for w, hgt in [(1440, 900), (390, 844)]:
        phone = w < 900
        for who in PEOPLE:
            tag = f'R-431 {w}x{hgt} {who}'
            try:
                ctx, pg, errs, bad = open_as(br, who, w, hgt)
            except Exception as e:
                ok(False, f'{tag}: the app did not start ({str(e)[:80]})'); continue
            try:
                go(pg, '#/bill/HB1562'); st = pg.evaluate(STATE, 'HB1562')
                has = pg.locator('#b8EditGo').count() == 1
                ok(has == st['may'] and pg.locator('#b8IssGo').count() == 1, f"{tag} #/bill/HB1562: Change position or lead {'shows' if has else 'does not show'} (the lead, the issue's owner or an admin: {st['may']}); the issues button shows for everyone")
                if who == 'KR' and st['may']: edit_flow(pg, errs, bad, tag, w, phone); lead_choices(pg, tag); hold_flow(pg, errs, bad, tag, w, phone)
                if who == 'JM': issue_flow(pg, errs, bad, tag, w, phone); track_flow(pg, errs, bad, tag, w, phone)
                if who == 'NT': admin_flow(pg, errs, bad, tag, w, phone); lead_issue_flow(pg, errs, bad, tag, w, phone); stay_flow(pg, errs, bad, tag, w, phone)
                if who == 'KV': now_flow(pg, errs, bad, tag, w, phone)
                if who in ('NT', 'KR'): pub_wait(pg, tag, who)
                if who == 'KR': ask_door(pg, errs, bad, tag, w, phone)
            except Exception as e:
                ok(False, f'{tag}: the checks stopped: {str(e)[:260]}')
            ctx.close()
    br.close()

# ---- R-434 log-talk: each chair under Where it stands carries a quiet Log a talk to #/lawmaker/<id>?talk=1; switched off, there is none
TALKS = """() => [...document.querySelectorAll('.bill-where .bw-ch')].map(c => { const a = c.querySelector('a[data-talk]'), n = c.querySelector('.bw-chn a');
  return { name: n ? n.innerText.trim() : '', leg: n ? n.getAttribute('href') : '', href: a ? a.getAttribute('href') : '', label: a ? a.getAttribute('aria-label') : '', words: a ? a.innerText.trim() : '' }; })"""
def log_talk_links():
    with sync_playwright() as p:
        br = p.chromium.launch()
        for w, hgt in [(1440, 900), (390, 844), (320, 700)]:
            for off in ('', '&off=log-talk'):
                pg = br.new_page(viewport={'width': w, 'height': hgt}); errs = []
                pg.on('pageerror', lambda e, errs=errs: errs.append(str(e)))
                pg.goto(f'{BASE}/staff8.html?demo=1&as=KV{off}'); pg.wait_for_selector('html[data-ready]', timeout=60000)
                pg.evaluate(FONTS); pg.wait_for_timeout(200)
                for ref in ('SB2175', 'SB3234', 'HB2121'):
                    go(pg, f'#/bill/{ref}')
                    cs = pg.evaluate(TALKS); c = pg.evaluate(CHECK)
                    if off: good = bool(cs) and not any(x['href'] for x in cs)
                    else: good = bool(cs) and all(x['href'] == x['leg'] + '?talk=1' and x['label'] == 'Log a talk with ' + x['name'] and x['words'] == 'Log a talk' for x in cs)
                    fit = c['side'] <= 0 and len(c['filled']) <= 1 and (w > 899 or not c['small']) and not errs
                    ok(good and fit, f"R-434 {w}x{hgt} #/bill/{ref} {'log-talk off: no link' if off else 'a Log a talk per chair'}: {[x['href'] for x in cs]}" + ('' if fit else f" side {c['side']} filled {c['filled']} small {c['small'][:3]} {errs[:2]}"))
                pg.close()
        br.close()
log_talk_links()

# ---- R-434 earlier-letters: under Our testimony, the companion first, then the same issue; two shown, then Show all; a bill on another side
# from ours is said in words
BORROW = """() => { const e = document.querySelector('#b8Earlier'); if (!e) return null; const li = [...e.querySelectorAll('li')];
  return { n: li.length, shown: li.filter(x => !x.hidden).length, comp: li.map(x => x.innerText.includes('Companion bill')), against: li.map(x => x.textContent).filter(t => t.includes('that bill and')) }; }"""
def borrow_letters():
    with sync_playwright() as p:
        br = p.chromium.launch(); pg = br.new_page(viewport={'width': 390, 'height': 844})
        pg.goto(f'{BASE}/staff8.html?demo=1&as=PT'); pg.wait_for_selector('html[data-ready]', timeout=60000)
        go(pg, '#/bill/SB3115'); r = pg.evaluate(BORROW)
        ok(bool(r) and r['comp'][0] and r['comp'] == sorted(r['comp'], reverse=True), f'R-434 #/bill/SB3115 letters to borrow from: the companion comes first {r and r["comp"]}')
        more = pg.locator('[aria-controls="b8-earlier"]'); more.click(); a = pg.evaluate(BORROW)
        ok(r['shown'] == 2 and a['shown'] == a['n'] > 2 and pg.evaluate(CHECK)['side'] <= 0, f"R-434 #/bill/SB3115: 2 shown, then all {a['n']}")
        go(pg, '#/bill/HB1075'); r = pg.evaluate(BORROW)
        ok(bool(r and r['against']) and len(r['against']) == r['n'] and all('HIPHI supports that bill and opposes this one.' in t or 'HIPHI only commented on that bill and opposes this one.' in t for t in r['against']), f"R-434 #/bill/HB1075: every letter from another side than ours says so ({r and len(r['against'])})")
        br.close()
borrow_letters()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes)')
sys.exit(1 if bad_n else 0)
