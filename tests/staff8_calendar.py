# staff8's Calendar (R-430, spec sections 1 and 8): the week, the folded week with a hearing, a testimony time or a deadline beside it,
# the hearing page on its own (#/hearing/<id>) and the phone's day strip, as six practice people at three sizes.
# On every page: no page or console error, no outside request (Google Fonts allowed), no sideways scroll, exactly one visible h1, at
# most one filled button in view, none of the words the style bans for e-cigarettes, no "&" in the words, and at 390 wide every visible button and link in <main> at least
# 44px tall (inline links inside running text are left out).
# The week matches staff7's calendar for the same person, view and week (Mine, Everyone, a teammate; this week and next): every hearing
# staff7 shows is on staff8's week on the same day, every testimony time (t-<bill>-<hearing>) staff7 lists is on it once, and nothing more.
# Then: picking a letter folds the week to its day with that letter marked; Whole week goes back; the arrows and Today change the week;
# "I'm going" says so in a toast and Undo takes it back; Escape closes the teammate list and stays; the phone's strip changes the day.
#   python3 tests/staff8_calendar.py [base] [--quick] [--shots]
#   base defaults to http://127.0.0.1:8871 ; --quick is KR only at 1440x900 and 390x844 ; --shots saves the pages into shots-r430/calendar/
import os, sys
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
QUICK, SHOTS = '--quick' in sys.argv, '--shots' in sys.argv
BASE = (args[0] if args else 'http://127.0.0.1:8871').rstrip('/')
PEOPLE = ['KR'] if QUICK else ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (390, 844)] if QUICK else [(1440, 900), (1280, 800), (390, 844)]
THIS, NEXT = '2026-03-16', '2026-03-23'   # the practice clock stands at Mon 16 Mar 2026, 9:00 AM in Honolulu
SHOT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots-r430', 'calendar')

res = []
def ok(c, m):
    res.append(bool(c))
    print('PASS' if c else 'FAIL', m, flush=True)

FONTS = "Promise.all([document.fonts.load('600 28px Fraunces'), document.fonts.load('500 44px Fraunces'), document.fonts.load('400 17px \"Source Sans 3\"'), document.fonts.load('600 17px \"Source Sans 3\"'), document.fonts.load('700 17px \"Source Sans 3\"')])"
# go to a hash and come back once the frame has drawn it (the frame draws in the hashchange itself; one frame later the layout is settled)
GO = """h => new Promise(done => { const fin = () => requestAnimationFrame(() => requestAnimationFrame(() => done(location.hash)));
  if ((location.hash || '#/') === h) { window.__staff8.draw(); fin(); } else { addEventListener('hashchange', fin, { once: true }); location.hash = h; } })"""
# click the first element matching a selector and come back after the hash has changed and the page is drawn (null: no such element)
CLICK = """s => new Promise(done => { const e = document.querySelector(s); if (!e) return done(null);
  const t = setTimeout(() => done('no hash change'), 6000);
  addEventListener('hashchange', () => { clearTimeout(t); requestAnimationFrame(() => requestAnimationFrame(() => done(location.hash))); }, { once: true }); e.click(); })"""
BACK = """() => new Promise(done => { addEventListener('hashchange', () => requestAnimationFrame(() => requestAnimationFrame(() => done(location.hash))), { once: true }); history.back(); })"""
CHECK = """() => { const main = document.querySelector('main'), seen = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const inView = e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  const inline = a => a.tagName === 'A' && getComputedStyle(a).display === 'inline';
  const words = main.innerText;
  return { side: document.documentElement.scrollWidth - innerWidth, h1: [...main.querySelectorAll('h1')].filter(seen).map(h => h.innerText.trim()),
    filled: [...document.querySelectorAll('.btn.filled')].filter(b => seen(b) && inView(b)).map(b => b.innerText.trim()),
    small: [...main.querySelectorAll('a, button, summary')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.tagName) + ' "' + e.innerText.trim().slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)),
    banned: (words.match(/\\bvap(e|es|ing)\\b/gi) || []).length, amp: (words.match(/[^\\s]* & [^\\s]*/g) || []).slice(0, 3), title: document.title }; }"""
# staff7's own calendar model for the same person, view and week, beside what staff8's week shows
XCHECK = """async ([who, w]) => {
  const [{ calendarModel }, { stepsFor }, { S }] = await Promise.all([import('/staff7/calendar.js'), import('/staff7/steps.js'), import('/staff6/data.js')]);
  const me = window.__staff8.ctx.me, people = S.advocates.filter(a => a.is_active !== false), q = new URLSearchParams();
  if (who) q.set('who', who === 'everyone' ? 'all' : who); if (w) q.set('w', w);   // staff7 calls Everyone 'all'
  const m = calendarModel({ me, open: stepsFor(me), rt: { r: 'calendar', name: 'calendar', id: '', parts: [], q }, people, phone: false }).weekOf;
  const num = b => String(b.bill_number).replace(/\\s/g, ''), last = a => decodeURIComponent(a.getAttribute('href').split('?')[0].split('/').pop());
  const want = { mon: m.mon, hear: m.sits.map(s => `${s.h.id}@${s.day}`).sort(), due: [...new Set(m.tds.flatMap(g => g.rows.map(r => `t-${num(r.b)}-${r.h.id}`)))].sort() };
  const got = { hear: [...document.querySelectorAll('main .cal-wk a.cal-hr')].map(a => `${last(a)}@${a.closest('.cal-day').getAttribute('aria-labelledby').slice(3)}`).sort(),
    due: [...document.querySelectorAll('main .cal-wk a.cal-lt')].map(last).sort() };
  return { want, got }; }"""

def check(pg, errs, bad, tag, h, phone):
    c = pg.evaluate(CHECK)
    probs = []
    if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
    if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
    if c['side'] > 0: probs.append(f"sideways scroll by {c['side']}px")
    if len(c['h1']) != 1: probs.append(f"{len(c['h1'])} visible h1 {c['h1']}")
    if len(c['filled']) > 1: probs.append(f"{len(c['filled'])} filled buttons in view {c['filled']}")
    if phone and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
    if c['banned']: probs.append(f"a banned word for e-cigarettes {c['banned']} times")
    if c['amp']: probs.append(f"'&' in {c['amp']}")
    ok(not probs, f"{tag} {h}" + (f" [{c['h1'][0]}]" if len(c['h1']) == 1 else '') + (': ' + ' ;; '.join(probs) if probs else ''))
    del errs[:]; del bad[:]

def shot(pg, name, full=False):
    if SHOTS:
        pg.evaluate(FONTS); pg.wait_for_timeout(250)
        pg.screenshot(path=os.path.join(SHOT_DIR, name), full_page=full)

def same_week(pg, tag, who, w):
    x = pg.evaluate(XCHECK, [who, w])
    want, got = x['want'], x['got']
    miss_h = sorted(set(want['hear']) - set(got['hear'])); more_h = sorted(set(got['hear']) - set(want['hear']))
    miss_d = sorted(set(want['due']) - set(got['due'])); more_d = sorted(set(got['due']) - set(want['due']))
    twice = sorted({k for k in got['due'] if got['due'].count(k) > 1} | {k for k in got['hear'] if got['hear'].count(k) > 1})
    probs = ([f'hearings missing {miss_h[:3]}'] if miss_h else []) + ([f'hearings not in staff7 {more_h[:3]}'] if more_h else []) \
        + ([f'testimony missing {miss_d[:3]}'] if miss_d else []) + ([f'testimony not in staff7 {more_d[:3]}'] if more_d else []) \
        + ([f'shown twice {twice[:3]}'] if twice else [])
    ok(not probs, f"{tag} matches staff7 · who={who or 'mine'} week {want['mon']}: {len(want['hear'])} hearings, {len(want['due'])} testimony times" + (': ' + ' ;; '.join(probs) if probs else ''))

if SHOTS: os.makedirs(SHOT_DIR, exist_ok=True)
with sync_playwright() as p:
    br = p.chromium.launch()
    for w, hgt in SIZES:
        phone = w < 900
        for who in PEOPLE:
            tag, mate = f'{w}x{hgt} {who}', ('JS' if who != 'JS' else 'KR')
            snap = SHOTS and (w, hgt) in ((1440, 900), (390, 844))
            size = 'laptop' if w >= 900 else 'phone'
            ctx = br.new_context(viewport={'width': w, 'height': hgt}); errs = []; bad = []
            def block(route, bad=bad):
                u = route.request.url
                if 'fonts.g' in u: return route.continue_()
                bad.append(u); route.abort()
            ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], block)
            pg = ctx.new_page()
            pg.on('pageerror', lambda e, errs=errs: errs.append('page error: ' + str(e)))
            pg.on('console', lambda m, errs=errs: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_FAILED' not in m.text else None)
            pg.goto(f'{BASE}/staff8.html?demo=1&as={who}#/calendar')
            pg.wait_for_selector('html[data-ready]', timeout=60000); pg.evaluate(FONTS)

            # ---- the weeks: Mine, Everyone and a teammate, this week and next
            views = [('', ''), ('', NEXT), ('everyone', ''), ('everyone', NEXT), (mate, ''), (mate, NEXT)]
            for v, wk in views:
                q = '&'.join(x for x in [f'who={v}' if v else '', f'w={wk}' if wk else ''] if x)
                h = '#/calendar' + (f'?{q}' if q else '')
                pg.evaluate(GO, h); check(pg, errs, bad, tag, h, phone)
                if not phone: same_week(pg, tag, v, wk)
                if snap and who == 'KR': shot(pg, f"{size}-week-{v or 'mine'}-{'next' if wk else 'this'}.png", full=True)
                elif snap and v == '' and not wk: shot(pg, f'{size}-week-mine-{who}.png')

            pg.evaluate(GO, '#/calendar')
            if not phone:
                # ---- the arrows and Today
                r = pg.evaluate(CLICK, '#calNext'); h1 = pg.evaluate("() => document.querySelector('main h1')?.innerText")
                ok(r and 'w=2026-03-23' in r and h1 == 'Week of March 23', f'{tag} the next arrow shows the week of March 23 ({r}, {h1})')
                r = pg.evaluate(CLICK, '#calToday'); h1 = pg.evaluate("() => document.querySelector('main h1')?.innerText")
                ok(r is not None and 'w=' not in r and h1 == 'Week of March 16', f'{tag} Today comes back to this week ({r}, {h1})')
                # ---- Escape closes the teammate list and stays on the week
                at = pg.evaluate('() => location.hash')
                pg.click('details.cal-mate > summary'); op = pg.evaluate("() => !!document.querySelector('details.cal-mate[open]')")
                pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
                st = pg.evaluate("() => ({ open: !!document.querySelector('details.cal-mate[open]'), hash: location.hash, wk: !!document.querySelector('main .cal-wk') })")
                ok(op and not st['open'] and st['hash'] == at and st['wk'], f'{tag} Escape closes the teammate list and stays ({st})')
                # ---- pick a letter: the week folds to its day, the letter marked; Whole week goes back
                first_lt = pg.evaluate("() => document.querySelector('main .cal-wk a.cal-lt')?.getAttribute('href')")
                if first_lt:
                    r = pg.evaluate(CLICK, 'main .cal-wk a.cal-lt')
                    st = pg.evaluate("() => ({ fold: !!document.querySelector('main .cal-fold'), cur: document.querySelector('main .cal-side a[aria-current]')?.getAttribute('href') })")
                    ok(st['fold'] and st['cur'] and st['cur'].split('?')[0] == first_lt.split('?')[0], f'{tag} a letter folds the week to its day, marked ({st})')
                    check(pg, errs, bad, tag, r, phone)
                    if snap and who == 'KR': shot(pg, 'laptop-fold-testimony.png')
                    r = pg.evaluate(CLICK, 'main .cal-whole a')
                    ok(r is not None and r.startswith('#/calendar') and '/due/' not in r and pg.evaluate("() => !!document.querySelector('main .cal-wk')"), f'{tag} Whole week goes back to the week ({r})')
                else:
                    ok(True, f'{tag} no letter this week to pick')
                # ---- a hearing beside the week, with I'm going and Undo
                hr = pg.evaluate("() => document.querySelector('main .cal-wk a.cal-hr')?.getAttribute('href')")
                if not hr:
                    pg.evaluate(GO, '#/calendar?who=everyone'); hr = pg.evaluate("() => document.querySelector('main .cal-wk a.cal-hr')?.getAttribute('href')")
                r = pg.evaluate(CLICK, 'main .cal-wk a.cal-hr'); check(pg, errs, bad, tag, r, phone)
                if snap and who == 'KR': shot(pg, 'laptop-fold-hearing.png', full=True)
                going = pg.evaluate("() => document.querySelector('#calGoing') ? document.querySelector('#calGoingWho').innerText : null")
                if going is not None:
                    pg.click('#calGoing'); pg.wait_for_selector('#toast.on', timeout=5000)
                    st = pg.evaluate("() => ({ who: document.querySelector('#calGoingWho').innerText, toast: document.querySelector('#toastMsg').innerText, undo: !document.querySelector('#toastUndo').hidden })")
                    ok('You' in st['who'] and st['undo'] and 'going' in st['toast'].lower() and '&' not in st['toast'], f'{tag} I’m going says so, with Undo ({st})')
                    pg.click('#toastUndo'); pg.wait_for_function("w => document.querySelector('#calGoingWho')?.innerText === w", arg=going, timeout=5000)
                    ok(True, f'{tag} Undo takes the going back ({going})')
                else:
                    ok(True, f'{tag} no going button (past or cancelled hearing)')
                # ---- the hearing page on its own, and a deadline beside the week
                hid = (hr or '').split('?')[0].split('/')[-1]
                if hid:
                    pg.evaluate(GO, f'#/hearing/{hid}'); check(pg, errs, bad, tag, f'#/hearing/{hid}', phone)
                    ok(pg.evaluate("() => !!document.querySelector('main .cal-solo .backbar, main .cal-solo a')"), f'{tag} the hearing page stands alone with Back')
                    if snap and who == 'KR': shot(pg, 'laptop-hearing-alone.png', full=True)
                pg.evaluate(GO, '#/calendar')
                r = pg.evaluate(CLICK, 'main .cal-wk a.cal-dl')
                if r:
                    check(pg, errs, bad, tag, r, phone)
                    if snap and who == 'KR': shot(pg, 'laptop-fold-deadline.png')
            else:
                # ---- the phone: the strip changes the day; an item opens full screen and Back returns
                before = pg.evaluate("() => document.querySelector('#calDayH')?.innerText")
                r = pg.evaluate(CLICK, 'main .cal-strip a:not([aria-current])')
                after = pg.evaluate("() => document.querySelector('#calDayH')?.innerText")
                ok(r and 'd=' in r and before != after, f'{tag} the strip changes the day ({before} -> {after})')
                check(pg, errs, bad, tag, r, phone)
                if snap and who == 'KR': shot(pg, 'phone-week-another-day.png', full=True)
                pg.evaluate(GO, '#/calendar'); hid = ''
                for kind, sel in (('testimony', 'main .cal-pday a.cal-lt'), ('hearing', 'main .cal-pday a.cal-hr'), ('deadline', 'main .cal-pday a.cal-dl')):
                    if not pg.evaluate(f"() => !!document.querySelector('{sel}')"):
                        for i in range(2, 6):   # look along the strip for a day that has one
                            pg.evaluate(CLICK, f'main .cal-strip a:nth-child({i}):not([aria-current])')
                            if pg.evaluate(f"() => !!document.querySelector('{sel}')"): break
                    r = pg.evaluate(CLICK, sel)
                    if not r: continue
                    if kind == 'hearing': hid = r.split('?')[0].split('/')[-1]
                    st = pg.evaluate("() => ({ fold: !!document.querySelector('main .cal-fold'), solo: !!document.querySelector('main .cal-solo') })")
                    ok(st['solo'] and not st['fold'], f'{tag} a {kind} opens full screen ({st})')
                    check(pg, errs, bad, tag, r, phone)
                    if snap and who == 'KR': shot(pg, f'phone-{kind}.png', full=True)
                    back = pg.evaluate(BACK)
                    ok(back.startswith('#/calendar') and '/' not in back[len('#/calendar'):].split('?')[0], f'{tag} Back returns to the week ({back})')
                if hid:
                    pg.evaluate(GO, f'#/hearing/{hid}'); check(pg, errs, bad, tag, f'#/hearing/{hid}', phone)
                    if snap and who == 'KR': shot(pg, 'phone-hearing-alone.png', full=True)
            ctx.close()
    br.close()

n = len(res); f = res.count(False)
print(f'\n{n - f} PASS, {f} FAIL')
sys.exit(1 if f else 0)
