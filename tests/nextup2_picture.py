# Next Up 2, Big Picture (R-451, SHAPE.md): every number opens exactly the bills it counts; At risk has one press in each row; the team's day; what moved since a day, with a search; Write an update;
# and the words of each part of the year. On the practice copy, and on the live code path against tests/fake_supa.py, where what is saved is held against what Staff v6 sends.
#   python3 tests/nextup2_picture.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, json, pathlib, datetime, re
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import nextup2_live as L
from nextup2_live import Page, ok, by, lead, BASE, SHOTS
ROOT = pathlib.Path(__file__).resolve().parent.parent; T = {}
def test(f): T[f.__name__] = f; return f
V = 'main>.view:not([hidden])'
HERE = ('127.0.0.1', 'localhost', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com')
def fence(c): c.route(lambda u: u.startswith('http') and u.split('/')[2].split(':')[0] not in HERE, lambda r: r.abort())      # the practice copy asks nobody else for anything
def start(p, day):
    """one of four days of the practice data, as in nextup2_count.py"""
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 1440, 'height': 900}); fence(c); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    if day == '2026-03-16': url = f'{BASE}/nextup2.html?demo=1&as=KR'
    else: h = (ROOT / 'nextup-weeks.html').read_text(); c.route('**/nextup-weeks.html*', lambda r: r.fulfill(status=200, content_type='text/html', body=h.replace('nextup/weeks', 'nextup2/weeks'))); url = f'{BASE}/nextup-weeks.html?demo=1&week={day}&as=KR'
    pg.goto(url); pg.wait_for_function(READY, timeout=40000); return b, pg, errs
READY = "document.documentElement.dataset.ready === '1' && window.__nextup && window.__nextup.M.me()"
WIDER = "() => { const o = []; if (document.documentElement.scrollWidth > innerWidth) o.push('page'); document.querySelectorAll('main>.view:not([hidden]) *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('svg, .sr')) o.push((e.className || e.tagName) + ' ' + (e.textContent || '').trim().slice(0, 30)); }); return o.slice(0, 4); }"
OVER = "() => { const v = [...document.querySelectorAll('main>.view:not([hidden]) :is(.moved-head>*, .picture-top>*, .picture-rows li>*, .picture-who li a>*)')].filter(e => e.getClientRects().length), o = []; v.forEach((a, i) => v.slice(i + 1).forEach(b => { if (a.parentElement !== b.parentElement) return; const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) o.push(a.textContent.trim().slice(0, 30) + ' / ' + b.textContent.trim().slice(0, 30)); })); return o.slice(0, 4); }"
def go(pg, h):
    pg.evaluate("h => { window.__nextup.APP.close(true); location.hash = h; }", h); pg.wait_for_function("h => (window.__nextup.APP.at.v || '') === (h.startsWith('#teammate') ? 'teammate' : h.replace(/^#|\\?.*$/g, ''))", arg=h); pg.wait_for_timeout(250)
def leaf(pg, title=None): pg.wait_for_function("t => !document.querySelector('#leaf').hidden && document.querySelector('#leaf-title') && (!t || document.querySelector('#leaf-title').textContent.includes(t))", arg=title); return ' '.join(pg.inner_text('#leaf').split())
def shut(pg): pg.evaluate("() => window.__nextup.APP.close(true)"); pg.wait_for_function("() => document.querySelector('#leaf').hidden")
def shot(pg, n):
    if SHOTS: pg.screenshot(path=f'{SHOTS}/{n}.png')
EVERYONE = '#picture?who=all'      # the page opens with one's own (nextup2_own_picture.py); what is checked here is mostly the team's
said = lambda pg: ' '.join(pg.inner_text(V).split())
num = lambda s: int(''.join(ch if ch.isdigit() else ' ' for ch in s).split()[0])

# a number says which bills it means; a link of Bills is asked for its rows, a panel is opened and its rows are counted
DOORS = "() => [...document.querySelectorAll('main>.view:not([hidden]) :is(.picture-door, .picture-g, .picture-more, .moved-row)')].map(e => ({ t: (e.querySelector('.picture-n') || e).innerText.replace(/\\s+/g, ' ').trim(), h: e.getAttribute('href') })).filter(d => /\\d/.test(d.t))"
def doors(pg, tag):
    l = pg.evaluate(DOORS); ok(len(l) > 3, f'{tag}: there are numbers to press', l); bad = []
    for i, d in enumerate(l):
        e = pg.locator(f'{V} :is(.picture-door, .picture-g, .picture-more, .moved-row)', has_text=re.compile(r'\d')).nth(i)
        if (d['h'] or '').startswith('#ahead'): continue      # a date, and it opens a page: nextup2_tried.py presses it
        if d['h']: n = pg.evaluate("async h => (await import('/nextup2/list.js')).LIST.rows(h.slice(1).split('?')[0], Object.fromEntries(new URLSearchParams(h.split('?')[1]))).length", d['h'])
        elif e.get_attribute('data-do') == 'page': continue      # one bill, named: it opens its page
        else: e.click(); leaf(pg); n = pg.locator('#leaf .leaf-body li[data-n]').count(); shut(pg)
        if n != num(d['t']): bad.append([d, n])
    ok(not bad, f'{tag}: each of {len(l)} numbers opens exactly its bills', bad)

@test
def numbers(p):
    for day in ('2026-01-26', '2026-02-09', '2026-03-02', '2026-03-16'):
        b, pg, errs = start(p, day)
        for who in (EVERYONE, '#picture/yours'):
            go(pg, who); doors(pg, f'{day} {who}'); s = said(pg); ok('undefined' not in s and 'NaN' not in s, f'{day} {who}: its words are whole', s[:300])
            x = pg.evaluate("async me => { const C = await import('/nextup2/count.js'), r = C.atRisk(C.ours(me)); return { n: r.length, shown: document.querySelectorAll('main>.view:not([hidden]) .picture-risk li').length, press: [...document.querySelectorAll('main>.view:not([hidden]) .picture-risk li')].filter(l => l.querySelectorAll('.picture-do :is(button, .u-nudged)').length !== 1).length, h: document.querySelector('main>.view:not([hidden]) h1').innerText }; }", 'me' if 'yours' in who else None)
            ok(x['shown'] == min(x['n'], 5) and not x['press'] and (num(x['h']) == x['n'] if x['n'] else x['h'].startswith('None of')), f'{day} {who}: a row and one press for each at risk, and the sentence counts them', x)
        ok(not errs, f'{day}: no script error', errs); b.close()

@test
def sizes(p):
    for w, h in ((1440, 900), (1280, 720), (1024, 768), (390, 844), (360, 740)):
        b = p.chromium.launch(); c = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); fence(c); pg = c.new_page(); pg.goto(f'{BASE}/nextup2.html?demo=1&as=KR#picture'); pg.wait_for_function(READY, timeout=40000)
        for v in (EVERYONE, '#picture/yours', '#picture/team', '#teammate/kv', EVERYONE + '&since=week'):
            go(pg, v); pg.evaluate("() => document.fonts.ready"); x = [pg.evaluate(WIDER), pg.evaluate(OVER)]; ok(not x[0] and not x[1], f'{w} {v}: nothing hangs out at the side and nothing lies on something else', x); shot(pg, f'{w}-{v[1:].replace("/", "_").replace("?", "_")}')
        if w == 1440: go(pg, EVERYONE); n = len((said(pg) + ' ' + pg.inner_text('header')).split()) - pg.locator(f'{V} .picture-marks i.on').count(); ok(n <= 224, 'laptop: the page stays quiet with six at risk', n); ok(pg.locator(f'{V} .picture-marks i').count() == 75, 'laptop: a mark for every bill', pg.locator(f'{V} .picture-marks i').count())
        if w < 1000: go(pg, EVERYONE); ok(not pg.locator(f'{V} .picture-marks').count() and pg.locator(f'{V} .picture-g').count() == 3, f'{w}: three blocks')
        b.close()

@test
def people(p):
    b, pg, errs = start(p, '2026-03-16'); go(pg, EVERYONE); l = pg.evaluate("() => [...document.querySelectorAll('.picture-who li a')].map(a => [a.dataset.p, +a.querySelector('.picture-count').innerText, a.getAttribute('href'), a.querySelectorAll('.picture-jobs i').length])"); ok(l and l[0][0] == 'Kris' and l[0][2] == '#next-up/all' and all(x[1] == x[3] for x in l), 'who has what: you first, a mark for each job', l)
    for who, n, h, _ in l[1:4]: go(pg, h); ok(pg.locator(f'{V} .team-cards li').count() == n and said(pg).find(who) >= 0, f'who has what: {who} has {n}, and the page shows them', said(pg)[:200])
    go(pg, '#picture/team'); s = said(pg); n = num(s.split('things')[0][-4:]); ok(pg.locator(f'{V} .team-rows li').count() == n, 'the team’s day: the sentence counts its rows', s[:200]); ok(all(x in s for x in ('Hearings today', 'Nudge Patti', 'Take or give', 'have no lead')), 'the team’s day: hearings, reminders, taking over, bills without a lead', s)
    pg.locator(f'{V} .team-take').first.click(); s = leaf(pg, 'Take or give?'); ok('Take it over' in s and 'Give to someone' in s, 'take over: have it yourself or give it to somebody', s); shut(pg)
    pg.locator(f'{V} [data-a="#bills?who=all&lead=nobody"]').click(); pg.wait_for_function("() => document.querySelectorAll('#v-bills .li-r').length > 0"); ok('no lead' in said(pg).lower() or 'nobody' in said(pg).lower(), 'bills without a lead open as a list', said(pg)[:300]); ok(not errs, 'people: no script error', errs); b.close()

@test
def moved(p):
    b, pg, errs = start(p, '2026-03-16'); go(pg, EVERYONE); s = pg.inner_text(f'{V} .moved'); ok('Moved since Friday' in s and '10 hearings posted' in s and 'HB 1732' in s, 'moved: since Friday, by kind', s)
    pg.locator(f'{V} .moved-head [data-do=u-menu]').click(); m = pg.inner_text('#u-menu'); ok(all(x in m for x in ('Since Friday', 'Since your last visit', 'The last 7 days', 'Since another day', 'past each deadline')), 'moved: how far back', m); pg.locator('#u-menu [role=menuitem]', has_text='The last 7 days').click()
    pg.wait_for_function("() => window.__nextup.APP.at.q.since === 'week'"); pg.wait_for_function("() => document.querySelector('main>.view:not([hidden]) .moved h2').innerText.includes('9 March')"); ok('passed the full House or Senate' in pg.inner_text(f'{V} .moved'), 'moved: seven days hold what passed', pg.inner_text(f'{V} .moved'))
    pg.locator(f'{V} .moved-all').click(); leaf(pg, 'What moved'); n = pg.locator('#leaf li[data-n]').count(); pg.fill('#leaf [data-moved]', 'pesticide'); pg.wait_for_function("n => document.querySelectorAll('#leaf li[data-n]').length < n", arg=n); l = pg.locator('#leaf li[data-n]').all_inner_texts(); ok(l and pg.evaluate("() => document.activeElement.matches('[data-moved]')") and len(l) < n, 'moved: the search leaves what it finds, and the cursor stays', [n, len(l)])
    pg.fill('#leaf [data-moved]', 'zzzz'); pg.wait_for_function("() => !document.querySelector('#leaf li[data-n]')"); ok('zzzz' in pg.inner_text('#leaf .moved-found'), 'moved: and says when it finds nothing'); shut(pg)
    pg.evaluate("() => window.__nextup.APP.leaf('moved-day', '')"); leaf(pg, 'which day'); pg.fill('#moved-date', '2026-03-02'); pg.locator('#leaf .u-send').click(); pg.wait_for_function("() => window.__nextup.APP.at.q.since === '2026-03-02'"); ok('2 March' in pg.inner_text(f'{V} .moved'), 'moved: since a day of one’s own', pg.inner_text(f'{V} .moved')[:80])
    pg.evaluate("() => window.__nextup.APP.leaf('moved-past', 'all')"); s = leaf(pg, 'past each deadline'); ok(pg.locator('#leaf .moved-gate').count() == 4 and 'made it' in s and 'stopped there' in s, 'moved: what made it past each deadline', s[:300]); l = pg.evaluate("() => [...document.querySelectorAll('#leaf details')].map(d => [parseInt(d.querySelector('summary').innerText), d.querySelectorAll('li').length])"); ok(l and all(a == c for a, c in l), 'moved: each count of a deadline is its list', l); shut(pg)
    ok(not errs, 'moved: no script error', errs); b.close()

@test
def update(p):
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 1440, 'height': 900}); fence(c); c.grant_permissions(['clipboard-read', 'clipboard-write'], origin=BASE); pg = c.new_page(); pg.goto(f'{BASE}/nextup2.html?demo=1&as=KR#picture'); pg.wait_for_function(READY, timeout=40000); go(pg, EVERYONE)
    pg.locator(f'{V} .moved-head .picture-go').click(); s = leaf(pg, 'Write an update'); pg.select_option('#up-camp', label='Tobacco-Free Hawaiʻi'); pg.wait_for_function("() => document.querySelector('.update-doc h2').innerText.startsWith('Tobacco-Free')"); s = pg.inner_text('.update-doc')
    ok('HIPHI has a position on' in s and 'Hearings in the next seven days' in s and not any(x in s for x in ('Our testimony', 'At risk', 'today', 'tomorrow', 'Legislative')) and not any(n in s for n in ('Kris', 'Kevin', 'Patti', 'James')), 'update for partners: our side and the Capitol, nothing of our own work, dates in full', s[:900])
    l = pg.evaluate("() => [...document.querySelectorAll('.update-doc a')].map(a => a.href)"); ok(l and all(x.startswith('https://www.capitol.hawaii.gov/') for x in l), 'update: its links go to the Capitol', l[:3]); n = pg.evaluate("() => { const l = [...document.querySelectorAll('.update-doc h3')].filter(h => !/^Must have a hearing/.test(h.innerText)).flatMap(h => [...h.nextElementSibling.querySelectorAll('a')].map(a => a.innerText)); return l.length - new Set(l).size; }"); ok(n == 0, 'update: a bill stands in it once, beside the full list of those that must have a hearing', n)
    pg.locator('#leaf .btn', has_text='Copy as text').click(); pg.wait_for_timeout(300); t = pg.evaluate("() => navigator.clipboard.readText()"); ok(t.startswith('Tobacco-Free Hawaiʻi: week of') and 'https://www.capitol.hawaii.gov/' in t and '<' not in t, 'update: copied as plain text', t[:200])
    pg.locator('#leaf .btn', has_text='Copy for email').click(); pg.wait_for_timeout(300); t = pg.evaluate("async () => { const i = (await navigator.clipboard.read())[0]; return [i.types, i.types.includes('text/html') ? await (await i.getType('text/html')).text() : '']; }"); ok('text/html' in t[0] and '<h3' in t[1] and '<li' in t[1], 'update: copied for an email, with headings and links', [t[0], t[1][:200]])
    pg.locator('#leaf .u-chip', has_text='Staff').click(); pg.wait_for_function("() => document.querySelector('.update-doc').innerText.includes('Our testimony')"); ok('Whose bills' in pg.inner_text('#leaf'), 'update for staff: where our testimony stands, and whose bills'); b.close()

# ---------- what is saved, against the stand-in database ----------
def march(p, setup=None, **k): return Page(p, setup=setup, march=True, **k)
def me_kris(rec): return None

@test
def nudged(p):
    t = march(p); pg = t.pg; go(pg, EVERYONE); btn = pg.locator(f'{V} .picture-risk [data-do=leaf][data-a=nudge]').first; ok(btn.count() == 1, 'nudge: there is one to press', said(pg)[:400]); row = btn.locator('xpath=ancestor::li').get_attribute('data-n'); btn.click(); s = leaf(pg, 'Nudge'); words = pg.inner_text('#leaf .nudge-words'); ok('What it says' in s and 'Where it goes' in s and ' by on ' not in s and row.replace(' ', '') in words.replace(' ', ''), 'nudge: the words and where they go, before it is sent', s)
    ok(not t.rec.writes_to('bill_messages'), 'nudge: nothing is sent by opening it'); who = pg.inner_text('#leaf-title').replace('Nudge ', ''); pg.locator('#leaf [data-do=nudge-send]').click(); pg.wait_for_function("() => document.querySelector('#leaf').hidden"); w = t.rec.writes_to('bill_messages', 'POST'); b = w[0]['body'] if w else {}; b = b[0] if isinstance(b, list) else b; bill = next((x for x in t.rec.data['bills'] if x['id'] == b.get('bill_id')), {})
    ok(len(w) == 1 and set(b) == {'bill_id', 'advocate_id', 'body'} and b['advocate_id'] == t.rec.me['id'] and b['body'] == words and bill.get('bill_number', '').replace(' ', '') == row.replace(' ', ''), 'nudge: one message on the bill, the same three fields as Staff v6', b)
    li = pg.locator(f'{V} .picture-risk li[data-n="{row}"]'); pg.wait_for_function("n => document.querySelector(`main>.view:not([hidden]) .picture-risk li[data-n=\"${n}\"] .u-nudged`)", arg=row); ok('by you' in li.inner_text() and not li.locator('[data-a=nudge]').count(), 'nudge: the row says when and by whom, and offers no second one', li.inner_text()); t.shot('nudged'); t.done('nudge')

@test
def leads(p):
    def setup(rec):
        for a in list(rec.data['bill_assignments']):
            if a['bill_id'] == next(b['id'] for b in rec.data['bills'] if b['bill_number'] == 'HB2444'): rec.data['bill_assignments'].remove(a)
        rec.data['testimony_drafts'].clear(); rec.data['hearings'].clear()      # no testimony at risk, which would come first: the page shows five rows
    t = march(p, setup); pg = t.pg; go(pg, EVERYONE); li = pg.locator(f'{V} .picture-risk li[data-why=nolead]').first; ok(li.count() == 1, 'lead: a bill nobody leads is at risk', said(pg)[:500]); n = li.get_attribute('data-n'); li.locator('button').click(); leaf(pg, 'Choose a lead'); pg.locator('#leaf [data-do=togglelead][data-b=Kevin]').click(); pg.wait_for_function("() => document.querySelector('#leaf').hidden"); w = t.rec.writes_to('bill_assignments', 'POST'); b = w[-1]['body'] if w else {}; b = b[0] if isinstance(b, list) else b
    ok(b.get('advocate_id') == by(t.rec, 'KV')['id'] and b.get('bill_id') == next(x['id'] for x in t.rec.data['bills'] if x['bill_number'] == n.replace(' ', '')), 'lead: saved as Staff v6 saves it, in bill_assignments', w); ok(not pg.locator(f'{V} .picture-risk li[data-why=nolead][data-n="{n}"]').count(), 'lead: the row does not ask any more'); t.done('lead')

@test
def remembered(p):
    def setup(rec): rec.me['prefs'] = {'kept': 1, 'memo': {'audience': 'team', 'coalition': ''}}
    t = march(p, setup); pg = t.pg; go(pg, EVERYONE); pg.locator(f'{V} .moved-head .picture-go').click(); leaf(pg, 'Write an update'); ok(pg.locator('#leaf .u-chip[aria-pressed=true]').first.inner_text() == 'Staff', 'update: it opens as Staff v6 was left', pg.inner_text('#leaf')[:200]); pg.locator('#leaf .u-chip', has_text='Partners').click(); pg.wait_for_function("() => document.querySelector('.update-doc').innerText.includes('HIPHI has a position')"); pg.wait_for_timeout(500)
    w = [x for x in t.rec.writes_to('advocates', 'PATCH') if 'prefs' in (x['body'] or {})]; ok(w and w[-1]['body']['prefs'].get('memo') == {'audience': 'partners', 'coalition': ''} and w[-1]['body']['prefs'].get('kept') == 1, 'update: the choice is kept in advocates.prefs.memo, and the other settings stay', [x['body'] for x in w]); t.done('update, remembered')

# ---------- the parts of the year ----------
def stages(rec, **k):
    l = [b for b in rec.data['bills'] if b.get('tracked') and b.get('position') not in (None, 'monitor') and b['session_year'] == 2026 and b.get('stage') not in ('dead', 'vetoed', 'enacted', 'governor', 'conference') and 'arried over' not in (b.get('last_action') or '')]; i = 0
    for stage, n in k.items():
        for b in l[i:i + n]: b.update(stage=stage, last_action='Act 041, on 5/28/2026 (Gov. Msg. No. 1141).' if stage == 'enacted' else 'Transmitted to Governor.' if stage == 'governor' else 'Received notice of appointment of House conferees.', last_action_date='2026-04-20', died_deadline=None)
        i += n
    for b in l[i:]: b.update(stage='dead', died_deadline='Lateral 3/30/26', died_at_stage='second_lateral')
def at(d, h=19): return datetime.datetime(*d, h, 0)
def year(p, tag, on, k, want, wide=1440):
    t = Page(p, wide, 900 if wide > 999 else 844, setup=lambda rec: (stages(rec, **k), rec.data['hearings'].clear(), rec.data['testimony_drafts'].clear()), on=on); pg = t.pg; go(pg, EVERYONE); s = said(pg); ok(all(w in s for w in want) and 'undefined' not in s and 'NaN' not in s, f'{tag}: its own words', s[:500]); l = pg.evaluate(DOORS)
    if l: doors(pg, tag) if len(l) > 3 else ok(True, tag)
    x = [pg.evaluate(WIDER), pg.evaluate(OVER)]; ok(not x[0] and not x[1], f'{tag}: nothing hangs out', x); t.shot(tag.replace(' ', '-')); return t
@test
def talks(p): t = year(p, 'final talks', at((2026, 4, 21)), dict(conference=5, governor=2, enacted=1), ['5 of our bills are in conference', 'Wed 29 April', 'In conference']); t.done('final talks')
@test
def governor(p):
    t = year(p, 'governor', at((2026, 6, 1)), dict(governor=4, enacted=3), ['4 of our bills wait for the Governor', 'about Tue 30 June', 'about Wed 15 July', 'With the Governor']); pg = t.pg; pg.evaluate("() => window.__nextup.APP.leaf('picture-list', 'law|all')"); s = leaf(pg, 'Became law'); ok('Act 41' in s, 'governor: a law has the number of its Act', s[:300]); t.done('governor')
@test
def between(p):
    def setup(rec):
        stages(rec, enacted=3); rec.data['hearings'].clear(); rec.data['testimony_drafts'].clear(); rec.data['session_calendar'] = [c for c in rec.data['session_calendar'] if c['session_year'] != 2027] + [{'session_year': 2027, 'opening_day': '2027-01-20', 'sine_die': '2027-05-07', 'off_days': []}]
        for x in rec.data['issues']: x.setdefault('published_at', '2026-09-21T00:00:00Z'); x.setdefault('prep_state', 'todo')
        i = rec.data['issues'][0]; i.update(owner_id=rec.me['id'], prep_state='sent_back', prep_note='Please add a goal.', prep_by=by(rec, 'KR')['id'], goal=None, name='An issue sent back'); return i
    t = Page(p, setup=setup, on=at((2026, 12, 2))); pg = t.pg; go(pg, EVERYONE); s = said(pg); ok('The session opens Wed 20 January' in s and '3 became law' in s and 'Getting ready' in s, 'between: when it opens, how the last one ended, what to get ready', s[:400]); t.shot('between'); b = pg.locator(f'{V} .prep-rows button').first; ok('An issue sent back' in b.inner_text() and 'Sent back by Kris' in b.inner_text(), 'between: what came back is first', b.inner_text()); b.click(); s = leaf(pg, 'An issue sent back'); ok('Please add a goal.' in s and not pg.locator('#leaf [data-do=prep-mark]').count(), 'between: what was asked for, and no Mark ready while something is missing', s)
    pg.locator('#leaf [data-do=leaf][data-b$="|goal"]').click(); leaf(pg, 'Our goal'); pg.fill('#leaf textarea', 'A sample goal'); pg.locator('#leaf .u-send').click(); pg.wait_for_function("() => document.querySelector('#leaf-title')?.innerText === 'An issue sent back'"); w = t.rec.writes_to('issues', 'PATCH'); ok(len(w) == 1 and w[0]['body'] == {'goal': 'A sample goal'}, 'between: the goal is saved as Staff v6 saves it', [x['body'] for x in w]); t.done('between')

@test
def old_data(p):
    runs = lambda h, good=True: lambda rec: rec.data.__setitem__('sync_runs', [{'id': 1, 'kind': 'daily', 'ok': good, 'started_at': L.after(hours=-h), 'finished_at': L.after(hours=-h)}])
    for h, shown, job in ((2, False, False), (20, True, False), (50, True, True)):
        t = march(p, runs(h)); pg = t.pg; go(pg, EVERYONE); ok((pg.locator(f'{V} .picture-old').count() == 1) == shown, f'data {h} hours old: the page {"says so" if shown else "says nothing"}', said(pg)[:200]); go(pg, '#next-up'); s = said(pg) + ' '.join(pg.evaluate("() => (window.__nextup.APP.extra || []).flatMap(f => f() || []).map(x => x.title)")); ok(('stopped reading the Capitol' in s) == job, f'data {h} hours old: an admin {"has it as a job" if job else "is left alone"}', s[-200:]); t.done(f'data {h} hours old')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if L.ONLY and k not in L.ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
