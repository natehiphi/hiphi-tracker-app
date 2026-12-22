# staff8 · More, the More door, the phone's search and the person menu (R-431, the FRAME builder's own browser test).
# As NT, KR, JS, JM, KV and MR at 1440x900, 1280x800 and 390x844, on #/more: no page error, no console error, no request outside this server
# and Google Fonts, no sideways scroll, exactly one visible h1, at most one filled button in view, at 390 every visible button and link in
# <main> at least 44px tall, no link to staff7. Then what the page and the frame do:
#   - the More door is lit (the laptop's pill, the phone's tab); each person sees only what they can use: everyone Team, Public words,
#     Lawmakers, Committees, My alerts, Help and Capitol words; an admin also Look over lead changes; someone who sorts Sort new bills
#   - each count is the owning page's own: Sort's entryLine (staff7/sort_data.js), the admin's lead changes (staff7/team_data.js pendingUnits,
#     staff7's do_leads stepCount), the public changes waiting (staff7/public_list.js waitingRows), and the Team line in Home's words (today.js teamOf),
#     whose numbers are the ones Team's own page lists for that person, admin or not
#   - every row opens its place with the right door lit (Bills for Sort new bills), the page's h1 naming it as the row does, "Back to More",
#     and Back returns to More (NT at 1440, KR at 390)
#   - a phone: the bar's own search box sits at the top of More with its suggestions; Enter goes on; Search lights the More tab (a laptop lights
#     no door there); the More tab pressed again on More goes to the box; at a laptop width the box is back in the bar and still suggests
#   - the person menu: the practice people, My alerts and Help (staff8's own), Sign out greyed; Escape, a place, the phone's ways in
#   - the practice band: one "Compare in staff7" link, a new tab, naming the same place in staff7; old staff7 addresses become staff8's
#   - the fix round (R-431 review): on a phone More's box comes first, above the h1 (STRUCT-3); the phone's Search page has "Back to More"
#     and the X, and every search box asks in one set of words that fit (STRUCT-9); Sort new bills lights the door it was opened from, Bills
#     when nothing came before (STRUCT-10); More's group labels are Issues' kickers with no counts (CR-7); the toast sits above a docked row
#     (--dock-h) on a laptop and a phone
#   - R-431 re-score: Search cleans a typed bill number ("H.B. 1523", "HB1523 HD1", "hb 1523 sd2", "S.B.1523") and finds that bill, never
#     the other chamber's of the same number, on the page, with Enter and under the bar's box (P3); words that nothing has all of show staff7's
#     "No match for every word. Closest:" (P3); the practice copy leaves out Capitol documents dated after its clock (GM 1322 of July 2026 under
#     SB3025, GM 1101 of 20 March), and keeps one dated before it (GM 1 of December 2025) (L9)
# Pictures of More and the menu at 1440x900 and 390x844 go to shots-r431/frame/.
#   python3 tests/staff8_more.py [base]        base defaults to http://127.0.0.1:8872
import os, re, sys
from urllib.parse import quote
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
SHOTS = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots-r431', 'frame'))
SHOOT = {'NT', 'KR', 'MR'}
EVERYONE = ['Team', 'Public words', 'Lawmakers', 'Committees', 'My alerts', 'Help', 'Capitol words']
PLACES = {'Team': '#/team', 'Look over lead changes': '#/team/changes', 'Sort new bills': '#/sort', 'Public words': '#/public', 'Lawmakers': '#/lawmakers',
          'Committees': '#/committees', 'My alerts': '#/alerts', 'Help': '#/help', 'Capitol words': '#/help/words'}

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
    s7: [...main.querySelectorAll('a[href*="staff7.html"]')].length }; }"""
ROWS = """() => [...document.querySelectorAll('main .more-list > li > .row')].map(r => ({ t: (r.querySelector('.row-t') || {}).textContent || '',
  s: (r.querySelector('.row-s') || {}).textContent || '', h: r.getAttribute('href') || '', menu: r.hasAttribute('data-menu'), g: r.closest('.more-g').querySelector('h2').textContent }))"""
LIT = """() => [...document.querySelectorAll('#bar-slot [data-door][aria-current]')].filter(a => a.getBoundingClientRect().width > 0).map(a => a.dataset.door).join(',')"""
BACK = "() => window.__staff8.ctx.backLabel()"
H1 = "() => { const h = [...document.querySelectorAll('main h1')].find(e => e.getBoundingClientRect().width > 0); return h ? h.innerText.trim() : ''; }"
# the counts each owning page reads, worked out in the page from the same modules (the same instances the app uses)
TRUTH = """async () => {
  const ctx = window.__staff8.ctx, me = ctx.me, sd = await import('./staff7/sort_data.js'), td = await import('./staff7/team_data.js');
  let pub = null; try { pub = me.is_admin ? (await import('./staff7/public_list.js')).waitingRows(me).length : 0; } catch (e) { pub = 'error ' + e.message; }
  let leads7 = null; try { leads7 = (await import('./staff7/do_leads.js')).stepCount(); } catch (e) { leads7 = 'error ' + e.message; }
  let team = null; try { team = (await import('./staff8/today.js')).teamOf(ctx); } catch (e) { team = 'error ' + e.message; }
  const e = sd.sorts(me) ? sd.entryLine(me) : null;
  return { admin: !!me.is_admin, sorts: !!sd.sorts(me), ready: !sd.sorts(me) || sd.ready(me, 'matching'), n: e ? e.n : 0, text: e ? e.text : '', leads: me.is_admin ? td.pendingUnits().length : 0, leads7, pub, team };
}"""
BOX = """() => { const f = document.getElementById('findForm'), i = document.getElementById('findIn'), r = i.getBoundingClientRect();
  return { inMain: document.querySelector('main').contains(f), inSlot: !!f.closest('.more-find'), inBar: !!f.closest('.bar-in'), w: Math.round(r.width), ph: i.placeholder,
    label: (document.querySelector('label[for=findIn]') || {}).textContent }; }"""
PANEL = """() => { const p = document.getElementById('findPanel'); return { shown: !p.hidden && p.getBoundingClientRect().height > 0, opts: p.querySelectorAll('[role=option]').length,
  inMain: document.querySelector('main').contains(p) }; }"""
MENU = """() => { const m = document.getElementById('meMenu'); if (!m) return null; const r = m.getBoundingClientRect(), off = m.querySelector('.menu-off');
  return { people: m.querySelectorAll('.menu-people a').length, me: (m.querySelector('.menu-people a[aria-current]') || {}).textContent || '',
    mine: [...m.querySelectorAll('.menu-more a')].map(a => [a.textContent.trim(), a.getAttribute('href')]), s7: [...m.querySelectorAll('a')].filter(a => /staff7/.test(a.getAttribute('href'))).length,
    off: off ? [off.getAttribute('aria-disabled'), off.innerText.replace(/\\s+/g, ' ').trim(), Math.round(off.getBoundingClientRect().height)] : null,
    sheet: Math.round(innerHeight - r.bottom) <= 1 && Math.round(r.left) === 0, small: [...m.querySelectorAll('a, button')].filter(e => e.getBoundingClientRect().height < 43.5).length }; }"""
ACTIVE = "() => { const a = document.activeElement; return a ? (a.id || a.tagName) : ''; }"

def page_for(br, who, w, h, hash_='#/more', clock=False):
    c = br.new_context(viewport={'width': w, 'height': h}); errs = []; bad = []
    def block(route):
        u = route.request.url
        if 'fonts.g' in u: return route.continue_()
        bad.append(u); route.abort()
    c.route(lambda u: '127.0.0.1' not in u.split('/')[2], block)
    pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append('page error: ' + str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_FAILED' not in m.text else None)
    pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{hash_}')
    pg.wait_for_selector('html[data-ready]', timeout=60000)
    pg.evaluate(FONTS); pg.wait_for_timeout(1200)   # the sort queue lands a moment after the first draw
    return c, pg, errs, bad

def sub_of(rows, t):
    return next((r['s'] for r in rows if r['t'] == t), None)

def more_page(br, who, w, h):
    tag = f'{w}x{h} {who}'; phone = w < 900
    c, pg, errs, bad = page_for(br, who, w, h)
    for _ in range(40):   # the sort queue lands a moment after the first draw (later on a busy server): the page is read once it has
        if pg.evaluate(TRUTH)['ready']: break
        pg.wait_for_timeout(250)
    pg.evaluate(GO, '#/more'); pg.wait_for_timeout(200)
    ck = pg.evaluate(CHECK); probs = []
    if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
    if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
    if ck['side'] > 0: probs.append(f"sideways scroll by {ck['side']}px")
    if ck['h1'] != ['More']: probs.append(f"h1 {ck['h1']}")
    if len(ck['filled']) > 1: probs.append(f"{len(ck['filled'])} filled buttons in view")
    if phone and ck['small']: probs.append('under 44px: ' + '; '.join(ck['small'][:4]))
    if ck['s7']: probs.append(f"{ck['s7']} link(s) to staff7")
    ok(not probs, f'{tag} #/more' + (': ' + ' ;; '.join(probs) if probs else ''))
    lit = pg.evaluate(LIT); ok(lit == 'more', f'{tag} the More door is lit ({lit!r})')
    rows = pg.evaluate(ROWS); t = pg.evaluate(TRUTH); titles = [r['t'] for r in rows if not r['menu']]
    want = ['Team'] + (['Look over lead changes'] if t['admin'] else []) + (['Sort new bills'] if t['sorts'] else []) + EVERYONE[1:]
    hrefs_ok = all(r['h'] == PLACES.get(r['t']) for r in rows if not r['menu'])
    person = [r for r in rows if r['menu']]
    ok(titles == want and hrefs_ok and (len(person) == 1 if phone else not person) and (not person or person[0]['g'] == 'You'),
       f"{tag} each person sees what they can use (admin {t['admin']}, sorts {t['sorts']}): {titles}; the person row on a phone only ({len(person)})")
    s_sort, s_lead, s_pub, s_team = sub_of(rows, 'Sort new bills'), sub_of(rows, 'Look over lead changes'), sub_of(rows, 'Public words'), sub_of(rows, 'Team')
    if t['sorts']:
        exp = f"{t['text'].replace(' to sort', '')} new {'bill' if t['n'] == 1 else 'bills'} to sort" if t['n'] else 'New bills that match your coalitions’ words'
        ok(s_sort == exp, f"{tag} Sort new bills says Sort's own count ({s_sort!r}; sort_data.entryLine: {t['text']!r})")
    if t['admin']:
        n = t['leads']
        ok(n == t['leads7'] and s_lead == (f"{n} {'change waits' if n == 1 else 'changes wait'} for you to approve or put back" if n else 'Approve or put back a teammate’s change of lead'),
           f"{tag} Look over lead changes says the look-over's own count ({s_lead!r}; pendingUnits {n}, staff7 stepCount {t['leads7']})")
        p = t['pub']
        ok(isinstance(p, int) and s_pub == (f"{p} {'change waits' if p == 1 else 'changes wait'} for you to approve" if p else 'What the public site says about our bills and issues'),
           f"{tag} Public words says the waiting changes as staff7's Public words list counts them ({s_pub!r}; waitingRows {p})")
    else:
        ok(s_pub == 'What the public site says about our bills and issues', f'{tag} Public words: no admin count for a non-admin ({s_pub!r})')
    ok(s_team == (t['team'] or 'No teammate has a late step, and every bill has a lead'), f"{tag} the Team row says Home's Team line ({s_team!r}; today.js: {t['team']!r})")
    box = pg.evaluate(BOX)
    ok((box['inSlot'] and box['w'] >= 300 and box['ph'] == 'Find a bill, issue or person') if phone else (box['inBar'] and not box['inMain']),
       f"{tag} the search box: {'at the top of More, the whole width' if phone else 'in the bar, not on the page'} ({box})")
    if who in SHOOT and (w, h) in ((1440, 900), (390, 844)):
        pg.evaluate('() => scrollTo(0, 0)'); pg.screenshot(path=os.path.join(SHOTS, f'more_{who}_{w}.png'))
    # the Team row's numbers are the ones Team's own page lists for this person, admin or not (the checker's F5)
    m1, m2 = re.match(r'([\d,]+) of your teammates', s_team or ''), re.search(r'([\d,]+) bills? ha(?:s|ve) no lead', s_team or '')
    said = [int(m.group(1).replace(',', '')) if m else 0 for m in (m1, m2)]
    pg.evaluate(GO, '#/team'); pg.wait_for_timeout(200)
    # Team's group heads come from team_kit.js groupHead() since CR-7: the number sits in data-n ("· 6" on screen); .count was the older head
    listed = pg.evaluate("() => [...document.querySelectorAll('main .team-sec h2 [data-n], main .team-sec h2 .count')].map(e => e.dataset.n != null ? +e.dataset.n : +e.textContent.replace(/[^0-9]/g, ''))")
    ok(said == listed, f"{tag} the Team row's numbers are what Team lists for this person (late, no lead: More {said}; Team {listed})")
    ok(not errs, f'{tag}: no console errors ' + ' | '.join(errs[:2]))
    c.close()

def walk_back(br, who, w, h):
    # every row opens its place, the right door lit, "Back to More", and Back returns to More
    tag = f'{w}x{h} {who}'
    c, pg, errs, bad = page_for(br, who, w, h)
    pg.evaluate(GO, '#/more'); rows = [r for r in pg.evaluate(ROWS) if not r['menu']]; seen = []
    for r in rows:
        pg.evaluate(GO, '#/more'); pg.wait_for_timeout(100)
        pg.locator(f'main .more-list a.row[href="{r["h"]}"]').first.click(); pg.wait_for_timeout(500)
        hh, lit, bl, h1 = pg.evaluate('() => location.hash'), pg.evaluate(LIT), pg.evaluate(BACK), pg.evaluate(H1)
        pg.evaluate('() => window.__staff8.ctx.back()'); pg.wait_for_timeout(500); back = pg.evaluate('() => location.hash')
        named = bool(h1) and all(x in h1.lower() for x in r['t'].lower().split())   # the page names itself as the row does ("Look over 4 lead changes")
        good = hh == r['h'] and lit == 'more' and bl == 'Back to More' and back == '#/more' and named   # Sort too: the door it was opened from (STRUCT-10)
        seen.append(good)
        ok(good, f"{tag} More -> {r['t']} ({hh}, door {lit!r}, {bl!r}, h1 {h1!r}{'' if named else ' does not name it as the row does'}) -> Back -> {back}")
    ok(len(seen) >= 7, f'{tag} walked {len(seen)} places from More')
    c.close()

def phone_search(br):
    c, pg, errs, bad = page_for(br, 'KR', 390, 844)
    pg.evaluate(GO, '#/more')
    pg.click('main #findIn'); pg.keyboard.type('HB 15'); pg.wait_for_timeout(700); p1 = pg.evaluate(PANEL)
    ok(p1['shown'] and p1['opts'] >= 2 and p1['inMain'], f'390 KR: the box on More suggests as the bar does ({p1})')
    pg.screenshot(path=os.path.join(SHOTS, 'more_KR_390_search.png'))
    pg.fill('main #findIn', 'zzzz qqqq'); pg.keyboard.press('Enter'); pg.wait_for_timeout(800)
    hh, lit, box = pg.evaluate('() => location.hash'), pg.evaluate(LIT), pg.evaluate(BOX)
    ok(hh.startswith('#/search?q=') and lit == 'more' and box['inBar'], f'390 KR: Enter with no match opens Search ({hh}), which lights the More tab ({lit!r}); the box is back in the bar ({box["inBar"]})')
    pg.evaluate(GO, '#/more'); pg.locator('#bar-slot .tabbar [data-door="more"]').click(); pg.wait_for_timeout(300); a = pg.evaluate(ACTIVE)
    ok(a == 'findIn' and pg.evaluate('() => location.hash') == '#/more', f'390 KR: the More tab pressed again on More goes to the search box ({a!r})')
    pg.locator('main h1').click()
    for hsh in ('#/', '#/calendar', '#/bills', '#/issues', '#/bill/HB1562'):
        pg.evaluate(GO, hsh); pg.locator('#bar-slot .tabbar [data-door="more"]').click(); pg.wait_for_timeout(300)
        b = pg.evaluate(BOX); ok(pg.evaluate('() => location.hash') == '#/more' and b['inSlot'] and b['w'] >= 300, f'390 KR: from {hsh} one tap on the More tab shows the search box ({b["inSlot"]}, {b["w"]}px)')
    pg.set_viewport_size({'width': 1440, 'height': 900}); pg.wait_for_timeout(400)
    b = pg.evaluate(BOX); pg.click('#findIn'); pg.keyboard.type('HB 15'); pg.wait_for_timeout(700); p2 = pg.evaluate(PANEL)
    ok(b['inBar'] and not b['inMain'] and p2['shown'] and p2['opts'] >= 2 and not p2['inMain'], f'1440 KR: widened, the box is back in the bar and still suggests ({b["inBar"]}; {p2})')
    pg.keyboard.press('Escape'); pg.locator('main h1').click()
    pg.evaluate(GO, '#/search?q=HB'); lit = pg.evaluate(LIT)
    ok(lit == '', f'1440 KR: Search lights no door on a laptop ({lit!r})')
    pg.set_viewport_size({'width': 320, 'height': 700}); pg.evaluate(GO, '#/more'); pg.wait_for_timeout(300)
    side = pg.evaluate('() => document.documentElement.scrollWidth - innerWidth'); ok(side <= 0, f'320 KR: More has no sideways scroll ({side}px)')
    ok(not errs and not bad, 'KR search: no console errors or outside requests ' + ' | '.join((errs + bad)[:2]))
    c.close()

def menus(br):
    c, pg, errs, bad = page_for(br, 'KR', 1440, 900)
    pg.evaluate(GO, '#/bills'); pg.click('#meBtn'); pg.wait_for_timeout(250); m = pg.evaluate(MENU)
    exp_mine = [['My alerts', '#/alerts'], ['Help', '#/help']]
    ok(m and m['people'] >= 6 and 'Kris' in m['me'] and m['mine'] == exp_mine and m['s7'] == 0 and m['off'][0] == 'true' and m['off'][1] == 'Sign out Not in the practice copy',
       f'1440 KR: the menu has the practice people, My alerts and Help, Sign out greyed, no staff7 link ({m})')
    pg.screenshot(path=os.path.join(SHOTS, 'menu_KR_1440.png'))
    pg.locator('#meMenu .menu-off').click(force=True); pg.wait_for_timeout(200); still = pg.evaluate('() => !!document.getElementById("meMenu") && location.hash')   # force: Sign out is aria-disabled, which Playwright waits on
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200); a = pg.evaluate(ACTIVE); gone = pg.evaluate('() => !document.getElementById("meMenu")')
    ok(still == '#/bills' and gone and a == 'meBtn', f'1440 KR: Sign out does nothing ({still!r}); Escape closes the menu and the person button has the focus ({gone}, {a!r})')
    pg.click('#meBtn'); pg.locator('#meMenu .menu-more a[href="#/alerts"]').click(); pg.wait_for_timeout(500)
    hh, gone, lit = pg.evaluate('() => location.hash'), pg.evaluate('() => !document.getElementById("meMenu")'), pg.evaluate(LIT)
    ok(hh == '#/alerts' and gone and lit == 'more', f'1440 KR: My alerts from the menu opens #/alerts ({hh}), the menu closes ({gone}), More is lit ({lit!r})')
    pg.click('#meBtn'); cur = pg.evaluate("() => ((document.querySelector('#meMenu .menu-more a[aria-current]') || {}).textContent || '').trim()"); pg.keyboard.press('Escape')
    ok(cur == 'My alerts', f'1440 KR: on My alerts the menu marks it as the page showing ({cur!r})')
    ok(not errs and not bad, '1440 KR menu: no console errors ' + ' | '.join((errs + bad)[:2]))
    c.close()
    c, pg, errs, bad = page_for(br, 'KR', 390, 844)
    pg.evaluate(GO, '#/'); pg.click('#bandMe'); pg.wait_for_timeout(250); m = pg.evaluate(MENU)
    ok(m and m['sheet'] and m['small'] == 0 and m['mine'] == exp_mine and m['off'][2] >= 44, f'390 KR: the band opens the menu as a sheet at the foot, every target 44px ({m and m["sheet"]}, {m and m["small"]} small)')
    pg.screenshot(path=os.path.join(SHOTS, 'menu_KR_390.png'))
    pg.locator('#meLayer .scrim').click(position={'x': 20, 'y': 20}); pg.wait_for_timeout(200)
    pg.evaluate(GO, '#/more'); pg.locator('main .more-me').click(); pg.wait_for_timeout(250); m2 = pg.evaluate(MENU)
    ex = pg.evaluate("() => document.querySelector('main .more-me').getAttribute('aria-expanded')")
    ok(m2 and m2['sheet'] and ex == 'true', f'390 KR: the person row on More opens the same menu ({m2 is not None}, aria-expanded {ex})')
    pg.locator('#meMenu .menu-more a[href="#/help"]').click(); pg.wait_for_timeout(500)
    hh, gone, lit = pg.evaluate('() => location.hash'), pg.evaluate('() => !document.getElementById("meMenu")'), pg.evaluate(LIT)
    ok(hh == '#/help' and gone and lit == 'more', f'390 KR: Help from the menu opens #/help ({hh}), the menu closes ({gone}), the More tab is lit ({lit!r})')
    ok(not errs and not bad, '390 KR menu: no console errors ' + ' | '.join((errs + bad)[:2]))
    c.close()

def band_and_old(br):
    c, pg, errs, bad = page_for(br, 'KR', 1440, 900)
    pairs = [('#/more', '#/'), ('#/', '#/'), ('#/team', '#/team'), ('#/team/changes', '#/do/leads'), ('#/team/many', '#/team/many'), ('#/sort', '#/issues/new'),
             ('#/public', '#/public'), ('#/public/bill/HB1562', '#/public/HB1562'), ('#/lawmakers', '#/more/legislators'), ('#/lawmakers?view=directory', '#/more/legislators/directory'),
             ('#/committees', '#/more/committees'), ('#/alerts', '#/me/alerts'), ('#/help', '#/more/help'), ('#/help/words', '#/more/help/words'), ('#/bill/HB1562', '#/bill/HB1562'),
             ('#/bills', '#/issues/bills'), ('#/issues', '#/issues'), ('#/issues/new', '#/issue-new'), ('#/calendar', '#/calendar'), ('#/kit', '#/')]
    wrong = []
    for h8, h7 in pairs:
        pg.evaluate(GO, h8); got = pg.evaluate("() => { const a = document.getElementById('bandS7'); return [a.getAttribute('href'), a.target, a.rel]; }")
        if got != [f'staff7.html?demo=1&as=KR{h7}', '_blank', 'noopener']: wrong.append((h8, got))
    ok(not wrong, f'1440 KR: the band\'s "Compare in staff7" names the same place in staff7 on {len(pairs)} pages, in a new tab ({wrong[:3]})')
    n = pg.evaluate("() => document.querySelectorAll('a[href*=\"staff7.html\"]').length"); ok(n == 1, f'1440 KR: one link to staff7 on the kit page, the band\'s ({n})')
    kit = pg.evaluate("() => [...document.querySelectorAll('main a')].filter(a => a.textContent.trim() === 'Open Team').map(a => a.getAttribute('href'))")
    ok(kit == ['#/team'], f"1440 KR: the parts kit's example goes through ctx.place to staff8's own Team ({kit})")
    old = [('#/more/legislators', '#/lawmakers'), ('#/more/legislators/directory', '#/lawmakers?view=directory'), ('#/more/committees', '#/committees'), ('#/more/help/words', '#/help/words'),
           ('#/more/words', '#/help/words'), ('#/me/alerts', '#/alerts'), ('#/me', '#/more'), ('#/issue-new', '#/issues/new'), ('#/explore', '#/'), ('#/done/nothing-here', '#/do/nothing-here')]
    moved = []
    for o, n8 in old:
        pg.evaluate(GO, '#/bills'); pg.evaluate(GO, o); pg.wait_for_timeout(150)
        got, bl = pg.evaluate('() => location.hash'), pg.evaluate(BACK)
        if got != n8 or bl != 'Back to Bills': moved.append((o, got, bl))
    ok(not moved, f"1440 KR: staff7's old addresses open staff8's own place, and Back still goes where the person came from ({moved[:3]})")
    c.close()

ORDER = """() => { const w = document.querySelector('main .wrap.more'), f = document.getElementById('findIn'), h = w && [...w.querySelectorAll('h1')].find(e => e.getBoundingClientRect().width > 0);
  return { first: !!w && !!w.firstElementChild && w.firstElementChild.matches('.more-find') && w.firstElementChild.contains(f), above: !!h && f.getBoundingClientRect().bottom <= h.getBoundingClientRect().top,
    top: Math.round(f.getBoundingClientRect().top) }; }"""
SRBAR = """() => { const b = document.querySelector('main .backbar'), a = b && b.querySelector('a.back'), x = b && b.querySelector('button.xbtn[data-back]'), s = document.getElementById('srIn');
  const fit = () => { if (!s) return null; const st = getComputedStyle(s), c = document.createElement('canvas').getContext('2d'); c.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
    return c.measureText(s.placeholder).width <= ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((n, k) => n - parseFloat(st[k]), s.offsetWidth); };
  return { back: a ? a.innerText.trim() : '', x: !!x && x.getBoundingClientRect().width > 0, first: !!b && b === b.parentElement.firstElementChild, ph: s ? s.placeholder : '', fits: fit() }; }"""
KICK = """sel => [...document.querySelectorAll(sel)].filter(e => e.getBoundingClientRect().width > 0).map(e => { const s = getComputedStyle(e);
  return { k: [s.fontFamily, s.fontSize, s.fontWeight, s.textTransform, s.letterSpacing, s.color].join(' | '), t: e.textContent.trim(), n: !!e.querySelector('.count, [class$="-n"]') || /\\d/.test(e.textContent) }; })"""
TOASTY = """async dock => { if (dock) document.documentElement.style.setProperty('--dock-h', dock + 'px'); else document.documentElement.style.removeProperty('--dock-h');
  window.__staff8.toast('Saved.'); await new Promise(r => setTimeout(r, 400)); const t = document.getElementById('toast').getBoundingClientRect();
  return Math.round(innerHeight - t.bottom); }"""

def fix_round(br):
    # STRUCT-3: on a phone More's box is the first thing on the page, above the h1; the More tab pressed again goes to it
    c, pg, errs, bad = page_for(br, 'KR', 390, 844)
    pg.evaluate(GO, '#/bills'); pg.locator('#bar-slot .tabbar [data-door="more"]').click(); pg.wait_for_timeout(300); o = pg.evaluate(ORDER)
    pg.locator('#bar-slot .tabbar [data-door="more"]').click(); pg.wait_for_timeout(300); a = pg.evaluate(ACTIVE)
    ok(o['first'] and o['above'] and o['top'] < 100 and a == 'findIn', f'390 KR STRUCT-3: one tap on More shows the box first, above the h1 ({o}); pressed again it has the focus ({a!r})')
    # STRUCT-9: the phone's Search page opens as every opened page does, "Back to More" and the X, its box in the bar's words
    pg.fill('#findIn', 'zzzz qqqq'); pg.keyboard.press('Enter'); pg.wait_for_timeout(800); sb = pg.evaluate(SRBAR); lit = pg.evaluate(LIT)
    pg.locator('main .backbar .xbtn').click(); pg.wait_for_timeout(500); hh = pg.evaluate('() => location.hash')
    ok(sb['back'] == 'Back to More' and sb['x'] and sb['first'] and sb['ph'] == 'Find a bill, issue or person' and sb['fits'] and lit == 'more' and hh == '#/more',
       f'390 KR STRUCT-9: Search from More has Back and the X first ({sb}), More lit ({lit!r}); the X goes back to More ({hh})')
    pg.screenshot(path=os.path.join(SHOTS, 'more_KR_390_boxfirst.png'))
    pg.evaluate(GO, '#/search?q=HB'); pg.wait_for_timeout(600); pg.screenshot(path=os.path.join(SHOTS, 'search_KR_390.png'))   # after the page's fade-in
    pg.set_viewport_size({'width': 320, 'height': 700}); pg.evaluate(GO, '#/search?q='); pg.wait_for_timeout(300); s3 = pg.evaluate(SRBAR)
    side = pg.evaluate('() => document.documentElement.scrollWidth - innerWidth')
    ok(s3['ph'] in ('Find a bill, issue or person', 'Bill, issue or person') and s3['fits'] and side <= 0, f'320 KR STRUCT-9: the Search box says the bar\'s words, whole ({s3["ph"]!r}, fits {s3["fits"]}; sideways {side}px)')
    ok(not errs and not bad, '390 KR fix round: no console errors or outside requests ' + ' | '.join((errs + bad)[:2]))
    c.close()
    c, pg, errs, bad = page_for(br, 'KR', 390, 844, '#/search?q=HB'); sb = pg.evaluate(SRBAR)
    ok(sb['back'] == 'Back to More', f'390 KR STRUCT-9: Search opened by its address goes back to More, the place it lives in on a phone ({sb["back"]!r})')
    c.close()
    # STRUCT-10: Sort new bills lights the door it was opened from (More from More, Bills from Bills), and Bills with nothing before
    c, pg, errs, bad = page_for(br, 'NT', 1440, 900, '#/sort'); l0, b0 = pg.evaluate(LIT), pg.evaluate(BACK)
    pg.evaluate(GO, '#/bills'); sl = pg.locator('main a[href="#/sort"]')
    if sl.count(): sl.first.click(); pg.wait_for_timeout(500)
    else: pg.evaluate(GO, '#/sort')
    l1, b1 = pg.evaluate(LIT), pg.evaluate(BACK)
    pg.evaluate(GO, '#/more'); pg.locator('main a[href="#/sort"]').first.click(); pg.wait_for_timeout(500); l2, b2 = pg.evaluate(LIT), pg.evaluate(BACK)
    ok(l0 == 'bills' and b0 == 'Back to Bills' and l1 == 'bills' and b1 == 'Back to Bills' and l2 == 'more' and b2 == 'Back to More',
       f'1440 NT STRUCT-10: Sort by its address lights Bills ({l0!r}, {b0!r}); from Bills, Bills ({l1!r}, {b1!r}); from More, More ({l2!r}, {b2!r})')
    # CR-7: More's group labels are the kicker Issues gives its groups, with no counts
    pg.evaluate(GO, '#/more'); mk = pg.evaluate(KICK, 'main .more-gh'); pg.evaluate(GO, '#/issues'); ik = pg.evaluate(KICK, 'main .iss-gh')
    ok(mk and ik and all(m['k'] == ik[0]['k'] and not m['n'] for m in mk), f"1440 NT CR-7: More's labels are Issues' kickers, no counts ({[m['t'] for m in mk]}: {mk[0]['k'] if mk else None}; Issues {ik[0]['k'] if ik else None})")
    # the toast sits above a docked row: --dock-h (public mode's dock) lifts it, on a laptop and a phone
    pg.evaluate(GO, '#/more'); t0, t1 = pg.evaluate(TOASTY, 0), pg.evaluate(TOASTY, 120)
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.evaluate(GO, '#/more'); pg.wait_for_timeout(300); p0, p1 = pg.evaluate(TOASTY, 0), pg.evaluate(TOASTY, 120)
    pg.evaluate('() => document.documentElement.style.removeProperty("--dock-h")')
    ok(abs(t1 - t0 - 120) <= 1 and abs(p1 - p0 - 120) <= 1 and p0 >= 62, f'the toast stands {t0}px, then {t1}px off the foot with a 120px dock (laptop); {p0}px, then {p1}px on a phone, over the tab bar')
    ok(not errs and not bad, '1440 NT fix round: no console errors or outside requests ' + ' | '.join((errs + bad)[:2]))
    c.close()

SRNOS = "() => [...document.querySelectorAll('#srRes a.sr-row')].map(a => a.dataset.no || '')"
SETTLED = "() => { const c = document.getElementById('srCount'); return !!c && !/so far|Looking/.test(c.textContent) && !document.querySelector('#srRes [aria-busy=true]'); }"

def settle(pg):
    try: pg.wait_for_function(SETTLED, timeout=5000)
    except Exception: pass
    pg.wait_for_timeout(150)

def rescore(br):
    c, pg, errs, bad = page_for(br, 'KR', 1440, 900, '#/search')
    # P3: a bill number typed as flyers print it finds that bill first, and never the other chamber's bill of the same number
    for typed, want, never in (('H.B. 1523', 'HB1523', 'SB1523'), ('HB1523 HD1', 'HB1523', 'SB1523'), ('hb 1523 sd2', 'HB1523', 'SB1523'), ('S.B.1523', 'SB1523', 'HB1523')):
        pg.evaluate(GO, '#/search?q=' + quote(typed)); settle(pg); nos = pg.evaluate(SRNOS)
        ok(nos[:1] == [want] and never not in nos and pg.evaluate("() => document.querySelector('#srIn').value") == typed,
           f'1440 KR P3: "{typed}" finds {want} first, never {never}, and the box keeps what was typed: {nos[:4]}')
    pg.evaluate(GO, '#/search'); pg.fill('#srIn', 'hb 1523 sd2'); settle(pg)
    href = pg.evaluate("() => (document.querySelector('#srRes a.sr-row[data-no=HB1523]') || {}).getAttribute?.('href') || ''")
    pg.press('#srIn', 'Enter'); pg.wait_for_timeout(500); h = pg.evaluate('() => location.hash')
    ok(href and h == href, f'1440 KR P3: Enter on "hb 1523 sd2" opens HB 1523 ({h})')
    pg.evaluate(GO, '#/bills'); pg.click('#findIn'); pg.keyboard.type('H.B. 1523'); pg.wait_for_timeout(900)
    bar = pg.evaluate("() => [...document.querySelectorAll('#findPanel a.sr-row')].map(a => a.dataset.no || '')")
    ok(bar[:1] == ['HB1523'] and 'SB1523' not in bar, f"1440 KR P3: under the bar's box \"H.B. 1523\" suggests HB 1523 first, never SB 1523: {bar[:4]}")
    pg.keyboard.press('Escape'); pg.locator('main h1').first.click()
    # P3: words nothing has all of: staff7's "No match for every word. Closest:", with what has the most of them
    pg.evaluate(GO, '#/search?q=' + quote('tobacco zzzz')); settle(pg)
    note, n = pg.evaluate("() => ((document.querySelector('#srClosest') || {}).textContent || '').trim()"), len(pg.evaluate(SRNOS))   # trim: the info icon's own white space
    ok(note == 'No match for every word. Closest:' and n > 0, f'1440 KR P3: "tobacco zzzz" shows staff7\'s closest note ({note!r}) and {n} rows')
    pg.evaluate(GO, '#/search?q=' + quote('zzzz qqqq')); settle(pg)
    ok(not pg.evaluate("() => !!document.querySelector('#srClosest')") and 'Nothing found' in (pg.evaluate("() => document.querySelector('#srRes').innerText") or ''), '1440 KR P3: words found nowhere still say Nothing found')
    pg.evaluate(GO, '#/bills'); pg.click('#findIn'); pg.keyboard.type('tobacco zzzz'); pg.wait_for_timeout(1200)
    fp = pg.evaluate("() => [(document.querySelector('#findPanel #fp-closest') || {}).textContent || '', document.querySelectorAll('#findPanel a.sr-row').length]")
    ok(fp[0] == 'No match for every word. Closest:' and fp[1] > 0, f"1440 KR P3: the bar's box says it above the closest too {fp}")
    pg.keyboard.press('Escape'); pg.locator('main h1').first.click()
    # L9: the practice copy leaves out Capitol documents dated after its clock (Mon 16 Mar 2026), and keeps those dated before it
    pg.evaluate(GO, '#/search?q=SB3025'); settle(pg); nos, txt = pg.evaluate(SRNOS), pg.evaluate("() => document.querySelector('#srRes').innerText")
    ok('GM1322' not in nos and 'July 9, 2026' not in txt and 'signed the following bill into law' not in txt, f'1440 KR L9: SB3025 lists no governor\'s message from after the practice day: {nos[:5]}')
    pg.evaluate(GO, '#/search?q=GM1101'); settle(pg); n1 = pg.evaluate(SRNOS)
    pg.evaluate(GO, '#/search?q=GM1'); settle(pg); n2 = pg.evaluate(SRNOS)
    ok('GM1101' not in n1 and 'GM1101' not in n2 and n2[:1] == ['GM1'], f'1440 KR L9: GM 1101 (20 Mar) left out, GM 1 (Dec 2025) kept: {n1[:3]} / {n2[:3]}')
    ok(not errs and not bad, '1440 KR re-score search: no console errors or outside requests ' + ' | '.join((errs + bad)[:2]))
    c.close()

with sync_playwright() as p:
    os.makedirs(SHOTS, exist_ok=True)
    br = p.chromium.launch()
    for w, h in SIZES:
        for who in PEOPLE:
            try: more_page(br, who, w, h)
            except Exception as e: ok(False, f'{w}x{h} {who}: {str(e)[:160]}')
    for who, w, h in (('NT', 1440, 900), ('KR', 390, 844)):
        try: walk_back(br, who, w, h)
        except Exception as e: ok(False, f'{w}x{h} {who} walk: {str(e)[:160]}')
    for f in (phone_search, menus, band_and_old, fix_round, rescore):
        try: f(br)
        except Exception as e: ok(False, f'{f.__name__}: {str(e)[:200]}')
    br.close()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks')
sys.exit(1 if bad_n else 0)
