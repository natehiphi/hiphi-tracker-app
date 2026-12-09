# staff8 Issues (R-430 spec sections 1 and 8; R-431 BUILD.md section 4, ISSUES): the Issues builder's own browser test.
# As NT, KR, JS, JM, KV and MR at 1440x900, 1280x800 and 390x844, on Issues (Mine, Everyone's, a teammate's), the session page (Mine and
# Everyone's), an issue page and a stopped issue's page: no page error, no console error, no request outside this server and Google Fonts,
# no sideways scroll, exactly one visible h1, at most one filled button in view, no link to staff7 inside the page (R-431: only the practice
# band's "Compare in staff7" does), and at 390 every visible button and link in <main> at least 44px tall (inline links inside running text
# left out). The minute's redraw runs once on each page. Then what the pages do:
#   - each group's count matches staff7's own Issues summary (staff7.html, the same practice person) for Mine, Everyone's and a teammate's
#     (a draft is not counted: staff7 lists drafts apart from its summary too)
#   - JM opens on his at-risk issue beside the list, with the one filled "Ask for a hearing" to #/do/ask-SB11-2026
#   - a phone: the list is the page; an issue opens full screen with "Back to Issues", and Back returns to the list; a team note's bill
#     number there takes a tap anywhere in 44px while its line looks as before (R-431 checker I-2)
#   - a laptop: picks beside the list take each other's place, so Back still says "Back to Issues"
#   - the find box narrows the list in place (a bill number, no match, Escape, Enter opens the first); the teammate list; the stopped fold
#   - a team note is added and taken back with Undo (practice memory only); a missing issue and unknown initials are said calmly
#   - fix round 2, P1: the time beside my step reads as Home's rows read it. KR's late HB 1562 letter is the amber "Late · until 1:10 PM"
#     with the late mark, never "Due"; HB 2116 and SB 3025 give the day and time and the exact time left (coral within hours); JM's ask too
#   - R-431: "Start a new issue" on the list opens #/issues/new (staff8's own form; tests/staff8_newissue.py covers it)
#   - R-431, changing an issue on its page (practice memory only; each change is taken back with Undo):
#       KR (she leads SNAP nutrition education): writes a goal (Escape closes the form first), talking points (2 lines are refused: 3 to 5),
#       puts SB 11 on with the bills editor and takes a bill off, opens and cancels the lead form, copies the public link
#       NT (admin): changes the words the public site shows ("Changed by"), the lead (to a teammate and back), and has "Change it in
#       public mode" to #/public/issue/<id>
#       JS (no lead, not an admin): sees none of the lead's or admin's change buttons, only Copy the link, the notes and Change the bills
#       (anyone on staff may put a bill on an issue or take it off, as in staff7's issue_edit.js)
# Screenshots of each page at 1440x900 and 390x844 go to shots-r431/issues/.
#   python3 tests/staff8_issues.py [base]        base defaults to http://127.0.0.1:8872
import os, re, sys
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
SHOTS = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots-r431', 'issues'))
SHOOT = {'JM', 'KR'}            # whose pages are photographed (at 1440x900 and 390x844)
JM_RISK = 'af1314ec-37df-4208-9823-438b79b2543e'   # JM's at-risk issue on the practice copy: Wildfire hazard map and brush clearing (SB 11)
KR_ISSUE = '9a70eb2b-91c3-4df0-a963-251b6401b2cd'  # KR leads it: SNAP nutrition education (no goal or points of its own on the practice copy)
# fix round 2, P1: an issue page's line beside my step, and what it must say at 9:00 AM on the practice clock (Home's rows: "Late · until
# 1:10 PM", "6 hr 59 min", "59 min", "23 hours"). Colours are tokens.css --gold (late, still accepted) and --coral (within hours).
DUE_LINES = [('KR', 'e336663a-0a6b-4dd2-a313-8f6ba0de2d10', 'Late · until 1:10 PM', 'late'),            # HB 1562: late, still accepted
             ('KR', 'b636541e-aef7-46e8-8a99-fb4b0cf38b50', 'Due today 4:00 PM · 6 hr 59 min left', ''),   # HB 2116
             ('KR', '8b1a1b4d-0699-4d8a-970e-4c4ff8d84a1f', 'Due now: the Capitol’s deadline is today 10:00 AM', 'hot'),    # SB 3025: her File step's own time has gone (R-431 last pass: stepWhen, as its page's "File now")
             ('JM', JM_RISK, 'Due tomorrow 8:30 AM · 23 hours left', '')]                                 # SB 11's ask
GOLD, CORAL = 'rgb(125, 91, 12)', 'rgb(194, 60, 28)'
DUE = """() => { const d = document.querySelector('#issPane .iss-due') || document.querySelector('main .iss-due'); if (!d) return null; const m = d.querySelector('.state');
  return { text: d.innerText.replace(/\\s+/g, ' ').trim(), state: m ? m.dataset.state : '', icon: !!(m && m.querySelector('svg')), color: getComputedStyle(m || d).color, hot: d.classList.contains('hot') }; }"""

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
    s7: [...main.querySelectorAll('a[href*="staff7"]')].map(a => a.getAttribute('href')).slice(0, 3),
    small: [...main.querySelectorAll('a, button')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.tagName) + ' "' + e.innerText.trim().slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)) }; }"""
COUNTS8 = "() => Object.fromEntries([...document.querySelectorAll('#issList .iss-g:not([data-g=drafts])')].map(g => [g.dataset.g, +g.querySelector('.iss-n').dataset.n]))"
COUNTS7 = """() => { const s = document.querySelector('#summ'); if (!s) return { total: 0, by: {} };
  const by = {}; s.querySelectorAll('a[id^="sum-"]').forEach(a => { by[a.id.slice(4)] = parseInt(a.textContent, 10); }); return { total: parseInt(s.textContent, 10), by }; }"""
VIS = "s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }"
TXT = "s => { const e = document.querySelector(s); return e ? e.innerText.trim() : null; }"
ISS = "([id, k]) => { const i = (window.__staff8.ctx.S.issues || []).find(x => String(x.id) === id); return i ? i[k] ?? null : 'missing'; }"
FOCUS = "() => document.activeElement && document.activeElement.id"
CHANGE_IDS = ['issLeadGo', 'issDescGo', 'issGoalGo', 'issTpGo', 'issPubGo']   # Change the bills is for anyone on staff (staff7 issue_edit.js)
# checker I-2: a team note's bill link on a phone. Its box, the height of the note's first line, and how many of three taps (its top edge,
# middle and bottom edge) reach the link rather than the words around it.
NOTE_LINKS = """() => [...document.querySelectorAll('#issNoteList .iss-nt-h a')].filter(a => a.getBoundingClientRect().width > 0).map(a => { a.scrollIntoView({ block: 'center' });
  const r = a.getBoundingClientRect(), x = r.left + r.width / 2, hit = y => { const e = document.elementFromPoint(x, y); return e === a || a.contains(e); };
  return { no: a.innerText.trim(), h: Math.round(r.height), line: Math.round(a.parentElement.getBoundingClientRect().height), hits: [r.top + 1, r.top + r.height / 2, r.bottom - 1].filter(hit).length }; })"""

def check(pg, errs, bad, tag, h, phone):
    pg.wait_for_timeout(250)   # the team's notes are read once per issue and drawn in when they land
    c = pg.evaluate(CHECK)
    pg.evaluate('() => window.__staff8.tick()')   # the minute's redraw (or the page's own tick) must not break the page
    pg.wait_for_timeout(60)
    c2 = pg.evaluate(CHECK)
    probs = []
    if errs: probs.append('errors: ' + ' | '.join(errs[:3]))
    if bad: probs.append('outside requests: ' + ', '.join(bad[:3]))
    if c['side'] > 0: probs.append(f"sideways scroll by {c['side']}px")
    if len(c['h1']) != 1: probs.append(f"{len(c['h1'])} visible h1 {c['h1']}")
    if c2['h1'] != c['h1']: probs.append(f"the minute's redraw changed the h1 {c2['h1']}")
    if len(c['filled']) > 1: probs.append(f"{len(c['filled'])} filled buttons in view {c['filled']}")
    if c['s7']: probs.append(f"links to staff7 in the page {c['s7']}")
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

def toast_text(pg):
    return pg.evaluate(TXT, '#toastMsg') or ''

def undo(pg, wait=300):
    pg.click('#toastUndo'); pg.wait_for_timeout(wait)

def staff7_counts(br, who, view):
    """staff7's own Issues summary for this person and view ('' Mine, 'all', or initials): { total, by: { risk: n, ... } }"""
    ctx = br.new_context(viewport={'width': 1440, 'height': 900})
    ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], lambda r: r.continue_() if 'fonts.g' in r.request.url else r.abort())
    pg = ctx.new_page()
    pg.goto(f"{BASE}/staff7.html?demo=1&as={who}#/issues{'?who=' + view if view else ''}")
    try:
        pg.wait_for_selector('html[data-ready]', timeout=60000)
        pg.wait_for_selector('#summ, .calmnote', timeout=20000)
        return pg.evaluate(COUNTS7)
    except Exception as e:
        return {'error': str(e)[:80]}
    finally:
        ctx.close()

def edits_kr(pg, tag, shot):
    """KR changes her own issue: the goal, the talking points, the bills, the lead form, the link (each change taken back with Undo)"""
    h = f'#/issue/{KR_ISSUE}'
    pg.evaluate(GO, h); pg.wait_for_selector('#issGoalGo', timeout=10000)
    goal = 'Keep SNAP-Ed classes funded in every county this session.'
    g0 = pg.evaluate(TXT, '#issGoalGo')
    pg.click('#issGoalGo'); pg.wait_for_selector('#issGoalIn'); f1 = pg.evaluate(FOCUS)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    ok(g0 == 'Write a goal' and f1 == 'issGoalIn' and not pg.evaluate(VIS, '#issGoalF') and pg.evaluate(FOCUS) == 'issGoalGo',
       f'{tag} {h}: "Write a goal" opens its form with the cursor in it, and Escape closes it back to the button: {g0!r} focus={f1} then {pg.evaluate(FOCUS)}')
    pg.click('#issGoalGo'); pg.wait_for_selector('#issGoalIn')
    pg.fill('#issGoalIn', goal); pg.click('#issGoalSave'); pg.wait_for_timeout(250)
    shown, t = pg.evaluate(TXT, '#issGoal') or '', toast_text(pg)
    ok(goal in shown and t.startswith('Goal saved.') and pg.evaluate(ISS, [KR_ISSUE, 'goal']) == goal and pg.evaluate(TXT, '#issGoalGo') == 'Change the goal',
       f'{tag} the goal is saved and shown, with Undo: {t!r}')
    undo(pg)
    ok(goal not in (pg.evaluate(TXT, '#issGoal') or '') and not pg.evaluate(ISS, [KR_ISSUE, 'goal']), f'{tag} Undo takes the goal back: {toast_text(pg)!r}')

    pts = ['SNAP-Ed reaches families in every county.', 'Classes cut food costs at home.', 'Federal money is matched, not lost.']
    tp0 = pg.evaluate(TXT, '#issTpGo')
    pg.click('#issTpGo'); pg.wait_for_selector('#issTpIn')
    pg.fill('#issTpIn', '\n'.join(pts[:2])); pg.click('#issTpSave'); pg.wait_for_timeout(200)
    err = pg.evaluate(TXT, '#issTpErr') or ''
    ok(tp0 == 'Write the issue’s own' and 'Write 3 to 5 points, one on each line, or none.' in err and pg.evaluate(VIS, '#issTpF'),
       f'{tag} two talking points are refused, the form stays: {tp0!r} {err!r}')
    pg.fill('#issTpIn', '\n'.join(pts)); pg.click('#issTpSave'); pg.wait_for_timeout(250)
    shown, t = pg.evaluate(TXT, '#issTp') or '', toast_text(pg)
    ok(all(p in shown for p in pts) and t.startswith('Talking points saved.') and not pg.evaluate(VIS, '#issTpF'), f'{tag} three talking points are saved and shown: {t!r}')
    undo(pg)
    ok(not any(p in (pg.evaluate(TXT, '#issTp') or '') for p in pts) and pg.evaluate(TXT, '#issTpGo') == 'Write the issue’s own', f'{tag} Undo takes the points back')

    on0 = pg.evaluate("() => document.querySelectorAll('#issBills a.bl-row').length")
    pg.click('#issBillsGo'); pg.wait_for_selector('#issPutIn'); f2 = pg.evaluate(FOCUS)
    pg.fill('#issPutIn', 'SB 11'); pg.wait_for_timeout(200)
    first = pg.evaluate("() => { const b = document.querySelector('#issPutRes [data-put]'); return b ? b.closest('li').innerText.replace(/\\s+/g, ' ').trim() : ''; }")
    if shot: shot('edit-bills')
    pg.click('#issPutRes [data-put]'); pg.wait_for_timeout(250)
    t = toast_text(pg)
    on = pg.evaluate("() => [...document.querySelectorAll('#issOnList li')].map(li => li.innerText.replace(/\\s+/g, ' ').trim())")
    ok(f2 == 'issPutIn' and 'SB 11' in first and t.startswith('Put SB 11 on SNAP') and any(x.startswith('SB 11') or ' SB 11 ' in f' {x} ' for x in on),
       f'{tag} the bills editor finds SB 11 and puts it on: focus={f2} first={first[:60]!r} {t!r} on={on[:4]}')
    undo(pg)
    on = pg.evaluate("() => [...document.querySelectorAll('#issOnList li')].map(li => li.innerText.replace(/\\s+/g, ' ').trim())")
    ok(not any(' SB 11 ' in f' {x} ' for x in on), f'{tag} Undo takes SB 11 off again: {toast_text(pg)!r}')
    n1 = pg.evaluate("() => document.querySelectorAll('#issOnList [data-off]').length")
    if n1:
        pg.click('#issOnList [data-off]'); pg.wait_for_timeout(250); t = toast_text(pg)
        n2 = pg.evaluate("() => document.querySelectorAll('#issOnList [data-off]').length")
        undo(pg); n3 = pg.evaluate("() => document.querySelectorAll('#issOnList [data-off]').length")
        ok(t.startswith('Took ') and ' off SNAP' in t and n2 == n1 - 1 and n3 == n1, f'{tag} Take off, then Undo puts it back: {t!r} {n1}->{n2}->{n3}')
    else:
        ok(False, f'{tag} the issue has no bill to take off')
    pg.click('#issBillsDone'); pg.wait_for_timeout(150)
    ok(not pg.evaluate(VIS, '#issPut') and pg.evaluate("() => document.querySelectorAll('#issBills a.bl-row').length") == on0 and pg.evaluate(FOCUS) == 'issBillsGo',
       f'{tag} Done closes the editor and the bills are as they were ({on0})')

    pg.click('#issLeadGo'); pg.wait_for_selector('#issLeadSel')
    opts = pg.evaluate("() => [...document.querySelectorAll('#issLeadSel option')].map(o => o.textContent.trim())")
    dis = pg.evaluate("() => document.querySelector('#issLeadSave').disabled")
    pg.click('#issLeadX'); pg.wait_for_timeout(150)
    ok(len(opts) >= 5 and dis and not pg.evaluate(VIS, '#issLeadF'), f'{tag} the lead can change the lead; Save waits for a new name; Cancel closes: {len(opts)} names, disabled={dis}')
    if pg.evaluate("() => !!document.querySelector('#issCopy')"):
        pg.click('#issCopy'); pg.wait_for_timeout(200); t = toast_text(pg)
        ok(t == 'Link copied.' or t.startswith('We could not copy the link. It is '), f'{tag} Copy the link: {t!r}')
    else:
        ok(False, f'{tag} SNAP nutrition education should be on the public site, with Copy the link')

def edits_nt(pg, tag, shot):
    """NT (admin) changes the words the public site shows and the lead, each taken back with Undo; Change it in public mode"""
    h = f'#/issue/{KR_ISSUE}'
    pg.evaluate(GO, h); pg.wait_for_selector('#issDescGo', timeout=10000)
    me = pg.evaluate('() => window.__staff8.ctx.me.id'); kr = pg.evaluate(ISS, [KR_ISSUE, 'owner_id']); d0 = pg.evaluate(ISS, [KR_ISSUE, 'description'])
    words = 'Teach families to cook healthy meals on a SNAP budget.'
    pg.click('#issDescGo'); pg.wait_for_selector('#issDescIn')
    pg.fill('#issDescIn', words)
    if shot: shot('edit-words')
    pg.click('#issDescSave'); pg.wait_for_timeout(250)
    t, by = toast_text(pg), pg.evaluate(TXT, '#issDescBy') or ''
    ok(t.startswith('Saved. The public site now shows these words.') and by.startswith('Changed by Nate') and pg.evaluate(ISS, [KR_ISSUE, 'description']) == words,
       f'{tag} {h}: an admin changes the public words, "Changed by" says who: {t!r} {by!r}')
    undo(pg)
    ok(pg.evaluate(ISS, [KR_ISSUE, 'description']) == d0 and toast_text(pg).startswith('Put back.'), f'{tag} Undo puts the public words back: {toast_text(pg)!r}')

    pg.click('#issLeadGo'); pg.wait_for_selector('#issLeadSel')
    val, name = pg.evaluate("() => { const s = document.querySelector('#issLeadSel'); const o = [...s.options].find(o => o.value && o.value !== s.value); return [o.value, o.textContent.trim()]; }")
    pg.select_option('#issLeadSel', val); pg.wait_for_timeout(60); pg.click('#issLeadSave'); pg.wait_for_timeout(250)
    t = toast_text(pg); want = 'You now lead this issue.' if val == me else f"{name.split(' ')[0]} now leads this issue."
    ok(t.startswith(want) and pg.evaluate(ISS, [KR_ISSUE, 'owner_id']) == val and pg.evaluate("() => !!document.querySelector('#toastUndo')"),
       f'{tag} an admin changes the lead, with Undo: {t!r} (wanted {want!r})')
    undo(pg)
    ok(pg.evaluate(ISS, [KR_ISSUE, 'owner_id']) == kr and 'Kris leads' in (pg.evaluate(TXT, '.iss-tags') or ''), f'{tag} Undo gives the lead back to Kris')
    href = pg.evaluate("() => document.querySelector('#issPubGo')?.getAttribute('href') || null")
    ok(href == f'#/public/issue/{KR_ISSUE}', f'{tag} an admin has "Change it in public mode": {href}')

def edits_js(pg, tag):
    h = f'#/issue/{KR_ISSUE}'
    pg.evaluate(GO, h); pg.wait_for_selector('#issAboutH', timeout=10000)
    try: pg.wait_for_selector('#issNoteOpen', timeout=10000)   # the team's notes are read once per issue and drawn in when they land
    except Exception: pass
    there = pg.evaluate("ids => ids.filter(id => document.getElementById(id))", CHANGE_IDS)
    has = pg.evaluate("() => ({ copy: !!document.querySelector('#issCopy'), notes: !!document.querySelector('#issNoteOpen'), bills: !!document.querySelector('#issBillsGo') })")
    ok(there == [] and all(has.values()),
       f'{tag} {h}: someone who neither leads nor is an admin sees none of the lead\'s change buttons, only Copy the link, the notes and Change the bills: {there} {has}')

os.makedirs(SHOTS, exist_ok=True)
with sync_playwright() as p:
    br = p.chromium.launch()
    for w, hgt in SIZES:
        phone = w < 900
        for who in PEOPLE:
            tag = f'{w}x{hgt} {who}'
            mate = 'JM' if who == 'KR' else 'KR'
            ctx = br.new_context(viewport={'width': w, 'height': hgt}); errs = []; bad = []
            try: ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=BASE)
            except Exception: pass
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
            shoot = who in SHOOT and (w, hgt) in [(1440, 900), (390, 844)]
            def snap(name, who=who):
                pg.evaluate(FONTS); pg.wait_for_timeout(150)
                if phone: pg.evaluate("() => document.querySelectorAll('.tabbar').forEach(t => { t.style.visibility = 'hidden'; })")   # a fixed bar would sit mid-page in a full-page picture
                pg.screenshot(path=os.path.join(SHOTS, f'{w}-{who}-{name}.png'), full_page=phone)
                if phone: pg.evaluate("() => document.querySelectorAll('.tabbar').forEach(t => { t.style.visibility = ''; })")
            def visit(h, name=''):
                pg.evaluate(GO, h); check(pg, errs, bad, tag, h, phone)
                if shoot and name: snap(name)

            # ---- every page: the list three ways, the session two ways, an issue, a stopped issue
            visit('#/issues', 'list')
            first_id = pg.evaluate("() => (document.querySelector('#issList li[data-issue]') || {}).dataset?.issue || ''")
            ng = pg.evaluate("() => { const a = document.querySelector('#issNewGo'); return a ? [a.innerText.trim(), a.getAttribute('href')] : null; }")
            ok(ng == ['Start a new issue', '#/issues/new'], f'{tag} the list starts a new issue in staff8: {ng}')
            visit('#/issues?who=everyone', 'everyone')
            if not first_id: first_id = pg.evaluate("() => (document.querySelector('#issList li[data-issue]') || {}).dataset?.issue || ''")
            stopped_id = pg.evaluate("() => (document.querySelector('#issList .iss-g[data-g=stopped] li[data-issue]') || {}).dataset?.issue || ''")
            visit(f'#/issues?who={mate}', 'teammate')
            visit('#/issues/session', 'session')
            visit('#/issues/session?who=everyone', 'session-everyone')
            if first_id: visit(f'#/issue/{first_id}', 'issue')
            if stopped_id: visit(f'#/issue/{stopped_id}?who=everyone', 'issue-stopped')

            # ---- the counts match staff7's (once per person, on a laptop)
            if w == 1440:
                for view, v7 in [('', ''), ('everyone', 'all'), (mate, mate)]:
                    pg.evaluate(GO, f"#/issues{'?who=' + view if view else ''}")
                    c8 = pg.evaluate(COUNTS8); c7 = staff7_counts(br, who, v7)
                    same = 'error' not in c7 and sum(c8.values()) == c7['total'] and all(c8.get(k, 0) == c7['by'].get(k, 0) for k in set(c8) | set(c7['by']))
                    ok(same, f"{tag} counts {view or 'mine'} match staff7: staff8 {c8} · staff7 {c7}")

            # ---- JM: opens on his at-risk issue, with the one filled "Ask for a hearing"
            if who == 'JM':
                pg.evaluate(GO, '#/issues')
                if not phone:
                    h = pg.evaluate("() => { const e = document.querySelector('#issPane #issPaneH'); return e ? [e.tagName, e.innerText.trim()] : null; }")
                    f = pg.evaluate("() => [...document.querySelectorAll('#issPane .btn.filled')].map(b => [b.innerText.trim(), b.getAttribute('href')])")
                    cur = pg.evaluate(TXT, '#issList a.row[aria-current] .row-t')
                    ok(h == ['H2', 'Wildfire hazard map and brush clearing'] and f == [['Ask for a hearing', '#/do/ask-SB11-2026']] and cur == 'Wildfire hazard map and brush clearing',
                       f'{tag} JM opens on his at-risk issue with one filled Ask for a hearing: {h} {f} current={cur}')
                else:
                    ok(pg.evaluate(VIS, '#issList') and not pg.evaluate(VIS, '#issPane'), f'{tag} on a phone the list is the page')
                    hh = nav_click(pg, f'#issList li[data-issue="{JM_RISK}"] a.row')
                    h1 = pg.evaluate("() => [...document.querySelectorAll('main h1')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.innerText.trim())")
                    back = pg.evaluate(TXT, '#issPane .backbar .back')
                    f = pg.evaluate("() => [...document.querySelectorAll('#issPane .btn.filled')].map(b => b.innerText.trim())")
                    ok(hh.startswith(f'#/issue/{JM_RISK}') and h1 == ['Wildfire hazard map and brush clearing'] and back == 'Back to Issues' and f == ['Ask for a hearing'] and not pg.evaluate(VIS, '#issList'),
                       f'{tag} an issue opens full screen with Back: {hh} {h1} back={back!r} filled={f}')
                    # checker I-2: each team note's bill number ("SB 11") takes a tap anywhere in 44px, in a line that looks as before
                    pg.wait_for_selector('#issNoteOpen', timeout=10000)
                    nl = pg.evaluate(NOTE_LINKS)
                    ok(nl and all(x['h'] >= 43.5 and x['line'] <= 26 and x['hits'] == 3 for x in nl),
                       f"{tag} each note's bill number is a 44px target and its line is still one line of words: {nl}")
                    hb = nav_click(pg, '#issPane .backbar .back')
                    ok(hb == '#/issues' and pg.evaluate(VIS, '#issList'), f'{tag} Back returns to the list: {hb}')
                # a team note, added and taken back (practice memory only)
                if w == 1440:
                    pg.evaluate(GO, f'#/issue/{JM_RISK}')
                    rows = pg.evaluate("() => [...document.querySelectorAll('#issPane a.bl-row')].map(a => [a.getAttribute('href'), a.querySelector('.bl-no').innerText.trim(), (a.querySelector('.bl-next') || {}).innerText || ''])")
                    ok(len(rows) == 1 and rows[0][0].startswith('#/bill/') and rows[0][1] == 'SB 11' and rows[0][2].startswith('Needs a hearing by'),
                       f"{tag} the issue's bills are the Bills page's rows, each with its next date and a link to its bill: {rows}")
                    pg.wait_for_selector('#issNoteOpen', timeout=10000)
                    pg.click('#issNoteOpen'); pg.wait_for_selector('#issNoteIn')
                    focused = pg.evaluate(FOCUS)
                    pg.fill('#issNoteIn', 'A test note from the Issues test.')
                    pg.click('#issNoteGo'); pg.wait_for_timeout(200)
                    top = pg.evaluate(TXT, '#issNoteList li')
                    toast = pg.evaluate(TXT, '#toastMsg')
                    ok(focused == 'issNoteIn' and top and 'A test note from the Issues test.' in top and 'This issue' in top and toast and toast.startswith('Note added'),
                       f'{tag} a note is added: focus={focused} top={top!r} toast={toast!r}')
                    pg.click('#toastUndo'); pg.wait_for_timeout(300)
                    gone = pg.evaluate("() => ![...document.querySelectorAll('#issNoteList li')].some(li => li.innerText.includes('A test note from the Issues test.'))")
                    ok(gone, f'{tag} Undo takes the note back')
                    check(pg, errs, bad, tag, f'#/issue/{JM_RISK} after a note', phone)

                    # the find box narrows the list in place
                    pg.evaluate(GO, '#/issues')
                    total = pg.evaluate("() => document.querySelectorAll('#issList li[data-issue]').length")
                    pg.fill('#issFind', 'SB 11'); pg.wait_for_timeout(100)
                    shown = pg.evaluate("() => [...document.querySelectorAll('#issList li[data-issue]')].filter(li => li.getBoundingClientRect().height > 0).map(li => li.dataset.issue)")
                    n = pg.evaluate(TXT, '#issList .iss-g[data-g=risk] .iss-n')
                    ok(shown == [JM_RISK] and n == '· 1 of 1' and not pg.evaluate(VIS, '#issSessRow'), f'{tag} find "SB 11" shows only its issue: {shown} {n}')
                    pg.fill('#issFind', 'zzqx'); pg.wait_for_timeout(100)
                    none = pg.evaluate(TXT, '#issNone')
                    ok(pg.evaluate(VIS, '#issNone') and none.startswith('No issue in this list matches'), f'{tag} find with no match says so: {none!r}')
                    pg.press('#issFind', 'Escape'); pg.wait_for_timeout(100)
                    back_all = pg.evaluate("() => [...document.querySelectorAll('#issList li[data-issue]')].filter(li => li.getBoundingClientRect().height > 0 || li.closest('details:not([open])')).length")
                    ok(pg.evaluate("() => document.querySelector('#issFind').value") == '' and back_all == total and pg.evaluate("() => location.hash") == '#/issues',
                       f'{tag} Escape clears the find box and stays on the page: {back_all} of {total}')
                    pg.fill('#issFind', 'wildfire'); pg.wait_for_timeout(100)
                    if shoot: pg.screenshot(path=os.path.join(SHOTS, f'{w}-{who}-find.png'))
                    before = pg.evaluate('() => location.hash'); pg.press('#issFind', 'Enter')
                    pg.wait_for_function('h => location.hash !== h', arg=before, timeout=10000); pg.wait_for_timeout(150)
                    ok(pg.evaluate("() => location.hash").startswith(f'#/issue/{JM_RISK}'), f'{tag} Enter opens the first issue found')
                    pg.click('#issFindX'); pg.wait_for_timeout(80)
                    ok(pg.evaluate("() => document.querySelector('#issFind').value") == '', f'{tag} the clear button empties the box')
                    del errs[:]; del bad[:]

            # ---- fix round 2, P1: the line beside my step on an issue, in Home's row words; a late letter is amber "Late", never "Due"
            for p_who, iid, want, kind in DUE_LINES:
                if p_who != who: continue
                h = f'#/issue/{iid}'
                pg.evaluate(GO, h); d = pg.evaluate(DUE) or {}
                tone_ok = (d.get('state') == 'late' and d.get('icon') and d.get('color') == GOLD) if kind == 'late' else (d.get('hot') and d.get('color') == CORAL) if kind == 'hot' else (not d.get('hot') and not d.get('state'))
                ok(d.get('text') == want and tone_ok, f'{tag} {h}: beside my step "{want}" ({kind or "calm"}): {d}')   # want for the late letter holds no "Due"
                check(pg, errs, bad, tag, h, phone)

            # ---- KR on a laptop: picks beside the list replace each other in Back's trail; the teammate list; the fold; a missing issue
            if who == 'KR' and w == 1440:
                pg.evaluate(GO, '#/'); pg.evaluate(GO, '#/issues')
                links = pg.evaluate("() => [...document.querySelectorAll('#issList li[data-issue] a.row')].map(a => a.getAttribute('href'))")
                a = nav_click(pg, f'#issList a.row[href="{links[0]}"]'); l1 = pg.evaluate(TXT, '#issPane .backbar .back')
                b = nav_click(pg, f'#issList a.row[href="{links[1]}"]'); l2 = pg.evaluate(TXT, '#issPane .backbar .back')
                s = nav_click(pg, '#issSessRow a.row'); l3 = pg.evaluate(TXT, '#issPane .backbar .back')
                r = nav_click(pg, '#issPane .backbar .back')
                ok(a == links[0] and b == links[1] and s.startswith('#/issues/session') and l1 == l2 == l3 == 'Back to Issues' and r == '#/issues',
                   f'{tag} picks beside the list take each other\'s place: {l1!r} {l2!r} {l3!r} back to {r}')
                pg.click('#issMate'); pg.wait_for_timeout(60)
                opened = pg.evaluate(VIS, '#issMates')
                first_mate = pg.evaluate("() => [...document.querySelectorAll('#issMates a')].map(a => [a.getAttribute('href'), a.querySelector('span:last-child').innerText.trim()])[0]")
                hm = nav_click(pg, f'#issMates a[href="{first_mate[0]}"]')
                seg = pg.evaluate(TXT, '#issMate')
                ok(opened and hm == first_mate[0] and seg == first_mate[1].split(' ')[0] and pg.evaluate("() => document.querySelector('#issMate').hasAttribute('aria-current')") and not pg.evaluate(VIS, '#issMates'),
                   f'{tag} the teammate list opens and picks: {hm} seg={seg!r}')
                pg.evaluate(GO, '#/issues')
                fold = pg.evaluate("() => { const d = document.querySelector('#issList details.iss-fold'); return d ? d.open : null; }")
                pg.click('#issList details.iss-fold > summary'); pg.wait_for_timeout(60)
                ok(fold is False and pg.evaluate("() => document.querySelector('#issList details.iss-fold').open"), f'{tag} Stopped this year is folded and opens')
                pg.click('#issList details.iss-fold > summary'); pg.wait_for_timeout(60)
                pg.evaluate(GO, '#/issue/no-such-issue')
                h1 = pg.evaluate("() => [...document.querySelectorAll('main h1')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.innerText.trim())")
                ok(h1 == ['We could not find that issue.'] and pg.evaluate("() => document.querySelectorAll('#issList li[data-issue]').length") > 0, f'{tag} a missing issue is said beside the list: {h1}')
                check(pg, errs, bad, tag, '#/issue/no-such-issue', phone)
                pg.evaluate(GO, '#/issues?who=ZZ')
                ok(pg.evaluate(VIS, '.iss-note-bad'), f'{tag} unknown initials are said, and the list is mine')
                pg.evaluate(GO, '#/issues/session')
                sess = pg.evaluate("""() => ({ h1: document.querySelector('#issPaneH').innerText, track: document.querySelectorAll('.iss-track li').length,
                  next: !!document.querySelector('#sNextH'), hear: document.querySelectorAll('#issPane a[href^="#/hearing/"]').length })""")
                m = re.match(r'.* · (\d+) hearings? in the next 7 days', sess['h1'])
                ok(sess['track'] == 6 and sess['next'] and m and int(m.group(1)) == sess['hear'], f'{tag} the session page: {sess}')
                pg.evaluate(GO, '#/issues?who=everyone')
                ok(pg.evaluate("() => document.querySelectorAll('#issList .row-r .av').length") > 0, f"{tag} Everyone's list shows each issue's lead")
                pg.evaluate(GO, '#/issues')
                ok(pg.evaluate("() => document.querySelectorAll('#issList .row-r .av').length") == 0, f'{tag} Mine shows no lead initials')
                del errs[:]; del bad[:]

            # ---- R-431: changing an issue on its page (last: practice memory only, each change taken back)
            shot = snap if (who in ('KR', 'NT') and (w, hgt) in [(1440, 900), (390, 844)]) else None
            try:
                if who == 'KR': edits_kr(pg, tag, shot)
                elif who == 'NT': edits_nt(pg, tag, shot)
                elif who == 'JS': edits_js(pg, tag)
            except Exception as e:
                ok(False, f'{tag} changing an issue stopped: {str(e)[:300]}')
            if who in ('KR', 'NT', 'JS'): check(pg, errs, bad, tag, f'#/issue/{KR_ISSUE} after the changes', phone)
            ctx.close()
    # ---- R-431 last pass (HOME): the issue page's move and its time ask parts.js's one rule. Kris opposes SB 3025 (its approved letter is held):
    # her move is Check your testimony, counting down to the letter's deadline (never "Due today 12:00 AM · 9 hr left", never File testimony);
    # once Nate gives the lead to James it is James's move and Kris has none on that bill. Kevin's SB 3076, and HB 1523 after Take it back, are
    # "Due now: the Capitol’s deadline is today ..." in coral, as their step pages' "Resubmit now" / "Send for approval now".
    MOVE = """() => { const a = document.querySelector('main .iss-acts'); if (!a) return null; const b = a.querySelector('.btn'), d = a.querySelector('.iss-due');
      return { btn: b ? b.innerText.trim() : '', href: b ? b.getAttribute('href') : '', due: d ? d.innerText.replace(/\\s+/g, ' ').trim() : '', hot: !!d && d.classList.contains('hot') }; }"""
    SB_ISSUE, KV_ISSUE, HB_ISSUE = '8b1a1b4d-0699-4d8a-970e-4c4ff8d84a1f', 'a26e0f87-9d98-4b8e-a326-517f0ec6aa7f', '257867b0-ada6-476b-8eaa-a4914e52da1c'
    def gopen(who, w, hgt, h):
        ctx = br.new_context(viewport={'width': w, 'height': hgt}); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e, errs=errs: errs.append(str(e)))
        pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{h}'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(300)
        return ctx, pg, errs
    for w, hgt in [(1440, 900), (390, 844)]:
        T = f'G {w}x{hgt}'
        ctx, pg, errs = gopen('KR', w, hgt, '#/bill/SB3025')
        pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150); pg.locator('#b8p-oppose').check(); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
        pg.evaluate(GO, f'#/issue/{SB_ISSUE}'); m = pg.evaluate(MOVE)
        ok(m and m['btn'] == 'Check your testimony · SB 3025' and m['href'].startswith('#/do/ck-SB3025-') and m['due'] == 'Due today 10:00 AM · 59 min left' and m['hot'],
           f'{T} KR after Oppose: the move is the check, 59 min to the letter\'s deadline, in coral ({m})')
        pg.goto(f'{BASE}/staff8.html?demo=1&as=NT#/bill/SB3025'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(250)
        pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150)
        jm = pg.evaluate("() => { const o = [...document.querySelectorAll('#b8Lead option')].find(x => x.textContent.trim() === 'James'); return o ? o.value : ''; }")
        pg.select_option('#b8Lead', jm); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
        pg.goto(f'{BASE}/staff8.html?demo=1&as=JM#/issue/{SB_ISSUE}'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(250); m = pg.evaluate(MOVE)
        ok(m and m['btn'] == 'Check your testimony · SB 3025' and m['due'] == 'Due today 10:00 AM · 59 min left', f'{T} JM after the lead moved: the check is his move ({m})')
        pg.goto(f'{BASE}/staff8.html?demo=1&as=KR#/issue/{SB_ISSUE}'); pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_timeout(250); m = pg.evaluate(MOVE)
        ok(not m or 'SB 3025' not in m['btn'], f'{T} KR after the lead moved: the held File step is never her move ({m})')
        ok(not errs, f'{T} KR, NT, JM: no page error {errs[:2]}'); ctx.close()
        ctx, pg, errs = gopen('KV', w, hgt, f'#/issue/{KV_ISSUE}'); m = pg.evaluate(MOVE)
        ok(m and m['btn'] == 'Resubmit testimony · SB 3076' and m['due'] == 'Due now: the Capitol’s deadline is today 2:00 PM' and m['hot'], f'{T} KV SB 3076: due now, in coral ({m})')
        lt = pg.evaluate("""() => { const S = window.__staff8.ctx.S, b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'HB1523'), d = (S.drafts[b.id] || []).find(x => x.status === 'review'); return '#/letter/' + b.id + '/' + d.hearing_id; }""")
        pg.evaluate(GO, lt); pg.locator('main .lt [data-act="take-back"]:visible').first.click()
        pg.wait_for_function("() => document.querySelector('main .lt')?.dataset.stage === '2'", timeout=8000); pg.wait_for_timeout(150)
        pg.evaluate(GO, f'#/issue/{HB_ISSUE}'); m = pg.evaluate(MOVE)
        ok(m and m['btn'] == 'Write testimony · HB 1523' and m['due'] == 'Due now: the Capitol’s deadline is today 3:00 PM' and m['hot'], f'{T} KV HB 1523 after Take it back: due now, in coral ({m})')
        ok(not errs, f'{T} KV: no page error {errs[:2]}'); ctx.close()
    br.close()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes)')
sys.exit(1 if bad_n else 0)
