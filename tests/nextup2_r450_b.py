# Next Up 2, the repairs of the design review (R-450), part b: search from the start of a word, December, Bills and a legislator's page.
#   python3 tests/nextup2_r450_b.py [base] [--only=search,december,early,ink,numbers,space] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, datetime
from playwright.sync_api import sync_playwright
from nextup2_issues import practice, live, press, ok, res, at as to_list, CAL, SHOTS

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
        pg.keyboard.press('Enter'); pg.wait_for_timeout(700); ok('Stanley Chang' in pg.inner_text('main>.view:not([hidden])') and pg.evaluate('window.__nextup.APP.at.v') == 'legislator', f'{w}: and Enter opens him, not an approval', pg.evaluate('location.hash')); pg.evaluate('window.__nextup.APP.close()'); pg.wait_for_timeout(400)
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

# B10. What stops first stands first: by the day it stops, the nearest deadline is on top, each with its own day and name, and together they are all that need a hearing.
STOPS = """async () => { const L = await import('./nextup2/list.js'), C = await import('./nextup2/count.js'), M = window.__nextup.M, q = L.q('bills'), h = [...document.querySelectorAll('#v-bills .li-g h2')].filter(e => /^Must have a hearing by/.test(e.textContent)), g = C.byGate(C.ours(q.who === 'all' ? 'all' : 'me'));
  return { says: h.map(e => [e.firstChild.textContent.trim(), +e.querySelector('em').textContent, Math.round(e.getBoundingClientRect().top)]), want: g.map(x => [M.date(x.t), x.gate.name, x.list.length]), rows: L.rows('bills', q).filter(b => M.stands(b) !== 'set').map(b => b.number), first: g[0] && g[0].list.map(b => b.number), wide: document.documentElement.scrollWidth - innerWidth }; }"""
def early(p):
    b = p.chromium.launch()
    for w, h in SIZES:
        for who in ('KR', 'KV'):
            pg, errs = practice(b, who, w, h)
            for whose in ('me', 'all'):
                to_list(pg, f'#bills?who={whose}&group=by'); r = pg.evaluate(STOPS); shot(pg, f'{w}-{who}-{whose}-bills-by-the-day'); tag = f'{w} {who} {whose}'
                ok(len(r['says']) > 0 and all(d in s[0] and n in s[0] and k == s[1] for s, (d, n, k) in zip(r['says'], r['want'])), f'{tag}: each deadline with its day, its name and how many must have a hearing by then, soonest first', r)
                ok(set(r['rows'][:len(r['first'])]) == set(r['first']) and r['says'][0][2] < h, f'{tag}: what stops first stands first, on the first screen', [r['rows'][:4], r['first'], r['says'][:1]]); ok(r['wide'] <= 0, f'{tag}: nothing is wider than the page', r['wide'])
            ok(not errs, f'{w} {who}: no script error', errs[:3]); pg.context.close()
    b.close()

# B11. The words of a row are in the dark ink: the name, what comes next, who leads. Only the second line on a phone is quieter, and it can still be read (4.5 to 1).
INK = """() => { const lum = c => { const [r, g, b] = c.match(/[\\d.]+/g).map(Number).map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }, ink = getComputedStyle(document.body).color, out = []; document.querySelectorAll('#v-bills .li-r').forEach(r => r.querySelectorAll('.li-go, .li-l1, .li-l2').forEach(e => { if (e.matches('.li-go') && e.querySelector('.li-l1')) return; const c = getComputedStyle(e).color; out.push([e.innerText.slice(0, 40), e.matches('.li-l2') ? 1.05 / (lum(c) + .05) >= 4.5 : c === ink]); })); return out; }"""
def ink(p):
    b = p.chromium.launch()
    for w, h in SIZES:
        for who in ('KR', 'KV'):
            pg, errs = practice(b, who, w, h); seen = []
            for whose in ('me', 'all'):
                for g in ('', '&group=by'): to_list(pg, f'#bills?who={whose}{g}'); r = pg.evaluate(INK); seen += r; ok(all(x[1] for x in r), f'{w} {who} {whose}{g}: every row can be read, in the dark ink', [x for x in r if not x[1]][:5])
            ok(len(seen) > 60, f'{w} {who}: rows were there to look at', len(seen)); pg.context.close()
    b.close()

# (A bill that has its hearing and must still pass by Thursday stands before them, and is not one of these: round 2.)
# Every bill number in a list: after the bill's name and a comma, in the plain weight. A number that stands alone is the row's name.
NUMBERS = """sel => { const bad = []; let n = 0; document.querySelectorAll(sel).forEach(r => { if (!r.getClientRects().length) return; const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let t, before = ''; while (t = w.nextNode()) { const s = t.textContent; if (/^[HS][BCR]{1,2} \\d+$/.test(s.trim()) && before.trim()) { n++; const f = getComputedStyle(t.parentElement).fontWeight; if (f !== '400' && f !== getComputedStyle(document.body).fontWeight || !/, $/.test(before)) bad.push([r.textContent.trim().slice(0, 60), f, before.slice(-3)]); } before += s; } }); return { n, bad }; }"""
def numbers(p):
    b = p.chromium.launch()
    for w, h in SIZES:
        pg, errs = practice(b, 'KR', w, h)
        def look(name, sel, least=2): r = pg.evaluate(NUMBERS, sel); ok(r['n'] >= least and not r['bad'], f'{w} {name}: {r["n"]} numbers, all set the same way', [len(r['bad']), r['bad'][:4]])
        row = '#v-bills .li-r :is(.li-l1,.li-c:nth-child(2))'; look('Bills', row, 20)
        for v in ('by', 'lead', 'issue'): to_list(pg, f'#bills?who=me&group={v}'); look(f'Bills, by {v}', row, 20)
        to_list(pg, '#bills/testimony'); look('Testimony', '#v-bills-testimony .li-r :is(.li-l1,.li-c:nth-child(1))', 4)
        to(pg, 'ahead'); look('Ahead', '#v-ahead .ah-row>button:first-child', 2)
        for s in pg.evaluate("(() => { const M = window.__nextup.M, l = M.issueNames().map(n => [M.slug(n), M.billsOn(n).filter(b => M.plain(b.name) !== M.plain(n))]); return [l.slice().sort((a, b) => b[1].filter(x => x.stage !== 'stopped').length - a[1].filter(x => x.stage !== 'stopped').length)[0][0], l.slice().sort((a, b) => b[1].length - a[1].length)[0][0]]; })()"):
            to(pg, f'issue/{s}/bills'); shot(pg, f'{w}-issue-{s[:20]}'); look(f'issue {s}', '#v-issue .is-nm')
        to(pg, 'legislator/206/bills'); shot(pg, f'{w}-legislator'); look('a legislator, where they stand', '#v-legislator .ct-who>.p-go'); to(pg, 'legislator/206/about'); look('a legislator, introduced', '#v-legislator .pn-intro .people-bill')
        to(pg, 'next-up'); 
        if w < 1000: press(pg, 'header>nav>[data-of=find]', 400)
        else: pg.locator('#find-box').click()
        pg.locator('#find-box').fill('tobacco'); pg.wait_for_timeout(700); look('search', '#find-list .s-t', 3)
        ok(not errs, f'{w}: no script error', errs[:3]); pg.context.close()
        # The lists in panels: the team's day, other possible action items, what is new. The number is plain there too. The page takes no press in its first moment, hence the wait.
        for who, name, opener in (('NH', 'Team', ''), ('KR', 'Other possible action items', "leaf('other')"), ('KR', 'Hearing posted', 'verbs.sinceall()')):
            pg, errs = practice(b, who, w, h, '#next-up'); pg.wait_for_timeout(1200)
            # On a slow machine that first moment is longer and the press is lost: press again until the panel is there, then wait for its rows (red on GitHub on 30 Dec, green here).
            for _ in range(8):
                if pg.locator('#leaf').is_visible() or pg.locator('#v-picture-team').is_visible(): break
                pg.evaluate("() => window.__nextup.APP.to('#picture/team')") if name == 'Team' else pg.evaluate(f'() => {{ window.__nextup.APP.{opener}; }}'); pg.wait_for_timeout(800)
            for _ in range(20):
                if pg.locator('.p-row .num:visible,.p-one-said .num:visible,.p-job .p-name .num:visible,.sn-row .num:visible,.team-rows .num:visible,.team-rows .nb:visible').count() > 2: break
                pg.wait_for_timeout(400)
            l = pg.evaluate("() => [...document.querySelectorAll('.p-row .num,.p-one-said .num,.p-job .p-name .num,.sn-row .num,.team-rows .num,.team-rows .nb')].filter(e => e.getClientRects().length).map(e => [e.innerText, getComputedStyle(e).fontWeight])")
            ok(len(l) > 2 and all(x[1] == '500' for x in l), f'{w} {name}: {len(l)} numbers, all plain', l[:5]); shot(pg, f'{w}-numbers-{name[:5]}'); pg.context.close()
    b.close()

# Your card and the lines about the others who ask do not touch.
def space(p):
    b = p.chromium.launch()
    for w, h in SIZES:
        for who, leg in (('KR', '206'), ('KR', '189'), ('KV', '206')):
            pg, errs = practice(b, who, w, h, f'#legislator/{leg}/bills'); d = pg.evaluate("(() => { const a = document.querySelector('#v-legislator .pn-also'), c = a && (a.previousElementSibling || a.closest('.ln-open').firstElementChild); return c && c.matches('.pn-ask,.pn-near,h1,h2') ? Math.round(a.getBoundingClientRect().top - c.getBoundingClientRect().bottom) : null; })()")
            ok(d is not None and 16 <= d <= 56, f'{w} {who} {leg}: space between what is yours, or the heading, and the others', d)
            if SHOTS: pg.evaluate("document.querySelector('#v-legislator .pn-also').scrollIntoView({ block: 'center' })"); shot(pg, f'{w}-{who}-{leg}-others')
            pg.context.close()
    b.close()

if __name__ == '__main__':
    only = next((a[7:].split(',') for a in sys.argv if a.startswith('--only=')), None)
    with sync_playwright() as p:
        for f in (search, december, early, ink, numbers, space):
            if not only or f.__name__ in only: print('--', f.__name__); f(p)
    print(f'{sum(res)} of {len(res)} pass'); sys.exit(0 if all(res) else 1)
