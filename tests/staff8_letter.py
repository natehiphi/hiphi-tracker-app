# staff8's testimony pages (R-430 spec section 6, staff8/letter.js): one page per hearing's letter.
# A. Every letter page each practice person can reach (their own steps, and four letters opened by #/letter/...: not started, waiting
#    for approval, ready to file, filed), as NT, KR, JS, JM, KV and MR at 1440x900, 1280x800 and 390x844: no page error, no console error,
#    no sideways scroll, one visible h1, at most one filled button in view, 44px targets at 390, a five-stage stepper. Then 320 wide and
#    the List Home's right pane.
# B. The flows, end to end, each with its Undo: resubmit (KV), approve and send back (KR), approve (NT, after KV's send), second look (JS),
#    file with "In person" (KR), take it back (KV, the writer waiting), start writing (NT), and "Did we file?" (KV, by moving a hearing's
#    time in memory as staff7's tests do). After each act the step leaves or changes in the person's own step list (what Home reads).
# D. The fix round of 8 Dec (R-430 reviews): the stage's filled button sits in a foot that is in view when the stage opens (WALKH-1, C1) and
#    the toast stays clear of it; one wording for who approves, before and after sending (WALKH-2); Take it back restores the note and
#    Resubmit (WALKH-5); Back's trail calls this page "the letter" and the kicker names the act and the committee (S3); a link to the
#    hearing page (S8); a done stage has its own address, so the browser's Back returns to the current stage (WALKH-10); the stage
#    heading is the shared --h2 (C4).
# E. R-431 fix round, WALKL-5 (spec 6.4, replacing R-430 fix round 2's L1 trade): on File the Capitol's page is opened once, from row 2
#    (a quiet button), and the foot holds one button, "I filed it", always the filled one (coral within hours). The site is never loaded.
# F. R-431 (LINKS): no letter page links to staff7 or names it (checked on every page in A); a letter on a bill nobody leads says so and
#    its "Give it to someone" opens Team's Give to for that bill in staff8 (#/team/give/<bill id>), in this tab.
# G. R-431 fix round, WALKL-1: a hearing of a bill we only monitor (James's SB 17) has no testimony planned: its letter page has no due box,
#    no team times, nobody "writes its testimony" and nothing "not started"; it says the bill page's words ("We monitor this bill, so no
#    testimony is planned.") and has no filled button.
# Every request that is not this server or Google Fonts is blocked, and counts as a failure.
# H. R-431 final fix round (LETTER group): F7, a step whose team time has gone says "now" in coral over the Capitol's deadline and the time to
#    it, never "Resubmit by" the deadline with a calm count (Kevin's SB 3076, HB 1523 after Take it back, Kris's SB 3025 file; at 1440x900
#    and 390x844), and whoever watches the letter reads "needed now" / "due now"; the File stage's button is coral then. F4, one approval has
#    one time on the letter page and on Check your testimony ("Nate approved it Sun 11:00 PM.", and a second-look line only when there was one).
# I. R-431 last pass, ONE rule (parts.js heldOf, isOffered, stepWhen, heldMark): each form's words; Kris opposes SB 3025, then Nate gives the
#    lead to James: the letter page and the File step's page say heldOf's line to KR, NT and JM, the box is amber "Held until checked" (never
#    "File now"), only the checker has Check your testimony (F1, X1, X2, X6); Kevin's "now" steps say the rule's words beside their boxes.
# J. R-431 re-score (LETTER): P1 the due box is worded by who is looking: whoever holds the step (Nate, Jess standing in) keeps "Approve by" in
#    its tone; the writer who sent it (Kevin) and a teammate read a calm "With Kris or Nate · They approve by today 11:00 AM · Nothing for you
#    to do. It comes back to you if it needs you.", and the same at the second look and at File; P6 after Take it back the write stage says
#    "You took it back today 9:00 AM. Change it, then send it for approval again."; P7 every stage of the stepper has a name of its own words
#    ("Write, done") at 390 and 1440, never "(done)" alone, and the stage the letter is at has one when looking back.
#   python3 tests/staff8_letter.py [base] [--shots]     base defaults to http://127.0.0.1:8872 ; --shots writes shots-r431/links/letter-*.png
import os, sys
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
SHOTS = '--shots' in sys.argv
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots-r431', 'links')
if SHOTS: os.makedirs(OUT, exist_ok=True)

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
  const lt = main.querySelector('.lt');
  return { side: document.documentElement.scrollWidth - innerWidth, h1: [...main.querySelectorAll('h1')].filter(seen).map(h => h.innerText.trim()),
    filled: [...document.querySelectorAll('.btn.filled')].filter(b => seen(b) && inView(b)).map(b => b.innerText.trim()),
    allFilled: [...main.querySelectorAll('.lt .btn.filled')].filter(seen).length,
    small: [...main.querySelectorAll('a, button')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.tagName) + ' "' + e.innerText.trim().slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)),
    lt: !!lt, stages: lt ? lt.querySelectorAll('.stepper li').length : 0, stage: lt ? lt.dataset.stage : '', mine: lt ? !!lt.dataset.mine : false,
    over: lt ? [...lt.querySelectorAll('*')].filter(e => seen(e) && e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).length : 0,
    vape: /\\bvap(e|es|ing)\\b/i.test(lt ? lt.innerText : ''), amp: lt ? /&/.test(lt.querySelector('.lt-facts')?.innerText || '') : false, title: document.title,
    s7: [...main.querySelectorAll('a[href*="staff7"]')].length, words7: /staff7/i.test(main.innerText) }; }"""
# what a letter page says now
NOW = """() => { const lt = document.querySelector('main .lt'), seen = e => !!e && e.getBoundingClientRect().width > 0; if (!lt) return { none: true, text: document.querySelector('main').innerText };
  const t = document.getElementById('toast');
  return { stage: +lt.dataset.stage, view: +lt.dataset.view, state: lt.dataset.state, mine: !!lt.dataset.mine, h: (lt.querySelector('#ltH') || {}).innerText || '', text: lt.querySelector('.lt-pane').innerText,
    due: (lt.querySelector('.lt-head .due, .lt-head .lt-done') || {}).innerText || '', filled: [...lt.querySelectorAll('.btn.filled')].filter(seen).map(b => b.innerText.trim()), acts: [...lt.querySelectorAll('[data-act]')].filter(seen).map(b => b.dataset.act),
    toast: t && t.classList.contains('on') ? document.getElementById('toastMsg').innerText : '', undo: !!t && t.classList.contains('on') && !document.getElementById('toastUndo').hidden }; }"""
KINDS = "() => window.__staff8.ctx.steps().filter(s => /^t-/.test(s.id)).map(s => s.kind + ' ' + s.no)"
IDS = """() => { const S = window.__staff8.ctx.S, c = window.__staff8.ctx, letter = (b, h) => '#/letter/' + b.id + '/' + h.id;
  const bill = no => S.bills.find(b => b.bill_number.replace(/\\s/g, '') === no), hear = (b, st) => { const d = (S.drafts[b.id] || []).find(x => st ? x.status === st : true); return S.hearings.find(h => h.id === d.hearing_id); };
  const out = { mine: c.steps().filter(s => ['write', 'resubmit', 'approve', 'second', 'file', 'missed', 'stale'].includes(s.kind)).map(s => '#/do/' + s.id) };
  const b1 = bill('HB1523'), b2 = bill('SB3025'), b3 = bill('HB1839');
  out.approval = letter(b1, hear(b1, 'review')); out.ready = letter(b2, hear(b2, 'approved')); out.fresh = letter(b3, S.hearings.filter(h => h.bill_id === b3.id && new Date(h.scheduled_at) > Date.now())[0]);
  const fd = (S.drafts[b1.id] || []).find(x => x.status === 'filed' && S.hearings.some(h => h.id === x.hearing_id)); out.filed = letter(b1, S.hearings.find(h => h.id === fd.hearing_id));
  out.byNumber = '#/letter/HB1523/' + hear(b1, 'review').id; return out; }"""

def open_as(br, who, w=1440, h=900, extra=''):
    ctx = br.new_context(viewport={'width': w, 'height': h}); errs = []; bad = []
    def block(route, bad=bad):
        u = route.request.url
        if 'fonts.g' in u: return route.continue_()
        bad.append(u); route.abort()
    ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], block)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e, errs=errs: errs.append('page error: ' + str(e)))
    pg.on('console', lambda m, errs=errs: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_FAILED' not in m.text else None)
    pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{extra}')
    pg.wait_for_selector('html[data-ready]', timeout=60000)
    pg.evaluate(FONTS); pg.wait_for_timeout(300)
    return ctx, pg, errs, bad

def switch(pg, who, hash_='#/'):
    # the same tab as another practice person: the practice copy's writes come along (saved on pagehide)
    pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{hash_}'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.evaluate(FONTS); pg.wait_for_timeout(200)

def shot(pg, name):
    if not SHOTS: return
    pg.wait_for_timeout(350)
    # a full-page picture freezes the phone's fixed tab bar in the middle of the page: lay it at the page's foot for the picture only
    pg.evaluate("() => { const s = document.createElement('style'); s.id = 'shotFix'; s.textContent = '.tabbar{position:static!important}main{padding-bottom:0!important}'; document.head.appendChild(s); }")
    pg.screenshot(path=os.path.join(OUT, 'letter-' + name + '.png'), full_page=True)
    pg.evaluate("() => document.getElementById('shotFix')?.remove()")

def act(pg, name, until):
    # press the button, wait for the page to be drawn again from the data
    pg.locator(f'main .lt [data-act="{name}"]:visible').first.click()
    pg.wait_for_function(until, timeout=8000)
    pg.wait_for_timeout(120)
    return pg.evaluate(NOW)

def undo(pg, until):
    pg.locator('#toastUndo').click(); pg.wait_for_function(until, timeout=8000); pg.wait_for_timeout(120)
    return pg.evaluate(NOW)

ST = lambda n: f"() => document.querySelector('main .lt')?.dataset.stage === '{n}'"

with sync_playwright() as p:
    br = p.chromium.launch()

    # ================= A. every letter page, six people, three sizes =================
    for w, hgt in SIZES:
        for who in PEOPLE:
            tag = f'A {w}x{hgt} {who}'
            try: ctx, pg, errs, bad = open_as(br, who, w, hgt)
            except Exception as e:
                ok(False, f'{tag}: the app did not start ({str(e)[:80]})'); continue
            ids = pg.evaluate(IDS)
            pages = ids['mine'][:6] + [ids['fresh'], ids['approval'], ids['ready'], ids['filed'], ids['byNumber'], ids['ready'] + '?stage=2']
            for h in pages:
                pg.evaluate(GO, h); c = pg.evaluate(CHECK); probs = []
                if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
                if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
                if not c['lt'] or c['stages'] != 5: probs.append(f"no letter page or stepper ({c['stages']} stages)")
                if c['side'] > 0 or c['over']: probs.append(f"sideways scroll by {c['side']}px, {c['over']} parts past the edge")
                if len(c['h1']) != 1: probs.append(f"{len(c['h1'])} visible h1 {c['h1']}")
                if len(c['filled']) > 1 or c['allFilled'] > 1: probs.append(f"{c['allFilled']} filled buttons {c['filled']}")
                if h.startswith('#/do/') and not (c['mine'] and c['allFilled'] == 1): probs.append(f"my own step has no one filled button (mine {c['mine']}, filled {c['allFilled']})")
                if w < 900 and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
                if c['vape'] or c['amp']: probs.append('a banned word or an & in the committee name')
                if c['s7'] or c['words7']: probs.append('links to staff7 or names it')   # R-431: nothing in staff8 links to staff7
                if 'HIPHI Tracker' not in c['title'] or ' · ' not in c['title']: probs.append('title ' + c['title'])
                ok(not probs, f"{tag} {h[:34]} [stage {c['stage']}{' mine' if c['mine'] else ''}] {c['h1'][0][:40] if c['h1'] else ''}" + (': ' + ' ;; '.join(probs) if probs else ''))
                del errs[:]; del bad[:]
            # someone who holds no step on a letter sees where it stands and no filled button
            pg.evaluate(GO, ids['ready']); n = pg.evaluate(NOW)
            if who not in ('KR',): ok(not n['mine'] and not n['filled'] and 'files it' in n['text'] and 'I filed it' not in n['text'], f"{tag}: someone else's letter says where it stands, with no button ({n['text'][:70]!r})")
            ctx.close()

    # 320 wide, and the List Home's right pane
    ctx, pg, errs, bad = open_as(br, 'KR', 320, 700)
    for h in pg.evaluate(IDS)['mine']:
        pg.evaluate(GO, h); c = pg.evaluate(CHECK)
        ok(c['side'] <= 0 and not c['over'] and not errs, f"A 320 KR {h[:30]}: no sideways scroll at 320 (side {c['side']}, over {c['over']}) {errs[:1]}")
    ctx.close()
    ctx, pg, errs, bad = open_as(br, 'KR', 1440, 900, '&home=list')
    for h in pg.evaluate(IDS)['mine']:
        pg.evaluate(GO, h); c = pg.evaluate(CHECK)
        inpane = pg.evaluate("() => { const p = document.querySelector('#splitPane'), lt = p && p.querySelector('.lt'); if (!lt) return null; const r = lt.getBoundingClientRect(), d = lt.querySelector('.lt-head .due, .lt-head .lt-done'); return { w: Math.round(p.getBoundingClientRect().width), over: [...lt.querySelectorAll('*')].filter(e => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > p.getBoundingClientRect().right + 1).length }; }")
        ok(inpane and inpane['over'] == 0 and c['side'] <= 0 and len(c['h1']) == 1 and c['allFilled'] == 1 and not errs, f"A pane KR {h[:30]}: drawn in the List Home's right pane ({inpane}), one h1 {c['h1']}, one filled button, nothing past the pane {errs[:1]}")
    if pg.evaluate("() => !!document.querySelector('#splitPane .lt')"): shot(pg, 'pane_list_home_1440')
    ctx.close()

    # ================= B. the flows =================
    # ---- B1 KV resubmits; Undo; resubmits; then NT approves it; Undo; approves ----
    ctx, pg, errs, bad = open_as(br, 'KV')
    sid = pg.evaluate("() => window.__staff8.ctx.steps().find(s => s.kind === 'resubmit').id")
    pg.evaluate(GO, '#/do/' + sid); n = pg.evaluate(NOW)
    ok(n['stage'] == 2 and n['mine'] and n['filled'] == ['Resubmit'] and 'Sent back with a note' in n['text'] and 'Cite the 2024 BRFSS' in n['text'] and 'Open the letter' in n['text'] and 'position' in n['text'] and 'Talking points' in n['text'], f"B1 KV resubmit: stage 2 Write with the reviewer's note on top, the Doc row, the position, talking points folded, one filled Resubmit ({n['filled']})")
    ok(n['due'].startswith('Resubmit now') and 'The Capitol’s deadline is today 2:00 PM, in ' in n['due'], f"B1 KV resubmit: his own time has gone, so the due box says Resubmit now over the Capitol's deadline (R-431 F7) ({n['due']!r})")
    shot(pg, 'write_resubmit_KV_1440')
    k0 = pg.evaluate(KINDS)
    n = act(pg, 'send', ST(3)); k1 = pg.evaluate(KINDS)
    ok(n['stage'] == 3 and not n['mine'] and 'approves it' in n['text'] and 'needed by' in n['text'] and 'take-back' in n['acts'] and n['undo'] and 'resubmitted for approval' in n['toast'], f"B1 KV after Resubmit: stage 3 says who has it and by when, with Take it back and a 10 second Undo ({n['text'][:90]!r}; toast {n['toast']!r})")
    ok(any(x.startswith('resubmit SB 3076') for x in k0) and not any('SB 3076' in x for x in k1) and 'next for you' in n['text'].lower(), f"B1 KV after Resubmit: the step left my list and the page says what is next ({k0} -> {k1})")
    shot(pg, 'approval_waiting_writer_KV_1440')
    n = undo(pg, ST(2)); k2 = pg.evaluate(KINDS)
    ok(n['stage'] == 2 and n['mine'] and n['filled'] == ['Resubmit'] and 'Cite the 2024 BRFSS' in n['text'] and k2 == k0, f"B1 KV Undo: the letter is back with its note and the step is mine again ({k2})")
    act(pg, 'send', ST(3)); pg.wait_for_timeout(200)
    ok(not errs and not bad, f'B1 KV: no errors, nothing left the browser {errs[:2]} {bad[:2]}'); del errs[:]
    switch(pg, 'NT', '#/do/' + sid); n = pg.evaluate(NOW)
    ok(n.get('stage') == 3 and n['mine'] and n['filled'] == ['Approve'] and 'back-open' in n['acts'] and 'Kevin wrote this and sent it for approval' in n['text'] and 'Open the letter' in n['text'], f"B1 NT: Kevin's resubmitted letter is now Nate's to approve: the Doc row, Approve filled, Send back quiet ({n.get('filled')}, {n.get('text', '')[:60]!r})")
    shot(pg, 'approval_approver_NT_1440')
    n = act(pg, 'approve', "() => !document.querySelector('main .lt [data-act=approve]')"); k = pg.evaluate(KINDS)
    ok(n['h'].startswith('Approved.') and n['undo'] and 'Approved' in n['toast'] and not any('SB 3076' in x for x in k) and 'next for you' in n['text'].lower() and n['filled'] and n['filled'][0].startswith('Next step'), f"B1 NT after Approve: says Approved and who has it next, what is next for Nate, Undo on offer ({n['h']!r}, {n['filled']})")
    shot(pg, 'approved_next_NT_1440')
    n = undo(pg, "() => !!document.querySelector('main .lt [data-act=approve]')")
    ok(n['stage'] == 3 and n['mine'] and n['filled'] == ['Approve'], f"B1 NT Undo: the approval is taken back and Approve is there again ({n['filled']})")
    ok(not errs and not bad, f'B1 NT: no errors {errs[:2]}'); ctx.close()

    # ---- B2 KR: send back needs a note; Undo brings the note back; then Approve ----
    ctx, pg, errs, bad = open_as(br, 'KR')
    sid = pg.evaluate("() => window.__staff8.ctx.steps().find(s => s.kind === 'approve').id")
    pg.evaluate(GO, '#/do/' + sid)
    pg.locator('main .lt [data-act="back-open"]').click(); pg.wait_for_timeout(100); n = pg.evaluate(NOW)
    ok(n['filled'] == ['Send back with this note'] and pg.evaluate("() => document.activeElement.id") == 'ltNote', f"B2 KR Send back: the note opens with the focus in it and one filled button ({n['filled']})")
    pg.locator('main .lt [data-act="back-send"]').click(); pg.wait_for_timeout(100)
    ok(pg.locator('#ltNoteErr').is_visible() and pg.evaluate(NOW)['stage'] == 3, 'B2 KR Send back: an empty note is refused, in words')
    shot(pg, 'approval_sendback_note_KR_1440')
    pg.locator('#ltNote').fill('Add the cost estimate to the second paragraph.')
    n = act(pg, 'back-send', ST(2)); k = pg.evaluate(KINDS)
    ok(n['stage'] == 2 and not n['mine'] and n['h'].startswith('Sent back to Kevin') and 'Add the cost estimate' in n['text'] and n['undo'] and not any(x == 'approve HB 1523' for x in k), f"B2 KR after Send back: stage 2, Sent back to Kevin with the note, off my list, Undo on offer ({n['h']!r}; {k})")
    n = undo(pg, ST(3))
    ok(n['stage'] == 3 and n['mine'] and pg.locator('#ltNote').input_value() == 'Add the cost estimate to the second paragraph.' and n['filled'] == ['Send back with this note'], f"B2 KR Undo: back to approval with the words typed still there ({n['filled']})")
    pg.locator('main .lt [data-act="back-cancel"]').click(); pg.wait_for_timeout(100)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    ok(pg.evaluate("() => location.hash") in ('#/', ''), 'B2 KR: Escape goes back to where I came from'); pg.evaluate(GO, '#/do/' + sid)
    n = act(pg, 'approve', "() => !document.querySelector('main .lt [data-act=approve]')")
    ok(n['h'].startswith('Approved.') and ('second look' in n['h'] or 'to file' in n['h']) and n['undo'], f"B2 KR after Approve: {n['h']!r}")
    ok(not errs and not bad, f'B2 KR: no errors {errs[:2]}'); ctx.close()

    # ---- B3 KR files: In person, I filed it, Undo, file again, look back ----
    ctx, pg, errs, bad = open_as(br, 'KR')
    sid = pg.evaluate("() => window.__staff8.ctx.steps().find(s => s.kind === 'file').id")
    pg.evaluate(GO, '#/do/' + sid); n = pg.evaluate(NOW)
    rows = pg.locator('main .lt .lt-steps > li h3').all_inner_texts()
    ok(n['stage'] == 4 and n['filled'] == ['I filed it'] and rows == ['Save the letter as a PDF', 'Open the Capitol’s testimony page', 'Choose the position and how you will testify'] and pg.locator('.lt-seg [role=radio]').all_inner_texts() == ['Written only', 'In person', 'On Zoom'], f"B3 KR file: the three numbered rows and one filled button, I filed it (spec 6.4) ({rows}, {n['filled']})")
    ok(n['due'].startswith('File now') and 'The Capitol’s deadline is today 10:00 AM, in ' in n['due'], f"B3 KR file: her own time (8:00 AM) has gone, so the due box says File now over the Capitol's deadline (R-431 F7) ({n['due']!r})")
    shot(pg, 'file_KR_1440')
    pg.locator('main .lt .lt-steps [data-act="capitol"]').click(); pg.wait_for_timeout(150); n = pg.evaluate(NOW)
    ok('does not open' in n['toast'] and len(ctx.pages) == 1 and n['filled'] == ['I filed it'], f"B3 KR file: the practice copy opens no Capitol page; I filed it stays the filled button ({n['filled']})")
    pg.locator('.lt-seg [data-how="person"]').click(); pg.wait_for_function("() => document.querySelector('.lt-seg [data-how=person]')?.getAttribute('aria-checked') === 'true'", timeout=5000)
    going = pg.evaluate("() => { const c = window.__staff8.ctx, s = c.steps().find(x => x.kind === 'file'); return (c.S.attend[s.hearing.id] || []).includes(c.me.id); }")
    ok(going and 'going' in pg.evaluate(NOW)['toast'], f"B3 KR file: In person records I'm going through the data layer ({pg.evaluate(NOW)['toast']!r})")
    k0 = pg.evaluate(KINDS)
    n = act(pg, 'file', ST(5)); k1 = pg.evaluate(KINDS)
    ok(n['stage'] == 5 and n['h'] == 'Filed.' and 'Filed by you' in n['text'] and 'off your list until the hearing' in n['text'] and n['undo'] and 'FILED' in n['due'].upper() and not any('SB 3025' in x for x in k1), f"B3 KR after I filed it: stage 5 Filed, who and when, off the list ({n['text'][:90]!r}; {k0} -> {k1})")
    shot(pg, 'filed_KR_1440')
    n = undo(pg, ST(4)); ok(n['stage'] == 4 and n['filled'] == ['I filed it'] and pg.evaluate(KINDS) == k0, 'B3 KR Undo: the filing is taken back and the step is mine again')
    n = act(pg, 'file', ST(5))
    pg.locator('main .lt .stepper li:nth-child(3) a').click(); pg.wait_for_function("() => document.querySelector('main .lt').dataset.view === '3'"); n = pg.evaluate(NOW)
    ok(n['view'] == 3 and n['stage'] == 5 and n['h'] == 'Approved.' and 'approved it' in n['text'] and 'Looking back' in n['text'] and not n['filled'], f"B3 KR: a done stage opens to look back, read-only ({n['text'][:70]!r})")
    shot(pg, 'lookback_approval_KR_1440')
    pg.locator('main .lt [data-act="look-now"]').click(); pg.wait_for_function("() => document.querySelector('main .lt').dataset.view === '5'")
    pg.locator('main .lt .stepper li:nth-child(1) a').click(); pg.wait_for_function("() => document.querySelector('main .lt').dataset.view === '1'"); n = pg.evaluate(NOW)
    ok(n['h'] == 'A hearing was set.' and 'The Capitol’s deadline' in n['text'] and 'Whose it is' in n['text'] and 'Also on this agenda' in n['text'], 'B3 KR: looking back at The notice shows the hearing facts')
    pg.locator('main .backbar .back').click(); pg.wait_for_function("() => document.querySelector('main .lt')?.dataset.view === '5'"); pg.wait_for_timeout(250)
    ok('stage=' not in pg.evaluate("() => location.hash") and '/do/' in pg.evaluate("() => location.hash"), f"B3 KR: Back from a looked-back stage returns to the stage the letter is at ({pg.evaluate('() => location.hash')[-14:]})")
    pg.locator('main .backbar .back').click(); pg.wait_for_timeout(250)
    ok(pg.evaluate("() => location.hash") in ('#/', ''), f"B3 KR: Back again leaves the letter for where I came from ({pg.evaluate('() => location.hash')})")
    ok(not errs and not bad, f'B3 KR: no errors {errs[:2]}'); ctx.close()

    # ---- B4 JS gives the second look ----
    ctx, pg, errs, bad = open_as(br, 'JS')
    sid = pg.evaluate("() => window.__staff8.ctx.steps().find(s => s.kind === 'second').id")
    pg.evaluate(GO, '#/do/' + sid); n = pg.evaluate(NOW)
    ok(n['stage'] == 3 and n['state'] == 'second' and n['h'] == 'Give it a second look.' and n['filled'] == ['Approve'] and 'reviewer' in n['text'] and 'approved it' in n['text'], f"B4 JS second look: the same page, named Second look, with why it is hers ({n['text'][:80]!r})")
    shot(pg, 'second_look_JS_1440')
    n = act(pg, 'approve', ST(4))
    ok(n['stage'] == 4 and not n['mine'] and n['h'].startswith('Approved. It goes to') and 'to file' in n['h'] and 'files it' in n['text'] and n['undo'], f"B4 JS after Approve: {n['h']!r}, then what is next")
    n = undo(pg, ST(3)); ok(n['stage'] == 3 and n['mine'] and n['filled'] == ['Approve'], 'B4 JS Undo: the second look is hers again')
    ok(not errs and not bad, f'B4 JS: no errors {errs[:2]}'); ctx.close()

    # ---- B5 KV, the writer waiting on approval: Take it back ----
    ctx, pg, errs, bad = open_as(br, 'KV')
    pg.evaluate(GO, pg.evaluate(IDS)['approval']); n = pg.evaluate(NOW)
    ok(n['stage'] == 3 and not n['mine'] and not n['filled'] and 'approves it' in n['text'] and 'needed by' in n['text'] and 'take-back' in n['acts'] and n['due'].upper().startswith('WITH KRIS OR NATE') and not n['due'].upper().startswith('APPROVE BY') and 'Nothing for you to do.' in n['due'], f"B5 KV waiting: says who has it and by when, with a quiet Take it back; the box is the calm With Kris or Nate (P1) ({n['text'][:90]!r}; {n['due'][:60]!r})")
    n = act(pg, 'take-back', ST(2))
    ok(n['stage'] == 2 and n['mine'] and n['filled'] == ['Send for approval'] and any(x == 'write HB 1523' for x in pg.evaluate(KINDS)) and n['undo'], f"B5 KV Take it back: the letter is mine to write again ({pg.evaluate(KINDS)})")
    n = undo(pg, ST(3)); ok(n['stage'] == 3 and 'take-back' in n['acts'] and not any('HB 1523' in x for x in pg.evaluate(KINDS)), 'B5 KV Undo: it is waiting for approval again')
    ok(not errs and not bad, f'B5 KV: no errors {errs[:2]}'); ctx.close()

    # ---- B6 KV: "Did we file?" (an approved letter whose hearing has started; made by moving the hearing's time in memory) ----
    for ans in ('yes', 'no'):
        ctx, pg, errs, bad = open_as(br, 'KV')
        sid = pg.evaluate("""() => { const c = window.__staff8.ctx, s = c.steps().find(x => x.kind === 'file'); s.hearing.scheduled_at = new Date(Date.now() - 36e5).toISOString(); c.refresh();
          const m = c.steps().find(x => x.kind === 'missed'); return m ? m.id : ''; }""")
        ok(bool(sid), f'B6 KV missed {ans}: an approved letter whose hearing started gives a Did we file? step')
        if not sid: ctx.close(); continue
        pg.evaluate(GO, '#/do/' + sid); n = pg.evaluate(NOW)
        ok(n['h'] == 'Did we file?' and n['filled'] == ['Yes, filed'] and 'not-filed' in n['acts'] and 'Nothing says it was filed' in n['text'] and 'hearing started' in n['due'].lower(), f"B6 KV missed {ans}: one question, Yes, filed filled and No quiet, said plainly ({n['text'][:80]!r})")
        if ans == 'yes':
            shot(pg, 'missed_did_we_file_KV_1440')
            n = act(pg, 'yes-filed', ST(5))
            ok(n['stage'] == 5 and 'after the hearing started' in n['text'] and n['undo'] and not any(x.startswith('missed') for x in pg.evaluate(KINDS)), f"B6 KV missed yes: recorded as filed, and it says it was recorded after the hearing started ({n['text'][:110]!r})")
            shot(pg, 'filed_late_KV_1440')
            n = undo(pg, ST(4)); ok(n['h'] == 'Did we file?', 'B6 KV missed yes: Undo brings the question back')
        else:
            n = act(pg, 'not-filed', "() => document.querySelector('main .lt #ltH')?.innerText === 'Not filed.'")
            ok(n['h'] == 'Not filed.' and not n['undo'] and not n['filled'][:1] == ['Yes, filed'] and not any(x.startswith('missed') for x in pg.evaluate(KINDS)), f"B6 KV missed no: one line on the timeline, no Undo, the step is gone ({n['text'][:80]!r})")
        ok(not errs and not bad, f'B6 KV missed {ans}: no errors {errs[:2]}'); ctx.close()

    # ---- B7 NT: a hearing with no letter yet: The notice, Start writing ----
    ctx, pg, errs, bad = open_as(br, 'NT')
    # Kris leads HB 1839 since R-441: Nate is given it here, in memory, because this part is about an admin's own letter
    pg.evaluate("() => { const c = window.__staff8.ctx, S = c.S, b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'HB1839'); S.assignments[b.id] = [S.me.id]; c.refresh(); }")
    sid = pg.evaluate("() => window.__staff8.ctx.steps().find(s => s.kind === 'write' && !s.draft).id")
    pg.evaluate(GO, '#/do/' + sid); n = pg.evaluate(NOW)
    ok(n['stage'] == 1 and n['h'] == 'A hearing was set.' and n['filled'] == ['Start writing'] and all(x in n['text'] for x in ['Committee', 'Hearing', 'The Capitol’s deadline', 'Our own times', 'Notice', 'Also on this agenda', 'Whose it is', 'because you lead']) and 'SEND FOR APPROVAL BY' in n['due'].upper() and 'Capitol' in n['due'], f"B7 NT notice: everything from the Legislature, whose it is, the team's time first ({n['due']!r})")
    shot(pg, 'notice_NT_1440')
    n = act(pg, 'start', ST(2))
    ok(n['stage'] == 2 and n['mine'] and n['filled'] == ['Send for approval'] and 'Open the letter' in n['text'], f"B7 NT Start writing: the letter is made and Write opens ({n['filled']})")
    shot(pg, 'write_NT_1440')
    n = act(pg, 'send', ST(3))   # an admin may approve a letter he sent himself (the data layer's rule), so Nate's next step on it is Approve
    ok(n['stage'] == 3 and n['undo'] and 'sent for approval' in n['toast'] and n['filled'] == ['Approve'] and 'You wrote it' in n['text'], f"B7 NT Send for approval: stage 3, Undo on offer ({n['text'][:70]!r})")
    pg.evaluate(GO, '#/do/no-such-step'); ok('done or no longer yours' in pg.evaluate("() => document.querySelector('main').innerText"), 'B7: a step id that names no letter gets the frame\'s calm page')
    pg.evaluate(GO, '#/letter/HB0000/nope'); ok('could not find' in pg.evaluate("() => document.querySelector('main').innerText"), 'B7: a letter address that names nothing gets the frame\'s not-found page')
    ok(not errs and not bad, f'B7 NT: no errors {errs[:2]}'); ctx.close()

    # ================= C. the phone: the same pages, for the screenshots and one flow =================
    ctx, pg, errs, bad = open_as(br, 'KR', 390, 844)
    ids = pg.evaluate(IDS); mine = pg.evaluate("() => Object.fromEntries(window.__staff8.ctx.steps().filter(s => /^t-/.test(s.id)).map(s => [s.kind + (s.late ? '_late' : ''), '#/do/' + s.id]))")
    for name, h in [('write_resubmit_late_KR', mine.get('resubmit_late')), ('file_KR', mine.get('file')), ('approval_approver_KR', mine.get('approve')), ('notice_other_KR', ids['fresh']), ('filed_past_KR', ids['filed'])]:
        if not h: continue
        pg.evaluate(GO, h); shot(pg, f'{name}_390')
    pg.evaluate(GO, mine['file']); n = act(pg, 'file', ST(5))
    ok(n['stage'] == 5 and n['undo'], 'C 390 KR: I filed it works on the phone')
    tb = pg.evaluate("() => { const t = document.getElementById('toast').getBoundingClientRect(), f = [...document.querySelectorAll('main .btn.filled')].map(b => b.getBoundingClientRect()).filter(r => r.width); return f.every(r => r.bottom <= t.top || r.top >= t.bottom); }")
    ok(tb and not errs, f'C 390 KR: the toast does not cover the filled button {errs[:1]}')
    shot(pg, 'filed_KR_390')
    ctx.close()
    if SHOTS:
        for who, key, name in [('KV', 'approval', 'approval_waiting_writer_KV'), ('MR', 'ready', 'file_someone_else_MR'), ('JS', None, 'second_look_JS')]:
            ctx, pg, errs, bad = open_as(br, who, 390, 844)
            h = pg.evaluate(IDS)[key] if key else '#/do/' + pg.evaluate("() => window.__staff8.ctx.steps().find(s => s.kind === 'second').id")
            pg.evaluate(GO, h); shot(pg, f'{name}_390'); ctx.close()
        for who, key, name in [('MR', 'ready', 'file_someone_else_MR'), ('KR', 'filed', 'filed_past_KR'), ('KR', None, 'write_resubmit_late_KR')]:
            ctx, pg, errs, bad = open_as(br, who, 1440, 900)
            h = pg.evaluate(IDS)[key] if key else '#/do/' + pg.evaluate("() => window.__staff8.ctx.steps().find(s => s.kind === 'resubmit' && s.late).id")
            pg.evaluate(GO, h); shot(pg, f'{name}_1440'); ctx.close()
    # ================= D. the fix round: the foot, the approver's one wording, Take it back, Back's names, the hearing link =================
    FOOT = """() => { const f = document.querySelector('main .lt .lt-foot'); if (!f) return null; const b = [...f.querySelectorAll('.btn.filled')].find(x => x.getBoundingClientRect().width > 0), r = b && b.getBoundingClientRect(), fr = f.getBoundingClientRect();
      const tb = document.querySelector('.tabbar')?.getBoundingClientRect(), lim = tb && tb.height ? tb.top : innerHeight, n = f.querySelector('.lt-fnote')?.getBoundingClientRect(), c = (document.querySelector('.split-pane') || document.querySelector('main')).getBoundingClientRect();
      return { btn: b ? b.innerText.trim() : '', seen: !!r && r.top >= 0 && r.bottom <= lim + 0.5 && (!n || n.bottom <= lim + 0.5), wide: Math.abs(fr.left - c.left) < 1 && Math.abs(fr.right - c.right) < 1, sticky: getComputedStyle(f).position, h2: getComputedStyle(document.querySelector('main .lt .lt-h')).fontSize }; }"""
    CLEAR = """() => { const el = document.getElementById('toast'), t = el.getBoundingClientRect(), f = document.querySelector('main .lt .lt-foot')?.getBoundingClientRect(); return el.classList.contains('on') && (!f || t.bottom <= f.top + 0.5 || t.top >= f.bottom - 0.5); }"""
    BACKW = "() => ([...document.querySelectorAll('main a, main button')].map(a => a.innerText.trim()).find(t => /^Back to/.test(t)) || '')"
    STEP = "([k, n]) => { const s = window.__staff8.ctx.steps().find(s => s.kind === k && (!n || s.id.includes(n))); return s ? '#/do/' + s.id : ''; }"
    for w, hgt in SIZES:
        for who, kind, no, label in [('KR', 'resubmit', 'HB1562', 'Resubmit'), ('KR', 'file', 'SB3025', 'I filed it'), ('NT', 'approve', '', 'Approve'), ('JS', 'second', '', 'Approve')]:
            ctx, pg, errs, bad = open_as(br, who, w, hgt)
            h = pg.evaluate(STEP, [kind, no])
            if not h: ok(False, f'D {w} {who}: no {kind} step to open'); ctx.close(); continue
            pg.evaluate(GO, h); pg.wait_for_timeout(250); f = pg.evaluate(FOOT)
            ok(f and f['btn'] == label and f['seen'] and f['wide'] and f['sticky'] == 'sticky' and f['h2'] == '24px' and not errs, f"D {w}x{hgt} {who} {kind}: '{label}' and its line are in view when the stage opens, in a foot the width of the page; the heading is 24px ({f})")
            if kind == 'file':
                pg.evaluate("() => window.__staff8.toast('A word from the app.', { undo: () => {} })"); pg.wait_for_timeout(350)
                ok(pg.evaluate(CLEAR), f'D {w}x{hgt} {who}: the toast sits clear of the foot')
            ctx.close()
    for w, hgt in [(1440, 900), (390, 844)]:
        ctx, pg, errs, bad = open_as(br, 'KR', w, hgt)
        h = pg.evaluate(STEP, ['resubmit', 'HB1562']); pg.evaluate(GO, h); pg.wait_for_timeout(200)
        T = "() => ({ kick: document.querySelector('main .lt .kick').innerText, fnote: document.querySelector('main .lt .lt-fnote')?.innerText || '', stands: document.querySelector('main .lt .lt-stands')?.innerText || '', note: document.querySelector('main .lt .lt-note')?.innerText || '', links: [...document.querySelectorAll('main .lt .lt-facts a')].map(a => a.innerText.trim() + ' ' + a.getAttribute('href')), h1: document.querySelector('main h1').innerText })"
        t0 = pg.evaluate(T); who0 = t0['fnote'].rstrip('.')
        ok(t0['kick'].upper().startswith('RESUBMIT TESTIMONY · SENATE HEALTH AND HUMAN SERVICES') and 'HB 1562' in t0['h1'], f"D {w} S3: the kicker names the act and the committee ({t0['kick']!r})")
        ok('approves it' in who0 and 'Lead with the fiscal note' in t0['note'], f"D {w}: before sending, who approves ({who0!r}) and the approver's note")
        hl = [x for x in t0['links'] if x.startswith('Open the hearing #/calendar/hearing/')]
        ok(len(hl) == 1, f"D {w} S8: the letter links to its hearing page ({t0['links']})")
        # a done stage has its own address; the browser's Back returns to the stage the letter is at
        pg.locator('main .lt .stepper li:nth-child(1) a').click(); pg.wait_for_function("() => document.querySelector('main .lt')?.dataset.view === '1'"); pg.wait_for_timeout(150)
        ok('?stage=1' in pg.evaluate('location.hash') and pg.evaluate(BACKW) == 'Back to the HB 1562 letter', f"D {w} WALKH-10: looking back is in the address ({pg.evaluate('location.hash')[-10:]}; {pg.evaluate(BACKW)!r})")
        pg.go_back(); pg.wait_for_function("() => document.querySelector('main .lt')?.dataset.view === '2'"); pg.wait_for_timeout(150)
        ok(pg.evaluate('location.hash') == h, f'D {w} WALKH-10: the browser\'s Back returns to the current stage')
        # Back's trail names this page "the letter" on the hearing page and on the bill's own page
        pg.locator('main .lt .lt-facts a[href^="#/calendar/hearing/"]').click(); pg.wait_for_function("() => !document.querySelector('main .lt')"); pg.wait_for_timeout(250)
        ok(pg.evaluate(BACKW) == 'Back to the HB 1562 letter' and 'Senate Health and Human Services' in pg.evaluate("() => document.querySelector('main h1')?.innerText || ''"), f"D {w} S8: Open the hearing lands on the hearing page ({pg.evaluate(BACKW)!r})")
        pg.go_back(); pg.wait_for_selector('main .lt'); pg.wait_for_timeout(150)
        pg.locator('main .lt .lt-facts a[href^="#/bill"]').click(); pg.wait_for_function("() => !document.querySelector('main .lt')"); pg.wait_for_timeout(250)
        ok(pg.evaluate(BACKW) == 'Back to the HB 1562 letter', f"D {w} S3: on the bill's own page Back names the letter, not the bill alone ({pg.evaluate(BACKW)!r})")
        pg.go_back(); pg.wait_for_selector('main .lt'); pg.wait_for_timeout(150)
        # resubmit: the same words for who approves; then Take it back puts the note and Resubmit back
        n = act(pg, 'send', ST(3)); t1 = pg.evaluate(T)
        ok(t1['stands'].startswith(who0) and 'HB 1562 resubmitted for approval' in n['toast'], f"D {w} WALKH-2: after sending, the same words for who approves ({t1['stands']!r}); the toast names its bill ({n['toast']!r})")
        pg.evaluate("() => document.getElementById('toast').classList.remove('on')")
        n = act(pg, 'take-back', ST(2)); t2 = pg.evaluate(T)
        ok(n['filled'] == ['Resubmit'] and 'Lead with the fiscal note' in t2['note'] and t2['kick'].upper().startswith('RESUBMIT') and t2['fnote'].rstrip('.') == who0, f"D {w} WALKH-5: Take it back restores the note and the Resubmit step ({n['filled']}, {t2['note'][:40]!r})")
        pg.wait_for_timeout(450)   # the toast's own move-in is over
        where = pg.evaluate("() => { const el = document.getElementById('toast'), t = el.getBoundingClientRect(), f = document.querySelector('main .lt .lt-foot')?.getBoundingClientRect(); return [el.className, Math.round(t.top), Math.round(t.bottom), f ? Math.round(f.top) : null, el.getAttribute('style'), scrollY]; }")
        ok(pg.evaluate(CLEAR), f'D {w} WALKH-7: the toast is clear of the foot after Take it back ({where})')
        ok(not errs and not bad, f'D {w} KR: no errors {errs[:2]}'); ctx.close()

    # ================= E. R-431 fix round, WALKL-5: on File the Capitol's page is opened once, from row 2; "I filed it" is the filled button =================
    # The spec (R-430 section 6, item 4): row 2 "Open the Capitol's testimony page" is the one exit; then "I filed it" (filled) records it.
    # The foot holds that one button from the start (coral with 59 minutes left), and opening the Capitol's page changes nothing on this one.
    FILE = """() => { const f = document.querySelector('main .lt .lt-foot'), seen = b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight && r.bottom > 0; };
      const tb = document.querySelector('.tabbar')?.getBoundingClientRect(), lim = tb && tb.height ? tb.top : innerHeight;
      return { foot: [...f.querySelectorAll('.btn')].map(b => b.innerText.trim() + (b.classList.contains('filled') ? ' [filled]' : ' [quiet]')), hot: [...f.querySelectorAll('.btn.hot')].map(b => b.innerText.trim()),
        small: [...f.querySelectorAll('.btn')].filter(b => b.getBoundingClientRect().height < 43.5).length,
        in: [...f.querySelectorAll('.btn')].every(b => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= lim + 0.5 && r.right <= innerWidth; }),
        note: f.querySelector('.lt-fnote').innerText.trim(), filled: [...document.querySelectorAll('.btn.filled')].filter(seen).map(b => b.innerText.trim()),
        caps: [...document.querySelectorAll('main [data-act=capitol]')].map(b => b.innerText.trim() + ' ' + b.className + ' ' + (b.closest('.lt-steps > li:nth-child(2)') ? 'row2' : 'elsewhere')),
        side: document.documentElement.scrollWidth - innerWidth }; }"""
    for w, hgt in [(1440, 900), (390, 844), (320, 700)]:
        ctx, pg, errs, bad = open_as(br, 'KR', w, hgt)
        ctx.route('**/capitol.hawaii.gov/**', lambda r: r.abort())
        pg.evaluate(GO, pg.evaluate(STEP, ['file', 'SB3025'])); pg.wait_for_timeout(250); f = pg.evaluate(FILE)
        tiny = w < 360   # at 320 wide the check is the one button and no sideways scroll; the page's head is too tall there for any stage's foot to be in view on opening
        if tiny: pg.evaluate("() => document.querySelector('main .lt .lt-foot').scrollIntoView({ block: 'end' })"); pg.wait_for_timeout(150); f = pg.evaluate(FILE)
        ok(f['foot'] == ['I filed it [filled]'] and f['filled'] == ['I filed it'] and f['hot'] == ['I filed it'] and f['in'] and not f['small'] and f['side'] <= 0,
           f"E {w}x{hgt} WALKL-5: the foot's one button is I filed it, filled (coral, 59 min left), in view ({f['foot']}, side {f['side']})")
        ok(f['caps'] == ['Open capitol.hawaii.gov btn quiet row2'] and 'once the letter is in' in f['note'] and 'Undo' in f['note'], f"E {w} WALKL-5: the Capitol's page is one quiet button, in row 2 only; the foot's line says when to press I filed it ({f['caps']}, {f['note']!r})")
        if (w, hgt) == (390, 844): shot(pg, 'file_KR_390')
        pg.locator('main .lt .lt-steps [data-act="capitol"]').click(); pg.wait_for_timeout(250)
        extra = len(ctx.pages) - 1
        for x in ctx.pages[1:]: x.close()
        f2 = pg.evaluate(FILE); t = pg.evaluate(NOW)['toast']
        ok(f2['foot'] == f['foot'] and f2['filled'] == ['I filed it'] and 'does not open' in t and not extra and not any('capitol.hawaii.gov' in u for u in bad), f"E {w}x{hgt} WALKL-5: row 2's button opens nothing in the practice copy and the foot stays I filed it ({f2['foot']}, {t!r})")
        if (w, hgt) == (1440, 900): shot(pg, 'file_KR_after_capitol_1440')
        pg.evaluate("() => document.getElementById('toast').classList.remove('on')")
        n = act(pg, 'file', ST(5)); ok(n['stage'] == 5 and n['h'] == 'Filed.' and n['undo'], f'E {w} WALKL-5: I filed it files, with Undo')
        n = undo(pg, ST(4)); ok(n['stage'] == 4 and n['filled'] == ['I filed it'], f"E {w} WALKL-5: Undo brings the step back with I filed it filled ({n['filled']})")
        ok(not errs, f'E {w} KR: no errors {errs[:2]}'); ctx.close()

    # ================= F. R-431 (LINKS): a letter on a bill nobody leads: Give it to someone opens Team's Give to, in staff8 =================
    # HB 1839's coming hearing has no letter yet; its lead (and any coalition helper) is taken off in memory, so nobody holds the letter.
    # May Rose holds no step on it, so she sees where it stands: "Nobody leads HB 1839 yet." and the notice's "No owner yet."
    NOBODY = """() => { const c = window.__staff8.ctx, S = c.S, b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'HB1839');
      S.assignments[b.id] = []; if (S.billCampaigns) S.billCampaigns[b.id] = []; c.refresh(); return '#/team/give/' + encodeURIComponent(b.id); }"""
    GIVE = "() => [...document.querySelectorAll('main .lt a')].filter(a => /Give it to someone/.test(a.innerText)).map(a => [a.innerText.trim(), a.getAttribute('href'), a.target || ''])"
    for w, hgt in [(1440, 900), (390, 844)]:
        ctx, pg, errs, bad = open_as(br, 'MR', w, hgt)
        want = pg.evaluate(NOBODY); pg.evaluate(GO, pg.evaluate(IDS)['fresh']); pg.wait_for_timeout(150)
        g = pg.evaluate(GIVE); c = pg.evaluate(CHECK); t = pg.evaluate("() => document.querySelector('main .lt')?.innerText || ''")
        ok(len(g) == 2 and all(x == ['Give it to someone', want, ''] for x in g) and 'Nobody leads HB 1839 yet.' in t and 'No owner yet.' in t and not c['s7'] and not c['words7'] and not errs and not bad,
           f"F {w}x{hgt} MR: a letter nobody leads says so, and Give it to someone opens {want} here ({g}) {errs[:1]}")
        shot(pg, f'nobody_leads_MR_{w}')
        ctx.close()

    # ================= G. R-431 fix round, WALKL-1: a hearing of a bill we only monitor has no testimony planned =================
    MON = """() => { const S = window.__staff8.ctx.S, b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'SB17'), h = S.hearings.find(h => h.bill_id === b.id && new Date(h.scheduled_at) > Date.now());
      return { href: '#/letter/' + b.id + '/' + h.id, pos: b.position }; }"""
    for w, hgt in [(1440, 900), (390, 844)]:
        ctx, pg, errs, bad = open_as(br, 'JM', w, hgt)
        mon = pg.evaluate(MON); pg.evaluate(GO, mon['href']); pg.wait_for_timeout(150)
        n = pg.evaluate(NOW); c = pg.evaluate(CHECK); whole = pg.evaluate("() => document.querySelector('main .lt')?.innerText || ''")
        probs = [x for x, bad_ in [('a due box', bool(n.get('due'))), ('"write its testimony"', 'write its testimony' in whole), ('"not started it"', 'not started it' in whole),
                                   ('our own times', 'Our own times' in whole or 'SEND FOR APPROVAL BY' in whole.upper()), ('no bill page words', 'We monitor this bill, so no testimony is planned.' not in whole),
                                   ('a filled button', bool(n.get('filled'))), ('Start writing', 'Start writing' in whole)] if bad_]
        ok(mon['pos'] == 'monitor' and n.get('stage') == 1 and not probs and len(c['h1']) == 1 and c['side'] <= 0 and not errs and not bad,
           f"G {w}x{hgt} JM WALKL-1: SB 17 (Monitor) says no testimony is planned, with no due box, team times or writer {probs} {errs[:1]}")
        shot(pg, f'letter_monitor_JM_{w}')
        ctx.close()

    # ================= H. R-431 final fix round: F7 "now", F4 one approval time =================
    DUEX = """() => { const d = document.querySelector('main .lt-head .due'); return d ? { text: d.innerText.replace(/\\n+/g, ' | '), hot: d.classList.contains('hot'), now: d.classList.contains('now'),
      right: Math.round(d.getBoundingClientRect().right - document.documentElement.clientWidth) } : null; }"""
    for w, hgt in [(1440, 900), (390, 844)]:
        T = f'H {w}x{hgt}'
        ctx, pg, errs, bad = open_as(br, 'KV', w, hgt)
        sid = pg.evaluate("() => window.__staff8.ctx.steps().find(s => s.kind === 'resubmit' && s.no === 'SB 3076').id")
        pg.evaluate(GO, '#/do/' + sid); d = pg.evaluate(DUEX); c = pg.evaluate(CHECK)
        ok(d and d['hot'] and d['now'] and d['text'].startswith('Resubmit now | The Capitol’s deadline is today 2:00 PM, in ') and 'BY' not in d['text'].upper().split('|')[0] and d['right'] <= 0,
           f"{T} F7 KV SB 3076: Resubmit now in coral, the Capitol's deadline and the time to it under ({d})")
        ok(len(c['h1']) == 1 and c['side'] <= 0 and len(c['filled']) <= 1, f"{T} F7 KV SB 3076: one h1, no sideways scroll, one filled button ({c['h1']}, {c['side']}, {c['filled']})")
        shot(pg, f'F7_resubmit_now_KV_{w}')
        ids = pg.evaluate(IDS); pg.evaluate(GO, ids['approval']); d0 = pg.evaluate(DUEX)
        ok(d0 and not d0['hot'] and d0['text'].startswith('WITH KRIS OR NATE | They approve by today 11:00 AM'), f"{T} F7/P1 KV HB 1523 waiting: the approvers' own time is still ahead, said calmly to the writer, who cannot approve ({d0})")
        n = act(pg, 'take-back', ST(2)); d = pg.evaluate(DUEX)
        ok(d and d['hot'] and d['text'].startswith('Send for approval now | The Capitol’s deadline is today 3:00 PM, in ') and d['right'] <= 0,
           f"{T} F7 KV HB 1523 after Take it back: Send for approval now in coral, never a calm Send for approval by 3:00 PM ({d})")
        shot(pg, f'F7_send_now_KV_{w}')
        ok(not errs and not bad, f'{T} F7 KV: no errors {errs[:2]} {bad[:2]}'); ctx.close()
        # whoever watches it: Nate sees Kevin's SB 3076 as due now, in both the box and where it stands; since the re-score's P1 check the box is the
        # calm With Kevin (Nate cannot resubmit it), as for any letter that sits with someone else, never a coral act-now box
        ctx, pg, errs, bad = open_as(br, 'NT', w, hgt)
        href = pg.evaluate("""() => { const S = window.__staff8.ctx.S, b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'SB3076'), d = (S.drafts[b.id] || []).find(x => x.review_note && !['filed', 'approved'].includes(x.status)); return d ? '#/letter/' + b.id + '/' + d.hearing_id : ''; }""")
        if href:
            pg.evaluate(GO, href); d = pg.evaluate(DUEX); t = pg.evaluate("() => document.querySelector('main .lt-pane')?.innerText || ''")
            ok(d and not d['hot'] and d['text'].startswith('WITH KEVIN | Due now: the Capitol’s deadline is today 2:00 PM | Nothing for you to do.') and 'due now' in t and 'due today 2:00 PM' not in t,
               f"{T} F7 NT watching SB 3076: the box and where it stands both say now ({d}; {t[:120]!r})")
        else: ok(False, f'{T} F7 NT: could not find the sent-back SB 3076 letter')
        ok(not errs and not bad, f'{T} F7 NT: no errors {errs[:2]}'); ctx.close()
        # Kris's file step: File now, and the stage's one button is coral (her own time has gone)
        ctx, pg, errs, bad = open_as(br, 'KR', w, hgt)
        fid = pg.evaluate("() => window.__staff8.ctx.steps().find(s => s.kind === 'file' && s.no === 'SB 3025').id")
        pg.evaluate(GO, '#/do/' + fid); d = pg.evaluate(DUEX)
        hot = pg.evaluate("() => !!document.querySelector('main .lt [data-act=\"file\"].btn.hot')")
        ok(d and d['hot'] and d['text'].startswith('File now | The Capitol’s deadline is today 10:00 AM, in ') and hot, f"{T} F7 KR SB 3025: File now over the Capitol's deadline, and I filed it is coral ({d}, coral button {hot})")
        # F4: the file step and Check your testimony say the same approval, at the same time
        file_ap = pg.evaluate("() => (document.querySelector('main .lt-pane')?.innerText.match(/(?:Nate|You|Kris|Jess|Jaylen) (?:approved it|gave it the second look)[^.]*\\./g) || []).join(' ')")
        ck = pg.evaluate("""async to => { const d6 = await import('/staff6/data.js'), ck = await import('/staff7/do_check.js'), x = window.__staff8.ctx, S = d6.S;
          const b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'SB3025'), prev = b.position; await d6.DB.updateBill(b.id, { position: to }); ck.noteChange(b, prev, to); x.refresh();
          const s = x.steps().find(s => s.kind === 'check' && s.bill.id === b.id); return s ? s.id : ''; }""", 'oppose')
        if ck:
            pg.evaluate(GO, '#/do/' + pg.evaluate('encodeURIComponent', ck)); pg.wait_for_timeout(150)
            ck_ap = pg.evaluate("() => (document.querySelector('main .act-doc small') || {}).innerText || ''")
            ok(file_ap == 'Nate approved it Sun 11:00 PM.' and ck_ap == file_ap, f"{T} F4 KR SB 3025: one approval, one time, on the file step and the check ({file_ap!r} / {ck_ap!r})")
            shot(pg, f'F4_check_KR_{w}')
        else: ok(False, f'{T} F4 KR: could not make the Check your testimony step')
        ok(not errs and not bad, f'{T} F7/F4 KR: no errors {errs[:2]}'); ctx.close()

    # ================= I. R-431 last pass: ONE rule for a step's state, time and words (parts.js heldOf, isOffered, stepWhen, heldMark) =================
    # I1. the exports, each form's words, on steps made at fixed times today (the practice clock is Mon 16 Mar 2026 9:00 AM HST)
    FORMS = """async () => { const P = await import('/staff8/parts.js'), ymd = new Date(Date.now()).toLocaleDateString('en-CA', { timeZone: 'Pacific/Honolulu' });
      const T = (h, m = 0) => Date.parse(`${ymd}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00-10:00`);
      const due = { kind: 'write', at: T(14), due: T(16) }, nw = { kind: 'resubmit', at: T(14), due: T(14), act: { kind: 'now' } },
        late = { kind: 'resubmit', at: T(8), due: T(8), until: T(13, 10), late: true }, past = { kind: 'approve', at: T(9), due: T(12) };
      const W = s => [P.stepWhen(s), P.stepWhen(s, { short: true })];
      return { due: W(due), now: W(nw), late: W(late), past: W(past), none: P.stepWhen({ kind: 'finish' }), time: P.stepWhen(T(14)), offered: [due, nw, late, past].every(P.isOffered),
        mark: P.heldMark(true), big: P.heldMark(), state: P.stateMark('held'), heldNone: P.heldOf(due), tones: [P.toneOf(due), P.toneOf(nw), P.toneOf(late)] }; }"""
    ctx, pg, errs, bad = open_as(br, 'NT')
    f = pg.evaluate(FORMS)
    for k, want in [('due', ['due today 2:00 PM', 'due 2:00 PM']), ('now', ['due now: the Capitol’s deadline is today 2:00 PM', 'due now, Capitol’s deadline 2:00 PM']),
                    ('late', ['late, still accepted until today 1:10 PM', 'late, still accepted until 1:10 PM']), ('past', ['past due since today 9:00 AM', 'past due since 9:00 AM'])]:
        ok(f[k] == want, f'I1 stepWhen {k}: {f[k]} (want {want})')
    ok(f['none'] == '' and f['time'] == 'due today 2:00 PM' and f['offered'] and f['heldNone'] is None and f['tones'] == ['calm', 'hot', 'amber'],
       f"I1 no time says nothing, a bare time is due, nothing unheld is held or left out, tones calm/hot/amber ({f['none']!r}, {f['time']!r}, {f['tones']})")
    ok(all('data-state="held"' in x and 'st-gold' in x and '<span>Held until checked</span>' in x and 'triangle' in x for x in [f['mark'], f['big'], f['state']]) and ' sm"' in f['mark'] and ' sm"' not in f['big'],
       f"I1 heldMark: the amber chip Held until checked, with its triangle, small or not ({f['mark'][:70]!r})")
    ok(not errs and not bad, f'I1 no errors {errs[:2]}'); ctx.close()

    # I2. Kris opposes SB 3025 (its approved letter is held), then Nate gives the lead to James. The letter page and the File step's own page
    # say heldOf's line to every viewer, the box is amber "Held until checked" over the Capitol's deadline (never "File now"), and only the
    # holder of Check your testimony gets its button. Fresh context per size; the practice store goes from person to person in the tab.
    RULE = """async () => { const P = await import('/staff8/parts.js'), x = window.__staff8.ctx, st = x.steps(), f = st.find(s => s.kind === 'file' && s.no === 'SB 3025'), c = st.find(s => s.kind === 'check' && s.no === 'SB 3025');
      const h = f && P.heldOf(f), box = document.createElement('div'); box.innerHTML = f ? P.dueBox(f, { label: 'File by' }) + P.clock(f) : ''; document.body.append(box);
      const before = box.innerText; P.retime(box); const after = box.innerText; box.remove();
      return { file: !!f, check: c ? c.id : '', line: h ? h.line : null, offered: f ? P.isOffered(f) : null, listed: st.filter(P.isOffered).some(s => s.kind === 'file' && s.no === 'SB 3025'),
        when: f ? P.stepWhen(f) : '', short: f ? P.stepWhen(f, { short: true }) : '', cwhen: c ? P.stepWhen(c) : '', tone: f ? P.toneOf(f) : '', now: f ? P.nowOf(f) : null, ctone: c ? P.toneOf(c) : '',
        box: before.replace(/\\n+/g, ' | '), same: after === before }; }"""
    LTX = """() => { const lt = document.querySelector('main .lt'), seen = e => !!e && e.getBoundingClientRect().width > 0, d = lt && lt.querySelector('.lt-head .due');
      return lt ? { h: (lt.querySelector('#ltH') || {}).innerText || '', kick: (lt.querySelector('.lt-head .kick') || {}).innerText || '', due: d ? d.innerText.replace(/\\n+/g, ' | ') : '',
        amber: !!d && d.classList.contains('amber') && !d.classList.contains('hot'), all: lt.innerText, side: document.documentElement.scrollWidth - innerWidth,
        filled: [...lt.querySelectorAll('.btn.filled')].filter(seen).map(b => b.innerText.trim() + ' ' + (b.getAttribute('href') || '')), right: d ? Math.round(d.getBoundingClientRect().right - document.documentElement.clientWidth) : 0 } : null; }"""
    WHERE = """() => { const S = window.__staff8.ctx.S, b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'SB3025'), d = (S.drafts[b.id] || []).find(x => x.status === 'approved');
      const f = window.__staff8.ctx.steps().find(s => s.kind === 'file' && s.no === 'SB 3025');
      return { letter: '#/letter/' + b.id + '/' + d.hearing_id, file: f ? '#/do/' + f.id : '', ck: '#/do/ck-SB3025-' + d.hearing_id }; }"""
    def held_page(pg, T, who, where, line, mine):
        pg.evaluate(GO, where); pg.wait_for_timeout(150); x = pg.evaluate(LTX)
        if not x: ok(False, f'{T} {who} {where[:30]}: no letter page'); return
        said = (x['all'] + ' ' + x['due']).lower()
        never = [w for w in ['file now', 'ready to file', 'files it', 'i filed it', 'due now'] if w in said]
        ok(x['h'] == line and x['due'].startswith(f'Held until checked | {line} | The Capitol’s deadline is today 10:00 AM, in ') and x['amber'] and not never and x['kick'].upper().startswith('TESTIMONY'),
           f"{T} {who} {where[:26]}: heldOf's line is the heading and the box is amber Held until checked, never {never} ({x['h']!r}; {x['due']!r}; {x['kick'][:20]!r})")
        want = [f"Check your testimony {wh['ck']}"] if mine else []
        ok(x['filled'] == want and x['side'] <= 0 and x['right'] <= 0, f"{T} {who}: {'the checker gets Check your testimony' if mine else 'no button: the step is not theirs'} ({x['filled']}, side {x['side']}, box {x['right']})")
    for w, hgt in [(1440, 900), (390, 844)]:
        T = f'I2 {w}x{hgt}'
        ctx, pg, errs, bad = open_as(br, 'KR', w, hgt)
        pg.evaluate(GO, '#/bill/SB3025'); pg.wait_for_timeout(200); wh = pg.evaluate(WHERE)
        pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150); pg.locator('#b8p-oppose').check(); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
        r = pg.evaluate(RULE)
        ok(r['file'] and r['line'] == 'Filing is held until you check it.' and r['offered'] is False and not r['listed'] and r['when'] == r['short'] == 'held until you check it' and r['tone'] == 'amber' and r['now'] is False,
           f"{T} KR rule: the File step is held, not offered, held until you check it, amber, never now ({r['line']!r}, {r['when']!r}, {r['tone']}, now {r['now']})")
        ok(r['check'] and r['cwhen'] == 'due today 10:00 AM' and r['ctone'] == 'hot' and r['box'].startswith('Held until checked | Filing is held until you check it. | The Capitol’s deadline is today 10:00 AM, in ') and 'Held | until checked' in r['box'] and r['same'],
           f"{T} KR rule: Check your testimony is due today 10:00 AM (coral); dueBox and clock say held, and retime keeps them held ({r['cwhen']!r}, {r['box'][:150]!r})")
        held_page(pg, T, 'KR', wh['letter'], 'Filing is held until you check it.', True)
        held_page(pg, T, 'KR', wh['file'], 'Filing is held until you check it.', True); shot(pg, f'held_KR_file_{w}')
        switch(pg, 'NT', '#/bill/SB3025'); pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150)
        jm = pg.evaluate("() => { const o = [...document.querySelectorAll('#b8Lead option')].find(x => x.textContent.trim() === 'James'); return o ? o.value : ''; }")
        pg.select_option('#b8Lead', jm); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
        held_page(pg, T, 'NT', wh['letter'], 'Filing is held until James checks it.', False); shot(pg, f'held_NT_letter_{w}')
        switch(pg, 'JM'); held_page(pg, T, 'JM', wh['letter'], 'Filing is held until you check it.', True); shot(pg, f'held_JM_letter_{w}')
        r = pg.evaluate(RULE); ok(r['check'] and r['cwhen'] == 'due today 10:00 AM' and not r['file'], f"{T} JM rule: James has Check your testimony, due today 10:00 AM, and no File step ({r['cwhen']!r})")
        switch(pg, 'KR'); held_page(pg, T, 'KR', wh['letter'], 'Filing is held until James checks it.', False)
        held_page(pg, T, 'KR', wh['file'], 'Filing is held until James checks it.', False); shot(pg, f'held_KR_after_lead_{w}')
        r = pg.evaluate(RULE)
        ok(not r['check'] and (not r['file'] or (r['offered'] is False and r['when'] == 'held until James checks it' and r['tone'] == 'amber' and r['box'].startswith('Held until checked | Filing is held until James checks it.'))),
           f"{T} KR rule after the lead moved: no check step; her File step is held until James checks it ({r['when']!r}, {r['box'][:90]!r})")
        ok(not errs and not bad, f'{T} no errors {errs[:2]} {bad[:2]}'); ctx.close()

    # I3. Kevin's steps whose own time has gone: the rule's words agree with their "now" boxes (section H) and the due box does not change
    ctx, pg, errs, bad = open_as(br, 'KV')
    WHEN = """async no => { const P = await import('/staff8/parts.js'), s = window.__staff8.ctx.steps().find(s => /^t-/.test(s.id) && s.no === no); return s ? [s.kind, P.stepWhen(s), P.stepWhen(s, { short: true }), P.toneOf(s)] : null; }"""
    a = pg.evaluate(WHEN, 'SB 3076')
    ok(a == ['resubmit', 'due now: the Capitol’s deadline is today 2:00 PM', 'due now, Capitol’s deadline 2:00 PM', 'hot'], f'I3 KV SB 3076: {a}')
    pg.evaluate(GO, pg.evaluate(IDS)['approval']); act(pg, 'take-back', ST(2)); d = pg.evaluate(DUEX); b = pg.evaluate(WHEN, 'HB 1523')
    ok(b == ['write', 'due now: the Capitol’s deadline is today 3:00 PM', 'due now, Capitol’s deadline 3:00 PM', 'hot'] and d and d['text'].startswith('Send for approval now | The Capitol’s deadline is today 3:00 PM, in '),
       f"I3 KV HB 1523 after Take it back: {b}; the box {d['text'] if d else None!r}")
    ok(not errs and not bad, f'I3 no errors {errs[:2]}'); ctx.close()

    # ================= J. R-431 re-score (LETTER): P1 the due box by who is looking, P6 the line after Take it back, P7 the stepper's names =================
    WITHX = """() => { const d = document.querySelector('main .lt-head .due'); return d ? { text: d.innerText.replace(/\\n+/g, ' | '), hot: d.classList.contains('hot'), calm: d.classList.contains('calm'),
      right: Math.round(d.getBoundingClientRect().right - document.documentElement.clientWidth), side: document.documentElement.scrollWidth - innerWidth } : null; }"""
    LET = """no => { const S = window.__staff8.ctx.S, b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === no), d = (S.drafts[b.id] || []).find(x => ['review', 'second_review', 'approved'].includes(x.status)); return d ? '#/letter/' + b.id + '/' + d.hearing_id : ''; }"""
    WAITL = 'Nothing for you to do. It comes back to you if it needs you.'
    for w, hgt in [(1440, 900), (390, 844)]:
        T = f'J {w}x{hgt}'
        cases = [('KV', 'HB1523', f'WITH KRIS OR NATE | They approve by today 11:00 AM | {WAITL}', False), ('NT', 'HB1523', 'APPROVE BY | Today 11:00 AM | ', True)]
        if w == 1440:
            cases += [('JS', 'HB1523', 'APPROVE BY | Today 11:00 AM | ', True), ('MR', 'HB1523', f'WITH KRIS OR NATE | They approve by today 11:00 AM | {WAITL}', False),
                      ('KV', 'HB1573', f'WITH JAYLEN OR JESS | They give it a second look by tomorrow 7:00 PM | {WAITL}', False),
                      ('NT', 'HB2121', f'WITH KEVIN | Kevin files it by Wed 7:30 AM | {WAITL}', False),
                      ('NT', 'SB3025', f'WITH KRIS | Due now: the Capitol’s deadline is today 10:00 AM | {WAITL}', False)]
        for who, no, want, hot in cases:
            ctx, pg, errs, bad = open_as(br, who, w, hgt)
            pg.evaluate(GO, pg.evaluate(LET, no)); pg.wait_for_timeout(120); d = pg.evaluate(WITHX)
            good = bool(d) and d['text'].startswith(want) and d['hot'] == hot and (hot or (d['calm'] and 'BY |' not in d['text'].split('|')[0] + '|')) and d['right'] <= 0 and d['side'] <= 0
            ok(good and not errs and not bad, f"{T} P1 {who} {no}: {'whoever acts keeps the box in its tone' if hot else 'a calm box for someone who cannot act'} ({d}) {errs[:1]}")
            if who in ('KV', 'NT') and no == 'HB1523': shot(pg, f'P1_{who}_{w}')
            ctx.close()
    # P1, its check: after Kevin takes HB 1523 back, whoever is not writing it (Nate, Kris, James) reads the calm With box, never a coral
    # "Send for approval now" they cannot act on; Kevin, who writes it, keeps his own coral box
    for w, hgt in [(1440, 900), (390, 844)]:
        ctx, pg, errs, bad = open_as(br, 'KV', w, hgt)
        hb = pg.evaluate(LET, 'HB1523'); pg.evaluate(GO, hb); pg.wait_for_timeout(150); act(pg, 'take-back', ST(2))
        for who, want, hot in [('KV', 'Send for approval now | The Capitol’s deadline is today 3:00 PM', True), ('NT', f'WITH KEVIN OR PATTI | Due now: the Capitol’s deadline is today 3:00 PM | {WAITL}', False),
                               ('KR', f'WITH KEVIN OR PATTI | Due now: the Capitol’s deadline is today 3:00 PM | {WAITL}', False), ('JM', f'WITH KEVIN OR PATTI | Due now: the Capitol’s deadline is today 3:00 PM | {WAITL}', False)]:
            switch(pg, who, hb); pg.wait_for_timeout(120); d = pg.evaluate(WITHX)
            ok(bool(d) and d['text'].startswith(want) and d['hot'] == hot and (hot or d['calm']) and d['right'] <= 0 and d['side'] <= 0,
               f"J {w} P1 after Take it back, {who}: {'the writer keeps Send for approval now' if hot else 'a calm With box for someone who cannot act'} ({d})")
            if who == 'NT': shot(pg, f'P1_NT_after_takeback_{w}')
        ok(not errs and not bad, f'J {w} P1 after Take it back: no errors {errs[:2]}'); ctx.close()
    # P6: after Take it back the write stage says when it was taken back, never "because you sent this letter for approval"; Undo, and it waits again
    SUB = "() => document.querySelector('main .lt-pane .lt-sub')?.innerText || ''"
    for w, hgt in [(390, 844), (1440, 900)]:
        ctx, pg, errs, bad = open_as(br, 'KV', w, hgt)
        pg.evaluate(GO, pg.evaluate(IDS)['approval']); n = act(pg, 'take-back', ST(2)); sub = pg.evaluate(SUB)
        ok(sub.startswith('You took it back today 9:') and sub.endswith(' AM. Change it, then send it for approval again.') and 'because you sent' not in n['text'] and n['filled'] == ['Send for approval'],
           f"J {w} P6 KV after Take it back: {sub!r} ({n['filled']})")
        shot(pg, f'P6_took_back_KV_{w}')
        n = undo(pg, ST(3)); ok(n['stage'] == 3 and n['due'].upper().startswith('WITH KRIS OR NATE') and 'take-back' in n['acts'], f"J {w} P6 KV Undo: waiting for approval again, the calm box ({n['due'][:40]!r})")
        # the letter itself says it was taken back when this tab did not see when (here: taken back, sent again, then Undo on the send's toast)
        act(pg, 'take-back', ST(2)); act(pg, 'send', ST(3)); n = undo(pg, ST(2)); sub = pg.evaluate(SUB)
        ok(sub == 'You took it back. Change it, then send it for approval again.' and 'because you sent' not in n['text'] and n['filled'] == ['Send for approval'],
           f"J {w} P6 KV after Undo on the send: {sub!r} ({n['filled']})")
        ok(not errs and not bad, f'J {w} P6 no errors {errs[:2]}'); ctx.close()
    # P7: each stage is named by its own words for a screen reader at any width ("Write, done"); the drawn stepper is unchanged
    for w, hgt in [(390, 844), (1440, 900)]:
        ctx, pg, errs, bad = open_as(br, 'KV', w, hgt)
        pg.evaluate(GO, pg.evaluate(IDS)['approval']); pg.wait_for_timeout(120)
        snap = pg.locator('main .lt .stepper').aria_snapshot()
        names = [pg.get_by_role('link', name=x, exact=True).count() for x in ['The notice, done', 'Write, done']]
        drawn = pg.evaluate("() => [...document.querySelectorAll('main .lt .stepper .stp-l')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.innerText.trim())")
        ok(names == [1, 1] and '(done)' not in snap and '", done"' not in snap and all(x in snap for x in ['Approval', 'File', 'Filed']), f'J {w} P7: the done stages are links named "The notice, done" and "Write, done" ({names}; {snap[:220]!r})')
        ok(drawn == (['The notice', 'Write', 'Approval', 'File', 'Filed'] if w > 900 else ['Approval']), f'J {w} P7: the drawn labels are as before ({drawn})')
        pg.locator('main .lt .stepper li:nth-child(1) a').click(); pg.wait_for_function("() => document.querySelector('main .lt')?.dataset.view === '1'"); pg.wait_for_timeout(120)
        ok(pg.get_by_role('link', name='Approval', exact=True).count() == 1 and pg.get_by_role('link', name='Write, done', exact=True).count() == 1,
           f'J {w} P7: looking back, the stage the letter is at is a link named Approval ({pg.locator("main .lt .stepper").aria_snapshot()[:200]!r})')
        ok(not errs and not bad, f'J {w} P7 no errors {errs[:2]}'); ctx.close()

    br.close()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n}')
sys.exit(1 if bad_n else 0)
