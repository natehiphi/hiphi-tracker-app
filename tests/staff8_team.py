# staff8 Team (R-431): the Team builder's own browser test.
# As NT, KR, JS, JM, KV and MR at 1440x900, 1280x800 and 390x844, on Team (One at a time, a picked step), Many at once, the admins'
# look-over of lead changes, Give this ask, a Waiting on others row and a Suggested row: no page error, no console error, no request outside
# this server and Google Fonts, no sideways scroll, exactly one visible h1, at most one filled button in view, no link to staff7 or the old
# app, and at 390 every visible button and link in <main> at least 44px tall (inline links in running text left out). The minute's redraw
# runs once on each page. Then what the pages do:
#   - the two counts and the one line match staff7's own Team page (the same practice person), and the look-over's rows match staff7's count
#   - Tell and its Undo (a note in practice memory, once per step); Take this step and its 10-second Undo
#   - a bill nobody leads: Take it and Undo; Give to (the issue's lead first and chosen), the done page's words, Undo
#   - Many at once: the filters, ticks, "Give N to…" (the bills named with their numbers), one Undo for the whole group; Take N
#   - the look-over: admins only (anyone else reads "Only admins look over lead changes."); a change to an existing lead comes first;
#     See the N; Approve, Put back, Approve all, each with Undo; staff7's address #/do/leads opens the same page
#   - Give this ask: one click gives it, the done words, Undo puts it back
#   - Waiting on others and Suggested open pages of this app only; Back and Close; a phone opens a row full screen with "Back to Team"
#   - a follow-up with a supporter (NT): Mark done with Undo, and Call and Email beside it
#   - Take it back on the waiting page of testimony I sent (KV), with Undo; not offered to someone else who waits on it (PH)
#   - the R-431 review fixes: rows near staff7's height with the time on the holder's line, the list 440px wide from 1280 up, the titles whole in
#     two lines at most (CR-4); the count said once and the sheet's box not repeating its message (CR-6); group labels drawn as the Issues
#     page draws its own (CR-7); Many at once opening on my own bills when every bill has a lead, "Pick all N" as words in the bar (WALKL-3);
#     the person whose bills these are not offered, and a give that changes nothing saying so (WALKA-2); "Back to Many at once" (STRUCT-8);
#     the rows in the Bills page's words (WALKA-10); the Undo after Take it back sending the letter again with DB.transition (CODE-5)
#   - STRUCT-5: the practice copy's two bills nobody leads (staff8/practice.js) are under No lead yet, staff7's counts are the same but for them,
#     and Many at once opens on my own bills once they are led again
#   - the R-431 final fixes: F3, giving a bill with an open step (Kris gives HB 1562 to James in Many at once; a bill nobody leads given in
#     Team): the done page says each open step that stays with someone else, the step stays with its writer, and the new lead's message names
#     the bill's real next open step and who has it (never a stage that is not open); F8, giving an ask from its follow-up step (Kevin):
#     Back reads "Back to Home" and lands there, never on "That step is done", and the done page offers staff7's "Next step"
#   - the R-431 last pass, ONE rule (staff8/parts.js stepWhen, toneOf, isOffered, heldOf): every row's time is stepWhen's short phrase in
#     toneOf's colour (X3: Kevin's SB 3076 and, after Take it back, Patti's HB 1523 say "due now, Capitol's deadline …"; X7: Kris's HB 1562 says
#     "late, still accepted until 1:10 PM", as Home does), the sheet's box the state and Tell's message stepWhen's whole phrase; X5: after
#     Kris opposes SB 3025, its held File step is off the list (its address says heldOf's line) and its Check your testimony is on it with its
#     checker, Kris, then James once Nate gives him the lead; Tell never asks anyone to file it; James's waiting row for the letter sends him
#     to his own step, never "Waiting on …"; a bill with no lead names only a real open step as Next (the TEAM check)
# Screenshots of each page at 1440x900 and 390x844 go to shots-r431/team/.
#   python3 tests/staff8_team.py [base]        base defaults to http://127.0.0.1:8872
import os, sys
from urllib.parse import quote
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith('--')]
BASE = (args[0] if args else 'http://127.0.0.1:8872').rstrip('/')
PEOPLE = ['NT', 'KR', 'JS', 'JM', 'KV', 'MR']
SIZES = [(1440, 900), (1280, 800), (390, 844)]
SHOTS = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots-r431', 'team'))
SHOOT = {'NT', 'KR'}
os.makedirs(SHOTS, exist_ok=True)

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
    out: [...main.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => /staff7|index\\.html|staff\\.html/.test(h)),
    words: (main.innerText.match(/&|\\bvap(e|es|ing)\\b/gi) || []),
    small: [...main.querySelectorAll('a, button')].filter(e => seen(e) && !inline(e) && e.getBoundingClientRect().height < 43.5).map(e => (e.className || e.tagName) + ' "' + e.innerText.trim().slice(0, 30) + '" ' + Math.round(e.getBoundingClientRect().height)) }; }"""
TXT = "s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\\s+/g, ' ').trim() : null; }"
MAIN = "() => document.querySelector('main').innerText.replace(/\\s+/g, ' ').trim()"
# the words as written (textContent): the message box's "In Slack, to <name>" is a kicker, drawn in capitals, so innerText gives it in capitals
MAINT = "() => document.querySelector('main').textContent.replace(/\\s+/g, ' ').trim()"
TOAST = "() => { const t = document.querySelector('#toast'); return t && t.classList.contains('on') ? { text: document.querySelector('#toastMsg').innerText.trim(), undo: !document.querySelector('#toastUndo').hidden } : null; }"
# what the model says for this person (staff7's own modules, the same ones the pages read)
MODEL = """async () => { const c = window.__staff8.ctx, t = await import('./staff7/team_data.js'), h = await import('./staff7/home.js'), a = await import('./staff7/ask_data.js');
  const m = h.homeModel(c.me, c.steps()), rows = t.lateSteps(c.me), leads = t.noLeadBills();
  return { late: rows.map(r => r.id), holders: rows.map(r => r.holder ? r.holder.id : null), leads: leads.map(x => x.id), units: t.pendingUnits().length, admin: !!c.me.is_admin, me: c.me.id,
    waiting: m.waiting.map(x => [x.id, x.kind]), suggested: m.suggested.map(x => [x.id, x.kind]), asks: a.allAsks().filter(x => !x.ended).map(x => x.key),
    takeback: m.waiting.filter(x => x.kind === 'letter' && x.b && x.h && x.d && x.d.status === 'review' && x.d.submitted_by === c.me.id).map(x => [x.id, x.b.id, x.d.id]) }; }"""
# one letter's state in practice memory: [bill id, draft id] -> { status, by, note }
DRAFT = "([b, d]) => { const x = (window.__staff8.ctx.S.drafts[b] || []).find(x => String(x.id) === String(d)); return x ? { status: x.status, by: x.submitted_by || null, note: x.review_note || null } : null; }"
# a bill with a position that somebody leads, made a bill nobody leads (practice memory only); returns its id, number, name and the issue's lead
ORPHAN = """async () => { const c = window.__staff8.ctx, S = c.S, t = await import('./staff7/team_data.js');
  const b = S.bills.find(b => b.tracked !== false && b.position && b.position !== 'monitor' && (S.assignments[b.id] || []).length === 1 && S.assignments[b.id][0] !== c.me.id && t.isNoLead({ ...b }) === false && (() => { const was = S.assignments[b.id]; S.assignments[b.id] = []; const y = t.isNoLead(b); S.assignments[b.id] = was; return y; })());
  if (!b) return null; const was = [...S.assignments[b.id]]; S.assignments[b.id] = []; const x = t.rowOf(b); window.__staff8.draw();
  return { id: b.id, no: x.no, name: x.name, was, lead: x.issue.lead ? { id: x.issue.lead.id, name: x.issue.lead.full_name } : null }; }"""
LEADS = "id => [...(window.__staff8.ctx.S.assignments[id] || [])]"
# R-431 review STRUCT-5: staff8's practice copy makes two bills nobody leads (staff8/practice.js; a second call changes nothing); staff7's shows 0 there
PRACTICE = "async () => { const p = await import('./staff8/practice.js'), nos = p.practiceNoLead(); return window.__staff8.ctx.S.bills.filter(b => nos.includes(b.bill_number)).map(b => b.id); }"

# F3: the open steps on these bills as the steps model has them (every person's stepsFor), each once: [{ id, verb, kind, holders (ids) }]
OPEN = """async ids => { const st = await import('./staff7/steps.js'), t = await import('./staff7/team_data.js'), set = new Set(ids), by = new Map();
  for (const a of t.people()) for (const s of st.stepsFor(a)) { if (s.orphan) continue; const bs = s.members ? s.members.map(m => m.bill) : [s.bill];
    if (!bs.some(b => b && set.has(b.id))) continue; const e = by.get(s.id) || by.set(s.id, { id: s.id, verb: s.verb, kind: s.kind, holders: [] }).get(s.id); if (!e.holders.includes(a.id)) e.holders.push(a.id); }
  (await import('./staff6/today.js')).t6Fresh(); return [...by.values()]; }"""
# the words one person is sent, from the done page's message box
MSG = "n => { const m = [...document.querySelectorAll('.team-msg')].find(x => x.querySelector('.team-msg-to').textContent.trim() === 'In Slack, to ' + n); return m ? m.querySelectorAll('p')[1].textContent.replace(/\\s+/g, ' ').trim() : ''; }"

def sweep(pg):
    pg.evaluate('() => window.__staff8.tick()'); pg.wait_for_timeout(40)

with sync_playwright() as p:
    br = p.chromium.launch()

    def open_as(who, w, h, hash_='#/team'):
        pg = br.new_page(viewport={'width': w, 'height': h})
        errs, bad = [], []
        pg.on('pageerror', lambda e: errs.append('page: ' + str(e)))
        pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
        pg.on('request', lambda r: bad.append(r.url) if not (r.url.startswith(BASE) or 'fonts.googleapis.com' in r.url or 'fonts.gstatic.com' in r.url or r.url.startswith('data:')) else None)
        pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{hash_}')
        pg.wait_for_selector('html[data-ready="1"]'); pg.evaluate(FONTS); pg.wait_for_timeout(150)
        return pg, errs, bad

    def go(pg, h):
        pg.evaluate(GO, h); pg.wait_for_timeout(120)

    # ------------------------------------------------------------------ every page, every person, three widths
    for who in PEOPLE:
        for (w, h) in SIZES:
            phone = w < 900
            pg, errs, bad = open_as(who, w, h)
            m = pg.evaluate(MODEL)
            pages = [('team', '#/team'), ('many', '#/team/many'), ('changes', '#/team/changes'), ('missing', '#/team/step/nope'), ('notteam', '#/team/zzz')]
            if m['late']: pages.append(('step', '#/team/step/' + quote(m['late'][0], safe='')))
            if m['asks']: pages.append(('giveask', '#/give/' + quote(m['asks'][0], safe='')))
            pages.append(('giveask-gone', '#/give/nope'))
            if m['waiting']: pages.append(('waiting', '#/waiting/' + quote(m['waiting'][0][0], safe='')))
            pages.append(('waiting-gone', '#/waiting/nope'))
            for (sid, kind) in m['suggested']: pages.append(('suggested-' + kind, '#/suggested/' + quote(sid, safe='')))
            pages.append(('suggested-gone', '#/suggested/nope'))
            for (tag, hsh) in pages:
                go(pg, hsh)
                c = pg.evaluate(CHECK); sweep(pg); c2 = pg.evaluate(CHECK)
                good = c['side'] <= 0 and len(c['h1']) == 1 and len(c['filled']) <= 1 and not c['out'] and not c['words'] and len(c2['h1']) == 1 and (not phone or not c['small'])
                ok(good, f'{who} {w}x{h} {tag}: one h1, no sideways scroll, at most one filled button, no link out{", 44px targets" if phone else ""}' + ('' if good else f' :: {c}'))
                if (who in SHOOT or (who, tag) == ('KV', 'waiting')) and w in (1440, 390) and not tag.endswith('gone') and tag not in ('missing', 'notteam'):   # KV's: Take it back
                    pg.screenshot(path=os.path.join(SHOTS, f'{tag}-{who}-{w}.png'), full_page=True)
            ok(not errs, f'{who} {w}x{h}: no page or console error' + ('' if not errs else f' :: {errs[:3]}'))
            ok(not bad, f'{who} {w}x{h}: no request outside this server and Google Fonts' + ('' if not bad else f' :: {bad[:3]}'))
            pg.close()

    # ------------------------------------------------------------------ the counts and the line agree with staff7's Team page
    for who in ['NT', 'KR', 'JM']:
        pg, errs, bad = open_as(who, 1440, 900)
        m = pg.evaluate(MODEL)
        n8 = pg.evaluate("() => [...document.querySelectorAll('.team-sec h2.team-gh .team-n')].map(e => +e.dataset.n)")
        lede8 = pg.evaluate(TXT, '.team-head .lede')
        ok(n8 == [len(m['late']), len(m['leads'])], f'{who}: the two counts are the model\'s ({n8} against {len(m["late"])}, {len(m["leads"])})')
        # CR-6: each count is said once, in its group label ("Late or due within a day · 6"); the line under Team says what to do
        heads8 = pg.evaluate("() => [...document.querySelectorAll('.team-sec h2.team-gh')].map(h => h.textContent.replace(/\\s+/g, ' ').trim())")
        want = 'The step whose time runs out first is on top. Pick one to tell the teammate or take it over.' if m['late'] else 'Pick a bill to take it or give it to a teammate.' if m['leads'] else 'Nothing needs the team today.'
        ok(lede8 == want and not any(ch.isdigit() for ch in lede8), f'{who}: the line under Team says what to do, with no count in it ("{lede8}")')
        ok(heads8 == [f'Late or due within a day · {len(m["late"])}', f'No lead yet · {len(m["leads"])}'], f'{who}: each group label says its count once, after " · " ({heads8})')
        p7 = br.new_page(viewport={'width': 1440, 'height': 900})
        p7.goto(f'{BASE}/staff7.html?demo=1&as={who}#/team'); p7.wait_for_selector('.tmh', timeout=15000)
        heads7 = p7.evaluate("() => [...document.querySelectorAll('h2.lh')].map(e => parseInt(e.innerText.split('·').pop(), 10))")
        pl = pg.evaluate(PRACTICE)
        ok(len(pl) == 2 and all(i in m['leads'] for i in pl), f'{who}: the practice copy\'s two bills nobody leads are under No lead yet ({len(pl)})')
        ok(heads7 == [n8[0], n8[1] - len(pl)], f'{who}: the two counts are staff7\'s, but for the practice copy\'s {len(pl)} bills nobody leads ({n8} against {heads7})')
        p7.close(); pg.close()

    # ------------------------------------------------------------------ the R-431 review: rows near staff7's height (CR-4), one label style (CR-7), no sentence twice (CR-6)
    ROWS = """() => [...document.querySelectorAll('.team-list a.team-row')].filter(a => a.offsetParent).map(a => { const t = a.querySelector('.row-t'), s = a.querySelector('.row-s'), w = s && s.querySelector('.team-when');
      return { h: Math.round(a.getBoundingClientRect().height), lines: Math.round(t.clientHeight / parseFloat(getComputedStyle(t).lineHeight)), whole: t.scrollHeight <= t.clientHeight + 1,
        late: a.getAttribute('href').startsWith('#/team/step/'), sub: s ? s.textContent.replace(/\\s+/g, ' ').trim() : '', when: !!w, tone: w ? (w.classList.contains('amber') ? 'amber' : w.classList.contains('hot') ? 'hot' : '') : '',
        subLines: s ? Math.round(s.clientHeight / parseFloat(getComputedStyle(s).lineHeight)) : 0, whenRight: w ? Math.round(w.getBoundingClientRect().right - a.getBoundingClientRect().right) : -1,
        whenColor: w ? getComputedStyle(w).color : '', subColor: s ? getComputedStyle(s).color : '', right: !!a.querySelector('.row-r') }; })"""
    LABEL = "s => { const h = document.querySelector(s), n = h && h.querySelector('.team-n, .iss-n'), a = h && getComputedStyle(h), b = n && getComputedStyle(n); return h && n ? [a.fontWeight, a.fontSize, a.textTransform, a.letterSpacing, b.fontWeight, b.fontSize, b.textTransform, n.textContent.trim().startsWith('· ')] : null; }"
    for (w, h) in [(1440, 900), (1280, 800), (390, 844)]:
        pg, errs, bad = open_as('NT', w, h)
        rs = pg.evaluate(ROWS)
        ok(rs and all(r['lines'] <= 2 and r['whole'] for r in rs), f'NT {w}: every row\'s title shows whole, its number included, in two lines at most ({[(r["lines"], r["whole"]) for r in rs]})')
        # R-431 last pass: the time is the rule's phrase (stepWhen), longer than staff7's "due 2:00 PM"; on a laptop it still fits beside the name,
        # on a phone it may take a line of its own under the name (two lines of title, two of holder and time), and never runs past the row
        ok(rs and all(r['h'] <= 96 or (w < 900 and r['subLines'] == 2 and r['h'] <= 120) for r in rs), f'NT {w}: the rows are as tall as the Issues page\'s two-line rows (94px), none over 96px; on a phone a row whose time takes its own line, none over 120px ({[(r["h"], r["subLines"]) for r in rs]})')
        ok(all(r['whenRight'] <= 0 for r in rs if r['when']), f'NT {w}: each row\'s time stays inside its row ({[r["whenRight"] for r in rs if r["when"]]})')
        if w == 390:
            clamp = pg.evaluate("() => getComputedStyle(document.querySelector('.team-list .row-t')).webkitLineClamp")
            ok(clamp in ('none', '', None), f'NT 390: no line clamp on a row\'s title, so a longer name wraps rather than hide the bill\'s number ({clamp})')
        lr = [r for r in rs if r['late']]   # the late rows (the No lead yet rows under them have no holder and no time)
        ok(lr and all(r['when'] and ' has this · ' in r['sub'] and not r['right'] for r in lr) and not any(r['right'] for r in rs), f'NT {w}: the time is on the holder\'s line ("{lr[0]["sub"] if lr else ""}"), with no column beside the title')
        ok(any(r['tone'] for r in lr) and all(r['whenColor'] != r['subColor'] for r in lr if r['tone']), f'NT {w}: a late time keeps its amber (or coral) on that line')
        if w >= 1280:
            lw = pg.evaluate("() => Math.round(document.querySelector('.team-list').getBoundingClientRect().width)")
            ok(lw == 440, f'NT {w}: the list is as wide as a .split list from 1280 up (440px; {lw})')
        if w == 1440:
            top = pg.evaluate("() => Math.round(document.querySelector('#teamLeadH').getBoundingClientRect().bottom)")
            ok(top < 900, f'NT 1440: "No lead yet" is in the first screen (its label ends at {top}px)')
            # CR-6 and its check: the sheet says each fact once. The box says only the state ("Late, still accepted", "Resubmit now", "Due in
            # 59 min"); the message (the words Tell sends) says the step's time in the rule's phrase (R-431 last pass: stepWhen)
            d = pg.evaluate("""() => { const box = document.querySelector('.team-sheet .team-due'), msg = document.querySelector('.team-sheet .team-say-msg'), sh = document.querySelector('.team-sheet');
              const b = box ? box.textContent.replace(/\\s+/g, ' ').trim() : '', t = sh ? sh.textContent : '';
              return { box: b, msg: msg ? msg.textContent : '', short: /^(Late, still accepted|Past due|Due in \\d.*|[A-Z][a-z ]+ now)$/.test(b) && !/until|deadline|was due|is due/.test(b),
                until: (t.match(/ until /g) || []).length, due: (t.match(/ (was|is) (due|late|past due)/g) || []).length }; }""")
            ok(d['msg'] and d['short'] and d['until'] <= 1 and d['due'] <= 1, f'NT: the sheet\'s box says only the state ("{d["box"]}"); its message says the time, once ("{d["msg"]}")')
            # CR-7: Team's group labels are drawn as the Issues page draws its own
            t8 = pg.evaluate(LABEL, '#teamLateH')
            go(pg, '#/issues'); pg.wait_for_timeout(250)
            i8 = pg.evaluate(LABEL, '.iss-gh')
            ok(t8 and t8 == i8 and t8[0] == '700' and t8[-1], f'NT: Team\'s group label is drawn as the Issues page\'s ({t8} against {i8})')
        ok(not errs, f'NT {w}: no error' + ('' if not errs else f' :: {errs[:3]}'))
        pg.close()

    # ------------------------------------------------------------------ Tell and Undo; Take this step and Undo (NT, laptop)
    pg, errs, bad = open_as('NT', 1440, 900)
    m = pg.evaluate(MODEL)
    sid = m['late'][0]
    ok(pg.evaluate(TXT, '.team-list a[aria-current]') is not None and pg.evaluate(TXT, '#teamSheetH') is not None, 'NT: on a laptop the first row is open beside the list and marked as the current one')
    ok(pg.evaluate(TXT, '.backbar .back') == 'Back to More' or pg.evaluate(TXT, '.backbar .back') == 'Back to Home', f'NT: Team says where Back goes ("{pg.evaluate(TXT, ".backbar .back")}")')
    msgs0 = pg.evaluate("() => Object.values(window.__staff8.ctx.S.messages || {}).flat().length")
    told0 = pg.evaluate(TXT, '#teamToldLine')
    ok(told0 and told0.endswith('has not been told yet.'), f'NT: before Tell the sheet says so ("{told0}")')
    tell = pg.evaluate(TXT, '#teamTell')
    ok(tell and tell.startswith('Tell '), f'NT: the one filled button is "{tell}"')
    pg.click('#teamTell'); pg.wait_for_timeout(150)
    msgs1 = pg.evaluate("() => Object.values(window.__staff8.ctx.S.messages || {}).flat().length")
    ok(msgs1 == msgs0 + 1 and 'was told' in (pg.evaluate(TXT, '#teamToldLine') or '') and pg.evaluate(TXT, '#teamTell') is None, 'NT: Tell keeps one note on the bill in practice memory, says "was told", and the Tell button is gone')
    ok('Told' in (pg.evaluate(TXT, '.team-told') or '') and len(pg.evaluate(CHECK)['filled']) == 0, 'NT: after Tell the sheet shows "Told <time>" and no filled button')
    pg.click('#teamUntell'); pg.wait_for_timeout(150)
    ok(pg.evaluate("() => Object.values(window.__staff8.ctx.S.messages || {}).flat().length") == msgs0 and pg.evaluate(TXT, '#teamTell') == tell, 'NT: Undo takes the note away and Tell is back')
    # Take this step is offered only where taking the lead gives the step (R-431 re-score, the Team check): the first late row that offers it
    sid = next((x for x in m['late'] if go(pg, '#/team/step/' + quote(x, safe='')) or pg.evaluate("() => !!document.querySelector('#teamTakeStep')")), None)
    ok(sid is not None, f'NT: a late row offers Take this step ({sid})')
    bill = pg.evaluate("async id => { const t = await import('./staff7/team_data.js'); const r = t.lateSteps(window.__staff8.ctx.me).find(x => x.id === id); return { id: r.step.bill.id, verb: r.step.verb, name: r.step.name }; }", sid)
    was = pg.evaluate(LEADS, bill['id']); n0 = pg.evaluate("() => (window.__staff8.ctx.S.leadChanges || []).length")
    pg.click('#teamTakeStep'); pg.wait_for_timeout(300)
    t = pg.evaluate(TOAST); title = f'You have {bill["verb"]} on {bill["name"]} now.'
    ok(pg.evaluate('() => location.hash').startswith('#/team/done/') and pg.evaluate(TXT, '#teamSheetH') == title, f'NT: Take this step opens the done page: "{pg.evaluate(TXT, "#teamSheetH")}"')
    ok(t and t['undo'] and t['text'] == title, f'NT: the toast says it and offers Undo ({t})')
    ok(pg.evaluate(LEADS, bill['id']) == [m['me']] and pg.evaluate("() => (window.__staff8.ctx.S.leadChanges || []).length") == n0 + 1, 'NT: the bill is Nate\'s now and one lead change is recorded')
    ok('will look over the change' in pg.evaluate(MAIN) and 'On the practice copy nothing is sent.' in pg.evaluate(MAIN), 'NT: the done page says who looks it over and that nothing is sent on the practice copy')
    c = pg.evaluate(CHECK); ok(len(c['h1']) == 1 and c['h1'][0] == 'Team', f'NT: the done page keeps one h1 ({c["h1"]})')
    pg.click('#toastUndo'); pg.wait_for_timeout(400)
    ok(pg.evaluate(LEADS, bill['id']) == was and pg.evaluate("() => (window.__staff8.ctx.S.leadChanges || []).length") == n0, 'NT: Undo puts the earlier lead back and removes the record')
    ok(pg.evaluate('() => location.hash') == '#/team/step/' + quote(sid, safe='') and (pg.evaluate(TOAST) or {}).get('text') == 'Put back. Nothing was changed.', f'NT: Undo returns to the step and says "Put back. Nothing was changed." ({pg.evaluate("() => location.hash")})')
    ok(not errs, 'NT: Tell and Take ran with no error' + ('' if not errs else f' :: {errs[:3]}'))
    pg.close()

    # ------------------------------------------------------------------ a bill nobody leads: Take it, Give to (KR, laptop)
    pg, errs, bad = open_as('KR', 1440, 900)
    nl0 = len(pg.evaluate(MODEL)['leads'])   # the practice copy's own bills nobody leads (2, STRUCT-5)
    o = pg.evaluate(ORPHAN)
    ok(o is not None, f'KR: a practice bill is made a bill nobody leads ({o and o["no"]})')
    go(pg, '#/team/bill/' + quote(o['id'], safe=''))
    ok(pg.evaluate(TXT, '#teamSheetH') == 'Nobody leads this bill.' and pg.evaluate(TXT, '#teamTakeIt') == 'Take it', 'KR: the sheet says "Nobody leads this bill." with Nate\'s "Take it"')
    ok(pg.evaluate("() => [...document.querySelectorAll('.team-sheet .acts .btn')].map(b => b.innerText.trim())") == ['Take it', 'Give to…'], 'KR: Take it is the filled button, Give to… the quiet one')
    ok(pg.evaluate("() => +document.querySelectorAll('.team-sec .team-gh .team-n')[1].dataset.n") == nl0 + 1, f'KR: No lead yet counts {nl0 + 1} (the practice copy\'s {nl0} and this one)')
    pg.click('#teamTakeIt'); pg.wait_for_timeout(300)
    ok(pg.evaluate(TXT, '#teamSheetH') == f'You lead {o["name"]} now.' and pg.evaluate(LEADS, o['id']) == [pg.evaluate(MODEL)['me']], f'KR: Take it: "{pg.evaluate(TXT, "#teamSheetH")}"')
    pg.click('#toastUndo'); pg.wait_for_timeout(400)
    ok(pg.evaluate(LEADS, o['id']) == [] and pg.evaluate('() => location.hash') == '#/team/bill/' + quote(o['id'], safe=''), 'KR: Undo: nobody leads it again, and the bill\'s sheet is back')
    pg.click('.team-sheet a[href^="#/team/give/"]'); pg.wait_for_timeout(300)
    h1 = pg.evaluate(TXT, 'main h1')
    ok(h1 == f'Who should lead {o["name"]}?' and pg.evaluate(TXT, '.backbar .back') == 'Back to Team', f'KR: Give to… opens its own page: "{h1}", {pg.evaluate(TXT, ".backbar .back")}')
    first = pg.evaluate("() => { const b = document.querySelector('.team-who'); return { id: b.dataset.id, on: b.getAttribute('aria-checked'), flag: (b.querySelector('.team-flag') || {}).innerText || '' }; }")
    me = pg.evaluate(MODEL)['me']
    if o['lead'] and o['lead']['id'] != me:
        ok(first['id'] == o['lead']['id'] and first['on'] == 'true' and 'leads this issue' in first['flag'], 'KR: the issue\'s lead is offered first, chosen, and marked "leads this issue"')
        ok(pg.evaluate(TXT, '#teamGive') == 'Give to ' + o['lead']['name'], f'KR: the button names the person ("{pg.evaluate(TXT, "#teamGive")}")')
    else:
        ok(pg.evaluate("() => document.querySelector('#teamGive').disabled") is True and pg.evaluate(TXT, '#teamGive') == 'Give to…', 'KR: nobody is chosen yet, so "Give to…" waits')
    ok(pg.evaluate("id => ![...document.querySelectorAll('.team-who')].some(b => b.dataset.id === id)", me), 'KR: the list leaves me out (I have Take it)')
    pick = pg.evaluate("() => { const b = [...document.querySelectorAll('.team-who')].find(b => b.getAttribute('aria-checked') !== 'true'); b.click(); return { id: b.dataset.id, name: b.dataset.name }; }")
    ok(pg.evaluate(TXT, '#teamGive') == 'Give to ' + pick['name'] and pg.evaluate("() => document.querySelectorAll('.team-who[aria-checked=true]').length") == 1, f'KR: picking {pick["name"]} changes the button and leaves one chosen')
    pg.click('#teamGive'); pg.wait_for_timeout(300)
    txt = pg.evaluate(MAINT)
    ok(pg.evaluate(TXT, '#teamSheetH') == f'{pick["name"]} leads {o["name"]} now.' and pg.evaluate(LEADS, o['id']) == [pick['id']], f'KR: Give: "{pg.evaluate(TXT, "#teamSheetH")}"')
    ok(f'In Slack, to {pick["name"]}' in txt and 'gave you' in txt and f'{pick["name"]} is told.' in txt, 'KR: the done page shows the words the new lead is told')
    # F3: "Next:" is an open step on the bill (or left out when none is open), and each open step that stays with someone else is listed
    opn, msg = pg.evaluate(OPEN, [o['id']]), pg.evaluate(MSG, pick['name'])
    nx = msg.split('Next: ', 1)[1] if 'Next: ' in msg else ''
    ok((nx and any(nx.startswith(x['verb']) for x in opn)) or (not nx and not opn), f'KR: the new lead\'s "Next:" names an open step on the bill, or is left out with none open (F3) ("{msg}"; open: {[x["verb"] for x in opn]})')
    want = [x for x in opn if any(h != pick['id'] for h in x['holders'])]
    ok(pg.evaluate("() => document.querySelectorAll('.team-stay li').length") == len(want), f'KR: the done page lists each open step that stays with someone else (F3) ({[x["verb"] for x in want]})')
    ok(pg.evaluate(MODEL)['units'] >= 1, 'KR: the change waits for an admin\'s look')
    pg.click('#toastUndo'); pg.wait_for_timeout(400)
    ok(pg.evaluate(LEADS, o['id']) == [], 'KR: Undo: nobody leads it again')
    go(pg, '#/team/give/' + quote(o['was'][0] + 'x', safe=''))
    ok(pg.evaluate(TXT, 'main h1') == 'That bill has a lead now.', 'KR: Give to for a bill that has a lead says so calmly')
    ok(not errs, 'KR: Take it and Give to ran with no error' + ('' if not errs else f' :: {errs[:3]}'))
    pg.close()

    # ------------------------------------------------------------------ a phone: the list is the page; a row opens full screen; Back
    pg, errs, bad = open_as('NT', 390, 844, '#/more')
    go(pg, '#/team')
    ok(pg.evaluate("() => !document.querySelector('.team-sheet')") and pg.evaluate(TXT, 'main h1') == 'Team', 'phone: the list is the page')
    pg.click('.team-list a.team-row'); pg.wait_for_timeout(300)
    ok(pg.evaluate('() => location.hash').startswith('#/team/step/') and pg.evaluate(TXT, '.backbar .back') == 'Back to Team' and '’s move:' in pg.evaluate(TXT, 'main h1'), f'phone: a row opens full screen with "Back to Team" ("{pg.evaluate(TXT, "main h1")}")')
    pg.click('.backbar .xbtn'); pg.wait_for_timeout(300)
    ok(pg.evaluate('() => location.hash') == '#/team', 'phone: Close returns to Team')
    pg.click('.backbar .back'); pg.wait_for_timeout(300)
    ok(pg.evaluate('() => location.hash') == '#/more', f'phone: Back from Team returns to More ({pg.evaluate("() => location.hash")})')
    pg.close()
    pg, errs, bad = open_as('NT', 1440, 900, '#/more')
    go(pg, '#/team')
    pg.evaluate("() => document.querySelectorAll('.team-list a.team-row')[1].click()"); pg.wait_for_timeout(300)
    ok(pg.evaluate('() => location.hash').startswith('#/team/step/') and pg.evaluate(TXT, '.backbar .back') == 'Back to More', 'laptop: a pick beside the list takes Team\'s place, so Back still says "Back to More"')
    ok(pg.evaluate("() => document.querySelectorAll('.team-list a[aria-current]').length") == 1, 'laptop: the picked row is the one marked current')
    n_hidden = pg.evaluate("() => document.querySelectorAll('#teamMoreLateL li[hidden]').length")
    if pg.evaluate(TXT, '#teamMoreLate'):
        pg.click('#teamMoreLate'); pg.wait_for_timeout(100)
        ok(n_hidden > 0 and pg.evaluate("() => document.querySelectorAll('#teamMoreLateL li[hidden]').length") == 0 and pg.evaluate(TXT, '#teamMoreLate') == 'Show fewer', 'laptop: "Show N more" opens the rest of the rows in place')
    pg.click('.backbar .back'); pg.wait_for_timeout(300)
    ok(pg.evaluate('() => location.hash') == '#/more', 'laptop: Back returns to More')
    pg.close()

    # ------------------------------------------------------------------ Many at once (NT, laptop and phone)
    for (w, h) in [(1440, 900), (390, 844)]:
        tag = f'many {w}'
        pg, errs, bad = open_as('NT', w, h, '#/team/many')
        kr = pg.evaluate("() => { const a = window.__staff8.ctx.S.advocates.find(a => a.initials === 'KR'); return { id: a.id, name: a.full_name }; }")
        m = pg.evaluate(MODEL)
        mine = pg.evaluate("async () => { const t = await import('./staff7/team_data.js'); return t.leadsOf(window.__staff8.ctx.me); }")
        who0 = pg.evaluate("() => document.querySelector('#teamWho').value"); opt0 = pg.evaluate("() => { const s = document.querySelector('#teamWho'); return s.options[s.selectedIndex].text; }")
        if not m['leads'] and mine:   # WALKL-3: no bill lacks a lead, so the page opens on my own bills
            ok(who0 == m['me'] and opt0 == f'Your bills · {mine}' and pg.evaluate("() => document.querySelector('#teamManyH').textContent.replace(/\\s+/g, ' ').trim()") == f'Your bills · {mine}' and pg.evaluate(TXT, '.team-head .lede') == f'You lead {mine} bills.',
               f'{tag}: with every bill led it opens on my own bills ("{opt0}", "{pg.evaluate(TXT, ".team-head .lede")}")')
        else:
            ok(who0 == 'nolead', f'{tag}: with a bill nobody leads it opens on No lead yet ({who0})')
        ok(pg.evaluate("() => !document.querySelector('#teamAll, .team-all, .team-tool input[type=checkbox]')"), f'{tag}: no "Select all" tick box above the rows')
        pg.focus('#teamWho'); pg.select_option('#teamWho', 'nolead'); pg.wait_for_timeout(250)
        if not m['leads']:   # the empty list stays calm, and its hint names both uses
            ok(pg.evaluate(TXT, '.team-head .lede') == 'Every bill has a lead.' and pg.evaluate("() => !document.querySelector('#teamPickAll, #teamFoot, #teamIssue, #teamPos')") and 'To hand your bills or a teammate’s to someone else, pick whose bills.' in pg.evaluate(MAIN),
               f'{tag}: No lead yet, with every bill led: the page says so, its hint names both uses, and nothing else shows')
        pg.focus('#teamWho')   # as a person does: the box has the focus when its choice changes
        pg.select_option('#teamWho', kr['id']); pg.wait_for_timeout(250)
        n = pg.evaluate("() => +document.querySelector('#teamManyH .team-n').dataset.n")
        led = pg.evaluate("async id => { const t = await import('./staff7/team_data.js'); return t.leadsOf(window.__staff8.ctx.S.advocates.find(a => a.id === id)); }", kr['id'])
        ok(n == led and pg.evaluate(TXT, '.team-head .lede') == f'{kr["name"]} leads {led} bills.', f'{tag}: Whose bills = Kris lists the {led} bills Kris leads ({n})')
        ok(pg.evaluate("() => document.activeElement && document.activeElement.id") == 'teamWho', f'{tag}: the filter keeps the focus after the list is drawn again')
        ok(pg.evaluate("() => document.querySelector('#teamManyH').textContent.replace(/\\s+/g, ' ').trim()") == f'{kr["name"]}’s bills · {n}', f'{tag}: the list\'s label is "{kr["name"]}’s bills · {n}"')
        # WALKA-10: each row says what the bill waits on in the Bills page's words
        wd = pg.evaluate("""async () => { const B = await import('./staff8/bills.js'), S = window.__staff8.ctx.S;
          return [...document.querySelectorAll('.team-m')].map(l => { const b = S.bills.find(x => x.id === l.querySelector('.team-chk').dataset.id); return [l.querySelector('.team-m-w').textContent.trim(), B.nextOf(b).words]; }).filter(([a, b]) => a !== b); }""")
        ok(not wd, f'{tag}: each row says what the bill waits on in the Bills page\'s words ({wd[:3]})')
        if w == 1440:
            pos = pg.evaluate("() => [...document.querySelector('#teamPos').options].map(o => o.value).filter(Boolean)")
            pg.select_option('#teamPos', pos[0]); pg.wait_for_timeout(250)
            n2 = pg.evaluate("() => +document.querySelector('#teamManyH .team-n').dataset.n")
            ok(0 < n2 <= n and pg.evaluate("p => [...document.querySelectorAll('.team-chk')].every(c => window.__staff8.ctx.S.bills.find(b => b.id === c.dataset.id).position === p)", pos[0]), f'{tag}: the position filter narrows the list ({n} to {n2})')
            pg.select_option('#teamPos', ''); pg.wait_for_timeout(250)
            ok(pg.evaluate(TXT, '.team-more span') == f'Showing 11 of {n}', f'{tag}: the first 11 show, with "Show all"')
        ok(pg.evaluate(TXT, '#teamPicked') == 'Tick the bills first.' and pg.evaluate("() => document.querySelector('#teamGiveN').disabled && document.querySelector('#teamTakeN').disabled"), f'{tag}: with nothing ticked the buttons wait')
        ids = pg.evaluate("() => { const cs = [...document.querySelectorAll('.team-chk')].slice(0, 2); cs.forEach(c => c.click()); return cs.map(c => c.dataset.id); }"); pg.wait_for_timeout(100)
        nos = pg.evaluate("() => [...document.querySelectorAll('.team-chk')].slice(0, 2).map(c => c.closest('.team-m').querySelector('.bn-no').innerText.replace(/\\s+/g, ' ').trim())")   # "· HB 1562"
        ok(pg.evaluate(TXT, '#teamPicked') == '2 bills picked' and pg.evaluate(TXT, '#teamGiveN') == 'Give 2 to…' and pg.evaluate(TXT, '#teamTakeN') == 'Take 2', f'{tag}: two ticks: "2 bills picked", "Give 2 to…", "Take 2"')
        ok(pg.evaluate(TXT, '#teamPickAll') == f'Pick all {n}' and pg.evaluate("() => !!document.querySelector('#teamFoot #teamPickAll') && document.querySelector('#teamPickAll').tagName === 'BUTTON'"), f'{tag}: "Pick all {n}" is words in the bar under the list, apart from the rows\' boxes')
        c = pg.evaluate(CHECK); ok(len(c['filled']) <= 1 and c['side'] <= 0, f'{tag}: one filled button, no sideways scroll with the foot showing')
        pg.click('#teamGiveN'); pg.wait_for_timeout(300)
        ok(pg.evaluate('() => location.hash') == '#/team/many/give' and pg.evaluate(TXT, 'main h1') == 'Who should lead these 2 bills?', f'{tag}: "Give 2 to…" asks who ("{pg.evaluate(TXT, "main h1")}")')
        ok(pg.evaluate(TXT, '.backbar .back') == 'Back to Many at once', f'{tag}: Back says "Back to Many at once" ("{pg.evaluate(TXT, ".backbar .back")}")')
        gv = pg.evaluate("id => { const bs = [...document.querySelectorAll('.team-who')], on = bs.find(b => b.getAttribute('aria-checked') === 'true'); return { kris: bs.some(b => b.dataset.id === id), on: on ? ((on.querySelector('.team-flag') || {}).textContent || 'no flag') : '' }; }", kr['id'])
        ok(not gv['kris'] and (gv['on'] == '' or 'leads the issue for' in gv['on']), f'{tag}: Kris, whose bills these are, is not offered; the one chosen first leads the issue, or nobody is chosen ({gv})')
        lede = pg.evaluate(TXT, 'main .lede') or ''
        ok(len(nos) == 2 and all(x in lede for x in nos), f'{tag}: the give page names both bills with their numbers ("{lede}")')
        pick = pg.evaluate("me => { const b = [...document.querySelectorAll('.team-who')].find(b => b.dataset.name !== 'Kris'); b.click(); return { id: b.dataset.id, name: b.dataset.name }; }", '')
        ok(pg.evaluate(TXT, '#teamGiveGo') == f'Give 2 to {pick["name"]}', f'{tag}: the button names the person ("{pg.evaluate(TXT, "#teamGiveGo")}")')
        # WALKA-2: a give that would change nothing says so (here the two bills became theirs first, as from another window), and nothing is recorded
        nc0 = pg.evaluate("() => (window.__staff8.ctx.S.leadChanges || []).length")
        pg.evaluate("([ids, to]) => ids.forEach(i => { window.__staff8.ctx.S.assignments[i] = [to]; })", [ids, pick['id']])
        pg.click('#teamGiveGo'); pg.wait_for_timeout(300)
        t = pg.evaluate(TOAST)
        ok(t and t['text'] == f'{pick["name"]} already leads these 2 bills.' and pg.evaluate('() => location.hash') == '#/team/many/give' and pg.evaluate("() => (window.__staff8.ctx.S.leadChanges || []).length") == nc0, f'{tag}: a give that changes nothing says so ({t})')
        pg.evaluate("([ids, to]) => ids.forEach(i => { window.__staff8.ctx.S.assignments[i] = [to]; })", [ids, kr['id']])
        n0 = pg.evaluate("() => (window.__staff8.ctx.S.leadChanges || []).length")
        pg.click('#teamGiveGo'); pg.wait_for_timeout(300)
        t = pg.evaluate(TOAST)
        ok(pg.evaluate('() => location.hash').startswith('#/team/many/done/') and pg.evaluate(TXT, 'main h1') == f'{pick["name"]} leads 2 more bills now.', f'{tag}: done: "{pg.evaluate(TXT, "main h1")}"')
        ok(t and t['undo'] and t['text'] == f'2 bills given to {pick["name"]}.', f'{tag}: the toast: {t}')
        ok(all(x in (pg.evaluate(TXT, 'main .team-done .lede') or '') for x in nos), f'{tag}: the done page names both bills with their numbers ("{pg.evaluate(TXT, "main .team-done .lede")}")')
        recs = pg.evaluate("n => window.__staff8.ctx.S.leadChanges.slice(n).map(r => r.group)", n0)
        ok(len(recs) == 2 and recs[0] and recs[0] == recs[1] and all(pg.evaluate(LEADS, i) == [pick['id']] for i in ids), f'{tag}: two records share one group, and both bills are {pick["name"]}\'s')
        ok(f'gets one message listing them' in pg.evaluate(MAIN) and 'gave you 2 bills' in pg.evaluate(MAIN), f'{tag}: the done page shows the one message')
        pg.click('#toastUndo'); pg.wait_for_timeout(400)
        ok(all(pg.evaluate(LEADS, i) == [kr['id']] for i in ids) and pg.evaluate("() => (window.__staff8.ctx.S.leadChanges || []).length") == n0 and pg.evaluate('() => location.hash') == '#/team/many', f'{tag}: ONE Undo puts both bills back and returns to the list')
        pg.evaluate("() => document.querySelectorAll('.team-chk')[0].click()"); pg.wait_for_timeout(100)
        pg.click('#teamTakeN'); pg.wait_for_timeout(300)
        ok(pg.evaluate(TXT, 'main h1') == 'You lead 1 more bill now.' and pg.evaluate(LEADS, ids[0]) == [pg.evaluate(MODEL)['me']], f'{tag}: Take 1: "{pg.evaluate(TXT, "main h1")}"')
        pg.click('#toastUndo'); pg.wait_for_timeout(400)
        ok(pg.evaluate(LEADS, ids[0]) == [kr['id']], f'{tag}: Undo gives it back to Kris')
        pg.click('#teamPickAll'); pg.wait_for_timeout(100)
        ok(pg.evaluate(TXT, '#teamPicked') == f'{n} bills picked' and pg.evaluate("() => !document.querySelector('#teamPickAll') && document.activeElement && document.activeElement.id") == 'teamClear', f'{tag}: Pick all ticks all {n}, and the focus moves to Clear the ticks')
        pg.click('#teamClear'); pg.wait_for_timeout(100)
        ok(pg.evaluate(TXT, '#teamPicked') == 'Tick the bills first.' and pg.evaluate("() => document.activeElement && document.activeElement.id") == 'teamPickAll', f'{tag}: Clear the ticks, and the focus moves to Pick all')
        go(pg, '#/team/many/give')
        ok(pg.evaluate(TXT, 'main h1') == 'Team', f'{tag}: the give page with nothing ticked is the list')
        ok(not errs, f'{tag}: no error' + ('' if not errs else f' :: {errs[:3]}'))
        pg.close()

    # ------------------------------------------------------------------ R-431 final fix F3: Kris gives HB 1562, where she has Resubmit testimony, to James
    pg, errs, bad = open_as('KR', 1440, 900, '#/team/many')
    ppl = pg.evaluate("() => Object.fromEntries(window.__staff8.ctx.S.advocates.filter(a => ['KR', 'JM'].includes(a.initials)).map(a => [a.initials, { id: a.id, name: a.full_name }]))")
    kr, jm = ppl['KR'], ppl['JM']
    hb = pg.evaluate("() => window.__staff8.ctx.S.bills.find(b => String(b.bill_number).replace(/\\s/g, '') === 'HB1562').id")
    rs = [x['holders'] for x in pg.evaluate(OPEN, [hb]) if x['kind'] == 'resubmit']
    ok(rs == [[kr['id']]], f'F3: before the give, Kris has Resubmit testimony on HB 1562 ({rs})')
    pg.focus('#teamWho'); pg.select_option('#teamWho', kr['id']); pg.wait_for_timeout(250)
    pg.evaluate("() => { const b = document.querySelector('#teamShowAll'); if (b && b.innerText.trim() === 'Show all') b.click(); }"); pg.wait_for_timeout(200)
    pg.evaluate("id => document.querySelector(`.team-chk[data-id='${id}']`).click()", hb); pg.wait_for_timeout(100)
    pg.click('#teamGiveN'); pg.wait_for_timeout(300)
    pg.evaluate("id => [...document.querySelectorAll('.team-who')].find(b => b.dataset.id === id).click()", jm['id']); pg.wait_for_timeout(100)
    pg.click('#teamGiveGo'); pg.wait_for_timeout(400)
    ok(pg.evaluate(TXT, 'main h1') == f'{jm["name"]} leads 1 more bill now.' and pg.evaluate(LEADS, hb) == [jm['id']], f'F3: done: "{pg.evaluate(TXT, "main h1")}"')
    stay = pg.evaluate(TXT, '.team-stay') or ''
    ok(f'You still have Resubmit testimony on HB 1562, late, still accepted until today 1:10 PM. {jm["name"]} has it too.' in stay, f'F3 and X7: the done page says the open step stays with Kris, in Home\'s words, and James has it too ("{stay}")')
    msg = pg.evaluate(MSG, jm['name'])
    ok(msg == f'{kr["name"]} gave you Youth mental health app pilot HB 1562. Next: Resubmit testimony, late, still accepted until today 1:10 PM. {kr["name"]} has it too.' and 'Write testimony' not in msg, f'F3 and X7: James is told the real next step, in Home\'s words, and who else has it ("{msg}")')
    rs = [x['holders'] for x in pg.evaluate(OPEN, [hb]) if x['kind'] == 'resubmit']
    ok(len(rs) == 1 and sorted(rs[0]) == sorted([kr['id'], jm['id']]) and any(s.startswith('t-HB1562-') for s in pg.evaluate("() => window.__staff8.ctx.steps().map(s => s.id)")), f'F3: the step stays on Kris\'s Home (the writer keeps the letter, as in staff7) and is on James\'s too ({rs})')
    c = pg.evaluate(CHECK); ok(len(c['h1']) == 1 and len(c['filled']) <= 1 and c['side'] <= 0, f'F3: one h1, at most one filled button, no sideways scroll ({c["filled"]})')
    pg.screenshot(path=os.path.join(SHOTS, 'f3-give-KR-1440.png'), full_page=True)
    pg.click('#toastUndo'); pg.wait_for_timeout(400)
    ok(pg.evaluate(LEADS, hb) == [kr['id']], 'F3: Undo gives HB 1562 back to Kris')
    ok(not errs, 'F3: no error' + ('' if not errs else f' :: {errs[:3]}'))
    pg.close()

    # WALKL-3 with every bill led: the practice copy's two bills nobody leads (STRUCT-5) are given to me in practice memory before Many at once
    # first opens, so it opens on my own bills, and No lead yet says every bill has a lead
    pg, errs, bad = open_as('NT', 1440, 900, '#/team')
    me = pg.evaluate(MODEL)['me']
    pg.evaluate("([ids, me]) => ids.forEach(i => { window.__staff8.ctx.S.assignments[i] = [me]; })", [pg.evaluate(PRACTICE), me])
    m = pg.evaluate(MODEL)
    mine = pg.evaluate("async () => { const t = await import('./staff7/team_data.js'); return t.leadsOf(window.__staff8.ctx.me); }")
    go(pg, '#/team/many')
    who0 = pg.evaluate("() => document.querySelector('#teamWho').value"); opt0 = pg.evaluate("() => { const s = document.querySelector('#teamWho'); return s.options[s.selectedIndex].text; }")
    ok(not m['leads'] and mine and who0 == me and opt0 == f'Your bills · {mine}' and pg.evaluate("() => document.querySelector('#teamManyH').textContent.replace(/\\s+/g, ' ').trim()") == f'Your bills · {mine}' and pg.evaluate(TXT, '.team-head .lede') == f'You lead {mine} bills.',
       f'many 1440: with every bill led it opens on my own bills ("{opt0}", "{pg.evaluate(TXT, ".team-head .lede")}")')
    pg.focus('#teamWho'); pg.select_option('#teamWho', 'nolead'); pg.wait_for_timeout(250)
    ok(pg.evaluate(TXT, '.team-head .lede') == 'Every bill has a lead.' and pg.evaluate("() => !document.querySelector('#teamPickAll, #teamFoot, #teamIssue, #teamPos')") and 'To hand your bills or a teammate’s to someone else, pick whose bills.' in pg.evaluate(MAIN),
       'many 1440: No lead yet, with every bill led: the page says so, its hint names both uses, and nothing else shows')
    ok(not errs, 'many 1440, every bill led: no error' + ('' if not errs else f' :: {errs[:3]}'))
    pg.close()

    # ------------------------------------------------------------------ the admins' look-over of lead changes
    pg, errs, bad = open_as('NT', 1440, 900, '#/team/changes')
    m = pg.evaluate(MODEL); n = m['units']
    rows = pg.evaluate("() => [...document.querySelectorAll('.team-lc')].map(li => li.querySelector('.team-lc-1').innerText.trim() + ' | ' + li.querySelector('.team-lc-2').innerText.trim())")
    ok(len(rows) == n and pg.evaluate(TXT, 'main h1') == f'Look over {n} lead changes', f'NT: the look-over lists the {n} changes that wait (a group is one row): {pg.evaluate(TXT, "main h1")}')
    order = pg.evaluate("async () => { const t = await import('./staff7/team_data.js'); return t.pendingUnits().sort((x, y) => (y.unusual - x.unusual) || y.at - x.at).map(u => u.unusual); }")
    ok(order == sorted(order, reverse=True) and ('nobody led' not in rows[0] if any(order) else True), f'NT: a change to an existing lead comes before one nobody led ({order})')
    p7 = br.new_page(viewport={'width': 1440, 'height': 900})
    p7.goto(f'{BASE}/staff7.html?demo=1&as=NT#/do/leads'); p7.wait_for_selector('.lcr', timeout=15000)
    ok(p7.evaluate("() => document.querySelectorAll('.lcr').length") == n, f'NT: staff7\'s page lists the same {n}')
    p7.close()
    see = pg.evaluate(TXT, '[data-see]')
    if see:
        pg.click('[data-see]'); pg.wait_for_timeout(150)
        k = int(see.split()[-1])
        ok(pg.evaluate("() => document.querySelectorAll('.team-lc-bills li').length") == k and pg.evaluate(TXT, '[data-see]') == f'Hide the {k}', f'NT: "{see}" lists the group\'s bills')
    ok(pg.evaluate(TXT, '#teamApproveAll') == f'Approve all {n}' and len(pg.evaluate(CHECK)['filled']) == 1, 'NT: "Approve all N" is the one filled button')
    pg.click('.team-lc [data-ok]'); pg.wait_for_timeout(300)
    t = pg.evaluate(TOAST)
    ok(pg.evaluate("() => document.querySelectorAll('.team-lc').length") == n - 1 and t and t['undo'] and t['text'].startswith('Approved'), f'NT: Approve takes the row off the list, with Undo ({t})')
    pg.click('#toastUndo'); pg.wait_for_timeout(300)
    ok(pg.evaluate("() => document.querySelectorAll('.team-lc').length") == n, 'NT: Undo brings it back')
    back = pg.evaluate("() => document.querySelector('.team-lc [data-putback]').dataset.putback")
    billid = pg.evaluate("async k => { const t = await import('./staff7/team_data.js'); const u = t.pendingUnits().find(u => u.key === k); return { id: u.recs[0].bill_id, from: u.recs[0].from, to: u.recs[0].to }; }", back)
    pg.click('.team-lc [data-putback]'); pg.wait_for_timeout(300)
    t = pg.evaluate(TOAST)
    ok(pg.evaluate(LEADS, billid['id']) == billid['from'] and t and t['undo'] and t['text'].startswith('Put back'), f'NT: Put back returns the earlier lead, with Undo ({t})')
    ok(pg.evaluate('() => location.hash') == '#/team/changes' and pg.evaluate(TXT, 'main h1') == f'Look over {n - 1} lead changes', f'NT: Put back stays on the look-over, one row fewer ({pg.evaluate("() => location.hash")})')
    ok('In Slack, to' in pg.evaluate(MAINT) and 'put back' in pg.evaluate(MAINT), 'NT: the page shows what both people are told')
    pg.click('#toastUndo'); pg.wait_for_timeout(300)
    ok(pg.evaluate(LEADS, billid['id']) == [billid['to']] and pg.evaluate("() => document.querySelectorAll('.team-lc').length") == n and 'In Slack' not in pg.evaluate(MAINT), 'NT: Undo makes the change count again')
    pg.click('#teamApproveAll'); pg.wait_for_timeout(300)
    ok(pg.evaluate(TXT, 'main h1') == 'All lead changes are looked over.' and pg.evaluate(MODEL)['units'] == 0, 'NT: Approve all: "All lead changes are looked over."')
    pg.click('#toastUndo'); pg.wait_for_timeout(300)
    ok(pg.evaluate(MODEL)['units'] == n, 'NT: Undo brings all of them back')
    go(pg, '#/do/leads')
    ok(pg.evaluate(TXT, 'main h1') == f'Look over {n} lead changes', 'NT: staff7\'s address #/do/leads opens the same page')
    ok(not errs, 'NT: the look-over ran with no error' + ('' if not errs else f' :: {errs[:3]}'))
    pg.close()
    for who in ['KR', 'JM', 'JS', 'KV', 'MR']:
        pg, errs, bad = open_as(who, 1440, 900, '#/team/changes')
        adm = pg.evaluate(MODEL)['admin']; h1 = pg.evaluate(TXT, 'main h1')
        # someone who is not an admin is told plainly whose page it is, with the way to Home
        nonadm = h1 == 'Only admins look over lead changes.' and pg.evaluate(TXT, 'main .msg-acts a') == 'Go to Home'
        ok((h1.startswith('Look over') or h1.startswith('All lead')) if adm else nonadm, f'{who}: the look-over is for admins ({"admin" if adm else "not an admin"}: "{h1}")')
        if not adm:
            go(pg, '#/do/leads')
            ok(pg.evaluate(TXT, 'main h1') == 'Only admins look over lead changes.', f'{who}: staff7\'s address #/do/leads says the same ("{pg.evaluate(TXT, "main h1")}")')
        pg.close()

    # ------------------------------------------------------------------ Give this ask
    pg, errs, bad = open_as('KR', 1440, 900)
    m = pg.evaluate(MODEL)
    if m['asks']:
        key = m['asks'][0]
        go(pg, '#/give/' + quote(key, safe=''))
        hold0 = pg.evaluate("async k => { const a = await import('./staff7/ask_data.js'); return JSON.stringify(a.holdOf(k)); }", key)
        ok(pg.evaluate(TXT, 'main h1') == 'Give this ask' and pg.evaluate(TXT, '#teamAskQ') == 'Who should take this ask over?' and len(pg.evaluate(CHECK)['filled']) == 0, 'KR: Give this ask asks who should take it over')
        holder = pg.evaluate("async k => { const a = await import('./staff7/ask_data.js'); return a.askById(k).holder; }", key)
        ok(pg.evaluate("h => ![...document.querySelectorAll('[data-to]')].some(b => b.dataset.to === h)", holder), 'KR: the person who has the ask is not offered')
        to = pg.evaluate("me => { const b = [...document.querySelectorAll('[data-to]')].find(b => b.dataset.to !== me); b.click(); return { id: b.dataset.to, name: b.querySelector('b').innerText }; }", m['me']); pg.wait_for_timeout(300)
        t = pg.evaluate(TOAST)
        ok(pg.evaluate(TXT, 'main h1') == f'{to["name"]} has this ask now.' and t and t['undo'], f'KR: one click gives it: "{pg.evaluate(TXT, "main h1")}", with Undo')
        ok(pg.evaluate("async k => { const a = await import('./staff7/ask_data.js'); return a.askById(k).holder; }", key) == to['id'] and 'Follow up with the chair' in pg.evaluate(MAIN), 'KR: the ask is theirs, and the page says what happens next')
        pg.click('#toastUndo'); pg.wait_for_timeout(300)
        ok(pg.evaluate("async k => { const a = await import('./staff7/ask_data.js'); return JSON.stringify(a.holdOf(k)); }", key) == hold0 and pg.evaluate(TXT, 'main h1') == 'Give this ask', 'KR: Undo puts the ask back where it was')
    ok(not errs, 'KR: Give this ask ran with no error' + ('' if not errs else f' :: {errs[:3]}'))

    # ------------------------------------------------------------------ Waiting on others and Suggested (KR), then NT's follow-up
    for (wid, kind) in m['waiting']:
        go(pg, '#/waiting/' + quote(wid, safe=''))
        txt = pg.evaluate(MAINT); hrefs = pg.evaluate("() => [...document.querySelectorAll('main .acts a')].map(a => a.getAttribute('href'))")
        ok('Waiting on' in txt and 'Nothing for you to do. It comes back to you if it needs you.' in txt, f'KR waiting {kind}: says who it waits on and that nothing is needed')
        if kind == 'letter': ok(len(hrefs) == 2 and hrefs[0].startswith('#/letter/') and hrefs[1].startswith('#/bill/'), f'KR waiting letter: "Open the testimony" opens this app\'s letter page, "Open the bill" its bill page ({hrefs})')
        ok(pg.evaluate("() => !document.querySelector('main h1 a')"), f'KR waiting {kind}: the heading is words, not a link')
    for (sid, kind) in m['suggested']:
        go(pg, '#/suggested/' + quote(sid, safe=''))
        hrefs = pg.evaluate("() => [...document.querySelectorAll('main .acts a')].map(a => a.getAttribute('href'))")
        want = '#/bill/' if kind == 'reply' else '#/public'
        ok(len(hrefs) == 1 and hrefs[0].startswith(want) and pg.evaluate(TXT, '.backbar .back').startswith('Back to '), f'KR suggested {kind}: one button, to a page of this app ({hrefs})')
    pg.close()
    pg, errs, bad = open_as('NT', 1440, 900)
    for (sid, kind) in pg.evaluate(MODEL)['suggested']:
        go(pg, '#/suggested/' + quote(sid, safe=''))
        c = pg.evaluate(CHECK)
        ok(not c['out'] and pg.evaluate(TXT, 'main h1').startswith('Follow up with') if kind == 'followup' else not c['out'], f'NT suggested {kind}: "{pg.evaluate(TXT, "main h1")}" with no link to another app')
    # a follow-up with a supporter is done here: the old app's Mark done (DB.doneFollowup) with its Undo (DB.addFollowup), and its Call and Email
    fus = [sid for (sid, kind) in pg.evaluate(MODEL)['suggested'] if kind == 'followup']
    ok(len(fus) >= 1, f'NT: a follow-up with a supporter is under Suggested ({len(fus)})')
    if fus:
        sid = fus[0]; go(pg, '#/suggested/' + quote(sid, safe=''))
        acts = pg.evaluate("() => [...document.querySelectorAll('main .acts .btn')].map(e => [e.innerText.trim(), (e.getAttribute('href') || '').split(':')[0], e.classList.contains('filled')])")
        ok(acts and acts[0] == ['Mark done', '', True] and [a[:2] for a in acts[1:]] == [['Call', 'tel'], ['Email', 'mailto']], f'NT follow-up: "Mark done" is the one filled button, with Call and Email beside it ({acts})')
        n0 = pg.evaluate("() => window.__staff8.ctx.S.followups.length"); name = pg.evaluate(TXT, 'main h1').replace('Follow up with ', '', 1)
        pg.click('#teamFuDone'); pg.wait_for_timeout(300)
        t = pg.evaluate(TOAST)
        ok(pg.evaluate(TXT, 'main h1') == f'Followed up with {name}.' and t and t['undo'] and t['text'] == 'Follow-up done.' and pg.evaluate("() => window.__staff8.ctx.S.followups.length") == n0 - 1,
           f'NT follow-up: Mark done: "{pg.evaluate(TXT, "main h1")}", with Undo ({t})')
        c = pg.evaluate(CHECK)
        ok(sid not in [x[0] for x in pg.evaluate(MODEL)['suggested']] and len(c['h1']) == 1 and not c['filled'], f'NT follow-up: it is off Suggested; the done page has one h1 and no filled button ({c["filled"]})')
        pg.click('#toastUndo'); pg.wait_for_timeout(400)
        back = [x[0] for x in pg.evaluate(MODEL)['suggested'] if x[1] == 'followup']
        ok(pg.evaluate("() => window.__staff8.ctx.S.followups.length") == n0 and len(back) == len(fus) and pg.evaluate('() => decodeURIComponent(location.hash)') in ['#/suggested/' + b for b in back]
           and pg.evaluate(TXT, 'main h1') == f'Follow up with {name}', f'NT follow-up: Undo puts it back, and the page follows it ({pg.evaluate("() => location.hash")})')
    ok(not errs, 'NT: Suggested ran with no error' + ('' if not errs else f' :: {errs[:3]}'))
    pg.close()

    # ------------------------------------------------------------------ Take it back from Waiting on others (R-413 B4): KV sent testimony that waits for its first approval
    pg, errs, bad = open_as('KV', 1440, 900, '#/')
    tb = pg.evaluate(MODEL)['takeback']
    ok(len(tb) >= 1, f'KV: a letter KV sent waits for its first approval ({len(tb)})')
    if tb:
        wid, bid, did = tb[0]
        go(pg, '#/waiting/' + quote(wid, safe=''))
        st0 = pg.evaluate(DRAFT, [bid, did])
        ok(pg.evaluate(TXT, '#teamTakeBack') == 'Take it back' and 'The approver is not told.' in pg.evaluate(MAIN), 'KV: the waiting page offers "Take it back" and says the approver is not told')
        c = pg.evaluate(CHECK); ok(len(c['filled']) == 0 and len(c['h1']) == 1, f'KV: the waiting page has no filled button ({c["filled"]})')
        # CODE-5: every letter change goes through the data layer; note which calls are made
        pg.evaluate("() => { const DB = window.__staff8.ctx.DB; window.__tr = []; if (!DB.__spy) { const f = DB.transition; DB.transition = function (...a) { window.__tr.push(a[2]); return f.apply(this, a); }; DB.__spy = 1; } }")
        pg.click('#teamTakeBack'); pg.wait_for_timeout(400)
        t = pg.evaluate(TOAST); st1 = pg.evaluate(DRAFT, [bid, did])
        ok(pg.evaluate('() => location.hash').startswith('#/letter/' + quote(bid, safe='') + '/') and st1 and st1['status'] != 'review' and t and t['undo'] and t['text'] == 'Taken back. You can change it and send it again.',
           f'KV: Take it back: the letter is KV\'s again ({st1}), its page opens, the toast offers Undo ({t})')
        ok(wid not in [x[0] for x in pg.evaluate(MODEL)['waiting']], 'KV: it no longer waits on others')
        pg.click('#toastUndo'); pg.wait_for_timeout(400)
        ok(pg.evaluate(DRAFT, [bid, did]) == st0 and pg.evaluate('() => location.hash') == '#/waiting/' + quote(wid, safe='') and pg.evaluate(TXT, '#teamTakeBack') == 'Take it back',
           f'KV: Undo puts it back with the approver, and the waiting page back ({pg.evaluate(DRAFT, [bid, did])})')
        ok(pg.evaluate("() => window.__tr") == ['withdraw', 'submit'], f'KV: Take it back is the data layer\'s withdraw, and its Undo sends the letter again with the letter page\'s submit ({pg.evaluate("() => window.__tr")})')
        pg.click('#teamTakeBack'); pg.wait_for_timeout(400)
        pg.click('.backbar .back'); pg.wait_for_timeout(300)
        ok(not pg.evaluate('() => location.hash').startswith('#/waiting/'), f'KV: Back from the letter after Take it back skips the waiting page ({pg.evaluate("() => location.hash")})')
    ok(not errs, 'KV: Take it back ran with no error' + ('' if not errs else f' :: {errs[:3]}'))
    pg.close()
    # someone else who waits on the same letter is not offered Take it back
    pg, errs, bad = open_as('PH', 1440, 900, '#/')
    rows = [x[0] for x in pg.evaluate(MODEL)['waiting'] if x[1] == 'letter']
    for wid in rows:
        go(pg, '#/waiting/' + quote(wid, safe=''))
        ok(pg.evaluate(TXT, '#teamTakeBack') is None and 'Nothing for you to do.' in pg.evaluate(MAIN), 'PH: a letter someone else sent waits here without "Take it back"')
    ok(not errs, 'PH: no error' + ('' if not errs else f' :: {errs[:3]}'))
    pg.close()

    # ------------------------------------------------------------------ R-431 final fix F8: Kevin gives an ask from its follow-up step
    NEXT = "async () => { const st = await import('./staff7/steps.js'), P = await import('./staff8/parts.js'), o = window.__staff8.ctx.steps().filter(P.isOffered), n = st.homeRows(o)[0] || st.laterRows(o)[0]; return n ? [n.verb, P.stepWhen(n)] : ['', '']; }"
    for (w, h) in [(390, 844), (1440, 900)]:
        pg, errs, bad = open_as('KV', w, h, '#/')
        fu = pg.evaluate("() => window.__staff8.ctx.steps().filter(s => (s.kind === 'chairfu' || s.kind === 'decide') && s.askKey).map(s => ({ id: s.id, key: s.askKey }))")
        ok(bool(fu), f'F8 {w}: Kevin has a step an ask made ({fu[:1]})')
        if fu:
            go(pg, '#/do/' + quote(fu[0]['id'], safe=''))
            pg.click('main a[href^="#/give/"]'); pg.wait_for_timeout(300)
            ok(pg.evaluate(TXT, 'main h1') == 'Give this ask', f'F8 {w}: the step\'s "Give this ask" link opens the give page ({pg.evaluate(TXT, ".backbar .back")})')
            to = pg.evaluate("() => { const b = document.querySelector('[data-to]'); b.click(); return { id: b.dataset.to, name: b.querySelector('b').innerText }; }"); pg.wait_for_timeout(500)
            t = pg.evaluate(TOAST)
            ok(pg.evaluate('() => location.hash').startswith('#/give/') and pg.evaluate(TXT, 'main h1') == f'{to["name"]} has this ask now.' and t and t['undo'], f'F8 {w}: given: "{pg.evaluate(TXT, "main h1")}", Undo in the toast ({t})')
            ok(pg.evaluate(TXT, '.backbar .back') == 'Back to Home', f'F8 {w}: Back reads "Back to Home", not the follow-up that is gone ("{pg.evaluate(TXT, ".backbar .back")}")')
            (want, when), nx = pg.evaluate(NEXT), pg.evaluate(TXT, '.team-next') or ''
            ok((want and f'Next step: {want}' in nx and (not when or f'· {when}' in nx)) or (not want and 'Nothing else is waiting on you.' in nx), f'F8 {w}: the done page offers staff7\'s "Next step", its time in the rule\'s words ("{nx}"; {when!r})')
            c = pg.evaluate(CHECK)
            ok(len(c['h1']) == 1 and len(c['filled']) <= 1 and c['side'] <= 0 and (w >= 900 or not c['small']), f'F8 {w}: one h1, at most one filled button, no sideways scroll, 44px targets ({c["filled"]}, {c["small"]})')
            pg.screenshot(path=os.path.join(SHOTS, f'f8-given-KV-{w}.png'), full_page=True)
            if w == 1440:
                pg.click('#toastUndo'); pg.wait_for_timeout(400)
                ok(pg.evaluate(TXT, 'main h1') == 'Give this ask' and pg.evaluate("async k => { const a = await import('./staff7/ask_data.js'); return a.askById(k).holder; }", fu[0]['key']) == pg.evaluate(MODEL)['me'], 'F8 1440: Undo puts the ask back with Kevin')
            pg.click('.backbar .back'); pg.wait_for_timeout(400)
            ok(pg.evaluate('() => location.hash') in ('#/', '') and pg.evaluate(TXT, 'main h1') != 'That step is done or no longer yours.', f'F8 {w}: Back lands on Home ("{pg.evaluate(TXT, "main h1")}")')
        ok(not errs, f'F8 {w}: no error' + ('' if not errs else f' :: {errs[:3]}'))
        pg.close()

    # ------------------------------------------------------------------ R-431 last pass: Team reads the one rule (staff8/parts.js)
    # every row's step, found in every person's steps: its time (stepWhen short) and colour (toneOf) as the rule says them, and whether it is offered
    RULEROWS = """async () => { const P = await import('./staff8/parts.js'), st = await import('./staff7/steps.js'), t = await import('./staff7/team_data.js'), all = new Map();
      for (const a of t.people()) for (const s of st.stepsFor(a)) if (!all.has(s.id)) all.set(s.id, s);
      (await import('./staff6/today.js')).t6Fresh();
      return [...document.querySelectorAll('.team-list a.team-row[href^="#/team/step/"]')].map(a => { const id = decodeURIComponent(a.getAttribute('href').slice(12)), s = all.get(id), w = a.querySelector('.team-when');
        return { id, no: s ? s.no : '', kind: s ? s.kind : '', when: w ? w.textContent.replace(/\\s+/g, ' ').trim() : '', want: s ? P.stepWhen(s, { short: true }) : null,
          tone: w ? (['hot', 'amber'].find(c => w.classList.contains(c)) || 'calm') : '', wantTone: s ? P.toneOf(s) : null, offered: s ? P.isOffered(s) : null,
          sub: a.querySelector('.row-s').textContent.replace(/\\s+/g, ' ').trim() }; }); }"""
    SHEETX = """() => { const sh = document.querySelector('.team-sheet'); if (!sh) return null; const box = sh.querySelector('.team-due'), msg = sh.querySelector('.team-say-msg');
      return { h: (sh.querySelector('.team-h') || {}).textContent || '', box: box ? box.textContent.replace(/\\s+/g, ' ').trim() : '', tone: box ? (['hot', 'amber'].find(c => box.classList.contains(c)) || 'calm') : '',
        msg: msg ? msg.textContent : '', all: sh.textContent.replace(/\\s+/g, ' '), tell: (sh.querySelector('#teamTell') || {}).textContent || '' }; }"""
    WANT = """async id => { const P = await import('./staff8/parts.js'), st = await import('./staff7/steps.js'), t = await import('./staff7/team_data.js'); let s = null;
      for (const a of t.people()) { s = st.stepsFor(a).find(x => x.id === id); if (s) break; } (await import('./staff6/today.js')).t6Fresh();
      return s ? { long: P.stepWhen(s), verb: s.verb, name: s.name, tone: P.toneOf(s) } : null; }"""
    # the open steps on a bill, nobody's included, never a held File step
    OPENALL = """async ids => { const st = await import('./staff7/steps.js'), t = await import('./staff7/team_data.js'), P = await import('./staff8/parts.js'), set = new Set(ids), by = new Map();
      for (const a of t.people()) for (const s of st.stepsFor(a)) { const bs = s.members ? s.members.map(m => m.bill) : [s.bill];
        if (P.isOffered(s) && bs.some(b => b && set.has(b.id))) by.set(s.id, { id: s.id, verb: s.verb, kind: s.kind }); }
      (await import('./staff6/today.js')).t6Fresh(); return [...by.values()]; }"""
    SB3025 = """() => { const S = window.__staff8.ctx.S, b = S.bills.find(b => b.bill_number.replace(/\\s/g, '') === 'SB3025'), d = (S.drafts[b.id] || []).find(x => x.status === 'approved');
      return { bill: b.id, file: 't-SB3025-' + d.hearing_id, ck: 'ck-SB3025-' + d.hearing_id }; }"""
    # what Take this step would really do: the bill's lead change as staff6 makes it (setLeads), whether the steps model then gives the viewer
    # this step, then the change undone. An independent check of the sheet's button (team.js takeGives asks the model without saving a change)
    GIVES = """async id => { const c = window.__staff8.ctx, d = await import('./staff6/data.js'), st = await import('./staff7/steps.js'), t = await import('./staff7/team_data.js');
      const r = t.lateSteps(c.me).find(x => x.id === id); if (!r) return null;
      const res = await d.setLeads([r.step.bill.id], c.me.id, null, { skipSame: false }), gives = st.stepsFor(c.me).some(x => x.id === id);
      await d.undoLeadChanges(res.recs); (await import('./staff6/today.js')).t6Fresh(); window.__staff8.draw(); return gives; }"""
    # the note Tell kept for one step (staff7's told map: its message id and bill), not the last of all notes: bills' notes are kept per bill
    NOTEOF = "async id => { const t = await import('./staff7/team_data.js'), x = t.told.get(id); if (!x) return ''; const m = (window.__staff8.ctx.S.messages[x.billId] || []).find(y => y.id === x.msgId); return m ? m.body : ''; }"
    LASTNOTE = "() => { const all = Object.values(window.__staff8.ctx.S.messages || {}).flat(); return all.length ? all[all.length - 1].body : ''; }"
    NEXTROW = "() => { const d = [...document.querySelectorAll('.team-sheet .kv > div')].find(x => x.querySelector('dt').textContent.trim() === 'Next'); return d ? d.querySelector('dd').textContent.trim() : ''; }"
    def switch(pg, who, hash_='#/'):
        # the same tab as another practice person: the practice copy's writes come along (saved on pagehide), as the letter test walks it
        pg.goto(f'{BASE}/staff8.html?demo=1&as={who}{hash_}'); pg.wait_for_selector('html[data-ready="1"]', timeout=60000); pg.evaluate(FONTS); pg.wait_for_timeout(200)
    def row_of(rr, sid):
        return next((r for r in rr if r['id'] == sid), None)
    for (w, h) in [(1440, 900), (390, 844)]:
        T = f'LAST {w}'
        # X3, X7: every row is the rule's; HB 1562 (late) and SB 3076 (now) as Home and their step pages say them
        pg, errs, bad = open_as('NT', w, h)
        rr = pg.evaluate(RULEROWS)
        off = [(r['no'], r['when'], r['want'], r['tone'], r['wantTone']) for r in rr if r['when'] != r['want'] or r['tone'] != r['wantTone'] or not r['offered']]
        ok(rr and not off, f'{T}: every row\'s time is stepWhen\'s short phrase in toneOf\'s colour, and every row is offered ({len(rr)} rows; off: {off[:2]})')
        x7 = next((r for r in rr if r['no'] == 'HB 1562' and r['kind'] == 'resubmit'), None)
        ok(x7 and x7['sub'] == 'Kris has this · late, still accepted until 1:10 PM' and x7['tone'] == 'amber', f'{T} X7: Kris\'s HB 1562 row says Home\'s words in amber ({x7 and x7["sub"]!r})')
        x3 = next((r for r in rr if r['no'] == 'SB 3076'), None)
        ok(x3 and x3['sub'] == 'Kevin has this · due now, Capitol’s deadline 2:00 PM' and x3['tone'] == 'hot', f'{T} X3: Kevin\'s SB 3076 row says due now in coral, as its page says Resubmit now ({x3 and x3["sub"]!r})')
        for r, box in [(x7, 'Late, still accepted'), (x3, 'Resubmit now')]:
            if not r: continue
            go(pg, '#/team/step/' + quote(r['id'], safe='')); s, want = pg.evaluate(SHEETX), pg.evaluate(WANT, r['id'])
            ok(s and want and s['box'] == box and s['tone'] == want['tone'] and s['msg'] == f"{want['verb']} for {want['name']} is {want['long']}." and s['all'].count(want['long']) == 1,
               f'{T} {r["no"]}: the sheet\'s box says the state ("{s and s["box"]}"), Tell\'s message the rule\'s whole phrase, once ("{s and s["msg"]}")')
        if x3:
            who3 = (s['h'] or '').split('’s move')[0]
            pg.click('#teamTell'); pg.wait_for_timeout(150); note = pg.evaluate(LASTNOTE)
            ok(note == f'@{who3} {s["msg"]}', f'{T}: Tell sends the sheet\'s words ("{note}")')
            pg.click('#teamUntell'); pg.wait_for_timeout(150)
        # the TEAM check: a bill with no lead names only a real open step as Next, or leaves the row out (staff7 guessed "Ask for a hearing by …")
        for bid in pg.evaluate("() => [...document.querySelectorAll('.team-list a.team-row[href^=\"#/team/bill/\"]')].map(a => decodeURIComponent(a.getAttribute('href').slice(12)))")[:2]:
            go(pg, '#/team/bill/' + quote(bid, safe='')); nxt, opn = pg.evaluate(NEXTROW), pg.evaluate(OPENALL, [bid])
            ok((not opn and not nxt) or (opn and any(nxt.startswith(o['verb']) for o in opn)), f'{T}: a bill with no lead names a real open step as Next, or no Next ({nxt!r}; open: {[o["verb"] for o in opn]})')
        ok(not errs, f'{T}: no error' + ('' if not errs else f' :: {errs[:3]}'))
        pg.close()

        # X3: after Kevin takes HB 1523 back, its Write testimony is due now for whoever has it
        pg, errs, bad = open_as('KV', w, h, '#/')
        hb1523 = pg.evaluate("() => window.__staff8.ctx.S.bills.find(b => String(b.bill_number).replace(/\\s/g, '') === 'HB1523').id")
        tb = next((x for x in pg.evaluate(MODEL)['takeback'] if x[1] == hb1523), None)
        ok(tb is not None, f'{T} X3: Kevin\'s HB 1523 letter waits for approval, with Take it back ({tb and tb[0]})')
        if tb:
            go(pg, '#/waiting/' + quote(tb[0], safe='')); pg.click('#teamTakeBack'); pg.wait_for_timeout(500)
            switch(pg, 'NT', '#/team'); rr = pg.evaluate(RULEROWS)
            x = next((r for r in rr if r['no'] == 'HB 1523' and r['kind'] == 'write'), None)
            ok(x and x['sub'].endswith(' has this · due now, Capitol’s deadline 3:00 PM') and x['tone'] == 'hot' and x['when'] == x['want'], f'{T} X3: HB 1523\'s Write testimony row says due now in coral ({x and x["sub"]!r})')
        ok(not errs, f'{T} X3: no error' + ('' if not errs else f' :: {errs[:3]}'))
        pg.close()

        # X5: Kris opposes SB 3025: its approved letter is held. The File step is off the list; Check your testimony is on it, with its checker
        pg, errs, bad = open_as('KR', w, h, '#/bill/SB3025')
        ids = pg.evaluate(SB3025)
        pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150); pg.locator('#b8p-oppose').check(); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
        go(pg, '#/team/step/' + quote(ids['file'], safe=''))
        ok(pg.evaluate(TXT, 'main h1') == 'Filing is held until you check it.' and 'Your step, Check your testimony, is on Home.' in pg.evaluate(MAIN), f'{T} X5: Kris, who checks it, reads at the File step\'s Team address that it is held until she checks it, her step on Home ("{pg.evaluate(TXT, "main h1")}")')
        switch(pg, 'NT', '#/team'); rr = pg.evaluate(RULEROWS); ck = row_of(rr, ids['ck'])
        ok(row_of(rr, ids['file']) is None and ck and ck['sub'] == 'Kris has this · due 10:00 AM' and ck['tone'] == 'hot', f'{T} X5: no File step for SB 3025; Check your testimony is listed, "Kris has this · due 10:00 AM" ({ck and ck["sub"]!r})')
        go(pg, '#/team/step/' + quote(ids['ck'], safe='')); s = pg.evaluate(SHEETX)
        ok(s and s['h'] == 'Kris’s move: Check your testimony' and s['box'].startswith('Due in ') and s['box'].endswith(' min') and s['tone'] == 'hot' and s['msg'] == 'Check your testimony for State program to forgive medical debt is due today 10:00 AM.'
           and 'File testimony' not in s['all'] and 'file it' not in s['all'].lower() and s['tell'] == 'Tell Kris', f'{T} X5: the check\'s sheet offers Tell Kris to check it, never to file it ({s and s["box"]!r}, {s and s["msg"]!r})')
        pg.screenshot(path=os.path.join(SHOTS, f'last-check-NT-{w}.png'), full_page=True)
        pg.click('#teamTell'); pg.wait_for_timeout(150); note = pg.evaluate(LASTNOTE)
        ok(note.startswith('@Kris Check your testimony') and 'file' not in note.lower(), f'{T} X5: Tell asks Kris to check it, never to file it ("{note}")')
        pg.click('#teamUntell'); pg.wait_for_timeout(150)
        go(pg, '#/team/step/' + quote(ids['file'], safe=''))
        ok(pg.evaluate(TXT, 'main h1') == 'Filing is held until Kris checks it.', f'{T} X5: the held File step\'s address says heldOf\'s line ("{pg.evaluate(TXT, "main h1")}")')
        # Nate gives the lead to James: James checks it now
        go(pg, '#/bill/SB3025'); pg.locator('#b8EditGo').click(); pg.wait_for_timeout(150)
        jm = pg.evaluate("() => { const o = [...document.querySelectorAll('#b8Lead option')].find(x => x.textContent.trim() === 'James'); return o ? o.value : ''; }")
        pg.select_option('#b8Lead', jm); pg.locator('#b8Save').click(); pg.wait_for_timeout(700)
        go(pg, '#/team'); rr = pg.evaluate(RULEROWS); ck = row_of(rr, ids['ck'])
        ok(row_of(rr, ids['file']) is None and ck and ck['sub'] == 'James has this · due 10:00 AM', f'{T} X5: after the lead moves, Check your testimony is James\'s ({ck and ck["sub"]!r})')
        pg.screenshot(path=os.path.join(SHOTS, f'last-team-NT-{w}.png'), full_page=True)
        go(pg, '#/team/step/' + quote(ids['file'], safe=''))
        ok(pg.evaluate(TXT, 'main h1') == 'Filing is held until James checks it.', f'{T} X5: the held File step\'s address names James ("{pg.evaluate(TXT, "main h1")}")')
        switch(pg, 'KR', '#/team'); rr = pg.evaluate(RULEROWS); ck = row_of(rr, ids['ck'])
        ok(row_of(rr, ids['file']) is None and ck and ck['sub'] == 'James has this · due 10:00 AM', f'{T} X5: Kris\'s Team says James has the check, and no File step ({ck and ck["sub"]!r})')
        switch(pg, 'JM', '#/team'); rr = pg.evaluate(RULEROWS)
        ok(row_of(rr, ids['file']) is None and row_of(rr, ids['ck']) is None, f'{T} X5: James\'s Team leaves out his own check and the held File step')
        # the Waiting page: James's waiting row for the letter (if his list has it) sends him to his own step, never "Waiting on …"
        wr = [x[0] for x in pg.evaluate(MODEL)['waiting'] if x[1] == 'letter' and x[0].startswith('w:' + ids['bill'] + ':')]
        for wid in wr:
            go(pg, '#/waiting/' + quote(wid, safe='')); c = pg.evaluate(CHECK)
            ok(pg.evaluate(TXT, 'main h1') == 'Filing is held until you check it.' and 'Waiting on' not in pg.evaluate(MAIN) and c['filled'] == ['Check your testimony']
               and pg.evaluate("() => (document.querySelector('main .btn.filled') || {}).getAttribute?.('href') || ''") == '#/do/' + quote(ids['ck'], safe=''),
               f'{T} Waiting: James\'s row for the held letter says it waits on him and opens his check ({pg.evaluate(TXT, "main h1")!r}, {c["filled"]})')
        ok(not errs, f'{T} X5: no error' + ('' if not errs else f' :: {errs[:3]}'))
        pg.close()

    # ------------------------------------------------------------------ kinds the six do not have: LR's ask that waits on a chair, SY's public ask suggestion
    for who, part in [('LR', 'waiting'), ('SY', 'suggested')]:
        pg, errs, bad = open_as(who, 1440, 900, '#/')
        for (xid, kind) in pg.evaluate(MODEL)[part]:
            go(pg, f'#/{part}/' + quote(xid, safe=''))
            c = pg.evaluate(CHECK); hrefs = pg.evaluate("() => [...document.querySelectorAll('main .acts a')].map(a => a.getAttribute('href'))")
            want = {'ask': '#/ask/', 'rally': '#/public/'}.get(kind, '#/')
            # a waiting row's page has its button and, when it has a bill, the quiet "Open the bill"; a suggestion has one button
            good = hrefs and hrefs[0].startswith(want) and (hrefs[1:] == [] if part == 'suggested' else all(h.startswith('#/bill/') for h in hrefs[1:]))
            ok(len(c['h1']) == 1 and not c['out'] and good, f'{who} {part} {kind}: "{pg.evaluate(TXT, "main h1")}", its button opens a page of this app ({hrefs})')
        ok(not errs, f'{who}: no error' + ('' if not errs else f' :: {errs[:3]}'))
        pg.close()

    # ------------------------------------------------------------------ R-431 re-score: an approval offered to several people
    # Team named whoever staff7's list met first, a stand-in ("Jaylen has this"), where the letter page says "Kris or Nate approves it (Jaylen
    # or Jess can stand in)". The row says the letter page's words (parts.js approvesOf, the rule both ask) and its time, with the main
    # approvers' marks; its sheet says whose it is in the same words, and Tell goes to the first approver, never a stand-in
    import re
    LT1523 = """() => { const S = window.__staff8.ctx.S, b = S.bills.find(x => String(x.bill_number).replace(/\\s/g, '') === 'HB1523'), d = (S.drafts[b.id] || []).find(x => x.status === 'review'); return d ? '#/letter/' + b.id + '/' + d.hearing_id : ''; }"""
    MARKS = "id => { const a = [...document.querySelectorAll('.team-list a.team-row')].find(x => decodeURIComponent(x.getAttribute('href').slice(12)) === id); return a ? [...a.querySelectorAll('.row-i .av')].map(e => e.textContent.trim()) : []; }"
    for (w, h) in [(1440, 900), (390, 844)]:
        for who in ['KV', 'JM']:
            T = f'APPROVE {who} {w}'
            pg, errs, bad = open_as(who, w, h)
            rr = pg.evaluate(RULEROWS); ap = next((r for r in rr if r['no'] == 'HB 1523' and r['kind'] == 'approve'), None); mk = pg.evaluate(MARKS, ap['id']) if ap else []
            go(pg, pg.evaluate(LT1523)); pg.wait_for_timeout(150); lw = re.search(r'(Kris or Nate approves it(?: \([^)]*\))?)', pg.evaluate(MAIN))
            ok(ap and lw and ap['sub'] == f"{lw.group(1)} · {ap['want']}" and ap['when'] == ap['want'] and mk == ['KR', 'NT'] and 'Jaylen' not in ap['sub'].split(' approves')[0],
               f'{T}: the HB 1523 approval row says the letter page\'s words and the rule\'s time, with Kris\'s and Nate\'s marks ({ap and ap["sub"]!r}; letter: {lw and lw.group(1)!r}; marks {mk})')
            if ap:
                go(pg, '#/team/step/' + quote(ap['id'], safe='')); sh = pg.evaluate(TXT, '.team-sheet') or ''
                ok(lw and f'Whose it is {lw.group(1)}' in sh and 'Tell Kris' in sh and '’s move' not in sh and 'Tell Jaylen' not in sh,
                   f'{T}: its sheet says whose it is in the same words and tells Kris ({sh[:160]!r})')
                # R-431 re-score (the Team check): Kevin, who wrote it, and James pressed Take this step; the bill's lead moved and the approval did
                # not ("You have Approve testimony … now"). Taking the lead never gives an approval, so it is not offered; Tell goes to both approvers
                tk = pg.evaluate("() => !!document.querySelector('#teamTakeStep')"); gv = pg.evaluate(GIVES, ap['id'])
                ok(not tk and not gv and 'If you take the step' not in sh and 'Kris and Nate get this in Slack.' in sh and pg.evaluate(TXT, '#teamToldLine') == 'Kris and Nate have not been told yet.'
                   and pg.evaluate(TXT, '#teamTell') == 'Tell Kris and Nate', f'{T}: no Take this step on an approval (a real lead change gives it: {gv}); Tell names Kris and Nate ({sh[-200:]!r})')
                pg.click('#teamTell'); pg.wait_for_timeout(150); note = pg.evaluate(NOTEOF, ap['id']); tl = pg.evaluate(TXT, '#teamToldLine') or ''
                ok(note.startswith('@Kris @Nate Approve testimony for Let people cross during the countdown is ') and tl.startswith('Kris and Nate were told '),
                   f'{T}: Tell sends one note naming Kris and Nate, and says both were told ({note!r}, {tl!r})')
                pg.click('#teamUntell'); pg.wait_for_timeout(150)
            # every other row the same way: the button is there exactly when a real lead change gives the viewer the step (a File step stays
            # with the one who wrote the letter, "Kris still has File testimony"), so the done page never says "You have …" for nothing
            for fr in [r for r in rr if r['kind'] != 'approve'][:3]:
                go(pg, '#/team/step/' + quote(fr['id'], safe='')); tk = pg.evaluate("() => !!document.querySelector('#teamTakeStep')"); gv = pg.evaluate(GIVES, fr['id'])
                ok(tk == bool(gv) and (tk or 'If you take the step' not in (pg.evaluate(TXT, '.team-sheet') or '')), f'{T} {fr["no"]} {fr["kind"]}: Take this step offered ({tk}) exactly when taking the lead gives the step ({gv})')
            side = pg.evaluate("() => document.documentElement.scrollWidth - innerWidth")
            ok(not errs and not bad and side <= 0, f'{T}: no error, no sideways scroll ({side})' + ('' if not errs else f' :: {errs[:3]}'))
            pg.close()

    # ------------------------------------------------------------------ R-431 re-score, last reader: a Team address to a step of my own
    # (a saved or shared link; Team lists only other people's steps) said "That step is not late any more" to an approver whose first card it
    # was. It says the step is theirs, with the rule's time, and Open it opens the step's own page
    OWNAP = "() => { const s = window.__staff8.ctx.steps().find(x => x.kind === 'approve' && String(x.no).replace(/\\s/g, '') === 'HB1523'); return s ? { id: s.id } : null; }"
    for (w, h) in [(1440, 900), (390, 844)]:
        for who in ['NT', 'JS']:
            T = f'OWN {who} {w}'
            pg, errs, bad = open_as(who, w, h)
            s = pg.evaluate(OWNAP)
            ok(s is not None, f'{T}: the HB 1523 approval is one of {who}\'s own steps')
            if s:
                go(pg, '#/team/step/' + quote(s['id'], safe='')); m = pg.evaluate(MAIN)
                ok('This step is yours: Approve testimony' in m and 'HB 1523, due today 11:00 AM. It is on your Home.' in m and 'not late any more' not in m,
                   f'{T}: the Team address of my own approval says it is mine, with its time ({m[:200]!r})')
                pg.click('a:has-text("Open it")'); pg.wait_for_timeout(300); hh = pg.evaluate("() => location.hash")
                ok(hh == '#/do/' + quote(s['id'], safe=''), f'{T}: Open it opens the step\'s own page ({hh!r})')
            side = pg.evaluate("() => document.documentElement.scrollWidth - innerWidth")
            ok(not errs and not bad and side <= 0, f'{T}: no error, no sideways scroll ({side})' + ('' if not errs else f' :: {errs[:3]}'))
            pg.close()
    # ------------------------------------------------------------------ R-434 team-first: the step whose time runs out first is on top, and the
    # line under Team says so; switched off (&off=team-first) the late steps lead, in staff7's order, under the old line
    ORDER = "() => [...document.querySelectorAll('#teamMoreLateL a .bn-no')].map(e => e.textContent.replace(/^\\s*·\\s*/, '').replace(/\\s+/g, ' ').trim())"
    seen = {}
    for off in ['', '&off=team-first']:
        for (w, h) in [(1440, 900), (390, 844)]:
            T = f'team-first {"off" if off else "on"} NT {w}'
            pg = br.new_page(viewport={'width': w, 'height': h}); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto(f'{BASE}/staff8.html?demo=1&as=NT{off}#/team'); pg.wait_for_selector('html[data-ready="1"]'); pg.wait_for_selector('#teamLateH'); pg.wait_for_timeout(200)
            nos, lede = pg.evaluate(ORDER), pg.evaluate(TXT, '.team-head .lede'); seen[(off, w)] = nos
            if off:
                ok(nos[:5] == ['HB 1562', 'SB 3234', 'SB 3025', 'SB 3076', 'HB 2116'] and lede == 'Pick a step to tell the teammate or take it over.', f'{T}: the old order and line, late first ({nos}; "{lede}")')
            else:
                ok(nos[:5] == ['SB 3234', 'SB 3025', 'HB 1562', 'SB 3076', 'HB 2116'] and len(nos) == 6 and lede.startswith('The step whose time runs out first is on top.'), f'{T}: soonest to run out first, 9:30, 10:00, 1:10, 2:00, 4:00, and the line says so ({nos}; "{lede}")')
            if w == 1440:
                cur = pg.evaluate(TXT, '.team-list a[aria-current]') or ''
                ok(nos[0] in cur, f'{T}: the top row is the one open beside the list ({cur[:70]})')
            ok(not errs, f'{T}: no error {errs[:2]}'); pg.close()
    ok(all(sorted(seen[('', w)]) == sorted(seen[('&off=team-first', w)]) for w in (1440, 390)), 'team-first: the same rows either way, only the order differs')
    br.close()

print(f'\n{sum(res)} of {len(res)} checks passed')
sys.exit(0 if all(res) else 1)
