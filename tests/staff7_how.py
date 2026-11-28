# R-413 B5: every step page that has a Help guide ends, just above its footer, with one quiet "How this works" link to that guide
# (write, resubmit, approve, second, file, check, missed -> #/more/help/testimony; ask, chairfu, decide -> #/more/help/ask). It is 44 high on a phone and
# never under the docked bar; pressing it opens the guide and Back returns to the same step. Steps with no guide (lead changes) have no line.
# Practice people hold: write (NT), resubmit (KR), approve (KR), file (KR), ask (KR), chairfu (KV), check (KV after a position change on HB2121).
# Nobody holds second, missed, decide or place in the practice copy: those are not tested here.
#   python3 tests/staff7_how.py [base]     base defaults to http://localhost:8832
import sys
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8832').rstrip('/')
res = []
def ok(c, m): res.append(bool(c)); print('PASS' if c else 'FAIL', m)

STEP = "async ([k]) => { const d = await import('/staff6/data.js'), s = await import('/staff7/steps.js'); return s.stepsFor(d.S.me).find(x => x.kind === k)?.id || ''; }"
LINE = """() => { const as = [...document.querySelectorAll('#app a')].filter(a => a.textContent.trim() === 'How this works'), a = as[0];
  const f = document.querySelector('.sfoot'), r = a && a.getBoundingClientRect(), g = f && f.getBoundingClientRect();
  return { n: as.length, href: a ? a.getAttribute('href') : '', h: r ? Math.round(r.height) : 0, bottom: r ? Math.round(r.bottom) : 0, top: r ? Math.round(r.top) : 0, ftop: g ? Math.round(g.top) : -1, fbottom: g ? Math.round(g.bottom) : -1,
    before: !!(a && f && (a.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING)), pos: f ? getComputedStyle(f).position : '', sx: document.documentElement.scrollWidth - document.documentElement.clientWidth }; }"""
def scroll_end(pg): pg.evaluate("() => { window.scrollTo(0, document.documentElement.scrollHeight); document.querySelectorAll('.paper').forEach(p => p.scrollTop = p.scrollHeight); }"); pg.wait_for_timeout(300)
def settle(pg, ms=500): pg.wait_for_timeout(ms)

def open_as(br, who, w, h, hash='#/'):
    ctx = br.new_context(viewport={'width': w, 'height': h}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'{BASE}/staff7.html?demo=1&as={who}{hash}'); pg.wait_for_selector('.paper', timeout=60000)
    pg.evaluate("Promise.all([document.fonts.load('600 16px Poppins'), document.fonts.load('400 16px Lato'), document.fonts.load('700 16px Lato')])"); pg.wait_for_timeout(500)
    return pg, errs

def check_page(pg, errs, w, h, tag, guide):
    L = pg.evaluate(LINE)
    ok(L['n'] == 1, f'{tag}: "How this works" is there once ({L["n"]})')
    ok(L['href'] == '#/more/help/' + guide, f'{tag}: it goes to #/more/help/{guide} ({L["href"]})')
    ok(L['before'], f'{tag}: it sits before the footer in the page')
    ok(L['h'] >= 44 if w <= 500 else L['h'] > 0, f'{tag}: height {L["h"]} (44 on a phone)')
    if w <= 500:
        ok(L['pos'] == 'sticky', f'{tag}: the footer is docked ({L["pos"]})')
        ok(L['bottom'] <= L['ftop'] or L['top'] >= L['fbottom'], f'{tag}: at first paint the line is not under the docked bar (line {L["top"]}-{L["bottom"]}, bar {L["ftop"]}-{L["fbottom"]})')
        scroll_end(pg); L2 = pg.evaluate(LINE)
        ok(L2['bottom'] <= L2['ftop'] and L2['top'] >= 0, f'{tag}: after scrolling to the end it is in view and above the bar (line {L2["top"]}-{L2["bottom"]}, bar top {L2["ftop"]})')
        ok(L2['sx'] <= 0, f'{tag}: no sideways scroll ({L2["sx"]})')
    # R-413 fix: the link's left edge is the text column's left edge (no button padding); first heading or paragraph in .stmain, else the footer's first button
    X = pg.evaluate("""() => { const a = [...document.querySelectorAll('#app a')].find(a => a.textContent.trim() === 'How this works'), m = document.querySelector('.stmain'), r = m && [...m.querySelectorAll('h2, p, .lead, .hint')].find(e => e.getBoundingClientRect().width > 0 && !e.closest('.letter, .lcard, .fcard, .card')), f = document.querySelector('.sfoot .btn');
      const x = e => e ? Math.round(e.getBoundingClientRect().left * 10) / 10 : null; return { a: x(a), ref: x(r), foot: x(f), tag: r ? r.tagName : '' }; }""")
    ref = X['ref'] if X['ref'] is not None else X['foot']
    ok(ref is not None and abs(X['a'] - ref) <= 1, f'{tag}: the link\'s left edge is within 1px of the text above it ({X["a"]} vs {ref}, {X["tag"] or "footer button"})')
    before = pg.evaluate('location.hash')
    pg.locator('#app a', has_text='How this works').click(); settle(pg, 700)
    ok(pg.evaluate('location.hash') == '#/more/help/' + guide and pg.locator('#tbBack').count() == 1, f'{tag}: pressing it opens the guide ({pg.evaluate("location.hash")})')
    back = pg.inner_text('#tbBack').strip() if pg.locator('#tbBack').count() else ''
    print('   Back in the guide reads:', repr(back))
    pg.click('#tbBack'); settle(pg, 800)
    ok(pg.evaluate('location.hash') == before, f'{tag}: Back returns to the same step ({before} -> {pg.evaluate("location.hash")})')
    ok(pg.locator('#app a', has_text='How this works').count() == 1, f'{tag}: the step is drawn again with its line')
    ok(not errs, f'{tag}: no page error ({errs[:1]})')

with sync_playwright() as p:
    br = p.chromium.launch()
    CASES = [('write', 'NT', 'testimony'), ('resubmit', 'KR', 'testimony'), ('approve', 'KR', 'testimony'), ('file', 'KR', 'testimony'), ('ask', 'KR', 'ask'), ('chairfu', 'KV', 'ask')]
    for w, h, tag in ((1440, 900, 'laptop'), (390, 844, 'phone')):
        for kind, who, guide in CASES:
            pg, errs = open_as(br, who, w, h)
            sid = pg.evaluate(STEP, [kind]); ok(sid, f'{tag} {kind}: {who} holds the step')
            pg.evaluate(f"location.hash = '#/do/' + encodeURIComponent({sid!r})"); pg.wait_for_selector('.sfoot, #flSlot', timeout=20000); settle(pg, 500)
            check_page(pg, errs, w, h, f'{tag} {kind}', guide)
            pg.context.close()
        # check: a position change on HB2121 gives Kevin "Check your testimony"
        pg, errs = open_as(br, 'KV', w, h, '#/bill/HB2121')
        pg.click('#bEditGo'); settle(pg, 250); pg.click('label.bs:has(#bp-oppose)'); pg.click('#bSave'); settle(pg, 800)
        pg.evaluate("location.hash = '#/'"); settle(pg, 600)
        row = pg.locator('a.sr3', has_text='Check your testimony')
        ok(row.count() == 1, f'{tag} check: Kevin holds "Check your testimony" after the position change')
        if row.count() == 1:
            row.click(); pg.wait_for_selector('#chgBtn', timeout=20000); settle(pg, 500)
            check_page(pg, errs, w, h, f'{tag} check', 'testimony')
        pg.context.close()
        # a step with no guide: lead changes (an admin) have no line
        pg, errs = open_as(br, 'NT', w, h, '#/do/leads'); settle(pg, 600)
        ok(pg.locator('.sfoot').count() >= 1 and pg.locator('#app a', has_text='How this works').count() == 0, f'{tag} lead changes: no "How this works" line')
        pg.context.close()
    br.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
