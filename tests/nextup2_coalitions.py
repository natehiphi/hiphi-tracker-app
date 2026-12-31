# Next Up 2 (R-451): coalitions (nextup2/coalitions.js). The list at #coalitions and a coalition's page, on the practice copy of Monday 16 March; then every save on the stand-in database: what is sent
# is what Staff v6 sends, a teammate who was first is not overwritten, Undo puts it back, and a save that fails changes nothing and says so.
#   python3 tests/nextup2_coalitions.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, datetime, json
from playwright.sync_api import sync_playwright
from fake_supa import install
BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/')
opt = lambda k, d=None: next((a.split('=', 1)[1] for a in sys.argv if a.startswith(f'--{k}=')), d); SHOTS, ONLY = opt('shots'), opt('only')
READY = "document.documentElement.dataset.ready === '1'"; V, TODO = '#v-coalition ', '#v-coalition .coalitions-todo '
SIZES = ((1440, 900), (1280, 720), (1024, 768), (390, 844), (360, 740))
res, T = [], {}
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  {str(note)[:900]}' if not c else ''), flush=True)
def test(f): T[f.__name__] = f; return f

class Page:
    """the practice copy as somebody, or with live= the real app on the stand-in database (a function that sets its rows)"""
    def __init__(s, p, at='', who='KR', w=1440, h=900, live=None, email='nate@example.test', on=datetime.datetime(2026, 3, 16, 19, 0)):
        s.b = p.chromium.launch(); s.w = w; phone = w < 1000; s.c = s.b.new_context(viewport={'width': w, 'height': h}, has_touch=phone, is_mobile=phone); s.pg = s.c.new_page(); s.errs = []; s.rec = None; s.live = live
        s.pg.on('pageerror', lambda e: s.errs.append(str(e))); s.pg.on('console', lambda m: s.errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'refused for the test' not in m.text else None)
        if live: s.pg.clock.install(time=on.replace(tzinfo=datetime.timezone.utc)); s.rec = install(s.c, me_email=email); s.x = live(s.rec)
        s.pg.goto(f'{BASE}/nextup2.html{"" if live else f"?demo=1&as={who}"}{at}'); s.pg.wait_for_function(READY, timeout=60000); s.settled()
    # The app takes no press in the moment after something moved. Whoever reads before pressing never meets it; a test waits until it is over.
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
    def told(s, w): return s.until("w => ['#undo', '#say'].some(x => (document.querySelector(x)?.innerText || '').replace(/\\s+/g, ' ').includes(w))", w, f'"{w}"')
    def undo(s): s.press('#undo [data-do=undo]')
    def sent(s, table, method=None): return [(w['method'], w['query'], w['body']) for w in s.rec.writes_to(table, method)]
    def rows(s, table): return s.rec.data.setdefault(table, [])
    def fail(s, table, *methods):
        """from now on these saves are refused by the database"""
        def no(route): route.fulfill(status=500, headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}, body='{"message":"refused for the test"}') if route.request.method in methods else route.fallback()
        s.c.route(f'**/rest/v1/{table}*', no); return lambda: s.c.unroute(f'**/rest/v1/{table}*', no)
    def shot(s, name):
        if SHOTS: s.pg.screenshot(path=f'{SHOTS}/{name}-{s.w}.png')
    def fits(s, tag):
        r = s.js("""() => { const seen = e => e.getClientRects().length && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), phone = innerWidth < 1000, box = document.querySelector('main>.view:not([hidden])');
          const all = [...box.querySelectorAll('button,a,select,input')].filter(seen), least = phone ? 43.5 : 31.5, inText = e => getComputedStyle(e).display === 'inline' || !!e.closest('.ln-say');
          return { wide: document.documentElement.scrollWidth - innerWidth, out: all.filter(e => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).map(e => e.innerText.slice(0, 40)),
            low: all.filter(e => !inText(e) && !e.closest('.li-r,.coalitions-who') && e.getBoundingClientRect().height < least).map(e => `${e.innerText.slice(0, 30) || e.ariaLabel} ${Math.round(e.getBoundingClientRect().height)}`), small: [...box.querySelectorAll('*')].filter(e => seen(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.innerText.slice(0, 30)) }; }""")
        ok(r['wide'] <= 0 and not r['out'] and not r['low'] and not r['small'], f'{tag}: nothing beside the screen, every control big enough', r)
    def done(s, tag):
        ok(not s.errs, f'{tag}: no script error', s.errs[:3])
        if s.rec: ok(not s.rec.blocked and not s.rec.unknown, f'{tag}: no request the stand-in does not know', [s.rec.blocked[:2], s.rec.unknown[:2]])
        s.b.close()

FACTS = """async () => { const M = window.__nextup.M, C = await import('/nextup2/count.js'), { S } = await import('/staff6/data.js'), { LIST } = await import('/nextup2/list.js'), out = {};
  for (const c of S.campaigns) { const l = C.ours().filter(b => (S.billCampaigns[b.id] || []).includes(c.id)), at = q => LIST.rows('bills', { who: 'all', coalition: c.slug, ...q }).length;
    out[c.slug] = { ours: l.length, need: C.need(l).length, ask: C.noAsk(l).filter(b => b.leads.length).length, free: l.filter(b => !b.leads.length).length, risk: C.atRisk(l).length, week: M.hearings().filter(h => M.dayOf(h.at) < 7 && l.some(b => h.bills.includes(b.number))).length,
      list: { ours: at({}), need: at({ hearing: 'need' }), risk: at({ risk: '1' }), watch: at({ side: 'monitor' }), over: at({ stage: 'stopped,law' }) } }; } return out; }"""

# ---------- the list ----------
@test
def the_list(p):
    t = Page(p, '#coalitions', who='SY'); t.see('.li-r'); f = t.js(FACTS)
    ok(t.text('#li-title') == '9 coalitions', 'the title', t.text('#li-title')); keys = t.js("() => [...document.querySelectorAll('.li-r')].map(e => e.dataset.key)"); ok(keys[0] == 'ctfh' and sorted(keys) == sorted(f), 'all of them, and what you follow stands first', keys)
    ok('You own or follow' in t.text('.li-main') and 'The others' in t.text('.li-main'), 'two headings', t.text('.li-main')[:300])
    ok(all(v['need'] == v['list']['need'] and v['ours'] == v['list']['ours'] and v['risk'] == v['list']['risk'] for v in f.values()), 'each number is as long as the list of bills behind it', f)
    bad = {k: t.text(f'.li-r[data-key="{k}"]') for k, v in f.items() if (f"{v['need']} of {v['ours']}" if v['need'] else 'None') not in t.text(f'.li-r[data-key="{k}"]') or (str(v['week']) if v['week'] else 'None') not in t.text(f'.li-r[data-key="{k}"]')}
    ok(not bad, 'hearings and the bills that need one, in every row', bad); ok('Nobody' in t.text('.li-r[data-key=chw]') and 'Kevin' in t.text('.li-r[data-key=ctfh]'), 'who owns each'); t.shot('list')
    t.press('.li-r[data-key=heal] .li-go'); t.until("() => location.hash === '#coalition/heal'", why='its page'); t.press('.ln-back'); t.until("() => location.hash.startsWith('#coalitions')", why='the way back'); t.done('list')
    t = Page(p, '#coalitions', who='KR'); t.see('.li-r'); ok('The others' not in t.text('.li-main'), 'whoever follows all of them sees no headings'); t.done('list of all')
    for w, h in SIZES[1:]: t = Page(p, '#coalitions', who='LR', w=w, h=h); t.see('.li-r'); t.fits(f'list {w}'); t.shot('list'); t.done(f'list {w}')

# ---------- the page ----------
@test
def the_page(p):
    for w, h in SIZES:
        t = Page(p, '#coalition/heal', w=w, h=h); f = t.js(FACTS)['heal']; say = t.text(V + '.ln-say'); t.fits(f'page {w}'); t.shot('page')
        ok(f"{f['need']} of its {f['ours']} bills need a hearing" in say and f"{f['week']} hearings in the next seven days" in say, f'{w}: where it stands, in one sentence', say)
        ok(t.text(TODO + 'h2') == f"{f['ask']} bills nobody has asked about" and t.js(f"() => document.querySelectorAll('{TODO}li').length") == 3, f'{w}: what to do, the first three', t.text(TODO)[:300])
        names = t.js("() => [...document.querySelectorAll('#v-coalition .ln-row b')].map(e => e.textContent)"); ok(names == ['Hearings', 'Bills', 'People', 'The update'], f'{w}: four lines', names)
        t.press(TODO + '.coalitions-more'); ok(t.js(f"() => document.querySelectorAll('{TODO}li').length") == f['ask'] and 'Show fewer' in t.text(TODO), f'{w}: Show all'); t.press(TODO + '.coalitions-more')
        for l, want in (('hearings', 'Senate Transportation'), ('bills', 'See them in Bills, by issue'), ('team', 'Lead its bills'), ('update', 'the tracker sends nothing')):
            t.go(f'#coalition/heal/{l}', V + '.ln-open'); ok(want in t.text(V + '.ln-open'), f'{w}: {l}', t.text(V + '.ln-open')[:300]); t.fits(f'{l} {w}'); t.shot(l)
        t.done(f'page {w}')

@test
def the_numbers(p):
    """every coalition opens on every line, says nothing broken, and each link leads to a list as long as it says"""
    t = Page(p, '#coalitions'); f = t.js(FACTS); odd, wrong = [], []
    for slug, x in f.items():
        for l in ('hearings', 'bills', 'team', 'update'):
            t.js('h => { location.hash = h; }', f'#coalition/{slug}/{l}'); t.until("k => document.querySelector('#v-coalition:not([hidden]) .ln-row.on')?.dataset.a === k && location.hash.includes('/' + k)", l, f'{slug} {l}'); s = t.text('#v-coalition')
            if any(k in s for k in ('undefined', 'NaN', 'null', 'Invalid', '[object')): odd.append((slug, l))
        want = {f"{x['list']['watch']} bill": x['list']['watch'], f"{x['list']['over']} bill": x['list']['over']}; t.go(f'#coalition/{slug}/bills', V + '.ln-open'); s = t.text(V + '.ln-open')
        wrong += [(slug, k) for k, n in want.items() if n and k not in s]
        n = t.js("""async () => { const { LIST } = await import('/nextup2/list.js'); return [...document.querySelectorAll('#v-coalition a[href^="#bills?"]')].map(a => [a.innerText.trim(), LIST.rows('bills', Object.fromEntries(new URLSearchParams(a.getAttribute('href').split('?')[1]))).length]); }""")
        wrong += [(slug, a) for a, m in n if a[:1].isdigit() and int(a.split()[0]) != m]
        t.go(f'#coalition/{slug}/team', V + '.ln-open'); n = t.js("""async () => { const { LIST } = await import('/nextup2/list.js'); return [...document.querySelectorAll('#v-coalition .coalitions-who a')].map(a => [a.innerText.trim(), LIST.rows('bills', Object.fromEntries(new URLSearchParams(a.getAttribute('href').split('?')[1]))).length]); }""")
        wrong += [(slug, a, m) for a, m in n if f', {m} bill' not in a]
    ok(not odd, 'nothing broken is said on any of them', odd); ok(not wrong, 'every number is as long as the list it opens', wrong); t.done('numbers')

@test
def who_may(p):
    t = Page(p, '#coalition/heal', who='SY'); ok(not t.js(f"() => document.querySelector('{TODO}[data-do=coalitions-ask]')") and 'Follow the coalition to take an ask' in t.text(TODO), 'whoever does not follow it is not offered its asks, and reads how', t.text(TODO)[:200])
    t.press(V + '[data-do=coalitions-follow]'); t.told('You follow Healthy Eating, Active Living'); t.see(TODO + '[data-do=coalitions-ask]'); ok('Following' in t.text(V + '.ln-facts') and 'Follow the coalition' not in t.text(TODO), 'following it offers them'); t.undo(); t.until("() => !document.querySelector('#v-coalition [data-do=coalitions-ask]')", why='Undo'); t.done('a follower')
    t = Page(p, '#coalition/heal', who='LR'); ok('You own it' in t.text(V + '.ln-facts') and not t.js("() => document.querySelector('#v-coalition [data-do=coalitions-follow]')"), 'the owner sees no Follow'); t.see(TODO + '[data-do=coalitions-ask]'); t.done('the owner')
    t = Page(p, '#coalition/ctfh', who='KV'); ok('Yours to ask' in t.text(TODO) and not t.js("() => document.querySelector('#v-coalition [data-do=coalitions-ask]')"), 'the lead has the ask already', t.text(TODO)[:200]); t.done('the lead')
    t = Page(p, '#coalition/chw', who='NT'); ok('None of its 2 bills is moving now' in t.text(V + '.ln-say') and 'Nobody owns it' in t.text(V + '.ln-facts') and not t.text(TODO), 'nobody owns it, nothing alive: said plainly', t.text(V)[:300]); t.go('#coalition/chw/team', V + '.ln-open'); ok('Choose one in Setup' in t.text(V + '.ln-open'), 'an admin is shown where an owner is chosen'); t.done('no owner')
    t = Page(p, '#coalition/nothing-of-that-name'); ok('undefined' not in t.text('main') and t.js("() => !!document.querySelector('main>.view:not([hidden]) :is(button,a)')"), 'an address of no coalition leads on', t.text('main')[:200]); t.done('no such')

@test
def practice(p):
    """in the practice copy an ask and a lead are kept in this tab, and taken back"""
    t = Page(p, '#coalition/heal'); n = t.js(f"() => document.querySelector('{TODO}[data-do=coalitions-ask]').dataset.a"); t.press(TODO + '[data-do=coalitions-ask]'); t.told(f'You ask for a hearing on {n}'); row = f'{TODO}li:has(a[href="#bill/{n.replace(" ", "")}"])'
    t.until("s => document.querySelector(s)?.innerText.includes('Yours to ask')", row, 'yours'); j = t.js("n => { const M = window.__nextup.M, j = M.jobsFor(n).find(M.asking); return j && [j.ids.map(M.nameOfId), M.bill(n).leads]; }", n); ok(j and j[0] == ['Kris'] and 'Kris' not in j[1], 'it is your job in Next Up, and the lead stays the lead', j)
    t.pg.reload(); t.pg.wait_for_function(READY, timeout=60000); t.settled(); ok('Yours to ask' in t.text(row), 'and it is kept', t.text(row)); t.press(TODO + '[data-do=coalitions-ask]'); t.undo(); t.done('practice ask')
    t = Page(p, '#coalition/general-hiphi'); n = t.js(f"() => document.querySelector('{TODO}[data-do=lead]').dataset.a"); t.press(TODO + '[data-do=lead]'); t.told(f'You lead {n}'); t.undo(); t.until("n => !window.__nextup.M.bill(n).leads.length", n, 'no lead again'); t.see(f'{TODO}[data-do=lead][data-a="{n}"]'); ok(True, 'Take it on a bill without a lead, and Undo'); t.done('practice lead')

# ---------- the saves, on the stand-in database ----------
def slug_of(t, slug): return next(c for c in t.rec.data['campaigns'] if c['slug'] == slug)
def bill(t, n): return next(b for b in t.rec.data['bills'] if b['bill_number'] == n.replace(' ', ''))
def first_ask(t): return t.js(f"() => document.querySelector('{TODO}[data-do=coalitions-ask]').dataset.a")

@test
def ask_live(p):
    t = Page(p, '#coalition/heal', live=lambda r: None); me = t.rec.me['id']; n = first_ask(t); b = bill(t, n); w = t.js("n => { const b = window.__nextup.M.bill(n), M = window.__nextup.M; return [b.code, M.askDay(n), M.chairsTo(b).map(l => l.name)]; }", n)
    t.press(TODO + '[data-do=coalitions-ask]'); t.told(f'You ask for a hearing on {n}'); new, dated = t.sent('bill_todos', 'POST'), t.sent('bill_todos', 'PATCH'); who = 'the chairs' if len(w[2]) > 1 else w[2][0]; day = t.js("async t => (await import('/nextup2/time.js')).ymd(t)", w[1])
    ok(len(new) == 1 and {k: v for k, v in new[0][2].items() if k != 'sort_order'} == {'bill_id': b['id'], 'title': f"Ask {who} for a hearing on {b['bill_number']} ({w[0]})", 'assignee_id': me, 'created_by': me}, 'one new to-do, in the words Staff v6 knows', new)
    ok([x[2] for x in dated] == [{'assignee_id': me, 'due_date': day}], 'mine, due on the day to ask by', [dated, day]); ok(not t.sent('bill_assignments'), 'the lead stays the lead'); t.see(f'{TODO}li', 'Yours to ask')
    t.undo(); t.until("n => !window.__nextup.M.askTodo(window.__nextup.M.bill(n).raw)", n, 'Undo'); ok(t.sent('bill_todos', 'PATCH')[-1][2] == {'done': True} and not t.sent('bill_todos', 'DELETE'), 'Undo marks it done, as v6 does, and removes nothing', t.sent('bill_todos')); t.see(f'{TODO}[data-do=coalitions-ask][data-a="{n}"]')
    # an ask somebody has already is handed over: never a second to-do
    t.done('ask'); kevin = lambda r: next(a['id'] for a in r.data['advocates'] if a['full_name'].startswith('Kevin'))
    def held(r): x = next(z for z in r.data['bills'] if z['bill_number'] == b['bill_number']); r.data.setdefault('bill_todos', []).append({'id': 'td-1', 'bill_id': x['id'], 'title': new[0][2]['title'], 'done': False, 'assignee_id': kevin(r), 'due_date': '2026-03-19', 'sort_order': 0, 'created_at': '2026-03-14T00:00:00Z', 'updated_at': '2026-03-14T00:00:00Z'}); return kevin(r)
    t = Page(p, '#coalition/heal', live=held); row = f'{TODO}li:has([data-a="{n}"])'; ok('Kevin asks' in t.text(row), 'who asks now', t.text(row)); t.press(f'{TODO}[data-do=coalitions-ask][data-a="{n}"]'); t.told(f'You ask for a hearing on {n}')
    ok(not t.sent('bill_todos', 'POST') and [x[2] for x in t.sent('bill_todos', 'PATCH')] == [{'assignee_id': t.rec.me['id'], 'due_date': day}], 'the open ask changes hands', t.sent('bill_todos')); t.undo(); t.until("([n, k]) => window.__nextup.M.askTodo(window.__nextup.M.bill(n).raw)?.assignee_id === k", [n, t.x], 'Kevin has it again'); ok(t.sent('bill_todos', 'PATCH')[-1][2] == {'assignee_id': t.x, 'due_date': '2026-03-19'}, 'Undo gives it back with its day')
    # a teammate was first
    next(x for x in t.rows('bill_todos') if x['id'] == 'td-1')['assignee_id'] = next(a['id'] for a in t.rec.data['advocates'] if a['full_name'].startswith('Saya')); k = len(t.sent('bill_todos')); t.press(f'{TODO}[data-do=coalitions-ask][data-a="{n}"]'); t.told('Saya has this ask now'); ok(len(t.sent('bill_todos')) == k, 'whoever was first keeps it'); t.done('an ask that was held')

@test
def ask_fails(p):
    t = Page(p, '#coalition/heal', live=lambda r: None); n = first_ask(t); again = t.fail('bill_todos', 'POST'); t.press(TODO + '[data-do=coalitions-ask]'); t.until("() => !document.querySelector('#undo').hidden", why='it says so'); ok('You ask' not in t.said(), 'a save that fails is not called done', t.said()); t.see(f'{TODO}[data-do=coalitions-ask][data-a="{n}"]'); again(); ok(not [x for x in t.rows('bill_todos') if not x['done']], 'and leaves nothing behind')
    # the to-do is there, its day is refused: it does not stay as somebody's ask without a word
    again = t.fail('bill_todos', 'PATCH'); t.press(f'{TODO}[data-do=coalitions-ask][data-a="{n}"]'); t.told('but the day to ask by was not saved'); t.see(f'{TODO}li', 'Yours to ask'); ok(len(t.sent('bill_todos', 'POST')) == 1, 'half of it saved: it says which half'); again(); t.done('an ask that fails')

@test
def todo_live(p):
    def rows(r):
        b = next(z for z in r.data['bills'] if z['bill_number'] == 'HB2121'); r.data.setdefault('bill_todos', []).append({'id': 'td-9', 'bill_id': b['id'], 'title': 'Send the fact sheet', 'done': False, 'assignee_id': None, 'due_date': '2026-03-18', 'sort_order': 0, 'created_at': '2026-03-14T00:00:00Z', 'updated_at': '2026-03-14T00:00:00Z'})
    t = Page(p, '#coalition/ctfh', live=rows); me = t.rec.me['id']; ok('1 follow-up nobody has' in t.text(TODO + 'h2') and 'Send the fact sheet' in t.text(TODO), 'a follow-up nobody has', t.text(TODO)[:300]); take = TODO + '[data-do=coalitions-todo]'
    t.press(take); t.told('“Send the fact sheet” is yours'); ok(t.sent('bill_todos') == [('PATCH', {'id': 'eq.td-9'}, {'assignee_id': me})], 'Take it: one field of one row', t.sent('bill_todos')); t.until("() => !document.querySelector('#v-coalition [data-do=coalitions-todo]')", why='gone from what waits')
    t.undo(); t.see(take); ok(t.sent('bill_todos')[-1] == ('PATCH', {'id': 'eq.td-9'}, {'assignee_id': None}), 'Undo: nobody has it'); again = t.fail('bill_todos', 'PATCH'); t.press(take); t.until("() => !document.querySelector('#undo').hidden", why='it says so'); ok('is yours' not in t.said(), 'a save that fails is not called done', t.said()); t.see(take); again()
    next(x for x in t.rows('bill_todos') if x['id'] == 'td-9')['assignee_id'] = next(a['id'] for a in t.rec.data['advocates'] if a['full_name'].startswith('Saya')); k = len(t.sent('bill_todos')); t.press(take); t.told('Saya has this one already'); ok(len(t.sent('bill_todos')) == k, 'whoever was first keeps it'); t.done('a follow-up')

@test
def lead_live(p):
    def free(r): x = next(z for z in r.data['bills'] if z['bill_number'] == 'HB1732')['id']; r.data['bill_assignments'] = [a for a in r.data['bill_assignments'] if a['bill_id'] != x]
    t = Page(p, '#coalition/general-hiphi', live=free); me = t.rec.me['id']; take = TODO + '[data-do=lead][data-a="HB 1732"]'; n = 'HB 1732'; b = bill(t, n)['id']; ok('without a lead' in t.text(TODO + 'h2'), 'a bill nobody leads is counted', t.text(TODO + 'h2')); t.press(TODO + '.coalitions-more'); t.see(take)
    t.press(take); t.told(f'You lead {n}'); s = t.sent('bill_assignments'); body = s[0][2] if s else None; body = body[0] if isinstance(body, list) else body
    ok(len(s) == 1 and s[0][0] == 'POST' and s[0][1].get('on_conflict') == 'bill_id,advocate_id' and body == {'bill_id': b, 'advocate_id': me, 'is_lead': True}, 'Take it on a bill: one row, as v6 writes it', s)
    t.undo(); t.until("n => !window.__nextup.M.bill(n).leads.length", n, 'no lead again'); s = t.sent('bill_assignments')[-1]; ok(s[0] == 'DELETE' and s[1].get('bill_id') == f'eq.{b}' and me in s[1].get('advocate_id', ''), 'Undo takes only my row', s)
    again = t.fail('bill_assignments', 'POST'); t.press(f'{TODO}[data-do=lead][data-a="{n}"]'); t.until("() => !document.querySelector('#undo').hidden", why='it says so'); ok(f'You lead {n}' not in t.said() and not t.js("n => window.__nextup.M.bill(n).leads.length", n), 'a save that fails is not called done', t.said()); again(); t.done('a lead')

@test
def follow_live(p):
    F = V + '[data-do=coalitions-follow]'; mine = lambda t: next(a for a in t.rec.data['advocates'] if a['id'] == t.rec.me['id'])
    t = Page(p, '#coalition/heal', live=lambda r: None); heal = slug_of(t, 'heal')['id']; mine(t)['prefs'] = {**(mine(t).get('prefs') or {}), 'palette': 'changed on another screen'}; was = json.loads(json.dumps(mine(t)['prefs']))
    t.press(F); t.told('You follow Healthy Eating, Active Living'); s = t.sent('advocates'); ok(len(s) == 1 and s[0][0] == 'PATCH' and s[0][1]['id'] == f"eq.{t.rec.me['id']}" and s[0][2] == {'prefs': {**was, 'coalitions': [heal]}}, 'Follow: the whole settings as they are now, with this one in the list', s)
    ok('Following' in t.text(V + '.ln-facts'), 'the button says so'); t.undo(); t.until("() => document.querySelector('#v-coalition [data-do=coalitions-follow]').innerText.trim() === 'Follow'", why='Undo'); ok(mine(t)['prefs'] == was, 'Undo: the settings as they were', mine(t)['prefs'])
    again = t.fail('advocates', 'PATCH'); t.press(F); t.until("() => !document.querySelector('#undo').hidden", why='it says so'); ok('You follow' not in t.said() and t.text(F) == 'Follow', 'a save that fails is not called done', [t.said(), t.text(F)]); again(); t.done('follow')
    t = Page(p, '#coalition/heal', live=lambda r: None, email='kris@example.com'); every = [c['id'] for c in t.rec.data['campaigns']]; ok(t.text(F) == 'Following', 'whoever follows all follows this one'); t.press(F); t.told('You no longer follow Healthy Eating, Active Living'); got = mine(t)['prefs']['coalitions']
    ok(sorted(got) == sorted(i for i in every if i != heal), 'one switched off: the list of all the others', got); t.undo(); t.until("() => document.querySelector('#v-coalition [data-do=coalitions-follow]').innerText.trim() === 'Following'", why='Undo'); ok(mine(t)['prefs']['coalitions'] == 'all', 'Undo: all of them again', mine(t)['prefs']); t.done('all but one')

@test
def between_sessions(p):
    t = Page(p, '#coalitions', live=lambda r: None, on=datetime.datetime(2026, 8, 3, 19, 0)); t.see('.li-r'); ok('undefined' not in t.text('main') and 'NaN' not in t.text('main'), 'the list between two sessions', t.text('main')[:300])
    t.go('#coalition/heal', V + 'h1'); s = t.text('#v-coalition'); ok(not any(k in s for k in ('undefined', 'NaN', 'Ask by')) and 'nobody has asked about' not in s, 'nothing is asked for between two sessions', s[:500]); t.go('#coalition/heal/hearings', V + '.ln-open'); t.fits('between sessions'); t.done('between sessions')

with sync_playwright() as p:
    for n, f in T.items():
        if ONLY and n not in ONLY.split(','): continue
        print('--', n, flush=True)
        try: f(p)
        except Exception as e: ok(False, f'{n}: stopped', str(e)[:700])
print(f'{sum(res)} of {len(res)} passed'); sys.exit(0 if all(res) else 1)
