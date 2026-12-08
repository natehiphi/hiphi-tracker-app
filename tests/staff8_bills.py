# staff8's Bills door and Search (R-430 spec sections 1 and 8), as six practice people at three sizes.
# Every page: no page or console error, no request outside this server and Google Fonts, no sideways scroll, one visible h1,
# at most one filled button in view, and at 390 wide every visible button and link in <main> at least 44px tall.
# As KR, NT and MR (at 1440x900): each filter's groups and counts against the data layer, the watch-only line, a filter and the
# watch line keep the focus, a row opens its bill and Back finds the row again; Search finds HB 1523 by "HB 1523", "hb1523",
# "1523" and a word of its nickname, "e-cigarette" finds the e-cigarette bills, an empty search, no result, Enter opens the first,
# the arrow keys move, "/" focuses the box, recently opened, the bar's box and its list, a committee and a bill nobody tracks.
# The R-430 fix round: a whole bill number no bill carries ("SB 15") goes to the results page, which says so (WALKF-5); a bill put on an
# issue is found by the issue's words at once (CODE-3); each group is one card with hairlines, the counts on the filter pills, "You" for
# the viewer, the name never narrower than the status at 1280 and up (C7); Search rows without a repeated icon or a dangling dot, a
# summary for a name in one quiet line (C12); section headings in the --h2 face.
#   python3 tests/staff8_bills.py [base]      base defaults to http://127.0.0.1:8871
import sys, json, re
from playwright.sync_api import sync_playwright
args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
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
# the Bills rows' look (C7): one card per group, rows without their own border, the name column at least as wide as the status
LOOK = """() => { const main = document.querySelector('main'), cs = e => getComputedStyle(e), seen = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0; };
  const rows = [...main.querySelectorAll('.bl-row')].filter(a => !a.closest('details:not([open])') && a.getBoundingClientRect().width > 0);   // a closed fold's rows are not drawn
  return { cards: [...main.querySelectorAll('.sec .bl-rows')].map(c => cs(c).borderTopStyle !== 'none' && parseFloat(cs(c).borderTopWidth) > 0 && parseFloat(cs(c).borderTopLeftRadius) >= 12).filter(Boolean).length,
    groups: [...main.querySelectorAll('.sec .bl-rows')].length, rowBorders: rows.filter(a => cs(a).borderLeftStyle !== 'none' && parseFloat(cs(a).borderLeftWidth) > 0).length,
    bordered: [...main.querySelectorAll('*')].filter(e => seen(e) && cs(e).borderLeftStyle !== 'none' && parseFloat(cs(e).borderLeftWidth) > 0 && cs(e).borderTopStyle !== 'none' && parseFloat(cs(e).borderTopWidth) > 0).length,
    narrow: rows.filter(a => a.querySelector('.bl-name').getBoundingClientRect().width + 1 < a.querySelector('.bl-st').getBoundingClientRect().width).length,
    shortWrapped: rows.filter(a => { const n = a.querySelector('.bl-name'); return n.innerText.trim().length <= 32 && n.getBoundingClientRect().height > 1.6 * parseFloat(cs(n).lineHeight); }).map(a => a.querySelector('.bl-name').innerText.trim()).slice(0, 3),
    tabs: [...main.querySelectorAll('.bl-head .tabs a')].map(a => a.innerText.replace(/\\s+/g, ' ').trim()), kick: !!main.querySelector('.bl-head .kick'),
    h2: [...main.querySelectorAll('.sec:not(.fold) > .sec-top .sec-h')].map(h => cs(h).fontSize + ' ' + cs(h).fontFamily.split(',')[0]) }; }"""

SORT_LINE = """async () => { const D = await import('/staff7/sort_data.js'), me = window.__staff8.ctx.me, sorts = D.sorts(me);
  if (sorts) { D.ensure(me, 'matching'); for (let i = 0; i < 80 && !D.ready(me, 'matching'); i++) await new Promise(r => setTimeout(r, 100)); }
  await new Promise(r => setTimeout(r, 500));
  const a = document.querySelector('.bills .bl-sort a'), e = sorts ? D.entryLine(me) : null;
  return { sorts, href: a ? a.getAttribute('href') : null, text: a ? a.innerText.trim() : '', want: e ? e.text : null, h: a ? a.getBoundingClientRect().height : 0 }; }"""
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
    # C7: one card per group with hairlines, counts on the pills, "You" for the viewer
    pg.evaluate(GO, '#/bills'); L = pg.evaluate(LOOK)
    me = pg.evaluate("async () => { const { S } = await import('/staff6/data.js'); return S.me.full_name.split(' ')[0]; }")
    leads = pg.evaluate("() => [...document.querySelectorAll('main .bl-row .bl-lead')].map(e => e.innerText.replace('Lead:', '').trim())")
    ok(L['cards'] == L['groups'] > 0 and L['rowBorders'] == 0 and L['bordered'] <= 10 and not L['kick'], f"{tag} Bills: one card per group ({L['cards']} of {L['groups']}), no row of its own border, {L['bordered']} bordered things in view, no kicker")
    ok(len(L['tabs']) == 3 and all(re.search(r'\d', t) for t in L['tabs']) and f"All tracked {model['all']['n']}" in L['tabs'][2] and f"Mine {model['mine']['n']}" in L['tabs'][0], f"{tag} the counts are on the filter pills {L['tabs']}")
    ok(leads and me not in leads and (who != 'KR' or 'You' in leads), f"{tag} the lead column says You, never {me!r} ({sorted(set(leads))[:5]})")
    ok(all(h.startswith('24px Fraunces') for h in L['h2']), f"{tag} the group headings use --h2 ({L['h2'][:2]})")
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
    # WALKF-5: a whole bill number no bill carries (SB 15: the session has SB 150 and SB 1504, no SB 15) goes to the results page, which says
    # so above the closest; a number that is a bill opens it, ours (HB 1523) or one nobody tracks (SB 5, asked of the data layer as "SB5")
    pg.evaluate(GO, '#/bills'); pg.click('#findIn'); pg.keyboard.type('SB 15'); pg.wait_for_timeout(700); pg.keyboard.press('Enter'); pg.wait_for_timeout(600)
    at = pg.evaluate("() => location.hash"); note = pg.locator('main .sr-nonum').inner_text() if pg.locator('main .sr-nonum').count() else ''
    nos = pg.evaluate("() => [...document.querySelectorAll('main a.sr-row[data-no]')].map(a => a.dataset.no)")
    ok(at == '#/search?q=SB%2015' and 'No bill numbered SB 15.' in note and nos and nos[0].startswith('SB15') and 'SB15' not in nos, f"{tag} the bar: 'SB 15' + Enter goes to the results page, which says {note!r} above the closest {nos[:3]}")
    pg.focus('#srIn'); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
    ok(pg.evaluate("() => location.hash") == '#/search?q=SB%2015', f"{tag} the page: Enter on 'SB 15' stays on the results ({pg.evaluate('() => location.hash')})")
    pg.evaluate(GO, '#/search?q=SB%204999'); pg.wait_for_timeout(500)
    ok('No bill numbered SB 4999.' in pg.locator('main').inner_text(), f"{tag} 'SB 4999': the page says there is no bill with that number")
    # R-431: a bill nobody tracks now opens its own bill page (search.js), where it can be tracked, not Search's page for it
    for q, want in [('HB 1523', '#/bill/HB1523'), ('SB 5', '#/bill/SB5')]:
        pg.evaluate(GO, '#/bills'); pg.click('#findIn'); pg.keyboard.type(q); pg.wait_for_timeout(700); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
        ok(pg.evaluate("() => location.hash") == want, f"{tag} the bar: {q!r} + Enter opens {want} ({pg.evaluate('() => location.hash')})")
    # CODE-3: a bill put on an issue is found by the issue's words at once (the index is read again after a write)
    search(pg, '1562')
    iss = pg.evaluate("""async () => { const d = await import('/staff6/data.js'); const b = d.S.bills.find(x => x.bill_number === 'HB1562');
      const i = d.S.issues.find(x => !x.archived_at && !(d.S.billIssues || []).some(l => l.bill_id === b.id && l.issue_id === x.id) && x.name.split(' ').length >= 3);
      await d.DB.setBillIssue(b.id, i.id, true); return { id: i.id, words: i.name.split(' ').slice(0, 3).join(' ') }; }""")
    r = search(pg, iss['words'])
    pg.evaluate(GO, '#/bills'); pg.click('#findIn'); pg.keyboard.type(iss['words']); pg.wait_for_timeout(450)
    opts = pg.evaluate("() => [...document.querySelectorAll('#findPanel [role=option]')].map(a => a.getAttribute('href'))"); pg.keyboard.press('Escape')
    ok('#/bill/HB1562' in r and '#/bill/HB1562' in opts, f"{tag} HB 1562 put on {iss['words']!r}: Search finds it by the issue's words at once (page {('#/bill/HB1562' in r)}, bar {('#/bill/HB1562' in opts)})")
    pg.evaluate("async id => { const d = await import('/staff6/data.js'); const b = d.S.bills.find(x => x.bill_number === 'HB1562'); await d.DB.setBillIssue(b.id, id, false); }", iss['id'])
    # C12: no repeated icon, the number without a dot, a summary for a name in one quiet line; headings in --h2
    search(pg, 'pesticide'); pg.wait_for_timeout(500)
    c = pg.evaluate("""() => { const cs = e => getComputedStyle(e), gs = [...document.querySelectorAll('main .sr-g')];
      return { icons: gs.filter(g => g.id !== 'sr-g-recent' && g.querySelector('.sr-gh').id !== 'sr-g-recent').reduce((n, g) => n + g.querySelectorAll('.sr-ic').length, 0),
        dots: [...document.querySelectorAll('main .sr-row')].filter(a => /^\\s*·/.test((a.querySelector('.sr-no') || a.querySelector('.bn-no') || {}).textContent || '')).length,
        sums: [...document.querySelectorAll('main .sr-row.sum')].map(a => { const n = a.querySelector('.sr-n'); return [cs(a.querySelector('.sr-t')).fontWeight, Math.round(n.getBoundingClientRect().height / parseFloat(cs(n).lineHeight))]; }),
        nums: [...document.querySelectorAll('main .sr-row[data-k="bill"]')].every(a => /^[A-Z]+ \\d+$/.test((a.querySelector('.sr-no') || {}).textContent || '')),
        h2: gs.map(g => cs(g.querySelector('.sr-gh')).fontSize).filter(x => x !== '24px').length }; }""")
    ok(c['icons'] == 0 and c['dots'] == 0 and c['nums'] and c['sums'] and all(w == '400' and l == 1 for w, l in c['sums']) and c['h2'] == 0,
       f"{tag} search 'pesticide': no icon in a group of one kind, no dangling dot, every number shown, {len(c['sums'])} summaries in one regular line, headings at 24px {c if not (c['icons'] == 0 and c['dots'] == 0) else ''}")
    # a committee, and a bill nobody tracks
    pg.evaluate(GO, '#/search/committee/HHS'); t = pg.locator('main h1').inner_text()
    nb = pg.locator('main a[href^="#/bill/"]').count()   # the committee page's own rows (lawmakers.js draws them; any class): links to our bills
    ok('Health and Human Services' in t and nb > 0, f"{tag} the HHS committee page: {t!r}, {nb} links to our bills")
    pg.evaluate(GO, '#/search/other/SB1523'); t = pg.locator('main h1').inner_text()
    ok('SB 1523' in t, f"{tag} a bill nobody tracks: {t[:60]!r}")
    # R-431: Track is on the bill's own page in staff8 (#/bill/<no>, bill.js); Search's page for it belongs to another builder
    pg.evaluate(GO, '#/bill/SB1523'); pg.wait_for_timeout(200)
    ok(pg.locator('main #b8TrackGo', has_text='Track this bill').count() == 1 and pg.locator('main a[href*="staff7"]').count() == 0, f"{tag} #/bill/SB1523: a bill nobody tracks offers Track this bill, in staff8")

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
                if h.startswith('#/bills') and w >= 1280:
                    L = pg.evaluate(LOOK)
                    ok(L['narrow'] == 0 and not L['shortWrapped'], f"{tag} {h}: the name is never narrower than the status, and no short name wraps {L['shortWrapped']}")
            # R-431: "Sort N new bills" on Bills, for the people who sort (admins, a coalition's owner or helpers); the number is staff7's own count
            pg.evaluate(GO, '#/bills'); sl = pg.evaluate(SORT_LINE)
            if sl['sorts'] and sl['want']:
                num = sl['want'].replace(' to sort', '')
                ok(sl['href'] == '#/sort' and sl['text'] in (f'Sort {num} new bills', 'Sort 1 new bill') and (w >= 900 or sl['h'] >= 43.5), f"{tag} #/bills: {sl['text']!r} opens #/sort (staff7 says {sl['want']!r})")
            else:
                ok(sl['href'] is None, f"{tag} #/bills: no sort line for someone who does not sort (or with nothing to sort)")
            check(pg, errs, bad, tag, '#/bills with the sort line', w < 900)
            if w == 1440 and who in DEEP:
                try: deep(pg, who, tag)
                except Exception as e: ok(False, f'{tag} the deeper checks stopped: {str(e)[:200]}')
                if errs or bad: ok(False, f'{tag} errors during the deeper checks: {errs[:3]} {bad[:3]}'); del errs[:]; del bad[:]
            ctx.close()
    br.close()
n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes)')
sys.exit(1 if bad_n else 0)
