# Next Up 2, the frame (R-451, SHAPE.md): every address opens the right place, with the right title and its word marked; what admins see and others do not; the keys; the phone; Back.
# And the shared pieces on a page of their own: a panel, a menu, a form, a save with its Undo. The live code path against tests/fake_supa.py, and the practice copy.
#   python3 tests/nextup2_frame.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import nextup2_live as L
from nextup2_live import Page, ok, quiet, fresh, lead, plain, by, say, BASE, SHOTS
T = {}
def test(f): T[f.__name__] = f; return f
NOW = """() => { const v = document.querySelector('main>.view:not([hidden])'), on = s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => e.dataset.of || e.dataset.a || e.id);
  return { title: document.title, v: window.__nextup.APP.at.v, a: window.__nextup.APP.at.a, line: window.__nextup.APP.at.line, q: window.__nextup.APP.at.q, id: v && v.id, said: v ? v.innerText.replace(/\\s+/g, ' ').trim() : '', on: on('header>nav>[aria-current]'), top: on('.u-tops [aria-current]'), name: on('#me[aria-current]').length, leaf: !document.querySelector('#leaf').hidden, hash: location.hash, shown: document.querySelectorAll('main>.view:not([hidden])').length }; }"""
at = lambda t: t.pg.evaluate(NOW)
def go(t, h, ms=450): t.pg.evaluate("h => { window.__nextup.APP.close(true); location.hash = h; }", h); t.pg.wait_for_timeout(ms); return at(t)
WIDER = "() => { const o = []; if (document.documentElement.scrollWidth > innerWidth) o.push('page'); document.querySelectorAll('main>.view:not([hidden]) *, #tops *, header *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('svg, .sr, .u-tops')) o.push((e.className || e.tagName) + ' ' + (e.textContent || '').trim().slice(0, 30)); }); return o.slice(0, 4); }"
# words whose press reaches further than themselves (a cover over the whole row, room around a word) carry it in ::before or ::after
SMALL = "m => [...document.querySelectorAll('main>.view:not([hidden]) :is(button, a), #tops :is(button, a), header :is(button, a)')].filter(e => e.getClientRects().length && !e.closest('.sr') && !['::before', '::after'].some(x => getComputedStyle(e, x).position === 'absolute') && e.getBoundingClientRect().height < m - .5).map(e => Math.round(e.getBoundingClientRect().height) + ' ' + e.textContent.trim().slice(0, 30)).slice(0, 6)"

# address: page, the marked place, the word on top, the title without ", HIPHI", some of its words
PLACES = [('#next-up', 'next-up', 'next-up', '', 'Next Up 2', ''), ('#next-up/all', 'next-up/all', 'next-up', '', 'All with you', ''), ('#picture', 'picture', 'picture', '', 'Big Picture', 'With you'), ('#picture?who=all', 'picture', 'picture', '', 'Big Picture', 'Who has what'),
  ('#picture/team', 'picture/team', 'picture', '', 'The team’s day', 'Hearings today'), ('#picture/yours', 'picture/yours', 'picture', '', 'Your bills', ''), ('#week', 'week', 'week', 'week', 'Week', ''), ('#ahead', 'ahead', 'week', 'ahead', 'Ahead', ''),
  ('#bills', 'bills', 'bills', 'bills', 'Bills', ''), ('#bills/issues', 'bills/issues', 'bills', 'bills/issues', 'Issues', 'Issues'), ('#bills/testimony', 'bills/testimony', 'bills', 'bills/testimony', 'Testimony', ''), ('#bills/new', 'bills/new', 'bills', 'bills/new', 'New to sort', 'New to sort'),
  ('#people', 'legislators', 'people', 'legislators', 'Legislators', 'legislators'), ('#legislators', 'legislators', 'people', 'legislators', 'Legislators', 'legislators'), ('#committees', 'committees', 'people', 'committees', 'Committees', ''), ('#team', 'team', 'people', 'team', 'Team', 'Kevin'),
  ('#coalitions', 'coalitions', 'people', 'coalitions', 'Coalitions', 'Community Health Workers'), ('#supporters', 'supporters', 'people', 'supporters', 'Supporters', 'to follow up with'),
  ('#me/messages', 'me/messages', None, '', 'Messages', 'Messages'), ('#me/alerts', 'me/alerts', None, '', 'Alerts', 'Slack'), ('#me/help', 'me/help', None, '', 'Help and keys', 'Keys'), ('#me', 'me', None, '', None, 'Alerts'),
  ('#setup', 'setup', None, '', 'Setup', 'Only admins see this'), ('#setup/session', 'setup', None, '', 'Session, Setup', 'Bills loaded'), ('#setup/team', 'setup', None, '', 'Team accounts, Setup', 'Kevin'), ('#setup/yes', 'setup', None, '', 'Waiting for your yes, Setup', 'Waiting for your yes'),
  ('#setup/records', 'setup', None, '', 'Issues and coalitions, Setup', 'Coalitions'), ('#setup/connect', 'setup', None, '', 'Alerts and connections, Setup', 'Google Calendar'), ('#setup/data', 'setup', None, '', 'Personal data, Setup', 'Forgetting a person')]
THINGS = [('#bill/HB1523', 'bill', 'bills', 'HB 1523'), ('#bill/HB1523/testimony', 'bill', 'bills', 'Testimony, HB 1523'), ('#bill/hb%201523', 'bill', 'bills', 'HB 1523'), ('#committee/HLT', 'committee', 'people', None), ('#committee/hlt', 'committee', 'people', None), ('#coalition/chw', 'coalition', 'people', 'Community Health Workers'), ('#teammate/kv', 'teammate', 'people', 'Kevin')]
OLDER = [('#next-up-all', 'next-up/all'), ('#bills-testimony', 'bills/testimony'), ('#setup-team', 'setup'), ('#bill-HB1523', 'bill'), ('#bill=HB1523', 'bill'), ('#calendar=2026-03', 'week'), ('#/bill/HB1523', 'bill'), ('#/bills', 'bills'), ('#/issues', 'bills/issues'), ('#/testimony', 'bills/testimony'), ('#/calendar', 'week'),
  ('#/hearings', 'week'), ('#/legislators', 'legislators'), ('#/lawmakers', 'legislators'), ('#/committees', 'committees'), ('#/committee/HLT', 'committee'), ('#/anything', 'next-up'), ('#', 'next-up')]

@test
def addresses(p):
    t = Page(p, march=True)
    for h, v, of, top, title, words in PLACES:
        s = go(t, h); ok(s['v'] == v and s['shown'] == 1 and not s['leaf'] and len(s['said']) > 20 and words in s['said'], f'address {h} opens {v}', s); ok(title is None or s['title'] == f'{title}, HIPHI', f'address {h}: the window says so', s['title'])
        ok(s['on'] == ([of] if of else []) and s['top'] == ([top] if top else []) and s['name'] == (0 if of else 1), f'address {h}: its word is marked', [s['on'], s['top'], s['name']]); ok(h == '#people' or s['hash'] == h, f'address {h} stays as it is', s['hash'])
    for h, v, of, title in THINGS: s = go(t, h); ok(s['v'] == v and s['on'] == [of] and len(s['said']) > 20 and (not title or s['title'] == f'{title}, HIPHI'), f'address {h} opens {v}', s)
    for h, v in OLDER: go(t, '#committees'); s = go(t, h); ok(s['v'] == v, f'an older address, {h}, opens {v}', [s['v'], s['said'][:80]])
    l = t.pg.evaluate("() => { const M = window.__nextup.M, i = M.issueNames().find(n => M.billsOn(n).length), h = M.hearings()[0], x = M.legs()[0]; return [M.slug(i), i, h.id, M.slug(x.name.replace(/^\\S+ /, '')), x.name]; }")
    s = go(t, f'#issue/{l[0]}'); ok(s['v'] == 'issue' and s['title'] == f'{l[1]}, HIPHI', 'an issue has its address', s); s = go(t, f'#hearing/{l[2]}'); ok(s['v'] == 'hearing' and s['on'] == ['week'] and len(s['said']) > 40, 'a hearing has its address', s); s = go(t, f'#/hearing/{l[2]}'); ok(s['v'] == 'hearing', 'and its older one', s['v'])
    s = go(t, f'#legislator/{l[3]}'); ok(s['v'] == 'legislator' and l[4] in s['said'], 'a legislator has an address', s)
    for h in ('#nowhere', '#setup/nothing', '#bill/HB99999', '#bill/lunch', '#issue/none-such', '#committee/XYZ', '#coalition/none-such', '#teammate/zz'): s = go(t, h); ok(s['shown'] == 1 and (s['v'] == 'lost' and s['title'] == 'Not found, HIPHI' or s['v'] == 'bill') and len(s['said']) > 15, f'{h}: it says there is nothing', s)
    for h, w in (('#public', 'positions'), ('#started', 'starts')): t.pg.evaluate("h => { window.__nextup.APP.close(true); location.hash = h; }", h); t.pg.wait_for_timeout(700); x = t.pg.evaluate("window.__nextup.APP.under.find(x => x.at === location.hash.slice(1) || true) && window.__nextup.APP.under.filter(x => x.on()).map(x => x.id)"); ok((t.pg.evaluate('window.__nextup.APP.leafId') == w) == (w in x), f'{h} opens its panel over Next Up where it is switched on', [x, t.pg.evaluate('window.__nextup.APP.leafId')])
    t.done('addresses')

@test
def written(p):
    """an address read and written again is the same, so that a copied link opens what was copied"""
    t = Page(p, march=True); r = t.pg.evaluate("""async () => { const L = await import('/nextup2/links.js'), l = ['#next-up', '#next-up/all', '#bills?hearing=need', '#bills?at=1&lead=KV,PT&hearing=need', '#bill/HB1523', '#bill/HB1523/testimony', '#setup/team', '#committee/HLT', '#coalition/chw', '#teammate/kv', '#find?q=school%20lunch', '#me/alerts'];
      return l.map(h => [h, L.write(L.read(h))]).filter(([a, b]) => a !== b).concat(['#access_token=x', '#/link/abc', '#type=recovery'].map(h => [h, L.modern(h)]).filter(x => x[1])); }"""); ok(not r, 'written: every address comes back as it was, and sign-in links are left alone', r); t.done('written')

@test
def admins(p):
    def nobody(rec): plain(rec)
    t = Page(p, setup=nobody, march=True); s = go(t, '#setup'); ok(s['v'] == 'lost' and 'Only admins can open Setup' in s['said'] and len(s['said']) < 200, 'not an admin: one plain line instead of Setup', s); s = go(t, '#setup/team'); ok(s['v'] == 'lost', 'not an admin: nor any line of it', s)
    t.press('#me', 600); ok('Setup' not in t.text('#leaf') and 'Alerts' in t.text('#leaf'), 'not an admin: no line for it under the name', t.text('#leaf')[:300]); t.pg.keyboard.press('Escape'); t.pg.wait_for_timeout(400); t.pg.fill('#find input', 'setup'); t.pg.wait_for_timeout(500); ok(not t.pg.locator('#find-list [role=option] .s-t', has_text='Setup').count(), 'not an admin: Find does not offer it', t.text('#find-list')[:200]); t.done('not an admin')
    t = Page(p, march=True); t.press('#me', 600); t.press('#leaf [data-do=go][data-a=setup]', 600); s = at(t); ok(s['v'] == 'setup' and not s['leaf'], 'admin: Setup opens from the name', s); rows = t.pg.eval_on_selector_all('#v-setup .ln-row b', 'l => l.map(b => b.textContent)'); ok(rows == ['Session', 'Team accounts', 'Waiting for your yes', 'Issues and coalitions', 'Alerts and connections', 'Personal data'], 'admin: its six lines', rows); t.shot('setup')
    n = t.pg.evaluate('history.length'); t.press('#v-setup .ln-row >> nth=1', 400); s = at(t); ok(s['line'] == 'team' and s['hash'] == '#setup/team' and t.pg.evaluate('history.length') == n, 'admin: a line opens beside the others, no step', s); ok(t.pg.evaluate("document.activeElement.classList.contains('ln-row')"), 'admin: the focus stays on it'); ok('Add a person' in s['said'], 'admin: the page of that line is there', s['said'][:300]); t.done('admin')
    ok(not t.rec.writes, 'admin: looking saves nothing', t.rec.writes)

@test
def keyboard(p):
    t = Page(p, march=True); pg = t.pg
    for k, v in (('2', 'picture'), ('3', 'week'), ('4', 'bills'), ('5', 'legislators'), ('1', 'next-up')): pg.keyboard.press(k); pg.wait_for_timeout(350); ok(at(t)['v'] == v, f'key {k} opens {v}', at(t)['v'])
    pg.keyboard.press('/'); pg.wait_for_timeout(200); ok(pg.evaluate("document.activeElement.id") == 'find-box', 'key /: the box'); pg.keyboard.type('2'); pg.wait_for_timeout(300); ok(at(t)['v'] == 'next-up', 'keys are silent while somebody types'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.evaluate("document.activeElement.blur()"); pg.keyboard.press('Meta+k'); pg.wait_for_timeout(200); ok(pg.evaluate("document.activeElement.id") == 'find-box', 'Cmd K: the box'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.click('#me'); pg.wait_for_timeout(500); pg.keyboard.press('3'); pg.wait_for_timeout(300); ok(at(t)['leaf'] and at(t)['v'] == 'next-up', 'keys are silent under a panel'); pg.keyboard.press('Escape'); pg.wait_for_timeout(500); ok(not at(t)['leaf'], 'Esc closes it')
    pg.evaluate("window.__nextup.APP.go('bills')"); pg.wait_for_timeout(400); pg.focus('header nav a'); seen = []
    for k in range(12):
        if k: pg.keyboard.press('Tab')
        x = pg.evaluate("() => { const e = document.activeElement; return [e.dataset.of || e.dataset.a || e.id, getComputedStyle(e).outlineStyle]; }"); seen.append(x)
    ok([x[0] for x in seen[:6]] == ['next-up', 'picture', 'week', 'bills', 'people', 'more'] and all(x[1] == 'solid' for x in seen if x[0] != 'find-box'), 'Tab goes through the menu, and one sees where it is', seen); ok(['bills/issues', 'bills/testimony'] == [x[0] for x in seen if str(x[0]).startswith('bills/')][:2], 'and then through the words on top', seen)
    # the person's own switch
    pg.evaluate("async () => { const { S } = await import('/staff6/data.js'); S.me.prefs = { ...(S.me.prefs || {}), keys: 'off' }; document.activeElement.blur(); }"); pg.keyboard.press('3'); pg.wait_for_timeout(300); ok(at(t)['v'] == 'bills', 'keys switched off do nothing', at(t)['v']); t.done('keyboard')

@test
def back(p):
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, march=True); pg = t.pg; tag = f'back {w}'
        go(t, '#bills/issues?who=all'); pg.evaluate("document.querySelector('#v-bills-issues .li-main').scrollTop = 700"); b = pg.locator('#v-bills-issues .li-r .li-go').nth(14); b.scroll_into_view_if_needed(); y = pg.evaluate("document.querySelector('#v-bills-issues .li-main').scrollTop"); a = b.get_attribute('data-a'); b.press('Enter'); pg.wait_for_timeout(500); s = at(t); ok(s['v'] == 'issue', f'{tag}: a row opens its page', s)
        pg.go_back(); pg.wait_for_timeout(500); s = at(t); ok(s['v'] == 'bills/issues' and abs(pg.evaluate("document.querySelector('#v-bills-issues .li-main').scrollTop") - y) < 3 and pg.evaluate("document.activeElement.dataset.a") == a, f'{tag}: Back returns to the same spot and the same row', [s['v'], y, pg.evaluate("document.activeElement.dataset.a"), a])
        pg.go_forward(); pg.wait_for_timeout(500); ok(at(t)['v'] == 'issue', f'{tag}: Forward goes there again', at(t)['v'])
        go(t, '#week'); pg.click(':is(#tops, .view:not([hidden])) .u-tops a[href="#ahead"]'); pg.wait_for_timeout(400); pg.go_back(); pg.wait_for_timeout(400); ok(at(t)['v'] == 'week', f'{tag}: a word on top is a step', at(t)['v'])
        go(t, '#next-up'); pg.click('#me'); pg.wait_for_timeout(500); pg.click('#leaf [data-do=go][data-a="me/alerts"]'); pg.wait_for_timeout(500); ok(at(t)['v'] == 'me/alerts' and not at(t)['leaf'], f'{tag}: a page from a panel', at(t)); pg.click('#v-me-alerts [data-do=pageback]'); pg.wait_for_timeout(500); ok(at(t)['v'] == 'next-up' and not at(t)['leaf'], f'{tag}: and its own way back', at(t))
        # An address opened over a panel: Back is the page under the panel, not one further and out of the app
        go(t, '#bills'); pg.evaluate("() => window.__nextup.APP.leaf('me')"); pg.wait_for_function("() => history.state && history.state.leaf"); pg.evaluate("() => { location.hash = '#week'; }"); pg.wait_for_function("() => window.__nextup.APP.at.v === 'week'"); pg.wait_for_timeout(300)
        pg.go_back(); pg.wait_for_timeout(600); s = at(t) if 'nextup2.html' in pg.url else {'v': pg.url, 'leaf': None}; ok(s['v'] == 'bills' and not s['leaf'], f'{tag}: Back from an address opened over a panel is the page that was there', s); t.done(tag)

@test
def phone(p):
    for w, h in ((390, 844), (360, 740)):
        t = Page(p, w, h, march=True); pg = t.pg; tag = f'phone {w}'
        for v in ['#next-up', '#next-up/all', '#picture', '#week', '#bills/issues', '#bills/new', '#team', '#coalitions', '#coalition/chw', '#supporters', '#committee/HLT', '#teammate/kv', '#find', '#me', '#me/messages', '#me/help', '#setup', '#setup/team', '#setup/connect']:
            s = go(t, v); x = pg.evaluate(WIDER); ok(not x, f'{tag} {v}: nothing hangs out at the side', x); ok(pg.locator('header .logo').is_visible() == (v == '#next-up'), f'{tag} {v}: the header is on the first page only')
            x = pg.evaluate(SMALL, 44) if v not in ('#next-up', '#week') else []; ok(not x, f'{tag} {v}: a thumb’s height', x); t.shot(f'phone-{w}-{v[1:].replace("/", "_")}')
        # More (until 1 Jan 2027 its name was Find): the box on top, the pages of People first before anything is typed, the answers after it, and Back brings them again
        s = go(t, '#next-up'); pg.click('header>nav>[data-of=find]'); pg.wait_for_timeout(400); s = at(t); ok(s['v'] == 'find' and s['on'] == ['find'] and all(x in s['said'] for x in ('Legislators', 'Committees', 'Team', 'Coalitions')), f'{tag}: More lists the pages of People', s); ok(not pg.locator('#find-list').is_visible(), f'{tag}: no answers yet')
        pg.fill('#find input', 'countdown'); pg.wait_for_timeout(700); ok(pg.locator('#find-list [role=option]').count() > 0 and at(t)['hash'] == '#find?q=countdown', f'{tag}: the answers, and the words are in the address', at(t)['hash']); t.shot(f'phone-{w}-found'); pg.locator('#find-list [role=option]').first.click(); pg.wait_for_timeout(600); s = at(t); ok(s['leaf'] or s['v'] in ('bill', 'issue'), f'{tag}: an answer opens', s)
        pg.go_back(); pg.wait_for_timeout(600); s = at(t); ok(s['v'] == 'find' and pg.input_value('#find input') == 'countdown' and pg.locator('#find-list [role=option]').first.is_visible(), f'{tag}: Back brings the answers again', [s['v'], s['hash'], pg.input_value('#find input')])
        pg.click('#find .find-x'); pg.wait_for_timeout(300); ok(pg.input_value('#find input') == '' and not pg.locator('#find-list').is_visible() and at(t)['hash'] == '#find', f'{tag}: the cross empties it', at(t)['hash'])
        pg.click('#v-find [data-a=team]'); pg.wait_for_timeout(500); s = at(t); ok(s['v'] == 'team' and s['on'] == ['find'] and all(x in t.text('#tops') for x in ('Legislators', 'Team', 'Coalitions')), f'{tag}: Team opens, with the words of People on top', [s['v'], t.text('#tops')]); pg.click('header>nav>[data-of=find]'); pg.wait_for_timeout(500); ok(at(t)['v'] == 'find', f'{tag}: and More in the bar is the way back', at(t)['v'])
        # a line of Setup is a page and a step of its own
        go(t, '#setup'); ok(not pg.locator('#v-setup .ln-open').count(), f'{tag}: Setup is its lines'); pg.locator('#v-setup .ln-row').nth(1).click(); pg.wait_for_timeout(500); s = at(t); ok(s['line'] == 'team' and pg.locator('#v-setup .ln-alone h1').inner_text() == 'Team accounts', f'{tag}: a line is a page', s); pg.go_back(); pg.wait_for_timeout(500); ok(at(t)['line'] is None and pg.locator('#v-setup .ln-row').count() == 6, f'{tag}: Back returns to the lines', at(t)); t.done(tag)

@test
def windows(p):
    for w, h in ((1440, 900), (1280, 720), (1024, 768)):
        t = Page(p, w, h, march=True); pg = t.pg; tag = f'window {w}'
        for v in ['#next-up', '#next-up/all', '#picture', '#bills', '#bills/issues', '#legislators', '#coalitions', '#me', '#me/help', '#setup', '#setup/yes', '#find']:
            go(t, v); x = pg.evaluate(WIDER); ok(not x, f'{tag} {v}: nothing hangs out at the side', x); t.shot(f'laptop-{w}-{v[1:].replace("/", "_")}')
        go(t, '#setup'); l = pg.evaluate("() => ['header .logo', '#v-setup h1', '#v-setup .ln-row b'].map(s => Math.round(document.querySelector(s).getBoundingClientRect().left))"); ok(max(l) - min(l) <= 3, f'{tag}: the page begins where the header begins', l); t.done(tag)

# ---------- the shared pieces, on a page made for the test ----------
MAKE = """async () => { const U = await import('/nextup2/ui.js'), D = await import('/nextup2/data2.js'), { APP } = await import('/nextup2/app.js'); window.T = { U, D, saved: null, value: { a: 1, of: ['x'] }, fails: false };
  APP.verbs['t-hit'] = x => { window.T.hit = x; }; APP.saves('t-hit');
  APP.page('team', { of: 'people', name: () => 'Team', top: 'Team', draw: () => `<h1 class="d">T</h1>${U.menu('t', 'More', () => [{ say: 'Take it away', press: ['t-hit', 'away'], away: true }, { say: 'Colours', now: 'Sea', press: ['t-hit', 'colours'] }, { say: 'Correct the stage', press: ['t-hit', 'stage'], admin: true }])}<button type="button" data-do="leaf" data-a="t-panel">Open</button>${U.empty('Nothing here.', 'See all', ['t-hit', 'all'])}` });
  U.panel('t-panel', () => ({ title: 'A <talk>', sub: 'With & without', html: U.form('t', { ask: [{ key: 'who', label: 'Who', kind: 'one', options: [['a', 'Ann'], ['b', 'Ben']], must: true }, { key: 'of', label: 'About', kind: 'many', options: [['x', 'X'], ['y', 'Y']] }, { key: 'what', label: 'What was said', kind: 'long', must: true }], send: v => v.who ? `Save for ${v.who === 'a' ? 'Ann' : 'Ben'}` : 'Save',
    save: v => { window.T.saved = v; if (window.T.fails) throw new Error('no'); return D.save({ on: 't:1', say: 'The talk is saved', first: window.T.value, read: async () => window.T.value, write: async x => { window.T.value = x; }, change: o => { o.b = v.what; } }); }, then: () => APP.close() }) }));
  APP.go('team'); }"""

@test
def pieces(p):
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, march=True); pg = t.pg; tag = f'pieces {w}'; pg.evaluate(MAKE); pg.wait_for_timeout(500)
        pg.click('#v-team [data-do=u-menu]'); pg.wait_for_timeout(200); l = pg.eval_on_selector_all('#u-menu [role=menuitem]', 'l => l.map(b => b.innerText.replace(/\\s+/g, " ").trim())'); ok(l == ['Colours Sea', 'Correct the stage admin', 'Take it away'], f'{tag}: the menu, what takes away comes last', l); t.shot(f'menu-{w}')
        inside = pg.evaluate("() => { const r = document.querySelector('#u-menu').getBoundingClientRect(); return [r.left >= 0, r.right <= innerWidth + .5, r.top >= 0, r.bottom <= innerHeight + .5]; }"); ok(all(inside), f'{tag}: wholly on the screen', inside); pg.keyboard.press('Escape'); pg.wait_for_timeout(150); ok(not pg.locator('#u-menu').is_visible() and pg.evaluate("document.activeElement.dataset.do") == 'u-menu', f'{tag}: Esc closes it, the focus is on its button')
        pg.focus('#v-team [data-do=u-menu]'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200); pg.keyboard.press('ArrowDown'); pg.wait_for_timeout(100); pg.keyboard.press('Enter'); pg.wait_for_timeout(300); ok(pg.evaluate('window.T.hit') == 'stage' and not pg.locator('#u-menu').is_visible(), f'{tag}: arrows and Enter choose', pg.evaluate('window.T.hit'))
        pg.click('#v-team [data-do=u-menu]'); pg.wait_for_timeout(200); pg.mouse.click(w / 2, 60 if w < 1000 else h - 60); pg.wait_for_timeout(200); ok(not pg.locator('#u-menu').is_visible(), f'{tag}: a press beside it closes it')
        pg.click('#v-team [data-a=t-panel]'); pg.wait_for_timeout(500); ok('A <talk>' in t.text('#leaf') and 'With & without' in t.text('#leaf'), f'{tag}: the panel, its words as they are', t.text('#leaf')[:120]); t.shot(f'form-{w}')
        pg.click('#leaf .u-send'); pg.wait_for_timeout(300); ok('Choose one first' in t.text('#leaf') and pg.evaluate('window.T.saved') is None, f'{tag}: what is missing is said beside it, nothing is saved', t.text('#leaf')[:200])
        pg.click('#leaf .u-chip:has-text("Ben")'); pg.click('#leaf .u-chip:has-text("Y")'); pg.fill('#leaf textarea', 'She will hear it'); ok('Save for Ben' in t.text('#leaf .u-send'), f'{tag}: the button says what it will do', t.text('#leaf .u-send'))
        pg.click('#leaf [data-do=close]'); pg.wait_for_timeout(500); pg.click('#v-team [data-a=t-panel]'); pg.wait_for_timeout(500); ok(pg.input_value('#leaf textarea') == 'She will hear it' and pg.locator('#leaf .u-chip[aria-pressed=true]').count() == 2, f'{tag}: closed and opened again, what was typed is there')
        pg.evaluate('window.T.fails = true'); pg.click('#leaf .u-send'); pg.wait_for_timeout(700); ok(pg.input_value('#leaf textarea') == 'She will hear it' and pg.locator('#undo').is_visible(), f'{tag}: a failed save says so and keeps the words', t.said()); pg.evaluate('window.T.fails = false'); pg.wait_for_timeout(400)
        pg.click('#leaf .u-send'); pg.wait_for_timeout(900); ok(pg.evaluate('window.T.saved') == {'who': 'b', 'of': ['y'], 'what': 'She will hear it'}, f'{tag}: exactly what was chosen is saved', pg.evaluate('window.T.saved')); ok(pg.evaluate('window.T.value') == {'a': 1, 'of': ['x'], 'b': 'She will hear it'} and 'The talk is saved' in t.said(), f'{tag}: only its own part of the value changes', [pg.evaluate('window.T.value'), t.said()])
        pg.click('#undo [data-do=undo]'); pg.wait_for_timeout(700); ok(pg.evaluate('window.T.value') == {'a': 1, 'of': ['x']}, f'{tag}: Undo puts it back', pg.evaluate('window.T.value')); t.done(tag, allow=('no',))

@test
def saves(p):
    """data2.js: read again before it is changed, an Undo that never wipes out somebody else's change, and many with one Undo"""
    t = Page(p, march=True); pg = t.pg; r = pg.evaluate("""async () => { const D = await import('/nextup2/data2.js'), U = await import('/nextup2/ui.js'), out = {}; let v = { n: 1 }; const one = change => D.save({ on: 'x', say: 'x', first: null, read: async () => v, write: async x => { v = x; }, change });
      let e = await one(o => { o.n = 2; }); v = { ...v, other: 'theirs' }; try { await e.back(); out.wiped = v; } catch (x) { out.stopped = [x.plain, x.message, v]; }
      out.same = await one(o => o); v = { b: 1, a: { d: 1, c: 2 } }; e = await one(o => { o.b = 2; }); v = { a: { c: 2, d: 1 }, b: 2 }; await e.back(); out.order = v;
      const log = [], put = x => { if (x === 3) throw Object.assign(new Error('That bill has a lead already.'), { plain: true }); log.push(x); return { on: 'l' + x, say: '', back: async () => { log.push(-x); } }; };
      const m = await U.many(n => `Lead is Patti on ${n} bills`, [1, 2, 3, 4], put); out.many = [m.say]; await m.back(); out.log = log; const all = await U.many(n => `Lead is Patti on ${n} bills`, [1, 2], put); out.many.push(all.say); return out; }""")
    ok(r.get('stopped') and r['stopped'][0] and r['stopped'][2] == {'n': 2, 'other': 'theirs'}, 'saves: somebody changed it since, so Undo takes nothing back and says so', r); ok(r['same'] is None, 'saves: no change, nothing to undo', r['same']); ok(r['order'] == {'b': 1, 'a': {'d': 1, 'c': 2}}, 'saves: the order of the parts is no change', r['order'])
    ok(r['many'] == ['3 of 4 saved. That bill has a lead already.', 'Lead is Patti on 2 bills'], 'saves: many, one after another, with the reason', r['many']); ok(r['log'][:6] == [1, 2, 4, -4, -2, -1], 'saves: one Undo for all of them', r['log'])
    # a person's own setting, in the database's one value: only its own part is written
    def mine(rec): rec.me.update(prefs={'alerts': {'x': 1}})
    t = Page(p, setup=mine, march=True); pg = t.pg; n = len(t.rec.writes); pg.evaluate("async () => { const D = await import('/nextup2/data2.js'); window.e = await D.setOwn('palette', () => 'sea', 'Colours changed'); }"); w = t.rec.writes[n:]; body = w[0]['body'] if w else None; body = json.loads(body) if isinstance(body, str) else body
    ok(len(w) == 1 and body == {'prefs': {'alerts': {'x': 1}, 'palette': 'sea'}}, 'own setting: one write, the others beside it stay', w); pg.evaluate("async () => { await window.e.back(); }"); w = t.rec.writes[n + 1:]; body = w[0]['body'] if w else None; body = json.loads(body) if isinstance(body, str) else body; ok(len(w) == 1 and body == {'prefs': {'alerts': {'x': 1}}}, 'own setting: Undo writes them without it', w); t.done('own setting')

@test
def messages(p):
    def one(rec): quiet(rec); rec.data['bill_messages'] = []; rec.data['bill_message_reads'] = []; b = fresh(rec); lead(rec, b, rec.me['id']); say(rec, b, 'KV', f'@{rec.me["full_name"].split()[0]} the chair called back', hours=-2); return b
    t = Page(p, setup=one, at='#me/messages'); pg = t.pg; s = at(t); ok('Not answered 1' in s['said'] and 'the chair called back' in s['said'] and pg.locator('#v-me-messages .ms-new').count() == 1, 'messages: the one to you, marked as not read', s['said'][:300]); t.shot('messages'); pg.click('#v-me-messages .li-r .li-go'); pg.wait_for_timeout(900); ok('the chair called back' in t.text('#v-me-messages .li-side') and pg.locator('#v-me-messages .li-side textarea').count() == 1, 'messages: a press opens it with its answer box', t.text('#v-me-messages .li-side')[:200])
    ok(any('bill_message_reads' in x['path'] for x in t.rec.writes), 'messages: and it counts as read', [x['path'] for x in t.rec.writes]); pg.click('#v-me-messages .li-sidetop [data-do=li-side]'); pg.wait_for_timeout(600); ok(pg.locator('#v-me-messages .ms-new').count() == 0 and 'Not answered 1' in at(t)['said'], 'messages: it is read, and stays until it is answered', at(t)['said'][:200]); t.done('messages')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if L.ONLY and k not in L.ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
