# staff8's testimony pages (R-430 spec section 6, staff8/letter.js): one page per hearing's letter.
# A. Every letter page each practice person can reach (their own steps, and four letters opened by #/letter/...: not started, waiting
#    for approval, ready to file, filed), as NT, KR, JS, JM, KV and MR at 1440x900, 1280x800 and 390x844: no page error, no console error,
#    no sideways scroll, one visible h1, at most one filled button in view, 44px targets at 390, a five-stage stepper. Then 320 wide and
#    the List Home's right pane.
# B. The flows, end to end, each with its Undo: resubmit (KV), approve and send back (KR), approve (NT, after KV's send), second look (JS),
#    file with "In person" (KR), take it back (KV, the writer waiting), start writing (NT), and "Did we file?" (KV, by moving a hearing's
#    time in memory as staff7's tests do). After each act the step leaves or changes in the person's own step list (what Home reads).
# Every request that is not this server or Google Fonts is blocked, and counts as a failure.
#   python3 tests/staff8_letter.py [base] [--shots]     base defaults to http://127.0.0.1:8871 ; --shots writes shots-r430/letter/*.png
import os, sys
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
SHOTS = '--shots' in sys.argv
BASE = (args[0] if args else 'http://127.0.0.1:8871').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots-r430', 'letter')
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
    vape: /\\bvap(e|es|ing)\\b/i.test(lt ? lt.innerText : ''), amp: lt ? /&/.test(lt.querySelector('.lt-facts')?.innerText || '') : false, title: document.title }; }"""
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
    pg.screenshot(path=os.path.join(OUT, name + '.png'), full_page=True)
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
    ok('RESUBMIT BY' in n['due'].upper() or 'LATE' in n['due'].upper() or 'DUE' in n['due'].upper(), f"B1 KV resubmit: the due box leads with the team's time ({n['due']!r})")
    shot(pg, 'write_resubmit_KV_1440')
    k0 = pg.evaluate(KINDS)
    n = act(pg, 'send', ST(3)); k1 = pg.evaluate(KINDS)
    ok(n['stage'] == 3 and not n['mine'] and 'for approval' in n['text'] and 'needed by' in n['text'] and 'take-back' in n['acts'] and n['undo'] and 'Resubmitted' in n['toast'], f"B1 KV after Resubmit: stage 3 says who has it and by when, with Take it back and a 10 second Undo ({n['text'][:90]!r}; toast {n['toast']!r})")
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
    ok(n['stage'] == 4 and n['filled'] == ['I filed it'] and rows == ['Save the letter as a PDF', 'Open the Capitol’s testimony page', 'Choose the position and how you will testify'] and pg.locator('.lt-seg [role=radio]').all_inner_texts() == ['Written only', 'In person', 'On Zoom'], f"B3 KR file: the three numbered rows and one filled I filed it ({rows})")
    ok('FILE BY' in n['due'].upper() and 'Today 10:00 AM' in n['due'], f"B3 KR file: the due box leads with the team's time ({n['due']!r})")
    shot(pg, 'file_KR_1440')
    pg.locator('main .lt [data-act="capitol"]').click(); pg.wait_for_timeout(150)
    ok('does not open' in pg.evaluate(NOW)['toast'] and len(ctx.pages) == 1, 'B3 KR file: the practice copy opens no Capitol page')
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
    pg.locator('main .backbar .back').click(); pg.wait_for_timeout(250)
    ok(pg.evaluate("() => location.hash") in ('#/', ''), f"B3 KR: Back leaves the letter for where I came from ({pg.evaluate('() => location.hash')})")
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
    ok(n['stage'] == 3 and not n['mine'] and not n['filled'] and 'for approval' in n['text'] and 'needed by' in n['text'] and 'take-back' in n['acts'] and 'APPROVE BY' in n['due'].upper(), f"B5 KV waiting: says who has it and by when, with a quiet Take it back ({n['text'][:90]!r})")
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
    sid = pg.evaluate("() => window.__staff8.ctx.steps().find(s => s.kind === 'write' && !s.draft).id")
    pg.evaluate(GO, '#/do/' + sid); n = pg.evaluate(NOW)
    ok(n['stage'] == 1 and n['h'] == 'A hearing was set.' and n['filled'] == ['Start writing'] and all(x in n['text'] for x in ['Committee', 'Hearing', 'The Capitol’s deadline', 'Our own times', 'Notice', 'Also on this agenda', 'Whose it is', 'because you lead']) and 'SEND FOR APPROVAL BY' in n['due'].upper() and 'Capitol' in n['due'], f"B7 NT notice: everything from the Legislature, whose it is, the team's time first ({n['due']!r})")
    shot(pg, 'notice_NT_1440')
    n = act(pg, 'start', ST(2))
    ok(n['stage'] == 2 and n['mine'] and n['filled'] == ['Send for approval'] and 'Open the letter' in n['text'], f"B7 NT Start writing: the letter is made and Write opens ({n['filled']})")
    shot(pg, 'write_NT_1440')
    n = act(pg, 'send', ST(3))   # an admin may approve a letter he sent himself (the data layer's rule), so Nate's next step on it is Approve
    ok(n['stage'] == 3 and n['undo'] and 'Sent for approval' in n['toast'] and n['filled'] == ['Approve'] and 'You wrote it' in n['text'], f"B7 NT Send for approval: stage 3, Undo on offer ({n['text'][:70]!r})")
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
    br.close()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n}')
sys.exit(1 if bad_n else 0)
