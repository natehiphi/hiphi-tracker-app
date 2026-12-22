# staff8's smoke crawl (R-430, foundation; R-431: the More door and every new place): every door, the pages they link to, each place
# staff8 now has of its own (Team, Sort new bills, public mode, lawmakers and committees, My alerts, Help, a new issue) and the first steps,
# as six practice people at three sizes.
# On every page: no page error, no console error, no sideways scroll, exactly one visible h1, at most one visible filled button in view,
# and at 390 wide every visible button and link in <main> at least 44px tall (inline links inside running text are left out).
# Every request that is not this server or Google Fonts is blocked, and counts as a failure. R-431: no page links to staff7 (the practice
# band's one "Compare in staff7" is the only link there, outside <main>).
#   python3 tests/staff8_smoke.py [base] [--quick|--frame]   base defaults to http://127.0.0.1:8872 ; --quick is KR only at 1440x900 and 390x844
#   (no crawl of the frame's own checks); the full run starts with the frame's own checks (frame_checks below), --frame runs only those.
import sys
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
QUICK = '--quick' in sys.argv
FRAME_ONLY = '--frame' in sys.argv
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['KR'] if QUICK else ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [] if FRAME_ONLY else [(1440, 900), (390, 844)] if QUICK else [(1440, 900), (1280, 800), (390, 844)]
DOORS = ['#/', '#/calendar', '#/bills', '#/issues', '#/more', '#/search?q=HB', '#/kit']
# R-431: the places staff8 has of its own now (the route table of docs/requests/R-431/BUILD.md section 2); the More door's links reach most
# of them, and each is also visited by itself
NEW = ['#/team', '#/team/many', '#/team/changes', '#/sort', '#/public', '#/lawmakers', '#/lawmakers?view=directory', '#/committees',
       '#/alerts', '#/help', '#/help/where', '#/help/words', '#/issues/new']
FOLLOW = 12

res = []
def ok(c, m):
    res.append(bool(c))
    print('PASS' if c else 'FAIL', m, flush=True)

FONTS = "Promise.all([document.fonts.load('600 28px Fraunces'), document.fonts.load('500 44px Fraunces'), document.fonts.load('400 17px \"Source Sans 3\"'), document.fonts.load('600 17px \"Source Sans 3\"'), document.fonts.load('700 17px \"Source Sans 3\"')])"
# go to a hash and come back once the frame has drawn it (the frame draws in the hashchange itself; one frame later the layout is settled)
GO = """h => new Promise(done => { const fin = () => requestAnimationFrame(() => requestAnimationFrame(() => done(location.hash)));
  if ((location.hash || '#/') === h) { window.__staff8.draw(); fin(); } else { addEventListener('hashchange', fin, { once: true }); location.hash = h; } })"""
CHECK = """() => { const main = document.querySelector('main'), seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const inView = e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  const inline = a => a.tagName === 'A' && getComputedStyle(a).display === 'inline';   // a link inside running text
  return { side: document.documentElement.scrollWidth - innerWidth, h1: [...main.querySelectorAll('h1')].filter(seen).map(h => h.innerText.trim()),
    filled: [...document.querySelectorAll('.btn.filled')].filter(b => seen(b) && inView(b)).map(b => b.innerText.trim()),
    small: [...main.querySelectorAll('a, button')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.tagName) + ' "' + e.innerText.trim().slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)),
    links: [...new Set([...main.querySelectorAll('a[href^="#/"]')].filter(seen).map(a => a.getAttribute('href')))], title: document.title,
    s7: [...main.querySelectorAll('a[href*="staff7.html"]')].map(a => a.textContent.replace(/\\s+/g, ' ').trim().slice(0, 40)),
    // R-431 re-score P7: a link or button a screen reader hears only as a state ("(done)", ", not yet"), with no name of its own
    bare: [...main.querySelectorAll('a, button')].filter(seen).map(e => e.getAttribute('aria-label') || (function heard(n) { return [...n.childNodes].map(c => c.nodeType === 3 ? c.textContent
      : c.nodeType === 1 && c.getAttribute('aria-hidden') !== 'true' && getComputedStyle(c).display !== 'none' ? heard(c) : '').join(''); })(e).replace(/\\s+/g, ' ').trim())
      .filter(x => /^[(,]?\\s*(done|not yet)\\)?$/i.test(x)) }; }"""

def check(pg, errs, bad, tag, h, phone):
    c = pg.evaluate(CHECK)
    probs = []
    if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
    if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
    if c['side'] > 0: probs.append(f"sideways scroll by {c['side']}px")
    if len(c['h1']) != 1: probs.append(f"{len(c['h1'])} visible h1 {c['h1']}")
    if len(c['filled']) > 1: probs.append(f"{len(c['filled'])} filled buttons in view {c['filled']}")
    if phone and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
    if c['s7']: probs.append(f"{len(c['s7'])} link(s) to staff7 {c['s7'][:3]}")   # R-431: nothing in staff8 links to staff7
    if c['bare']: probs.append(f"{len(c['bare'])} link(s) or button(s) named only by a state {c['bare'][:3]}")   # R-431 re-score P7
    ok(not probs, f"{tag} {h}" + (f" [{c['h1'][0]}]" if len(c['h1']) == 1 else '') + (': ' + ' ;; '.join(probs) if probs else ''))
    del errs[:]; del bad[:]
    return c['links']

# ---- the frame's own checks (R-430 fix round): the minute, the focus, Back's trail, odd addresses, the lit door, the List Home's split,
# links to staff7, times that never break, the filter switch and the stand-alone link; fix round 2: the time left moves while a field keeps
# the focus (CHK-5), a toast belongs to its page (CHK-8), the bar's box words fit (F3), the parts kit at 320 (CHK-10). Run first in the
# full crawl, or alone with --frame.
ACTIVE = """() => { const a = document.activeElement; return a ? a.tagName + (a.dataset && a.dataset.act ? '[' + a.dataset.act + ']' : '') + ' ' + (a.innerText || '').trim().slice(0, 40) : 'none'; }"""
LIT = """() => [...document.querySelectorAll('#bar-slot .doors [aria-current]')].map(a => a.dataset.door).join(',')"""
BACK = """() => window.__staff8.ctx.backLabel()"""
H1 = """() => { const h = [...document.querySelectorAll('main h1')].find(e => e.getBoundingClientRect().width > 0); return h ? h.innerText.trim() : ''; }"""
# a probe on the h1 tells a redraw in place (the probe is gone) from no redraw (it is still there)
SNAP = """id => { const m = document.querySelector('main'), f = document.getElementById(id), h1 = m.querySelector('h1'), probe = !!m.querySelector('[data-probe]');
  if (h1) h1.dataset.probe = '1';
  return { band: document.getElementById('bandNow').textContent, text: m.innerText, value: f ? f.value : null, shown: !!f && f.getBoundingClientRect().width > 0, probe, active: document.activeElement.tagName }; }"""
S7 = """sel => [...document.querySelectorAll(sel)].filter(a => /staff7\\.html/.test(a.getAttribute('href') || '')).map(a => { const p = a.previousElementSibling;
  return { t: a.target, r: a.rel, marks: a.querySelectorAll('svg.ic-external-link').length + (p && p.matches('svg.ic-external-link') ? 1 : 0), name: (a.getAttribute('aria-label') || a.textContent).replace(/\\s+/g, ' ').trim() }; })"""
DUEW = """() => { const d = document.querySelector('main .due'); return d ? d.innerText.replace(/\\s+/g, ' ').trim() : ''; }"""
TOAST_ON = """() => document.getElementById('toast').classList.contains('on')"""
FIND = """() => { const b = document.getElementById('findIn'), s = getComputedStyle(b), c = document.createElement('canvas').getContext('2d');
  c.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  return { words: b.placeholder, fits: c.measureText(b.placeholder).width <= ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((n, k) => n - parseFloat(s[k]), b.offsetWidth),
    label: document.querySelector('label[for=findIn]').textContent, hint: (document.querySelector('#findForm kbd') || {}).textContent }; }"""
BREAKS = """() => { const w = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT), bad = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) if (/\\b\\d{1,2}:\\d{2}\\s(AM|PM)\\b|\\b[Rr]oom\\s\\d+/.test(n.data) && !n.parentElement.closest('.nw, textarea, script, style, code')) bad.push(n.data.trim().slice(0, 50));
  return { bad, kept: document.querySelectorAll('main .nw').length }; }"""

def frame_page(br, who, w=1440, h=900, extra='', clock=False):
    c = br.new_context(viewport={'width': w, 'height': h}); errs = []
    c.route(lambda u: '127.0.0.1' not in u.split('/')[2], lambda r: r.continue_() if 'fonts.g' in r.request.url else r.abort())
    pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append('page error: ' + str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_FAILED' not in m.text else None)
    if clock: pg.clock.install()
    pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{extra}')
    pg.wait_for_selector('html[data-ready]', timeout=60000)
    pg.evaluate(FONTS); pg.wait_for_timeout(300)
    return c, pg, errs

def frame_checks(br):
    # CODE-1: the letter's send-back note (NT approving), a fake clock three hours on: the clock words move, the note stays
    c, pg, errs = frame_page(br, 'NT', clock=True)
    sid = pg.evaluate("() => (window.__staff8.ctx.steps().find(s => s.kind === 'approve') || {}).id || ''")
    if not sid: ok(False, 'frame CODE-1: NT has no approve step to try the send-back note on')
    else:
        pg.evaluate(GO, '#/do/' + sid); words = 'Please add the 2025 survey numbers.'
        pg.locator('main [data-act="back-open"]').first.click(); pg.locator('#ltNote').fill(words)
        # CHK-5: the focus stays in the note and the minute goes on: nothing is drawn under the fingers, and the due box says the time left
        # as it is now, the very words a new drawing says
        pg.evaluate(SNAP, 'ltNote'); d0 = pg.evaluate(DUEW); pg.clock.fast_forward('01:00:00'); pg.wait_for_timeout(400)
        b0 = pg.evaluate(SNAP, 'ltNote'); d1 = pg.evaluate(DUEW); pg.evaluate('() => window.__staff8.draw({ soft: true, fields: true })'); d2 = pg.evaluate(DUEW)
        ok(b0['probe'] and b0['active'] == 'TEXTAREA' and b0['value'] == words and 'left' in d1 and d1 != d0 and d1 == d2,
           f"frame CHK-5 NT letter: typing, an hour on the due box moves ({d0!r} -> {d1!r}; a new drawing: {d2!r}), the note is kept and keeps the focus ({b0['active']}, probe {b0['probe']})")
        pg.locator('main h1').first.click()
        a = pg.evaluate(SNAP, 'ltNote'); pg.clock.fast_forward('03:00:00'); pg.wait_for_timeout(400); b = pg.evaluate(SNAP, 'ltNote')
        ok(b['band'] != a['band'] and not b['probe'] and b['text'] != a['text'] and b['value'] == words and b['shown'],
           f"frame CODE-1 NT letter: three hours on the page is drawn again (clock words moved: {b['text'] != a['text']}) and the send-back note is still there ({b['value']!r}, shown {b['shown']})")
    ok(not errs, 'frame CODE-1 NT: no console errors ' + ' | '.join(errs[:2])); c.close()
    # CODE-1: the ask's email (JM): while the field has the focus nothing is drawn under the fingers; clicked off, it is drawn again and keeps the words
    c, pg, errs = frame_page(br, 'JM', clock=True)
    pg.evaluate(GO, '#/do/ask-SB11-2026')
    if not pg.locator('#mailBody').count(): ok(False, f"frame CODE-1 JM ask: no email field on #/do/ask-SB11-2026 [{pg.evaluate(H1)}]")
    else:
        body = pg.locator('#mailBody'); words = body.input_value() + '\nMahalo nui for your time.'; body.fill(words)
        a = pg.evaluate(SNAP, 'mailBody'); pg.clock.fast_forward('01:00:00'); pg.wait_for_timeout(300); b = pg.evaluate(SNAP, 'mailBody')
        ok(b['probe'] and b['active'] == 'TEXTAREA' and b['band'] != a['band'], f"frame CODE-1 JM ask: typing, the page is not drawn again (probe kept {b['probe']}, focus {b['active']}) and the band moves")
        pg.locator('main h1').first.click(); pg.evaluate(SNAP, 'mailBody'); pg.clock.fast_forward('03:00:00'); pg.wait_for_timeout(400); d = pg.evaluate(SNAP, 'mailBody')
        ok(not d['probe'] and d['value'] == words and d['shown'], f"frame CODE-1 JM ask: clicked off, three hours on the page is drawn again and the typed email is kept ({d['value'][-26:]!r})")
        pads = pg.evaluate("() => ['mailSubj', 'mailBody'].map(i => { const s = getComputedStyle(document.getElementById(i)); return s.paddingLeft + ' ' + s.borderTopLeftRadius; })")
        ok(pads[0] == pads[1], f'frame C10 JM ask: Subject and Message start their words at the same place, with one radius ({pads})')
    ok(not errs, 'frame CODE-1 JM: no console errors ' + ' | '.join(errs[:2])); c.close()

    c, pg, errs = frame_page(br, 'KR')
    # CODE-2: the focus survives a redraw in place: the heading, a [data-act] button, the bill's record landing, the toast's Undo
    pg.evaluate(GO, '#/bills'); a1 = pg.evaluate(ACTIVE); pg.evaluate('() => window.__staff8.tick()'); a2 = pg.evaluate(ACTIVE)
    ok(a1.startswith('H1') and a2.startswith('H1'), f'frame CODE-2 Bills: the heading keeps the focus through the minute ({a1!r} -> {a2!r})')
    pg.evaluate(GO, '#/bill/HB1562'); pg.wait_for_timeout(1500); a3 = pg.evaluate(ACTIVE)
    ok(a3.startswith('H1'), f'frame CODE-2 bill: the heading keeps the focus when the record lands ({a3!r})')
    sid = pg.evaluate("() => (window.__staff8.ctx.steps()[0] || {}).id || ''")
    pg.evaluate(GO, '#/do/' + sid)
    act = pg.evaluate("() => { const b = [...document.querySelectorAll('main button[data-act]')].find(x => x.getBoundingClientRect().width > 0 && !x.disabled); if (b) b.focus(); return b ? b.dataset.act : ''; }")
    pg.evaluate('() => window.__staff8.tick()'); a4 = pg.evaluate(ACTIVE)
    ok(act and f'[{act}]' in a4, f'frame CODE-2 step: a [data-act] button keeps the focus through the minute ({act!r} -> {a4!r})')
    pg.evaluate(GO, '#/kit'); pg.locator('main [data-act="toast-undo"]').click(); pg.focus('#toastUndo'); pg.keyboard.press('Enter'); pg.wait_for_timeout(700)
    a5 = pg.evaluate(ACTIVE); ok(a5.startswith('H1'), f"frame CODE-2 Undo: after Undo with Enter the page's heading has the focus ({a5!r})")
    # CHK-8: a toast belongs to its page: going to another page closes it; the same letter at another stage keeps it, and so does the page
    # an act opens itself (its toast raised after its ctx.go(), or in the same moment just before it)
    pg.locator('main [data-act="toast-undo"]').click(); t1 = pg.evaluate(TOAST_ON); pg.evaluate(GO, '#/calendar'); t2 = pg.evaluate(TOAST_ON)
    lid = pg.evaluate("() => (window.__staff8.ctx.steps().find(s => /^t-/.test(s.id)) || {}).id || ''")
    pg.evaluate(GO, '#/do/' + lid); pg.evaluate("() => window.__staff8.toast('Sent for approval.', { undo() {} })"); pg.evaluate(GO, '#/do/' + lid + '?stage=1'); t3 = pg.evaluate(TOAST_ON)
    pg.evaluate("() => { window.__staff8.ctx.go('#/bills'); window.__staff8.toast('Done.', { undo() {} }); }"); pg.wait_for_timeout(300); t4 = pg.evaluate(TOAST_ON)
    pg.evaluate("() => { window.__staff8.toast('Done.', { undo() {} }); window.__staff8.ctx.go('#/issues'); }"); pg.wait_for_timeout(300); t5 = pg.evaluate(TOAST_ON)
    pg.evaluate(GO, '#/bills'); t6 = pg.evaluate(TOAST_ON); pg.evaluate("() => window.__staff8.toast('Saved.', { undo() {} })"); pg.go_back(); pg.wait_for_timeout(300); t7 = pg.evaluate(TOAST_ON)
    ok(t1 and not t2 and lid and t3 and t4 and t5 and not t6 and not t7,
       f'frame CHK-8: a toast closes on another page (kit -> Calendar {t1}->{t2}; Bills, browser Back {t7}) and stays for ?stage= ({t3}) and the page an act opens ({t4}, {t5})')
    # WALKF-12: Enter in the bar's box lands the focus on the new page's heading (or its own box), never the body
    pg.evaluate(GO, '#/bills'); pg.fill('#findIn', '2121'); pg.press('#findIn', 'Enter'); pg.wait_for_timeout(1500); a6 = pg.evaluate(ACTIVE)
    ok(not a6.startswith('BODY'), f"frame WALKF-12: after Enter in the bar's box the focus is not on the body ({a6!r} on {pg.evaluate('() => location.hash')})")
    # CODE-6: a page the frame could not draw is never Back's place
    pg.evaluate(GO, '#/bills'); pg.evaluate(GO, '#/bill/2026-HB1562'); pg.evaluate(GO, '#/bill/SB3025'); l1 = pg.evaluate(BACK)
    pg.evaluate(GO, '#/bill/%E0%A4%A'); pg.evaluate(GO, '#/bill/HB1562'); l2 = pg.evaluate(BACK)
    ok('2026' not in l1 and l2 != 'Back to the page', f'frame CODE-6: Back skips a page that could not be drawn ({l1!r}; {l2!r})')
    # CODE-7: built-in names are not routes
    seen = [(h, (pg.evaluate(GO, h), pg.evaluate(H1))[1]) for h in ('#/constructor', '#/__proto__', '#/toString')]
    pg.evaluate(GO, '#/bill/HB1562'); l3 = pg.evaluate(BACK)
    ok(all(t == 'We could not find that page.' for _, t in seen) and 'function' not in l3 and not errs,
       f'frame CODE-7: #/constructor, #/__proto__ and #/toString are not found, calmly ({[t for _, t in seen]}; {l3!r}; errors {errs[:1]})')
    # S9: a step opened from a bill keeps Bills lit; from Home, Home
    pg.evaluate(GO, '#/bill/SB3025'); h = pg.evaluate("() => (document.querySelector('main a[href^=\"#/do/\"]') || {}).hash || ''")
    if h: pg.evaluate(GO, h); lit = pg.evaluate(LIT); ok(lit == 'bills', f'frame S9: a step opened from SB 3025 keeps the Bills door lit ({lit!r}; {pg.evaluate(BACK)!r})')
    else: ok(False, 'frame S9: SB 3025 has no step link for KR')
    pg.evaluate(GO, '#/'); h = pg.evaluate("() => (document.querySelector('main a[href^=\"#/do/\"]') || {}).hash || ''")
    if h: pg.evaluate(GO, h); lit = pg.evaluate(LIT); ok(lit == 'home', f'frame S9: a step opened from Home lights Home ({lit!r})')
    # C5: no time or room in a breakable text run
    for hh in ('#/', '#/calendar'):
        pg.evaluate(GO, hh); br_ = pg.evaluate(BREAKS)
        ok(not br_['bad'] and br_['kept'] > 0, f"frame C5 {hh}: every time and room is kept on one line ({br_['kept']} kept; loose: {br_['bad'][:2]})")
    # C9: the filter switch does not look like the lit door
    pg.evaluate(GO, '#/bills'); pg.wait_for_timeout(400)   # the door's colour eases in
    t = pg.evaluate("() => { const t = document.querySelector('main .tabs a[aria-current]'), d = document.querySelector('#bar-slot .doors [aria-current]'); if (!t || !d) return null; const s = getComputedStyle(t), e = getComputedStyle(d); return { tb: s.backgroundColor, db: e.backgroundColor, th: t.getBoundingClientRect().height, dh: d.getBoundingClientRect().height }; }")
    ok(t and t['tb'] != t['db'] and t['th'] < t['dh'], f'frame C9 Bills: the lit filter is not the lit door ({t})')
    # F3: the bar's box says its whole ask where it fits, fewer words where it is narrower; its label and the "/" hint stay
    f1 = pg.evaluate(FIND); pg.set_viewport_size({'width': 1024, 'height': 768}); pg.evaluate(GO, '#/bills'); pg.wait_for_timeout(200); f2 = pg.evaluate(FIND)
    pg.set_viewport_size({'width': 1440, 'height': 900}); pg.wait_for_timeout(200)
    ok(f1['words'] == 'Find a bill, issue or person' and f2['words'] == 'Bill, issue or person' and f1['fits'] and f2['fits']
       and f1['label'] == f2['label'] == 'Find a bill, issue or person' and f1['hint'] == f2['hint'] == '/', f"frame F3: the bar's box words fit at 1440 and 1024 ({f1}; {f2})")
    ok(not errs, 'frame KR 1440: no console errors ' + ' | '.join(errs[:2])); c.close()

    # S5: the List Home keeps its list beside a letter opened from Waiting on others
    c, pg, errs = frame_page(br, 'KR', extra='&home=list')
    pg.evaluate(GO, '#/'); h = pg.evaluate("() => (document.querySelector('#splitList a[href^=\"#/letter/\"]') || {}).hash || ''")
    if not h: ok(False, 'frame S5: no Waiting on others letter row in the List Home for KR')
    else:
        pg.evaluate(GO, h)
        s5 = pg.evaluate("h => ({ list: !!document.getElementById('splitList'), mark: !!document.querySelector('#splitList a[aria-current][href=\"' + h + '\"]') })", h)
        ok(s5['list'] and s5['mark'] and pg.evaluate(LIT) == 'home' and pg.evaluate(BACK) == 'Back to Home', f"frame S5: a waiting letter opens beside the list, its row marked ({s5}; {pg.evaluate(BACK)!r})")
    ok(not errs, 'frame KR list: no console errors ' + ' | '.join(errs[:2])); c.close()

    # R-431 (was WALKF-4, S1): the one link to staff7 is the practice band's "Compare in staff7": a new tab, marked once, it says so, and it
    # names the same place in staff7. The person menu has none: the practice person switch, My alerts, Help, and Sign out greyed.
    c, pg, errs = frame_page(br, 'NT')
    pg.evaluate(GO, '#/'); pg.click('#meBtn')
    m = pg.evaluate("""() => ({ s7: [...document.querySelectorAll('#meMenu a')].filter(a => /staff7/.test(a.getAttribute('href'))).length,
      mine: [...document.querySelectorAll('#meMenu .menu-more a')].map(a => a.getAttribute('href')), people: document.querySelectorAll('#meMenu .menu-people a').length,
      off: (b => b ? b.getAttribute('aria-disabled') + ' ' + b.innerText.replace(/\\s+/g, ' ').trim() : '')(document.querySelector('#meMenu .menu-off')) })""")
    pg.keyboard.press('Escape')
    band = pg.evaluate(S7, '#band-slot a'); every = pg.evaluate("() => [...document.querySelectorAll('a[href*=\"staff7.html\"]')].filter(a => !a.closest('main')).length")   # the frame's own; a page's are the sweep's
    pg.evaluate(GO, '#/lawmakers'); h7 = pg.evaluate("() => document.getElementById('bandS7').getAttribute('href')")
    ok(m['s7'] == 0 and m['mine'] == ['#/alerts', '#/help'] and m['people'] >= 6 and m['off'] == 'true Sign out Not in the practice copy'
       and len(band) == 1 and every == 1 and band[0]['t'] == '_blank' and 'noopener' in band[0]['r'] and band[0]['marks'] == 1
       and band[0]['name'] == 'Compare in staff7, opens staff7 in a new tab' and h7 == 'staff7.html?demo=1&as=NT#/more/legislators',
       f"frame R-431 NT: the menu has no staff7 link ({m}); the band's one link opens staff7 in a new tab at the same place ({band}; {every} outside the page; on Lawmakers: {h7})")
    ok(not errs, 'frame NT: no console errors ' + ' | '.join(errs[:2])); c.close()

    # C10: a stand-alone link has no inset and a 44px target on a phone
    c, pg, errs = frame_page(br, 'KR', 390, 844)
    pg.evaluate(GO, '#/kit')
    ls = pg.evaluate("() => [...document.querySelectorAll('main .btn.link')].filter(b => b.getBoundingClientRect().width > 0).map(b => [getComputedStyle(b).paddingLeft, Math.round(b.getBoundingClientRect().height)])")
    ok(ls and all(p == '0px' and hh >= 44 for p, hh in ls), f'frame C10 390: stand-alone links line up with the text and stay 44px tall ({ls[:3]})')
    pg.set_viewport_size({'width': 320, 'height': 700}); pg.evaluate(GO, '#/kit'); pg.wait_for_timeout(300)
    side = pg.evaluate('() => document.documentElement.scrollWidth - innerWidth'); ok(side <= 0, f'frame CHK-10 320: the parts kit has no sideways scroll ({side}px)')
    ok(not errs, 'frame KR 390: no console errors ' + ' | '.join(errs[:2])); c.close()


with sync_playwright() as p:
    br = p.chromium.launch()
    if not QUICK: frame_checks(br)
    for w, hgt in SIZES:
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
            done = set()
            def visit(h):
                if h in done: return []
                done.add(h); pg.evaluate(GO, h)
                return check(pg, errs, bad, tag, h, w < 900)
            for door in DOORS:
                links = visit(door)
                for h in [x for x in links if x not in done][:FOLLOW]: visit(h)
            for h in NEW: visit(h)
            for sid in pg.evaluate("() => window.__staff8.ctx.steps().slice(0, 3).map(s => s.id)"):
                visit('#/do/' + sid)
            visit('#/no-such-page')
            ctx.close()
    br.close()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes)')
sys.exit(1 if bad_n else 0)
