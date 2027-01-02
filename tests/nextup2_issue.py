# Next Up 2 (R-451): issues. The list at #bills/issues (nextup2/issues.js), an issue's page (issue.js) and what can be done to one (issuework.js). Practice copy, Monday 16 March, and every save on the stand-in database:
# what is sent is what Staff v6 sends, a teammate's change in between is not overwritten, and Undo puts it back.
#   python3 tests/nextup2_issue.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, re, datetime
from playwright.sync_api import sync_playwright
import fake_supa
from fake_supa import install
BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/')
opt = lambda k, d=None: next((a.split('=', 1)[1] for a in sys.argv if a.startswith(f'--{k}=')), d); SHOTS, ONLY = opt('shots'), opt('only')
READY = "document.documentElement.dataset.ready === '1'"; BAN, V = 'disposable-e-cigarette-ban', '#v-issue '
res, T = [], {}
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  {str(note)[:900]}' if not c else ''), flush=True)
def test(f): T[f.__name__] = f; return f

class Page:
    """the practice copy as somebody, or with live= the real app on the stand-in database (a function that sets its rows)"""
    def __init__(s, p, at='', who='KV', w=1440, h=900, live=None, email='nate@example.test', on=datetime.datetime(2026, 3, 16, 19, 0)):
        s.b = p.chromium.launch(); s.w = w; phone = w < 1000; s.c = s.b.new_context(viewport={'width': w, 'height': h}, has_touch=phone, is_mobile=phone); s.pg = s.c.new_page(); s.errs = []; s.rec = None
        s.pg.on('pageerror', lambda e: s.errs.append(str(e))); s.pg.on('console', lambda m: s.errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        if live: s.pg.clock.install(time=on.replace(tzinfo=datetime.timezone.utc)); s.rec = install(s.c, me_email=email); s.x = live(s.rec)
        s.pg.goto(f'{BASE}/nextup2.html{"" if live else f"?demo=1&as={who}"}{at}'); s.pg.wait_for_function(READY, timeout=60000); s.settled()
    # The app takes no press in the moment after something moved, so that a double press does not do two things. Whoever reads before pressing never meets it; a test waits until it is over.
    def settled(s): s.pg.wait_for_timeout(750); s.js("() => Promise.all(document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => 0)))")
    def js(s, x, a=None): return s.pg.evaluate(x, a)
    def until(s, x, a=None, why='', t=20000):
        try: s.pg.wait_for_function(x, arg=a, timeout=t); return True
        except Exception: ok(False, f'waited for {why or x[:80]}', s.said() + ' | ' + s.text('body')[:300]); return False
    def see(s, sel, has=None):
        l = s.pg.locator(sel, has_text=has) if has else s.pg.locator(sel)
        try: l.first.wait_for(state='visible', timeout=20000); return True
        except Exception: ok(False, f'waited for {sel} {has or ""}', s.said()); return False
    def go(s, h, sel='main>.view:not([hidden]) h1'): s.js('h => { location.hash = h; }', h); s.until("h => location.hash === h", h, h); s.see(sel); s.settled()
    def press(s, sel, has=None): s.see(sel, has); (s.pg.locator(sel, has_text=has) if has else s.pg.locator(sel)).first.click(); s.settled()
    def text(s, sel): return s.js("s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => e.innerText).join(' ').replace(/\\s+/g, ' ').trim()", sel)
    def said(s): return s.js("() => ['#undo', '#say'].map(x => document.querySelector(x)?.innerText || '').join(' ').replace(/\\s+/g, ' ')")
    def told(s, w): return s.until("w => ['#undo', '#say'].some(x => (document.querySelector(x)?.innerText || '').replace(/\\s+/g, ' ').includes(w))", w, f'“{w}”')
    def undo(s, sel='#undo [data-do=undo]'): s.press(sel)
    def keys(s): return s.js("() => [...document.querySelectorAll('#v-bills-issues .li-r')].map(e => e.dataset.key)")
    def title(s): return s.text('#v-bills-issues #li-title') or s.text('#li-title')
    def sent(s, table, method=None): return [(w['method'], w['query'], w['body']) for w in s.rec.writes_to(table, method)]
    def shot(s, name):
        if SHOTS: s.pg.screenshot(path=f'{SHOTS}/{name}-{s.w}.png')
    def fits(s, tag):
        r = s.js("""() => { const seen = e => e.getClientRects().length && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), phone = innerWidth < 1000, box = document.querySelector('#leaf:not([hidden])') || document.querySelector('main>.view:not([hidden])');
          const all = [...box.querySelectorAll('button,a,select,input,textarea')].filter(seen), least = phone ? 43.5 : 31.5, inText = e => getComputedStyle(e).display === 'inline' || e.closest('p,.ln-say,h3') && e.matches('.p-go,.is-link');
          return { wide: document.documentElement.scrollWidth - innerWidth, out: all.filter(e => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).filter(e => !e.closest('.li-chips,#tops')).map(e => e.innerText.slice(0, 40)),
            low: all.filter(e => !inText(e) && !e.closest('.li-r') && e.getBoundingClientRect().height < least).map(e => `${e.innerText.slice(0, 30) || e.ariaLabel} ${Math.round(e.getBoundingClientRect().height)}`), small: [...box.querySelectorAll('*')].filter(e => seen(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.innerText.slice(0, 30)) }; }""")
        ok(r['wide'] <= 0 and not r['out'] and not r['low'] and not r['small'], f'{tag}: nothing beside the screen, every control big enough', r)
    def done(s, tag):
        ok(not s.errs, f'{tag}: no script error', s.errs[:3])
        if s.rec: ok(not s.rec.blocked and not s.rec.unknown, f'{tag}: no request the stand-in does not know', [s.rec.blocked[:2], s.rec.unknown[:2]])
        s.b.close()

# ---------- the list ----------
@test
def the_list(p):
    t = Page(p, '#bills/issues', who='KR'); t.see('.li-r'); ok(t.title() == 'Your 41 issues', 'the title says whose and how many', t.title())
    want = t.js("""async () => { const M = await import('/nextup2/m.js'), C = await import('/nextup2/count.js'), W = await import('/nextup2/issuework.js'), L = await import('/nextup2/list.js'), risk = new Set(C.atRisk().map(r => r.b)), all = W.live().map(i => ({ i, up: M.billsOn(i.name).filter(b => !['stopped', 'law'].includes(b.stage)) }));
      const n = f => all.filter(f).length, li = q => L.rows('bills/issues', { who: 'all', ...q }).length; return { n: [all.length, n(x => x.up.some(b => risk.has(b))), n(x => x.up.some(b => M.stands(b) === 'set')), n(x => x.up.some(b => M.stands(b) === 'needs')), n(x => W.mine(x.i) || x.up.some(b => M.yoursBill(b)))], li: [li({}), li({ risk: '1' }), li({ hearing: 'have' }), li({ hearing: 'need' }), L.rows('bills/issues', { who: 'me' }).length], none: all.filter(x => !x.up.length).map(x => x.i.slug) }; }""")
    ok(want['n'] == want['li'], 'the list and its filters hold what the bills say', want); heads = t.js("() => [...document.querySelectorAll('#v-bills-issues .li-main :is(h2,h3)')].map(e => e.textContent.trim())"); ok(heads and heads[0].startswith('With a bill at risk'), 'what is at risk stands first', heads); t.shot('list')
    t.press('#v-bills-issues button, #v-bills-issues a', 'Everyone'); t.until("() => new URLSearchParams(location.hash.split('?')[1]).get('who') === 'all'", why='everyone'); ok('91 issues' in t.title(), 'everyone’s: all 91', t.title())
    t.go('#bills/issues?who=all&words=HB2121'); t.until("() => document.querySelectorAll('#v-bills-issues .li-r').length < 5", why='the words'); ok(t.keys() == [BAN], 'a bill’s number finds its issue', t.keys())
    t.go('#bills/issues?who=all&words=no-such-thing'); t.see('.li-none'); ok('No issue is like that' in t.text('.li-none'), 'nothing like that: it says so', t.text('.li-none'))
    if want['none']: t.go('#bills/issues?who=all&bills=ended'); ok(sorted(t.keys()) == sorted(want['none']), 'an issue with no living bill is not lost', [len(t.keys()), len(want['none'])])
    t.go('#bills/issues?who=all&group=owner'); h = t.js("() => [...document.querySelectorAll('#v-bills-issues .li-main :is(h2,h3)')].map(e => e.textContent.trim())"); ok(any(x.startswith('Kevin') for x in h) and h[0].startswith('You'), 'by who owns it', h)
    t.go('#bills/issues?who=me'); k = t.keys(); t.press(f'.li-r[data-key="{k[1]}"] .li-go'); t.see('.li-side'); ok(t.js('n => document.querySelector(".li-side").innerText.includes(window.__nextup.M.issueOf(n))', k[1]), 'the first press shows it beside the list'); t.shot('list-beside'); t.press(f'.li-r[data-key="{k[1]}"] .li-go'); t.until("k => location.hash.startsWith('#issue/' + k)", k[1], 'the issue'); ok('2 of 41' in t.text(V + '.is-way'), 'its page knows where it stands in the list', t.text(V + '.is-way')); t.press(V + '.is-step', 'Next'); t.until("k => location.hash.startsWith('#issue/' + k)", k[2], 'the next one'); t.done('list')
    for w, h in ((1280, 720), (1024, 768), (390, 844), (360, 740)): t = Page(p, '#bills/issues', who='KR', w=w, h=h); t.see('.li-r'); t.fits(f'list {w}'); t.shot('list'); t.done(f'list {w}')

@test
def no_issue(p):
    """a bill of ours that has no issue: one line above the list, and one press puts it on one"""
    t = Page(p, '#bills/issues', who='KR'); t.press('.iss-loose'); t.see('#leaf .iss-fit'); ok('HB 1965' in t.text('#leaf'), 'the bill without an issue', t.text('#leaf')[:200]); t.fits('without an issue')
    t.press('#leaf [data-do=issues-pick]'); t.told('Choose an issue first'); i = t.js("() => window.__nextup.M.issueRow('Disposable e-cigarette ban').id"); t.pg.locator('#leaf select').first.select_option(i); t.press('#leaf [data-do=issues-pick]'); t.until("() => window.__nextup.M.bill('HB 1965').issues.length === 1", why='the bill on its issue'); t.until("() => !document.querySelector('.iss-loose')", why='the line is gone')
    t.undo(); t.until("() => window.__nextup.M.bill('HB 1965').issues.length === 0", why='Undo'); t.see('.iss-loose'); ok(True, 'put on an issue, and Undo'); t.done('no issue')

# ---------- the page ----------
@test
def the_page(p):
    for w, h in ((1440, 900), (1280, 720), (1024, 768), (390, 844), (360, 740)):
        t = Page(p, f'#issue/{BAN}', w=w, h=h); t.see(V + '.is-answer'); ok(t.text(V + '.is-answer') == '2 bills alive, both past their first chamber', f'{w}: the sentence', t.text(V + '.is-answer')); t.fits(f'issue {w}')
        names = t.js("() => [...document.querySelectorAll('#v-issue .ln-list .ln-row b')].filter(e => e.getClientRects().length).map(e => e.textContent)"); ok(names == ['Bills', 'Testimony', 'Talking points', 'Messages', 'Who decides next', 'Goal and history'], f'{w}: six lines', names)
        for l, want in (('bills', 'Ask by Wed 25 March, stops Mon 30 March'), ('testimony', 'Ready to file, you'), ('points', 'From HB 2121'), ('messages', 'Nobody has written on its bills'), ('decides', 'American Heart Association'), ('goal', 'passed the full House')):
            t.go(f'#issue/{BAN}/{l}'); t.until("([w]) => document.querySelector('#v-issue').innerText.replace(/\\s+/g, ' ').includes(w)", [want], f'{l}: {want}'); t.fits(f'issue {w}, {l}'); t.shot(f'issue-{l}')
        s = t.text('#v-issue'); ok('econd look' not in s and 'v6' not in s and 'undefined' not in s and 'NaN' not in s, f'{w}: no word of old', s[-300:]); t.done(f'issue {w}')

@test
def every_issue(p):
    """each of the 91 opens, whole, on each of its lines"""
    t = Page(p, f'#issue/{BAN}'); t.see(V + '.is-answer')
    bad = t.js("""async () => { const M = window.__nextup.M, bad = [], tick = () => new Promise(r => setTimeout(r, 0)); for (const n of M.issueNames()) for (const l of ['', '/testimony', '/points', '/messages', '/decides', '/goal']) { location.hash = `#issue/${M.slug(n)}${l}`; await tick(); await tick(); const v = document.querySelector('#v-issue'), s = v.innerText;
      if (v.hidden || !s.includes(n) || /undefined|NaN|\\bnull\\b|\\[object|econd look/.test(s) || document.documentElement.scrollWidth > innerWidth) bad.push([n, l, (/.{0,40}(undefined|NaN|\\bnull\\b|\\[object|econd look).{0,20}/.exec(s) || [s.slice(0, 80)])[0]]); } return bad; }""")
    ok(not bad, 'every issue opens, on every line', bad[:4]); t.done('every issue')

# ---------- the saves, as v6 sends them ----------
def rows(rec, owner='NT', **more):
    me = rec.me['id']; i = next(x for x in rec.data['issues'] if x['slug'] == BAN); who = {a['initials']: a['id'] for a in rec.data['advocates']}; i.update(owner_id=who.get(owner), stance='support', **more); return {'i': i, 'id': i['id'], 'who': who, 'me': me}
def seen(w, id): return w and w[-1][1].get('id') == f'eq.{id}'

@test
def owner_and_position(p):
    t = Page(p, f'#issue/{BAN}', live=rows); x = t.x; t.press(V + '[data-a=issue-who]'); t.press('#leaf [data-do=unfold]', 'Give it'); t.press('#leaf [data-do=issue-give]', 'Kevin'); t.told('Kevin owns'); w = t.sent('issues'); ok(len(w) == 1 and w[0][0] == 'PATCH' and w[0][2] == {'owner_id': x['who']['KV']} and seen(w, x['id']), 'the owner: one field of one row', w)
    t.undo(); t.until("async () => (await import('/nextup2/issuework.js')).owner(window.__nextup.M.issueRow('Disposable e-cigarette ban')) === 'Nate'", why='Undo of the owner'); w = t.sent('issues'); ok(w[-1][2] == {'owner_id': x['who']['NT']}, 'Undo gives it back', w[-1:])
    if t.js("() => !!document.querySelector('#leaf:not([hidden])')"): t.pg.keyboard.press('Escape')
    t.press(V + '.ln-facts button', 'We support it'); t.press('[data-do=issue-position]', 'We oppose it'); t.told('We oppose'); w = t.sent('issues'); ok(w[-1][2] == {'stance': 'oppose'}, 'our position', w[-1:]); n = len(w)
    x['i']['stance'] = 'mixed'; t.undo(); t.told('since'); ok(len(t.sent('issues')) == n and x['i']['stance'] == 'mixed', 'Undo leaves what a teammate changed since', t.said()); t.done('owner and position')

@test
def helpers_and_following(p):
    t = Page(p, f'#issue/{BAN}', live=rows); x = t.x; t.press(V + '[data-a=issue-who]'); t.press('#leaf [data-do=unfold]', 'Add somebody'); t.press('#leaf [data-do=issue-help]', 'Kevin'); t.told('Kevin helps'); w = t.sent('issue_helpers'); ok(len(w) == 1 and w[0][0] == 'POST' and w[0][2] in ({'issue_id': x['id'], 'advocate_id': x['who']['KV']}, [{'issue_id': x['id'], 'advocate_id': x['who']['KV']}]), 'a helper: one row', w)
    t.undo(); t.until("async () => !(await import('/nextup2/issuework.js')).helpers(window.__nextup.M.issueRow('Disposable e-cigarette ban')).length", why='Undo of the helper'); w = t.sent('issue_helpers'); ok(w[-1][0] == 'DELETE' and w[-1][1].get('issue_id') == f"eq.{x['id']}" and w[-1][1].get('advocate_id') == f"eq.{x['who']['KV']}", 'Undo takes it off', w[-1:]); t.done('helpers')
    t = Page(p, f'#issue/{BAN}', live=lambda r: rows(r, 'KV')); x = t.x; t.press(V + '[data-do=issue-follow]'); t.told('You follow'); w = t.sent('staff_issue_follows'); ok(len(w) == 1 and w[0][0] == 'POST' and w[0][2] in ({'advocate_id': x['me'], 'issue_id': x['id']}, [{'advocate_id': x['me'], 'issue_id': x['id']}]), 'following: one row, one’s own', w)
    ok(BAN in t.js("async () => { const L = await import('/nextup2/list.js'); return L.rows('bills/issues', { who: 'me' }).map(r => r.slug); }"), 'and it is among your issues'); t.press(V + '[data-do=issue-follow][aria-pressed=true]'); t.told('do not follow'); w = t.sent('staff_issue_follows'); ok(w[-1][0] == 'DELETE' and w[-1][1].get('issue_id') == f"eq.{x['id']}", 'and off again', w[-1:]); t.done('following')

@test
def goal_and_words(p):
    t = Page(p, f'#issue/{BAN}/goal', live=rows); x = t.x; t.press(V + 'button', 'Write the goal'); t.pg.locator(V + 'textarea').first.fill('End their sale by summer.'); t.press(V + 'button', 'Save the goal'); t.told('goal is saved'); w = t.sent('issues'); ok(len(w) == 1 and w[0][2] == {'goal': 'End their sale by summer.'}, 'the goal: one field', w); ok('End their sale by summer.' in t.text(V), 'and it is there to read')
    t.press(V + 'button', 'Change the goal'); t.pg.locator(V + 'textarea').first.fill('Mine.'); x['i']['goal'] = 'Theirs.'; t.press(V + 'button', 'Save the goal'); t.until("() => document.querySelector('#v-issue').innerText.includes('somebody changed this') || /somebody changed this/.test(document.body.innerText)", why='somebody changed this'); ok(len(t.sent('issues')) == 1 and x['i']['goal'] == 'Theirs.', 'a teammate’s goal is not written over', t.sent('issues')); t.done('goal')
    t = Page(p, f'#issue/{BAN}', live=rows); x = t.x; t.press(V + '.ln-facts button', 'This issue'); t.press('[data-a=issue-words]'); t.pg.locator('#leaf input').first.fill('An end to disposable e-cigarettes'); t.press('#leaf button', 'Save the words'); t.told('words are changed'); w = t.sent('issues'); b = w[0][2] if w else {}
    ok(len(w) == 1 and set(b) == {'name', 'wording_checked_at'} and b['name'] == 'An end to disposable e-cigarettes', 'the words: only what was changed, and that they were checked', w); ok(not t.sent('issue_categories'), 'no topic was touched', t.sent('issue_categories')); t.undo(); t.until("n => !!window.__nextup.M.issueRow(n)", 'Disposable e-cigarette ban', 'the old name'); ok(t.sent('issues')[-1][2].get('name') == 'Disposable e-cigarette ban', 'Undo gives the old name back', t.sent('issues')[-1:]); t.done('words')

@test
def partners(p):
    t = Page(p, f'#issue/{BAN}/decides', live=rows); x = t.x; t.rec.data.setdefault('issue_partner_positions', []); t.press(V + '[data-a=issue-partner]', 'Add a partner'); t.pg.locator('#leaf input').first.fill('Sample Partner'); t.press('#leaf button, #leaf label', 'Wants changes'); t.pg.locator('#leaf textarea').first.fill('Wants a later start.'); t.press('#leaf button', 'Add this partner'); t.told('Sample Partner')
    w = t.sent('issue_partner_positions'); b = w[0][2] if w else {}; b = b[0] if isinstance(b, list) else b; ok(len(w) == 1 and w[0][0] == 'POST' and b == {'issue_id': x['id'], 'partner_name': 'Sample Partner', 'stance': 'amend', 'source': 'staff', 'session_year': 2026, 'bill_id': None, 'note': 'Wants a later start.'}, 'a partner: one row with v6’s fields', w)
    t.until("() => document.querySelector('#v-issue').innerText.includes('Sample Partner')", why='the partner on the page'); t.press('#undo [data-do=undo]'); t.until("() => !document.querySelector('#v-issue').innerText.includes('Sample Partner')", why='Undo of the partner'); w = t.sent('issue_partner_positions'); ok(w[-1][0] == 'DELETE' and w[-1][1].get('id', '').startswith('eq.'), 'Undo takes it off', w[-1:]); t.done('partners')

@test
def new_issue(p):
    t = Page(p, '#bills/issues', live=rows); x = t.x; t.press('#v-bills-issues button', 'This list'); t.press('[data-a=issue-new]', 'New issue'); t.pg.locator('#leaf input').first.fill('Disposable e-cigarette ban'); t.press('#leaf button, #leaf label', 'We support it'); t.press('#leaf button, #leaf label', 'Tobacco'); t.press('#leaf button', 'Start this issue'); t.told('already an issue called'); ok(not t.sent('issues'), 'two issues of one name are not made')
    t.pg.locator('#leaf input').first.fill('Sample issue'); t.press('#leaf button', 'Start this issue'); t.told('Sample issue is an issue now'); w = t.sent('issues'); b = w[0][2] if w else {}; b = b[0] if isinstance(b, list) else b
    ok(len(w) == 1 and w[0][0] == 'POST' and b == {'slug': 'sample-issue', 'name': 'Sample issue', 'description': None, 'category': b.get('category'), 'recommended': False, 'sort_order': 100, 'goal': None, 'talking_points': None, 'owner_id': x['me'], 'stance': 'support'} and b['category'], 'a new issue: v6’s row', w)
    t.undo(); t.until("async () => !(await import('/nextup2/issuework.js')).live().some(i => i.name === 'Sample issue')", why='Undo of the new issue'); w = t.sent('issues'); ok(w[-1][0] == 'PATCH' and list(w[-1][2]) == ['archived_at'], 'Undo puts it away', w[-1:]); t.done('new issue')

@test
def a_talk(p):
    t = Page(p, f'#issue/{BAN}/decides', live=rows); x = t.x
    if t.js("() => !!window.__nextup.APP.places.talk"): t.press(V + '[data-a=talk]'); t.see('#leaf'); ok(True, 'the panel for a talk opens'); return t.done('a talk')
    t.press(V + 'button', 'Write down a talk'); s = t.pg.locator(V + 'select').first; s.select_option(index=1); leg = s.input_value(); t.pg.locator(V + 'textarea').first.fill('Sample: will read it.'); t.press(V + 'button', 'Save the talk'); t.until("() => document.querySelector('#v-issue').innerText.includes('Sample: will read it.')", why='the talk on the page')
    w = t.sent('legislator_notes'); b = w[0][2] if w else {}; b = b[0] if isinstance(b, list) else b; ok(len(w) == 1 and w[0][0] == 'POST' and b.get('issue_id') == x['id'] and not b.get('bill_id') and str(b.get('legislator_id')) == str(leg), 'a talk: one note, on the issue', w); t.done('a talk')

@test
def getting_ready(p):
    """after the session: six answers, then an admin's yes"""
    calls = []; fake_supa.RPC['review_issue'] = lambda body, rec: (calls.append(body), next(i.update(prep_state='approved' if body['p_action'] == 'approve' else 'sent_back' if body['p_action'] == 'send_back' else 'ready') or dict(i) for i in rec.data['issues'] if i['id'] == body['p_id']))[1]
    t = Page(p, f'#issue/{BAN}', on=datetime.datetime(2026, 7, 1, 19, 0), live=lambda r: rows(r, wording_checked_at=None, outlook_checked_at=None, goal='A goal.', talking_points=['a', 'b', 'c'], top_pick='no', proposal=None, prep_state='todo')); x = t.x
    ok('3 of 6 are answered' in t.text(V + '.is-job'), 'the card says how far it is', t.text(V + '.is-job')); t.fits('after the session'); t.shot('ready'); t.press(V + '.is-job button'); t.press('#leaf [data-do=issue-step][data-b=words]'); t.until("() => document.querySelectorAll('#leaf .iss-steps li.ok').length === 4", why='four answers'); t.press('#leaf [data-do=issue-step][data-b=keep]'); t.until("() => document.querySelectorAll('#leaf .iss-steps li.ok').length === 5", why='five answers')
    t.press('#leaf button', 'Change it'); t.pg.locator('#leaf textarea').first.fill('It passed one chamber.'); t.press('#leaf button', 'Save'); t.until("() => document.querySelectorAll('#leaf .iss-steps li.ok').length === 6", why='six answers'); w = [b for _, _, b in t.sent('issues')]; ok([sorted(b) for b in w] == [['wording_checked_at'], ['proposal', 'proposal_into'], ['outlook', 'outlook_checked_at', 'outlook_edited_at']] and w[1] == {'proposal': 'keep', 'proposal_into': None}, 'each answer is its own save', w)
    t.press('#leaf [data-do=issue-step][data-b=ready]'); t.until("() => /Your yes/.test(document.querySelector('#leaf').innerText)", why='the admin’s part'); ok(t.sent('issues')[-1][2] == {'prep_state': 'ready'}, 'sent for a yes', t.sent('issues')[-1:]); t.press('#leaf .iss-yes button'); t.told('Yes to'); ok(calls and calls[0] == {'p_id': x['id'], 'p_action': 'approve', 'p_note': None}, 'the yes is v6’s function', calls); fake_supa.RPC.pop('review_issue'); t.done('getting ready')

@test
def what_was_there(p):
    """what Next Up already had on this page: take a bill nobody leads, keep the talking points, and why a bill stopped"""
    t = Page(p, f'#issue/{BAN}', live=lambda r: (r.data['bill_assignments'].__setitem__(slice(None), [a for a in r.data['bill_assignments'] if a['bill_id'] not in {x['bill_id'] for x in r.data['bill_issues'] if x['issue_id'] == rows(r)['id']}]), rows(r))[1]); x = t.x
    t.press(V + '.is-bl [data-do=lead]'); t.until("() => document.querySelectorAll('#v-issue .is-bl [data-do=lead]').length === 1", why='one bill has a lead'); w = t.sent('bill_assignments'); b = w[-1][2] if w else {}; b = b[0] if isinstance(b, list) else b; ok(b.get('advocate_id') == x['me'], 'a bill nobody leads can be taken here', w); t.done('lead')
    t = Page(p, f'#issue/{BAN}/points', live=lambda r: rows(r, talking_points=['One.', 'Two.', 'Three.'], published_at=None)); x = t.x; pts = lambda: x['i']['talking_points']; box = V + 'textarea.is-ta'
    t.press(V + '[data-do=is-new]'); t.pg.locator(box).fill('Four.'); t.press(V + '.is-edit [data-do=is-keep]'); t.told('point added'); ok(pts() == ['One.', 'Two.', 'Three.', 'Four.'], 'a point is added', pts())
    t.press(V + '.is-pt:nth-child(2) [data-do=is-change]'); t.pg.locator(box).fill('Two, better.'); t.press(V + '.is-edit [data-do=is-save]'); t.until("() => !document.querySelector('#v-issue textarea.is-ta')", why='the point is saved'); ok(pts()[1] == 'Two, better.', 'changed', pts())
    t.pg.locator(V + '.is-pt:nth-child(3)').hover(); t.press(V + '.is-pt:nth-child(3) [data-do=is-move]'); t.until("() => !document.querySelector('#v-issue .is-pt:nth-child(3)').innerText.includes('Three.')", why='the point moved'); ok(pts() != ['One.', 'Two, better.', 'Three.', 'Four.'] and sorted(pts()) == sorted(['One.', 'Two, better.', 'Three.', 'Four.']), 'moved, and none lost', pts()); n = len(pts())
    t.pg.locator(V + '.is-pt:last-child').hover(); t.press(V + '.is-pt:last-child [data-do=is-drop]'); t.until("n => document.querySelectorAll('#v-issue .is-pt').length === n - 1", n, 'one point less'); ok(len(pts()) == n - 1, 'and taken off', pts()); t.done('points')
    t = Page(p, '#issue/more-local-food-in-school-meals/bills', who='NT'); s = t.text(V + '[data-part=st]'); ok('Stopped this year 7' in s and t.pg.locator(V + '[data-part=st] li').count() == 4, 'what stopped, the first four', s[:300]); t.press(V + '[data-part=st] .is-more'); s = t.js("() => [...document.querySelectorAll('#v-issue [data-part=st] li')].map(e => e.innerText.replace(/\\s+/g, ' '))"); ok(len(s) == 7 and all(re.search(r'(did not|not |stopped|Stopped|No |held|before)', x) for x in s), 'all seven, each with why', s); t.done('stopped')

@test
def who_decides(p):
    """what a legislator said about one bill stands with that bill, the chair first, and the rest are counted"""
    def stand(r): x = rows(r); b = next(b for b in r.data['bills'] if b['bill_number'].replace(' ', '') == 'HB2121' and b['session_year'] == 2026); m = [c for c in r.data['committee_members'] if c['committee'] == 'HHS']; r.data['legislator_stances'] = [{'bill_id': b['id'], 'legislator_id': m[-1]['legislator_id'], 'stance': 'leaning_yes', 'note': None, 'updated_at': '2026-03-10T00:00:00Z'}]; return x
    t = Page(p, f'#issue/{BAN}/decides', live=stand); t.see(V + '.is-bench ul'); s = t.text(V + '.is-bench'); ok('chairs it' in s and 'Leaning yes' in s and '3 other members have not said yet' in s and 'has SB 2175' in s, 'who has said something is named, the others counted', s); ok('We know where one member stands' in t.text(V + '.ln-list'), 'the line says it too', t.text(V + '.ln-list')); t.fits('who decides'); t.shot('stands')
    n = t.js("() => { const M = window.__nextup.M, b = M.bills().find(b => b.stage === 'final' && b.issues.length); return b && [M.slug(b.issues[0].name), b.number]; }")
    if n: t.go(f'#issue/{n[0]}/decides'); ok(f'{n[1]} is in conference' in t.text(V), 'a bill past its committees says who has it', t.text(V)[-400:])
    t.done('who decides')

@test
def words_that_wait(p):
    """a change to a published issue's words by somebody who is no admin waits, and can be taken back; a bill that goes against the issue says so; the topic moves with its second ones"""
    t = Page(p, f'#issue/{BAN}', who='KV'); n = t.js("() => { const i = window.__nextup.M.issueRow('Disposable e-cigarette ban'); return !!i.published_at; }"); t.press(V + '.ln-facts button', 'This issue'); t.press('[data-a=issue-words]'); t.pg.locator('#leaf textarea').first.fill('Other words.'); t.press('#leaf button', 'Save the words')
    if n: t.told('Sent to an admin'); t.see(V + '.is-held'); ok('waits for an admin' in t.text(V + '.is-held'), 'it says what waits', t.text(V + '.is-held')); t.press(V + '.is-held .p-go'); t.until("() => !document.querySelector('#v-issue .is-held')", why='taken back')
    else: t.told('words are changed')
    t.done('waits'); t = Page(p, f'#issue/{BAN}', who='NT'); t.press(V + '.ln-facts button', 'We support it'); t.press('[data-do=issue-position]', 'We oppose it'); t.until("() => [...document.querySelectorAll('#v-issue .is-odd')].length === 2", why='the note on both bills'); ok(t.text(V + '.is-odd').count('We support this one') == 2, 'a bill that goes against the issue says so', t.text(V + '.is-odd')); t.undo(); t.until("() => !document.querySelector('#v-issue .is-odd')", why='Undo')
    d = t.js("""async () => { const { S } = await import('/staff6/data.js'), M = window.__nextup.M; for (const n of M.issueNames()) { const l = M.billsOn(n), f = new Set(l.flatMap(b => (S.drafts[b.id] || []).filter(d => d.folder_id && d.status !== 'cancelled').map(d => d.folder_id))); if (f.size) return [M.slug(n), [...f]]; } return null; }""")
    if d: t.go(f'#issue/{d[0]}/testimony'); l = t.js("() => [...document.querySelectorAll('#v-issue .is-folders a')].map(a => a.href)"); ok(l == ['https://drive.google.com/drive/folders/' + x for x in d[1]], 'each Drive folder once', [l, d])
    t.done('words that wait')

with sync_playwright() as p:
    for n, f in T.items():
        if ONLY and n not in ONLY.split(','): continue
        print('--', n, flush=True)
        try: f(p)
        except Exception as e: ok(False, f'{n}: stopped', str(e)[:700])
print(f'{sum(res)} of {len(res)} passed'); sys.exit(0 if all(res) else 1)
