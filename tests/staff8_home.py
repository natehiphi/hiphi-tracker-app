# staff8 Home (R-430 spec section 5): the Guide and the List, and '#/later', as six practice people at three sizes.
# Both Homes are checked against staff7's own homeModel and headline (the same ids in the same order, the same headline, the same
# later line), so the two Homes and staff7 never disagree. On every page: no page error, no console error, no outside request,
# no sideways scroll, one visible h1, at most one filled button in view, and at 390 wide 44px targets.
#   python3 tests/staff8_home.py [base] [--shots]     base defaults to http://127.0.0.1:8871 ; --shots also writes shots-r430/home/*.png
import sys, os
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
SHOTS = '--shots' in sys.argv
BASE = (args[0] if args else 'http://127.0.0.1:8871').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'shots-r430', 'home')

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
  return { sort: sort ? sort.n : 0, ids: todo.map(x => x.type === 'step' ? x.s.id : x.type === 'hearing' ? 'h-' + x.hr.id : x.type === 'public' ? 'p-' + x.p.href : x.type), h1: el.textContent,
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
    week: main.querySelectorAll('.wk .wk-l').length, team: txt(main.querySelector('.home-team')), laterRows: [...main.querySelectorAll('.hlt [data-id]')].map(li => li.dataset.id) }; }"""

def basics(c, errs, bad, phone):
    probs = []
    if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
    if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
    if c['side'] > 0: probs.append(f"sideways scroll by {c['side']}px")
    if len(c['h1']) != 1: probs.append(f"{len(c['h1'])} visible h1 {c['h1']}")
    if len(c['filled']) > 1: probs.append(f"{len(c['filled'])} filled buttons in view {c['filled']}")
    if phone and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
    if 'vape' in c['text'].lower() or 'vaping' in c['text'].lower(): probs.append('says "vape"')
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
                ok(c['h1'] == [want['h1']], f"{tag} the headline is staff7's [{want['h1']}]" + ('' if c['h1'] == [want['h1']] else f" but shows {c['h1']}"))
                if var == 'guide':
                    ok(c['cards'] == want['ids'], f"{tag} one card per To do entry, in homeModel's order ({n})" + ('' if c['cards'] == want['ids'] else f": {c['cards']} vs {want['ids']}"))
                    ok(not c['split'] and c['week'] == 2 and c['team'].startswith('Team:'), f'{tag} the rail has This week (two rows) and the team line')
                    exp_folds = (1 if want['waiting'] else 0) + (1 if want['suggested'] else 0)
                    ok(len(c['folds']) == exp_folds and c['waitRows'] == want['waiting'], f"{tag} Waiting on others ({want['waiting']}) and Suggested ({want['suggested']}) are folded sections {c['folds']}")
                else:
                    shown = c['cards'] + c['rows'] if phone else c['rows']
                    ok(shown == want['ids'] and c['cards'] == want['ids'][:1], f"{tag} the list holds every To do entry in homeModel's order ({n}) and the overview only the first card" + ('' if shown == want['ids'] and c['cards'] == want['ids'][:1] else f": cards {c['cards']} rows {c['rows']} vs {want['ids']}"))
                    ok(c['split'] == (not phone) and (phone or c['cur'] == ['#/']) and c['week'] == 2 and c['team'].startswith('Team:'), f"{tag} the split is {'off on a phone' if phone else 'on and Overview is marked'}; This week and the team line show")
                    ok(c['waitRows'] == want['waiting'], f"{tag} Waiting on others has {want['waiting']} rows")
                good = c['cardBtn'][:1] in ([], ['filled']) and all(b == 'quiet' for b in c['cardBtn'][1:]) and c['allFilled'] <= 1
                ok(good, f"{tag} only the first card's button is filled {c['cardBtn']}")
                ok(not n or (c['kick'] and c['kick'][0].lower().startswith('first ·')), f"{tag} the first card says First" + (f" {c['kick'][:1]}" if n else ' (a quiet day: no card)'))
                ok((f"Sort {want['sort']} new bill" in c['sort']) if want['sort'] else not c['sort'], f"{tag} Sort new bills shows for a person who sorts [{c['sort'] or 'none'}]")
                ok((want['later'] in c['later'] and c['laterN'] == 1) if want['later'] else c['laterN'] == 0, f"{tag} the later line is staff7's [{want['later'] or 'none'}]" + ('' if (want['later'] in c['later']) else f" but shows [{c['later']}]"))
                if not n: ok('Nothing needs you today.' in c['h1'][0] and not c['cards'], f'{tag} a quiet day is one line and no card')
                if (w, hgt) == (1280, 800) and n:
                    ok(c['h1Top'] >= 0 and c['firstBottom'] <= c['vh'], f"{tag} the greeting and the whole first card are in view without scrolling (card ends at {round(c['firstBottom'])} of {c['vh']})")
                if SHOTS and who in ('KR', 'JM', 'MR', 'NT') and (w, hgt) != (1280, 800):
                    os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, f'{var}-{who}-{w}.png'), full_page=True)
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
                ok(sorted(c['laterRows']) == sorted(want['steps']), f"{tag} #/later lists every open step once ({len(want['steps'])})" + ('' if sorted(c['laterRows']) == sorted(want['steps']) else f": {len(c['laterRows'])} rows"))
                if SHOTS and who == 'KR' and var == 'guide' and (w, hgt) != (1280, 800):
                    os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, f'later-{who}-{w}.png'), full_page=True)
                ctx.close()
    br.close()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes x 2 Homes)')
sys.exit(1 if bad_n else 0)
