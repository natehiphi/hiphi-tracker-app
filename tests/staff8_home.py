# staff8 Home (R-430 spec section 5): the Guide and the List, and '#/later', as six practice people at three sizes.
# Both Homes are checked against staff7's own homeModel and headline (the same ids in the same order, the same headline, the same
# later line), so the two Homes and staff7 never disagree. On every page: no page error, no console error, no outside request,
# no sideways scroll, one visible h1, at most one filled button in view, and at 390 wide 44px targets.
# The fix round (8 Dec): the Guide is the first card and compact rows; the headline counts only what is due within a day; the lede names
# the count past two; Waiting on others opens when something is needed within a day; nothing in This week repeats a card or a row.
# Fix round 2 (8 Dec): the headline counts steps only and the lede never repeats its count (H1); the rail's week is the Calendar's Mine
# week less what this screen already shows, a letter that waits on others says who has it (H2); no filed letter under Testimony due
# (H3); the team line says "your teammates' steps" (H4); Kris's card and four rows fit 1280x800 (H5); the time left is exact (H6).
# R-431 check L4: the Guide's Then rows with no clock show no time word (Nate's R-413 decision), never "No due date".
# R-431 (LINKS): nothing on Home links to staff7 or says it; every entry opens staff8's own place: Sort new bills #/sort, the team line
# #/team, the admins' lead changes #/team/changes, a public change #/public/change/<id> (a sent-back one #/public/bill/<no>), Waiting
# on others and Suggested rows their own pages (#/waiting/<id>, #/suggested/<id>, #/ask/<key>, #/public...), a new issue #/issue/<id>.
# R-431 fix round (WALKL-1, WALKA-1): Testimony due holds only letters the steps plan (a bill we only monitor, or with no position, has no
# write step, so it is never due: James's SB 17, Nate's HB 1878 and HB 1864 show as hearings only), and every "You write it" row has a
# matching open write step; checked against the data for every person, in the model and on the screen.
# R-431 final fix round (LETTER group): F7, a step whose team time has gone says "now" (Kevin's SB 3076: "Resubmit it now: the Capitol’s
# deadline is 2:00 PM, and it still needs approval and filing.", a coral "Now" card, and HB 1523 after Take it back a coral "Now" row), never
# a calm count of the time to spare; F2, Check your testimony is timed by its letter's deadline (Kris after a flip to Oppose: "59 min",
# never "9 hr"), the same as its own page; F5, James's at-risk sentence names the bill as the link to its ask, and that ask's Then row
# carries an amber "Stops Thu if not heard" tag (also on the List's row). At 1440x900 and 390x844, both Homes.
# R-431 re-score (HOME, section H): L1, an approved letter waits on whoever files it, in the rule's words, as the letter page and Team say it
# (Nate gives SB 3025 to James: "Waiting on Kris to file · due now, Capitol’s deadline 10:00 AM", never "Waiting on Nate to approve"); L2, a bill
# at risk is said only to whoever leads it or holds its ask, by the ask's own time (James gives his bills to Jess: his Home stops telling him to
# ask, hers says the time her ask's page says); L7, Nate's FIRST card for a public change says the deadline it sorts by, with the time left, in coral.
#   python3 tests/staff8_home.py [base] [--shots]     base defaults to http://127.0.0.1:8872 ; --shots also writes shots-r431/links/home-*.png
import sys, os
import re
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
SHOTS = '--shots' in sys.argv
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR', 'PT']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'shots-r431', 'links')

res = []
def ok(c, m):
    res.append(bool(c))
    print('PASS' if c else 'FAIL', m, flush=True)

FONTS = "Promise.all([document.fonts.load('600 28px Fraunces'), document.fonts.load('500 44px Fraunces'), document.fonts.load('400 17px \"Source Sans 3\"'), document.fonts.load('600 17px \"Source Sans 3\"'), document.fonts.load('700 17px \"Source Sans 3\"')])"
GO = """h => new Promise(done => { const fin = () => requestAnimationFrame(() => requestAnimationFrame(() => done(location.hash)));
  if ((location.hash || '#/') === h) { window.__staff8.draw(); fin(); } else { addEventListener('hashchange', fin, { once: true }); location.hash = h; } })"""
# what staff7 says Home holds, for the person shown
# (R-431 last pass: a held letter's File step is offered to nobody, parts.js isOffered, so staff7's model is asked with the steps Home offers)
WANT = """async () => { const H = await import('/staff7/home.js'), T = await import('/staff7/steps.js'), P = await import('/staff8/parts.js'), ctx = window.__staff8.ctx, m = H.homeModel(ctx.me, ctx.steps().filter(P.isOffered));
  const sort = m.todo.find(x => x.type === 'sort'), todo = m.todo.filter(x => x.type !== 'sort');   // Sort new bills is its own quiet line, not a card
  const el = document.createElement('p'); el.innerHTML = H.headline({ ...m, todo }).h1;
  // "N steps need you today." counts steps only, and only those due within a day (spec section 1; fix round 2, H1): never a hearing, a public change or the lead changes
  const nToday = todo.filter(x => x.type === 'step' && (T.pastDue(x.s) || (x.s.at != null && x.s.at - Date.now() < 864e5))).length, pubN = todo.filter(x => x.type === 'public').length;
  const h1 = el.textContent.replace(/(?:One step needs|\d+ steps need) you(?: today)?\.$/, nToday ? (nToday === 1 ? 'One step needs' : nToday + ' steps need') + ' you today.' : pubN ? (pubN === 1 ? 'One public change needs you.' : pubN + ' public changes need you.') : 'You’re on top of it.');
  // the Calendar's own week for this person's Mine view: the rail's This week holds the same hearings and open letters
  const C = await import('/staff8/calendar_model.js'), wm = C.weekModel(ctx, C.whoFrom('', ctx));
  return { sits: wm.sits.length, openLetters: wm.letters.filter(L => L.open).length, nToday, sort: sort ? sort.n : 0, ids: todo.map(x => x.type === 'step' ? x.s.id : x.type === 'hearing' ? 'h-' + x.hr.id : x.type === 'public' ? 'p-' + x.p.href : x.type), h1, laterN: m.later.length, waitSoon: m.waiting.some(w => w.at != null && new Date(w.at).getTime() - Date.now() < 864e5),
    later: m.later.length ? T.laterWords(m.later) : '', waiting: m.waiting.length, suggested: m.suggested.length, steps: ctx.steps().map(s => s.id),
    firstStep: (m.todo.find(x => x.type === 'step' && !x.s.href) || {}).s?.id || '', laterStep: (m.later.find(s => !s.href) || {}).id || '' }; }"""
CHECK = """() => { const main = document.querySelector('main'), seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const inView = e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  const inline = a => a.tagName === 'A' && getComputedStyle(a).display === 'inline';
  const txt = e => e ? e.innerText.replace(/\\u00a0/g, ' ').trim() : '';
  const cards = [...main.querySelectorAll('.home-cards > li')], c0 = cards[0] && cards[0].getBoundingClientRect(), h1 = [...main.querySelectorAll('h1')].filter(seen);
  return { side: document.documentElement.scrollWidth - innerWidth, h1: h1.map(txt), h1Top: h1[0] ? h1[0].getBoundingClientRect().top : -1,
    filled: [...document.querySelectorAll('.btn.filled')].filter(b => seen(b) && inView(b)).map(txt), allFilled: [...main.querySelectorAll('.btn.filled')].filter(seen).length,
    small: [...main.querySelectorAll('a, button, summary')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.tagName) + ' "' + txt(e).slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)),
    cards: cards.map(li => li.dataset.id), cardBtn: cards.map(li => { const b = li.querySelector('.acts .btn:not(.link)'); return b ? (b.classList.contains('filled') ? 'filled' : 'quiet') : 'none'; }),
    kick: cards.map(li => txt(li.querySelector('.kick'))), firstBottom: c0 ? c0.bottom : 0, vh: innerHeight,
    rows: [...main.querySelectorAll('[data-list="todo"] > li')].filter(seen).map(li => li.dataset.id),
    cur: [...main.querySelectorAll('.split-list [aria-current]')].map(a => a.getAttribute('href')),
    later: txt(main.querySelector('.home-later:not(.home-sort)')), laterN: main.querySelectorAll('.home-later:not(.home-sort)').length, sort: txt([...main.querySelectorAll('.home-sort a, .hl-sort a')].filter(seen)[0]), folds: [...main.querySelectorAll('details.sec.fold')].map(d => txt(d.querySelector('summary'))),
    waitRows: main.querySelectorAll('#homeWaiting .row, #hlWait + .home-rows .row').length, text: txt(main), split: !!main.querySelector('.split'),
    week: main.querySelectorAll('.wk .wk-l').length, team: txt(main.querySelector('.home-team')), laterRows: [...main.querySelectorAll('.hlt [data-id]')].map(li => li.dataset.id),
    lede: txt(main.querySelector('.lede')), ledeHref: (main.querySelector('.lede a') || { getAttribute: () => '' }).getAttribute('href') || '',
    thenBottom: Math.max(0, ...[...main.querySelectorAll('.home-then > li')].map(li => li.getBoundingClientRect().bottom)),
    wk: txt(main.querySelector('.wk')), wkFiled: main.querySelectorAll('.wk [data-state="filed"]').length,
    hear: (() => { const r = main.querySelectorAll('.wk .wk-row')[1]; if (!r) return [0, 0]; const more = /and (\d+) more on the calendar/.exec(r.innerText); return [r.querySelectorAll('a.wk-i').length, more ? +more[1] : 0]; })(),
    dueRows: [...main.querySelectorAll('.wk .wk-row:first-child a.wk-i')].map(a => [a.classList.contains('mine'), txt(a.querySelector('.wk-h'))]),
    waitOpen: !!(main.querySelector('#homeWaiting') || {}).open, waitHead: txt(main.querySelector('#homeWaiting summary')),
    dl: [...main.querySelectorAll('.wk-dl')].filter(seen).map(p => [p.classList.contains('other'), txt(p), getComputedStyle(p.querySelector('a')).color]),
    s7: [...main.querySelectorAll('a[href*="staff7"]')].map(a => txt(a).slice(0, 40)), words7: /staff7/i.test(main.innerText),
    sortHref: ([...main.querySelectorAll('.home-sort a, .hl-sort a')].filter(seen)[0] || { getAttribute: () => '' }).getAttribute('href') || '',
    teamHref: (main.querySelector('.home-team a') || { getAttribute: () => '' }).getAttribute('href') || '',
    goes: Object.fromEntries([...main.querySelectorAll('.home-cards > li[data-id]')].map(li => [li.dataset.id, (li.querySelector('.acts .btn:not(.link)') || li.querySelector('a')).getAttribute('href')])
      .concat([...main.querySelectorAll('[data-list="todo"] > li[data-id]')].map(li => [li.dataset.id, li.querySelector('a').getAttribute('href')]))),
    btns: [...main.querySelectorAll('.home-cards .acts .btn')].map(txt),
    thenW: [...main.querySelectorAll('.home-then .then-w')].map(e => [e.textContent.trim(), e.getAttribute('aria-hidden') === 'true']),
    rowHrefs: [...main.querySelectorAll('#homeWaiting a.row, #hlWait + .home-rows a.row, #homeSuggested a.row')].map(a => a.getAttribute('href')),
    twice: (() => { const a = new Set([...main.querySelectorAll('.home-cards .card-t a, .home-cards .acts a:not(.link), [data-list="todo"] a, #homeWaiting[open] a.row, #hlWait + .home-rows a.row')].filter(seen).map(x => x.getAttribute('href'))); return [...main.querySelectorAll('.wk a.wk-i')].filter(seen).map(x => x.getAttribute('href')).filter(h => a.has(h)); })() }; }"""

# R-431 fix round (WALKL-1, WALKA-1): the rule is written here on its own, from the steps (staff6/today.js build: no write step for a bill
# whose position is Monitor or not set, and its draft counts only once it was sent or sent back), not read from staff8's code
WEEKRULE = """async () => { const ctx = window.__staff8.ctx, { S } = await import('/staff6/data.js'), { draftFor } = await import('/staff7/bill_words.js'), T = await import('/staff8/today.js');
  const steps = ctx.steps(), probs = [], takes = b => !!b && !!b.position && b.position !== 'monitor';
  const sent = (b, h) => { const d = h ? draftFor(h, b) : null; return !!d && (d.status === 'filed' || !!d.submitted_at || !!d.review_note); };
  const writes = (bid, hid) => steps.some(s => (s.kind === 'write' || s.kind === 'resubmit') && s.bill && s.bill.id === bid && s.hearing && String(s.hearing.id) === String(hid));
  const hear = id => (S.hearings || []).find(x => String(x.id) === String(id));
  for (const r of T.weekOf(ctx).due) { const [bid, hid] = r.k.split('|');
    if (!takes(r.bill) && !sent(r.bill, hear(hid))) probs.push(`due with no testimony planned: ${r.bill.bill_number} (${r.bill.position || 'no position'})`);
    if (/you write it/i.test(r.who) && !writes(bid, hid)) probs.push(`"${r.who}" with no write step: ${r.bill.bill_number}`); }
  const rows = [...document.querySelectorAll('main .wk .wk-row:first-child a.wk-i')];
  for (const a of rows) { const href = a.getAttribute('href'), m1 = /^#\\/letter\\/([^/]+)\\/([^/?]+)/.exec(href), m2 = /^#\\/do\\/(.+)$/.exec(href); let bid = '', hid = '';
    if (m1) { bid = decodeURIComponent(m1[1]); hid = decodeURIComponent(m1[2]); } else if (m2) { const s = steps.find(x => x.id === decodeURIComponent(m2[1])); bid = s && s.bill ? s.bill.id : ''; hid = s && s.hearing ? s.hearing.id : ''; }
    const b = (S.bills || []).find(x => x.id === bid);
    if (b && !takes(b) && !sent(b, hear(hid))) probs.push(`on screen, due with no testimony planned: ${b.bill_number}`);
    if (/You write it/.test(a.innerText) && !writes(bid, hid)) probs.push(`on screen, "You write it" with no write step: ${b ? b.bill_number : href}`); }
  const txt = e => e ? e.innerText.replace(/\\u00a0/g, ' ') : '';
  return { probs, n: rows.length, due: txt(document.querySelector('main .wk .wk-row:first-child')), hear: txt(document.querySelectorAll('main .wk .wk-row')[1]) }; }"""
# the Monitor bills each person's week holds, as hearings only (WALKL-1: James's SB 17; WALKA-1: Nate's HB 1878 and HB 1864)
MONITOR = {'JM': ['SB 17'], 'NT': ['HB 1878', 'HB 1864']}

def gold_of(pg):
    return pg.evaluate("() => { const e = document.createElement('i'); e.style.color = 'var(--gold)'; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; }")

def basics(c, errs, bad, phone):
    probs = []
    if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
    if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
    if c['side'] > 0: probs.append(f"sideways scroll by {c['side']}px")
    if len(c['h1']) != 1: probs.append(f"{len(c['h1'])} visible h1 {c['h1']}")
    if len(c['filled']) > 1: probs.append(f"{len(c['filled'])} filled buttons in view {c['filled']}")
    if phone and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
    if 'vape' in c['text'].lower() or 'vaping' in c['text'].lower(): probs.append('says "vape"')
    if c['s7'] or c['words7']: probs.append(f"links to staff7 or names it {c['s7'][:3]}")   # R-431: nothing in staff8 links to staff7
    del errs[:]; del bad[:]
    return probs

with sync_playwright() as p:
    br = p.chromium.launch()
    for w, hgt in SIZES:
        phone = w < 900
        for who in PEOPLE:
            for var in ['guide', 'list']:
                tag = f'{w}x{hgt} {who} {var}'
                ctx = br.new_context(viewport={'width': w, 'height': hgt}); errs = []; bad = []
                def block(route, bad=bad):
                    u = route.request.url
                    if 'fonts.g' in u: return route.continue_()
                    bad.append(u); route.abort()
                ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], block)
                pg = ctx.new_page()
                pg.on('pageerror', lambda e, errs=errs: errs.append('page error: ' + str(e)))
                pg.on('console', lambda m, errs=errs: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_FAILED' not in m.text else None)
                pg.goto(f'{BASE}/staff8.html?demo=1&as={who}&home={var}')
                try: pg.wait_for_selector('html[data-ready]', timeout=60000)
                except Exception as e:
                    ok(False, f'{tag}: the app did not start ({str(e)[:80]}) {errs[:2]}'); ctx.close(); continue
                pg.evaluate(FONTS); pg.wait_for_timeout(300)
                # the sort queue is read after the first draw; Home draws again when it lands
                try: pg.wait_for_function("async () => { const Q = (await import('/staff7/sort_data.js')).Q; return !Object.values(Q).some(s => s && s.loading); }", timeout=15000)
                except Exception: pass
                pg.wait_for_timeout(250)
                want = pg.evaluate(WANT); c = pg.evaluate(CHECK); n = len(want['ids'])
                probs = basics(c, errs, bad, phone)
                ok(not probs, f'{tag} #/ basics' + (': ' + ' ;; '.join(probs) if probs else ''))
                wr = pg.evaluate(WEEKRULE)
                ok(not wr['probs'], f"{tag} WALKL-1/WALKA-1: Testimony due holds only planned letters, and every 'You write it' has an open write step ({wr['n']} rows){': ' + '; '.join(wr['probs'][:3]) if wr['probs'] else ''}")
                for no in MONITOR.get(who, []):
                    ok(no not in wr['due'], f"{tag} WALKL-1/WALKA-1: {no}, a bill we only monitor, is not under Testimony due")
                if who == 'JM': ok('SB 17' in wr['hear'], f"{tag} WALKL-1: SB 17's hearing still shows under Hearings [{wr['hear'][:80]}]")
                ok(c['h1'] == [want['h1']], f"{tag} the headline is staff7's [{want['h1']}]" + ('' if c['h1'] == [want['h1']] else f" but shows {c['h1']}"))
                if var == 'guide':
                    shown = c['cards'] + c['rows']
                    ok(shown == want['ids'] and c['cards'] == want['ids'][:1], f"{tag} the first To do entry is a card and the rest are rows under Then, in homeModel's order ({n})" + ('' if shown == want['ids'] and c['cards'] == want['ids'][:1] else f": cards {c['cards']} rows {c['rows']} vs {want['ids']}"))
                    ok(not c['split'] and c['week'] == 2 and 'Team:' not in c['team'] and 'late or due within a day' in c['team'], f"{tag} the rail has This week (two rows) and the team line [{c['team']}]")
                    # R-431 check L4: a row with no clock (a follow-up, a new issue, a public change, the lead changes) shows no time word, as Nate
                    # decided for Home's rows (R-413) and as the List does; its empty slot is hidden from screen readers
                    words = [t for t, _ in c['thenW']]
                    ok(not any(t in ('No due date', 'In staff7') for t in words) and all(hid for t, hid in c['thenW'] if not t), f"{tag} L4: Then rows with no clock show no time word ({sum(1 for t in words if not t)} of {len(words)}: {sorted(set(words))[:5]})")
                    ok(c['waitOpen'] == bool(want['waitSoon']) and (not want['waitSoon'] or 'needed' in c['waitHead']), f"{tag} Waiting on others is {'open, with the soonest need on its heading' if want['waitSoon'] else 'folded'} [{c['waitHead']}]")
                    if who == 'KR' and not phone:   # 1440x900, and 1280x800 by spacing alone (fix round 2, H5)
                        # Kris leads the bills without a coalition since R-441 and has six entries: the sixth may stand at the edge of the screen
                        last = 60 if len(shown) > 5 else 0
                        ok(c['h1Top'] >= 0 and 0 < c['thenBottom'] - last <= c['vh'], f"{tag} the headline, the first card and the rows are in the first screen{', but for the sixth' if last else ''} (rows end at {round(c['thenBottom'])} of {c['vh']})")
                    # H2: one rule for "my bills": the hearings shown, "and N more" and the hearing already a card or row here add up to the Calendar's count
                    onScreen = len([i for i in want['ids'] if i.startswith('h-')])
                    ok(c['hear'][0] + c['hear'][1] + onScreen == want['sits'], f"{tag} the rail's hearings ({c['hear'][0]} shown, {c['hear'][1]} more, {onScreen} on this screen) add up to the Calendar's {want['sits']}")
                    ok(all(bool(holder) != mine for mine, holder in c['dueRows']), f"{tag} a letter with no step of mine on it says who has it, in the Calendar's words {[h for _, h in c['dueRows'] if h][:3]}")
                    if who == 'KR':
                        ok('With Jaylen or Jess' in c['wk'] and 'HB 1523' in c['wk'].split('Hearings')[-1], f"{tag} Kris's waiting letters name Jaylen or Jess, and Tuesday's HB 1523 hearing is listed")
                        ok('6 hr 59 min' in c['text'] and '6 hours' not in c['text'], f'{tag} the time left is exact (6 hr 59 min, H6)')
                    # H6 for Kevin, since R-431 F7: his own time for SB 3076 has gone, so it is said as now with the Capitol's deadline, never a rounded "4 hours"
                    if who == 'KV': ok('Resubmit it now: the Capitol’s deadline is 2:00 PM' in c['text'] and '4 hours' not in c['text'], f'{tag} the time is said as now with the deadline, never rounded (H6, F7)')
                    if not want['openLetters']: ok('No testimony is due on your bills this week.' in c['wk'], f'{tag} with no open letter, Testimony due says so')
                    ok('Nothing else is due on your bills this week.' not in c['wk'] or not c['dueRows'], f'{tag} Testimony due never says nothing else is due over rows that wait')
                    if who == 'KV':
                        ok('needed by tomorrow 7:00 PM' in c['text'] and 'Wed 9:30 AM' not in c['text'], f'{tag} a teammate\'s letter shows at the team\'s time never the Capitol\'s, and once on the screen')
                    exp_folds = (1 if want['waiting'] else 0) + (1 if want['suggested'] else 0)
                    ok(len(c['folds']) == exp_folds and c['waitRows'] == want['waiting'], f"{tag} Waiting on others ({want['waiting']}) and Suggested ({want['suggested']}) are folded sections {c['folds']}")
                else:
                    shown = c['cards'] + c['rows'] if phone else c['rows']
                    ok(shown == want['ids'] and c['cards'] == want['ids'][:1], f"{tag} the list holds every To do entry in homeModel's order ({n}) and the overview only the first card" + ('' if shown == want['ids'] and c['cards'] == want['ids'][:1] else f": cards {c['cards']} rows {c['rows']} vs {want['ids']}"))
                    ok(c['split'] == (not phone) and (phone or c['cur'] == ['#/']) and c['week'] == 2 and 'Team:' not in c['team'] and 'late or due within a day' in c['team'], f"{tag} the split is {'off on a phone' if phone else 'on and Overview is marked'}; This week and the team line show")
                    ok(c['waitRows'] == want['waiting'], f"{tag} Waiting on others has {want['waiting']} rows")
                good = c['cardBtn'][:1] in ([], ['filled']) and all(b == 'quiet' for b in c['cardBtn'][1:]) and c['allFilled'] <= 1
                ok(good, f"{tag} only the first card's button is filled {c['cardBtn']}")
                ok(not n or (c['kick'] and c['kick'][0].lower().startswith('first ·')), f"{tag} the first card says First" + (f" {c['kick'][:1]}" if n else ' (a quiet day: no card)'))
                ok((f"Sort {want['sort']} new bill" in c['sort']) if want['sort'] else not c['sort'], f"{tag} Sort new bills shows for a person who sorts [{c['sort'] or 'none'}]")
                # H1: a headline that holds the count ("N steps need you today.") is never followed by a second count of the same things;
                # a headline with no count (late, on top of it) and more than two things: the lede names the count
                counted = bool(re.search(r'(One step needs|\d+ steps need) you today\.$', c['h1'][0] if c['h1'] else ''))
                if counted: ok(not re.match(r'^(One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Eleven|Twelve|\d+) (things?|letters?) ', c['lede']) and 'things today' not in c['lede'] and re.match(r'^(It is|One is|The first is|(Send it for approval|Resubmit it|Approve it|Give it the second look|File it) now:) ', c['lede']), f"{tag} under a counted headline the lede says only when, then what else waits [{c['lede'][:90]}]")
                elif n > 2: ok(re.match(r'^(Three|Four|Five|Six|Seven|Eight|Nine|Ten|Eleven|Twelve|\d+) (things today|letters wait|things wait)', c['lede']), f"{tag} the lede names the count [{c['lede'][:70]}]")
                ok(c['wkFiled'] == 0, f'{tag} no filed letter under Testimony due (H3)')
                ok('your teammates’ steps' in c['team'] and 'the team’s steps' not in c['team'], f"{tag} the team line says whose steps it counts (H4) [{c['team'][:60]}]")
                ok(not c['twice'], f"{tag} This week repeats no card or row of this screen {c['twice']}")
                ok(all((other == ('none of your bills' in t)) and (other != (col == gold_of(pg))) for other, t, col in c['dl']), f"{tag} a deadline is gold only when it touches one of my bills {c['dl']}")
                if want['sort']: ok(c['sortHref'] == '#/sort' and 'staff7' not in c['sort'], f"{tag} the Sort line opens staff8's Sort new bills [{c['sort']} -> {c['sortHref']}]")
                # R-431: every entry opens staff8's own place, by kind
                wrong = {k: v for k, v in c['goes'].items() if not (v == '#/team/changes' if k == 'leads' else re.match(r'^#/public/(change|bill)/', v or '') if k.startswith('p-') else re.match(r'^#/(issue/|do/|calendar/hearing/)', v or ''))}
                ok(c['goes'] and not wrong if n else not c['goes'], f"{tag} each To do entry opens staff8's own place ({len(c['goes'])}){': ' + str(wrong) if wrong else ''}")
                ok(c['teamHref'] == '#/team', f"{tag} the team line opens Team [{c['teamHref']}]")
                ok(all(re.match(r'^#/(letter|waiting|suggested|ask|public|issue)(/|$|\?)', h or '') for h in c['rowHrefs']), f"{tag} Waiting on others and Suggested rows open staff8's pages {sorted(set(h.split('/')[1] for h in c['rowHrefs'] if h))}")
                ok(not any('staff7' in b or b == 'Open the step' for b in c['btns']), f"{tag} every card's button says what it does {c['btns'][:4]}")
                if var == 'list' and who == 'KR' and not phone: ok('Late · until' in c['text'], f'{tag} a late row says until when')
                one_later = not n and want['laterN'] == 1 and c['ledeHref']
                if not n and want['laterN']: ok(c['ledeHref'].startswith('#/'), f"{tag} a quiet day's sentence is the link to my next step [{c['ledeHref']}]")
                if one_later: ok(c['laterN'] == 0, f'{tag} the later line is not drawn when it would only repeat that sentence')
                else: ok((want['later'] in c['later'] and c['laterN'] == 1) if want['later'] else c['laterN'] == 0, f"{tag} the later line is staff7's [{want['later'] or 'none'}]" + ('' if (want['later'] in c['later']) else f" but shows [{c['later']}]"))
                if not n: ok('Nothing needs you today.' in c['h1'][0] and not c['cards'], f'{tag} a quiet day is one line and no card')
                if (w, hgt) == (1280, 800) and n:
                    ok(c['h1Top'] >= 0 and c['firstBottom'] <= c['vh'], f"{tag} the greeting and the whole first card are in view without scrolling (card ends at {round(c['firstBottom'])} of {c['vh']})")
                if SHOTS and who in ('KR', 'JM', 'MR', 'NT') and (w, hgt) != (1280, 800):
                    os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, f'home-{var}-{who}-{w}.png'), full_page=True)
                # the list marks what the right shows
                if var == 'list' and not phone and want['firstStep']:
                    h = '#/do/' + pg.evaluate('encodeURIComponent', want['firstStep']); pg.evaluate(GO, h); c2 = pg.evaluate(CHECK)
                    ok(c2['cur'] == [h] and c2['split'], f"{tag} a picked step is marked in the list" + ('' if c2['cur'] == [h] else f": {c2['cur']}"))
                    del errs[:]; del bad[:]
                if var == 'list' and not phone and want['laterStep']:
                    pg.evaluate(GO, '#/do/' + pg.evaluate('encodeURIComponent', want['laterStep'])); c2 = pg.evaluate(CHECK)
                    ok(c2['cur'] == ['#/later'], f"{tag} an open later step lights the later line" + ('' if c2['cur'] == ['#/later'] else f": {c2['cur']}"))
                    del errs[:]; del bad[:]
                # '#/later': every open step, each once
                pg.evaluate(GO, '#/later'); c = pg.evaluate(CHECK); probs = basics(c, errs, bad, phone)
                ok(not probs, f'{tag} #/later basics' + (': ' + ' ;; '.join(probs) if probs else ''))
                # beside the List's list the urgent steps are the rows on the left; the page holds the rest
                all_rows = c['laterRows'] + ([i for i in want['ids'] if i in want['steps']] if var == 'list' and not phone else [])
                ok(sorted(all_rows) == sorted(want['steps']), f"{tag} #/later lists every open step once ({len(want['steps'])})" + ('' if sorted(all_rows) == sorted(want['steps']) else f": {len(all_rows)} rows"))
                if SHOTS and who == 'KR' and var == 'guide' and (w, hgt) != (1280, 800):
                    os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, f'home-later-{who}-{w}.png'), full_page=True)
                ctx.close()
    # ================= R-431 final fix round (LETTER group): F7, F2, F5 =================
    HF = """() => { const m = document.querySelector('main'), seen = e => !!e && e.getBoundingClientRect().width > 0;
      const first = m.querySelector('.home-cards > li'), clk = first && first.querySelector('.clock');
      return { lede: (m.querySelector('.lede') || {}).innerText || '', links: [...m.querySelectorAll('.lede a')].map(a => [a.innerText.trim(), a.getAttribute('href')]),
        clock: clk ? clk.innerText.replace(/\\n+/g, ' | ') : '', clockHot: !!clk && clk.classList.contains('hot'), firstId: first ? first.dataset.id : '',
        rows: [...m.querySelectorAll('[data-list="todo"] > li')].filter(seen).map(li => ({ id: li.dataset.id, text: li.innerText.replace(/\\n+/g, ' | '), hot: !!li.querySelector('.hot'), time: ((li.querySelector('.then-w, .row-r') || {}).innerText || '').trim(),
          tag: (li.querySelector('.home-tag') || {}).innerText || '', tagOut: (() => { const t = li.querySelector('.home-tag'); if (!t) return 0; const r = t.getBoundingClientRect(), a = li.getBoundingClientRect(); return Math.max(0, Math.round(r.right - a.right)); })() })),
        side: document.documentElement.scrollWidth - innerWidth }; }"""
    SEEDF = """async to => { const d6 = await import('/staff6/data.js'), ck = await import('/staff7/do_check.js'), x = window.__staff8.ctx, S = d6.S;
      for (const b of S.bills) {
        if (!(S.drafts?.[b.id] || []).some(d => d.status === 'approved') || !['support', 'strongly_support'].includes(b.position)) continue;
        const prev = b.position, held = (await d6.DB.updateBill(b.id, { position: to })) || [];
        if (held.includes('position')) continue;
        ck.noteChange(b, prev, to); x.refresh();
        const s = x.steps().find(s => s.kind === 'check' && s.bill.id === b.id);
        if (s && new Date(s.due) - Date.now() < 864e5) return { id: s.id, due: new Date(s.due).getTime() };      // one due within a day: that is what counts down
        await d6.DB.updateBill(b.id, { position: prev }); ck.dropChange(b); x.refresh();
      } return null; }"""
    def openF(who, w, hgt, var):
        ctx = br.new_context(viewport={'width': w, 'height': hgt}); errs = []; bad = []
        def block(route, bad=bad):
            u = route.request.url
            if 'fonts.g' in u: return route.continue_()
            bad.append(u); route.abort()
        ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], block)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e, errs=errs: errs.append('page error: ' + str(e)))
        pg.on('console', lambda m, errs=errs: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_FAILED' not in m.text else None)
        pg.goto(f'{BASE}/staff8.html?demo=1&as={who}&home={var}'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.evaluate(FONTS); pg.wait_for_timeout(300)
        return ctx, pg, errs, bad
    for w, hgt in [(1440, 900), (390, 844)]:
        for var in ['guide', 'list']:
            tag = f'F {w} {var}'
            # F7: Kevin's SB 3076 resubmit, his own time gone (staff6 actBy 'now'); then HB 1523 after Take it back
            ctx, pg, errs, bad = openF('KV', w, hgt, var); c = pg.evaluate(HF)
            ok(c['lede'].startswith('Resubmit it now: the Capitol’s deadline is 2:00 PM') and 'and it still needs approval and filing.' in c['lede'] and 'due at' not in c['lede'].split('.')[0],
               f"{tag} F7 KV: the sentence says to resubmit now, in staff7's deadline words [{c['lede'][:110]}]")
            ok(c['firstId'].startswith('t-SB3076') and c['clockHot'] and c['clock'].startswith('Now') and 'The Capitol’s deadline is today 2:00 PM' in c['clock'] and 'left' not in c['clock'],
               f"{tag} F7 KV: the first card is coral Now with the Capitol's deadline, no calm time left [{c['clock']}]")
            ids = pg.evaluate("""() => { const S = window.__staff8.ctx.S, b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'HB1523'), d = (S.drafts[b.id] || []).find(x => x.status === 'review'); return '#/letter/' + b.id + '/' + d.hearing_id; }""")
            pg.evaluate(GO, ids); pg.locator('main .lt [data-act="take-back"]:visible').first.click()
            pg.wait_for_function("() => document.querySelector('main .lt')?.dataset.stage === '2'", timeout=8000); pg.wait_for_timeout(150)
            pg.evaluate(GO, '#/'); pg.wait_for_timeout(150); c = pg.evaluate(HF)
            r = [x for x in c['rows'] if 'HB 1523' in x['text']]
            ok(r and r[0]['hot'] and r[0]['time'] == 'Now', f"{tag} F7 KV after Take it back: HB 1523's row is a coral Now, not a calm 5 hr 59 min [{(r[0]['time'] + ' / ' + r[0]['text'][:60]) if r else 'no row'}]")
            # (R-431 last pass: one short, true sentence in the rule's short words, parts.js stepWhen)
            ok(c['lede'].startswith('One is due now, Capitol’s deadline 2:00 PM. The other is due now, Capitol’s deadline 3:00 PM.'), f"{tag} F7 KV after Take it back: both are due now, each with its deadline [{c['lede'][:120]}]")
            pg.evaluate(GO, '#/later'); pg.wait_for_timeout(120)
            yl = pg.evaluate("() => [...document.querySelectorAll('main .hlt [data-id], main .hl-list [data-list=\"todo\"] > li[data-id]')].filter(li => /SB 3076|HB 1523/.test(li.innerText)).map(li => [li.innerText.replace(/\\n+/g, ' | '), !!li.querySelector('.row.hot')])")
            ok(len(yl) == 2 and all(x[0].endswith('| Now') and x[1] for x in yl), f"{tag} F7 KV Your steps: both say Now, in coral, as Home's rows {yl}")
            ok(not errs and not bad and c['side'] <= 0, f'{tag} F7 KV: no errors, no outside request, no sideways scroll {errs[:2]} {bad[:2]}')
            if SHOTS and var == 'guide': os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, f'home-F7-KV-{w}.png'), full_page=True)
            ctx.close()
            # F2: Kris flips an approved letter's bill to Oppose; its Check your testimony is timed by the letter's deadline, as its own page is
            ctx, pg, errs, bad = openF('KR', w, hgt, var)
            ck = pg.evaluate(SEEDF, 'oppose')
            if not ck: ok(False, f'{tag} F2 KR: could not seed a Check your testimony step')
            else:
                pg.evaluate(GO, '#/'); pg.wait_for_timeout(150); c = pg.evaluate(HF)
                left = pg.evaluate("t => { const a = Math.abs(t - Date.now()), h = Math.floor(a / 36e5), m = Math.floor((a % 36e5) / 6e4); return h ? h + ' hr' + (m ? ' ' + m + ' min' : '') : m + ' min'; }", ck['due'])
                r = [x for x in c['rows'] if x['id'] == ck['id']] or ([{'text': c['clock'], 'time': c['clock'].split(' | ')[0], 'hot': c['clockHot']}] if c['firstId'] == ck['id'] else [])
                ok(r and r[0]['time'] == left and r[0]['hot'] and '9 hr' not in r[0]['text'], f"{tag} F2 KR: the check's row counts down to its letter's deadline, {left} in coral [{(r[0]['time'] + ' / ' + r[0]['text'][:50]) if r else 'no row'}]")
                ok('9 hr' not in c['lede'], f"{tag} F2 KR: the sentence never says 9 hr [{c['lede'][:110]}]")
                pg.evaluate(GO, '#/do/' + pg.evaluate('encodeURIComponent', ck['id'])); pg.wait_for_timeout(150)
                due = pg.evaluate("() => (document.querySelector('main .act-h .due, main .due') || {}).innerText || ''")
                ok(f'{left} left' in due, f"{tag} F2 KR: the check page says the same time left [{due.replace(chr(10), ' | ')}]")
            ok(not errs and not bad, f'{tag} F2 KR: no errors {errs[:2]}'); ctx.close()
            # F5: James's bill at risk: the sentence's bill name links to the ask; the ask's row carries the amber tag in words
            ctx, pg, errs, bad = openF('JM', w, hgt, var); c = pg.evaluate(HF)
            ask = pg.evaluate("() => { const x = window.__staff8.ctx.steps().find(s => s.kind === 'ask' && /SB 11\\b/.test(s.no)); return x ? x.id : ''; }")
            ok(c['links'] and c['links'][0][0] == 'Wildfire hazard map and brush clearing · SB 11' and c['links'][0][1] == '#/do/' + ask, f"{tag} F5 JM: the at-risk sentence's bill name is the link to its ask {c['links']}")
            r = [x for x in c['rows'] if x['id'] == ask]
            ok(r and r[0]['tag'] == 'Stops Thu if not heard' and r[0]['tagOut'] == 0, f"{tag} F5 JM: the ask's row carries the amber tag, inside the row [{r[0]['tag'] if r else 'no row'}]")
            if r:
                col = pg.evaluate("() => getComputedStyle(document.querySelector('main .home-tag')).color"); ok(col == gold_of(pg), f'{tag} F5 JM: the tag is amber ({col})')
            if c['links']:
                pg.click('main .lede a'); pg.wait_for_function(f"() => location.hash === {('#/do/' + ask)!r}", timeout=8000)
                ok(pg.evaluate('location.hash') == '#/do/' + ask, f'{tag} F5 JM: the link opens the ask')
            ok(not errs and not bad and c['side'] <= 0, f'{tag} F5 JM: no errors, no sideways scroll {errs[:2]}')
            if SHOTS and var == 'guide': os.makedirs(OUT, exist_ok=True); pg.goto(f'{BASE}/staff8.html?demo=1&as=JM&home=guide'); pg.wait_for_selector('html[data-ready]'); pg.evaluate(FONTS); pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, f'home-F5-JM-{w}.png'), full_page=True)
            ctx.close()
    # ================= G. R-431 last pass (HOME): ONE rule for a step's state, time and words (parts.js isOffered, heldOf, stepWhen) =================
    # Kris opposes SB 3025 (its approved letter is held), then Nate gives the lead to James. A held letter's File step is offered to nobody: Kris's
    # Home and Your steps list her Check your testimony (59 min, coral) and never File testimony; once James checks it she has neither, and her
    # headline and sentence count neither; James's FIRST card is the check and his Waiting on others leaves the letter out (X4); a waiting row
    # that names the held letter says "Waiting on James to check it". The rail's This week wears the bill page's chip and heldOf's line.
    G_HOME = """() => { const m = document.querySelector('main'), t = e => e ? e.textContent.replace(/\\s+/g, ' ').trim() : '';
      const ids = [...new Set([...m.querySelectorAll('.home-cards > li[data-id], [data-list="todo"] > li[data-id]')].map(li => li.dataset.id))];
      return { ids, h1: t(m.querySelector('h1')), lede: t(m.querySelector('.lede')), first: m.querySelector('.home-cards > li')?.dataset.id || '', text: m.innerText,
        rows: [...m.querySelectorAll('[data-list="todo"] > li, .home-cards > li')].map(li => [li.dataset.id, ((li.querySelector('.then-w, .row-r, .clock b') || {}).textContent || '').trim(), !!li.querySelector('.hot')]),
        wait: [...m.querySelectorAll('#homeWaiting .row, #hlWait + .home-rows .row')].map(t), week: t(m.querySelector('.wk')),
        side: document.documentElement.scrollWidth - innerWidth }; }"""
    # Your steps, and beside it on a laptop's List Home the list's own rows (that page then holds only the steps the list does not)
    G_LATER = "() => [...document.querySelectorAll('main .hlt [data-id], main .hl-list [data-list=\"todo\"] > li[data-id]')].map(li => [li.dataset.id, li.innerText.replace(/\\n+/g, ' | ')])"
    G_SB = """() => { const x = window.__staff8.ctx, S = x.S, b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'SB3025'), d = (S.drafts[b.id] || []).find(x => x.status === 'approved');
      return { file: 't-SB3025-' + d.hearing_id, ck: 'ck-SB3025-' + d.hearing_id }; }"""
    def g_home(pg, T, who, var):
        pg.evaluate(GO, '#/'); pg.wait_for_timeout(150); c = pg.evaluate(G_HOME); want = pg.evaluate(WANT)
        ok(c['ids'] == [i for i in want['ids'] if i in c['ids']] and not [i for i in want['ids'] if i not in c['ids'] and not i.startswith('h-')] and c['side'] <= 0,
           f"{T} {who} {var}: Home holds staff7's model asked with the steps it offers ({c['ids']} / {want['ids']})")
        return c
    # the team line counts the rows Team lists under "Late or due within a day" (today.js teamLateRows, the rows of team.js teamRows): after a hold
    # the held File step is left out and its checker's Check your testimony counted instead (Home said 6 for James where Team listed 5, 3 for Kris
    # where it listed 4)
    G_TEAMN = "() => { const t = (document.querySelector('.home-team') || {}).textContent || ''; const m = t.match(/^\\s*(\\d+) of your teammates/); return m ? +m[1] : (t ? 0 : -1); }"
    G_TEAMLIST = "() => { const t = (document.querySelector('#teamLateH') || {}).textContent || ''; const m = t.match(/(\\d+)\\s*$/); return t ? (m ? +m[1] : 0) : -1; }"
    def g_team(pg, T, who):
        pg.evaluate(GO, '#/'); pg.wait_for_timeout(150); hn = pg.evaluate(G_TEAMN)
        pg.evaluate(GO, '#/team'); pg.wait_for_selector('#teamLateH', timeout=15000); pg.wait_for_timeout(150); tn = pg.evaluate(G_TEAMLIST)
        pg.evaluate(GO, '#/'); pg.wait_for_timeout(150)
        ok(hn >= 0 and hn == tn, f"{T} {who}: Home's team line counts what Team lists under Late or due within a day (Home {hn} / Team {tn})")
    # X4's other half, which no practice person reaches (only the checker had the held letter in Waiting on others): today.js waitRow, asked
    # with SB 3025's held letter for four people, says "Waiting on <checker> to check it · needed in …" to all but the checker, who has it as
    # their own Check your testimony
    G_WAIT = """async () => { const t = await import('/staff8/today.js'), x = window.__staff8.ctx, S = x.S;
      const b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'SB3025'), d = (S.drafts[b.id] || []).find(d => d.status === 'approved');
      const h = (S.hearings || []).find(h => h.id === d.hearing_id), by = f => (S.advocates || []).find(a => (a.full_name || '').startsWith(f));
      const w = { id: 'w-unit', kind: 'letter', b, h, d, name: 'State program to forgive medical debt', no: 'SB 3025', who: 'Nate', at: null }, out = {};
      for (const f of ['Kris', 'James', 'Nate', 'Kevin']) { const r = t.waitRow(w, by(f), x); out[f] = r.length ? r[0].line : ''; }
      return out; }"""
    def g_wait(pg, T, checker):
        ww = pg.evaluate(G_WAIT)
        ok(all((ww[f] == '') if f == checker else re.match(rf'^Waiting on {checker} to check it · needed in \d+ min$', ww[f]) for f in ww),
           f"{T} waitRow (X4): the held SB 3025 waits on {checker} for everyone but {checker}, who checks it {ww}")
    for w, hgt in [(1440, 900), (390, 844)]:
        for var in ['guide', 'list']:
            T = f'G {w}x{hgt} {var}'
            ctx, pg, errs, bad = openF('KR', w, hgt, var); sb = pg.evaluate(G_SB)
            pg.evaluate(GO, '#/bill/SB3025'); pg.wait_for_timeout(200)
            pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150); pg.locator('#b8p-oppose').check(); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
            c = g_home(pg, T, 'KR', var); r = [x for x in c['rows'] if x[0] == sb['ck']]
            ok(sb['file'] not in c['ids'] and r and r[0][1] in ('59 min', '59 min left') and r[0][2] and 'due now' not in c['lede'] and 'File testimony · State program to forgive medical debt' not in c['text'],
               f"{T} KR after Oppose: Check your testimony 59 min in coral, never the held File step [{r} ; {c['lede'][:110]}]")
            pg.evaluate(GO, '#/later'); pg.wait_for_timeout(120); yl = pg.evaluate(G_LATER)
            ok(any(i == sb['ck'] and (x.endswith('10:00 AM') or x.endswith('59 min')) for i, x in yl) and not any(i == sb['file'] for i, x in yl), f"{T} KR Your steps: the check at 10:00 AM, no File step {[x for x in yl if 'SB 3025' in x[1]]}")
            g_wait(pg, T, 'Kris')
            # Nate gives the lead to James (the practice store goes along in the tab)
            pg.goto(f'{BASE}/staff8.html?demo=1&as=NT&home={var}#/bill/SB3025'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(250)
            pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150)
            jm = pg.evaluate("() => { const o = [...document.querySelectorAll('#b8Lead option')].find(x => x.textContent.trim() === 'James'); return o ? o.value : ''; }")
            pg.select_option('#b8Lead', jm); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
            c = g_home(pg, T, 'NT', var)
            ok(not any('SB 3025' in x and 'approve' in x for x in c['wait']) and sb['file'] not in c['ids'], f"{T} NT: nothing says the held SB 3025 waits on an approval {c['wait']}")
            g_wait(pg, T, 'James'); g_team(pg, T, 'NT')
            pg.goto(f'{BASE}/staff8.html?demo=1&as=JM&home={var}#/'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(250)
            c = g_home(pg, T, 'JM', var)
            ok(c['first'] == sb['ck'] and not any('SB 3025' in x for x in c['wait']), f"{T} JM (X4): his FIRST card is the check and Waiting on others leaves SB 3025 out [{c['first']} ; {c['wait']}]")
            g_team(pg, T, 'JM')
            pg.evaluate(GO, '#/later'); pg.wait_for_timeout(120); yl = pg.evaluate(G_LATER)
            ok(any(i == sb['ck'] for i, x in yl), f"{T} JM Your steps: Check your testimony SB 3025 {[x for x in yl if 'SB 3025' in x[1]]}")
            pg.goto(f'{BASE}/staff8.html?demo=1&as=KR&home={var}#/'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(250)
            c = g_home(pg, T, 'KR', var)
            ok(sb['file'] not in c['ids'] and sb['ck'] not in c['ids'] and 'due now' not in c['lede'] and all('Waiting on James to check it' in x for x in c['wait'] if 'SB 3025' in x and 'publish' not in x) and not any('SB 3025' in x and 'approve' in x for x in c['wait']),
               f"{T} KR after the lead moved (X2): no File and no check row for SB 3025, and the sentence counts neither [{c['lede'][:110]} ; {[x for x in c['wait'] if 'SB 3025' in x]}]")
            if var == 'guide' and w == 1440:
                ok(all(x in c['week'] for x in ['Held until checked', 'State program to forgive medical debt · SB 3025', 'Filing is held until James checks it']), f"{T} KR This week: the held letter wears the chip and heldOf's line [{c['week'][:200]}]")
            g_team(pg, T, 'KR')
            pg.evaluate(GO, '#/later'); pg.wait_for_timeout(120); yl = pg.evaluate(G_LATER)
            ok(not any('SB 3025' in x for i, x in yl), f"{T} KR Your steps after the lead moved: nothing on SB 3025 {[x for x in yl if 'SB 3025' in x[1]]}")
            ok(not errs and not bad, f'{T} no errors {errs[:2]} {bad[:2]}')
            if SHOTS and var == 'guide': os.makedirs(OUT, exist_ok=True); pg.evaluate(GO, '#/'); pg.wait_for_timeout(200); pg.screenshot(path=os.path.join(OUT, f'home-G-KR-after-lead-{w}.png'), full_page=True)
            ctx.close()
    # ================= H. R-431 re-score (HOME): L1, L2, L7, at 1440x900 as the scorers walked them, both Homes =================
    nb = lambda s: (s or '').replace(' ', ' ')
    H_LT = "() => { const S = window.__staff8.ctx.S, b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'SB3025'), d = (S.drafts[b.id] || []).find(x => x.status === 'approved'); return '#/letter/' + b.id + '/' + d.hearing_id; }"
    H_CARD = """() => { const li = document.querySelector('main .home-cards > li'), c = li && li.querySelector('.card'), t = e => e ? e.textContent.replace(/\\s+/g, ' ').trim() : '';
      return li ? { id: li.dataset.id, kick: t(li.querySelector('.kick')), facts: t(li.querySelector('.facts')), cls: c ? c.className : '', href: (li.querySelector('.card-t a') || { getAttribute: () => '' }).getAttribute('href'),
        btns: [...li.querySelectorAll('.acts a, .acts button')].map(a => [t(a), a.className]) } : null; }"""
    standin = []   # (Home, person, whether the approval's reason line is the rule's): the R-431 re-score stand-in check
    for var in ['guide', 'list']:
        T = f'H 1440x900 {var}'
        # L1: Nate gives SB 3025 to James, no position change. Its approved letter is Kris's to file: James's Home says "Waiting on Kris to file ·
        # <stepWhen>", never "Waiting on Nate to approve"; the letter page says "Kris files it · due now"; Team "Kris has this · <stepWhen>"
        ctx, pg, errs, bad = openF('NT', 1440, 900, var)
        pg.evaluate(GO, '#/bill/SB3025'); pg.wait_for_timeout(200); pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150)
        jm = pg.evaluate("() => { const o = [...document.querySelectorAll('#b8Lead option')].find(x => x.textContent.trim() === 'James'); return o ? o.value : ''; }")
        pg.select_option('#b8Lead', jm); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
        pg.goto(f'{BASE}/staff8.html?demo=1&as=JM&home={var}#/'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(250)
        c = pg.evaluate(G_HOME); hw = [nb(x) for x in c['wait'] if 'SB 3025' in nb(x)]
        pg.evaluate(GO, pg.evaluate(H_LT)); pg.wait_for_timeout(300); lt = nb(pg.evaluate("() => document.querySelector('main').innerText"))
        pg.evaluate(GO, '#/team'); pg.wait_for_selector('#teamLateH', timeout=15000); pg.wait_for_timeout(150)
        tm = [nb(x) for x in pg.evaluate("() => [...document.querySelectorAll('main li')].filter(li => /File testimony/.test(li.innerText) && /SB 3025/.test(li.innerText)).map(li => li.innerText.replace(/\\n+/g, ' | '))")]
        hm = re.search(r'Waiting on (\w+) to file · (.+)$', hw[0]) if hw else None
        tw = re.search(r'(\w+) has this · ([^|]+)', tm[0]) if tm else None
        lw = re.search(r'(\w+) files it · ([^\n]+)', lt)
        ok(hm and tw and lw and hm.group(1) == tw.group(1) == lw.group(1) == 'Kris' and hm.group(2).strip() == tw.group(2).strip() and hm.group(2).startswith(lw.group(2).strip()) and hm.group(2).startswith('due now'),
           f"{T} L1 JM: Home, the letter page and Team agree: Kris files SB 3025, due now [{hw} / {lw.group(0) if lw else 'no letter line'} / {tm[:1]}]")
        ok(len(hw) == 1 and 'approve' not in hw[0], f"{T} L1 JM: nothing says the approved SB 3025 waits on an approval {hw}")
        # L1, its check: the heading of Waiting on others says its soonest row's time in that row's own words, never "needed in 59 min" over
        # "due now, Capitol's deadline 10:00 AM" (the Guide puts it on the heading; the List leaves the heading bare)
        pg.evaluate(GO, '#/'); pg.wait_for_timeout(200)
        need = nb(pg.evaluate("() => ((document.querySelector('#homeWaiting summary .sec-need') || {}).textContent || '').trim()"))
        nw = re.sub(r'^· (one )?', '', need)
        ok((need and hm and nw == hm.group(2).strip()) if var == 'guide' else (not need or (hm and nw == hm.group(2).strip())),
           f"{T} L1 JM: the Waiting on others heading says the row's own time words [{need!r} / {hm.group(2) if hm else None!r}]")
        ok(not errs and not bad, f'{T} L1: no errors {errs[:2]} {bad[:2]}'); ctx.close()
        # L2: James gives his bills to Jess with Many at once. He neither leads SB 11 nor holds its ask, so his Home no longer tells him to ask;
        # Jess's tells her, by her ask's own time, the time her ask's page says under Ask by
        ctx, pg, errs, bad = openF('JM', 1440, 900, var)
        pg.evaluate(GO, '#/team/many'); pg.wait_for_selector('#teamWho', timeout=15000)
        v = pg.evaluate("() => [...document.querySelectorAll('#teamWho option')].map(o => [o.value, o.textContent])")
        pg.select_option('#teamWho', [x[0] for x in v if x[1].startswith('Your bills')][0]); pg.wait_for_timeout(300)
        pg.click('#teamPickAll'); pg.wait_for_timeout(150); pg.click('#teamGiveN'); pg.wait_for_selector('#teamGiveGo', timeout=8000)
        pg.locator('main button', has_text='Jess').first.click(); pg.wait_for_timeout(150); pg.click('#teamGiveGo'); pg.wait_for_timeout(700)
        pg.evaluate(GO, '#/'); pg.wait_for_timeout(200); c = pg.evaluate(G_HOME)
        ok('at risk' not in c['h1'] and 'Ask for' not in c['lede'] and 'Wildfire hazard map' not in c['lede'], f"{T} L2 JM after giving SB 11 away: nothing tells him to ask [{c['h1']} / {c['lede'][:100]}]")
        H_TAGS = "() => [...document.querySelectorAll('main .home-tag')].map(e => e.textContent.trim())"
        tg = pg.evaluate(H_TAGS); ok(not tg, f"{T} L2 JM: no stop tag is left on his Home {tg}")
        pg.goto(f'{BASE}/staff8.html?demo=1&as=JS&home={var}#/'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(250)
        c = pg.evaluate(G_HOME); lm = re.search(r'Ask for a hearing on Wildfire hazard map and brush clearing · SB 11 by (.+?)\. It stops for the year if it is not heard by \w+, \w+ \d+\.', nb(c['lede']))
        ask = pg.evaluate("() => { const x = window.__staff8.ctx.steps().find(s => s.kind === 'ask' && /SB 11\\b/.test(s.no)); return x ? x.id : ''; }")
        # the tag goes with the ask step: on Jess's row for it (the List's row, or a Then row), in staff7's words; a FIRST card carries none (the lede says it)
        tr = pg.evaluate("id => { const li = [...document.querySelectorAll('main [data-list=\"todo\"] > li')].find(l => l.dataset.id === id); return li ? ((li.querySelector('.home-tag') || {}).textContent || 'no tag').trim() : null; }", ask) if ask else None
        ok(tr is None or re.fullmatch(r'Stops \w+ if not heard', tr), f"{T} L2 JS: her row for the ask carries the stop tag [{tr}]")
        due = ''
        if ask: pg.evaluate(GO, '#/do/' + pg.evaluate('encodeURIComponent', ask)); pg.wait_for_timeout(250); due = pg.evaluate("() => ((document.querySelector('main .due b') || {}).textContent || '').trim()")
        ok('at risk' in c['h1'] and lm and ask and lm.group(1).lower() == due.lower(), f"{T} L2 JS: her Home tells her to ask, by the time her ask's page says [{lm.group(1) if lm else c['lede'][:100]} / {due}]")
        ok(not errs and not bad, f'{T} L2: no errors {errs[:2]} {bad[:2]}'); ctx.close()
        # L2, a lead whose ask someone else holds (the re-score checker's untested branch; no practice data reaches it): James hands SB 11's ask
        # to Jess the way the app hands one (staff6/push.js assignAsk, then the app's own redraw). He still leads SB 11, so his Home keeps it at
        # risk and says who asks and by when, the name linking to the bill; he has no ask row and no stop tag; Jess's ask page says the same time
        H_HAND = """async () => { const d6 = await import('/staff6/data.js'), M = await import('/staff6/model.js'), P = await import('/staff6/push.js'), S = d6.S;
          const b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'SB11'), st = M.stopOf(b), js = S.advocates.find(a => a.initials === 'JS');
          await P.assignAsk([{ b, st }], st.committee, js.id, () => window.__staff8.ctx.refresh()); d6.savePractice(); }"""
        ctx, pg, errs, bad = openF('JM', 1440, 900, var)
        pg.evaluate(H_HAND); pg.evaluate(GO, '#/'); pg.wait_for_timeout(250); c = pg.evaluate(G_HOME)
        hm = re.fullmatch(r'Wildfire hazard map and brush clearing · SB 11 is at risk: Jess asks the chair for a hearing by (.+)\.', nb(c['lede']))
        ll = pg.evaluate("() => [...document.querySelectorAll('main .lede a')].map(a => [a.textContent.replace(/\\s+/g, ' ').trim(), a.getAttribute('href')])")
        ok('One bill is at risk.' in c['h1'] and hm and [[nb(t), h] for t, h in ll] == [['Wildfire hazard map and brush clearing · SB 11', '#/bill/SB11']],
           f"{T} L2 JM leads SB 11, Jess holds its ask: his Home says she asks, and by when [{c['h1']} / {c['lede'][:140]} / {ll}]")
        ok(not any(i.startswith('ask-SB11') for i in c['ids']) and 'Ask for a hearing on Wildfire' not in nb(c['text']) and not pg.evaluate(H_TAGS),
           f"{T} L2 JM: no ask row, no 'Ask for' and no stop tag of his for the ask Jess holds {[i for i in c['ids'] if i.startswith('ask')]}")
        pg.goto(f'{BASE}/staff8.html?demo=1&as=JS&home={var}#/'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(250)
        ask = pg.evaluate("() => { const x = window.__staff8.ctx.steps().find(s => s.kind === 'ask' && /SB 11\\b/.test(s.no)); return x ? x.id : ''; }"); due = ''
        if ask: pg.evaluate(GO, '#/do/' + pg.evaluate('encodeURIComponent', ask)); pg.wait_for_timeout(250); due = pg.evaluate("() => ((document.querySelector('main .due b') || {}).textContent || '').trim()")
        ok(hm and ask and due and hm.group(1).lower() == due.lower(), f"{T} L2 JS holds the handed ask: James's Home and her ask page give one time [{hm.group(1) if hm else ''} / {due}]")
        ok(not errs and not bad, f'{T} L2 handed ask: no errors {errs[:2]} {bad[:2]}'); ctx.close()
        # L7: Kris opposes SB 3025. Nate's FIRST card, Approve a public change, sorts by the bill's testimony deadline 59 min away: it says that time
        # in public mode's words with the time left, in the rule's coral (within hours), and keeps Nate's verbs; its approval page says the same time.
        # Its row has no time word and stays calm (Nate's R-413)
        ctx, pg, errs, bad = openF('KR', 1440, 900, var)
        pg.evaluate(GO, '#/bill/SB3025'); pg.wait_for_timeout(200)
        pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150); pg.locator('#b8p-oppose').check(); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
        pg.goto(f'{BASE}/staff8.html?demo=1&as=NT&home={var}#/'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(250)
        k = pg.evaluate(H_CARD); g = pg.evaluate(G_HOME)
        fm = re.search(r'The public can send testimony until (today \d{1,2}:\d{2} [AP]M) · (\d+ min)\.', nb(k['facts'])) if k else None
        ok(k and k['kick'] == 'First · Approve a public change' and fm and ' hot' in k['cls'] and k['btns'] and k['btns'][0][0] == 'Look it over' and 'hot' in k['btns'][0][1],
           f"{T} L7 NT: the first public change card says its deadline and time left, in coral, with Nate's verbs [{k}]")
        ok(all(t == '' and not h for i, t, h in g['rows'] if i.startswith('p-') and i != (k or {}).get('id')), f"{T} L7 NT: public change rows keep no time word and stay calm {[x for x in g['rows'] if x[0].startswith('p-')]}")
        # L7, its check: the opening sentence never names a later time than the first card's ("One is due in 1 hr 59 min." over a card at 59 min):
        # every time it names is a card's, and the first card's time is among them
        lede = nb(g['lede']); lt = re.findall(r'due in (\d+ hr(?: \d+ min)?|\d+ min)', lede)
        ok(fm and lt and lt[0] == fm.group(2), f"{T} L7 NT: the opening sentence says the first card's time first [{lede!r} / card {fm.group(2) if fm else None!r}]")
        # the rows themselves (the List's row for the first change too): the card's time and coral never reach a row
        pr = pg.evaluate("() => [...document.querySelectorAll('main [data-list=\"todo\"] > li')].filter(l => l.dataset.id.startsWith('p-')).map(l => [l.dataset.id, ((l.querySelector('.then-w, .row-r') || {}).textContent || '').trim(), !!l.querySelector('.hot'), /testimony until/.test(l.textContent)])")
        ok(pr and all(t == '' and not h and not f for i, t, h, f in pr), f"{T} L7 NT: no public change row says a time or turns coral {pr}")
        if k and fm:
            pg.evaluate(GO, k['href']); pg.wait_for_timeout(300); pt = nb(pg.evaluate("() => document.querySelector('main').innerText"))
            ok(f'The public can send testimony until {fm.group(1)}' in pt, f"{T} L7 NT: the approval page says the same time [{fm.group(1)}]")
        ok(not errs and not bad, f'{T} L7: no errors {errs[:2]} {bad[:2]}')
        if SHOTS and var == 'guide': os.makedirs(OUT, exist_ok=True); pg.evaluate(GO, '#/'); pg.wait_for_timeout(200); pg.screenshot(path=os.path.join(OUT, 'home-L7-NT-1440.png'))
        ctx.close()
        # R-431 re-score: Jess stands in for the HB 1523 approval; her card said "Kevin sent it for your approval." as Nate's does. Hers says whose
        # approval it is in the rule's words (parts.js approvesOf, as her Calendar's "With Kris or Nate (you or Jaylen can stand in)"); Nate's keeps his
        for who, want in [('JS', 'Kevin sent it for Kris or Nate’s approval; you can stand in.'), ('NT', 'Kevin sent it for your approval.')]:
            for (w, hh) in [(1440, 900), (390, 844)]:
                ctx, pg, errs, bad = openF(who, w, hh, var); tx = nb(pg.evaluate("() => document.querySelector('main').textContent"))
                standin.append((var, who, want in tx))
                ok(('Kevin sent it' not in tx or want in tx) and (who == 'NT' or 'for your approval' not in tx), f"{T} {who} {w}: an approval's reason is the rule's [{tx[tx.find('Kevin sent'):][:70] if 'Kevin sent' in tx else 'no reason line'}]")
                ok(not errs and not bad, f'{T} {who} {w} stand-in: no errors {errs[:2]} {bad[:2]}'); ctx.close()
    ok(any(x[2] for x in standin if x[1] == 'JS') and any(x[2] for x in standin if x[1] == 'NT'), f'stand-in: some Home shows each reason line {standin}')
    # R-434 team-first: the team line is two links on two lines, the late steps to Team and the bills nobody leads to the first of them (a laptop
    # shows its row and sheet, scrolled into view); switched off (&off=team-first) it is the one line that opens Team, as before
    TL = "() => { const p = document.querySelector('.home-team'); return { text: p.textContent.replace(/\\s+/g, ' ').trim(), links: [...p.querySelectorAll('a')].map(a => { const r = a.getBoundingClientRect(); return [a.textContent, a.getAttribute('href'), r.top, r.bottom, r.height]; }) }; }"
    AT = "() => { const r = e => { if (!e) return null; const b = e.getBoundingClientRect(); return [b.top, b.bottom]; }; return { hash: location.hash, h: document.querySelector('.team-h')?.textContent, row: r(document.querySelector('.team-list a[aria-current]')), sheet: r(document.querySelector('.team-sheet')), vh: innerHeight, side: document.documentElement.scrollWidth - innerWidth }; }"
    for var in ['guide', 'list']:
        for (w, hh) in [(1440, 900), (1280, 800), (390, 844)]:
            for off in ['', '&off=team-first']:
                T = f'team-first {"off" if off else "on"} {var} NT {w}'
                ctx = br.new_context(viewport={'width': w, 'height': hh}); pg = ctx.new_page(); errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)))
                pg.goto(f'{BASE}/staff8.html?demo=1&as=NT&home={var}{off}#/'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.evaluate(FONTS); pg.wait_for_selector('.home-team a'); pg.wait_for_timeout(300)
                t = pg.evaluate(TL); ls = t['links']
                if off:
                    ok(len(ls) == 1 and ls[0][1] == '#/team' and re.match(r'^\d+ of your teammates’ steps are late or due within a day · 2 bills have no lead$', ls[0][0]), f'{T}: one line, one link to Team, as before [{ls}]')
                else:
                    ok(len(ls) == 2 and t['text'].startswith(tuple('123456789')) and re.match(r'^\d+ of your teammates’ steps are late or due within a day$', ls[0][0]) and ls[0][1] == '#/team' and ls[1][0] == '2 bills have no lead' and (ls[1][1] == '#/team?leads=1' if w < 500 else ls[1][1].startswith('#/team/bill/')), f'{T}: two links, the late steps and the bills with no lead [{[x[:2] for x in ls]}]')
                    ok(len(ls) == 2 and ls[1][2] >= ls[0][3] - 1 and (w > 500 or min(x[4] for x in ls) >= 43.5), f'{T}: on two lines, 44px targets on a phone [{[x[2:] for x in ls]}]')
                    if len(ls) == 2 and w < 500:   # a phone: the list itself at No lead yet, both bills in view, on a second press too
                        for turn in (1, 2):
                            pg.locator('.home-team a').nth(1).click(); pg.wait_for_selector('#teamLeadH'); pg.wait_for_timeout(1200)
                            y = pg.evaluate("() => [document.querySelector('#teamLeadH'), ...document.querySelectorAll('#teamMoreLeadL a')].map(e => { const r = e.getBoundingClientRect(); return [r.top, r.bottom]; })")
                            ok(len(y) == 3 and y[0][0] >= 0 and y[-1][1] <= hh - 60, f'{T}: press {turn}, the list opens at No lead yet with both bills in view [{y}]')
                            pg.go_back(); pg.wait_for_selector('.home-team a'); pg.wait_for_timeout(500)
                    elif len(ls) == 2:
                        pg.locator('.home-team a').nth(1).click(); pg.wait_for_selector('.team-sheet'); pg.wait_for_timeout(1200)
                        pg.go_back(); pg.wait_for_selector('.home-team a'); pg.wait_for_timeout(500)   # a second press shows the row as the first did
                        pg.locator('.home-team a').nth(1).click(); pg.wait_for_selector('.team-sheet'); pg.wait_for_timeout(1500); a = pg.evaluate(AT)
                        seen = lambda b: b and b[0] >= 0 and b[1] <= a['vh']
                        ok(a['hash'] == ls[1][1] and a['h'] == 'Nobody leads this bill.' and a['side'] <= 0 and (w < 900 or (seen(a['row']) and a['sheet'][0] >= 0)), f'{T}: it opens the first bill with no lead, its row and sheet in view on a laptop [{a}]')
                ok(not errs, f'{T}: no error {errs[:2]}'); ctx.close()
    br.close()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes x 2 Homes)')
sys.exit(1 if bad_n else 0)
