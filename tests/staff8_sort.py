# staff8's Sort new bills (R-431 BILLS): #/sort, #/sort/<NUMBER>, ?show=all, as six practice people at three sizes.
# Every page: no page error, no console error, no request outside this server and Google Fonts, no sideways scroll, one visible h1
# ("Sort new bills"), at most one filled button in view, Back top left and Close top right, at 390 wide every button and link at least
# 44px tall (inline links in running text left out), "and" never "&" in our words, never "vape", and no link to staff7.
# Someone who sorts (an admin; a coalition's owner or helper) sees the count staff7's own page says, the bill to decide and the list;
# anyone else is told who sorts. Then, as an admin on a laptop and a coalition's sorter on a phone, what the page does:
#   Track (one press; the next bill opens, the count drops by one, the bill is tracked with the position, issue and lead the fields said,
#   never on the public site, a toast with Undo, no new step in Back's trail), its Undo; Not for us and its Undo from "Just sorted";
#   Skip for now (no toast, the count stays, the bill goes to the end of its group); the fields change the decision; a row opens its bill
#   in place; the keys S and the arrows; for an admin, All new bills and "Set aside this week".
# R-431 fix round: on a phone the list under the bill shows the next few until "Show all" (so "Just sorted" stays within reach), a laptop
# shows every row; "No issue fits? Make a new issue" opens the New issue page and, Back from the saved draft, the draft is picked for that
# bill; a sorter with one bill (KV) gets "All sorted" after it.
# Pictures at 1440x900 and 390x844 go to shots-r431/bills/.
#   python3 tests/staff8_sort.py [base]      base defaults to http://127.0.0.1:8872
import os, sys
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
SHOTS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'shots-r431', 'bills')
os.makedirs(SHOTS, exist_ok=True)

res = []
def ok(c, m):
    res.append(bool(c))
    print('PASS' if c else 'FAIL', m, flush=True)

FONTS = "Promise.all([document.fonts.load('600 28px Fraunces'), document.fonts.load('500 32px Fraunces'), document.fonts.load('400 17px \"Source Sans 3\"'), document.fonts.load('600 17px \"Source Sans 3\"'), document.fonts.load('700 17px \"Source Sans 3\"')])"
GO = """h => new Promise(done => { const fin = () => requestAnimationFrame(() => requestAnimationFrame(() => done(location.hash)));
  if ((location.hash || '#/') === h) { window.__staff8.draw(); fin(); } else { addEventListener('hashchange', fin, { once: true }); location.hash = h; } })"""
# the queue is read after the first draw: wait inside the page until it is there (or the person does not sort), then for the redraw
READY = """async () => { const D = await import('/staff7/sort_data.js'), me = window.__staff8.ctx.me, show = new URLSearchParams(location.hash.split('?')[1] || '').get('show');
  const mode = show === 'all' && D.isAdmin(me) ? 'all' : 'matching';
  if (D.sorts(me)) for (let i = 0; i < 100 && !D.ready(me, mode); i++) await new Promise(r => setTimeout(r, 100));
  for (let i = 0; i < 30 && D.sorts(me) && !document.querySelector('.sort8 #sortCard'); i++) await new Promise(r => setTimeout(r, 100));
  return D.sorts(me); }"""
CHECK = """() => { const main = document.querySelector('main'), seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const inView = e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  const inline = a => a.tagName === 'A' && getComputedStyle(a).display === 'inline';
  // our own words: everything but the Legislature's (the bill's title, what it does, the rows' first two lines, the issue and coalition names in the fields)
  const clone = main.cloneNode(true); clone.querySelectorAll('.sort-bh, .sort-does, .sort-r1, .sort-r2, select, .sort-jt').forEach(e => e.remove());
  const bar = main.querySelector('.backbar'), back = bar && bar.querySelector('a.back'), x = bar && bar.querySelector('.xbtn');
  return { side: document.documentElement.scrollWidth - innerWidth, h1: [...main.querySelectorAll('h1')].filter(seen).map(h => h.innerText.trim()),
    filled: [...document.querySelectorAll('.btn.filled')].filter(b => seen(b) && inView(b)).map(b => b.innerText.trim()),
    small: [...main.querySelectorAll('a, button, select')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.id || e.tagName) + ' "' + (e.innerText || '').trim().slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)),
    back: !!back && /^Back to /.test(back.innerText.trim()) && back.getBoundingClientRect().left < innerWidth / 2, close: !!x && x.getBoundingClientRect().left > innerWidth / 2,
    amp: /&/.test(clone.innerText), vape: /\\bvap(e|es|ing)\\b/i.test(clone.innerText), s7: main.querySelectorAll('a[href*="staff7"]').length,
    nolabel: [...main.querySelectorAll('select, input')].filter(e => !(e.labels && e.labels.length) && !e.getAttribute('aria-label')).length }; }"""
# what the page shows and what the data says
LOOK = """async () => { const D = await import('/staff7/sort_data.js'), X = await import('/staff6/data.js'), me = window.__staff8.ctx.me, q = s => document.querySelector(s), t = s => ((q(s) || {}).innerText || '').trim();
  const show = new URLSearchParams(location.hash.split('?')[1] || '').get('show'), mode = show === 'all' && D.isAdmin(me) ? 'all' : 'matching';
  const c = D.sorts(me) && D.ready(me, 'matching') ? D.countOf(me) : null, cur = q('.sort-row[aria-current="true"]');
  const no = t('.sort-no').replace(/\\s/g, ''), b = X.S.bills.find(x => String(x.bill_number).replace(/\\s/g, '') === no && x.tracked !== false) || null;
  return { sum: t('#sortSum'), want: c ? D.countText(c) : null, n: c ? c.n : null, no, of: t('.sort-of'), title: t('.sort-bh'), rows: document.querySelectorAll('.sort-row').length, listN: D.sorts(me) ? D.listFor(me, mode).rows.length : 0,
    cur: cur ? cur.dataset.no : '', groups: [...document.querySelectorAll('.sort-list .sort-gh')].map(h => h.innerText.trim()), hash: location.hash, hist: history.length,
    admin: D.isAdmin(me), tabs: [...document.querySelectorAll('.sort-head .tabs a')].map(a => [a.innerText.trim(), a.getAttribute('aria-current') || '']),
    fields: ['sortPos', 'sortIss', 'sortCamp', 'sortLead'].map(id => (q('#' + id) || {}).value), track: q('#sortTrack') ? !q('#sortTrack').disabled : null,
    note: t('#sortTrackNote'), posHint: t('#sortPosHint'), why: q('#sortLeadWhy') && !q('#sortLeadWhy').hidden ? t('#sortLeadWhy') : '',
    just: ((q('#sortJustBtn') || {}).textContent || '').replace(/\\s+/g, ' ').trim(), justRows: [...document.querySelectorAll('#sortJust > li')].map(li => li.innerText.replace(/\\s+/g, ' ').trim()), aside: ((q('#sortAsideH') || {}).textContent || '').trim(), decided: D.U.decisions.length,
    backHref: (q('.backbar a.back') || {}).getAttribute?.('href') || '', lede: t('.sort-head .lede'), tracked: !!b, tot: D.totalAll(), snote: t('.sort-note') }; }"""
# R-431 fix round: the three ways to decide are in view on arrival (docked at the card's foot, not under the phone's tab bar); the keys are
# named once in a quiet line (a laptop's only), no key chips; the Issue field lists each issue once, No issue yet second, then the ones
# that match the bill's words
DOCK = """() => { const out = {};
  for (const id of ['sortTrack', 'sortWatch', 'sortNot', 'sortSkip']) { const e = document.getElementById(id); if (!e) { out[id] = 'missing'; continue; }
    const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), mine = !!hit && (hit === e || e.contains(hit));
    out[id] = r.top >= 0 && r.bottom <= innerHeight && mine ? 'in view' : `top ${Math.round(r.top)} of ${innerHeight}${mine ? '' : ' (covered)'}`; }
  const k = document.querySelector('.sort-keys');
  // R-431 RV1: on arrival the Position and Issue boxes are in view and clear of the dock (it covered both on a phone; Track waits for the issue).
  // R-431 last pass (the BILL checker): on a laptop too, the boxes with the line under each ("No issue fits? Make a new issue")
  const dk = document.getElementById('sortDock'), dt = dk ? dk.getBoundingClientRect().top : innerHeight, clear = {}, whole = {};
  for (const id of ['sortPos', 'sortIss']) { const e = document.getElementById(id); if (!e) { clear[id] = whole[id] = 'missing'; continue; }
    const at = r => (r.top >= 0 && r.bottom <= Math.min(dt, innerHeight) ? 'clear' : `${Math.round(r.top)}-${Math.round(r.bottom)} (dock from ${Math.round(dt)})`);
    clear[id] = at(e.getBoundingClientRect()); whole[id] = at((e.closest('.sort-f') || e).getBoundingClientRect()); }
  return { out, clear, whole, keys: k && k.getClientRects().length ? k.innerText.trim() : '', chips: document.querySelectorAll('.sort-key, #sortCard kbd').length }; }"""
ISS = """() => { const s = document.getElementById('sortIss'); if (!s) return null;
  const kids = [...s.children].map(k => k.tagName === 'OPTGROUP' ? 'G:' + k.label : 'O:' + k.textContent.trim()), vals = [...s.querySelectorAll('option')].map(o => o.value).filter(v => v && v !== 'none');
  const m = s.querySelector('optgroup[label="Matches this bill"]');
  return { kids, dup: vals.length - new Set(vals).size, match: m ? m.children.length : 0, hasNew: !!document.querySelector('#sortNewIssue') }; }"""
tabw = lambda a: [' '.join(t[0].split()) for t in a['tabs']]
BILL = """async no => { const X = await import('/staff6/data.js'), S = X.S, b = S.bills.find(x => String(x.bill_number).replace(/\\s/g, '') === no && x.tracked !== false);
  return b ? { pos: b.position || '', pub: !!b.is_public, leads: [...(S.assignments[b.id] || [])], issues: (S.billIssues || []).filter(x => x.bill_id === b.id).map(x => String(x.issue_id)) } : null; }"""
TOAST = "() => { const t = document.querySelector('#toast.on'); return t ? { text: document.getElementById('toastMsg').textContent, undo: !document.getElementById('toastUndo').hidden } : { text: '', undo: false }; }"
HIDE_TOAST = "() => { const t = document.querySelector('#toast'); if (t) t.classList.remove('on'); }"

def check(pg, errs, bad, tag, h, phone, want_h1='Sort new bills'):
    c = pg.evaluate(CHECK); probs = []
    if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
    if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
    if c['side'] > 0: probs.append(f"sideways scroll by {c['side']}px")
    if c['h1'] != [want_h1]: probs.append(f"h1 {c['h1']}")
    if len(c['filled']) > 1: probs.append(f"{len(c['filled'])} filled buttons in view {c['filled']}")
    if not c['back'] or not c['close']: probs.append('no Back top left or Close top right')
    if phone and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
    if c['amp']: probs.append('an "&" in our words')
    if c['vape']: probs.append('"vape" in our words')
    if c['s7']: probs.append('a link to staff7')
    if c['nolabel']: probs.append(f"{c['nolabel']} fields with no label")
    ok(not probs, f'{tag} {h}' + (': ' + ' ;; '.join(probs) if probs else ''))
    del errs[:]; del bad[:]
    return c

def go(pg, h):
    pg.evaluate(GO, h); s = pg.evaluate(READY); pg.wait_for_timeout(150); return s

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

# staff7's own page for the same person: its count line ("788 to sort")
def staff7_count(br, who):
    ctx = br.new_context(viewport={'width': 1440, 'height': 900}); pg = ctx.new_page()
    ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2] and 'fonts.g' not in u, lambda r: r.abort())
    try:
        pg.goto(f'{BASE}/staff7.html?demo=1&as={who}#/issues/new')
        pg.wait_for_function("() => { const e = document.querySelector('#sortSum'); return !!e && / to sort/.test(e.innerText); }", timeout=30000)
        return pg.locator('#sortSum').inner_text().strip()
    except Exception as e: return 'staff7 did not answer: ' + str(e)[:60]
    finally: ctx.close()

PH = """() => { const seen = e => e.getClientRects().length > 0, rows = [...document.querySelectorAll('.sort-row')], b = document.querySelector('#sortAll');
  return { all: rows.length, shown: rows.filter(seen).length, btn: b && seen(b) ? b.innerText.trim() : '', exp: b ? b.getAttribute('aria-expanded') : '', h: document.documentElement.scrollHeight,
    cur: !!document.querySelector('.sort-row[aria-current="true"]') && seen(document.querySelector('.sort-row[aria-current="true"]')) }; }"""
NEWNAME = 'Sorting test issue for new bills'

def tab_back(pg, tag):
    # ---- the switch is one page with another list: a tab takes the page's place in Back's trail, so Back still names where the person
    # came from (fix round check: on the All tab Back said "Back to Sort new bills"), and Back goes there
    BK = "() => ({ back: ((document.querySelector('main .backbar a.back') || {}).innerText || '').trim(), hash: location.hash, hist: history.length, on: ((document.querySelector('.sort-head .tabs a[aria-current=\"true\"]') || {}).innerText || '').split(/\\s+/).slice(0, 2).join(' ') })"
    pg.evaluate(GO, '#/bills'); go(pg, '#/sort'); k0 = pg.evaluate(BK)
    tab_all = pg.locator('.sort-head .tabs a', has_text='All new bills').first
    if tab_all.count() and tab_all.is_visible():
        tab_all.click(); pg.wait_for_timeout(300); pg.evaluate(READY); pg.wait_for_timeout(150); k1 = pg.evaluate(BK)
        pg.locator('.sort-head .tabs a', has_text='Matching words').first.click(); pg.wait_for_timeout(300); pg.evaluate(READY); pg.wait_for_timeout(150); k2 = pg.evaluate(BK)
        pg.locator('main .backbar a.back').click(); pg.wait_for_timeout(400); k3 = pg.evaluate("() => location.hash")
        ok(k0['back'] == 'Back to Bills' and k1['back'] == k0['back'] and k2['back'] == k0['back'] and k1['hist'] == k0['hist'] == k2['hist']
           and 'show=all' in k1['hash'] and k1['on'] == 'All new' and 'show=all' not in k2['hash'] and k2['on'] == 'Matching words' and k3 == '#/bills',
           f"{tag} the All new bills and Matching words tabs keep Back on {k0['back']!r} ({k1['back']!r}, {k2['back']!r}; history {k0['hist']}, {k1['hist']}, {k2['hist']}) and Back goes to {k3}")
    else:
        ok(False, f"{tag}: an admin sees the All new bills tab on #/sort")

def behave(pg, errs, bad, tag, w, phone, who):
    h = '#/sort'; go(pg, h); a = pg.evaluate(LOOK)
    # ---- on a phone the list under the bill shows the next few (and the open one) until "Show all", so "Just sorted" stays within reach
    v = pg.evaluate(PH)
    if phone and v['all'] > 7:
        ok(v['shown'] <= 7 and v['cur'] and v['btn'] == f"Show all {v['all']:,} bills" and v['exp'] == 'false' and v['h'] < 9000,
           f"{tag} #/sort on a phone: the list shows {v['shown']} of {v['all']} under the bill, then {v['btn']!r} (the page is {v['h']}px tall)")
        pg.locator('#sortAll').click(); pg.wait_for_timeout(150); w2 = pg.evaluate(PH)
        pg.locator('#sortAll').click(); pg.wait_for_timeout(150); w3 = pg.evaluate(PH)
        ok(w2['shown'] == w2['all'] and w2['exp'] == 'true' and w2['btn'] == 'Show fewer' and w3['shown'] == v['shown'] and pg.evaluate("() => document.activeElement.id") == 'sortAll',
           f"{tag} #/sort on a phone: Show all shows every row ({w2['shown']}), Show fewer folds them again ({w3['shown']})")
    elif not phone:
        ok(v['shown'] == v['all'] and not v['btn'], f"{tag} #/sort on a laptop: every row is in the list's own scroll ({v['shown']} of {v['all']}), no Show all")
    # ---- the fields change the decision; then Track
    ok(a['fields'][0] == 'monitor' and a['posHint'] == 'No stance yet. “Only watch it” needs no issue.', f"{tag} {a['no']}: Position starts on Monitor, with its hint")
    pg.select_option('#sortPos', 'support')
    if not a['track']: pg.select_option('#sortIss', 'none')
    lead = pg.evaluate("() => [...document.querySelectorAll('#sortLead option')].filter(o => o.value).map(o => o.value)[1]")
    pg.select_option('#sortLead', lead); pg.wait_for_timeout(100)
    b = pg.evaluate(LOOK)
    ok(b['posHint'] == '“Only watch it” saves Monitor instead.' and b['track'] is True and b['why'] == '' and b['fields'][3] == lead and 'Only the team sees it' in b['note'], f"{tag} {a['no']}: picks change the fields in place (Support, a lead of my choosing; Track can be pressed; {b['note'][:40]!r})")
    pg.locator('#sortTrack').click(); pg.wait_for_timeout(500)
    c = pg.evaluate(LOOK); t = pg.evaluate(TOAST); bill = pg.evaluate(BILL, a['no'])
    one = a['listN'] == 1   # a sorter with one bill to sort (KV): after it, "All sorted"; Skip and the keys have nowhere else to go
    nxt = (c['no'] == '' and c['title'].startswith('All sorted.')) if one else (c['no'] != a['no'] and bool(c['no']))
    ok(nxt and c['n'] == a['n'] - 1 and c['sum'] == c['want'] and c['hash'] == ('#/sort/' + c['no'] if c['no'] else '#/sort') and c['hist'] == a['hist'] and c['backHref'] == a['backHref'],
       f"{tag} Track {a['no']}: {'All sorted' if one else 'the next bill opens'} ({c['no'] or c['title']}), the count drops ({a['sum']!r} to {c['sum']!r}), and Back's trail has no new step")
    ok(bool(bill) and bill['pos'] == 'support' and bill['leads'] == [lead] and not bill['pub'] and a['no'].replace('B', 'B ', 1) in t['text'] and 'tracked: Support' in t['text'] and t['text'].endswith('Not on the public site.') and t['undo'],
       f"{tag} Track {a['no']}: tracked with what the fields said, not on the public site ({t['text'][:90]!r}) {bill}")
    ok(c['just'].startswith('Just sorted · 1') and pg.evaluate("() => document.activeElement.id") == 'sortBillH', f"{tag} Track {a['no']}: Just sorted · 1, and the next bill's heading has the focus")
    check(pg, errs, bad, tag, '#/sort after Track (toast up)', phone)
    if w in (1440, 390): pg.screenshot(path=os.path.join(SHOTS, f'sort_tracked_{who}_{w}.png'), full_page=True)
    pg.locator('#toastUndo').click(); pg.wait_for_timeout(500)
    d = pg.evaluate(LOOK); t = pg.evaluate(TOAST)
    ok(d['no'] == a['no'] and d['n'] == a['n'] and pg.evaluate(BILL, a['no']) is None and 'is back in the list' in t['text'] and d['decided'] == 0, f"{tag} Undo: {a['no']} is back, open, untracked, the count is {d['sum']!r} ({t['text']!r})")
    pg.evaluate(HIDE_TOAST)
    # ---- Not for us, then its Undo from Just sorted
    pg.locator('#sortNot').click(); pg.wait_for_timeout(500)
    e = pg.evaluate(LOOK); t = pg.evaluate(TOAST)
    ok(e['no'] != a['no'] and e['n'] == a['n'] - 1 and 'is off everyone’s list.' in t['text'] and t['undo'] and e['justRows'] and 'Off everyone’s list' in e['justRows'][0],
       f"{tag} Not for us {a['no']}: off the list for everyone, with Undo ({t['text']!r}); Just sorted says {e['justRows'][:1]}")
    ok((e['aside'].startswith('Set aside this week · 1')) == e['admin'], f"{tag} Not for us: 'Set aside this week' shows for an admin only ({e['aside']!r})")
    pg.evaluate(HIDE_TOAST)
    if pg.locator('#sortJustBtn').get_attribute('aria-expanded') != 'true': pg.locator('#sortJustBtn').click()
    pg.locator('#sortJust button[data-undo]').first.click(); pg.wait_for_timeout(500)
    f = pg.evaluate(LOOK)
    ok(f['no'] == a['no'] and f['n'] == a['n'] and f['decided'] == 0 and f['just'] == '', f"{tag} Just sorted's own Undo: {a['no']} is back and open")
    pg.evaluate(HIDE_TOAST)
    # ---- Skip for now: nothing saved, no toast, the bill goes to the end of its group
    pg.locator('#sortSkip').click(); pg.wait_for_timeout(300)
    g = pg.evaluate(LOOK); t = pg.evaluate(TOAST)
    ok((g['no'] == a['no'] if one else g['no'] != a['no']) and g['n'] == a['n'] and t['text'] == '' and g['decided'] == 0 and g['hist'] == a['hist'], f"{tag} Skip for now {a['no']}: {'it stays, the only one' if one else 'the next bill opens'} ({g['no']}), nothing is saved, no toast")
    # ---- a row opens its bill in place
    third = pg.evaluate("() => { const r = [...document.querySelectorAll('.sort-row')][3]; return r ? r.dataset.no : ''; }")
    if third:
        pg.locator(f'.sort-row[data-no="{third}"]').click(); pg.wait_for_timeout(300)
        r = pg.evaluate(LOOK)
        ok(r['no'] == third and r['cur'] == third and r['hash'] == '#/sort/' + third and r['hist'] == a['hist'], f"{tag} a row opens its bill in place ({third}), marked as the current one, with no new step in Back's trail")
    # ---- the keys (shortcuts are on by default): the arrows move, S skips
    if not phone:
        pg.evaluate("() => document.activeElement && document.activeElement.blur()")
        before = pg.evaluate(LOOK); pg.keyboard.press('ArrowDown'); pg.wait_for_timeout(250); down = pg.evaluate(LOOK)
        pg.keyboard.press('ArrowUp'); pg.wait_for_timeout(250); up = pg.evaluate(LOOK)
        ok((down['no'] == before['no'] if one else down['no'] != before['no']) and up['no'] == before['no'], f"{tag} the arrow keys move in the list ({before['no']}, {down['no']}, {up['no']})")
        pg.keyboard.press('s'); pg.wait_for_timeout(250); sk = pg.evaluate(LOOK)
        ok((sk['no'] == before['no'] if one else sk['no'] != before['no']) and sk['n'] == a['n'], f"{tag} the S key skips ({before['no']} to {sk['no']})")
    # ---- an address that names a bill; one that names a bill not in the list
    go(pg, '#/sort/' + a['no']); x = pg.evaluate(LOOK)
    go(pg, '#/sort/ZZ9999'); y = pg.evaluate(LOOK)
    ok(x['no'] == a['no'] and y['no'] and y['hash'] == '#/sort/' + y['no'], f"{tag} #/sort/{a['no']} opens that bill; an unknown number opens the first bill and the address says so ({y['hash']})")
    # ---- an admin's other list
    if a['admin']:
        go(pg, '#/sort?show=all'); z = pg.evaluate(LOOK)
        on_all = [' '.join(t[0].split()) for t in z['tabs'] if t[1] == 'true']
        ok(on_all == [f"All new bills {z['tot']:,}"] and z['sum'] == f"{z['tot']:,} to sort" and z['of'].endswith(f" of {z['tot']:,}") and 'Search every bill' in z['snote'] and z['rows'] == z['listN'] and z['rows'] > 0,
           f"{tag} #/sort?show=all: All new bills, one count story ({z['sum']!r}, the card {z['of']!r}, the tab {on_all}; {z['snote'][:40]!r}; {z['rows']} rows)")
        check(pg, errs, bad, tag, '#/sort?show=all', phone)
        tab_back(pg, tag)
    else:
        ok(a['tabs'] == [], f"{tag}: a coalition's sorter has no Matching words / All new bills switch")
    # ---- R-398 piece 10, door two: "No issue fits? Make a new issue" opens staff8's New issue page; the draft saved there is picked for the
    # bill when the person comes back (Back), and the sort is where it was
    go(pg, '#/sort'); n0 = pg.evaluate(LOOK)
    if n0['no']:
        pg.locator('#sortNewIssue').click(); pg.wait_for_timeout(400); at_new = pg.evaluate("() => location.hash")
        pg.fill('#issNewName', NEWNAME); pg.locator('label.iss-topic').first.click(); pg.locator('#issNewSave').click(); pg.wait_for_timeout(600)
        at_draft = pg.evaluate("() => location.hash")
        pg.locator('main .backbar a.back').click(); pg.wait_for_timeout(300); pg.evaluate(READY); pg.wait_for_timeout(300)
        nb = pg.evaluate(LOOK); t = pg.evaluate(TOAST)
        nid = pg.evaluate("async n => { const X = await import('/staff6/data.js'); const i = X.S.issues.find(x => x.name === n); return i ? String(i.id) : ''; }", NEWNAME)
        ok(at_new == '#/issues/new' and at_draft.startswith('#/issue/') and bool(nid) and nb['no'] == n0['no'] and nb['fields'][1] == nid and 'is picked for' in t['text'] and nb['track'] is True,
           f"{tag} No issue fits? Make a new issue: {at_new}, saved ({at_draft}); Back: {nb['no']} is open with the new draft picked ({t['text'][:80]!r})")
        check(pg, errs, bad, tag, '#/sort back from a new issue', phone)
    del errs[:]; del bad[:]

with sync_playwright() as p:
    br = p.chromium.launch()
    s7 = {}
    for w, hgt in SIZES:
        phone = w < 900
        for who in PEOPLE:
            tag = f'{w}x{hgt} {who}'
            try: ctx, pg, errs, bad = open_as(br, who, w, hgt)
            except Exception as e:
                ok(False, f'{tag}: the app did not start ({str(e)[:80]})'); continue
            try:
                sorts = go(pg, '#/sort'); a = pg.evaluate(LOOK)
                check(pg, errs, bad, tag, '#/sort', phone)
                if w in (1440, 390): pg.screenshot(path=os.path.join(SHOTS, f'sort_{who}_{w}.png'), full_page=True)
                if sorts:
                    dk = pg.evaluate(DOCK)
                    ok(all(v == 'in view' for v in dk['out'].values()) and dk['chips'] == 0 and dk['keys'] == ('' if phone else 'Keys: T, W, N, S'),
                       f"{tag} #/sort on arrival: Track, Only watch it, Not for us and Skip for now are in view, docked at the card's foot ({dk['out']}); the keys named once ({dk['keys']!r}), no key chips (R-431 WALKA-3, CR-2, CR-8)")
                    # RV1 on a phone: there the fields come first. A laptop keeps the settled order (R-398-sort-design.md: the facts, then the
                    # fields, then the buttons); its card's rules sit closer and its dock is slimmer, so at 1280x800 the first row of fields, with
                    # the line under each, clears the dock on arrival (R-431 last pass: the BILL checker saw it cover 16-30px of both boxes)
                    if phone: ok(all(v == 'clear' for v in dk['clear'].values()), f"{tag} #/sort on arrival: the Position and Issue boxes are in view, clear of the dock ({dk['clear']}) (R-431 RV1)")
                    else: ok(all(v == 'clear' for v in dk['whole'].values()), f"{tag} #/sort on arrival at {w}x{hgt}: the Position and Issue boxes and the line under each are in view, clear of the dock ({dk['whole']}) (R-431 last pass)")
                    if phone:
                        o = pg.evaluate("() => { const c = document.getElementById('sortCard'); return c ? [...c.children].map(e => e.id || e.className.split(' ')[0]) : []; }")
                        ok(o.index('sortDecide') < o.index('kv') < o.index('sortDock') if all(x in o for x in ('sortDecide', 'kv', 'sortDock')) else False,
                           f"{tag} #/sort on a phone: the fields come before the facts in the page itself, so the reading and focus order is the order seen ({o})")
                    num = a['want'].replace(' to sort', '')
                    ok(a['of'] == f'1 of {num} matching' and (not a['admin'] or tabw(a) == [f'Matching words {num}', f"All new bills {a['tot']:,}"]),
                       f"{tag} #/sort: one count story: {a['sum']!r} on the h1's line, the card says {a['of']!r}, the tabs {tabw(a)} (R-431 WALKA-4, STRUCT-6)")
                    iv = pg.evaluate(ISS)
                    ok(bool(iv) and iv['dup'] == 0 and iv['kids'][1] == 'O:No issue yet' and iv['match'] <= 5 and (iv['match'] == 0 or iv['kids'][2] == 'G:Matches this bill') and iv['hasNew'],
                       f"{tag} #/sort: the Issue field lists each issue once, No issue yet second, then {iv and iv['match']} that match this bill (R-431 WALKA-7)")
                    ok(a['sum'] == a['want'] and a['rows'] == a['listN'] and a['rows'] > 0 and a['no'] and a['title'] and a['cur'] == a['no'] and a['of'].startswith('1 of '),
                       f"{tag} #/sort: {a['sum']!r} (staff7's count {a['want']!r}), {a['rows']} rows in {len(a['groups'])} groups, the first bill open ({a['no']})")
                    ok((len(a['tabs']) == 2) == a['admin'] and a['fields'][3] is not None and (a['track'] or 'Choose an issue' in a['note']), f"{tag} #/sort: the four fields are filled in; Track waits only for an issue ({a['note'][:50]!r})")
                    if w == 1440:
                        if who not in s7: s7[who] = staff7_count(br, who)
                        ok(s7[who] == a['sum'], f"{tag} #/sort: the count agrees with staff7's own page ({s7[who]!r})")
                    if (w == 1440 and a['admin'] and who in ('NT', 'JS')) or (not a['admin'] and who in ('JM', 'KV', 'MR')) or (w == 390 and who == 'KR'):
                        behave(pg, errs, bad, tag, w, phone, who)
                    elif a['admin']: tab_back(pg, tag)   # behave covers the tabs at 1440; an admin's switch keeps Back at the other sizes too
                    if w == 1440 and who == 'NT':   # R-431 WALKA-7: "Matches this bill" shows where the bill's words match issues
                        seen = []
                        for no in pg.evaluate("() => [...document.querySelectorAll('.sort-row')].slice(0, 8).map(r => r.dataset.no)"):
                            go(pg, '#/sort/' + no); seen.append(pg.evaluate(ISS)['match'])
                        ok(any(seen), f"{tag} #/sort: Matches this bill shows for bills whose words match issues ({seen} for the first eight)")
                else:
                    ok('admins' in a['lede'] and a['rows'] == 0 and pg.locator('main a[href="#/bills"]').count() == 1, f"{tag} #/sort: someone who does not sort is told who does ({a['lede'][:60]!r})")
            except Exception as e:
                ok(False, f'{tag}: the checks stopped: {str(e)[:300]}')
            ctx.close()
    br.close()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes)')
sys.exit(1 if bad_n else 0)
