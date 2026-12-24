# staff8 Lawmakers (R-431 BUILD.md section 4): the Lawmakers builder's own browser test.
# As NT, KR, JS, JM, KV and MR at 1440x900, 1280x800 and 390x844, on the Lawmakers list, the Directory, a lawmaker with the practice copy's
# sample notes (Gregg Takayama, 130), a lawmaker with none of our bills, Committees, one committee (House Health), the two missing pages and a
# search for a lawmaker: no page error, no console error, no request outside this server and Google Fonts, no sideways scroll, exactly one
# visible h1, at most one filled button in view, no link to staff7 in the page, and at 390 every visible button and link in <main> at least
# 44px tall (inline links inside running text left out). The minute's tick runs once on each page. Then what the pages do:
#   - the list's groups (Mine, House, Senate), the Directory's cards, Takayama's Mine and Everyone counts and his Log, and the committees
#     match staff7's own pages for the same practice person; a committee's members are the practice copy's members
#   - each list row says the lawmaker's first seat (a chair as "Chair, ...", as staff7's list does), then any leadership title after it, so
#     every one in Mine reads as a chair (the R-431 check's LAW-1: "Senate Assistant Majority Whip" had hidden "Chair, Senate Commerce ...")
#   - the find box: a surname, a town, a district number, a committee word, no match, Escape, Enter opens the first
#   - the Directory's four views; on a phone its own find box
#   - where they stand is set on a bill and taken back with Undo; Log a talk (an empty talk is refused, a kind, saved, shown in the Log at
#     once (R-409 ENG-1), taken back with Undo); a Good to know line added and removed; our contact changed; their staffer saved; each Undone
#   - Back and Close: a phone opens a lawmaker full screen with "Back to Lawmakers"; a laptop's picks beside the list take each other's
#     place and keep the picked row in sight; a committee's member opens with "Back to House Health"
#   - search: a lawmaker opens #/lawmaker/<id>, a committee #/committee/<code>, an untracked bill #/bill/<number>; the old search pages
#     lead there; the bar's suggestions do the same
# Screenshots at 1440x900 and 390x844 go to shots-r431/lawmakers/.
# R-431 fix round (8 Dec): CR-3 a laptop's Directory draws each lawmaker once (no list beside it, one grouping switch, a plain card on top);
# CR-10 a phone's Directory is one row each with 44px Call and Email; CR-11 the initials in one face and two sizes, never the teammates'
# green; CR-7 a list's group labels are kickers with " · N"; WALKF-2 Log a talk's bills in three groups by name, the one now with them
# picked; WALKF-5 Mine 0 shows Everyone and says so, and a pick is kept; WALKF-6 a talk without a kind reads "Talk"; WALKF-7 the committee
# page names a bill first, then its number.
# R-431 re-score L4 (KV, laptop): Log a talk opened after a bill page starts on that bill; "No bill" picked in the form is kept.
#   python3 tests/staff8_lawmakers.py [base]        base defaults to http://127.0.0.1:8872
import os, re, sys
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
SHOTS = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots-r431', 'lawmakers'))
SHOOT = {'KR', 'JM'}            # whose pages are photographed (at 1440x900 and 390x844)
LEG = '130'                     # Gregg Takayama, chair of House Health: the practice copy's sample notes are his
TALK = 'A test talk from the Lawmakers test.'

res = []
def ok(c, m):
    res.append(bool(c))
    print('PASS' if c else 'FAIL', m, flush=True)

FONTS = "Promise.all([document.fonts.load('600 28px Fraunces'), document.fonts.load('500 32px Fraunces'), document.fonts.load('400 17px \"Source Sans 3\"'), document.fonts.load('600 17px \"Source Sans 3\"'), document.fonts.load('700 17px \"Source Sans 3\"')])"
GO = """h => new Promise(done => { const fin = () => requestAnimationFrame(() => requestAnimationFrame(() => done(location.hash)));
  if ((location.hash || '#/') === h) { window.__staff8.draw(); fin(); } else { addEventListener('hashchange', fin, { once: true }); location.hash = h; } })"""
CHECK = """() => { const main = document.querySelector('main'), seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const inView = e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  const inline = a => a.tagName === 'A' && getComputedStyle(a).display === 'inline';
  return { side: document.documentElement.scrollWidth - innerWidth, h1: [...main.querySelectorAll('h1')].filter(seen).map(h => h.innerText.trim()),
    filled: [...document.querySelectorAll('.btn.filled')].filter(b => seen(b) && inView(b)).map(b => b.innerText.trim()),
    s7: [...main.querySelectorAll('a[href*="staff7"]')].map(a => a.getAttribute('href')),
    small: [...main.querySelectorAll('a, button')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.tagName) + ' "' + e.innerText.trim().slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)) }; }"""
VIS = "s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }"
TXT = "s => { const e = document.querySelector(s); return e ? e.innerText.trim() : null; }"
H1 = "() => [...document.querySelectorAll('main h1')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.innerText.trim())"
HREFS = "s => [...document.querySelectorAll(s)].map(a => a.getAttribute('href'))"
ROWS = "() => [...document.querySelectorAll('#lawGroups .law-r')].map(a => a.getAttribute('href'))"
N8_LIST = "() => Object.fromEntries([...document.querySelectorAll('#lawGroups .law-g')].map(g => [g.id.replace('law-g-', ''), g.querySelectorAll('.law-r').length]).filter(x => x[1]))"
N7_LIST = "() => Object.fromEntries([...document.querySelectorAll('.lgg')].map(g => [g.id.replace('lgg-', ''), g.querySelectorAll('.lgr').length]).filter(x => x[1]))"
LASTNUM = "const n = s => +((((document.querySelector(s) || {}).innerText || '').match(/(\\d+)\\D*$/)) || [0, 0])[1];"
N8_LEG = "() => { " + LASTNUM + " return { mine: n('#lawPane button[data-view=\"mine\"]'), everyone: n('#lawPane button[data-view=\"everyone\"]'), log: n('#lawPane .law-lh h3') }; }"
N7_LEG = "() => { " + LASTNUM + " return { mine: n('button[data-view=\"yours\"]'), everyone: n('button[data-view=\"team\"]'), log: n('.ln-lh h3') }; }"
S7 = [('list', '#/more/legislators', '.lgr', N7_LIST),
      ('dir', '#/more/legislators/directory', '.lgd-card', "() => document.querySelectorAll('.lgd-card').length"),
      ('leg', f'#/more/legislators/{LEG}', 'button[data-view="team"]', N7_LEG),
      ('cmtes', '#/more/committees', '.mc-r', "() => document.querySelectorAll('.mc-r').length"),
      # who leads each of Takayama's bills in staff7, which has no practice no-lead seed: staff8's practice copy takes the lead off
      # two bills (staff8/practice.js practiceNoLead), so the person's Mine may be lower by exactly the seeded bills they led
      ('leads', f'#/more/legislators/{LEG}', 'button[data-view="team"]', """async () => { const D = await import('/staff7/leg_data.js'), bw = await import('/staff7/bill_words.js');
        return Object.fromEntries(D.ourBills(D.legOf('130')).all.map(b => [b.bill_number, bw.leadIds(b)])); }""")]
# the quietest lawmaker (the fewest of our bills), from the same practice data the pages read (the same module the app loaded)
EMPTY_JS = """async () => { try { const D = await import('/staff7/leg_data.js'); const n = x => Array.isArray(x) ? x.length : (+x || 0);
  const ls = D.allLegs().map(l => { const ob = D.ourBills(l) || {}; return [n(ob.all) || n(ob.team), l]; }).sort((a, b) => a[0] - b[0]);
  return ls.length ? String(ls[0][1].id) : ''; } catch (e) { return 'error ' + e.message; } }"""
ST = "b => { const s = (window.__staff8.ctx.S.stances || []).find(s => String(s.legislator_id) === '130' && String(s.bill_id) === String(b)); return s ? s.stance : 'unknown'; }"
PINS = "() => [...document.querySelectorAll('#lawPane .law-pins li')].map(li => li.innerText.trim())"
CARD = "() => (document.querySelector('#lawPane .law-nc') || {}).innerText || ''"
STAFF = "() => (document.querySelector('#lawPane .law-staff') || {}).innerText || ''"
# every row of the list against the practice data: "District N · <first seat> · <leadership title>", and how many of Mine say "Chair, "
ROLE = """async () => { const D = await import('/staff7/leg_data.js'), out = { off: [], mine: 0, chairs: 0 };
  for (const a of document.querySelectorAll('#lawGroups .law-r')) {
    const l = D.legOf(decodeURIComponent(a.getAttribute('href').split('/').pop())), s = ((a.querySelector('.law-rs') || {}).innerText || '').trim();
    const want = l ? [`District ${l.district}`, D.roleLine(l), D.leaderTitle(l)].filter(Boolean).join(' · ') : '?';
    if (s !== want) out.off.push(`${l ? l.name : a.getAttribute('href')}: ${s}`);
    if (a.closest('#law-g-yours')) { out.mine++; if (s.includes(' · Chair, ')) out.chairs++; } }
  return out; }"""
KEEP = """() => { const l = document.querySelector('#lawList'), r = l && l.querySelector('.law-rows .law-r[aria-current]'); if (!r) return null;
  const a = l.getBoundingClientRect(), b = r.getBoundingClientRect(); return b.top >= Math.max(a.top, 0) - 1 && b.bottom <= Math.min(a.bottom, innerHeight) + 1; }"""
# ---- the R-431 fix round's checks
DIR1 = """() => { const L = document.querySelector('#lawList'), mine = document.querySelector('.law-mine'), card = document.querySelector('.law-card');
  return { rows: L ? L.querySelectorAll('a[href^="#/lawmaker/"]').length : -1, groupBy: !!document.querySelector('[data-group]'), dview: document.querySelectorAll('[data-dview]').length,
    places: L ? [...L.querySelectorAll('.law-places .law-rn')].map(e => e.innerText.trim()) : [], plain: !mine || !card || getComputedStyle(mine).backgroundColor === getComputedStyle(card).backgroundColor }; }"""
PHONEDIR = """() => { const r = [...document.querySelectorAll('#lawDirBody .law-dr')], hs = r.map(x => x.getBoundingClientRect().height).sort((a, b) => a - b);
  const ok44 = r.every(x => [...x.querySelectorAll('.law-ib')].every(a => a.getBoundingClientRect().height >= 44 && a.getBoundingClientRect().width >= 44 && /^(Call|Email) /.test(a.getAttribute('aria-label') || '')));
  return { rows: r.length, cards: document.querySelectorAll('#lawDirBody .law-card').length, med: Math.round(hs[hs.length >> 1] || 0), h: document.documentElement.scrollHeight, ok44,
    tel: r.filter(x => x.querySelector('a[href^="tel:"]')).length, first: r[0] ? r[0].innerText.split('\\n')[0] : '' }; }"""
PH = """() => { const av = document.querySelector('.av'), t = av ? getComputedStyle(av).backgroundColor : '';
  return [...new Set([...document.querySelectorAll('main .law-ph:not(.law-phi)')].filter(e => e.getBoundingClientRect().width > 0).map(e => { const s = getComputedStyle(e);
    return [Math.round(e.getBoundingClientRect().width), s.fontFamily.includes('Fraunces') ? 'serif' : 'sans', s.fontWeight, s.backgroundColor === t ? 'teammate' : 'own'].join(' '); }))]; }"""
LABELS = """s => [...document.querySelectorAll(s)].filter(e => e.getBoundingClientRect().width > 0).map(e => [e.classList.contains('kick'), getComputedStyle(e).fontFamily.includes('Fraunces'), e.innerText.replace(/\\s+/g, ' ').trim()])"""
CBILLS = "() => [...document.querySelectorAll('main .law-cb .law-b .law-bn')].map(e => e.innerText.trim())"
TALKSEL = """() => { const s = document.querySelector('#lawTalkBill'); if (!s) return null; const o = s.options[s.selectedIndex];
  return { picked: o ? o.text : '', n: s.options.length, groups: [...s.querySelectorAll('optgroup')].map(g => { const t = [...g.children].map(x => x.text);
    return [g.label, t.length, t.every((x, i) => !i || t[i - 1].localeCompare(x, 'en', { numeric: true }) <= 0)]; }) }; }"""
SW = "() => { const m = document.querySelector('#lawPane button[data-view=\"mine\"]'), e = document.querySelector('#lawPane button[data-view=\"everyone\"]'); return m && e ? [m.disabled, e.getAttribute('aria-pressed')] : null; }"
BHN = "() => +((((document.querySelector('#lawBillsH') || {}).innerText || '').match(/\\d+/)) || [0])[0]"
# a lawmaker the person leads none of the bills with, though the team has some (WALKF-5)
LEG0 = """async () => { const D = await import('/staff7/leg_data.js'), me = window.__staff8.ctx.me;
  const l = D.allLegs().find(l => { const o = D.ourBills(l, me); return o.yours === 0 && o.team > 0; }); return l ? String(l.id) : ''; }"""
ALLN = "async id => { const D = await import('/staff7/leg_data.js'); return D.ourBills(D.legOf(id), window.__staff8.ctx.me).all.length; }"
def kickers(lb):
    return bool(lb) and all(k and not serif and re.search(r'· \d+$', t) for k, serif, t in lb)

def check(pg, errs, bad, tag, h, phone):
    pg.wait_for_timeout(150)
    c = pg.evaluate(CHECK)
    pg.evaluate('() => window.__staff8.tick()')   # the minute's tick must not break the page
    pg.wait_for_timeout(60)
    c2 = pg.evaluate(CHECK)
    probs = []
    if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
    if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
    if c['side'] > 0: probs.append(f"sideways scroll by {c['side']}px")
    if len(c['h1']) != 1: probs.append(f"{len(c['h1'])} visible h1 {c['h1']}")
    if c2['h1'] != c['h1']: probs.append(f"the minute's tick changed the h1 {c2['h1']}")
    if len(c['filled']) > 1: probs.append(f"{len(c['filled'])} filled buttons in view {c['filled']}")
    if c['s7']: probs.append(f"links to staff7 {c['s7'][:3]}")
    if phone and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
    ok(not probs, f"{tag} {h}" + (f" [{c['h1'][0][:60]}]" if len(c['h1']) == 1 else '') + (': ' + ' ;; '.join(probs) if probs else ''))
    del errs[:]; del bad[:]

def nav_click(pg, sel):
    """click a link or button that changes the address, and wait for the new page to be drawn"""
    before = pg.evaluate('() => location.hash')
    pg.click(sel)
    pg.wait_for_function('h => location.hash !== h', arg=before, timeout=10000)
    pg.wait_for_timeout(200)
    return pg.evaluate('() => location.hash')

def staff7_numbers(br, who):
    """staff7's own pages for this practice person: the list's groups, the Directory's cards, Takayama's counts and Log, the committees"""
    ctx = br.new_context(viewport={'width': 1440, 'height': 900})
    ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], lambda r: r.continue_() if 'fonts.g' in r.request.url else r.abort())
    pg = ctx.new_page(); out = {}
    try:
        pg.goto(f'{BASE}/staff7.html?demo=1&as={who}#/more/legislators')
        pg.wait_for_selector('html[data-ready]', timeout=60000)
        for k, h, sel, js in S7:
            pg.evaluate('h => { location.hash = h; }', h)
            pg.wait_for_selector(sel, timeout=20000); pg.wait_for_timeout(300)
            out[k] = pg.evaluate(js)
    except Exception as e:
        out['error'] = str(e)[:120]
    finally:
        ctx.close()
    return out

def toast(pg):
    return pg.evaluate(TXT, '#toastMsg') or ''

os.makedirs(SHOTS, exist_ok=True)
EMPTY = ''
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
            pg.evaluate(FONTS); pg.wait_for_timeout(200)
            if not EMPTY:
                EMPTY = pg.evaluate(EMPTY_JS) or ''
                ok(EMPTY and not EMPTY.startswith('error'), f'the quietest lawmaker, to show a page with little on it: {EMPTY!r}')
            shoot = who in SHOOT and (w, hgt) in [(1440, 900), (390, 844)]
            def visit(h, name=''):
                pg.evaluate(GO, h); check(pg, errs, bad, tag, h, phone)
                if shoot and name:
                    pg.evaluate(FONTS); pg.wait_for_timeout(150)
                    if phone: pg.evaluate("() => document.querySelectorAll('.tabbar').forEach(t => { t.style.visibility = 'hidden'; })")   # a fixed bar would sit mid-page in a full-page picture
                    pg.screenshot(path=os.path.join(SHOTS, f'{w}-{who}-{name}.png'), full_page=phone)
                    if phone: pg.evaluate("() => document.querySelectorAll('.tabbar').forEach(t => { t.style.visibility = ''; })")

            # ---- every page
            visit('#/lawmakers', 'list')
            if phone: rl = pg.evaluate(ROLE)
            else:   # CR-3: a laptop's Directory draws each lawmaker once: no list beside it, one grouping switch, a plain card on top
                d1 = pg.evaluate(DIR1)
                ok(d1['rows'] == 0 and not d1['groupBy'] and d1['dview'] == 4 and d1['places'] == ['Directory', 'Committees'] and d1['plain'], f'{tag} CR-3 the Directory shows each lawmaker once: {d1}')
            visit('#/lawmakers?view=directory', 'directory')
            if phone:   # CR-10: a phone's Directory is one row each, with 44px Call and Email buttons
                # measured at rest: during the page's entrance (base.css s8-in, a 6px slide) Chrome reads a 44px button from its moving box as
                # 43.99px, so the check failed now and then for one person (R-431 clean run). Waits at most 1.5 s, for any animation still running
                pg.evaluate("() => Promise.race([Promise.all(document.getAnimations().map(a => a.finished.catch(() => 0))), new Promise(r => setTimeout(r, 1500))])")
                pd = pg.evaluate(PHONEDIR)
                ok(pd['rows'] == 77 and pd['cards'] == 0 and pd['med'] <= 110 and pd['ok44'] and pd['tel'] > 60 and pd['h'] < 10000 and ' · District ' in pd['first'], f'{tag} CR-10 the phone Directory is one row each: {pd}')
            else:
                ok(pg.evaluate(DIR1)['rows'] == 0, f'{tag} CR-3 the Directory by its own address is the same page')
            phs = pg.evaluate(PH); dl = pg.evaluate(LABELS, '#lawDirBody .law-dsh')
            visit(f'#/lawmaker/{LEG}', 'lawmaker')
            if not phone: rl = pg.evaluate(ROLE)   # the list is beside a picked lawmaker on a laptop
            ok(not rl['off'] and rl['mine'] == rl['chairs'], f"{tag} each row says the seat first, then any leadership title; Mine: {rl['chairs']} of {rl['mine']} say Chair" + (f"; off: {rl['off'][:2]}" if rl['off'] else ''))
            phs = sorted(set(phs + pg.evaluate(PH)))
            ok(phs and all(x.split()[0] in ('32', '72') and x.split()[1] == 'sans' and x.split()[2] == '700' and x.endswith('own') for x in phs) and any(x.startswith('72 ') for x in phs),
               f'{tag} CR-11 the initials: one face, 32px and 72px, never the teammates\' ground: {phs}')
            lb = pg.evaluate(LABELS, '#lawGroups .law-gh, #lawPane .law-bgh')
            ok(kickers(lb) and kickers(dl), f'{tag} CR-7 list group labels are kickers with " · N": {lb[:3]} {dl[:2]}')
            if EMPTY and not EMPTY.startswith('error'):
                visit(f'#/lawmaker/{EMPTY}', 'lawmaker-quiet')
                e8 = pg.evaluate(N8_LEG)
                st = pg.evaluate("() => { const m = document.querySelector('#lawPane button[data-view=\"mine\"]'), e = document.querySelector('#lawPane button[data-view=\"everyone\"]'); return m && e ? [m.disabled, e.getAttribute('aria-pressed')] : null; }")
                ok((st is None and e8['everyone'] == 0) or (st and (e8['mine'] > 0 or (st[0] and st[1] == 'true'))), f'{tag} the quietest lawmaker ({EMPTY}): {e8}; when none are mine, Mine is off and Everyone shows: {st}')
                nl = pg.evaluate(TXT, '#lawPane .law-none') or ''
                ok(not st or e8['mine'] > 0 or ('whole team' in nl and pg.evaluate(BHN) == e8['everyone']), f'{tag} WALKF-5 with none of theirs, the bills are the whole team\'s and the page says so: {nl!r}')
            visit('#/committees', 'committees')
            cl = pg.evaluate(LABELS, 'main .law-gh')
            ok(len(cl) == 2 and kickers(cl), f'{tag} CR-7 the committees are grouped under kickers with " · N": {cl}')
            visit('#/committee/HLT', 'committee')
            cb = pg.evaluate(CBILLS); old = pg.evaluate("() => document.querySelectorAll('main .bl-row').length")
            ok(cb and old == 0 and all(not re.match(r'^[A-Z]{2,3} ?\d', t) and re.search(r'· [A-Z]{2,3} ?\d+', t) for t in cb), f'{tag} WALKF-7 the committee page names each bill first, then its number: {cb[:2]}')
            visit('#/lawmaker/99999', 'missing')
            h1a = pg.evaluate(H1)
            visit('#/committee/ZZZ')
            h1b = pg.evaluate(H1)
            ok(h1a == ['We could not find that lawmaker.'] and h1b == ['We could not find that committee.'], f'{tag} a missing lawmaker and committee are said calmly: {h1a} {h1b}')
            visit('#/search?q=takayama', 'search')

            # ---- the counts match staff7's (once per person, on a laptop); a committee's members are the practice copy's
            if w == 1440:
                n7 = staff7_numbers(br, who)
                pg.evaluate(GO, '#/lawmakers'); d8 = pg.evaluate("() => document.querySelectorAll('#lawDirBody .law-card').length")
                pg.evaluate(GO, f'#/lawmaker/{LEG}'); l8 = pg.evaluate(N8_LIST)   # on a laptop the list is beside a picked lawmaker (CR-3)
                # "Yours" stops at six. For somebody with many bills the two apps can end it with a different sixth name (Kris since R-441:
                # Keohokalole here, Todd in staff7), which moves one person between the House and the Senate groups below
                L7 = n7.get('list') or {}; same = l8 == L7 or (l8.get('yours') == L7.get('yours') == 6 and sum(l8.values()) == sum(L7.values()) and abs(l8['house'] - L7['house']) <= 1)
                ok('error' not in n7 and same, f"{tag} the list's groups match staff7: staff8 {l8} · staff7 {n7.get('list')} {n7.get('error', '')}")
                ok(d8 and d8 == n7.get('dir'), f"{tag} the Directory's cards match staff7: {d8} · {n7.get('dir')}")
                pg.evaluate(GO, f'#/lawmaker/{LEG}'); g8 = pg.evaluate(N8_LEG)
                seeded = pg.evaluate("async leads => { const P = await import('/staff8/practice.js'), me = window.__staff8.ctx.me?.id; return P.practiceNoLead().filter(n => (leads || {})[n] && leads[n].includes(me)); }", n7.get('leads'))
                want = dict(n7.get('leg') or {}); want['mine'] = want.get('mine', 0) - len(seeded)
                ok(g8 == want and g8['everyone'] > 0 and g8['log'] > 0, f"{tag} Takayama's Mine, Everyone and Log match staff7 (less the practice copy's no-lead bills they led {seeded}): staff8 {g8} · staff7 {n7.get('leg')}")
                pg.evaluate(GO, '#/committees'); c8 = pg.evaluate("() => document.querySelectorAll('main .law-crows a[href^=\"#/committee/\"]').length")
                ok(c8 and c8 == n7.get('cmtes'), f'{tag} the committees match staff7: {c8} · {n7.get("cmtes")}')
                pg.evaluate(GO, '#/committee/HLT')
                m = pg.evaluate("() => [document.querySelectorAll('main .law-m').length, (window.__staff8.ctx.S.committeeMembers || []).filter(x => x.committee === 'HLT').length, !!document.querySelector('main a[href=\"#/lawmaker/130\"]')]")
                ok(m[0] and m[0] == m[1] and m[2], f"{tag} House Health's members are the practice copy's, and its chair links to his page: {m}")
                del errs[:]; del bad[:]

            # ---- KR on a laptop: the find box, the Directory's views, every edit on Takayama's page with its Undo, picks, Back, search
            if who == 'KR' and w == 1440:
                me = f'#/lawmaker/{LEG}'
                pg.evaluate(GO, me)   # the list's find box: beside a picked lawmaker on a laptop (the Directory has no list beside it, CR-3)
                total = len(pg.evaluate(ROWS)); found = {}
                for q in ['takayama', 'kailua', '34', 'health']:
                    pg.fill('#lawIn', q); pg.wait_for_timeout(120); found[q] = pg.evaluate(ROWS)
                ctl = pg.evaluate(TXT, '#lawCtl') or ''
                ok(me in found['takayama'] and len(found['takayama']) < total and found['kailua'] and me in found['34'] and me in found['health'],
                   f"{tag} find narrows the list: takayama {len(found['takayama'])}, kailua {len(found['kailua'])}, 34 {len(found['34'])}, health {len(found['health'])} of {total}")
                pg.fill('#lawIn', 'zzqx'); pg.wait_for_timeout(120)
                none = pg.evaluate(TXT, '#lawGroups') or ''
                ok('found' in ctl and 'No lawmaker matches' in none and not pg.evaluate(ROWS), f'{tag} while finding, the list says how many, and with no match says so: {ctl!r} {none[:60]!r}')
                pg.press('#lawIn', 'Escape'); pg.wait_for_timeout(120)
                ok(pg.evaluate("() => document.querySelector('#lawIn').value") == '' and len(pg.evaluate(ROWS)) == total and pg.evaluate('() => location.hash') == me,
                   f'{tag} Escape clears the box and stays on the page')
                pg.evaluate(GO, '#/lawmakers')   # the same box beside the Directory narrows the Directory; Enter opens the first found
                pg.fill('#lawIn', 'takayama'); pg.wait_for_timeout(120)
                dn = pg.evaluate(TXT, '#lawDirN') or ''; dc = pg.evaluate("() => document.querySelectorAll('#lawDirBody .law-card').length")
                ok(dn.startswith('1 of') and dc == 1 and not pg.evaluate(VIS, '.law-mine'), f'{tag} the find box narrows the Directory: {dn!r} {dc} card(s)')
                before = pg.evaluate('() => location.hash'); pg.press('#lawIn', 'Enter')
                pg.wait_for_function('h => location.hash !== h', arg=before, timeout=10000); pg.wait_for_timeout(150)
                ok(pg.evaluate('() => location.hash') == me, f'{tag} Enter opens the first lawmaker found')
                pg.fill('#lawIn', ''); pg.wait_for_timeout(120)

                pg.evaluate(GO, '#/lawmakers?view=directory')
                views = pg.evaluate("() => [...document.querySelectorAll('[data-dview]')].map(b => b.dataset.dview)"); seen = {}
                for v in views:
                    pg.click(f'[data-dview="{v}"]'); pg.wait_for_timeout(120)
                    seen[v] = pg.evaluate("v => { const b = [...document.querySelectorAll('[data-dview]')].find(x => x.dataset.dview === v); return [b.getAttribute('aria-pressed'), document.querySelectorAll('#lawDirBody .law-ds').length, document.querySelectorAll('#lawDirBody .law-card').length]; }", v)
                ok(len(views) == 4 and all(s[0] == 'true' and s[1] > 0 and s[2] > 0 for s in seen.values()), f"{tag} the Directory's four views: {seen}")
                if views: pg.click(f'[data-dview="{views[0]}"]'); pg.wait_for_timeout(80)
                check(pg, errs, bad, tag, '#/lawmakers?view=directory after the views', phone)

                pg.evaluate(GO, me)
                c0 = pg.evaluate(N8_LEG); BH = "v => [document.querySelector(`#lawPane button[data-view=${v}]`).getAttribute('aria-pressed'), +((document.querySelector('#lawBillsH') || {}).innerText || '').replace(/\\D+/g, '')]"
                pg.click('#lawPane button[data-view="everyone"]'); pg.wait_for_timeout(120); ev = pg.evaluate(BH, 'everyone')
                pg.click('#lawPane button[data-view="mine"]'); pg.wait_for_timeout(120); mi = pg.evaluate(BH, 'mine')
                ok(ev == ['true', c0['everyone']] and mi == ['true', c0['mine']], f'{tag} Mine and Everyone switch the bills: {c0} everyone {ev} mine {mi}')

                bill = pg.evaluate("() => { const b = document.querySelector('#lawPane [data-act=\"law-stance\"]'); return b ? b.dataset.bill : ''; }")
                was = pg.evaluate(ST, bill)
                pg.click('#lawPane [data-act="law-stance"]'); pg.wait_for_selector('#lawSt')
                pg.select_option('#lawSt', 'yes'); pg.wait_for_timeout(200)
                now = pg.evaluate(ST, bill); t = toast(pg)
                ok(bill and was != 'yes' and now == 'yes' and t.startswith('Saved: Takayama, Yes on '), f'{tag} where they stand is set on a bill: {was} -> {now} {t!r}')
                pg.click('#toastUndo'); pg.wait_for_timeout(250)
                ok(pg.evaluate(ST, bill) == was, f'{tag} Undo puts where they stand back to {was}')

                n0 = pg.evaluate(N8_LEG)['log']
                pg.click('#lawTalkBtn'); pg.wait_for_selector('#lawTalk')
                pg.click('#lawTalkSave'); pg.wait_for_timeout(150)
                err = pg.evaluate(TXT, '#lawTalkErr') or ''
                ok(err.startswith('Write what was said first'), f'{tag} an empty talk is refused: {err!r}')
                kinds = pg.evaluate("() => [...document.querySelectorAll('#lawTalk [data-kind]')].map(b => [b.dataset.kind, b.innerText.trim()])")
                if len(kinds) > 1: pg.click(f'#lawTalk [data-kind="{kinds[1][0]}"]'); pg.wait_for_timeout(100)
                pg.fill('#lawTalkBody', TALK)
                if shoot: pg.screenshot(path=os.path.join(SHOTS, f'{w}-{who}-talk.png'))
                pg.click('#lawTalkSave'); pg.wait_for_timeout(250)
                t = toast(pg); n1 = pg.evaluate(N8_LEG)['log']
                top = pg.evaluate("() => (document.querySelector('#lawPane .law-e') || {}).innerText || ''")
                kind_ok = len(kinds) < 2 or kinds[1][1].split()[0].lower() in top.lower()
                ok(t.startswith('Saved the talk with Takayama') and n1 == n0 + 1 and TALK in top and kind_ok and not pg.evaluate(VIS, '#lawTalk') and pg.evaluate(VIS, '#lawTalkBtn'),
                   f'{tag} a talk is saved and shows in the Log at once (ENG-1): {t!r} Log {n0} -> {n1}, kinds {kinds}, top {top[:90]!r}')
                pg.click('#toastUndo'); pg.wait_for_timeout(250)
                gone = pg.evaluate("t => ![...document.querySelectorAll('#lawPane .law-e')].some(e => e.innerText.includes(t))", TALK)
                ok(pg.evaluate(N8_LEG)['log'] == n0 and gone, f'{tag} Undo takes the talk back')

                p0 = pg.evaluate(PINS)
                pg.click('#lawPane [data-act="law-line"]'); pg.wait_for_selector('#lawLine')
                pg.fill('#lawLine', 'A test line from the Lawmakers test.')
                pg.click('#lawPane form[data-form="line"] button[type="submit"]'); pg.wait_for_timeout(200)
                p1 = pg.evaluate(PINS); t = toast(pg)
                ok(len(p1) == len(p0) + 1 and any('A test line' in x for x in p1) and t.startswith('Saved the line'), f'{tag} a Good to know line is added: {len(p0)} -> {len(p1)} {t!r}')
                pg.click('#toastUndo'); pg.wait_for_timeout(250)
                ok(sorted(pg.evaluate(PINS)) == sorted(p0), f'{tag} Undo takes the line back')
                pg.click('#lawPane [data-act="law-pin-x"]'); pg.wait_for_timeout(200)
                p3 = pg.evaluate(PINS); t = toast(pg)
                ok(len(p3) == len(p0) - 1 and t.startswith('Removed the line'), f'{tag} a line is removed: {len(p0)} -> {len(p3)} {t!r}')
                pg.click('#toastUndo'); pg.wait_for_timeout(250)
                ok(sorted(pg.evaluate(PINS)) == sorted(p0), f'{tag} Undo puts the line back')

                card0 = pg.evaluate(CARD)
                pg.click('#lawPane [data-act="law-contact"]'); pg.wait_for_selector('#lawCt')
                opts = pg.evaluate("() => { const s = document.querySelector('#lawCt'); return [...s.options].filter(o => o.value && o.value !== s.value).map(o => [o.value, o.text.trim()]); }")
                if opts:
                    pg.select_option('#lawCt', opts[0][0])
                    pg.click('#lawPane form[data-form="contact"] button[type="submit"]'); pg.wait_for_timeout(200)
                t = toast(pg)
                ok(opts and t.endswith('keeps in touch with Takayama now.') and opts[0][1].split()[0] in t, f'{tag} our contact is changed: {t!r} ({opts[:1]})')
                pg.click('#toastUndo'); pg.wait_for_timeout(250)
                ok(pg.evaluate(CARD) == card0, f'{tag} Undo puts our contact back')

                s0 = pg.evaluate(STAFF)
                pg.click('#lawPane [data-act="law-staff"]'); pg.wait_for_selector('#lawSN')
                pg.fill('#lawSN', 'Test Staffer')
                pg.click('#lawPane form[data-form="staff"] button[type="submit"]'); pg.wait_for_timeout(200)
                s1 = pg.evaluate(STAFF); t = toast(pg)
                ok('Test Staffer' in s1 and t.startswith('Saved Test as their staffer'), f'{tag} their staffer is saved: {t!r} {s1[:70]!r}')
                pg.click('#toastUndo'); pg.wait_for_timeout(250)
                ok(pg.evaluate(STAFF) == s0, f'{tag} Undo puts their staffer back')
                check(pg, errs, bad, tag, f'{me} after every edit', phone)

                # picks beside the list take each other's place, so Back still says "Back to Lawmakers"; a far pick stays in sight
                pg.evaluate(GO, '#/'); pg.evaluate(GO, '#/lawmakers')
                h0 = nav_click(pg, '#lawDirBody .law-card .law-cn a')   # a name in the Directory opens them, with the list beside
                links = [x for x in pg.evaluate(HREFS, '#lawList .law-rows .law-r') if x != h0]
                a = nav_click(pg, f'#lawList .law-rows .law-r[href="{links[0]}"]'); l1 = pg.evaluate(TXT, '#lawPane .backbar .back')
                b = nav_click(pg, f'#lawList .law-rows .law-r[href="{links[1]}"]'); l2 = pg.evaluate(TXT, '#lawPane .backbar .back')
                cur = pg.evaluate("() => { const r = document.querySelector('#lawList .law-r[aria-current]'); return r ? r.getAttribute('href') : null; }")
                r = nav_click(pg, '#lawPane .backbar .back')
                ok(a == links[0] and b == links[1] and l1 == l2 == 'Back to Lawmakers' and cur == links[1] and r == '#/lawmakers',
                   f"{tag} picks beside the list take each other's place: {l1!r} {l2!r} current {cur} back to {r}")
                pg.evaluate(GO, links[-1])
                ok(pg.evaluate(KEEP), f'{tag} a lawmaker far down the list stays in sight beside: {links[-1]}')

                pg.evaluate(GO, '#/more'); pg.evaluate(GO, '#/committees')
                hc = nav_click(pg, 'main .law-crows a[href="#/committee/HLT"]'); lc = pg.evaluate(TXT, 'main .backbar .back')
                hl = nav_click(pg, f'main .law-m a[href="{me}"]'); ll = pg.evaluate(TXT, 'main .backbar .back')
                ok(hc == '#/committee/HLT' and lc == 'Back to Committees' and hl == me and ll == 'Back to House Health', f'{tag} committee to member and Back: {hc} {lc!r} {hl} {ll!r}')
                check(pg, errs, bad, tag, f'{me} from House Health', phone)

                # search: lawmakers and committees open staff8's pages; an untracked bill opens its bill page; the old pages lead there
                pg.evaluate(GO, '#/search?q=takayama'); pg.wait_for_timeout(300)
                legs = pg.evaluate(HREFS, 'main a.sr-row[data-k="leg"]'); cms = pg.evaluate(HREFS, 'main a.sr-row[data-k="cmte"]')
                ok(me in legs and cms and all(h.startswith('#/committee/') for h in cms), f'{tag} search finds the lawmaker and his committee: {legs[:3]} {cms[:3]}')
                oth = []
                for q in ['tax', 'school', 'HB 1']:
                    pg.evaluate(GO, f'#/search?q={q}')
                    try: pg.wait_for_function("() => !document.querySelector('main [aria-busy=\"true\"]')", timeout=5000)
                    except Exception: pass
                    pg.wait_for_timeout(300); oth = pg.evaluate(HREFS, 'main a.sr-row[data-k="other"]')
                    if oth: break
                ok(oth and all(h.startswith('#/bill/') for h in oth), f'{tag} an untracked bill opens its bill page ({q}): {len(oth)} {oth[:2]}')
                check(pg, errs, bad, tag, f'#/search?q={q}', phone)
                pg.evaluate(GO, '#/search/committee/HLT'); pg.wait_for_timeout(400); r1 = pg.evaluate('() => location.hash')
                pg.evaluate(GO, '#/search/other/HB1999'); pg.wait_for_timeout(400); r2 = pg.evaluate('() => location.hash')
                ok(r1 == '#/committee/HLT' and r2.startswith('#/bill/') and '1999' in r2, f'{tag} the old search pages lead to the new ones: {r1} {r2}')
                del errs[:]; del bad[:]   # an untracked bill's page is the Bills builder's
                pg.evaluate(GO, '#/lawmakers')
                pg.fill('#findIn', 'takayama')
                try: pg.wait_for_selector('#findPanel a.sr-row[data-k="leg"]', timeout=5000)
                except Exception: pass
                bl = pg.evaluate(HREFS, '#findPanel a.sr-row[data-k="leg"]'); bc = pg.evaluate(HREFS, '#findPanel a.sr-row[data-k="cmte"]')
                ok(me in bl and all(h.startswith('#/committee/') for h in bc), f"{tag} the bar's suggestions open the lawmaker and committee pages: {bl[:2]} {bc[:2]}")
                pg.press('#findIn', 'Escape'); pg.wait_for_timeout(100)
                check(pg, errs, bad, tag, '#/lawmakers after the bar', phone)

            # ---- KV on a laptop (the reviewers' case, Keohokalole): Log a talk's bills (WALKF-2), a talk without a kind (WALKF-6), Mine 0 (WALKF-5)
            if who == 'KV' and w == 1440:
                pg.evaluate(GO, '#/lawmaker/187')
                nowb = sorted(set(pg.evaluate("() => [...document.querySelectorAll('#lawPane .law-now .bn')].map(e => e.innerText.trim())")))
                pg.click('#lawTalkBtn'); pg.wait_for_selector('#lawTalk'); ts = pg.evaluate(TALKSEL); alln = pg.evaluate(ALLN, '187')
                labels = [g[0] for g in ts['groups']]
                ok(labels == ['Now with them', 'Your bills with them', 'The team’s other bills with them'] and all(g[2] for g in ts['groups']) and ts['groups'][0][1] == len(nowb) and ts['n'] - 1 == alln
                   and (len(nowb) != 1 or ts['picked'] == nowb[0]), f"{tag} WALKF-2 Log a talk's bills in three groups by name, the one now with them picked: {ts} now {nowb} of {alln}")
                pg.fill('#lawTalkBody', TALK); pg.click('#lawTalkSave'); pg.wait_for_timeout(250)
                top = pg.evaluate("() => (document.querySelector('#lawPane .law-e .law-eh') || {}).innerText || ''")
                ok(top.startswith('Talk · You') and (len(nowb) != 1 or nowb[0] in top), f'{tag} WALKF-6 a talk saved without a kind reads Talk in the Log: {top!r}')
                pg.click('#toastUndo'); pg.wait_for_timeout(250)
                l0 = pg.evaluate(LEG0)
                pg.click('#lawPane button[data-view="everyone"]'); pg.wait_for_timeout(120)
                pg.evaluate(GO, f'#/lawmaker/{l0}'); z = pg.evaluate(N8_LEG); s0 = pg.evaluate(SW); bh = pg.evaluate(BHN); nl = pg.evaluate(TXT, '#lawPane .law-none') or ''
                pg.evaluate(GO, '#/lawmaker/187'); kept = pg.evaluate(SW)
                pg.click('#lawPane button[data-view="mine"]'); pg.wait_for_timeout(120)
                ok(l0 and z['mine'] == 0 and z['everyone'] > 0 and s0 == [True, 'true'] and bh == z['everyone'] and 'whole team' in nl and kept == [False, 'true'],
                   f'{tag} WALKF-5 Mine 0 opens on Everyone and says so ({l0}: {z} {s0} {bh} {nl!r}); a pick of Everyone is kept: {kept}')
                check(pg, errs, bad, tag, '#/lawmaker/187 after the talk checks', phone)
                # R-431 re-score L4: Log a talk starts on the bill the person came from (here a bill page; the ask's own case is in staff8_act.py),
                # ahead of the one bill now with them; a choice made in the form ("No bill" too) is kept when they come back
                pg.click('#lawTalkBtn'); pg.wait_for_selector('#lawTalk')
                opts = pg.evaluate("() => { const s = document.querySelector('#lawTalkBill'); return { picked: s.value, all: [...s.options].map(o => [o.value, o.text]) }; }")
                tgt = next((o for o in opts['all'] if o[0] and o[0] != opts['picked']), None)
                pg.click('#lawTalk [data-act="law-talk-x"]'); pg.wait_for_timeout(120)
                if tgt:
                    ref = pg.evaluate("async id => { const { S } = await import('/staff6/data.js'), m = await import('/staff6/model.js'); return m.billRef(S.bills.find(b => String(b.id) === id)); }", tgt[0])
                    pg.evaluate(GO, f'#/bill/{ref}'); pg.wait_for_timeout(150); pg.evaluate(GO, '#/lawmaker/187')
                    pg.click('#lawTalkBtn'); pg.wait_for_selector('#lawTalk'); came = pg.evaluate(TALKSEL)
                    pg.select_option('#lawTalkBill', ''); pg.fill('#lawTalkBody', 'A word with the chair.')
                    pg.evaluate(GO, f'#/bill/{ref}'); pg.wait_for_timeout(150); pg.evaluate(GO, '#/lawmaker/187'); pg.wait_for_selector('#lawTalk'); kept = pg.evaluate(TALKSEL)
                    ok(came['picked'] == tgt[1] and kept['picked'] == 'No bill', f"{tag} L4 Log a talk from #/bill/{ref} starts on it ({came['picked']!r}, the default was {opts['picked']!r}); 'No bill' picked is kept ({kept['picked']!r})")
                    pg.click('#lawTalk [data-act="law-talk-x"]'); pg.wait_for_timeout(120)
                else: ok(False, f'{tag} L4 no second bill with Keohokalole to come from ({opts})')
                check(pg, errs, bad, tag, '#/lawmaker/187 after the trail checks', phone)

            # ---- KR on a phone: the list is the page; a lawmaker opens full screen with Back and Close; the Directory's own find box
            if who == 'KR' and phone:
                me = f'#/lawmaker/{LEG}'
                pg.evaluate(GO, '#/'); pg.evaluate(GO, '#/more'); pg.evaluate(GO, '#/lawmakers')
                lb = pg.evaluate(TXT, 'main .backbar .back')
                hh = nav_click(pg, f'#lawGroups .law-r[href="{me}"]')
                h1 = pg.evaluate(H1); back = pg.evaluate(TXT, '#lawPane .backbar .back')
                ok(lb == 'Back to More' and hh == me and h1 == ['Gregg Takayama'] and back == 'Back to Lawmakers' and not pg.evaluate(VIS, '#lawList .law-r'),
                   f'{tag} a lawmaker opens full screen: list back {lb!r}, {hh} {h1} back {back!r}')
                hb = nav_click(pg, '#lawPane .backbar .back')
                ok(hb == '#/lawmakers' and pg.evaluate(VIS, '#lawGroups'), f'{tag} Back returns to the list: {hb}')
                nav_click(pg, f'#lawGroups .law-r[href="{me}"]')
                hx = nav_click(pg, '#lawPane .backbar .xbtn')
                ok(not hx.startswith('#/lawmaker/'), f'{tag} Close leaves the lawmaker: {hx}')
                pg.evaluate(GO, '#/lawmakers?view=directory')
                h1 = pg.evaluate(H1)
                pg.fill('#lawDirIn', 'takayama'); pg.wait_for_timeout(150)
                shown = pg.evaluate("() => [...document.querySelectorAll('#lawDirBody .law-dr')].filter(c => c.getBoundingClientRect().height > 0).length")
                dn = pg.evaluate(TXT, '#lawDirN') or ''
                ok(h1 == ['Directory'] and shown == 1 and dn.startswith('1 of'), f"{tag} the Directory's own find box: {h1} {shown} {dn!r}")
                pg.press('#lawDirIn', 'Escape'); pg.wait_for_timeout(100)
                pg.evaluate(GO, me)
                pg.click('#lawTalkBtn'); pg.wait_for_selector('#lawTalk')
                check(pg, errs, bad, tag, f'{me} with the talk form open', phone)
                if shoot:
                    pg.evaluate("() => document.querySelector('#lawTalk').scrollIntoView({ block: 'start' })"); pg.wait_for_timeout(100)
                    pg.screenshot(path=os.path.join(SHOTS, f'{w}-{who}-talk.png'))
                pg.click('#lawTalk [data-act="law-talk-x"]'); pg.wait_for_timeout(150)
                ok(not pg.evaluate(VIS, '#lawTalk') and pg.evaluate(VIS, '#lawTalkBtn'), f'{tag} Cancel closes the talk form')
                del errs[:]; del bad[:]
            ctx.close()
    br.close()

# ---- R-434 log-talk: from a bill, the chair's page opens with the form, the bill chosen; Cancel and Save hold; Back goes to the bill
FORM = """() => { const f = document.querySelector('#lawTalk'); if (!f) return null; const s = f.querySelector('#lawTalkBill'), r = f.getBoundingClientRect();
  return { bill: s.options[s.selectedIndex].text, top: Math.round(r.top), seen: r.top >= 0 && r.top < innerHeight / 2, focus: document.activeElement?.id || '', body: f.querySelector('#lawTalkBody').value }; }"""
def log_talk_flow():
    with sync_playwright() as p:
        br = p.chromium.launch()
        for w, hgt in [(1440, 900), (390, 844)]:
            phone = w < 900
            for ref, no in (('SB2175', 'SB 2175'), ('SB3234', 'SB 3234'), ('HB2121', 'HB 2121')):
                tag = f'R-434 {w}x{hgt} {ref}'
                pg = br.new_page(viewport={'width': w, 'height': hgt}); errs = []
                pg.on('pageerror', lambda e, errs=errs: errs.append(str(e)))
                pg.goto(f'{BASE}/staff8.html?demo=1&as=KV'); pg.wait_for_selector('html[data-ready]', timeout=60000)
                pg.evaluate(FONTS); pg.wait_for_timeout(200)
                def open_link():
                    pg.evaluate(GO, f'#/bill/{ref}'); pg.wait_for_selector('.bw-ch a[data-talk]')
                    h = pg.get_attribute('.bw-ch a[data-talk]', 'href'); nav_click(pg, '.bw-ch a[data-talk]'); return h
                try:
                    h = open_link(); f = pg.evaluate(FORM)
                    ok(bool(f) and no in f['bill'] and f['seen'] and (phone or f['focus'] == 'lawTalkBody'), f'{tag} the link opens the form, in view, with the bill chosen: {h} {f}')
                    pg.fill('#lawTalkBody', 'Words kept.'); pg.evaluate("() => { document.activeElement.blur(); window.__staff8.tick(); }"); pg.wait_for_timeout(100)
                    ok((pg.evaluate(FORM) or {}).get('body') == 'Words kept.', f"{tag} the minute's redraw keeps the words")
                    pg.click('#lawTalk [data-act="law-talk-x"]'); pg.wait_for_timeout(150); pg.evaluate('() => window.__staff8.draw({ soft: true })'); pg.wait_for_timeout(100)
                    ok(pg.evaluate(FORM) is None, f'{tag} Cancel closes it, and a redraw does not open it again')
                    nav_click(pg, '#lawPane .backbar .back')
                    ok(pg.evaluate('() => location.hash') == f'#/bill/{ref}', f'{tag} Back returns to the bill')
                    open_link(); f = pg.evaluate(FORM)
                    ok(bool(f) and no in f['bill'] and f['body'] == '', f'{tag} pressed again it opens again: {f}')
                    pg.fill('#lawTalkBody', TALK); pg.click('#lawTalkSave'); pg.wait_for_selector('#toastMsg', state='visible'); pg.wait_for_timeout(300)
                    seen = pg.evaluate("t => { const p = [...document.querySelectorAll('.law-notes .law-eb')].find(x => x.textContent === t); if (!p) return false; const r = p.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }", TALK)
                    pg.evaluate('() => window.__staff8.draw({ soft: true })'); pg.wait_for_timeout(100)
                    ok(toast(pg).startswith('Saved the talk with') and seen and pg.evaluate(FORM) is None, f'{tag} saved: the toast, the talk in the Log and in view, the form stays closed: {toast(pg)!r} {seen}')
                    nav_click(pg, '#lawPane .backbar .back')
                    ok(pg.evaluate('() => location.hash') == f'#/bill/{ref}', f'{tag} Back after Save returns to the bill')
                    open_link()
                    ok(pg.evaluate(FORM) is not None, f'{tag} after a save, the link opens the form again')
                    ok(pg.evaluate('() => document.documentElement.scrollWidth <= innerWidth') and not errs, f'{tag} no sideways scroll, no page error {errs[:2]}')
                except Exception as e:
                    ok(False, f'{tag}: the checks stopped: {str(e)[:220]}')
                pg.close()
        pg = br.new_page(viewport={'width': 1440, 'height': 900})
        pg.goto(f'{BASE}/staff8.html?demo=1&as=KV&off=log-talk#/lawmaker/{LEG}?talk=1'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(300)
        ok(pg.evaluate(FORM) is None and pg.evaluate(VIS, '#lawTalkBtn'), 'R-434 log-talk off: ?talk=1 opens no form')
        br.close()
log_talk_flow()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes)')
sys.exit(1 if bad_n else 0)
