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
WANT = """async () => { const H = await import('/staff7/home.js'), T = await import('/staff7/steps.js'), ctx = window.__staff8.ctx, m = H.homeModel(ctx.me, ctx.steps());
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
                        ok(c['h1Top'] >= 0 and 0 < c['thenBottom'] <= c['vh'], f"{tag} the headline, the first card and every row are in the first screen (rows end at {round(c['thenBottom'])} of {c['vh']})")
                    # H2: one rule for "my bills": the hearings shown, "and N more" and the hearing already a card or row here add up to the Calendar's count
                    onScreen = len([i for i in want['ids'] if i.startswith('h-')])
                    ok(c['hear'][0] + c['hear'][1] + onScreen == want['sits'], f"{tag} the rail's hearings ({c['hear'][0]} shown, {c['hear'][1]} more, {onScreen} on this screen) add up to the Calendar's {want['sits']}")
                    ok(all(bool(holder) != mine for mine, holder in c['dueRows']), f"{tag} a letter with no step of mine on it says who has it, in the Calendar's words {[h for _, h in c['dueRows'] if h][:3]}")
                    if who == 'KR':
                        ok('With Jaylen or Jess' in c['wk'] and 'HB 1523' in c['wk'].split('Hearings')[-1], f"{tag} Kris's waiting letters name Jaylen or Jess, and Tuesday's HB 1523 hearing is listed")
                        ok('6 hr 59 min' in c['text'] and '6 hours' not in c['text'], f'{tag} the time left is exact (6 hr 59 min, H6)')
                    if who == 'KV': ok('4 hr 59 min' in c['text'], f'{tag} the time left is exact (4 hr 59 min, H6)')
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
                if counted: ok(not re.match(r'^(One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Eleven|Twelve|\d+) (things?|letters?) ', c['lede']) and 'things today' not in c['lede'] and re.match(r'^(It is|One is|The first is) ', c['lede']), f"{tag} under a counted headline the lede says only when, then what else waits [{c['lede'][:90]}]")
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
    br.close()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes x 2 Homes)')
sys.exit(1 if bad_n else 0)
