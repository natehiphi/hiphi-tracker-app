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
        n8 = pg.evaluate("() => [...document.querySelectorAll('.team-sec .kick .count')].map(e => +e.innerText)")
        lede8 = pg.evaluate(TXT, '.team-head .lede')
        ok(n8 == [len(m['late']), len(m['leads'])], f'{who}: the two counts are the model\'s ({n8} against {len(m["late"])}, {len(m["leads"])})')
        p7 = br.new_page(viewport={'width': 1440, 'height': 900})
        p7.goto(f'{BASE}/staff7.html?demo=1&as={who}#/team'); p7.wait_for_selector('.tmh', timeout=15000)
        lede7 = p7.evaluate(TXT, '.tmh'); heads7 = p7.evaluate("() => [...document.querySelectorAll('h2.lh')].map(e => parseInt(e.innerText.split('·').pop(), 10))")
        ok(lede7 == lede8, f'{who}: the one line is staff7\'s ("{lede8}" against "{lede7}")')
        ok(heads7 == n8, f'{who}: the two counts are staff7\'s ({n8} against {heads7})')
        p7.close(); pg.close()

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
    o = pg.evaluate(ORPHAN)
    ok(o is not None, f'KR: a practice bill is made a bill nobody leads ({o and o["no"]})')
    go(pg, '#/team/bill/' + quote(o['id'], safe=''))
    ok(pg.evaluate(TXT, '#teamSheetH') == 'Nobody leads this bill.' and pg.evaluate(TXT, '#teamTakeIt') == 'Take it', 'KR: the sheet says "Nobody leads this bill." with Nate\'s "Take it"')
    ok(pg.evaluate("() => [...document.querySelectorAll('.team-sheet .acts .btn')].map(b => b.innerText.trim())") == ['Take it', 'Give to…'], 'KR: Take it is the filled button, Give to… the quiet one')
    ok(pg.evaluate("() => +document.querySelectorAll('.team-sec .kick .count')[1].innerText") == 1, 'KR: No lead yet counts 1')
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
        if pg.evaluate("() => +document.querySelector('#teamManyH .count').innerText") == 0:   # every bill has a lead: the empty list stays calm
            ok(pg.evaluate(TXT, '.team-head .lede') == 'Every bill has a lead.' and pg.evaluate("() => !document.querySelector('#teamAll, #teamFoot, #teamIssue, #teamPos')") and 'pick the teammate under Whose bills' in pg.evaluate(MAIN),
               f'{tag}: with every bill led, the page says so and shows only Whose bills (no Select all, no empty foot)')
        pg.focus('#teamWho')   # as a person does: the box has the focus when its choice changes
        pg.select_option('#teamWho', kr['id']); pg.wait_for_timeout(250)
        n = pg.evaluate("() => +document.querySelector('#teamManyH .count').innerText")
        led = pg.evaluate("async id => { const t = await import('./staff7/team_data.js'); return t.leadsOf(window.__staff8.ctx.S.advocates.find(a => a.id === id)); }", kr['id'])
        ok(n == led and pg.evaluate(TXT, '.team-head .lede') == f'{kr["name"]} leads {led} bills.', f'{tag}: Whose bills = Kris lists the {led} bills Kris leads ({n})')
        ok(pg.evaluate("() => document.activeElement && document.activeElement.id") == 'teamWho', f'{tag}: the filter keeps the focus after the list is drawn again')
        if w == 1440:
            pos = pg.evaluate("() => [...document.querySelector('#teamPos').options].map(o => o.value).filter(Boolean)")
            pg.select_option('#teamPos', pos[0]); pg.wait_for_timeout(250)
            n2 = pg.evaluate("() => +document.querySelector('#teamManyH .count').innerText")
            ok(0 < n2 <= n and pg.evaluate("p => [...document.querySelectorAll('.team-chk')].every(c => window.__staff8.ctx.S.bills.find(b => b.id === c.dataset.id).position === p)", pos[0]), f'{tag}: the position filter narrows the list ({n} to {n2})')
            pg.select_option('#teamPos', ''); pg.wait_for_timeout(250)
            ok(pg.evaluate(TXT, '.team-more span') == f'Showing 11 of {n}', f'{tag}: the first 11 show, with "Show all"')
        ok(pg.evaluate(TXT, '#teamPicked') == 'Tick the bills first.' and pg.evaluate("() => document.querySelector('#teamGiveN').disabled && document.querySelector('#teamTakeN').disabled"), f'{tag}: with nothing ticked the buttons wait')
        ids = pg.evaluate("() => { const cs = [...document.querySelectorAll('.team-chk')].slice(0, 2); cs.forEach(c => c.click()); return cs.map(c => c.dataset.id); }"); pg.wait_for_timeout(100)
        nos = pg.evaluate("() => [...document.querySelectorAll('.team-chk')].slice(0, 2).map(c => c.closest('.team-m').querySelector('.bn-no').innerText.replace(/\\s+/g, ' ').trim())")   # "· HB 1562"
        ok(pg.evaluate(TXT, '#teamPicked') == '2 bills picked' and pg.evaluate(TXT, '#teamGiveN') == 'Give 2 to…' and pg.evaluate(TXT, '#teamTakeN') == 'Take 2', f'{tag}: two ticks: "2 bills picked", "Give 2 to…", "Take 2"')
        ok(pg.evaluate("() => document.querySelector('#teamAll').indeterminate"), f'{tag}: "Select all" shows some are ticked')
        c = pg.evaluate(CHECK); ok(len(c['filled']) <= 1 and c['side'] <= 0, f'{tag}: one filled button, no sideways scroll with the foot showing')
        pg.click('#teamGiveN'); pg.wait_for_timeout(300)
        ok(pg.evaluate('() => location.hash') == '#/team/many/give' and pg.evaluate(TXT, 'main h1') == 'Who should lead these 2 bills?', f'{tag}: "Give 2 to…" asks who ("{pg.evaluate(TXT, "main h1")}")')
        lede = pg.evaluate(TXT, 'main .lede') or ''
        ok(len(nos) == 2 and all(x in lede for x in nos), f'{tag}: the give page names both bills with their numbers ("{lede}")')
        pick = pg.evaluate("me => { const b = [...document.querySelectorAll('.team-who')].find(b => b.dataset.name !== 'Kris'); b.click(); return { id: b.dataset.id, name: b.dataset.name }; }", '')
        ok(pg.evaluate(TXT, '#teamGiveGo') == f'Give 2 to {pick["name"]}', f'{tag}: the button names the person ("{pg.evaluate(TXT, "#teamGiveGo")}")')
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
        pg.click('#teamAll'); pg.wait_for_timeout(100)
        ok(pg.evaluate(TXT, '#teamPicked') == f'{n} bills picked', f'{tag}: Select all ticks all {n}')
        pg.click('#teamClear'); pg.wait_for_timeout(100)
        ok(pg.evaluate(TXT, '#teamPicked') == 'Tick the bills first.', f'{tag}: Clear the ticks')
        go(pg, '#/team/many/give')
        ok(pg.evaluate(TXT, 'main h1') == 'Team', f'{tag}: the give page with nothing ticked is the list')
        ok(not errs, f'{tag}: no error' + ('' if not errs else f' :: {errs[:3]}'))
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
        pg.click('#teamTakeBack'); pg.wait_for_timeout(400)
        t = pg.evaluate(TOAST); st1 = pg.evaluate(DRAFT, [bid, did])
        ok(pg.evaluate('() => location.hash').startswith('#/letter/' + quote(bid, safe='') + '/') and st1 and st1['status'] != 'review' and t and t['undo'] and t['text'] == 'Taken back. You can change it and send it again.',
           f'KV: Take it back: the letter is KV\'s again ({st1}), its page opens, the toast offers Undo ({t})')
        ok(wid not in [x[0] for x in pg.evaluate(MODEL)['waiting']], 'KV: it no longer waits on others')
        pg.click('#toastUndo'); pg.wait_for_timeout(400)
        ok(pg.evaluate(DRAFT, [bid, did]) == st0 and pg.evaluate('() => location.hash') == '#/waiting/' + quote(wid, safe='') and pg.evaluate(TXT, '#teamTakeBack') == 'Take it back',
           f'KV: Undo puts it back with the approver, and the waiting page back ({pg.evaluate(DRAFT, [bid, did])})')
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
    br.close()

print(f'\n{sum(res)} of {len(res)} checks passed')
sys.exit(0 if all(res) else 1)
