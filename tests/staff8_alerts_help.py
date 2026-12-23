# staff8 My alerts and Help (R-431, the ALERTS builder's own browser test).
# As NT, KR, JS, JM, KV and MR at 1440x900, 1280x800 and 390x844, on My alerts (#/alerts), Help (#/help), each guide, Where things are
# (#/help/where) and the Capitol's words (#/help/words): no page error, no console error, no request outside this server and Google Fonts,
# no sideways scroll, exactly one visible h1 (the same after the minute's redraw), at most one filled button in view, no link to staff7,
# and at 390 every visible button and link in <main> at least 44px tall (inline links inside running text left out). Then what they do:
#   - My alerts agrees with staff7's own page for the same person: the pick, the number of kinds, the deadline-times fold and its line
#   - each person: pick Email saves at once (every kind to email, "Saved. Alerts reach you by email.") and Undo puts back exactly what was saved
#   - KV (leads bills) and NT (admin): the email-off words on Email and Both ("Nate turns" / "you turn"); the practice line and the test's
#     practice words; an email-only test is held and offers "Send a test to Slack"; a kind ticked and Undo; a mixed choice says so and opens the
#     fold; the three deadline alerts (switch, the words beside it, a time, the hours and their error, a cleared time, the team's times) with
#     Undo; a refused save puts the choice back and says so; team email on and Slack not linked change the words; Back and Close
#   - Help: the guides each person can use (Approve testimony for approvers and second-look reviewers, Sort new bills as on Where things are), each guide opened from
#     Help with Back and Close, the guide's way to its place, Where things are (admins see Look over lead changes; every place opens a page of
#     staff8's own), the Capitol's words (18, as staff7's; the box narrows and marks, a miss is said, ?q= fills it), staff7's old addresses
#   - R-431 fix round: a test pressed 300 ms after a pick waits for that pick's save and keeps its answer (WALKF-1); the lawmaker guide names
#     the search box and Set (Change once known), and the screen agrees: the bar's box finds a lawmaker whose page says Set beside Not known,
#     and on a phone More has the search box at its top; the sort guide's four boxes and three buttons are on Sort new bills; public mode's
#     way back to the tracker is at the top (WALKF-4)
#   - R-431 re-score: while email to the team is off, a pick's toast says what the page says (Email: held, pick Both; Both: Slack until
#     email is on, "Nate turns" or "you turn"), and the choice saved is the one picked; with email on the toasts are as before (L3, P4).
#     The testimony guide names the letter's stages from letter_stages.js STAGES, the names the letter page's stepper shows (L8)
# Pictures of each page at 1440x900 and 390x844 go to shots-r431/alerts/.
#   python3 tests/staff8_alerts_help.py [base]        base defaults to http://127.0.0.1:8872
import os, sys, json
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
SHOTS = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots-r431', 'alerts'))
SHOOT = {'KV', 'NT'}
GUIDES = ['testimony', 'approve', 'ask', 'sort', 'lead', 'legislator', 'public', 'alerts']
TITLES = {'testimony': 'Write and file testimony', 'approve': 'Approve testimony', 'ask': 'Ask for a hearing', 'sort': 'Sort new bills',
          'lead': 'Lead a bill, or hand it on', 'legislator': 'Talk with a lawmaker', 'public': 'Change what the public sees', 'alerts': 'Set your alerts'}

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
    s7: main.querySelectorAll('a[href*="staff7"]').length,
    small: [...main.querySelectorAll('a, button')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.tagName) + ' "' + e.innerText.trim().slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)) }; }"""
TXT = "s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\\s+/g, ' ').trim() : null; }"
VIS = "s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }"
STATE = "() => JSON.stringify(window.__alerts7.state())"
PICKED = "() => (document.querySelector('input[name=alWhere]:checked') || {}).value || ''"
EMAIL_HELD = 'Saved. Email is not on yet, so these alerts are held. Pick Both to get them in Slack now.'
BOTH_OFF = 'Saved. Alerts reach you by Slack; email starts when {} it on.'
TOAST = "t => { const e = document.querySelector('#toast.on #toastMsg'); return !!e && e.textContent === t; }"

def check(pg, errs, bad, tag, h, phone):
    pg.wait_for_timeout(120)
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
    if c['s7']: probs.append(f"{c['s7']} links to staff7")
    if phone and c['small']: probs.append('under 44px: ' + '; '.join(c['small'][:6]))
    ok(not probs, f"{tag} {h}" + (f" [{c['h1'][0][:50]}]" if len(c['h1']) == 1 else '') + (': ' + ' ;; '.join(probs) if probs else ''))
    del errs[:]; del bad[:]

def toast_is(pg, text, timeout=3000):
    try: pg.wait_for_function(TOAST, arg=text, timeout=timeout); return True
    except Exception: return False

def nav_click(pg, sel):
    """click a link or button that changes the address, and wait for the new page to be drawn"""
    before = pg.evaluate('() => location.hash')
    pg.click(sel)
    pg.wait_for_function('h => location.hash !== h', arg=before, timeout=10000)
    pg.wait_for_timeout(250)
    return pg.evaluate('() => location.hash')

def undo(pg):
    pg.click('#toastUndo'); return toast_is(pg, 'Undone.')

def staff7_alerts(br, who):
    """staff7's own My alerts for this person: the pick, the kinds, the deadline-times fold and its line"""
    ctx = br.new_context(viewport={'width': 1440, 'height': 900})
    ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], lambda r: r.continue_() if 'fonts.g' in r.request.url else r.abort())
    pg = ctx.new_page()
    pg.goto(f'{BASE}/staff7.html?demo=1&as={who}#/me/alerts')
    try:
        pg.wait_for_selector('html[data-ready]', timeout=60000)
        pg.wait_for_selector('input[name=alWhere]', timeout=20000)
        return pg.evaluate("""() => ({ pick: (document.querySelector('input[name=alWhere]:checked') || {}).value || '', kinds: document.querySelectorAll('#alKinds tbody tr').length,
          times: !!document.querySelector('#alTimesB'), sum: (document.querySelector('#alTimesB .alsum') || {}).textContent || '' })""")
    except Exception as e:
        return {'error': str(e)[:80]}
    finally:
        ctx.close()

def staff7_words(br):
    ctx = br.new_context(viewport={'width': 1440, 'height': 900})
    ctx.route(lambda u: '127.0.0.1' not in u.split('/')[2], lambda r: r.continue_() if 'fonts.g' in r.request.url else r.abort())
    pg = ctx.new_page()
    pg.goto(f'{BASE}/staff7.html?demo=1&as=NT#/more/help/words')
    try:
        pg.wait_for_selector('html[data-ready]', timeout=60000); pg.wait_for_selector('#cwList', timeout=20000)
        return pg.evaluate("() => document.querySelectorAll('#cwList .cwe').length")
    except Exception as e:
        return -1
    finally:
        ctx.close()

def alerts_deep(pg, who, tag):
    """what My alerts does, for one person on a laptop (KV and NT)"""
    pg.evaluate(GO, '#/alerts')
    admin = pg.evaluate('() => !!window.__staff8.ctx.me.is_admin')
    turns = 'you turn' if admin else 'Nate turns'
    ok(f'Until {turns} it on, email-only alerts are held' in (pg.evaluate(TXT, '#alRn-email') or '') and f'Until {turns} it on, these alerts reach you by Slack only.' in (pg.evaluate(TXT, '#alRn-slack-email') or ''),
       f"{tag} Email and Both say email to the team is not on yet ({turns}) before the pick")
    ok(pg.evaluate(TXT, '.al-practice') == 'Practice copy: nothing is sent from here.', f'{tag} the practice line under the test says nothing is sent')
    # the test, in practice
    pg.click('#alTest'); pg.wait_for_selector('#alBox', timeout=3000)
    ok(pg.evaluate(TXT, '#alBox p') == 'Practice copy: a test would be on its way to Slack. Nothing is sent.' and pg.evaluate(VIS, '#alAgain'), f"{tag} the test's practice words: {pg.evaluate(TXT, '#alBox p')}")
    pg.wait_for_timeout(100)
    ok(pg.evaluate(TXT, '#alLive') == 'Practice copy: a test would be on its way to Slack. Nothing is sent.', f'{tag} the test is spoken (status)')
    # pick Email: email-only, team email off: the test is held, then "Send a test to Slack"
    before = pg.evaluate(STATE)
    pg.click('label[for=alR-email]'); pg.wait_for_timeout(50)
    ok(toast_is(pg, EMAIL_HELD) and pg.evaluate("() => !document.querySelector('#toastUndo').hidden"), f'{tag} Email saves with Undo, and the toast says email-only alerts are held (L3)')
    st = json.loads(pg.evaluate(STATE))
    ok(all(v == ['email'] for k, v in st['prefs']['route'].items() if k != 'admin' or admin or st['prefs']['route'][k] == ['email']) and st['prefs']['route']['hearings'] == ['email'], f"{tag} every kind goes to email: {st['prefs']['route']}")
    held = pg.evaluate("() => [...document.querySelectorAll('.al-kind .al-line')].filter(l => l.textContent.includes('Tick Slack too')).length")
    ok(held == pg.evaluate("() => document.querySelectorAll('.al-kind').length"), f'{tag} each email-only kind says it is held until team email is on ({held})')
    pg.click('#alTest'); pg.wait_for_selector('#alBox', timeout=3000)
    ok(pg.evaluate(TXT, '#alBox p') == f'The test email was held, because email to the team is not turned on yet. Until {turns} it on, email-only alerts do not reach you.' and pg.evaluate(TXT, '#alAgain') == 'Send a test to Slack',
       f"{tag} an email-only test is held: {pg.evaluate(TXT, '#alBox p')}")
    pg.click('#alAgain'); pg.wait_for_timeout(150)
    ok(pg.evaluate(TXT, '#alBox p') == 'Practice copy: a test would be on its way to Slack. Nothing is sent.', f'{tag} Send a test to Slack')
    ok(undo(pg) and pg.evaluate(STATE) == before and pg.evaluate(PICKED) == 'slack', f'{tag} Undo puts the pick back exactly')
    # a kind: Hearings to Slack and email, then the top choice is mixed and says so; Undo
    if not pg.evaluate("() => document.querySelector('#alKindsF').open"): pg.click('#alKindsF > summary')
    pg.check('#alC-hearings-email')
    ok(toast_is(pg, 'Saved. Hearings on your bills: by Slack and email.'), f'{tag} a kind ticked saves with Undo')
    ok(pg.evaluate(PICKED) == '' and pg.evaluate(TXT, '.al-where .al-line') == 'Different for each kind, set below. Picking Slack, Email or Both sets every kind to it.' and pg.evaluate("() => document.querySelector('#alKindsF').open"),
       f"{tag} the top choice says the kinds differ, and the fold stays open")
    st = json.loads(pg.evaluate(STATE))
    ok(st['prefs']['route']['hearings'] == ['slack', 'email'] and st['prefs']['route']['chat'] == ['slack'], f'{tag} only that kind changed')
    ok(undo(pg) and pg.evaluate(STATE) == before and pg.evaluate(PICKED) == 'slack', f'{tag} Undo puts the kind back')
    pg.uncheck('#alC-chat-slack')
    ok(toast_is(pg, 'Saved. Questions and notes from teammates: on Home only.') and 'will sit on Home until you open the tracker' in (pg.evaluate(TXT, '.al-kind[data-kind=chat] .al-line') or ''), f'{tag} a kind with nothing ticked stays on Home, and says so')
    ok(undo(pg) and pg.evaluate(STATE) == before, f'{tag} Undo')
    # a refused save puts the choice back and says so beside it
    pg.evaluate('() => window.__alerts7.failSaves(1)')
    pg.click('label[for=alR-slack-email]'); pg.wait_for_timeout(900)
    ok(pg.evaluate(PICKED) == 'slack' and pg.evaluate(TXT, '.al-where .al-line.err') == 'Not saved, so alerts still go to Slack. Pick again. If it fails twice, message Nate.' and pg.evaluate(STATE) == before,
       f"{tag} a refused save: {pg.evaluate(TXT, '.al-where .al-line.err')}")
    pg.click('label[for=alR-slack-email]')
    ok(toast_is(pg, BOTH_OFF.format(turns)) and pg.evaluate("() => !document.querySelector('.al-where .al-line.err')") and json.loads(pg.evaluate(STATE))['prefs']['route']['hearings'] == ['slack', 'email'],
       f'{tag} picked again, it saves Both as picked, the toast says Slack until {turns} it on (P4), and the error goes')
    ok(undo(pg) and pg.evaluate(STATE) == before, f'{tag} Undo')
    # the deadline alerts (people who lead bills)
    if pg.evaluate("() => !!document.querySelector('#alTimesF')"):
        if not pg.evaluate("() => document.querySelector('#alTimesF').open"): pg.click('#alTimesF > summary')
        pg.click('#alS-morning')
        ok(toast_is(pg, 'Saved. Morning alert off.') and pg.evaluate("() => document.querySelector('#alMorning').disabled && document.querySelector('#alS-morning').getAttribute('aria-checked') === 'false'"), f'{tag} the morning alert switched off')
        ok(pg.evaluate(TXT, '#alTeam') == 'Use the team’s times', f"{tag} Use the team's times shows once a time differs")
        pg.click('#alTeam')
        ok(toast_is(pg, 'Saved. Deadline alerts use the team’s times.') and pg.evaluate("() => document.querySelector('#alS-morning').getAttribute('aria-checked') === 'true' && !document.querySelector('#alTeam')"), f"{tag} the team's times put back")
        pg.click('#alRL-after')
        ok(toast_is(pg, 'Saved. Alert after the deadline is off.'), f'{tag} the words beside a switch toggle it')
        ok(undo(pg) and pg.evaluate("() => document.querySelector('#alS-after').getAttribute('aria-checked') === 'true'"), f'{tag} Undo puts the switch back')
        pg.fill('#alMorning', '07:30'); pg.wait_for_timeout(50)
        ok(toast_is(pg, 'Saved. Morning alert at 7:30 AM.') and json.loads(pg.evaluate(STATE))['prefs']['reminders']['morning'] == '07:30', f'{tag} a new morning time is saved once')
        ok(undo(pg) and json.loads(pg.evaluate(STATE))['prefs']['reminders']['morning'] == '08:35' and pg.evaluate("() => document.querySelector('#alMorning').value") == '08:35', f'{tag} Undo puts the time back')
        pg.fill('#alHours', '0'); pg.press('#alHours', 'Tab'); pg.wait_for_timeout(150)
        ok(pg.evaluate(TXT, '#alHoursErr') == 'Use a number of hours from 0.5 to 48.' and pg.evaluate("() => document.querySelector('#alHours').getAttribute('aria-invalid') === 'true' && document.querySelector('#alHours').value === '0'"), f'{tag} too few hours is said, the typed words kept')
        pg.fill('#alHours', '2'); pg.press('#alHours', 'Tab')
        ok(toast_is(pg, 'Saved. Alert 2 hours before it is due.') and not pg.evaluate("() => !!document.querySelector('#alHoursErr')") and pg.evaluate(TXT, '#alUnit') == 'hours before', f'{tag} a good number saves and the error goes')
        ok(undo(pg) and pg.evaluate("() => document.querySelector('#alHours').value") == '1', f'{tag} Undo puts the hours back')
        pg.fill('#alAfter', ''); pg.wait_for_timeout(200)
        ok(pg.evaluate(TXT, '#alTimeErr-after') == 'Not changed: a time is needed.' and pg.evaluate("() => document.querySelector('#alAfter').value") == '16:00', f'{tag} a cleared time is not saved, and says why')
        ok(pg.evaluate(STATE) == before or json.loads(pg.evaluate(STATE))['prefs']['reminders']['after'] == '16:00', f'{tag} the saved time is unchanged')
        pg.evaluate('() => window.__staff8.tick()'); pg.wait_for_timeout(60)
        ok(pg.evaluate("() => document.querySelector('#alTimesF').open && document.querySelector('#alKindsF').open"), f"{tag} the minute's redraw leaves the folds open")
    # team email on, Slack not linked: the words change
    pg.evaluate('() => { window.__alerts7.setTeamEmail(true); window.__alerts7.setSlackLinked(false); }'); pg.evaluate(GO, '#/alerts')
    ok(not pg.evaluate("() => !!document.querySelector('#alRn-email, #alRn-slack-email')") and 'the tracker finds you by your email the first time it messages you' in (pg.evaluate(TXT, '.al-reach') or ''),
       f'{tag} team email on: no held words; Slack not linked: how it finds you')
    pg.click('label[for=alR-email]')
    ok(toast_is(pg, 'Saved. Alerts reach you by email.'), f'{tag} team email on: Email says alerts reach you by email')
    undo(pg); pg.click('label[for=alR-slack-email]')
    ok(toast_is(pg, 'Saved. Alerts reach you by Slack and email.'), f'{tag} team email on: Both says Slack and email')
    undo(pg)
    pg.evaluate('() => { window.__alerts7.setTeamEmail(false); window.__alerts7.setSlackLinked(true); }')
    # R-434 alerts-few: one press for only testimony deadlines (someone who has the deadlines row), Undo, and the times all off
    if pg.evaluate("() => !!document.querySelector('.al-kind[data-kind=deadlines]')"):
        pg.evaluate("s => { const b = JSON.parse(s); window.__alerts7.setPrefs(b.slack_dm, b.prefs); }", before); pg.evaluate(GO, '#/help'); pg.evaluate(GO, '#/alerts')
        if not pg.evaluate("() => document.querySelector('#alKindsF').open"): pg.click('#alKindsF > summary')
        pg.click('#alFew')
        ok(toast_is(pg, 'Saved. Only testimony deadlines reach you, by Slack.') and pg.evaluate("() => [...document.querySelectorAll('.al-kind input:checked')].map(i => i.id).join() === 'alC-deadlines-slack' && document.activeElement.id === 'alAll'"),
           f'{tag} Only testimony deadlines: one press, one box left ticked, focus on the way back')
        ok(undo(pg) and pg.evaluate(STATE) == before, f'{tag} Undo puts every kind back exactly')
        pg.evaluate("() => { const s = window.__alerts7.state(), p = s.prefs; p.route = { ...(p.route || {}), deadlines: ['slack'] }; p.reminders = { morning_on: false, before_on: false, after_on: false }; window.__alerts7.setPrefs(s.slack_dm, p); }")
        pg.evaluate(GO, '#/help'); pg.evaluate(GO, '#/alerts')
        if not pg.evaluate("() => document.querySelector('#alKindsF').open"): pg.click('#alKindsF > summary')
        said_off = 'A press turns them back on.' in (pg.evaluate(TXT, '.al-fewn') or ''); pg.click('#alFew')
        ok(said_off and toast_is(pg, 'Saved. Only testimony deadlines reach you, by Slack. Your three deadline times are on again.'), f'{tag} times all off: said before the press and in the toast')
        undo(pg); pg.evaluate("s => { const b = JSON.parse(s); window.__alerts7.setPrefs(b.slack_dm, b.prefs); }", before); pg.evaluate(GO, '#/help'); pg.evaluate(GO, '#/alerts')
    # a mixed choice saved earlier opens the kinds fold by itself
    st = json.loads(before); route = dict(st['prefs'].get('route') or {})
    pg.evaluate("""() => { const me = window.__staff8.ctx.me, p = JSON.parse(JSON.stringify(me.prefs || {})); p.route = Object.assign({}, p.route || {}, { review_requested: ['slack'], second_review_requested: ['slack'], draft_created: ['slack'], approved: ['slack'], changes_requested: ['slack'], filed: ['slack'], deadlines: ['slack'], hearings: ['email'], chat: ['slack'], given: ['slack'], standin: ['slack'], admin: ['slack'] }); window.__alerts7.setPrefs(me.slack_dm, p); }""")
    pg.evaluate(GO, '#/help'); pg.evaluate(GO, '#/alerts')
    ok(pg.evaluate(PICKED) == '' and pg.evaluate("() => document.querySelector('#alKindsF').open"), f'{tag} a mixed choice opens the kinds fold by itself')
    pg.click('label[for=alR-slack]')
    ok(toast_is(pg, 'Saved. Every kind now goes to Slack.'), f'{tag} picking from mixed sets every kind')
    undo(pg)
    pg.evaluate("s => { const b = JSON.parse(s); window.__alerts7.setPrefs(b.slack_dm, b.prefs); }", before)
    # Back and Close
    pg.evaluate(GO, '#/more'); pg.evaluate(GO, '#/alerts')
    ok(pg.evaluate(TXT, '.backbar .back') == 'Back to More' and nav_click(pg, '.backbar .back') == '#/more', f'{tag} Back to More')
    pg.evaluate(GO, '#/help/alerts')
    ok(nav_click(pg, '.help-go a[href="#/alerts"]') == '#/alerts' and pg.evaluate(TXT, '.backbar .back') == 'Back to Set your alerts', f'{tag} the guide opens My alerts, which knows where it came from')
    ok(nav_click(pg, '.backbar .xbtn') == '#/help/alerts', f'{tag} the Close X goes back to the guide')

def help_deep(pg, who, tag, words7):
    me = pg.evaluate('() => { const m = window.__staff8.ctx.me; return { admin: !!m.is_admin, approver: !!(m.is_admin || m.can_approve || m.is_reviewer) }; }')
    pg.evaluate(GO, '#/help/where')
    places = pg.evaluate("() => [...document.querySelectorAll('.help-list a.row')].map(a => a.getAttribute('href'))")
    sorter = '#/sort' in places
    ok(('#/team/changes' in places) == me['admin'], f"{tag} Look over lead changes on Where things are only for admins ({me['admin']})")
    ok(all(h.startswith('#/') for h in places) and len(places) >= 11, f'{tag} every place is a page of staff8 ({len(places)})')
    pg.evaluate(GO, '#/help')
    shown = pg.evaluate("() => [...document.querySelectorAll('.help-home .help-list a.row')].map(a => a.getAttribute('href'))")
    want = [f'#/help/{g}' for g in GUIDES if (g != 'approve' or me['approver']) and (g != 'sort' or sorter)] + ['#/help/where', '#/help/words']
    ok(shown == want, f'{tag} Help lists the guides this person can use: {shown}')
    for g in [x for x in GUIDES if f'#/help/{x}' in shown]:
        pg.evaluate(GO, '#/help')
        h = nav_click(pg, f'.help-list a[href="#/help/{g}"]')
        n = pg.evaluate("() => document.querySelectorAll('.help-steps > li').length")
        ok(h == f'#/help/{g}' and pg.evaluate(TXT, 'main h1') == TITLES[g] and 4 <= n <= 7 and pg.evaluate(TXT, '.backbar .back') == 'Back to Help' and pg.evaluate("() => !!document.querySelector('.help-go a.btn')"),
           f'{tag} the guide {g}: {n} steps, Back to Help, a way to its place')
        if g == 'testimony':
            t = pg.evaluate(TXT, '.help-steps')
            ok('A person’s first testimony also gets a Second look.' in t and 'your own Capitol account' in t and 'Send for approval' in t and 'I filed it' in t, f"{tag} Nate's kept words in the testimony guide")
            stages = pg.evaluate("async () => (await import('./staff8/letter_stages.js')).STAGES")
            ok(f"The letter’s page shows where it stands: {', '.join(stages)}." in t and stages[-1] == 'Filed' and len(stages) == 5, f"{tag} the testimony guide names the letter's {len(stages)} stages as its stepper does (L8): {stages}")
            if who == 'JM':   # the stepper on a real letter page says the same names
                pg.evaluate(GO, '#/'); pg.wait_for_timeout(300)
                lh = pg.evaluate("() => (document.querySelector('main a[href^=\"#/letter/\"]') || {}).getAttribute?.('href') || ''")
                if not lh:
                    pg.evaluate(GO, '#/bill/SB3025'); pg.wait_for_timeout(300)
                    lh = pg.evaluate("() => (document.querySelector('main a[href^=\"#/letter/\"]') || {}).getAttribute?.('href') || ''")
                if lh: pg.evaluate(GO, lh); pg.wait_for_timeout(300)
                steps = pg.evaluate("() => [...document.querySelectorAll('main .stepper .stp-l')].map(e => e.textContent.trim())")
                ok(lh and steps == stages, f"{tag} the letter page's stepper ({lh}) shows the guide's stages: {steps}")
    ok(nav_click(pg, '.backbar .back') == '#/help', f'{tag} Back from a guide returns to Help')
    pg.evaluate(GO, '#/help/lead')
    ok(nav_click(pg, '.backbar .xbtn') == '#/help', f'{tag} the Close X returns to Help')
    # WALKF-4: the lawmaker guide names the short way and the stance button's two words, and the screen agrees
    pg.evaluate(GO, '#/help/legislator')
    st = pg.evaluate("() => [...document.querySelectorAll('.help-steps .help-t')].map(e => e.innerText.replace(/\\s+/g, ' ').trim())")
    ok(st[0].startswith('Type their name in the search box (on a phone, it is at the top of More), or open More, then Lawmakers') and 'press Set beside the bill (Change once it is known)' in st[2],
       f'{tag} the lawmaker guide names the search box and Set: {st[0][:60]!r} {st[2][-55:]!r}')
    pg.fill('#findIn', 'Keohokalole')
    try: pg.wait_for_selector('#findPanel a[href^="#/lawmaker/"]', timeout=5000); found = nav_click(pg, '#findPanel a[href^="#/lawmaker/"]')
    except Exception: found = ''
    pg.evaluate("() => { const i = document.querySelector('#findIn'); if (i) { i.value = ''; i.blur(); } }")
    sets = pg.evaluate("() => [...document.querySelectorAll('[data-act=\"law-stance\"]')].map(b => [!!(b.previousElementSibling && b.previousElementSibling.classList.contains('unk')), b.textContent.trim()])")
    ok(found.startswith('#/lawmaker/') and any(u for u, _ in sets) and all((t == 'Set') == u and t in ('Set', 'Change') for u, t in sets),
       f'{tag} the bar\'s search box finds a lawmaker, whose page says Set where nothing is known: {found} {sets[:3]}')
    if sorter:   # the sort guide's four boxes and three buttons are on Sort new bills (or the page says none are left)
        pg.evaluate(GO, '#/sort'); pg.wait_for_timeout(300)
        so = pg.evaluate("() => ({ labels: [...document.querySelectorAll('#sortCard label')].map(l => l.textContent.trim()), btns: [...document.querySelectorAll('#sortCard button')].map(b => b.textContent.trim()), done: !!document.querySelector('#sortCard.sort-done') })")
        ok(so['done'] or (all(x in so['labels'] for x in ['Position', 'Issue', 'Coalition', 'Lead']) and all(x in so['btns'] for x in ['Track', 'Not for us', 'Skip for now'])),
           f"{tag} the sort guide's boxes and buttons are on Sort new bills: {so['labels']} {so['btns'][:4]}")
    pg.evaluate(GO, '#/public'); pg.wait_for_timeout(200)
    lv = pg.evaluate("() => { const a = document.querySelector('#pubLeave'); return a ? [a.textContent.trim(), Math.round(a.getBoundingClientRect().top)] : null; }")
    ok(lv and lv[0] == 'Leave public mode' and lv[1] < 200, f"{tag} public mode's way back to the tracker is at the top, as the public guide says: {lv}")
    # the Capitol's words
    pg.evaluate(GO, '#/help/words')
    n = pg.evaluate("() => document.querySelectorAll('#hwList .help-w').length")
    ok(n == 18 and (words7 in (-1, n)) and pg.evaluate(TXT, '#hwCount') == '18 of 18 words', f'{tag} the Capitol words: {n} (staff7 {words7})')
    ok('Last committee deadline' in pg.evaluate(TXT, '#hwList') or pg.evaluate("() => document.querySelectorAll('.help-wc').length") >= 5, f"{tag} the app's own names come first")
    pg.fill('#hwIn', 'deck')
    ok(pg.evaluate("() => document.querySelectorAll('#hwList .help-w').length") == 3 and pg.evaluate(TXT, '#hwCount') == '3 of 18 words' and pg.evaluate("() => document.querySelectorAll('#hwList mark').length") >= 3,
       f"{tag} the box narrows the list and marks what matched ({pg.evaluate(TXT, '#hwCount')})")
    pg.fill('#hwIn', 'zzzz')
    ok(pg.evaluate(VIS, '#hwNone') and pg.evaluate("() => document.querySelectorAll('#hwList .help-w').length") == 0, f'{tag} no match is said')
    pg.fill('#hwIn', '')
    ok(pg.evaluate("() => document.querySelectorAll('#hwList .help-w').length") == 18 and not pg.evaluate(VIS, '#hwNone'), f'{tag} an empty box shows them all')
    pg.evaluate(GO, '#/help/words?q=crossover')
    ok(pg.evaluate("() => document.querySelector('#hwIn').value") == 'crossover' and 0 < pg.evaluate("() => document.querySelectorAll('#hwList .help-w').length") < 18, f'{tag} ?q= fills the box')
    # staff7's old addresses, and a guide that is not there
    places7 = pg.evaluate("() => ['#/more/help/legislator', '#/more/help', '#/more/words', '#/me/alerts', '#/more/help/where'].map(h => window.__staff8.ctx.place(h))")
    ok(places7 == ['#/help/legislator', '#/help', '#/help/words', '#/alerts', '#/help/where'], f"{tag} staff7's addresses open staff8's own pages: {places7}")
    pg.evaluate(GO, '#/help/legislator')
    ok(pg.evaluate(TXT, 'main h1') == 'Talk with a lawmaker', f"{tag} staff7's legislator guide address")
    pg.evaluate(GO, '#/help/nope')
    ok(pg.evaluate(TXT, 'main h1') == 'We could not find that guide.' and 'not found' in pg.title(), f'{tag} a guide that is not there is said calmly ({pg.title()})')

os.makedirs(SHOTS, exist_ok=True)
with sync_playwright() as p:
    br = p.chromium.launch()
    seven = {who: staff7_alerts(br, who) for who in PEOPLE}
    words7 = staff7_words(br)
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
            shoot = who in SHOOT and (w, hgt) in [(1440, 900), (390, 844)]
            def visit(h, name=''):
                pg.evaluate(GO, h); check(pg, errs, bad, tag, h, phone)
                if shoot and name:
                    pg.evaluate(FONTS); pg.wait_for_timeout(150)
                    if phone: pg.evaluate("() => document.querySelectorAll('.tabbar').forEach(t => { t.style.visibility = 'hidden'; })")
                    pg.screenshot(path=os.path.join(SHOTS, f'{w}-{who}-{name}.png'), full_page=phone)
                    if phone: pg.evaluate("() => document.querySelectorAll('.tabbar').forEach(t => { t.style.visibility = ''; })")

            # ---- every page
            visit('#/alerts', 'alerts')
            visit('#/help', 'help')
            for g in GUIDES: visit(f'#/help/{g}', 'guide-' + g if g in ('testimony', 'alerts') else '')
            visit('#/help/where', 'where')
            visit('#/help/words', 'words')
            visit('#/help/words?q=deck', 'words-find')
            if phone:   # the guides say search is at the top of More on a phone (WALKF-4): the screen agrees
                pg.evaluate(GO, '#/more')
                try: pg.wait_for_selector('main [data-find] input[type=search]', timeout=3000)
                except Exception: pass
                top = pg.evaluate("() => { const i = document.querySelector('main [data-find] input[type=search]'), r = document.querySelector('main .row'); return !!(i && r && i.getBoundingClientRect().top < r.getBoundingClientRect().top); }")
                ok(top, f'{tag} on a phone More has the search box at its top, as the guides say')

            # ---- My alerts beside staff7's, and its folds open (a picture of each person who is photographed)
            pg.evaluate(GO, '#/alerts')
            mine = pg.evaluate("""() => ({ pick: (document.querySelector('input[name=alWhere]:checked') || {}).value || '', kinds: document.querySelectorAll('.al-kind').length,
              times: !!document.querySelector('#alTimesF'), sum: (document.querySelector('.al-sum') || {}).textContent || '' })""")
            s7 = seven.get(who, {})
            ok('error' not in s7 and mine == s7, f'{tag} My alerts agrees with staff7: {mine} / {s7}')
            pg.click('#alKindsF > summary')
            if mine['times']: pg.click('#alTimesF > summary')
            check(pg, errs, bad, tag, '#/alerts (folds open)', phone)
            if shoot:
                if phone: pg.evaluate("() => document.querySelectorAll('.tabbar').forEach(t => { t.style.visibility = 'hidden'; })")
                pg.screenshot(path=os.path.join(SHOTS, f'{w}-{who}-alerts-open.png'), full_page=True)
                if phone: pg.evaluate("() => document.querySelectorAll('.tabbar').forEach(t => { t.style.visibility = ''; })")

            # ---- each person: a pick saves, and Undo puts back exactly what was saved
            if w == 1440:
                pg.evaluate(GO, '#/alerts')
                before = pg.evaluate(STATE)
                pg.click('label[for=alR-email]')
                ok(toast_is(pg, EMAIL_HELD) and pg.evaluate(PICKED) == 'email' and json.loads(pg.evaluate(STATE))['prefs']['route']['hearings'] == ['email'],
                   f'{tag} Email saves at once as picked (every kind to email), and the toast says they are held while email is off (L3)')
                ok(undo(pg) and pg.evaluate(STATE) == before and pg.evaluate(PICKED) == (s7.get('pick') or ''), f'{tag} Undo puts back exactly what was saved')
                # WALKF-1: a test pressed 300 ms after a pick waits for that pick's save, goes where it was just picked, and keeps its answer
                to = 'slack' if s7.get('pick') == 'slack,email' else 'slack,email'
                pg.click(f"label[for=alR-{to.replace(',', '-')}]"); pg.wait_for_timeout(300); pg.click('#alTest'); pg.wait_for_timeout(2500)
                want = 'Practice copy: a test would be on its way to Slack.' + (' The test email was held: email to the team is not turned on yet.' if to == 'slack,email' else '') + ' Nothing is sent.'
                saved = BOTH_OFF.format('you turn' if pg.evaluate('() => !!window.__staff8.ctx.me.is_admin') else 'Nate turns') if to == 'slack,email' else 'Saved. Alerts reach you by Slack.'
                box, tt = pg.evaluate(TXT, '#alBox p'), pg.evaluate(TXT, '#toast.on #toastMsg') or ''
                ok(box == want and pg.evaluate(PICKED) == to and tt.startswith(saved), f'{tag} a test pressed 300 ms after a pick keeps its answer: {box!r} toast={tt!r}')
                ok(undo(pg) and pg.evaluate(STATE) == before, f'{tag} Undo puts the pick back after the test')
                if who in ('KV', 'NT'):
                    alerts_deep(pg, who, tag)
                help_deep(pg, who, tag, words7)
                if who == 'NT':
                    # every place on Where things are opens a page of staff8's own (other builders may still say it is being built)
                    pg.evaluate(GO, '#/help/where')
                    for h in pg.evaluate("() => [...document.querySelectorAll('.help-list a.row')].map(a => a.getAttribute('href'))"):
                        pg.evaluate(GO, h); pg.wait_for_timeout(100)
                        hs = pg.evaluate("() => [...document.querySelectorAll('main h1')].map(e => e.innerText.trim())")
                        ok(hs and 'We could not find that page' not in hs[0] and 'staff7' not in pg.evaluate('() => location.href'), f'{tag} {h} opens a page of its own: {hs[:1]}')
                del errs[:]; del bad[:]
            ctx.close()
    br.close()

n = len(res); bad_n = res.count(False)
print(f'\n{n - bad_n} PASS, {bad_n} FAIL of {n} checks ({len(PEOPLE)} people x {len(SIZES)} sizes)')
sys.exit(1 if bad_n else 0)
