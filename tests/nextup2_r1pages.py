# Next Up 2 (R-451): what the first round of testing found on a bill, issues, hearings, the week, people, Find and under the name. One check for each fault that was broken, and for what is saved in a new way.
#   python3 tests/nextup2_r1pages.py [base] [--only=name,name]      base defaults to http://127.0.0.1:8833
import sys, json
from playwright.sync_api import sync_playwright
import nextup2_bill as B
from nextup2_bill import Practice, L
ONLY, ok, res = L.ONLY, L.ok, L.res
T = {}
def test(f): T[f.__name__] = f; return f
LONG = 'https://docs.google.com/document/d/' + 'a1B2c3D4e5' * 12 + '/edit?usp=sharing'
VIEW = 'main>.view:not([hidden])'
def open_(t, h, needs): t.js('h => window.__nextup.APP.to(h)', h); t.till(needs, h)
def leaf(t, id, arg, needs="!document.querySelector('#leaf').hidden"): t.js('([a, b]) => window.__nextup.APP.leaf(a, b)', [id, arg]); t.till(needs, id)
def find(t, q): t.pg.fill('#find-box', q); t.till(f"document.querySelector('#find-box').value === {json.dumps(q)} && document.querySelectorAll('#find-opts [role=option]').length > 0", q); return t.text('#find-opts')
def swap(t, who): t.pg.goto(f'{L.BASE}/nextup2.html?demo=1&as={who}'); t.till("document.documentElement.dataset.ready === '1' && document.querySelector('main>.view:not([hidden]) h1')", who)
def pick(t, k): t.rest(); t.pg.locator(f'#leaf .u-chip[data-b={k}]').click() if t.pg.locator(f'#leaf .u-chip[data-b={k}]').count() else t.pg.select_option('#leaf select[data-key=part]', k)

@test
def long_link(p):
    """broken 1: a long link in a message or a talk wraps, and the page stays as wide as the phone"""
    t = Practice(p, '#bill/HB1523/messages', w=390, h=844); t.pg.locator('#v-bill textarea').first.fill(f'@Kevin {LONG}'); t.pg.locator('#v-bill [data-do=tell]').first.click()
    t.till("[...document.querySelectorAll('.billmsg p')].some(e => e.innerText.includes('docs.google.com'))", 'the message'); ok(t.wide() and t.js("() => [...document.querySelectorAll('.billmsg p')].every(e => e.getBoundingClientRect().right <= innerWidth)"), 'a long link in a message wraps on a phone')
    y = t.js("() => { const b = document.querySelector('#v-bill [data-do=tell]').getBoundingClientRect(), x = document.querySelector('#v-bill .p-say textarea').getBoundingClientRect(), n = [...document.querySelectorAll('#v-bill .p-say .p-who button')].filter(e => e.offsetParent && !/Name someone/.test(e.innerText)).length, r = document.querySelector('#v-bill .p-reach').getBoundingClientRect(); return [x.bottom, r.top, r.bottom, b.top, n]; }"); ok(0 <= y[1] - y[0] < 24 and 0 < y[3] - y[2] < 90 and not y[4], 'on a phone who gets it stands right under the box, then Send, with no names between (round 2)', y)
    t.done('long link')

@test
def new_lead(p):
    """broken 2: two quick presses on a new lead leave them the lead"""
    for gap in (60, 700):
        t = Practice(p, '#bill/HB2444'); t.pg.locator('#v-bill .ln-facts button', has_text='Nobody leads').first.click(); t.till("document.querySelector('[role=menu] [data-do=leaf]')", 'its lead'); t.rest(); t.pg.locator('[role=menu] [data-do=leaf]').first.click(); t.till("document.querySelector('#leaf [data-do=togglelead]')", 'who leads'); t.rest(); b = t.pg.locator('#leaf [data-do=togglelead]', has_text='Kevin').first; b.dispatch_event('click'); t.pg.wait_for_timeout(gap); t.js("() => [...document.querySelectorAll('#leaf:not([hidden]) [data-do=togglelead]')].find(e => /Kevin/.test(e.innerText))?.click()")      # a hand that presses twice, on whatever is there by then
        t.till("window.__nextup.M.bill('HB 2444').leads.length", 'a lead'); t.rest(); ok(t.js("() => window.__nextup.M.bill('HB 2444').leads.join()") == 'Kevin', f'pressed twice, {gap} ms apart: Kevin leads it', t.js("() => window.__nextup.M.bill('HB 2444').leads")); t.done(f'new lead {gap}')

@test
def joint(p):
    """broken 4: a joint hearing names who decides"""
    t = Practice(p, '#week?who=all'); id = t.js("() => (window.__nextup.M.hearings().find(h => h.by.length > 1 && h.bills.some(n => window.__nextup.M.bill(n))) || {}).id"); ok(id, 'there is a joint hearing in the practice week'); open_(t, f'#hearing/{id}', "document.querySelector('#v-hearing h1, #v-hearing h2')")
    s = t.text(VIEW); ok('no list of its members' not in s and 'air' in s, 'it says who chairs it, not that it has no members', s[:300]); t.done('joint hearing')

@test
def full_votes(p):
    """broken 5: What happened on an issue has the votes of the full Senate too"""
    t = Practice(p, '#issue/pesticide-free-buffer-zones/goal'); t.till("/passed the full Senate/.test(document.querySelector('#v-issue').innerText)", 'a vote of the full Senate'); s = t.text(VIEW); ok('yes' in s and 'passed the full Senate' in s, 'the vote and its count', s[-300:]); t.done('issue history')

@test
def week(p):
    """the week shows what is urgent in the colour of what is yours, says nothing of nobody, and the menu always opens this week"""
    for w, h in ((1440, 900), (390, 844)):
        t = Practice(p, '#week?who=all', w=w, h=h); t.till("document.querySelector('.wk-hear')", 'the hearings'); l = t.js("() => [...document.querySelectorAll('.wk-urgent')].map(e => e.innerText.replace(/\\s+/g, ' '))"); ok(l and all('our testimony' in x or 'You ' in x for x in l), f'{w}: each tinted card says in words what is due', l)
        ok(all('accepted until' in x or 'today' in x or 'due' in x for x in l), f'{w}: late, or due today', l); ok('Nobody is going yet' not in t.text('.wk'), f'{w}: no card says that nobody is going'); ok(t.wide(), f'{w}: nothing sideways')
        t.pg.locator('.wk-hear [data-do=weekgo]').first.click(); t.till("document.querySelector('.wk-you')", 'You are going'); t.rest(); t.pg.locator('.wk-you').first.click(); t.till("window.__nextup.APP.at.v === 'hearing'", 'the hearing, to change it'); t.done(f'week {w}')
    t = Practice(p, '#week?who=all'); now = t.text('.wk-span'); t.pg.locator('.wk-arrow').last.click(); t.till(f"document.querySelector('.wk-span').innerText !== {json.dumps(now)}", 'the next week'); far = t.text('.wk-span'); t.pg.click('header nav a[href="#bills"]'); t.till("window.__nextup.APP.at.v === 'bills'", 'Bills'); t.pg.click('header nav a[href="#week"]')
    t.till(f"document.querySelector('.wk-span')?.innerText === {json.dumps(now)}", 'this week'); ok(t.text('.wk-span') == now, 'Week in the menu opens this week'); t.pg.go_back(); t.till("window.__nextup.APP.at.v === 'bills'", 'back'); t.pg.go_back(); t.till(f"document.querySelector('.wk-span')?.innerText === {json.dumps(far)}", 'the week that was open'); ok(True, 'Back returns to the week that was open')
    t.pg.locator('.wk-due').click(); t.till("document.activeElement.matches('.wk-duehead')", 'the heading has the focus'); t.pg.locator('.wk-due').click(); t.till("document.activeElement.matches('.wk-due')", 'and the button again'); ok(True, 'What is due takes the focus to its list and back')
    t.pg.emulate_media(media='print'); ok(not t.pg.locator('.wk-me').first.is_visible() and not t.pg.locator('header').is_visible() and t.pg.locator('.wk-hear').last.is_visible(), 'on paper: the hearings, no bar and no buttons'); t.done('week, steps')

@test
def known(p):
    """what the team knows about a legislator: written, changed and taken off by whoever wrote it, and by an admin; Undo each time"""
    at = '#legislator/joy-a-san-buenaventura/about'; t = Practice(p, at); t.till("document.querySelector('.pn-known')", 'What we know'); t.pg.locator('.pn-known .btn').click(); t.till("document.querySelector('#leaf .u-form')", 'the box')
    t.pg.locator('#leaf .u-send').click(); ok(t.pg.locator('#leaf .u-miss:visible').count() == 1, 'nothing chosen is not saved'); pick(t, 'how')
    t.pg.fill('#leaf textarea', 'A one-page note first.'); t.pg.locator('#leaf .u-send').click(); t.said('Added to what we know'); t.till("/A one-page note first/.test(document.querySelector('.pn-known').innerText)", 'it stands there'); ok('How to work with them' in t.text('.pn-known') and 'You, ' in t.text('.pn-known'), 'under its part, with who wrote it', t.text('.pn-known'))
    t.undo(); t.till("!/A one-page note first/.test(document.querySelector('.pn-known').innerText)", 'Undo takes it off again'); ok(True, 'Undo'); t.js("() => window.__nextup.APP.leaf('known', window.__nextup.APP.at.a)"); t.till("document.querySelector('#leaf .u-form')", 'the box again'); pick(t, 'watch')
    t.pg.fill('#leaf textarea', 'Worries about cost.'); t.rest(); t.pg.locator('#leaf .u-send').click(); t.till("/Worries about cost/.test(document.querySelector('.pn-known').innerText)", 'saved'); swap(t, 'KV'); open_(t, at, "document.querySelector('.pn-known')"); s = t.text('.pn-known'); ok('Kris, ' in s and 'Change' not in s, 'a teammate reads it, and cannot change it', s)
    swap(t, 'NT'); open_(t, at, "document.querySelector('.pn-known')"); t.pg.locator('.pn-known .p-quiet').click(); t.till("document.querySelector('#leaf [data-do=knownoff]')", 'an admin can'); t.pg.locator('#leaf [data-do=knownoff]').click(); t.said('Taken off'); ok('Worries' not in t.text('.pn-known'), 'an admin takes it off'); t.undo(); t.till("/Worries about cost/.test(document.querySelector('.pn-known').innerText)", 'and Undo brings it back'); t.done('what we know')

@test
def committee(p):
    """a committee counts its bills once, and says when it last heard one of ours"""
    t = Practice(p, '#committee/HSG'); t.till("document.querySelector('.people-held')", 'Hearings held'); ok('the last on' in t.text('.people-held'), 'when it last sat on a bill of ours', t.text('.people-held')); t.pg.locator('.people-held button').first.click(); t.till("document.querySelectorAll('.people-held li').length", 'the list'); open_(t, '#committee/FIN', "/Finance/.test(document.querySelector('#v-committee h1')?.innerText)"); s = t.text(VIEW); ok('for the chair' not in s, 'the bills in the list are not counted a second time', s[:400]); t.done('committee')

@test
def issue_bills(p):
    """a bill is put on an issue from the issue, by its owner and an admin; Undo takes it off"""
    t = Practice(p, '#issue/pesticide-free-buffer-zones/bills', 'NT'); n = t.pg.locator('.is-list li').count(); t.pg.locator('.is-addbill button').click(); t.till("document.querySelector('#is-find')", 'the box'); t.pg.fill('#is-find', 'SB 789'); t.till("document.querySelectorAll('.is-offers li').length === 1", 'found by its number'); t.pg.locator('.is-offers button').click(); t.said('SB 789 is also on')
    ok(t.js("() => window.__nextup.M.bill('SB 789').issues.length") == 2, 'it keeps the issue it had'); t.undo(); t.till("window.__nextup.M.bill('SB 789').issues.length === 1", 'Undo'); t.pg.keyboard.press('Escape'); t.till(f"document.querySelectorAll('.is-list li').length === {n}", 'as before'); t.done('add a bill')
    t = Practice(p, '#issue/pesticide-free-buffer-zones/bills', 'SY'); t.till("document.querySelector('.is-list li')", 'the bills'); own = t.js("() => window.__nextup.M.admin()"); ok(own or t.pg.locator('.is-addbill').count() == 0, 'who neither owns it nor is an admin is not offered it'); t.done('not theirs')

@test
def find_words(p):
    """Find answers what was asked, and says when there is nothing"""
    t = Practice(p, '#next-up'); first = lambda q: (find(t, q), t.text('#find-opts [role=option]'))[1]
    for q, n in (('who leads SB 11', 'SB 11'), ('change position HB 2444', 'HB 2444'), ('take HB 1732 over', 'HB 1732')): s = first(q); ok(n in s, f'“{q}”: that bill first', s)
    for q in ('I am away on Friday', 'say I am sick today', 'vacation'): s = first(q); ok(s == 'I am away', f'“{q}”', s)
    s = first('tell Kevin thank you'); ok(s.startswith('Write to Kevin'), 'telling somebody something', s); s = first('medicaid hearings tomorrow'); ok(s.startswith('No hearing of ours tomorrow is about medicaid'), 'no hearing about it: said', s)
    s = first('HB 1523'); ok('Support. Senate Transportation' in s, 'the answer begins with our position', s); find(t, 'pesticide'); t.till("document.querySelector('[data-do=find-letters]')", 'our testimony about it'); n = int(t.text('[data-do=find-letters]').split()[0]); t.pg.locator('[data-do=find-letters]').click(); t.till("/testimony/.test(document.querySelector('#find-box').value)", 'the list'); ok(t.pg.locator('#find-opts [role=option]').count() == n, f'{n} testimonies, and as many in the list')
    for q in ('who has the most to do', 'who has too much'): s = first(q); ok(s.startswith('You have the most to do: 10 jobs, 5 due today') and 'Jaylen' in s, f'“{q}”: names them, with the number Big Picture has', s)
    s = find(t, 'bills at risk'); ok('6, 2 of them yours' in s and 'Stopped' not in s, '“bills at risk”: its list, and no stopped bill beside it', s); s = find(t, 'who leads the most bills'); ok('Neonicotinoids' not in s, 'no bill is found by the word most', s)
    first('capitol words'); t.pg.keyboard.press('Enter'); t.till("/Capitol words and dates/.test(document.querySelector('#leaf-title')?.innerText)", 'the words themselves'); t.done('Find')
    t = Practice(p, '#next-up', 'PT'); s = find(t, 'keohokalole'); ok('With others' in s and 'With Kris' in s and 'With you' not in s, 'somebody else’s job stands under With others, with the name', s); t.done('Find, others')

@test
def talk_kept(p):
    """a talk that was typed and not saved comes back whole after a reload"""
    t = Practice(p, '#next-up', w=360, h=740); leaf(t, 'talk', '', "document.querySelector('#talk-find')"); t.pg.fill('#talk-find', 'Takayama'); t.pg.locator('#leaf .talk-offers button').first.click(); t.pg.fill('#talk-said', 'They like the bill'); t.pg.locator('#leaf .u-chip', has_text='Yesterday').click(); t.till("[...document.querySelectorAll('#leaf .u-chip[aria-pressed=true]')].some(e => e.innerText === 'Yesterday')", 'Yesterday')
    t.pg.reload(); t.till("document.documentElement.dataset.ready === '1' && document.querySelector('main>.view:not([hidden]) h1')", 'again'); leaf(t, 'talk', '', "document.querySelector('#talk-said')"); ok(t.pg.locator('#talk-said').input_value() == 'They like the bill', 'the words'); ok('Takayama' in t.text('#leaf') and t.js("() => [...document.querySelectorAll('#leaf .u-chip[aria-pressed=true]')].map(e => e.innerText)").count('Yesterday') == 1, 'with whom, and the day', t.text('#leaf')[:300])
    t.rest(); t.pg.locator('#leaf [data-do=talk-save]').click(); t.said('Takayama'); t.pg.reload(); t.till("document.documentElement.dataset.ready === '1' && document.querySelector('main>.view:not([hidden]) h1')", 'and again'); leaf(t, 'talk', '', "document.querySelector('#talk-said')"); ok(t.pg.locator('#talk-said').input_value() == '' and 'Takayama' not in t.js("() => [...document.querySelectorAll('#leaf [data-talk=who] [aria-pressed=true]')].map(e => e.innerText).join()"), 'once saved, nothing of it is left'); t.done('a talk')

@test
def away_both(p):
    """who goes away and who stands in for them read the same: also the hearings to ask for, and the day of the return"""
    t = Practice(p, '#next-up'); t.js("() => window.__nextup.APP.verbs['away-me']()"); t.till("document.querySelector('#away-until')", 'the form'); v = t.js("() => [...document.querySelector('#away-until').options].find(o => /30 March/.test(o.textContent)).value"); t.pg.select_option('#away-until', v); t.till("/hearings to ask for later/.test(document.querySelector('.nx-awaypre').innerText)", 'the hearings to ask for'); s = t.text('.nx-awaypre'); ok('New approvals go to' in s, 'new approvals, beside the ones there are', s)
    t.rest(); t.pg.locator('[data-do=away-set]').first.click(); t.said('You are away, back on Monday 30 March'); swap(t, 'NT'); leaf(t, 'away', '', "/Kris is away/.test(document.querySelector('#leaf').innerText)"); m = t.text('#leaf'); num = lambda x, w: sum(int(a) for a in __import__('re').findall(r'(\d+) ' + w, x)); ok(num(s.split('once')[0], 'testimon') == num(m, 'testimon') == 7 and num(s, 'choice') == num(m, 'choice'), 'the same number of testimonies and choices on both sides', [s[:200], m[:200]]); ok('to ask for later' in m, 'whoever stands in reads of them too', m[:300]); print('   Kris reads:', s[:330]); print('   Nate reads:', m[:330]); t.done('away')

@test
def no_answer(p):
    """a question that gets no answer in 20 seconds counts as not read"""
    t = Practice(p, '#next-up'); r = t.js("""async () => { const F = await import('./nextup2/fetched.js'), real = window.setTimeout; window.setTimeout = (f, ms, ...a) => real(f, ms === 20000 ? 50 : ms, ...a); const first = F.ask('test:never', () => new Promise(() => {})); window.setTimeout = real; await new Promise(r => real(r, 300)); return [first === null, F.ask('test:never', () => 1) === undefined]; }"""); ok(r == [True, True], 'on its way at first, and then not read', r); t.done('no answer')

@test
def small_ones(p):
    """Help lists every key with its place, alerts say saved, five words fit a phone, and the note's button comes with the note"""
    t = Practice(p, '#me/help', 'JN'); s = t.text('.hp-keys'); ok(all(x in s for x in ('On an approval', 'In a list', 'On a bill', 'Shift and A')), 'every key, with where it works', s[:400]); open_(t, '#me/alerts', "document.querySelector('.al-page [data-do=alert]')"); t.pg.locator('.al-page [data-do=alert]').first.click(); t.till("/kinds, saved/.test(document.querySelector('.al-page .p-sum').innerText)", 'saved'); ok(True, 'the line on top says that it is saved'); t.done('help and alerts')
    for w, h in ((390, 844), (360, 740)):
        t = Practice(p, '#supporters', 'NT', w=w, h=h); l = t.js("() => [...document.querySelectorAll('main>.view:not([hidden]) .u-tops a')].map(e => { const b = e.getBoundingClientRect(); return [e.innerText, b.left >= 0 && b.right <= innerWidth && b.height >= 44]; })"); ok(len(l) == 5 and all(x[1] for x in l) and t.wide(), f'{w}: all five words of People in sight', l); t.done(f'five words {w}')

@test
def joined(p):
    """where the parts met: a colleague's name keeps its capital in the list of issues, and a coalition's numbers can be pressed with a thumb"""
    t = Practice(p, '#bills/issues?who=me'); t.till("document.querySelector('.li-main .li-r')", 'the issues'); s = t.text('.li-main'); ok('Jaylen or Jess approve' in s and 'jaylen' not in s, 'who gives the second approval, as a name', s[:400]); t.done('issues, names')
    t = Practice(p, '#coalition/climate-health', w=390, h=844); t.till("document.querySelector('.ln-say .coalitions-link')", 'its numbers'); l = t.js("() => [...document.querySelectorAll('.ln-say .coalitions-link')].map(e => e.getBoundingClientRect().height)"); ok(all(x >= 43.5 for x in l), 'its numbers are 44 high on a phone', l); t.done('coalition, phone')
    t = Practice(p, '#bills?who=me'); t.till("document.querySelector('#v-bills .li-r')", 'the bills'); g = t.js("() => { const r = document.querySelector('#v-bills .li-r[data-key=\"HB 1965\"]'); let e = r; while (e && !e.matches('.li-g')) e = e.previousElementSibling || e.parentElement; return [r.innerText.replace(/\\s+/g, ' '), e.innerText.replace(/\\s+/g, ' ')]; }"); ok('Choose our position by 4:00 PM' in g[0] and g[1].startswith('Choose our position'), 'a hearing and no position yet: that is what is to be done, not nothing', g); t.done('no position yet')
    t = Practice(p, '#week?who=all'); t.till("document.querySelector('.wk-hear')", 'the week'); s = t.text('.wk-bill[data-bill="SB 3234"]'); ok('Late by our own day. Patti fixes it by 9:30 AM today' in s, 'Week: a teammate who is behind', s); open_(t, '#bills/testimony?who=all', "document.querySelector('#v-bills-testimony .li-r')"); s = t.text('#v-bills-testimony'); ok('Late by our own day, fix it by 9:30 AM' in s, 'Testimony: the same word', s[:500]); open_(t, '#bill/SB3234', "/Patti has the testimony/.test(document.querySelector('#v-bill').innerText)"); s = t.text('#v-bill'); ok('Late by our own day, the Capitol’s deadline is 9:30 AM today' in s, 'the bill: the same word', s[:600]); t.done('behind, everywhere')
    t = Practice(p, '#next-up', who='KV'); r = t.js("() => { const M = window.__nextup.M; for (const j of M.state().jobs) for (const w of M.has(j) || j.done ? [] : M.others(j)) if (M.dueNow(j) && !M.isAway(M.idOf(w)) && M.toNudge(j, w).length === 2) return [j.id, w, M.toNudge(j, w).map(x => x.bill)]; return null; }"); ok(bool(r), 'somebody has two things due on one day', r)
    t.js("([id, w]) => window.__nextup.APP.leaf('nudge', `${id}|${w}`)", r[:2]); t.till("document.querySelector('#leaf [data-do=nudge-send]')", 'the reminder'); s = t.text('#leaf .nudge-words'); ok(all(b in s for b in r[2]), 'a reminder names both', [s, r]); t.pg.click('#leaf [data-do=nudge-send]'); t.till("/was sent a message about|is on /.test(document.querySelector('#undo')?.innerText || '')", 'it was sent'); ok('and 1 more' in t.text('#undo'), 'and the line says that it was about two', t.text('#undo')); t.done('a reminder about two bills')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if ONLY and k not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', str(e)[:600])
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
