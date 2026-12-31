# Next Up 2, the repairs of the design review (R-450), part b: search from the start of a word, December, Bills and a legislator's page.
#   python3 tests/nextup2_r450_b.py [base] [--only=search,december,early,ink,numbers,space] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, datetime
from playwright.sync_api import sync_playwright
from nextup2_issues import practice, live, press, ok, res, PICK, CAL, SHOTS

SIZES = ((1440, 900), (390, 844))
def shot(pg, name):
    if SHOTS: pg.screenshot(path=f'{SHOTS}/{name}.png')
def to(pg, at): pg.evaluate("v => { location.hash = '#' + v; }", at); pg.wait_for_timeout(600)

# A3. A word is matched from its start; a legislator, a colleague or a committee of that name comes first.
FOUND = """async q => (await import('./nextup2/find.js')).search(q).map(x => ({ type: x.type, title: x.title, id: String(x.id) }))"""
def search(p):
    b = p.chromium.launch()
    for w, h in SIZES:
        pg, errs = practice(b, 'KR', w, h, '#next-up'); find = lambda q: pg.evaluate(FOUND, q)
        def typed(q):
            if w < 1000: press(pg, 'header>nav>[data-of=find]', 400)
            else: pg.locator('#find-box').click()
            pg.locator('#find-box').fill(q); pg.wait_for_timeout(600); return [' '.join(x.split()) for x in pg.locator('#find-list [role=option]').all_inner_texts()]
        r = typed('chang'); shot(pg, f'{w}-search-chang'); ok(r and r[0].startswith('Sen. Stanley Chang'), f'{w}: "chang" finds Sen. Chang first', r[:3])
        pg.keyboard.press('Enter'); pg.wait_for_timeout(700); ok(pg.locator('#leaf').is_visible() and 'Stanley Chang' in pg.inner_text('#leaf'), f'{w}: and Enter opens him, not an approval', pg.evaluate('location.hash')); pg.evaluate('window.__nextup.APP.close()'); pg.wait_for_timeout(400)
        for q, name in (('finance', 'Finance'), ('health', 'Health'), ('ways', 'Ways and Means')):
            r = find(q); ok(r and r[0]['type'] == 'committee' and name in r[0]['title'], f'{w}: "{q}" finds the committee first', r[:3])
        shown = typed('health'); shot(pg, f'{w}-search-health'); ok('Health' in shown[0] and 'chair' in shown[0].lower(), f'{w}: "health" on the screen begins with the committee', shown[:2]); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        own = pg.evaluate("n => { const b = window.__nextup.M.bill(n); return `${b.name} ${b.about || ''} ${b.raw.description || ''} ${b.raw.title || ''} ${b.issues.map(i => i.name).join(' ')} ${window.__nextup.M.place(b)}`; }", 'HB 756'); ok('Flavored' in own, f'{w}: the test reads a bill', own[:80])
        odd = pg.evaluate("""async () => { const M = window.__nextup.M, f = (await import('./nextup2/find.js')).search, bad = []; for (const q of ['ways', 'come', 'port', 'able', 'inane']) f(q).filter(x => x.type === 'bill').forEach(x => { const b = M.bill(x.id), t = M.plain(`${b.number} ${b.name} ${b.short} ${b.about || ''} ${b.raw.description || ''} ${b.raw.title || ''} ${b.issues.map(i => i.name).join(' ')} ${b.leads.join(' ')} ${M.place(b)} ${b.at.join(' ')}`); if (!t.split(/[^a-z0-9]+/).some(k => k.startsWith(q))) bad.push(q + ' ' + x.id); }); return bad; }""")
        ok(not odd, f'{w}: no bill is found by the inside of a word', [len(odd), odd[:5]])
        out = pg.evaluate("""async () => (await import('./nextup2/find.js')).search('ways', { outside: [{ bill_number: 'HB9991', title: 'RELATING TO PATHWAYS.', description: '' }, { bill_number: 'HB9992', title: 'RELATING TO WAYS.', description: '' }] }).filter(x => x.type === 'untracked').map(x => x.id)"""); ok(out == ['HB 9992'], f'{w}: nor a bill that is not on our list', out)
        for q, want in (('756', 'HB 756'), ('hb 756', 'HB 756'), ('cigarette', 'HB 2121'), ('2121', 'HB 2121'), ('flavored tobacco', 'HB 756'), ('tobacco, flavored', 'HB 756')):
            r = find(q); ok(any(x['id'] == want for x in r if x['type'] == 'bill'), f'{w}: "{q}" still finds {want}', r[:3])
        ok(not find('?') and not find('- /'), f'{w}: a sign alone finds nothing', len(find('?')))
        slow = pg.evaluate("async () => { const f = (await import('./nextup2/find.js')).search; f('tax'); const t = performance.now(); ['chang', 'health', 'tobacco', 'ways', 'credit'].forEach(q => f(q)); return Math.round((performance.now() - t) / 5); }"); print(f'    {w}: {slow} ms a search')
        # Bills that are not on our list are asked for word by word; a slash or an apostrophe between the words loses none of them (R-451).
        far = lambda q: pg.evaluate("async q => { const o = (await import('./nextup2/fetched.js')).searchPractice(q); return (await import('./nextup2/find.js')).search(q, { outside: o }).filter(x => x.type === 'untracked').map(x => x.id); }", q)
        a, c, d = far('health/care'), far('health care'), far("children's health"); ok(len(a) > 20 and a == c, f'{w}: "health/care" finds what "health care" finds', [len(a), len(c)]); ok('HB 1402' in d and d == far('children’s health'), f'{w}: "children\'s health" finds HB 1402', d)
        r = typed('health/care'); ok(not any(x.startswith('Nothing') for x in r) and len(r) > 3, f'{w}: and on the screen', r[:3]); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        r = find('lead hb 756'); ok(r and r[0]['type'] == 'do', f'{w}: "lead hb 756" is still something to do', r[:2])
        r = find('kevin'); ok(r and r[0]['type'] == 'person', f'{w}: a colleague named in full is first', r[:2])
        ok(not errs, f'{w}: no script error', errs[:3]); pg.context.close()
    b.close()

# B6. After one session and before the next: when it opens, not that it is over. With no date on the calendar it still says over.
def december(p):
    def loaded(rec):
        for x in rec.data['bills']:
            if x.get('stage') != 'enacted': x['stage'] = 'dead'
        rec.data['session_calendar'] += [{'session_year': 2027, 'opening_day': '2027-01-20', 'sine_die': '2027-05-07', 'off_days': []}]
        rec.data['session_deadlines'] += [{'session_year': 2027, 'key': k, 'label': l, 'deadline_date': f'2027-{d}', 'gates': [], 'sort_order': i + 1, 'chamber': c, 'bills': None, 'replaces': None} for i, (k, l, d, c) in enumerate(CAL)]
    for w, h in SIZES:
        for on, setup, want, no in ((datetime.datetime(2026, 12, 16, 19, 0), loaded, 'The session opens Wed 20 January', 'The session is over'), (datetime.datetime(2026, 7, 1, 19, 0), None, 'The session is over', 'The session opens')):
            b, pg, rec, _, errs = live(p, on, setup, w, h); tag = f'{w} {on:%B}'
            slug = pg.evaluate("(() => { const M = window.__nextup.M; const n = M.issueNames().find(x => M.issueStands(M.billsOn(x), { over: true }).head.startsWith('The session')); return n && M.slug(n); })()")
            for at, sel in (('ahead', '#v-ahead'), ('bills', '#v-bills'), (f'issue/{slug}', '#v-issue')):
                to(pg, at); t = ' '.join(pg.inner_text(sel).split()); shot(pg, f'{w}-{on:%B}-{at.split("/")[0]}'.lower()); ok(want in t and no not in t and t.count('20 January') < 2, f'{tag}, {at.split("/")[0]}: "{want}", once', t[:260])
            ok(not errs, f'{tag}: no script error', errs[:2]); b.close()

# B10. What is due before the chosen deadline stands over the three fields.
EARLY = """() => { const M = window.__nextup.M, s = document.querySelector('#v-bills [data-list="first"]'), y = e => e ? Math.round(e.getBoundingClientRect().top) : null, g = document.querySelector('#v-bills .bd-way [aria-pressed=true]')?.dataset.a, sc = document.querySelector('#v-bills .pick [data-of=who][aria-pressed=true]').dataset.a;
  return { n: M.board(sc, g).first.length, top: y(s), end: s && Math.round(s.getBoundingClientRect().bottom), way: Math.round(document.querySelector('#v-bills .bd-way').getBoundingClientRect().bottom), cols: y(document.querySelector('#v-bills .bd-counts')?.offsetParent ? document.querySelector('#v-bills .bd-counts') : document.querySelector('#v-bills .bd-cols')), rows: s ? [...s.querySelectorAll('.ln')].map(x => x.dataset.b) : [], text: s ? s.innerText.replace(/\\s+/g, ' ') : '', wide: document.querySelector('#v-bills .bl').scrollWidth - document.querySelector('#v-bills .bl').clientWidth }; }"""
def early(p):
    b = p.chromium.launch()
    for w, h in SIZES:
        pg, errs = practice(b, 'KR', w, h); r = pg.evaluate(EARLY); shot(pg, f'{w}-bills-early')
        ok(r['n'] == 1 and r['rows'] == ['SB 3025'] and r['way'] <= r['top'] and r['end'] <= r['cols'], f'{w}: Kris, Lateral: SB 3025, due before it, stands under the dates and over the fields', r)
        ok('Triple filing' in r['text'] and 'Thu 19 March' in r['text'], f'{w}: with the deadline it has', r['text'])
        ok(r['end'] <= h, f'{w}: on the first screen', r)
        press(pg, '#v-bills .bd-way [data-a=second_decking]', 600); r = pg.evaluate(EARLY); shot(pg, f'{w}-bills-early-decking')
        ok(r['n'] == 30 and r['end'] <= r['cols'] and len(r['rows']) == 3, f'{w}: Decking: thirty come before it, and three are shown', r)
        if pg.locator('#v-bills [data-list="first"] [data-do=billsmore]').count(): press(pg, '#v-bills [data-list="first"] [data-do=billsmore]', 500)
        r = pg.evaluate(EARLY); ok(len(r['rows']) == 30, f'{w}: the rest is a press away', len(r['rows'])); ok(r['wide'] <= 0, f'{w}: nothing is wider than the page', r['wide'])
        ok(not errs, f'{w}: no script error', errs[:3]); pg.context.close()
        pg, errs = practice(b, 'KV', w, h); r = pg.evaluate(EARLY); ok(r['n'] == 0 and r['top'] is None, f'{w}: Kevin, nothing earlier: no list', r); pg.context.close()
    b.close()

# B11. What is yours to do is in the dark ink, on the blue of a hearing and on the green of done.
INK = """() => { const M = window.__nextup.M, ink = getComputedStyle(document.body).color, out = []; document.querySelectorAll('#v-bills :is(.bd-set,.bd-past) .bd-one').forEach(r => { const all = document.createTreeWalker(r.querySelector('.bd-say') || document.createElement('i'), NodeFilter.SHOW_TEXT); let t; while (t = all.nextNode()) { const s = t.textContent.trim(); if (/^(You, |You ask|With you|Ask for )/.test(s) && (!/^Ask for/.test(s) || M.askIsMine(M.bill(r.dataset.b)))) out.push([r.dataset.b, s, getComputedStyle(t.parentElement).color === ink]); else if (/^(Hearing|With )/.test(s)) out.push([r.dataset.b, s, getComputedStyle(t.parentElement).color !== ink]); } }); return out; }"""
def ink(p):
    b = p.chromium.launch()
    for w, h in SIZES:
        for who in ('KR', 'KV'):
            pg, errs = practice(b, who, w, h); seen = []
            for whose in ('mine', 'all'):
                press(pg, PICK % whose, 400)
                for g in ('second_lateral', 'second_decking'): press(pg, f'#v-bills .bd-way [data-a={g}]', 500); r = pg.evaluate(INK); seen += r; ok(all(x[2] for x in r), f'{w} {who} {whose} {g}: yours in ink, a hearing and a colleague in the colour of the field', [x for x in r if not x[2]][:5])
            ok(sum(x[1].startswith(('You', 'With you', 'Ask for')) for x in seen) > 1 and any(x[1].startswith('Hearing') for x in seen), f'{w} {who}: both were there to look at', len(seen)); pg.context.close()
    b.close()

# Every bill number in a list: after the bill's name and a comma, in the plain weight. A number that stands alone is the row's name.
NUMBERS = """sel => { const bad = []; let n = 0; document.querySelectorAll(sel).forEach(r => { if (!r.getClientRects().length) return; const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let t, before = ''; while (t = w.nextNode()) { const s = t.textContent; if (/^[HS][BCR]{1,2} \\d+$/.test(s.trim()) && before.trim()) { n++; const f = getComputedStyle(t.parentElement).fontWeight; if (f !== '400' && f !== getComputedStyle(document.body).fontWeight || !/, $/.test(before)) bad.push([r.textContent.trim().slice(0, 60), f, before.slice(-3)]); } before += s; } }); return { n, bad }; }"""
def numbers(p):
    b = p.chromium.launch()
    for w, h in SIZES:
        pg, errs = practice(b, 'KR', w, h)
        def look(name, sel, least=2): r = pg.evaluate(NUMBERS, sel); ok(r['n'] >= least and not r['bad'], f'{w} {name}: {r["n"]} numbers, all set the same way', [len(r['bad']), r['bad'][:4]])
        look('Bills, Deadlines', '#v-bills :is(.bd-nm,.ln-nm)', 20)
        for v in ('lead', 'issue'): press(pg, PICK % v, 500); look(f'Bills, {v}', '#v-bills .ln-nm', 4)
        to(pg, 'ahead'); look('Ahead', '#v-ahead .bd-nm', 10)
        for s in pg.evaluate("(() => { const M = window.__nextup.M, l = M.issueNames().map(n => [M.slug(n), M.billsOn(n)]); return [l.slice().sort((a, b) => b[1].filter(x => x.stage !== 'stopped').length - a[1].filter(x => x.stage !== 'stopped').length)[0][0], l.slice().sort((a, b) => b[1].length - a[1].length)[0][0]]; })()"):
            to(pg, 'issue/' + s); shot(pg, f'{w}-issue-{s[:20]}'); look(f'issue {s}', '#v-issue :is(.is-nm,.is-st>span:first-child,.is-hear>span)')
        to(pg, 'legislator/206'); shot(pg, f'{w}-legislator'); look('a legislator, where they stand', '#v-legislator .ct-who>.p-go'); look('a legislator, introduced', '#v-legislator .pn-intro .p-one-said')
        to(pg, 'next-up'); 
        if w < 1000: press(pg, 'header>nav>[data-of=find]', 400)
        else: pg.locator('#find-box').click()
        pg.locator('#find-box').fill('tobacco'); pg.wait_for_timeout(700); look('search', '#find-list .s-t', 4)
        ok(not errs, f'{w}: no script error', errs[:3]); pg.context.close()
        # The lists in panels: the team's day, other possible action items, what is new. The number is plain there too. The page takes no press in its first moment, hence the wait.
        for who, name, opener in (('NH', 'Team', 'header>nav>[data-of=picture]'), ('KR', 'Other possible action items', 'text=Other possible'), ('KR', 'Hearing posted', 'text=Hearing posted')):
            pg, errs = practice(b, who, w, h, '#next-up'); pg.wait_for_timeout(1200)
            # On a slow machine that first moment is longer and the press is lost: press again until the panel is there, then wait for its rows (red on GitHub on 30 Dec, green here).
            for _ in range(8):
                if pg.locator('#leaf').is_visible() or pg.locator('#v-picture').is_visible(): break
                pg.locator(opener).first.click(); pg.wait_for_timeout(800)
            for _ in range(20):
                if pg.locator('.p-row .num:visible,.p-one-said .num:visible,.p-job .p-name .num:visible,.sn-row .num:visible').count() > 2: break
                pg.wait_for_timeout(400)
            l = pg.evaluate("() => [...document.querySelectorAll('.p-row .num,.p-one-said .num,.p-job .p-name .num,.sn-row .num')].filter(e => e.getClientRects().length).map(e => [e.innerText, getComputedStyle(e).fontWeight])")
            ok(len(l) > 2 and all(x[1] == '500' for x in l), f'{w} {name}: {len(l)} numbers, all plain', l[:5]); shot(pg, f'{w}-numbers-{name[:5]}'); pg.context.close()
    b.close()

# Your card and the lines about the others who ask do not touch.
def space(p):
    b = p.chromium.launch()
    for w, h in SIZES:
        for who, leg in (('KR', '206'), ('KR', '189'), ('KV', '206')):
            pg, errs = practice(b, who, w, h, f'#legislator/{leg}'); d = pg.evaluate("(() => { const a = document.querySelector('#v-legislator .pn-also'), c = a && a.previousElementSibling; return c && c.matches('.pn-ask') ? Math.round(a.getBoundingClientRect().top - c.getBoundingClientRect().bottom) : null; })()")
            ok(d is not None and 16 <= d <= 32, f'{w} {who} {leg}: space between your card and the others', d)
            if SHOTS: pg.evaluate("document.querySelector('#v-legislator .pn-also').scrollIntoView({ block: 'center' })"); shot(pg, f'{w}-{who}-{leg}-others')
            pg.context.close()
    b.close()

if __name__ == '__main__':
    only = next((a[7:].split(',') for a in sys.argv if a.startswith('--only=')), None)
    with sync_playwright() as p:
        for f in (search, december, early, ink, numbers, space):
            if not only or f.__name__ in only: print('--', f.__name__); f(p)
    print(f'{sum(res)} of {len(res)} pass'); sys.exit(0 if all(res) else 1)
