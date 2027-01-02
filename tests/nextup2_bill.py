# Next Up 2 (R-451): the page of a bill (nextup2/billpage.js and the files it is made of). First as the practice copy shows it, then what each press sends to the stand-in database: the same table or function and the same fields as v6.
#   python3 tests/nextup2_bill.py [base] [--only=name,name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, re, json
from playwright.sync_api import sync_playwright
import nextup2_live as L
from nextup2_live import quiet, fresh, lead, hearing, draft, by, after, fake_supa
BASE, ONLY, SHOTS, ok, res = L.BASE, L.ONLY, L.SHOTS, L.ok, L.res
T = {}
def test(f): T[f.__name__] = f; return f
MENU, SAID = '.ln-facts [data-do=u-menu]', "document.querySelector('#undo').innerText.replace(/\\s+/g, ' ')"
RPCS = ('set_bill_mute', 'inbox_mark')
for r in RPCS: fake_supa.RPC.setdefault(r, None)

class Practice:
    def __init__(s, p, at, who='KR', w=1440, h=900):
        s.b = p.chromium.launch(); s.w = w; phone = w < 1000; s.pg = s.b.new_context(viewport={'width': w, 'height': h}, has_touch=phone, is_mobile=phone).new_page(); s.pg.set_default_timeout(30000); s.errs = []
        s.pg.on('pageerror', lambda e: s.errs.append(str(e))); s.pg.on('console', lambda m: s.errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        s.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}{at}'); s.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=60000); s.till("!!document.querySelector('main>.view:not([hidden]) h1')")
    def till(s, x, why=''):
        """waits for what is needed, and says so when it does not come"""
        try: s.pg.wait_for_function(x, timeout=30000); return True
        except Exception: ok(False, f'came: {why or x}', s.text('main')[:300]); return False
    def js(s, x, a=None): return s.pg.evaluate(x, a)
    def text(s, q='#v-bill'): return ' '.join(s.pg.locator(q).first.inner_text().split()) if s.pg.locator(q).count() else ''
    def go(s, n, line=''): s.js("h => window.__nextup.APP.to(h)", f'#bill/{n.replace(" ", "")}' + (f'/{line}' if line else '')); s.till(f"document.querySelector('#v-bill .ln-in') && window.__nextup.APP.at.a === '{n}'" if line and s.w < 1000 else f"document.querySelector('#v-bill h1 .num')?.textContent.trim() === '{n}'", n)
    def menu(s, i): s.rest(); s.pg.locator(f'#v-bill {MENU}').nth(i).click(); s.till("!!document.querySelector('[role=menu] button')", 'a menu'); return s.js("() => [...document.querySelectorAll('[role=menu] button')].map(e => e.innerText.replace(/\\s+/g, ' ').trim())")
    def pick(s, i, w): s.menu(i); s.pg.locator('[role=menu] button', has_text=w).first.click()
    def said(s, w): return s.till(f"document.querySelector('#undo:not([hidden])') && {SAID}.includes({json.dumps(w, ensure_ascii=False)})", f'“{w}”')
    def rest(s): s.pg.wait_for_timeout(450)      # the page takes no press for a moment after a change, so that a double press does not do two things
    def undo(s): s.rest(); s.pg.locator('#undo [data-do=undo]').first.click()
    def wide(s): return s.js("() => document.documentElement.scrollWidth <= innerWidth")
    def small(s, least): return s.js("m => [...document.querySelectorAll('#v-bill button, #v-bill a, #v-bill input, #v-bill textarea, #v-bill select')].filter(e => e.offsetParent && !e.closest('.p-say') && !e.closest('p, dd, li>.billpage-link1') ).map(e => [e.innerText.trim().slice(0, 30), Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < m)", least)
    def shot(s, n):
        if SHOTS: s.pg.screenshot(path=f'{SHOTS}/bill-{n}-{s.w}.png')
    def done(s, tag): ok(not s.errs, f'{tag}: no script error', s.errs[:3]); s.b.close()

@test
def as_drawn(p):
    """the sentence, the job, the six stops, the five lines with their answer, and never too much of it"""
    t = Practice(p, '#bill/HB1523'); s = t.text()
    ok(t.text('#v-bill .ln-say') == 'Senate Transportation hears it tomorrow at 3:00 PM, room 229. Nobody is going yet. I’m going', 'one sentence says where it stands, and who goes', t.text('#v-bill .ln-say'))
    ok(t.text('.billpage-job').startswith('Approve Kevin’s testimony By 11:00 AM today') and 'Read the testimony' in t.text('.billpage-job'), 'the job, until when, and one button', t.text('.billpage-job')); ok(t.pg.locator('.billpage-job svg.pic, .billpage-job .pic').count() == 0, 'and no clock in it')
    ok(t.js(f"() => [...document.querySelectorAll('#v-bill .ln-facts button')].map(e => e.innerText.trim())") == ['We support it', 'Patti leads', 'Follow', 'This bill'], 'what can be changed is four buttons')
    ok(t.js("() => [...document.querySelectorAll('.ln-row b')].map(e => e.innerText.trim())") == ['Testimony', 'Talking points', 'Messages', 'Who decides next', 'To do', 'History and facts'], 'five lines, and a sixth where somebody has a to-do')
    n = t.js("async () => { const { KIT } = await import('/nextup2/kit.js'), M = window.__nextup.M; return M.bills().find(b => b.stage === 'second' && b.position > 0 && !KIT.todosOn(b.number).length).number; }"); t.go(n); ok('To do' not in t.js("() => [...document.querySelectorAll('.ln-row b')].map(e => e.innerText.trim())"), 'and none of it where nobody has one', n); t.go('HB 1523')
    ok(t.pg.locator('.pa-full li').count() == 6 and 'Pass by Mon 30 March' in t.text('.pa-full'), 'six stops, and until when it must be through the one it is at')
    for w, h, words, buttons in ((1440, 900, 165, 22), (1280, 720, 165, 22), (1024, 768, 165, 22)):
        t.pg.set_viewport_size({'width': w, 'height': h}); t.go('HB 2300'); t.till("document.querySelector('.ln-in')"); c = t.js("() => { const l = [...document.querySelectorAll('#v-bill *')].filter(e => e.offsetParent && e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0); return [l.filter(e => !e.children.length || [...e.childNodes].some(x => x.nodeType === 3 && x.data.trim())).filter(e => !e.closest('.sr')).reduce((n, e) => n + [...e.childNodes].filter(x => x.nodeType === 3).map(x => x.data.trim().split(/\\s+/).filter(Boolean).length).reduce((a, b) => a + b, 0), 0), l.filter(e => /^(BUTTON|A)$/.test(e.tagName)).length]; }")
        ok(c[0] <= words and c[1] <= buttons, f'{w}: {c[0]} words and {c[1]} buttons on the first screen', c); ok(t.wide(), f'{w}: nothing sideways'); ok(not t.small(32), f'{w}: every button is 32 high or more', t.small(32)); t.shot(f'drawn-{w}')
    ok('second look' not in s and 'our side' not in s, 'approval and position, as the team says it'); t.done('as drawn')

@test
def phone(p):
    """a phone: the same, each line a page of its own, Follow inside More"""
    for w, h in ((390, 844), (360, 740)):
        t = Practice(p, '#bill/HB1523', w=w, h=h); ok(t.js("() => [...document.querySelectorAll('#v-bill .ln-facts button')].map(e => e.innerText.trim())") == ['Support', 'Patti leads', 'This bill'], f'{w}: three buttons', t.text('#v-bill .ln-facts'))
        ok(t.pg.locator('.pa-bar').is_visible() and 'Senate, pass by Mon 30 March' in t.text('.pa-bar'), f'{w}: the way is one line', t.text('.pa-bar')); ok(t.wide() and not t.small(44), f'{w}: nothing sideways, every button 44 high', t.small(44)); t.shot('phone')
        m = t.menu(2); ok(m[0].startswith('Follow') and len(m) <= 7, f'{w}: Follow stands first in More, seven lines at the most', m); t.pg.keyboard.press('Escape')
        t.pg.locator('.pa-bar').click(); t.till("document.querySelector('.facts-way')", 'the way in a panel'); ok('Senate Transportation' in t.text('#leaf'), f'{w}: a press tells each stop'); t.pg.keyboard.press('Escape')
        for k in ('testimony', 'points', 'messages', 'decides', 'facts'): t.go('HB 1523', k); ok(t.wide() and not t.small(44), f'{w} {k}: fits', t.small(44)); t.shot(k)
        t.done(f'phone {w}')

@test
def through_the_list(p):
    """bills-40, bill-16: Previous and Next walk the whole list one came from; the line stays open, words stay typed, Back goes to the list"""
    t = Practice(p, '#bills?who=all&hearing=have'); keys = t.js("() => [...document.querySelectorAll('.li-r')].map(e => e.dataset.key)"); t.pg.locator('.li-r a').first.click(); t.till("document.querySelector('.li-page')", 'the bill beside the list'); t.pg.locator('.li-page').click(); t.till("document.querySelector('.billpage-way')", 'the way through the list')
    ok(t.text('.billpage-way').startswith(f'1 of {len(keys)}') and 'Previous' not in t.text('.billpage-way') and t.pg.locator('.billpage-way button').count() == 1, 'the first has no Previous', t.text('.billpage-way'))
    t.pg.locator('.ln-row', has_text='Messages').click(); t.pg.locator('#v-bill textarea').first.fill('half a sentence'); n0 = t.js('() => history.length'); t.pg.locator('.billpage-way button', has_text='Next').click(); t.till(f"document.querySelector('#v-bill h1 .num').textContent.trim() === '{keys[1]}'", 'the next bill')
    ok(t.js("() => window.__nextup.APP.at.line") == 'messages' and t.pg.locator('#v-bill textarea').first.input_value() == '' and t.js('() => history.length') == n0, 'the next one, the same line, an empty box, and no step more in the browser'); ok(t.js("() => document.activeElement.dataset.do") == 'billpage-step', 'the focus stays on the buttons')
    t.js("() => document.activeElement.blur()"); t.pg.keyboard.press('['); t.till(f"document.querySelector('#v-bill h1 .num').textContent.trim() === '{keys[0]}'", 'back with ['); ok(t.pg.locator('#v-bill textarea').first.input_value() == 'half a sentence', 'what was typed is still there')
    t.js("() => document.activeElement.blur()")
    for k in keys[1:]: t.pg.keyboard.press(']'); t.till(f"document.querySelector('#v-bill h1 .num').textContent.trim() === '{k}'", k)
    ok('Next' not in t.text('.billpage-way') and f'{len(keys)} of {len(keys)}' in t.text('.billpage-way'), 'the whole list, to its end, where there is no Next', t.text('.billpage-way')); t.pg.keyboard.press(']'); ok(t.text('#v-bill h1').endswith(keys[-1]), 'and ] does nothing there')
    t.pg.go_back(); t.till("document.querySelector('.li-r')", 'the list'); ok('hearing=have' in t.js('() => location.hash'), 'Back goes to the list', t.js('() => location.hash')); t.done('through the list')
    t = Practice(p, '#bill/HB1523'); ok(t.pg.locator('.billpage-way').count() == 0, 'from a link there is no list, and no buttons'); t.done('from a link')

@test
def marks_and_menus(p):
    """bill-21 a mark for what is new; bills-37 mute; bills-41 the link; bill-12 coalitions; bill-14 the stage"""
    t = Practice(p, '#bill/HB1523/messages'); ok(t.pg.locator('.billmsg').count() == 1 and not t.pg.locator('.billmsg-new').count(), 'Kris, who is not on this bill, reads the messages, and none is New to her (round 2)'); t.done('not written to me')
    t = Practice(p, '#bill/HB1523/testimony', who='PH'); ok(t.pg.locator('.ln-row', has_text='Messages').locator('.ln-n, em, i').count() > 0, 'Patti leads it: a number says how many messages are new', t.text('.ln-list')); t.pg.locator('.ln-row', has_text='Messages').click(); ok(t.pg.locator('.billmsg-new').count() == 3, 'and each new one says New', t.pg.locator('.billmsg-new').count())
    t.pg.locator('.ln-row', has_text='Testimony').click(); t.pg.locator('.ln-row', has_text='Messages').click(); ok(t.pg.locator('.billmsg-new').count() == 3, 'they keep it while I am on this bill'); t.go('HB 2300'); t.go('HB 1523', 'messages'); ok(t.pg.locator('.billmsg-new').count() == 0, 'and are read when I come back'); t.done('new messages')
    t = Practice(p, '#bill/HB1523'); t.pick(-1, 'Mute'); t.till("/can be muted once that hearing is over/.test(document.body.innerText)", 'why it cannot be muted now')
    n = t.js("async () => { const { riskOf } = await import('/staff6/model.js'), M = window.__nextup.M; return M.bills().find(b => riskOf(b.raw) && !M.hearingsOf(b.number).length && b.stage !== 'stopped')?.number; }"); ok(n, 'a bill whose deadline is near', n); t.go(n or 'SB 2695'); t.pick(-1, 'Mute'); t.till("document.querySelector('#leaf') && /Mute it anyway/.test(document.querySelector('#leaf').innerText)", 'with a deadline near it asks first'); t.pg.locator('#leaf [type=submit]').click(); t.said('is muted for you'); ok('Unmute' in ' '.join(t.menu(-1)), 'then More says Unmute'); t.pg.keyboard.press('Escape'); t.undo()
    t.go('HB 2300'); t.pick(2, 'Coalitions'); t.till("document.querySelector('.billmenu-tick')", 'the coalitions'); x = t.pg.locator('.billmenu-tick', has_text='Farm to School'); x.click(); t.till("[...document.querySelectorAll('.billmenu-tick')].find(e => /Farm to School/.test(e.innerText)).getAttribute('aria-checked') === 'true'", 'ticked'); ok(t.pg.locator('#leaf').is_visible(), 'the list stays open for the next one'); t.pg.keyboard.press('Escape')
    ok(not any('Correct the stage' in x for x in t.menu(2)), 'only an admin is offered the stage'); t.pg.keyboard.press('Escape'); t.done('marks and menus')
    t = Practice(p, '#bill/HB2300', who='NT'); t.pick(-1, 'Correct the stage'); t.till("document.querySelector('#leaf select')", 'the stages'); ok(t.pg.locator('#leaf select option').first.inner_text() in ('Choose', 'Automatic (what the Capitol says)'), 'Automatic stands first', t.pg.locator('#leaf select option').first.inner_text()); t.done('an admin')

@test
def the_lines(p):
    """bill-3, bill-24, bill-27, bill-35, testimony-28, testimony-30: what stands in each line"""
    t = Practice(p, '#bill/HB1573/facts'); s = t.text('.ln-in'); ok(all(w in s for w in ('Stage', 'Deadline', 'In the Capitol’s words', 'Official title', 'Introduced by', 'Last action', 'Read the bill', 'Versions', 'With changes')), 'the facts of a bill', s[:500])
    ok(t.js("() => [...document.querySelectorAll('.ln-in a[href^=http]')].every(a => a.target === '_blank' && /capitol\\.hawaii\\.gov/.test(a.href))"), 'links go to the Capitol, in a new tab')
    t.go('HB 1573', 'testimony'); s = t.text('.ln-in'); ok('Earlier testimony' in s and 'Newest. Filed ' in s and 'written by' in s and 'Started from our testimony to House Judiciary and Hawaiian Affairs' in s and 'second approval' in s, 'the testimony: where it is, what it began as, and what went in before', s[:400])
    t.go('HB 1573', 'decides'); r = t.pg.locator('.billpage-go').first; name = r.locator('b').first.inner_text().split('\n')[0]; r.click(); t.till("document.querySelector('#leaf .member-part')", 'a member'); s = t.text('#leaf'); ok('Leaning yes' in s and 'A note, for the team' in s and 'Who on our team knows them?' in s, f'a press on {name[:30]} opens what we know of them', s[:300])
    t.pg.locator('#leaf [data-do=stance]', has_text='Leaning yes').click(); t.till("[...document.querySelectorAll('#leaf [data-do=stance]')].some(e => /Leaning yes/.test(e.innerText) && (e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-checked') === 'true'))", 'where they stand, kept'); t.pg.keyboard.press('Escape'); t.till("!/Nobody has asked them yet/.test(document.querySelector('.ln-in').innerText)", 'and the line counts it'); t.done('the lines')

@test
def one_name_for_one_thing(p):
    """a chair who was asked for a hearing is not "not asked yet"; filing opens the same steps as on Next Up; and an issue can be made for a bill"""
    t = Practice(p, '#bill/HB756'); s = t.text('#v-bill'); ok('asked on Tue 10 March, no answer yet' in s and 'nobody has asked them' not in s, 'the line: who asked for a hearing and when, and that there is no answer', s[-600:])
    t.go('HB 756', 'decides'); s = t.text('.ln-in'); ok('Asked for a hearing' in s and 'How they vote is not known yet' in s and 'Not asked yet' in s, 'the chairs: asked, by whom and when; the others not', s[:600])
    t.go('SB 3025'); b = t.pg.locator('#v-bill .bp-move .btn', has_text='File at the Capitol'); ok(b.count() == 1, 'File at the Capitol stands on the bill', t.text('#v-bill .bp-move')); b.click(); t.till("/Mark it filed here/.test(document.querySelector('#leaf').innerText)", 'the steps of filing'); s = t.text('#leaf'); ok('Get the PDF' in s and 'Confirmation link' in s, 'the PDF, our answers and the confirmation link', s[:300]); t.pg.keyboard.press('Escape')
    t.js("() => window.__nextup.APP.leaf('billmenu-issue', 'HB 1523')"); t.till("[...document.querySelectorAll('#leaf button')].some(e => e.innerText === 'New issue')", 'its issue, or a new one'); t.pg.locator('#leaf button', has_text='New issue').click(); t.till("/It goes on the new issue/.test(document.querySelector('#leaf').innerText)", 'a new issue for this bill'); t.done('one name')

@test
def kept(p):
    """what the page did before and still does: position, lead, follow, short name, talking points, tracking, a stop that is passed, a stopped bill, the summary beside a list"""
    t = Practice(p, '#bill/HB1523'); name = t.text('#v-bill h1')
    t.pick(0, 'Strongly support'); t.till("/We strongly support it/.test(document.querySelector('.ln-facts').innerText)", 'the position changes'); t.undo(); t.till("/We support it/.test(document.querySelector('.ln-facts').innerText)", 'and comes back')
    t.rest(); t.pg.locator('.billmenu-follow').click(); t.till("document.querySelector('.billmenu-follow').getAttribute('aria-pressed') === 'true'", 'Following'); t.pg.locator('.billmenu-follow').click(); t.rest(); ok(t.js("() => document.querySelector('.billmenu-follow').getAttribute('aria-pressed')") == 'true', 'a second press at once does not take it back'); t.pg.wait_for_timeout(800); t.pg.locator('.billmenu-follow').click();      # it answers again a second after the first press
    t.till("document.querySelector('.billmenu-follow').getAttribute('aria-pressed') === 'false'", 'not following')
    t.pick(1, 'Lead it'); t.till("/You/.test(document.querySelectorAll('.ln-facts button')[1].innerText)", 'I lead it too'); t.undo(); t.till("/Patti leads/.test(document.querySelector('.ln-facts').innerText)", 'Patti alone again')
    t.pick(-1, 'Short name'); t.till("document.querySelector('#leaf input')", 'the short name'); t.pg.locator('#leaf input').first.fill('Cross while it counts down'); t.pg.locator('#leaf [type=submit]').click(); t.till("/short name|Cross while it counts down/.test(document.body.innerText)", 'kept, or waiting for an admin')
    t.go('HB 2300', 'points'); a = t.text('.ln-in'); ok('Copy all' in a and 'Add a point' in a, 'talking points: copy all, add one', a[:200]); t.pg.locator('.pa-full button').first.click(); t.till("document.querySelector('#leaf .facts-way')", 'a passed stop says what the committee did'); ok('Passed on' in t.text('#leaf'), 'with its day', t.text('#leaf')[:200]); t.pg.keyboard.press('Escape')
    t.js("() => window.__nextup.APP.verbs.tellteam('HB 2300')"); t.till("document.activeElement?.dataset.draft === 'say:HB 2300'", 'word for the team opens Messages with the cursor in the box')
    b = t.js("async () => (await import('/nextup2/billpage.js')).beside('HB 1523')"); b1 = re.sub('<[^>]+>', '', b); ok(all(w in b1 for w in ('Testimony', 'Lead', 'Position', 'tomorrow at 3:00 PM')) and '<button' not in b, 'the same in short for the panel beside a list', b[:300])
    n = t.js("() => window.__nextup.M.bills().find(b => b.stage === 'stopped' && b.leads.length).number"); t.go(n); ok('It stopped' in t.text('.ln-say') and not t.pg.locator('.billpage-job').count() and 'Who decides next' not in t.text('.ln-list'), 'a stopped bill says so, with no job and nobody to ask', t.text()[:200]); ok(t.pg.locator(f'#v-bill {MENU}').count() == 1, 'and only More')
    t.js("() => window.__nextup.APP.to('#bill/HB9999')"); t.till("/There is no|Looking for it/.test(document.querySelector('#v-bill').innerText)", 'a number that is not there'); ok(bool(name), 'the name was there'); t.done('kept')

# ---------- what is sent ----------
def P(p, setup, line='', email='nate@example.test', **k):
    t = L.Page(p, setup=setup, email=email, march=True, **k); t.pg.set_default_timeout(20000); b = t.x[0] if isinstance(t.x, tuple) else t.x; t.n = key(b); t.pg.evaluate("h => window.__nextup.APP.to(h)", f'#bill/{t.n.replace(" ", "")}' + (f'/{line}' if line else '')); t.pg.wait_for_function("n => document.querySelector('#v-bill h1 .num')?.textContent.trim() === n", arg=t.n); return t
key = lambda b: re.sub(r'(?<=[A-Z])(?=\d)', ' ', b['bill_number'].replace(' ', ''))
def till(t, f, why):
    """waits until a write has come"""
    for _ in range(80):
        if f(): return True
        t.pg.wait_for_timeout(100)
    ok(False, f'came: {why}', t.text('body')[:300]); return False
def menu(t, w):
    """opens More and presses a line of it; right after a save the page takes no press for a moment, so on a slow machine it is pressed again"""
    for _ in range(4):
        t.pg.wait_for_timeout(450)
        if not t.pg.locator('[role=menu] button').count(): t.pg.locator(f'#v-bill {MENU}').last.click()
        try: t.pg.wait_for_selector('[role=menu] button', timeout=3000); break
        except Exception: pass
    t.pg.locator('[role=menu] button', has_text=w).first.click()
def rpc(t, name): return [r['body'] for r in t.rec.rpcs if r['path'].endswith('/' + name)]
def undo(t): t.pg.wait_for_timeout(450); t.pg.locator('#undo [data-do=undo]').first.click()
def plain_bill(rec): quiet(rec); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); rec.data['hearings'][:] = [h for h in rec.data['hearings'] if h['bill_id'] != b['id'] or h['scheduled_at'] < after()]; return b
W = lambda t, table, m=None: t.rec.writes_to(table, m)

@test
def sends_menus(p):
    """mute, coalition, stage: what v6 sends, and Undo sends the opposite"""
    t = P(p, plain_bill); b = t.x; menu(t, 'Mute'); t.pg.wait_for_timeout(500)
    if t.pg.locator('#leaf [type=submit]').count(): t.pg.locator('#leaf [type=submit]').click()
    till(t, lambda: rpc(t, 'set_bill_mute'), 'mute'); ok(rpc(t, 'set_bill_mute') == [{'p_bill': b['id'], 'p_muted': True}], 'mute: set_bill_mute', rpc(t, 'set_bill_mute')); undo(t); till(t, lambda: len(rpc(t, 'set_bill_mute')) == 2, 'unmute'); ok(rpc(t, 'set_bill_mute')[-1] == {'p_bill': b['id'], 'p_muted': False}, 'its Undo: the opposite')
    menu(t, 'Coalitions'); x = t.pg.locator('.billmenu-tick[aria-checked=false]').first; x.click(); till(t, lambda: W(t, 'bill_campaigns', 'POST'), 'the coalition'); w = W(t, 'bill_campaigns', 'POST')[0]['body']; w = w[0] if isinstance(w, list) else w; ok(set(w) == {'bill_id', 'campaign_id'} and w['bill_id'] == b['id'], 'a coalition: bill_campaigns', w); undo(t); till(t, lambda: W(t, 'bill_campaigns', 'DELETE'), 'and out again'); d = W(t, 'bill_campaigns', 'DELETE')[0]['query']; ok(d.get('bill_id') == f"eq.{b['id']}" and d.get('campaign_id') == f"eq.{w['campaign_id']}", 'its Undo takes that one out', d)
    t.pg.wait_for_timeout(400); t.pg.route('**/rest/v1/bill_campaigns*', lambda r: r.fulfill(status=500, content_type='application/json', body='{"message":"no answer"}')); n = t.pg.locator('.billmenu-tick[aria-checked=true]').count(); t.pg.locator('.billmenu-tick[aria-checked=false]').first.click(); t.pg.wait_for_timeout(1500); ok(t.pg.locator('.billmenu-tick[aria-checked=true]').count() == n, 'refused: the tick is not left standing'); t.pg.keyboard.press('Escape'); t.pg.wait_for_timeout(500)
    menu(t, 'Correct the stage'); v = t.pg.locator('#leaf select option').nth(3).get_attribute('value'); t.pg.locator('#leaf select').select_option(v); t.pg.locator('#leaf [type=submit]').click(); till(t, lambda: W(t, 'bills', 'PATCH'), 'the stage'); w = W(t, 'bills', 'PATCH')[-1]; ok(w['body'] == {'stage_override': v} and w['query'].get('id') == f"eq.{b['id']}", 'the stage: stage_override, never stage', w); undo(t); till(t, lambda: len(W(t, 'bills', 'PATCH')) == 2, 'the stage back'); ok(W(t, 'bills', 'PATCH')[-1]['body'] == {'stage_override': None}, 'its Undo: Automatic'); t.done('menus', allow=('500', 'Failed to load'))

@test
def sends_issue(p):
    """issues-16: on a second issue, and off it"""
    t = P(p, plain_bill); b = t.x; menu(t, 'Issue'); f = t.pg.locator('#leaf form'); f.locator('select').first.select_option(index=1)
    if t.pg.locator('#leaf', has_text='Keep it on both').count(): t.pg.locator('#leaf button', has_text='Keep it on both').click()
    f.locator('[type=submit]').click(); till(t, lambda: W(t, 'bill_issues', 'POST'), 'the issue'); w = W(t, 'bill_issues', 'POST')[0]['body']; w = w[0] if isinstance(w, list) else w; ok(set(w) == {'bill_id', 'issue_id', 'added_via'} and w['added_via'] == 'staff' and w['bill_id'] == b['id'], 'an issue: bill_issues, added_via staff', w); ok(not W(t, 'bill_issues', 'DELETE'), 'and it stays on the first')
    undo(t); till(t, lambda: W(t, 'bill_issues', 'DELETE'), 'off again'); d = W(t, 'bill_issues', 'DELETE')[0]['query']; ok(d.get('issue_id') == f"eq.{w['issue_id']}" and d.get('bill_id') == f"eq.{b['id']}", 'its Undo takes that one off', d); t.done('issue')

@test
def sends_messages(p):
    """bill-21, bill-18, bill-20, bill-22"""
    def setup(rec): b = plain_bill(rec); rec.data['bill_messages'] = [{'id': 'm1', 'bill_id': b['id'], 'advocate_id': by(rec, 'KV')['id'], 'body': 'A question about this', 'created_at': after(hours=-2), 'deleted_at': None}, {'id': 'm2', 'bill_id': b['id'], 'advocate_id': rec.me['id'], 'body': 'My own word', 'created_at': after(hours=-3), 'deleted_at': None}]; rec.data['bill_message_reads'] = []; return b
    t = P(p, setup, 'messages'); b = t.x; till(t, lambda: W(t, 'bill_message_reads'), 'that it is read'); w = W(t, 'bill_message_reads')[0]['body']; w = w[0] if isinstance(w, list) else w; ok(set(w) == {'advocate_id', 'bill_id', 'seen_at'} and w['advocate_id'] == t.rec.me['id'] and w['bill_id'] == b['id'], 'opened: bill_message_reads', w); t.pg.wait_for_timeout(600); ok(len(W(t, 'bill_message_reads')) == 1, 'once'); ok(t.pg.locator('.billmsg-new').count() == 1, 'and the mark stands while I look', t.pg.locator('.billmsg-new').count())
    t.press('.billmsg li:not(.own) [data-do=billmessages-open]', 400); t.press('[data-do=billmessages-reply]', 400); v = t.pg.locator('#v-bill textarea').first.input_value(); ok(v.startswith('@Kevin'), 'Reply puts the name in front', v); t.pg.locator('#v-bill textarea').first.fill('@Kevin yes'); t.press('#v-bill [data-do=tell]'); till(t, lambda: W(t, 'bill_messages', 'POST'), 'the reply'); w = W(t, 'bill_messages', 'POST')[0]['body']; w = w[0] if isinstance(w, list) else w; ok(w['bill_id'] == b['id'] and w['body'] == '@Kevin yes', 'a reply: bill_messages', w)
    t.press('.billmsg li.own [data-do=billmessages-open]', 400); t.press('[data-do=billmessages-sure]', 400); ok(not W(t, 'bill_messages', 'PATCH'), 'taking back asks first'); t.press('[data-do=billmessages-back]'); till(t, lambda: W(t, 'bill_messages', 'PATCH'), 'taken back'); w = W(t, 'bill_messages', 'PATCH')[0]; ok(set(w['body']) == {'deleted_at'}, 'taken back: deleted_at', w)
    t.press('#v-bill [data-do=leaf][data-a=pinned]', 500); t.pg.locator('#leaf textarea').first.fill('Ask the chair first'); t.pg.locator('#leaf [type=submit]').click(); till(t, lambda: W(t, 'bills', 'PATCH'), 'the pinned note'); ok(W(t, 'bills', 'PATCH')[0]['body'] == {'internal_notes': 'Ask the chair first'}, 'a pinned note: internal_notes', W(t, 'bills', 'PATCH')[0]['body']); t.pg.wait_for_timeout(700)
    t.press('#v-bill [data-do=leaf][data-a=wrote]', 500); t.pg.locator('#leaf button', has_text='About testimony').click(); t.pg.locator('#leaf textarea').first.fill('We spoke with the clerk'); t.pg.locator('#leaf [type=submit]').click(); till(t, lambda: W(t, 'activity_log', 'POST'), 'what happened'); w = W(t, 'activity_log', 'POST')[0]['body']; w = w[0] if isinstance(w, list) else w; ok(w['bill_id'] == b['id'] and w['advocate_id'] == t.rec.me['id'] and set(w) == {'bill_id', 'advocate_id', 'type', 'title', 'details', 'occurred_at'}, 'written down: activity_log', w); undo(t); till(t, lambda: W(t, 'activity_log', 'DELETE'), 'and gone again'); ok('id' in W(t, 'activity_log', 'DELETE')[0]['query'], 'its Undo takes that row by its id'); t.done('messages')

@test
def sends_filed(p):
    """bill-32: the Capitol's confirmation link goes along when the testimony is marked as filed"""
    def setup(rec): quiet(rec); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b); return b, draft(rec, b, h, 'approved', submitted_by=rec.me['id'], approved_by=by(rec, 'KR')['id'])
    t = P(p, setup); b, d = t.x; t.press('.billpage-job [data-do=billtestimony-link]', 400); i = t.pg.locator('.billpage-job input').first; i.fill('capitol'); t.press('.billpage-job [data-do=billtestimony-filed]', 700); ok(not rpc(t, 'testimony_transition'), 'what is no link is not sent'); i = t.pg.locator('.billpage-job input').first; i.fill('https://www.capitol.hawaii.gov/x/1.pdf'); t.press('.billpage-job [data-do=billtestimony-filed]'); till(t, lambda: rpc(t, 'testimony_transition'), 'filed'); w = rpc(t, 'testimony_transition')[0]
    ok(w == {'p_draft': d['id'], 'p_action': 'file', 'p_note': None, 'p_url': 'https://www.capitol.hawaii.gov/x/1.pdf'}, 'filed: testimony_transition with p_url', w); undo(t); till(t, lambda: len(rpc(t, 'testimony_transition')) == 2, 'not filed'); ok(rpc(t, 'testimony_transition')[-1]['p_action'] == 'unfile', 'its Undo steps back'); t.done('filed')

@test
def sends_member(p):
    """bill-27: where a member stands, a note, and who knows them"""
    def setup(rec): b = plain_bill(rec); b.update(current_committee='HLT', chamber='house', stage='committee'); return b
    t = P(p, setup, 'decides'); t.press('#v-bill .billpage-go', 600); t.press('#leaf [data-do=stance]', 900); w = W(t, 'legislator_stances'); ok(len(w) == 1, 'where they stand: legislator_stances', [x['body'] for x in w]); body = w[0]['body']; body = body[0] if isinstance(body, list) else body; ok({'bill_id', 'legislator_id', 'stance'} <= set(body), 'for this bill and this member', body)
    t.pg.locator('#leaf input[type=text], #leaf .u-form input').first.fill('Asked for the numbers'); t.pg.locator('#leaf .u-form [type=submit]').click(); till(t, lambda: len(W(t, 'legislator_stances')) == 2, 'the note'); body = W(t, 'legislator_stances')[-1]['body']; body = body[0] if isinstance(body, list) else body; ok(body.get('note') == 'Asked for the numbers', 'the note goes with it', body); t.done('member')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if ONLY and k not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', str(e)[:600])
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
