# Next Up 2 (R-451): what the second round of testing found on a bill, issues, hearings, the week, people, Find and under the name. One check for each fault that could be repeated.
#   python3 tests/nextup2_r2pages.py [base] [--only=name,name]      base defaults to http://127.0.0.1:8833
import sys, json
from playwright.sync_api import sync_playwright
import nextup2_bill as B
from nextup2_bill import Practice, L
ONLY, ok, res = L.ONLY, L.ok, L.res
T = {}
def test(f): T[f.__name__] = f; return f
VIEW = 'main>.view:not([hidden])'
def open_(t, h, needs): t.js('h => window.__nextup.APP.to(h)', h); t.till(needs, h)
def leaf(t, id, arg, needs="!document.querySelector('#leaf').hidden"): t.js('([a, b]) => window.__nextup.APP.leaf(a, b)', [id, arg]); t.till(needs, id)
def find(t, q):
    # emptied first: the answers to the words before were read as the answers to these
    t.pg.fill('#find-box', ''); t.till("!document.querySelector('#find-opts:not(.start) [role=option]')", 'the box empty'); t.pg.fill('#find-box', q);
    t.till(f"document.querySelector('#find-box').value === {json.dumps(q)} && document.querySelectorAll('#find-opts [role=option]').length > 0", q); return t.text('#find-opts')
flat = "e.innerText.replace(/\\s+/g, ' ').trim()"

@test
def bare_number(p):
    """broken: "Add a bill" on an issue finds a bill by its number alone, and a panel one types in has the cursor in its box"""
    t = Practice(p, '#issue/pesticide-free-buffer-zones', who='NT'); n = t.js("() => { const M = window.__nextup.M, i = M.issue('pesticide-free-buffer-zones'); return M.bills().find(b => b.stage === 'second' && !i.bills.some(x => (x.number || x) === b.number)).number; }")
    leaf(t, 'issue-bills', 'pesticide-free-buffer-zones', "document.activeElement?.id === 'is-find'"); ok(True, 'the cursor stands in the box'); t.pg.keyboard.type(n.split()[1]); t.till(f"document.querySelector('.is-offers').innerText.includes({json.dumps(n)})", n); ok(n in t.text('.is-offers'), f'{n.split()[1]} finds {n}', t.text('.is-offers')[:200])
    leaf(t, 'issue-new', '', "document.activeElement?.matches('#leaf input[type=text]')"); ok(True, 'New issue: the cursor stands in its name'); t.done('by its number')

@test
def week_list(p):
    """the week as a list: whole names with their numbers, how the testimony stands, and "I'm going" in the row"""
    for w, h in ((1440, 900), (1024, 768)):
        t = Practice(p, '#week?who=all&as=list', w=w, h=h); t.till("document.querySelector('#v-week .li-r')", 'the rows'); ok(t.wide(), f'{w}: nothing sideways')
        cut = t.js(f"() => [...document.querySelectorAll('#v-week .li-r .li-c, #v-week .li-r .li-go')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => {flat})"); ok(not cut, f'{w}: no name and no testimony is cut', cut[:3]); ok(t.js("() => [...document.querySelectorAll('#v-week .li-r')].every(r => /[HS]B \\d/.test(r.innerText))"), f'{w}: each row has the number of its bill')
        id = t.js("() => document.querySelector('#v-week .li-r [data-do=weekgo]').dataset.a"); t.pg.locator(f'#v-week [data-do=weekgo][data-a="{id}"]').click(); t.till(f"/You/.test(document.querySelector('.li-r[data-key=\"{id}\"]').innerText)", 'You are going'); ok(t.js(f"() => document.activeElement.closest('.li-r')?.dataset.key === '{id}'"), f'{w}: I’m going is pressed in the row, and the focus stays there')
        t.undo(); t.till(f"!!document.querySelector('#v-week [data-do=weekgo][data-a=\"{id}\"]')", 'Undo'); ok(True, f'{w}: Undo takes it back'); t.done(f'week as a list {w}')

@test
def week_due(p):
    """a day says what is due on it in one line, which opens all of it; the other bills of a hearing are named; a deadline leads to its bills"""
    for w, h in ((1440, 900), (390, 844)):
        t = Practice(p, '#week?who=all', w=w, h=h); t.till("document.querySelector('.wk-duein')", 'what is due, under its day'); s = t.js(f"() => [...document.querySelectorAll('.wk-duein')].map(e => {flat})"); n = sum(int(x.split()[0]) for x in s); ok(n == int(t.text('.wk-due em')), f'{w}: the days add up to "What is due"', [s, t.text('.wk-due em')])
        ok('more of our bills' not in t.text('.wk'), f'{w}: no card hides a bill behind a number'); ok(t.wide(), f'{w}: nothing sideways'); t.rest(); t.pg.locator('.wk-duein').first.click(); t.till("document.querySelector('.wk-due1') && /^(H2|H3)$/.test(document.activeElement.tagName)", 'the list, with the focus'); t.pg.wait_for_function("() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.bottom < innerHeight - 100; }"); ok(True, f'{w}: what is due is in sight'); ok(t.pg.locator('.wk-duein').count() == 0, f'{w}: and it is not said twice')
        t.pg.locator('.wk-date[data-do=weekgate]').first.click(); t.till("document.activeElement.matches('#v-ahead [data-do=togate]')", 'Ahead, at that deadline'); ok('without a hearing' in t.text('#v-ahead') or 'pass' in t.text('#v-ahead'), f'{w}: the deadline names its bills', t.text('#v-ahead')[:200]); t.done(f'what is due {w}')
    t = Practice(p, '#week?who=me', who='NT'); t.till("document.querySelector('.wk-empty')", 'a day without one'); ok('None of yours' in t.text('.wk') and 'No hearing ' not in t.text('.wk').replace('No hearings', ''), 'a day with hearings of others says so', t.text('.wk')[:200]); t.done('none of yours')

@test
def find_words(p):
    """Find knows a plural, a question about a word, an address and a name; and what still moves stands before what has stopped"""
    t = Practice(p, '', who='NT'); ok('HB 2540' in find(t, 'masks') , 'masks finds the bill on masking', t.text('#find-opts')[:300])
    for q, w in (('what is a hearing', 'Hearing'), ('what is testimony', 'Testimony')): find(t, q); s = t.js(f"() => {{ const e = document.querySelector('#find-opts [role=option]'); return {flat}; }}"); ok(s.startswith(w), f'{q}: the word comes first', s)
    s = find(t, 'Takayama'); ok(__import__('re').search(r'\d{3}-\d{4}', s), 'a laptop shows the phone number itself', s[:300])
    l = t.js("async () => { const F = await import('/nextup2/find.js'); return Object.keys(F); }"); s = find(t, 'fluoride'); ok(s, 'fluoride finds something', l)
    s = find(t, '1130 N Nimitz Hwy'); ok('who represents this address' in s, 'an address is looked up', s[:200]); t.pg.locator('#find-opts [role=option]', has_text='who represents this address').first.click()
    t.till("document.querySelector('#people-q-legislators')?.value === '1130 N Nimitz Hwy'", 'People, with the address in its box'); ok('imitz' not in t.js('() => location.href'), 'and the address is not in the link', t.js('() => location.href')); t.done('Find')

@test
def asked_chair(p):
    """a chair I asked stays under Yours until there is an answer, in a group of its own"""
    t = Practice(p, '#legislators?who=me', who='KR'); t.till("document.querySelector('#v-legislators .li-r')", 'the rows')
    id = t.js("() => { const M = window.__nextup.M, m = new Map(); M.matters().forEach(x => m.set(x.id, x.why)); const one = [...m].find(([id, w]) => w.length === 1 && w[0].kind === 'ask' && M.chairsOf(M.bill(w[0].bill)).length === 1); window.__nextup.APP.verbs.finish(one[1][0].job.id); return one[0]; }"); t.till("window.__nextup.M.unanswered().some(x => x.done === 'asked')", 'asked'); t.till("/Asked, no answer yet/.test(document.querySelector('#v-legislators').innerText)", 'the group')
    a = t.js("() => { const M = window.__nextup.M, l = M.unanswered().filter(x => x.done === 'asked'); return [...new Set(l.flatMap(x => M.chairsOf(x.bill).filter(id => { const w = M.wordOf(x.bill, id); return w && !M.told(w); })))]; }"); ok(str(id) in [str(x) for x in a], 'the chair was asked and has not answered', [id, a])
    s = t.text('#v-legislators'); ok('Asked, no answer yet' in s, 'a group of their own', s[:300]); names = t.js("l => l.map(id => window.__nextup.M.legislator(id).name.replace(/^(Sen|Rep)\\. /, ''))", a); ok(all(n.split()[-1] in s for n in names), 'each of them is there', names); ok('no answer yet' in s.split('Asked, no answer yet', 1)[1], 'the row says what is waited for'); t.done('asked chairs')

@test
def who_is_free(p):
    """somebody with nothing due may have hearings to ask for: said wherever one looks for who is free; and after "I am away" a phone shows the answer"""
    t = Practice(p, '#me', who='KR', w=390, h=844); say = t.js("async () => { const { KIT: K } = await import('/nextup2/kit.js'), M = window.__nextup.M; return M.people().filter(p => p !== M.me() && !M.jobCount(p)).map(p => [p, K.freeSay(p)]); }"); ok(any('to ask for' in x[1] for x in say), 'somebody is free now and has asks that can wait', say)
    t.pg.locator('[data-do=away-open]:visible').first.click(); t.till("document.querySelector('#away-to')", 'the form'); s = t.text('#away-to'); ok(all(x[1] in s for x in say if x[0] in s), 'the form says it of each', s[:400]); ok('nothing to do now' not in s, 'and never that they have nothing to do')
    t.rest(); t.pg.locator('[data-do=away-set]:visible').first.click(); t.till("document.activeElement?.matches('.nx-awaybox')", 'the answer, with the focus'); ok(t.js("() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight - 60; }"), 'and it is in sight'); ok('You are away' in t.js(f"() => {{ const e = document.activeElement; return {flat}; }}"), 'it says that I am away'); t.undo(); t.till("document.querySelector('[data-do=away-open]')", 'Undo'); t.done('away on a phone')
    t = Practice(p, '#team', who='KR'); s = t.text('main>.view:not([hidden])'); x = next(x for x in say if 'to ask for' in x[1]); ok(x[1][1:] in s, 'Team says it too', [x, s[:300]]); t.done('team')

@test
def not_answered(p):
    """the line Messages under my name begins with what waits for an answer"""
    t = Practice(p, '#me', who='KR'); n = t.js("async () => { const M = window.__nextup.M; window.__nextup.APP.to('#me/messages'); return 0; }"); t.till("document.querySelector('main>.view:not([hidden]) .li-r')", 'the messages'); s = t.text('main>.view:not([hidden])'); t.js("() => window.__nextup.APP.to('#me')"); t.till("/Messages/.test(document.querySelector('main>.view:not([hidden]) .p-folds')?.innerText || '')", 'my name')
    say = t.js("async () => (await import('/nextup2/kit.js')).KIT.notRead()"); ok(('not answered' in say) == ('Not answered' in s), 'the same as on the page', [say, s[:200]]); ok(say in t.text('main>.view:not([hidden]) .p-folds'), 'and it is what stands there', say); ok(not __import__('re').search(r'not read.*not answered', say), 'answers first', say); t.done('not answered')

@test
def why_it_stays(p):
    """Stop tracking and Mute say when it can be done, and whom to ask"""
    t = Practice(p, '#bill/HB1523', who='KR'); x = t.js("() => { const M = window.__nextup.M, o = {}; M.bills().filter(b => b.stage === 'second').forEach(b => { const k = M.keeps(b.number), h = M.hearingsOf(b.number)[0]; if (k) (o[k + (h ? ' h' : '')] ||= b.number); }); return o; }")
    for k, n in x.items():
        t.js("n => window.__nextup.APP.verbs['billmenu-stays'](n)", n); t.till(f"document.querySelector('#undo:not([hidden])')?.innerText.includes({json.dumps(n)})", k); s = t.text('#undo'); ok('Send none this time first, then' not in s and ('once its hearing' in s) == (k.endswith(' h') and 'is being written' not in s), f'{k}: when it can be done', s)
        if k.startswith('On the public'): ok('Ask ' in s, 'whom to ask about a public bill', s)
        if 'is being written' in s: ok('send none this time' in s and 'Then it can go' in s, 'being written: what comes first', s)
    n = t.js("() => window.__nextup.M.bills().find(b => b.stage === 'second' && b.position === 1).number"); t.go(n); m = t.menu(0); ok('Neutral, with comments' in ' '.join(m), 'Neutral says that it comes with comments', m); t.done('why it stays')

@test
def sent_and_back(p):
    """somebody sent to a hearing by mistake is told that they need not go, as Take off tells them"""
    t = Practice(p, '#week?who=all', who='NT'); id = t.js("() => { const M = window.__nextup.M; return M.hearings().find(h => M.dayOf(h.at) >= 1 && !M.goingTo(h).length && h.bills.some(n => M.bill(n).position > 0)).id; }"); leaf(t, 'hearingsend', id, "document.querySelector('#leaf li button')")
    t.rest(); b = t.pg.locator('#leaf li', has=t.pg.locator('button')).first; who = b.locator('b').first.inner_text(); b.locator('button').first.click(); t.said(f'{who} is going'); t.undo(); t.till(f"/{who} is off it again\\. A message on .* tells them/.test(document.querySelector('#undo')?.innerText.replace(/\\s+/g, ' '))", 'what Undo did')
    ok(t.js("w => window.__nextup.M.state().messages.some(m => m.text.startsWith(`@${w} you do not need to go`))", who), 'the message stands on the bill'); ok(not t.js("i => window.__nextup.M.goingTo(window.__nextup.M.hearing(i)).length", id), 'and nobody is going'); t.done('sent and back')

@test
def new_for_me(p):
    """New on a bill is what counts as not read at my name; the rest is only read"""
    t = Practice(p, '#bills?who=all', who='NT'); x = t.js("async () => { const B = await import('/nextup2/billmessages.js'), M = window.__nextup.M, un = M.unread().map(t => t.bill); return M.bills().map(b => [b.number, B.news(b.number), B.unseen(b.number), un.includes(b.number)]).filter(r => r[2]); }"); ok(any(r[1] == 0 for r in x), 'somebody wrote on a bill that is not mine', x[:4]); ok(all(r[1] or not r[3] for r in x), 'whatever counts at my name is new on its bill', [r for r in x if r[3] and not r[1]])
    n = next(r[0] for r in x if r[1] == 0); t.go(n, 'messages'); t.till(f"import('/nextup2/billmessages.js').then(B => !B.unseen({json.dumps(n)}))", 'read'); ok(not t.pg.locator('.billmsg-new').count(), f'{n}: no New on what was not written to me'); t.done('new for me')

@test
def when_filed(p):
    """earlier testimony says the day it was filed and who wrote it, in the list and when it is open"""
    import re
    t = Practice(p, '#bill/HB1573/testimony', who='KR'); t.till("document.querySelector('.billpage-rows')", 'earlier testimony'); s = t.text('.billpage-rows'); ok(re.search(r'Newest\. Filed (today|\w{3} \d+ \w+)', s) and 'written by' in s, 'the day and the writer in the list', s[:300])
    t.pg.locator('.billpage-rows [data-do=leaf][data-a=past]').first.click(); t.till("!document.querySelector('#leaf').hidden", 'the testimony'); s = t.text('#leaf')[:260]; ok(re.search(r'(Filed \w{3} \d+ \w+.*written|Filed today.*Written) by', s), 'and on top of the open one', s); t.done('when it was filed')

@test
def message_box(p):
    """the box for a message: who gets it right under it, the names only when they are asked for, and Send"""
    for w, h in ((1440, 900), (390, 844)):
        t = Practice(p, '#bill/HB1523/messages', w=w, h=h); t.till("document.querySelector('#v-bill .p-say textarea')", 'the box'); ok(t.js("() => { const s = document.querySelector('#v-bill .p-say'), a = s.querySelector('textarea').getBoundingClientRect(), b = s.querySelector('.p-reach').getBoundingClientRect(); return b.top >= a.bottom - 1 && b.top - a.bottom < 24; }"), f'{w}: who gets it stands right under the box', t.text('#v-bill .p-say'))
        seen = "[...document.querySelectorAll('#v-bill .p-say .p-who button')].filter(e => e.offsetParent && !/Name someone/.test(e.innerText)).length"; ok(t.js(f'() => {seen}') == 0, f'{w}: no wall of names'); t.pg.locator('#v-bill .p-say textarea').first.fill('@'); t.till(f'{seen} > 3', 'the names, once @ is typed'); ok(t.wide(), f'{w}: nothing sideways'); t.done(f'message box {w}')

@test
def talk_next(p):
    """the form for a talk says what is asked after it"""
    t = Practice(p, '#bill/HB1523'); leaf(t, 'talk', 'bill:HB 1523', "document.querySelector('#talk-said')"); ok('you are asked next where they stand' in t.text('#leaf'), 'the next question is announced'); t.done('talk form')

@test
def could_not_read(p):
    """live: talks that cannot be read are said to be so, with Try again, and never as if there were none"""
    def setup(rec): return next(b for b in rec.data['bills'] if b['bill_number'] == 'HB2121')
    def no(pg): pg.route('**/rest/v1/legislator_notes*', lambda r: r.fulfill(status=500, content_type='application/json', body='{"message":"no answer"}') if r.request.method == 'GET' else r.fallback())
    t = L.Page(p, setup=setup, march=True); no(t.pg); c = 'HLT'; k = next(m['legislator_id'] for m in t.rec.data['committee_members'] if m['committee'] == c and m['role'] == 'chair'); n = L.key(t.x)
    for at, where in ((f'#legislator/{k}/talks', '#v-legislator'), (f'#committee/{c}', '#v-committee'), (f'#bill/{n.replace(" ", "")}/decides', '#v-bill')):
        t.pg.evaluate("h => { location.hash = h; }", at)
        try: t.pg.wait_for_function("w => /could not be read just now/.test(document.querySelector(w)?.innerText || '')", arg=where, timeout=20000)
        except Exception: pass
        s = t.text(where); ok('The talks could not be read just now. Try again' in s, f'{where}: said, with Try again', s[:400]); ok('Nobody has written down a talk' not in s and 'No talks yet' not in s, f'{where}: and not as if there were none', s[:400])
    t.pg.unroute('**/rest/v1/legislator_notes*'); t.pg.locator('#v-bill [data-do=talk-again]').first.click(); t.pg.wait_for_function("() => !/could not be read just now/.test(document.querySelector('#v-bill').innerText)", timeout=20000); ok(True, 'Try again reads them'); t.b.close()

@test
def point_taken_off(p):
    """live: a point taken off by somebody who is no admin stays, and says itself that it waits"""
    import uuid
    def setup(rec):
        b = next(b for b in rec.data['bills'] if b['bill_number'] == 'HB2121'); b['talking_points'] = ['First sample point', 'Second sample point']; L.plain(rec)
        rec.data['public_changes'] = [{'id': str(uuid.uuid4()), 'kind': 'bill', 'target_id': b['id'], 'status': 'waiting', 'fields': {'talking_points': ['First sample point']}, 'before': {'talking_points': ['First sample point', 'Second sample point']}, 'proposed_by': rec.me['id'], 'proposed_at': L.after(hours=-1), 'decided_by': None, 'decided_at': None, 'note': None}]; return b
    t = L.Page(p, setup=setup, march=True); t.bill('HB 2121', 'points'); l = t.pg.evaluate(f"() => [...document.querySelectorAll('#v-bill .p-pt')].map(e => {flat})"); ok(len(l) == 2 and 'You took this off.' in l[1] and 'Take it back' in l[1] and 'took' not in l[0], 'the note stands at the point', l); ok('Somebody took one off' not in t.text('#v-bill'), 'and the general line is gone'); t.b.close()

@test
def who_answered(p):
    """two chairs, one has answered: "Write down their answer" asks for the other one only"""
    t = Practice(p, '', who='NT'); x = t.js("() => { const M = window.__nextup.M, b = M.bills().find(b => M.chairsOf(b).length === 2 && !M.hearingsOf(b.number).length && M.state().jobs.some(j => j.b === b && j.kind === 'ask' && !j.done) && !M.chairsOf(b).some(i => M.wordOf(b, i))); return [b.number, ...M.chairsOf(b)]; }"); t.go(x[0]); t.js("([n, a]) => window.__nextup.APP.verbs.heard(n, `${a}|will_schedule`)", x); t.till(f"window.__nextup.M.wordOf(window.__nextup.M.bill('{x[0]}'), '{x[1]}') === 'will_schedule'", 'one promised'); t.rest()
    b = t.pg.locator(f'.p-promise [data-key="ans:{x[0]}"]:visible').first
    if b.get_attribute('aria-expanded') != 'true': b.click()
    t.till("document.querySelector('.p-answer')", 'the choice'); l = t.js("() => [...document.querySelectorAll('.p-answer')].filter(e => e.offsetParent).map(e => e.getAttribute('aria-label'))"); o = t.js("i => window.__nextup.M.legislator(i).name", x[2]); ok(len(l) == 1 and o in l[0], 'only who has not answered', [l, o]); t.done('who answered')

@test
def ahead_says(p):
    """live: an ask whose time to post a notice has passed is due today in Ahead too; and on opening day Ahead says why nothing has to get a hearing yet"""
    import datetime
    t = L.Page(p, on=datetime.datetime(2026, 3, 18, 19, 0), at='#ahead?who=all'); n = t.pg.evaluate("() => window.__nextup.M.asks('all').filter(x => x.passed && !x.done).map(x => x.bill.number)"); ok(n, 'the day before a deadline, asks are past the notice'); s = t.text('#v-ahead'); ok('Ask today: the time to post a notice has passed' in s and 'By end of day tomorrow' not in s, 'Ahead: ask today', s[:500]); t.b.close()
    def new(rec):
        rec.data['hearings'][:] = []
        for b in rec.data['bills']: b.update(stage='introduced', committee=None, referrals=[], origin_stops=0, second_stops=0, died_at_stage=None, died_deadline=None, last_action='Introduced and Pass First Reading.', last_action_date='2026-01-21')
    t = L.Page(p, setup=new, on=datetime.datetime(2026, 1, 21, 19, 0), at='#ahead?who=all'); s = t.text('#v-ahead h1'); ok('not with a committee yet' in s and 'The next deadline is' in s, 'opening day: why, and the next deadline', s); t.b.close()

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if ONLY and k not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', str(e)[:600])
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
