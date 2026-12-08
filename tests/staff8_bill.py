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
#   python3 tests/staff8_bill.py [base]      base defaults to http://127.0.0.1:8871
import os, sys, re
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = (args[0] if args else 'http://127.0.0.1:8871').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
PAGES = ['HB1562', 'SB3025', 'SB11', 'HB10', 'SB17', 'HB1079', 'HB2300', 'HB2121', 'HB9999', 'GM1101']
SHOTS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'shots-r430', 'bill')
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
                        ok(c['h1'] == ['GM 1101 is not one we track.'] and pg.locator(f'main a[href*="staff7.html?demo=1&as={who}#/search/other/GM1101"]').count() == 1, f'{tag} {h}: an untracked bill offers Track it in staff7')
                else:
                    ok(number_of(ref) in f['h1'], f'{tag} {h}: the h1 holds the number ({f["h1"]!r})')
                    n = pg.evaluate(NEXT)
                    if n['steps']:
                        ok(n['href'] == n['steps'][0] and not n['none'], f'{tag} {h}: Next opens my step {n["steps"][0]} ("{n["label"]}", {n["tone"]})')
                    else:
                        ok(n['none'] and n['href'] is None and 'Nothing to do on it now.' in n['words'], f'{tag} {h}: no step of mine, so "Nothing to do on it now."')
                    ok(f['stops'] >= 2 and (f['now'] == 1 or f['x'] == 1), f'{tag} {h}: the track ({f["stops"]} stops, one marked now or stopped)')
                    ok(f['facts'] and f['leg'] >= 1 and f['legShown'] <= 5, f'{tag} {h}: the folded facts, and the Legislature\'s newest {f["legShown"]} of {f["leg"]}')
                    ok(f'staff7.html?demo=1&as={who}#/public/{ref}' in f['pubHref'], f"{tag} {h}: What the public sees links to staff7's public mode")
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
                ok(note not in pg.locator('.bill-notes').inner_text(), f'{tag}: Undo takes the note away')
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

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes)')
sys.exit(1 if bad_n else 0)
