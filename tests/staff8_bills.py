# staff8's Bills door and Search (R-430 spec sections 1 and 8), as six practice people at three sizes.
# Every page: no page or console error, no request outside this server and Google Fonts, no sideways scroll, one visible h1,
# at most one filled button in view, and at 390 wide every visible button and link in <main> at least 44px tall.
# As KR, NT and MR (at 1440x900): each filter's groups and counts against the data layer, the watch-only line, a filter and the
# watch line keep the focus, a row opens its bill and Back finds the row again; Search finds HB 1523 by "HB 1523", "hb1523",
# "1523" and a word of its nickname, "e-cigarette" finds the e-cigarette bills, an empty search, no result, Enter opens the first,
# the arrow keys move, "/" focuses the box, recently opened, the bar's box and its list, a committee and a bill nobody tracks.
#   python3 tests/staff8_bills.py [base]      base defaults to http://127.0.0.1:8871
import sys, json, re
from playwright.sync_api import sync_playwright
args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = (args[0] if args else 'http://127.0.0.1:8871').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
DEEP = ['KR', 'NT', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
PAGES = ['#/bills', '#/bills?f=top', '#/bills?f=all', '#/bills?f=all&watch=1', '#/search', '#/search?q=HB%201523', '#/search?q=e-cigarette', '#/search?q=zzqx',
         '#/search/committee/HHS', '#/search/other/SB1523']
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
    vape: (() => { const c = main.cloneNode(true); c.querySelectorAll('[data-k="other"], .sr-sub .page-h, .sr-sub .lede').forEach(e => e.remove()); return /\\bvap(e|es|ing)\\b/i.test(c.textContent); })() }; }"""   # the Legislature's own titles (bills nobody tracks) stay as written
# What each filter should hold, worked out here from the data layer's own facts (not from bills.js)
MODEL = """async () => {
  const d = await import('/staff6/data.js'), m = await import('/staff6/model.js'), st = await import('/staff7/standing.js'), pl = await import('/staff7/place.js'), s7 = await import('/staff7/steps.js');
  const S = d.S, wEnd = s7.weekBounds()[1], T = S.bills.filter(b => b.tracked !== false), out = {};
  const grp = b => { if (!st.isAlive(b)) return 'stopped'; const k = pl.placeOf(b).key; if (['law', 'adopted', 'ballot'].includes(k)) return 'passed';
    const h = m.hearingAhead(b); if (h) return Date.parse(h.scheduled_at) < wEnd ? 'week' : 'later'; if (k === 'being_heard') return 'week';
    if (m.carryIdle(b) && !st.isAmberRisk(b)) return 'stopped'; return 'moving'; };
  const F = { mine: d.isMine, top: b => d.priorityOf(b.position) === 1 || b.priority === 1, all: () => true };
  for (const [f, of] of Object.entries(F)) { const v = T.filter(of), shown = v.filter(b => b.position !== 'monitor'), g = {}; for (const b of shown) g[grp(b)] = (g[grp(b)] || 0) + 1; out[f] = { n: v.length, watch: v.length - shown.length, g }; }
  return out; }"""
SEEN = """() => [...document.querySelectorAll('main .sec')].map(s => ({ id: s.id, n: +((s.querySelector('.sec-h .count') || {}).textContent || -1), rows: s.querySelectorAll('.bl-row').length }))"""
ACT = "() => { const a = document.activeElement; return a ? (a.id || a.getAttribute('href') || a.tagName) : '' }"
ROWS = "() => [...document.querySelectorAll('main a.sr-row')].map(a => a.getAttribute('href'))"

def check(pg, errs, bad, tag, h, phone):
    c = pg.evaluate(CHECK); probs = []
    if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
    if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
    if c['side'] > 0: probs.append(f"sideways scroll by {c['side']}px")
    if len(c['h1']) != 1: probs.append(f"{len(c['h1'])} visible h1 {c['h1']}")
    if len(c['filled']) > 1: probs.append(f"{len(c['filled'])} filled buttons in view {c['filled']}")
    if phone and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
    if c['vape']: probs.append('the word vape')
    ok(not probs, f"{tag} {h}" + (f" [{c['h1'][0][:40]}]" if len(c['h1']) == 1 else '') + (': ' + ' ;; '.join(probs) if probs else ''))
    del errs[:]; del bad[:]

def search(pg, q):
    pg.evaluate(GO, '#/search?q=' + q.replace(' ', '%20')); pg.wait_for_timeout(350)
    return pg.evaluate(ROWS)

def deep(pg, who, tag):
    model = pg.evaluate(MODEL)
    for f in ['mine', 'top', 'all']:
        pg.evaluate(GO, '#/bills' + ('' if f == 'mine' else '?f=' + f))
        secs = {s['id'][3:]: s for s in pg.evaluate(SEEN)}; want = model[f]
        if not want['n']:
            ok(pg.locator('main .bl-empty').count() == 1 and not secs, f"{tag} {f}: nothing here, and the empty line says so"); continue
        probs = []
        for k in ['week', 'later', 'moving', 'passed', 'stopped']:
            n = want['g'].get(k, 0)
            if k in ['later', 'passed'] and not n:
                if k in secs: probs.append(f'{k} drawn while empty')
                continue
            s = secs.get(k)
            if not s: probs.append(f'{k} missing'); continue
            if s['n'] != n: probs.append(f"{k} says {s['n']}, the data has {n}")
            if s['rows'] != n: probs.append(f"{k} has {s['rows']} rows, the data has {n}")
        wl = pg.locator('main .bl-watch a')
        if want['watch']:
            if wl.count() != 1 or f"{want['watch']} more on watch only" not in wl.inner_text(): probs.append(f"watch line should say {want['watch']} more")
        elif wl.count(): probs.append('a watch line with nothing on watch')
        ok(not probs, f"{tag} {f}: groups {want['g']}, watch {want['watch']}" + (': ' + '; '.join(probs) if probs else ''))
    # a filter keeps the focus and its place in Back's trail; the watch line shows the Monitor bills in the groups
    pg.evaluate(GO, '#/bills'); n0 = pg.evaluate("() => history.state && history.state.t8")
    pg.locator('main .tabs a', has_text='All tracked').click(); pg.wait_for_timeout(250)
    ok(pg.evaluate("() => location.hash") == '#/bills?f=all' and pg.evaluate(ACT) == '#/bills?f=all' and pg.evaluate("() => history.state.t8") == n0,
       f"{tag} the All tracked filter opens in place and keeps the focus ({pg.evaluate(ACT)})")
    before = pg.locator('main .bl-row').count()
    pg.locator('main .bl-watch a').click(); pg.wait_for_timeout(300)
    ok(pg.evaluate("() => location.hash") == '#/bills?f=all&watch=1' and pg.locator('main .bl-row').count() == before + model['all']['watch'] and 'Hide the' in pg.locator('main .bl-watch a').inner_text(),
       f"{tag} the watch line shows the {model['all']['watch']} Monitor bills ({before} -> {pg.locator('main .bl-row').count()})")
    # a row opens its bill; Back finds the row again
    pg.evaluate(GO, '#/bills?f=all'); first = pg.locator('main .bl-row').first; href = first.get_attribute('href'); first.click(); pg.wait_for_timeout(300)
    at = pg.evaluate("() => location.hash"); pg.evaluate("() => history.back()"); pg.wait_for_timeout(400)
    ok(at == href and href.startswith('#/bill/') and pg.evaluate(ACT) == href, f"{tag} a row opens {href} and Back puts the focus on it again ({at}, {pg.evaluate(ACT)})")
    # Search: the number three ways, a nickname word, e-cigarette, nothing, no result
    for q in ['HB 1523', 'hb1523', '1523']:
        r = search(pg, q); ok(r[:1] == ['#/bill/HB1523'], f"{tag} search {q!r} finds HB 1523 first ({r[:2]})")
    word = pg.evaluate("async () => { const { S } = await import('/staff6/data.js'); const s7 = await import('/staff7/steps.js'); const b = S.bills.find(x => x.bill_number === 'HB1523'); return s7.billName(b).split(/\\s+/).sort((a, b) => b.length - a.length)[0]; }")
    r = search(pg, word); ok('#/bill/HB1523' in r[:3], f"{tag} search {word!r} (a word of its nickname) finds HB 1523 ({r[:3]})")
    want = pg.evaluate("async () => { const { S } = await import('/staff6/data.js'); const s7 = await import('/staff7/steps.js'); const m = await import('/staff6/model.js'); return S.bills.filter(b => b.tracked !== false && /e-cigarette/i.test(s7.billName(b))).map(b => '#/bill/' + m.billRef(b)); }")
    search(pg, 'e-cigarette')
    if pg.locator('main [data-act="more-bills"]').count(): pg.locator('main [data-act="more-bills"]').click(); pg.wait_for_timeout(150)
    r = pg.evaluate(ROWS); miss = [h for h in want if h not in r]
    ok(want and not miss and pg.locator('main mark').count() > 0, f"{tag} search 'e-cigarette' finds the {len(want)} e-cigarette bills, marked" + (f'; missing {miss[:3]}' if miss else ''))
    r = search(pg, 'zzqx'); ok(not r and 'Nothing found' in pg.locator('main').inner_text(), f"{tag} search 'zzqx': no result, and the page says so")
    pg.evaluate(GO, '#/search'); pg.wait_for_timeout(200)
    ok(pg.evaluate(ACT) == 'srIn' and pg.locator('main .sr-hint').count() == 1, f"{tag} an empty search: the box has the focus and the hint shows ({pg.evaluate(ACT)})")
    # Enter opens the first; Back keeps what was typed and the row; recently opened; the arrows; "/"
    pg.fill('#srIn', '1523'); pg.wait_for_timeout(350); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    ok(pg.evaluate("() => location.hash") == '#/bill/HB1523', f"{tag} Enter opens the first result ({pg.evaluate('() => location.hash')})")
    pg.evaluate("() => history.back()"); pg.wait_for_timeout(400)
    ok(pg.input_value('#srIn') == '1523' and pg.evaluate(ACT) == '#/bill/HB1523', f"{tag} Back to Search: the words and the row are as they were ({pg.input_value('#srIn')!r}, {pg.evaluate(ACT)})")
    pg.evaluate(GO, '#/bills'); pg.evaluate(GO, '#/search'); pg.wait_for_timeout(200)
    rec = pg.locator('#sr-g-recent').count() and pg.evaluate(ROWS)
    ok(rec and rec[0] == '#/bill/HB1523', f"{tag} recently opened: HB 1523 first ({(rec or [])[:2]})")
    search(pg, 'health'); pg.focus('#srIn'); pg.keyboard.press('ArrowDown'); a1 = pg.evaluate(ACT); pg.keyboard.press('ArrowDown'); a2 = pg.evaluate(ACT)
    pg.keyboard.press('ArrowUp'); pg.keyboard.press('ArrowUp'); a3 = pg.evaluate(ACT); rows = pg.evaluate(ROWS)
    ok(a1 == rows[0] and a2 == rows[1] and a3 == 'srIn', f"{tag} the arrow keys move through the results and back to the box ({a1}, {a2}, {a3})")
    pg.evaluate("() => document.activeElement.blur()"); pg.keyboard.press('/')
    ok(pg.evaluate(ACT) == 'srIn', f"{tag} '/' focuses the page's box ({pg.evaluate(ACT)})")
    # the bar's box: its list, the arrows, Escape, Enter
    pg.evaluate(GO, '#/bills'); pg.click('#findIn'); pg.keyboard.type('1523'); pg.wait_for_timeout(350)
    opts = pg.evaluate("() => [...document.querySelectorAll('#findPanel [role=option]')].map(a => a.getAttribute('href'))")
    ok(not pg.locator('#findPanel').is_hidden() and opts[:1] == ['#/bill/HB1523'] and opts[-1].startswith('#/search?q='), f"{tag} the bar's list: HB 1523 first, See all last ({opts[:2]} ... {opts[-1:]})")
    pg.keyboard.press('ArrowDown'); ad = pg.get_attribute('#findIn', 'aria-activedescendant')
    pg.keyboard.press('Escape'); closed = pg.locator('#findPanel').is_hidden()
    pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    ok(ad == 'fp-0' and closed and pg.evaluate("() => location.hash") == '#/bill/HB1523', f"{tag} the bar's list: arrows, Escape closes, Enter opens ({ad}, {closed}, {pg.evaluate('() => location.hash')})")
    # a committee, and a bill nobody tracks
    pg.evaluate(GO, '#/search/committee/HHS'); t = pg.locator('main h1').inner_text()
    ok('Health and Human Services' in t and pg.locator('main .bl-row').count() > 0, f"{tag} the HHS committee page: {t!r}, {pg.locator('main .bl-row').count()} of our bills")
    pg.evaluate(GO, '#/search/other/SB1523'); t = pg.locator('main h1').inner_text()
    ok('SB 1523' in t and pg.locator('main a', has_text='Track it in staff7').count() == 1, f"{tag} a bill nobody tracks: {t[:60]!r}")

with sync_playwright() as p:
    br = p.chromium.launch()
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
            for h in PAGES:
                pg.evaluate(GO, h); pg.wait_for_timeout(250 if h.startswith('#/search') else 0)
                check(pg, errs, bad, tag, h, w < 900)
            if w == 1440 and who in DEEP:
                try: deep(pg, who, tag)
                except Exception as e: ok(False, f'{tag} the deeper checks stopped: {str(e)[:200]}')
                if errs or bad: ok(False, f'{tag} errors during the deeper checks: {errs[:3]} {bad[:3]}'); del errs[:]; del bad[:]
            ctx.close()
    br.close()
n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes)')
sys.exit(1 if bad_n else 0)
