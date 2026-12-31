# The design review of Next Up (R-450), the repairs of the front page: A1, A2, B5, B7, B8, B9, "Late" as a word and "Approve by".
# The practice copy on its Monday 16 March 2026, 9:00 AM (?demo=1&as=..). Helpers from nextup2_todo.py.
#   python3 tests/nextup2_r450_a.py [base] [--only=name,name] [--shots=folder]     base defaults to http://127.0.0.1:8833
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'nextup2_todo.py').read_text().split('\nTITLES = ')[0])      # Practice, ok, test; its tests are not run
BOTH = (LAPTOP, PHONE)
ROWS = """() => { const seen = e => e.getClientRects().length, box = document.querySelector('#v-next-up .nx-rows'), all = [...box.querySelectorAll('.nx-row')], words = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const cross = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3, bad = [];
  all.forEach((x, i) => { const r = x.getBoundingClientRect(), w = [...x.querySelectorAll('h2,.name,.by,.nx-whom')].filter(seen).map(words), n = x.innerText.replace(/\\s+/g, ' ').slice(0, 60);
    if (w.some(q => q.top < r.top - 1 || q.bottom > r.bottom + 1 || q.right > r.right + 1)) bad.push('out of its row: ' + n); if (w.some((q, k) => w.slice(k + 1).some(z => cross(q, z)))) bad.push('over each other: ' + n);
    if (i && r.top < all[i - 1].getBoundingClientRect().bottom - 1) bad.push('rows overlap: ' + n); });
  box.scrollTop = 1e6; const l = all[all.length - 1]; l.scrollIntoView({ block: 'nearest' }); const e = l.getBoundingClientRect(), b = box.getBoundingClientRect(); if (e.bottom > b.bottom + 1 || e.bottom > innerHeight) bad.push('the last row cannot be reached');
  return [all.length, bad]; }"""

@test
def later_can_be_read(p):
    """A1: rows as tall as their words, and the column scrolls"""
    for size in (LAPTOP, (1280, 720), (1366, 768), (1100, 700), (1920, 1080), PHONE):
        for who in ('KR', 'JN') if size == LAPTOP else ('KR',):
            t = Practice(p, who, size)
            if who == 'KR':
                n, bad = t.pg.evaluate(ROWS); ok(n >= 4 and not bad, f'{who} {size[0]}: the rows can be read before Later is opened', bad); t.press('#v-next-up .nx-later')
                t.shot(f'later-{size[0]}'); n, bad = t.pg.evaluate(ROWS); ok(n == 9 and not bad, f'{who} {size[0]}: and all nine after it', [n, bad]); ok(t.text('#v-next-up .nx-later') == 'Show fewer', f'{who} {size[0]}: Show fewer is there')
                ok(t.js("return document.documentElement.scrollWidth <= innerWidth"), f'{who} {size[0]}: nothing hangs out at the side')
            t.done(f'later {who} {size[0]}')

@test
def approved_ends(p):
    """A2: Next Up, another page and another job each end "Approved"; a second press at once still approves nothing"""
    for size in BOTH:
        w = size[0]
        def approve():
            t = Practice(p, 'KR', size); t.go('next-up', 'dd1'); t.press('#v-next-up .open [data-do=main]', 900); ok(t.text('#v-next-up h1') == 'Approved' and t.pg.locator('#v-next-up .open [data-do=undo]').count() == 1, f'{w}: it rests on Approved, with Undo', t.text('#v-next-up h1')); return t
        t = approve(); t.press('nav>[href="#next-up"]'); s = t.text('#v-next-up .open'); ok('Approved' not in s and 'SB 3025' in s, f'{w}: pressing Next Up shows the next job', s[:120])
        ok(t.pg.locator('#v-next-up .past [data-do=undo]').count() == 1, f'{w}: and what was approved can still be undone'); t.shot(f'after-approved-{w}'); t.done(f'nav {w}')
        t = approve(); t.press('nav>[href="#week"]'); t.press('#v-week [data-do=job][data-a=dd2]'); s = t.text('#v-next-up .open'); ok('HB 1562' in s and 'Approved' not in s, f'{w}: another bill’s card in Week opens that job', s[:120]); t.done(f'week {w}')
        t = approve(); t.press('nav>[href="#bills"]'); t.press('nav>[href="#next-up"]'); s = t.text('#v-next-up .open'); ok('Approved' not in s, f'{w}: leaving the page ends it', s[:120]); t.done(f'leaving {w}')
        t = approve(); t.go('bill', 'HB 1523'); t.pg.go_back(); t.pg.wait_for_timeout(900); s = t.text('#v-next-up .open'); ok('Approved' not in s and s, f'{w}: also by Back', s[:120]); t.done(f'back {w}')
        t = Practice(p, 'JN', size); t.go('next-up', 'dd1'); b = t.pg.locator('#v-next-up .open [data-do=main]').bounding_box(); x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2; n = t.js('return M.logOf().length')
        t.pg.mouse.click(x, y); t.pg.wait_for_timeout(120); t.pg.mouse.click(x, y); t.pg.wait_for_timeout(900); ok(t.js('return M.logOf().length') == n + 1 and t.text('#v-next-up h1') == 'Approved', f'{w}: a second press at once does nothing', t.text('#v-next-up h1')); t.done(f'twice {w}')

@test
def hour_left(p):
    """B5: your own deadline within two hours is marked, also at the top of the phone. Since R-451 the one the Capitol closes within two hours comes first, before what is late (FINDINGS 1)"""
    for size in BOTH:
        w = size[0]; t = Practice(p, 'KR', size); row = lambda i: t.text(f'#v-next-up .nx-row[data-k="job:{i}"]')
        n = t.text('#v-next-up .open'); ok('SB 3025' in n and 'closes in 1 hour' in n and '2 hours left' in row('dd1'), f'{w}: 10:00 is the job in front and says so, 11:00 is marked', [n[:120], row('dd1')]); ok(' left' not in row('dd10'), f'{w}: 4:00 PM is not', row('dd10'))
        ok(t.js("return [...document.querySelectorAll('#v-next-up .stage [data-k^=\"job:\"]')].map(e => e.dataset.k.slice(4)).join()") == 'dd5,dd2,dd1,' + t.js("return M.nextUp().slice(3, 5).map(j => j.id).join()"), f'{w}: what closes first, then what is late, then the others by time'); t.shot(f'front-{w}')
        top = '#v-next-up .nx-count [data-do=nx-open]'
        if w > 999: ok(not t.pg.locator(top).count() or not t.pg.locator(top).is_visible(), 'on the laptop the row says it, and the margin does not say it again')
        else:
            ok(t.text(top) == 'HB 1523: 2 hours left', 'the top of the phone names the next one', t.text('#v-next-up .nx-count')); b = t.pg.locator(top).bounding_box(); ok(b['y'] + b['height'] < 200 and b['height'] >= 44 and b['x'] + b['width'] <= 390, 'in sight, and as large as a finger', b)
            l = t.pg.locator('#v-next-up .open .acts>.btn').last.bounding_box(); ok(l['y'] + l['height'] < t.pg.locator('nav').bounding_box()['y'], 'the open job’s buttons are still in the first screen', l)
            t.press(top); ok('HB 1523' in t.text('#v-next-up .open .head'), 'a press opens it', t.text('#v-next-up .open')[:100]); ok('HB 1523' not in t.text('#v-next-up .nx-count'), 'and then it is not said twice', t.text('#v-next-up .nx-count'))
        t.done(f'KR {w}')
        t = Practice(p, 'JN', size); s = t.text('#v-next-up .open .time'); ok('2 hours left' in s, f'{w}: the open job says it too', s); t.done(f'JN {w}')
        t = Practice(p, 'PH', size); s = t.text('#v-next-up'); ok('closes in 30 minutes' in s and '30 minutes left' not in s, f'{w}: and never twice', s[:300]); t.done(f'PH {w}')

@test
def short_phone(p):
    """B5 and B8 on a phone with little height: the two marks stay in sight, and so does the first button (R-451)"""
    for size in ((390, 664), (360, 640), (320, 640), (320, 568), (375, 667)):
        t = Practice(p, 'KR', size); n = f'{size[0]}x{size[1]}'; size[1] < 600 and t.go('next-up', 'dd2'); bar = t.pg.locator('nav').bounding_box()['y']
        for sel, say in (('.nx-mine', 'SB 3025: 1 hour left' if size[1] < 600 else 'HB 1523: 2 hours left'), ('.nx-hot:not(.nx-mine)', 'Patti: SB 3234, 30 minutes left')):
            e = t.pg.locator(f'#v-next-up .nx-count {sel}'); b = e.is_visible() and e.bounding_box(); ok(b and b['y'] + b['height'] < 160 and b['x'] >= 0 and t.text(f'#v-next-up .nx-count {sel}') == say, f'{n}: "{say}" at the top', b)
        ok(t.text('#v-next-up .nx-count').startswith('10'), f'{n}: with the count'); b = t.pg.locator('#v-next-up .open .acts>.btn').first.bounding_box(); ok(b['y'] + b['height'] <= bar, f'{n}: the first button over the menu', [b, bar])
        ok(t.pg.locator('#v-next-up .nx-since .sn-one').is_visible() and t.pg.locator('#v-next-up .nx-msg').first.is_visible(), f'{n}: the message and what is new are still on the page'); t.shot(f'short-{n}'); t.done(n)

@test
def nobody_goes(p):
    """B7: nobody is going to today's hearing: said on the job's card, with "I'm going"; the quiet list keeps its name"""
    for size in BOTH:
        w = size[0]; t = Practice(p, 'KR', size); t.go('next-up', 'dd2'); s = t.text('#v-next-up .open'); ok('Nobody is going yet' in s and 'I’m going' in s, f'{w}: said on the card, with the button', s[-200:]); ok(t.text('#v-next-up .foot button.nx-other') == 'Other possible action items', f'{w}: the quiet list keeps its name')
        if w > 999: r = t.js("const e = document.querySelector('#v-next-up .open .words'); return [e.clientHeight, e.scrollHeight]"); ok(r[1] - r[0] <= 6, f'{w}: and the whole of a short testimony is still in sight', r)
        t.pg.locator('#v-next-up .open .sheet').evaluate("e => e.scrollIntoView({ block: 'end' })"); t.shot(f'nobody-{w}')
        g = t.pg.locator('#v-next-up .open [data-do=nx-going]')
        if g.count():
            ok(g.bounding_box()['height'] >= (44 if w < 1000 else 32), f'{w}: large enough to press', g.bounding_box()); t.press('#v-next-up .open [data-do=nx-going]'); ok('Nobody is going' not in t.text('#v-next-up .open'), f'{w}: pressed, it is gone'); ok('You are going: 1:10 PM' in t.text('#v-next-up .stage'), f'{w}: and the page says you go', t.text('#v-next-up .stage')[-300:])
            t.press('#undo [data-do=undo]'); ok('Nobody is going yet' in t.text('#v-next-up .open'), f'{w}: Undo takes it back')
        t.done(f'KR {w}')
        t = Practice(p, 'KV', size); ok('Nobody is going' not in t.text('#v-next-up .open'), f'{w}: tomorrow’s hearing says nothing of it'); t.done(f'KV {w}')

@test
def names_the_bill(p):
    """B8: the alert about a teammate always names the bill"""
    for who in ('KR', 'JN'):
        t = Practice(p, who, PHONE); s = t.text('#v-next-up .nx-hot:not(.nx-mine)'); ok(s == 'Patti: SB 3234, 30 minutes left', f'{who} 390: the line at the top', s); b = t.pg.locator('#v-next-up .nx-hot:not(.nx-mine)').bounding_box(); ok(b['x'] >= 0 and b['x'] + b['width'] <= 390, f'{who} 390: whole', b); t.done(f'{who} 390')
        for size in (LAPTOP, (1280, 720), (1100, 700)): t = Practice(p, who, size); s = t.text('#v-next-up .nx-urgent'); ok(s.count('SB 3234') == 1 and '30 minutes left' in s and 'Patti' in s, f'{who} {size[0]}: the card in the margin', s); t.shot(f'alert-{who}-{size[0]}'); t.done(f'{who} {size[0]}')
    for size in BOTH: t = Practice(p, 'JN', size); s = t.text('#v-next-up .nx-more-late'); ok('Kris, HB 1562, and Kevin, SB 3076, are behind too' in s, f'JN {size[0]}: the others who are behind, each with the bill', s); t.done(f'JN others {size[0]}')

@test
def whose_time(p):
    """B9: what waits for approval says whose time it is, and "2 waiting" opens those two"""
    t = Practice(p, 'KV'); s = t.text('#v-next-up .others'); ok('approve by 11:00 AM today' in s and 'You file by 3:00 PM today' in s, 'KV 1440: each says who has until when', s); t.shot('waits-KV'); t.done('KV 1440')
    for size in BOTH:
        w = size[0]; t = Practice(p, 'KR', size); s = t.text('#v-next-up .others'); ok('the first by 10:00 AM tomorrow. You file the first by 1:00 PM tomorrow' in s, f'KR {w}: whose time, on one line: the approver’s and yours', s)
        ok(t.js("const e = document.querySelector('#v-next-up .others'), r = document.createRange(); r.selectNodeContents(e.querySelector('.cover')); const a = r.getBoundingClientRect(), b = e.getBoundingClientRect(); return a.top >= b.top && a.bottom <= b.bottom"), f'KR {w}: and the words fit in the field')
        for who, bills in (('KR', ('HB 1591', 'HB 1875')), ('KV', ('HB 1523', 'HB 1573'))):
            t = t if who == 'KR' else Practice(p, who, size); t.press('#v-next-up .others .cover', 1100); t.shot(f'two-{who}-{w}')
            seen = t.js("return [...document.querySelectorAll('#v-bills-testimony .li-r')].filter(e => { const r = e.getBoundingClientRect(), v = document.querySelector('#v-bills-testimony .li-main').getBoundingClientRect(); return r.top >= v.top - 1 && r.bottom <= Math.min(v.bottom, innerHeight); }).map(e => e.querySelector('.nb').textContent)")
            ok(tuple(seen) == bills, f'{who} {w}: "2 waiting" opens those two, first on the page', seen[:5])
            if who == 'KV': ok('Approve it by 11:00 AM' in t.text('#v-bills-testimony'), f'KV {w}: and the list says approve by')
            t.done(f'{who} {w}')
    t = Practice(p, 'KV', PHONE); s = t.text('#v-next-up .others'); ok('the first by 11:00 AM today. You file the first by 3:00 PM today' in s, 'KV 390: the approver’s 11:00 AM is there on the phone', s); t.done('KV 390')
    for size in ((1280, 720), (1100, 700)): t = Practice(p, 'KR', size); r = t.js("const a = document.querySelector('#v-next-up .others .cover').getBoundingClientRect(), b = document.querySelector('#v-next-up .others').getBoundingClientRect(); return [a.top, a.bottom, b.top, b.bottom, innerHeight]"); ok(r[0] >= r[2] and r[1] <= r[3] <= r[4], f'KR {size[0]}: the field holds its words', r); t.done(f'KR field {size[0]}')

@test
def small_words(p):
    """"Late" as a word on late cards, and "Approve by" in place of "Read it by" """
    for size in BOTH:
        w = size[0]; t = Practice(p, 'KR', size); t.go('next-up', 'dd5'); s = t.text('#v-next-up .nx-row[data-k="job:dd2"]'); ok('Late' in s and '1:10 PM' in s, f'{w}: a late row says Late', s); s = t.text('#v-next-up .nx-row[data-k="job:dd1"]'); ok('Late' not in s, f'{w}: one that is not late does not', s); t.shot(f'late-{w}')
        t.press('nav>[href="#week"]'); s = t.text('#v-week [data-do=job][data-a=dd2]'); ok('Late' in s, f'{w}: its card in Week too', s); t.shot(f'late-week-{w}'); t.done(f'late {w}')
        for who, bill in (('KV', 'SB 3076'), ('PH', 'SB 3234')):
            t = Practice(p, who, size); s = t.text('#v-next-up .open'); ok(bill in s and 'Late. It was meant to be sent on by' in s and s.count('Late') == 1, f'{w}: {who}, the open job that missed our own time says Late, once', s[:300]); ok(t.text('#v-next-up .open .nx-note strong').startswith('Late. '), f'{w}: {who}, in bold'); t.shot(f'late-open-{who}-{w}')
            t.press('nav>[href="#week"]'); t.press('#v-week .wk-due'); s = t.text(f'#v-week [data-do=job][data-bills="{bill}"]'); ok('Late.' in s, f'{w}: {who}, and its card in Week', s); t.done(f'late {who} {w}')
        t = Practice(p, 'JN', size); s = t.text(); ok('Approve by 11:00 AM today' in s and 'Read it by' not in s, f'{w}: Approve by', s[:300]); t.pg.evaluate("window.__nextup.APP.leaf('bill', 'HB 1523')"); t.pg.wait_for_timeout(700); s = t.text('#v-bill'); ok('Approve' in s and 'read it by' not in s.lower(), f'{w}: nor on the bill’s page', s[:400]); t.done(f'approve by {w}')

with sync_playwright() as p:
    for name, f in T.items():
        if ONLY and name not in ONLY.split(','): continue
        print('--', name, flush=True)
        try: f(p)
        except Exception as e: ok(False, f'{name} ran to the end', repr(e))
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
