# staff8's Calendar (R-430, spec sections 1 and 8): the week, the folded week with a hearing, a testimony time or a deadline beside it,
# the hearing page on its own (#/hearing/<id>) and the phone's day strip, as six practice people at three sizes.
# On every page: no page or console error, no outside request (Google Fonts allowed), no sideways scroll, exactly one visible h1, at
# most one filled button in view, none of the words the style bans for e-cigarettes, no "&" in the words, and at 390 wide every visible button and link in <main> at least
# 44px tall (inline links inside running text are left out).
# The week matches staff7's calendar for the same person, view and week (Mine, Everyone, a teammate; this week and next): every hearing
# staff7 shows is on staff8's week on the same day, every testimony time (t-<bill>-<hearing>) staff7 lists is on it once, and nothing more.
# Switch week-list (R-434): the phone's week is one list, the strip jumping to a day, ?d= and Back landing, the earlier days behind one
# line; with &off=week-list the one-day phone is checked as before.
# Then: picking a letter folds the week to its day with that letter marked; Whole week goes back; the arrows and Today change the week;
# "I'm going" says so in a toast and Undo takes it back; Escape closes the teammate list and stays; the phone's strip changes the day;
# #/hearing/<id> draws the Calendar's own hearing page (the day folded beside it on a laptop) and Back leaves for where it came from.
# The fixes of 8 Dec (KR): at 1440x900 the week shows its first hearings, the day head is one short line with the deadline as a chip,
# and a letter card tells one colour story (WALKH-C3); a past hearing says what happened, our testimony, then when and where (WALKH-3);
# "Open the letter" is not on the Calendar's pages and a row has at most two actions (WALKH-4, S2, C11); the hearing page says the
# time, the room and "Late" once each (C6); state words and times are regular weight (C8); section headings use --h2 or --h3.
# Fix round 2 (KR): the week's hearing card names its one or two bills by number on one line, the names on hover (C1); who approves
# HB 1523 is said the letter page's way, the main approvers then the stand-ins in brackets, avatars in that order (C2); the week's
# sentence names Thursday's deadline (C3, laptop and phone); the folded day's earlier and later links read "Tue" in the week and
# "Thu, Mar 12" across it (C4).
# R-431 (LINKS): no Calendar page links to staff7 or names it; the hearing page's committee names its lawmakers, each opening their own
# page in staff8 (#/lawmaker/<id>).
# R-431 check L1: on a coming hearing an admin (NT, JS) has "Add a teammate" under who is going, as staff7's hearing page has: a fold of
# the team's names, the viewer first; a name puts that person on the list (said in a toast, with Undo) and again takes them off; the fold
# stays open and the name keeps the focus through the redraw; Escape closes the fold and stays. Nobody else sees it.
# R-431 fix round (WALKL-1, WALKA-1): a bill we only monitor, or with no position, has no testimony planned (the steps hold no write step
# for it), so it is never a testimony time on the week, nor a letter that "you" write: its hearing still shows, as a hearing. Here staff8
# differs from staff7 on purpose: staff7's week lists a testimony time for those bills although its steps hold none, so the match below
# leaves them out of staff7's testimony times. Every letter on the week is a planned one, and every letter that waits on the viewer's
# writing is a step of theirs. James's SB 17 hearing page says "No testimony is planned for this hearing." in the bill page's words.
#   python3 tests/staff8_calendar.py [base] [--quick] [--shots]
#   base defaults to http://127.0.0.1:8872 ; --quick is KR only at 1440x900 and 390x844 ; --shots saves the pages into shots-r431/links/calendar-*
import os, re, sys
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
QUICK, SHOTS = '--quick' in sys.argv, '--shots' in sys.argv
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['KR'] if QUICK else ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (390, 844)] if QUICK else [(1440, 900), (1280, 800), (390, 844)]
THIS, NEXT = '2026-03-16', '2026-03-23'   # the practice clock stands at Mon 16 Mar 2026, 9:00 AM in Honolulu
SHOT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots-r431', 'links')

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
    banned: (words.match(/\\bvap(e|es|ing)\\b/gi) || []).length, amp: (words.match(/[^\\s]* & [^\\s]*/g) || []).slice(0, 3), title: document.title,
    s7: [...main.querySelectorAll('a[href*="staff7"]')].length, words7: /staff7/i.test(words) }; }"""
# staff7's own calendar model for the same person, view and week, beside what staff8's week shows
XCHECK = """async ([who, w]) => {
  const [{ calendarModel }, { stepsFor }, { S }, { draftFor }] = await Promise.all([import('/staff7/calendar.js'), import('/staff7/steps.js'), import('/staff6/data.js'), import('/staff7/bill_words.js')]);
  // WALKL-1: only letters the steps plan (a position other than Monitor, or a letter sent, sent back or filed) are testimony times
  const planned = r => (!!r.b.position && r.b.position !== 'monitor') || (d => !!d && (d.status === 'filed' || !!d.submitted_at || !!d.review_note))(draftFor(r.h, r.b));
  const me = window.__staff8.ctx.me, people = S.advocates.filter(a => a.is_active !== false), q = new URLSearchParams();
  if (who) q.set('who', who === 'everyone' ? 'all' : who); if (w) q.set('w', w);   // staff7 calls Everyone 'all'
  const m = calendarModel({ me, open: stepsFor(me), rt: { r: 'calendar', name: 'calendar', id: '', parts: [], q }, people, phone: false }).weekOf;
  const num = b => String(b.bill_number).replace(/\\s/g, ''), last = a => decodeURIComponent(a.getAttribute('href').split('?')[0].split('/').pop());
  const want = { mon: m.mon, hear: m.sits.map(s => `${s.h.id}@${s.day}`).sort(), due: [...new Set(m.tds.flatMap(g => g.rows.filter(planned).map(r => `t-${num(r.b)}-${r.h.id}`)))].sort() };
  // the laptop's grid, or (switch week-list) the phone's one list, where only what is on screen to scroll to counts
  const shown = e => e.getBoundingClientRect().height > 0, all = s => [...document.querySelectorAll(`main .cal-wk ${s}, main .cal-plist ${s}`)].filter(shown);
  const got = { hear: all('a.cal-hr').map(a => `${last(a)}@${a.closest('[data-day]')?.dataset.day || a.closest('.cal-day').getAttribute('aria-labelledby').slice(3)}`).sort(),
    due: all('a.cal-lt').map(last).sort() };
  return { want, got }; }"""

# WALKL-1, WALKA-1: on the person's own week, every letter is planned (the rule written here on its own, from the steps) and every open
# letter waiting on the viewer's writing is a write step of theirs; on the screen no letter is a bill with no testimony planned
PLANNED = """async () => { const ctx = window.__staff8.ctx, { S } = await import('/staff6/data.js'), { draftFor } = await import('/staff7/bill_words.js'), C = await import('/staff8/calendar_model.js');
  const steps = ctx.steps(), me = ctx.me.id, probs = [], takes = b => !!b && !!b.position && b.position !== 'monitor';
  const sent = (b, h) => { const d = h ? draftFor(h, b) : null; return !!d && (d.status === 'filed' || !!d.submitted_at || !!d.review_note); };
  const num = b => String(b.bill_number).replace(/\\s/g, ''), wm = C.weekModel(ctx, C.whoFrom('', ctx));
  for (const L of wm.letters) {
    if (!takes(L.b) && !sent(L.b, L.h)) probs.push(`no testimony planned: ${num(L.b)}`);
    if (L.open && L.ids.includes(me) && ['not-started', 'writing', 'sent-back'].includes(L.st.base) && !steps.some(s => (s.kind === 'write' || s.kind === 'resubmit') && s.bill && s.bill.id === L.b.id && s.hearing && String(s.hearing.id) === String(L.h.id)))
      probs.push(`yours to write with no write step: ${num(L.b)}`); }
  for (const a of document.querySelectorAll('main a.cal-lt')) { const k = /t-([A-Za-z]+\\d+)-([^?]+)/.exec(decodeURIComponent(a.getAttribute('href') || '')); if (!k) continue;
    const b = (S.bills || []).find(x => num(x) === k[1]), h = (S.hearings || []).find(x => String(x.id) === k[2]);
    if (b && !takes(b) && !sent(b, h)) probs.push(`on screen: ${k[1]}`); }
  return { probs, n: wm.letters.length, lt: [...document.querySelectorAll('main a.cal-lt .cal-no')].map(e => e.innerText.trim()),
    hr: [...document.querySelectorAll('main a.cal-hr')].map(a => (a.getAttribute('title') || '') + ' ' + a.innerText).join(' | ') }; }"""
MONITOR = {'JM': ['SB 17'], 'KR': ['HB 1878', 'HB 1864']}   # (Kris leads the bills without a coalition since R-441) bills we only monitor with a hearing this week: hearings, never testimony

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
    if c['s7'] or c['words7']: probs.append('links to staff7 or names it')   # R-431: nothing in staff8 links to staff7
    ok(not probs, f"{tag} {h}" + (f" [{c['h1'][0]}]" if len(c['h1']) == 1 else '') + (': ' + ' ;; '.join(probs) if probs else ''))
    del errs[:]; del bad[:]

def shot(pg, name, full=False):
    if SHOTS:
        pg.evaluate(FONTS); pg.wait_for_timeout(250)
        pg.screenshot(path=os.path.join(SHOT_DIR, 'calendar-' + name), full_page=full)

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

PAST, TODAY_H, DUE = '09065cbd-cac9-4b6e-b5d3-703fd14b3c70', '8cf53ba8-df76-4834-b789-e98bf65db85c', 't-HB1562-8cf53ba8-df76-4834-b789-e98bf65db85c'
TUE_H, DUE_AP = 'dc759486-df75-4aa8-9760-26ac0e49cec3', 't-HB1523-dc759486-df75-4aa8-9760-26ac0e49cec3'   # Tuesday's hearing; its HB 1523 letter waits on approval
DL_SAYS = 'Thursday is the first committee deadline.'
AP_SAYS = 'With you or Nate for approval by today at 11:00 AM (Jaylen or Jess can stand in).'
# round 2: the week's sentence, its hearing cards' bill line, HB 1523's card (read-out words and avatars), the folded day's step links
WK2 = """() => { const lt = [...document.querySelectorAll('main a.cal-lt')].find(a => a.textContent.includes('HB 1523'));
  return { lede: document.querySelector('main .lede')?.innerText || '',
    hrs: [...document.querySelectorAll('main .cal-wk a.cal-hr')].map(a => { const m = a.querySelector('.cal-m'); return { m: m.innerText.trim(), h: Math.round(m.getBoundingClientRect().height), title: a.title }; }),
    ap: lt ? { vh: lt.querySelector('.vh')?.textContent || '', av: [...lt.querySelectorAll('.cal-av .av')].map(e => e.textContent.trim()) } : null,
    steps: [...document.querySelectorAll('main .cal-sn .cal-step')].map(a => a.innerText.trim()) }; }"""
def round2(pg, tag):
    """Fix round 2 on a laptop, as KR: C1 to C4."""
    pg.evaluate(GO, '#/calendar'); pg.evaluate(FONTS); k = pg.evaluate(WK2)
    c1 = [x for x in k['hrs'] if not (re.fullmatch(r'(HB|SB) \d+( and (HB|SB) \d+)?|\d+ bills', x['m']) and x['h'] <= 24 and (' · ' in x['title'] or x['m'].endswith('bills')))]
    ok(k['hrs'] and not c1, f"{tag} C1: each hearing in the week names its bill on one line, the name on hover ({[x['m'] for x in k['hrs']]}{' ;; not so: ' + str(c1) if c1 else ''})")
    ok(k['lede'].endswith(' ' + DL_SAYS), f"{tag} C3: the week's sentence names Thursday's deadline ({k['lede']})")
    ok(k['ap'] and k['ap']['vh'] == '. With you or Nate (Jaylen or Jess can stand in)' and k['ap']['av'] == ['KR', 'NT'],
       f"{tag} C2: HB 1523's card names who approves the letter page's way, avatars in that order ({k['ap']})")
    pg.evaluate(GO, f'#/calendar/due/{DUE_AP}'); t = pg.evaluate("() => document.querySelector('#calCard')?.innerText || ''")
    ok(AP_SAYS in t, f"{tag} C2: HB 1523's testimony page says '{AP_SAYS}' ({' / '.join(l for l in t.splitlines() if 'With' in l)})")
    pg.evaluate(GO, f'#/calendar/hearing/{TUE_H}'); t = pg.evaluate("() => [...document.querySelectorAll('main .cal-lr-w')].map(e => e.innerText).join(' / ')")
    ok(AP_SAYS in t, f"{tag} C2: Tuesday's hearing page says the same ({t})")
    s1 = pg.evaluate(WK2)['steps']; pg.evaluate(GO, f'#/calendar/due/{DUE}'); s2 = pg.evaluate(WK2)['steps']
    ok(s1 == ['Mon', 'Wed'] and s2 == ['Thu, Mar 12', 'Tue'], f"{tag} C4: the folded day's links say the weekday in this week, the weekday and date across it ({s1}, {s2})")
WEEK = """() => { const cs = e => getComputedStyle(e), wk = document.querySelector('main .cal-wk'), hr = document.querySelector('main .cal-c2 a.cal-hr');
  const chip = document.querySelector('main .cal-wk a.cal-chip'), lts = [...document.querySelectorAll('main .cal-wk a.cal-lt')], card = cs(wk).backgroundColor;
  return { hr: hr ? Math.round(hr.getBoundingClientRect().bottom) : 9999, vh: innerHeight, top: Math.max(...[...document.querySelectorAll('main .cal-top')].map(e => Math.round(e.getBoundingClientRect().height))),
    chip: chip ? { h: Math.round(chip.getBoundingClientRect().height), title: chip.title } : null,
    fills: lts.filter(a => cs(a).backgroundColor !== card).length, rings: lts.filter(a => /rgb[(]194, 60, 28[)]|rgb[(]251, 231, 222[)]/.test(cs(a).boxShadow + ' ' + cs(a).borderColor)).length,
    mine: lts.some(a => a.classList.contains('is-mine')) && lts.filter(a => a.classList.contains('is-mine')).every(a => cs(a).boxShadow.includes('inset')),
    bold: lts.concat([...document.querySelectorAll('main .cal-wk a.cal-hr')]).filter(a => +cs(a.querySelector('.cal-t b')).fontWeight > 400).length, dh: cs(document.querySelector('main .cal-dh')).fontFamily.includes('Fraunces') }; }"""
PAGE = """() => { const a = document.querySelector('main .cal-pg'), tx = a.innerText, n = re => (tx.match(re) || []).length;
  return { hs: [...a.querySelectorAll('.sec-h')].map(h => h.childNodes[0].textContent.trim()), tx, open: n(/Open the letter/g), late: n(/\\b[Ll]ate\\b/g), room: n(/Room \\d+/g),
    acts: Math.max(0, ...[...a.querySelectorAll('.cal-lr-a')].map(x => x.querySelectorAll('a, button').length)), issRow: !!a.querySelector('.cal-lr a[href^="#/issue/"]'),
    issBg: !!a.querySelector('#calBg a[href^="#/issue/"]'), heavy: [...a.querySelectorAll('.state')].filter(e => +getComputedStyle(e).fontWeight > 400).length,
    rh: a.querySelector('.cal-rh') ? getComputedStyle(a.querySelector('.cal-rh')).fontFamily.includes('Fraunces') : null, card: a.querySelectorAll('#calCard .btn').length }; }"""
def fixes(pg, errs, bad, tag, wide):
    """The fixes of 8 Dec, as KR on a laptop (C3 only where it was found: 1440x900)."""
    if wide:
        pg.evaluate(GO, '#/calendar'); g = pg.evaluate(WEEK)
        ok(g['hr'] <= g['vh'] and g['top'] <= 56 and g['chip'] and g['chip']['h'] <= 30 and g['chip']['title'] and not g['fills'] and not g['rings'] and g['mine'] and not g['bold'] and g['dh'],
           f'{tag} C3: the first hearings in view, a one-line day head with the deadline chip, one colour story, regular times ({g})')
    pg.evaluate(GO, f'#/calendar/hearing/{PAST}'); check(pg, errs, bad, tag, f'#/calendar/hearing/{PAST}', False); t = pg.evaluate(PAGE)
    ok(t['hs'] == ['What happened', 'Our testimony', 'When and where', 'The chair', 'Background'] and all(x in t['tx'] for x in ('Passed, no changes', 'Passed with changes', 'Filed by you', 'Watch the recording', 'Thursday, February 26 at 10:00 AM'))
       and t['tx'].count('10:00 AM') == 1 and t['room'] == 1 and 'I’m going' not in t['tx'], f"{tag} WALKH-3: a past hearing says what happened, our testimony, when and where ({t['hs']})")
    pg.evaluate(GO, f'#/calendar/hearing/{TODAY_H}'); check(pg, errs, bad, tag, f'#/calendar/hearing/{TODAY_H}', False); t = pg.evaluate(PAGE)
    ok(t['hs'] == ['Are we ready?', 'How to get there', 'The chair', 'Background'] and t['open'] == 0 and t['acts'] <= 2 and not t['issRow'] and t['issBg'],
       f"{tag} WALKH-4, S2, C11: no 'Open the letter' on the hearing page, at most two actions a row, the issue in Background ({t['open']}, {t['acts']}, {t['issRow']}, {t['issBg']})")
    ok(t['tx'].count('1:10 PM') == 1 and t['room'] == 1 and t['late'] == 1, f"{tag} C6: the hearing page says the time, the room and Late once each ({t['tx'].count('1:10 PM')}, {t['room']}, {t['late']})")
    ok(t['heavy'] == 0 and t['rh'], f"{tag} C8 and headings: state words regular, the box heading in Fraunces ({t['heavy']}, {t['rh']})")
    # R-431: the committee's chair, vice chair and members each open the lawmaker's own page in staff8, in this tab
    lm = pg.evaluate("() => [...document.querySelectorAll('main .cal-cm a')].filter(a => !/^tel:/.test(a.getAttribute('href'))).map(a => [a.getAttribute('href'), a.target || ''])")
    ok(lm and all(re.match(r'^#/lawmaker/[^/?#]+$', h) and not tg for h, tg in lm), f"{tag} R-431: the committee's lawmakers open #/lawmaker/<id> ({len(lm)}: {[h for h, _ in lm[:2]]})")
    pg.evaluate(GO, f'#/calendar/due/{DUE}'); check(pg, errs, bad, tag, f'#/calendar/due/{DUE}', False); t = pg.evaluate(PAGE)
    ok(t['open'] == 0 and t['card'] == 1 and t['late'] == 1, f"{tag} WALKH-4, S2: the picked testimony has one action and no 'Open the letter'; Late once ({t['open']}, {t['card']}, {t['late']})")
    # S11: a bill page's link to a hearing opens the Calendar's page, and Back goes back to the bill
    pg.evaluate(GO, '#/bill/HB1562'); pg.evaluate(GO, f'#/hearing/{TODAY_H}'); check(pg, errs, bad, tag, f'#/hearing/{TODAY_H}', False)
    st = pg.evaluate("() => ({ fold: !!document.querySelector('main .cal-fold'), h1: document.querySelector('main h1')?.innerText })")
    back = pg.evaluate(BACK)
    ok(st['fold'] and st['h1'] == 'Senate Health and Human Services' and back.startswith('#/bill/'), f'{tag} S11: #/hearing/<id> from a bill page is the folded Calendar page, and Back returns to the bill ({st}, {back})')

# R-431 check L1: an admin's "Add a teammate" on today's coming hearing (TODAY_H, 1:10 PM)
ADD = """t => { const d = document.querySelector('#calAdd'), b = t && document.getElementById(t), on = !!document.querySelector('#toast.on');
  return { add: !!d, open: !!d && d.open, sum: d ? d.querySelector('summary').innerText.trim() : '', who: document.querySelector('#calGoingWho')?.innerText || '',
    chips: d ? d.querySelectorAll('.cal-addn').length : 0, people: window.__staff8.ctx.people.length, me: d ? (d.querySelector('.cal-addn')?.textContent || '').trim() : '',
    pressed: b ? b.getAttribute('aria-pressed') : null, focus: document.activeElement?.id || document.activeElement?.tagName || '', hash: location.hash,
    toast: on ? document.querySelector('#toastMsg').innerText : '', undo: on && !document.querySelector('#toastUndo').hidden }; }"""
PRESSED = "([t, v]) => document.getElementById(t)?.getAttribute('aria-pressed') === v"
def add_mate(pg, errs, bad, tag, who, phone, snap):
    h = f'#/calendar/hearing/{TODAY_H}'
    pg.evaluate(GO, h); admin = pg.evaluate('() => !!window.__staff8.ctx.me.is_admin'); s = pg.evaluate(ADD, None)
    if not admin:
        ok(not s['add'], f'{tag} L1: Add a teammate is for an admin only (not shown to {who})'); return
    ok(s['add'] and not s['open'] and s['sum'] == 'Add a teammate' and s['chips'] >= s['people'] and s['me'].endswith('(you)'),
       f"{tag} L1: an admin has Add a teammate under who is going, folded, with the whole team, the viewer first ({s['chips']} names, first {s['me']!r})")
    before = s['who']
    pg.click('#calAdd > summary')
    t = pg.evaluate("() => [...document.querySelectorAll('#calAdd .cal-addn')].find(b => b.getAttribute('aria-pressed') === 'false' && !b.textContent.includes('(you)'))?.id || ''")
    first = pg.evaluate("t => (document.getElementById(t)?.textContent || '').trim().split(' ')[0]", t)
    pg.click('#' + t); pg.wait_for_function(PRESSED, arg=[t, 'true'], timeout=5000); s = pg.evaluate(ADD, t)
    ok(s['open'] and s['focus'] == t and first in s['who'] and s['toast'].startswith(f'{first} is going to the ') and s['undo'] and '&' not in s['toast'],
       f"{tag} L1: picking {first} puts them on the list, said with Undo; the fold stays open and the name keeps the focus ({s['who']} / {s['toast']})")
    check(pg, errs, bad, tag, h + ' with Add a teammate open', phone)
    if snap: shot(pg, f"{'phone' if phone else 'laptop'}-add-teammate-{who}.png")
    pg.click('#toastUndo'); pg.wait_for_function(PRESSED, arg=[t, 'false'], timeout=5000); s = pg.evaluate(ADD, t)
    ok(s['who'] == before and s['open'], f"{tag} L1: Undo takes {first} off the list again ({s['who']})")
    pg.click('#' + t); pg.wait_for_function(PRESSED, arg=[t, 'true'], timeout=5000)
    pg.click('#' + t); pg.wait_for_function(PRESSED, arg=[t, 'false'], timeout=5000); s = pg.evaluate(ADD, t)
    ok(s['who'] == before and s['toast'].startswith(f'{first} is not going to the ') and s['undo'], f"{tag} L1: picking {first} again takes them off, with Undo ({s['toast']})")
    pg.focus('#' + t); pg.keyboard.press('Escape'); pg.wait_for_timeout(150); s = pg.evaluate(ADD, t)
    ok(not s['open'] and s['hash'] == h and s['focus'] == 'SUMMARY', f"{tag} L1: Escape closes the fold and stays on the hearing (focus {s['focus']})")

# ---- switch week-list: the phone's week as one list
LIST = """() => { const secs = [...document.querySelectorAll('main .cal-plist .cal-pday')], ids = [...document.querySelectorAll('main [id]')].map(e => e.id), f = document.querySelector('main .cal-earlier'), a = document.activeElement;
  const strip = [...document.querySelectorAll('main .cal-strip a')];
  return { days: secs.flatMap(x => x.dataset.days.split(' ')), strip: strip.length, cur: strip.filter(x => x.hasAttribute('aria-current')).map(x => x.dataset.jump + ' ' + x.getAttribute('aria-current')),
    y: Math.round(scrollY), focus: a?.closest('.cal-pday')?.dataset.days || '', top: a?.closest('.cal-pday') ? Math.round(a.getBoundingClientRect().top) : null, tint: !!a?.classList.contains('cal-jumped'),
    room: secs.filter(x => x.style.minHeight).length, hash: location.hash, trail: history.length, twice: ids.filter((x, i) => ids.indexOf(x) !== i),
    runs: secs.filter(x => x.dataset.days.includes(' ')).map(x => x.innerText.trim()),
    apart: secs.filter((x, i) => i && [x, secs[i - 1]].every(z => z.querySelector('.cal-run, .cal-none') && !z.querySelector('.cal-tday')) && x.parentElement === secs[i - 1].parentElement).length,
    asks: strip.map(x => / for a hearing/.test(x.querySelector('.vh').textContent) ? x.dataset.jump : '').filter(Boolean),
    askdays: secs.filter(x => x.querySelector('.cal-ask')).map(x => x.dataset.day),
    lede: document.querySelector('main .lede')?.innerText || '',
    fold: f ? { open: f.open, said: f.querySelector('summary').innerText.trim(), days: [...f.querySelectorAll('[data-days]')].flatMap(x => x.dataset.days.split(' ')) } : null }; }"""
# each hearing row in the list says "We monitor it" exactly when it hears one bill and we only monitor that one (Mine)
WATCH = """() => { const S = window.__staff8.ctx.S, num = x => x.replace(/\\s/g, ''); let said = 0; const wrong = [];
  for (const a of document.querySelectorAll('main .cal-plist a.cal-hr')) { const nos = [...a.querySelectorAll('.cal-m .bn-no')].map(e => num(e.textContent.replace('·', '')));
    const want = nos.length === 1 && S.bills.find(b => num(b.bill_number) === nos[0])?.position === 'monitor', has = a.innerText.includes('We monitor it');
    if (has) said++; if (want !== has) wrong.push(nos.join() + (has ? ' says it' : ' does not')); }
  return { said, wrong }; }"""
# a jump has landed: the day asked for has the focus and the tint, and its heading is at the top of the screen
landed = lambda s, d: d in s['focus'] and s['top'] is not None and 0 <= s['top'] <= 24 and s['tint']
def tap(pg, d):
    pg.tap(f'main .cal-strip a[data-jump="{d}"]'); pg.wait_for_timeout(1300); return pg.evaluate(LIST)
def week_list(pg, errs, bad, tag, who, mate, snap):
    pg.evaluate(GO, '#/calendar'); s = pg.evaluate(LIST)
    ok(len(s['days']) == s['strip'] >= 5 and s['cur'] == [THIS + ' date'] and s['fold'] is None and not s['twice'] and not s['room'],
       f"{tag} list: every day of the week is on the page, only today marked, no added room on a plain visit ({s['days']}, {s['cur']}, room {s['room']})")
    ok('deadline.' not in s['lede'] and not s['apart'] and s['asks'] == s['askdays'], f"{tag} list: no deadline sentence, empty days in a row are one line ({s['runs']}), the strip says the asks ({s['asks']})")
    w = pg.evaluate(WATCH); ok(not w['wrong'], f"{tag} list: 'We monitor it' on the right hearings ({w['said']} said; {w['wrong'][:3]})")
    # ---- the strip jumps to a day, also the last ones, without leaving a trail in Back
    for d in (s['days'][-1], s['days'][2]):
        t = tap(pg, d)
        ok(landed(t, d) and t['cur'] == s['cur'] and t['hash'] == s['hash'] and t['trail'] == s['trail'] and not t['twice'],
           f"{tag} list: tapping {d} puts its heading at the top, today still the one marked, no new step in Back (top {t['top']}, focus {t['focus']}, {t['trail']}/{s['trail']})")
        pg.evaluate('() => window.__staff8.ctx.refresh()'); pg.wait_for_timeout(200); u = pg.evaluate(LIST)
        ok(u['y'] == t['y'] and d in u['focus'] and u['room'] == t['room'], f"{tag} list: the minute's redraw keeps the place after that jump ({t['y']} -> {u['y']}, room {t['room']} -> {u['room']})")
    # ---- an item and Back: the same place
    pg.evaluate(GO, '#/calendar?who=everyone'); pg.evaluate(GO, '#/calendar')
    if pg.evaluate("() => !!document.querySelector('main .cal-plist a.cal-hr')"):
        pg.evaluate("() => { const a = [...document.querySelectorAll('main .cal-plist a.cal-hr')].pop(); a.scrollIntoView({ block: 'center' }); }"); pg.wait_for_timeout(300)
        y = pg.evaluate('() => Math.round(scrollY)')
        r = pg.evaluate(CLICK, 'main .cal-plist [data-day]:last-of-type a.cal-hr, main .cal-plist a.cal-hr'); back = pg.evaluate(BACK); pg.wait_for_timeout(300)
        z = pg.evaluate('() => Math.round(scrollY)')
        ok(r and '/hearing/' in r and back == '#/calendar' and abs(z - y) <= 2, f'{tag} list: Back from a hearing returns to the same place ({y} -> {z}, {back})')
    # ---- ?d= lands on its day
    pg.goto(f'{BASE}/staff8.html?demo=1&as={who}#/calendar?d=2026-03-19'); pg.reload(); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.evaluate(FONTS); pg.wait_for_timeout(700)
    s = pg.evaluate(LIST)
    ok(landed(s, '2026-03-19') and s['cur'] == [THIS + ' date'], f"{tag} list: ?d= lands on Thursday (top {s['top']}, focus {s['focus']})")
    # ---- the other views, this week and next, all on the page at once and as staff7 has them
    for v, wk in [('', ''), ('', NEXT), ('everyone', ''), ('everyone', NEXT), (mate, ''), (mate, NEXT)]:
        q = '&'.join(x for x in [f'who={v}' if v else '', f'w={wk}' if wk else ''] if x)
        h = '#/calendar' + (f'?{q}' if q else '')
        pg.evaluate(GO, h); check(pg, errs, bad, tag, h, True); same_week(pg, tag + ' list', v, wk)
        t = pg.evaluate(LIST); ok(not t['apart'] and t['asks'] == t['askdays'] and len(t['days']) == t['strip'], f"{tag} list {h}: runs of empty days are one line ({t['runs']}), every day covered")
    if snap: pg.evaluate(GO, '#/calendar'); shot(pg, f'phone-list-{who}.png', full=True)

def moved(br, day, who, w=390, hgt=844, h='#/calendar'):
    """A phone with the practice clock moved to another day of March."""
    ctx = br.new_context(viewport={'width': w, 'height': hgt}, has_touch=True, is_mobile=True); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e, errs=errs: errs.append(str(e)))
    def clock(route):
        r = route.fetch(); route.fulfill(response=r, body=r.text().replace("'2026-03-16T09:00:00-10:00'", f"'2026-03-{day}T09:00:00-10:00'"))
    ctx.route('**/staff6/data.js*', clock)
    pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{h}'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.evaluate(FONTS); pg.wait_for_timeout(500)
    return ctx, pg, errs

def earlier(br):
    # ---- the first screen: the next day peeks in above the tab bar
    ctx, pg, errs = moved(br, 16, 'LR')
    k = pg.evaluate("""() => ({ tue: document.querySelector('#calD-2026-03-17').getBoundingClientRect().top,
      bar: Math.min(innerHeight, ...[...document.querySelectorAll('nav')].filter(e => getComputedStyle(e).position === 'fixed').map(e => e.getBoundingClientRect().top)) })""")
    ok(k['tue'] + 24 < k['bar'], f"390x844 LR: Tuesday's heading shows above the tab bar ({k})"); ctx.close()
    # ---- Wednesday: this week has days behind today
    ctx, pg, errs = moved(br, 18, 'KR'); s = pg.evaluate(LIST); f = s['fold']; T = '390x844 KR on Wednesday'
    ok(f and not f['open'] and f['said'].startswith('Earlier this week · ') and 'hearing' in f['said'] and f['days'] == [THIS, '2026-03-17'] and s['cur'] == ['2026-03-18 date'] and s['days'][2] == '2026-03-18',
       f"{T}: the earlier days sit behind one closed line, today marked ({f}, {s['cur']})")
    t = tap(pg, THIS)
    ok(t['fold']['open'] and landed(t, THIS), f"{T}: tapping Monday opens the earlier days and goes there (top {t['top']})")
    pg.evaluate('() => window.__staff8.ctx.refresh()'); pg.wait_for_timeout(200); u = pg.evaluate(LIST)
    ok(u['fold']['open'] and u['y'] == t['y'], f"{T}: the minute's redraw leaves them open ({u['fold']['open']}, {t['y']} -> {u['y']})")
    r = pg.evaluate(CLICK, 'main .cal-earlier a.cal-hr'); back = pg.evaluate(BACK); pg.wait_for_timeout(300); v = pg.evaluate(LIST)
    ok(r and back == '#/calendar' and v['fold']['open'], f"{T}: Back from an earlier hearing finds them still open ({back}, {v['fold']['open']})")
    pg.evaluate(GO, '#/calendar?w=2026-03-09'); p = pg.evaluate(LIST)
    ok(p['fold'] is None and len(p['days']) >= 5 and not any('yet' in x for x in p['runs']), f"{T}: a past week shows every day, and never says 'yet' ({p['days']}, {p['runs']})")
    ok(not errs, f'{T}: no page error {errs[:1]}'); ctx.close()
    # ---- empty earlier days (MR's Monday and Tuesday): no line to open, drawn when a jump asks
    for how in ('tap', '?d='):
        ctx, pg, errs = moved(br, 18, 'MR', h='#/calendar' if how == 'tap' else f'#/calendar?d={THIS}'); T = f'390x844 MR on Wednesday ({how})'
        if how == 'tap':
            s = pg.evaluate(LIST); ok(s['fold'] is None and s['days'][0] == '2026-03-18', f"{T}: empty earlier days are not drawn ({s['days']})")
            tap(pg, '2026-03-17')
        t = pg.evaluate(LIST)
        ok(t['days'][:2] == [THIS, '2026-03-17'] and t['runs'][:1] == ['Monday to Tuesday: nothing'] and landed(t, THIS), f"{T}: the jump draws their one line and lands on it (top {t['top']}, {t['runs']})")
        pg.evaluate('() => window.__staff8.ctx.refresh()'); pg.wait_for_timeout(200); u = pg.evaluate(LIST)
        ok(u['y'] == t['y'] and u['days'] == t['days'], f"{T}: and the minute's redraw keeps it ({t['y']} -> {u['y']})")
        ok(not errs, f'{T}: no page error {errs[:1]}'); ctx.close()
    # ---- Saturday: no day is left from today on
    ctx, pg, errs = moved(br, 21, 'KR'); s = pg.evaluate(LIST); T = '390x844 KR on Saturday'
    ok(s['fold'] and s['fold']['open'] and len(s['days']) == s['strip'], f"{T}: the week's days start open ({s['fold']})")
    ok(not errs, f'{T}: no page error {errs[:1]}'); ctx.close()

if SHOTS: os.makedirs(SHOT_DIR, exist_ok=True)
with sync_playwright() as p:
    br = p.chromium.launch()
    for w, hgt in SIZES:
        phone = w < 900
        for who in PEOPLE:
            tag, mate = f'{w}x{hgt} {who}', ('JS' if who != 'JS' else 'KR')
            snap = SHOTS and (w, hgt) in ((1440, 900), (390, 844))
            size = 'laptop' if w >= 900 else 'phone'
            ctx = br.new_context(viewport={'width': w, 'height': hgt}, has_touch=phone); errs = []; bad = []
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
            pl = pg.evaluate(PLANNED)
            ok(not pl['probs'], f"{tag} WALKL-1/WALKA-1: every letter on the week is planned, and every one waiting on my writing is my write step ({pl['n']} letters){': ' + '; '.join(pl['probs'][:3]) if pl['probs'] else ''}")
            if not phone:
                for no in MONITOR.get(who, []):
                    ok(no not in pl['lt'] and no in pl['hr'], f"{tag} WALKL-1/WALKA-1: {no}, a bill we only monitor, shows as a hearing and never as testimony due ({pl['lt']})")
            if who == 'JM' and (w, hgt) == (1440, 900):
                # James's SB 17 hearing: no testimony planned, in the bill page's words; its old testimony address says the same, with no clock
                hid = pg.evaluate("() => { const S = window.__staff8.ctx.S, b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'SB17'); return S.hearings.find(h => h.bill_id === b.id && new Date(h.scheduled_at) > Date.now()).id; }")
                pg.evaluate(GO, f'#/calendar/hearing/{hid}'); check(pg, errs, bad, tag, f'#/calendar/hearing/{hid}', phone)
                t = pg.evaluate("() => document.querySelector('main .cal-hearing')?.innerText || ''")
                ok('No testimony is planned for this hearing.' in t and 'We monitor this bill, so no testimony is planned.' in t and 'write it' not in t and 'Not started' not in t and 'See where it stands' not in t,
                   f'{tag} WALKL-1: the SB 17 hearing says no testimony is planned, in the bill page\'s words, with no writer and no state [{t[:160]!r}]')
                if snap: shot(pg, 'laptop-hearing-monitor-JM.png', full=True)
                pg.evaluate(GO, f'#/calendar/due/t-SB17-{hid}'); check(pg, errs, bad, tag, f'#/calendar/due/t-SB17-{hid}', phone)
                d = pg.evaluate("() => ({ t: document.querySelector('main .cal-due')?.innerText || '', clock: !!document.querySelector('main .cal-due .card-clock') })")
                ok('We monitor this bill, so no testimony is planned.' in d['t'] and not d['clock'] and 'write it' not in d['t'], f"{tag} WALKL-1: SB 17's testimony address says no testimony is planned, with no clock [{d['t'][:120]!r}]")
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
                    st = pg.evaluate("() => ({ fold: !!document.querySelector('main .cal-fold .cal-side .is-cur'), back: !!document.querySelector('main .cal-pg .backbar [data-back]'), h1: document.querySelector('main h1')?.innerText })")
                    ok(st['fold'] and st['back'], f'{tag} #/hearing/<id> is the Calendar’s hearing page, its day folded beside it, with Back (S11) ({st})')
                    if snap and who == 'KR': shot(pg, 'laptop-hearing-alone.png', full=True)
                pg.evaluate(GO, '#/calendar')
                r = pg.evaluate(CLICK, 'main .cal-wk a.cal-chip')
                if r:
                    check(pg, errs, bad, tag, r, phone)
                    if snap and who == 'KR': shot(pg, 'laptop-fold-deadline.png')
                if who == 'KR': fixes(pg, errs, bad, tag, (w, hgt) == (1440, 900)); round2(pg, tag)
            else:
                week_list(pg, errs, bad, tag, who, mate, snap and who == 'KR')
                # ---- switch off: the phone as it was, one day at a time
                pg.goto(f'{BASE}/staff8.html?demo=1&as={who}&off=week-list#/calendar'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.evaluate(FONTS)
                ok(pg.evaluate("() => !document.querySelector('main .cal-plist') && document.querySelectorAll('main .cal-pday').length === 1 && !document.querySelector('main [data-jump]')"), f'{tag} switched off: one day, as before')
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
                    ok(pg.evaluate("() => !!document.querySelector('main .cal-solo .backbar')"), f'{tag} #/hearing/<id> on a phone is the hearing page on its own, with Back')
                    if snap and who == 'KR': shot(pg, 'phone-hearing-alone.png', full=True)
                pg.evaluate(GO, '#/calendar')
                f = pg.evaluate("() => { const s = getComputedStyle(document.querySelector('#calDayH')); return [s.fontFamily.includes('Fraunces'), s.fontSize]; }")
                ok(f[0] and f[1] == '24px', f'{tag} the day heading uses --h2 ({f})')
                if who == 'KR':   # round 2 on the phone: the same sentence names the deadline; today's list says who approves HB 1523 the letter page's way
                    k = pg.evaluate(WK2)
                    ok(k['lede'].endswith(' ' + DL_SAYS) and k['ap'] and k['ap']['vh'] == '. With you or Nate (Jaylen or Jess can stand in)',
                       f"{tag} C3 and C2 on the phone ({k['lede']} ;; {k['ap']})")
            add_mate(pg, errs, bad, tag, who, phone, snap and who == 'NT')
            ctx.close()
    earlier(br)
    # R-431 final fix round (LETTER group), F7: a letter whose team time has gone ('now') is coral on the Calendar too, as its due box and
    # Home say it, however far the Capitol's deadline is (Kevin's SB 3076: his time went Sun 4:00 PM; the Capitol's deadline is today 2:00 PM)
    for w, hgt in [(1440, 900), (390, 844)]:
        ctx = br.new_context(viewport={'width': w, 'height': hgt}); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e, errs=errs: errs.append(str(e)))
        pg.goto(f'{BASE}/staff8.html?demo=1&as=KV#/calendar'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(400)
        k = pg.evaluate("""async () => { const C = await import('/staff8/calendar_model.js'), ctx = window.__staff8.ctx, wm = C.weekModel(ctx, C.whoFrom('', ctx));
          const L = wm.letters.find(L => String(L.b.bill_number).replace(/\\s/g, '') === 'SB3076' && L.open);
          const el = [...document.querySelectorAll('main .cal-lt')].find(e => /SB 3076/.test(e.textContent));
          return { when: L ? L.when : '', tone: L ? L.tone : '', cls: el ? el.className : '', text: el ? el.innerText.replace(/\\n+/g, ' | ').slice(0, 90) : '' }; }""")
        ok(k['when'] == 'now' and k['tone'] == 'hot' and (('t-hot' in k['cls']) if k['cls'] else w < 900), f"F7 {w} KV: SB 3076's letter on the Calendar is now, in coral ({k})")
        ok(not errs, f'F7 {w} KV calendar: no page error {errs[:1]}'); ctx.close()
    # R-431 last pass (HOME, X1 X2 X3 X9): the Calendar asks parts.js's one rule. Kris opposes SB 3025 (its approved letter is held), then Nate
    # gives the lead to James: the held letter wears the bill page's chip "Held until checked" (never "Held to check") and heldOf's line, at the
    # Capitol's deadline its check is due by (never "By", never "now"); it is "mine" only for whoever checks it, never by the held File step.
    # Kevin's steps whose team time has gone say "Now · by" the Capitol's deadline, and the week's and the hearing's sentences say it in the
    # rule's words (stepWhen), as Home and the step's own page do.
    LT = """no => { const el = [...document.querySelectorAll('main .cal-lt')].find(e => e.textContent.includes(no)); if (!el) return null; const st = el.querySelector('.state');
      return { t: el.querySelector('.cal-t b').innerText.trim(), mine: el.classList.contains('is-mine'), tone: [...el.classList].find(c => /^t-/.test(c)) || '',
        chip: st ? st.innerText.trim() : '', state: st ? st.dataset.state : '', vh: (el.querySelector('.vh') || {}).textContent || '' }; }"""
    LEDE = "() => (document.querySelector('main .cal-head .lede') || {}).innerText || ''"
    CARD = """() => { const c = document.querySelector('main #calCard'), seen = e => !!e && e.getBoundingClientRect().width > 0; if (!c) return null; const k = c.querySelector('.clock');
      return { clock: k ? k.innerText.replace(/\\n+/g, ' | ') : '', tone: k ? [...k.classList].find(x => ['hot', 'amber', 'calm'].includes(x)) || '' : '', state: (c.querySelector('.card-state') || {}).innerText || '',
        filled: [...c.querySelectorAll('.btn.filled')].filter(seen).map(b => b.innerText.trim()) }; }"""
    HROW = """no => { const li = [...document.querySelectorAll('main .cal-ready .cal-lr')].find(e => e.textContent.includes(no)); return li ? { chip: (li.querySelector('.state') || {}).innerText || '', w: (li.querySelector('.cal-lr-w') || {}).innerText || '' } : null; }"""
    HEAD = "() => (document.querySelector('main .cal-ready .cal-rh') || {}).innerText || ''"
    # a letter's two Calendar pages, from the Calendar's own week (Mine): its testimony time and its hearing
    KEYS = """async no => { const C = await import('/staff8/calendar_model.js'), x = window.__staff8.ctx, L = C.weekModel(x, C.whoFrom('', x)).letters.find(L => String(L.b.bill_number).replace(/\\s/g, '') === no && L.open);
      return L ? { due: '#/calendar/due/' + encodeURIComponent(L.key), hearing: '#/calendar/hearing/' + encodeURIComponent(L.h.id) } : null; }"""
    def gopen(who, w, hgt, h='#/calendar'):
        ctx = br.new_context(viewport={'width': w, 'height': hgt}); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e, errs=errs: errs.append(str(e)))
        pg.on('console', lambda m, errs=errs: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_FAILED' not in m.text else None)
        pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{h}'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(300)
        return ctx, pg, errs
    def gas(pg, who, h='#/calendar'):
        pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{h}'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(250)
    for w, hgt in [(1440, 900), (390, 844)]:
        T = f'G {w}x{hgt}'
        ctx, pg, errs = gopen('KR', w, hgt, '#/bill/SB3025'); k3025 = pg.evaluate(KEYS, 'SB3025')
        pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150); pg.locator('#b8p-oppose').check(); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
        pg.evaluate(GO, '#/calendar'); x = pg.evaluate(LT, 'SB 3025')
        ok(x and x['t'] == '10:00 AM' and x['mine'] and x['tone'] == 't-hot' and x['state'] == 'held' and x['chip'] == 'Held until checked' and 'Filing is held until you check it' in x['vh'],
           f"{T} KR after Oppose: the held letter is hers to check, 10:00 AM in coral, with the chip and heldOf's line ({x})")
        pg.evaluate(GO, k3025['due']); c = pg.evaluate(CARD)
        ok(c and c['clock'].startswith('59 min | left') and c['tone'] == 'hot' and c['state'].startswith('Held until checked') and 'Filing is held until you check it.' in c['state'] and c['filled'] == ['Check your testimony'],
           f"{T} KR due page: the check counts down to the deadline, held until you check it ({c})")
        pg.evaluate(GO, k3025['hearing']); r = pg.evaluate(HROW, 'SB 3025')
        ok(r and r['chip'] == 'Held until checked' and r['w'] == 'Filing is held until you check it.', f"{T} KR hearing page: the row says the hold one way ({r})")
        hd = pg.evaluate(HEAD)   # the cross-check's last polish: the heading said "The letter is due today 10:00 AM" above the held chip
        ok('is held until you check it; the Capitol’s deadline is today 10:00 AM.' in hd and 'is due today' not in hd, f"{T} KR hearing page: the heading says the letter is held, with its deadline ({hd!r})")
        gas(pg, 'NT', '#/bill/SB3025'); pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150)
        jm = pg.evaluate("() => { const o = [...document.querySelectorAll('#b8Lead option')].find(x => x.textContent.trim() === 'James'); return o ? o.value : ''; }")
        pg.select_option('#b8Lead', jm); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
        pg.evaluate(GO, '#/calendar?who=everyone'); x = pg.evaluate(LT, 'SB 3025')
        ok(x and x['t'] == '10:00 AM' and not x['mine'] and x['tone'] == 't-amber' and x['chip'] == 'Held until checked' and 'Filing is held until James checks it' in x['vh'],
           f"{T} NT Everyone: held until James checks it, amber, not Nate's ({x})")
        gas(pg, 'JM'); x = pg.evaluate(LT, 'SB 3025'); lede = pg.evaluate(LEDE)
        ok(x and x['mine'] and x['tone'] == 't-hot' and x['t'] == '10:00 AM' and 'Filing is held until you check it' in x['vh'] and 'One is yours, due today 10:00 AM.' in lede,
           f"{T} JM: the held letter is his to check by 10:00 AM, and the week says so ({x} ;; {lede[:140]})")
        gas(pg, 'KR'); x = pg.evaluate(LT, 'SB 3025')
        ok(x and not x['mine'] and x['tone'] == 't-amber' and x['t'] == '10:00 AM' and 'Filing is held until James checks it' in x['vh'], f"{T} KR after the lead moved: not hers, amber, held until James checks it ({x})")
        pg.evaluate(GO, k3025['due']); c = pg.evaluate(CARD)
        ok(c and c['clock'].startswith('Held | until checked | Filing is held until James checks it. The Capitol’s deadline is today 10:00 AM, in ') and c['tone'] == 'amber' and not c['filled'],
           f"{T} KR due page after the lead moved: the clock is held, amber, and offers her nothing to do ({c})")
        pg.evaluate(GO, k3025['hearing']); hd = pg.evaluate(HEAD)
        ok('is held until James checks it; the Capitol’s deadline is today 10:00 AM.' in hd, f"{T} KR hearing page after the lead moved: held until James checks it ({hd!r})")
        ok('Held to check' not in pg.evaluate("() => document.querySelector('main').innerText") and not errs, f'{T} never "Held to check"; no errors {errs[:2]}')
        ctx.close()
        # Kevin: his steps whose team time has gone, before and after Take it back on HB 1523
        ctx, pg, errs = gopen('KV', w, hgt); x = pg.evaluate(LT, 'SB 3076'); lede = pg.evaluate(LEDE)
        ok(x and x['t'] == 'Now · by 2:00 PM' and x['tone'] == 't-hot' and x['mine'] and 'the first is due now: the Capitol’s deadline is today 2:00 PM.' in lede and 'due today at 2:00 PM' not in lede,
           f"{T} KV (X3): SB 3076 is Now · by 2:00 PM, and the week says due now ({x} ;; {lede[:150]})")
        k3076 = pg.evaluate(KEYS, 'SB3076'); pg.evaluate(GO, k3076['hearing']); hd = pg.evaluate(HEAD); r = pg.evaluate(HROW, 'SB 3076')
        ok('is due now: the Capitol’s deadline is today 2:00 PM.' in hd and 'due today at 2:00 PM' not in hd and r and r['w'].startswith('You fix it now.'), f'{T} KV hearing page: the letter is due now ({hd!r} ;; {r})')
        pg.evaluate(GO, k3076['due']); c = pg.evaluate(CARD)
        ok(c and c['clock'].startswith('Now | The Capitol’s deadline is today 2:00 PM') and c['tone'] == 'hot' and c['filled'] == ['Resubmit'], f'{T} KV due page: Now, as the step page ({c})')
        lt = pg.evaluate("""() => { const S = window.__staff8.ctx.S, b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'HB1523'), d = (S.drafts[b.id] || []).find(x => x.status === 'review'); return '#/letter/' + b.id + '/' + d.hearing_id; }""")
        pg.evaluate(GO, lt); pg.locator('main .lt [data-act="take-back"]:visible').first.click()
        pg.wait_for_function("() => document.querySelector('main .lt')?.dataset.stage === '2'", timeout=8000); pg.wait_for_timeout(150)
        pg.evaluate(GO, '#/calendar'); x = pg.evaluate(LT, 'HB 1523')
        ok(x and x['t'] == 'Now · by 3:00 PM' and x['tone'] == 't-hot' and x['mine'], f'{T} KV after Take it back (X3): HB 1523 is Now · by 3:00 PM, in coral ({x})')
        ok(not errs, f'{T} KV: no errors {errs[:2]}')
        if SHOTS and w == 1440: shot(pg, 'G-KV-now-1440.png', full=True)
        ctx.close()
    br.close()

n = len(res); f = res.count(False)
print(f'\n{n - f} PASS, {f} FAIL')
sys.exit(1 if f else 0)
