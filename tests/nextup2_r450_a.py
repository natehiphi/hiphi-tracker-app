# The design review of Next Up (R-450), the repairs of the front page: A1, A2, B5, B7, B8, B9, "Late" as a word and "Approve by".
# The practice copy on its Monday 16 March 2026, 9:00 AM (?demo=1&as=..). Helpers from nextup2_todo.py.
#   python3 tests/nextup2_r450_a.py [base] [--only=name,name] [--shots=folder]     base defaults to http://127.0.0.1:8833
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'nextup2_todo.py').read_text().split('\nTITLES = ')[0])      # Practice, ok, test; its tests are not run
BOTH = (LAPTOP, PHONE)
# Since R-451 the first page has the open job, two others at most and one line to the rest: the whole list is All with you (#next-up/all).
ROWS = """() => { const seen = e => e.getClientRects().length, all = [...document.querySelectorAll('#v-next-up-all .wy-row')], words = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const cross = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3, bad = [];
  all.forEach((x, i) => { const r = x.getBoundingClientRect(), w = [...x.querySelectorAll('.wy-t,.wy-b')].filter(e => seen(e) && e.textContent).map(words), n = x.innerText.replace(/\\s+/g, ' ').slice(0, 60);
    if (w.some(q => q.top < r.top - 1 || q.bottom > r.bottom + 1 || q.right > r.right + 1)) bad.push('out of its row: ' + n); if (w.some((q, k) => w.slice(k + 1).some(z => cross(q, z)))) bad.push('over each other: ' + n);
    if (i && r.top < all[i - 1].getBoundingClientRect().bottom - 1) bad.push('rows overlap: ' + n); });
  const l = all[all.length - 1]; l.scrollIntoView({ block: 'center' }); const e = l.getBoundingClientRect(); if (e.bottom > innerHeight || e.top < 0) bad.push('the last row cannot be reached');
  return [all.length, bad]; }"""
def allwith(t):
    """All with you, with what waits and what was done unfolded"""
    t.pg.evaluate("window.__nextup.APP.to('#next-up/all')"); t.pg.wait_for_selector('#v-next-up-all h1'); t.pg.wait_for_timeout(400)
    for k in ('wy:wait', 'wy:done'):
        b = t.pg.locator(f'#v-next-up-all [data-key="{k}"][aria-expanded=false]')
        if b.count(): b.click(); t.pg.wait_for_selector(f'#v-next-up-all [data-key="{k}"][aria-expanded=true]')
    return ' '.join(t.text('#v-next-up-all').split())
side = lambda t, i: ' '.join(t.text(f'#v-next-up .nx-side [data-j="{i}"]').split()) if t.pg.locator(f'#v-next-up .nx-side [data-j="{i}"]').count() else ''

@test
def later_can_be_read(p):
    """A1: the first page shows two others at most, whole; the list of all has rows as tall as their words, and scrolls"""
    for size in (LAPTOP, (1280, 720), (1366, 768), (1100, 700), (1920, 1080), PHONE):
        for who in ('KR', 'JN') if size == LAPTOP else ('KR',):
            t = Practice(p, who, size); l = t.pg.locator('#v-next-up .nx-side [data-j]:visible'); ok(1 <= l.count() <= (2 if size != PHONE else 1), f'{who} {size[0]}: at most two others beside the open one', l.count())
            ok(all(l.nth(i).evaluate("e => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1") for i in range(l.count())), f'{who} {size[0]}: with all their words')
            if who == 'KR':
                n = t.js('return M.nextUp().length'); m = re.search(r'^(\d+) with you', t.text('#v-next-up .nx-all')); allwith(t); t.shot(f'later-{size[0]}'); r, bad = t.pg.evaluate(ROWS); ok(n == 10 and m and int(m.group(1)) == n and r >= n and not bad, f'{who} {size[0]}: the line counts all ten, and each can be read on its page', [n, r, bad])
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
        t.shot(f'after-approved-{w}'); s = allwith(t); u = t.pg.locator('#v-next-up-all [data-do=undo]'); ok('HB 1523: approved' in s and u.count() == 1, f'{w}: and what was approved can still be undone', s[-400:]); t.press('#v-next-up-all [data-do=undo]', 900); ok('HB 1523: approved' not in ' '.join(t.text('#v-next-up-all').split()), f'{w}: which it then is'); t.done(f'nav {w}')
        t = approve(); t.press('nav>[href="#week"]'); t.press('#v-week [data-do=job][data-a=dd2]'); s = t.text('#v-next-up .open'); ok('HB 1562' in s and 'Approved' not in s, f'{w}: another bill’s card in Week opens that job', s[:120]); t.done(f'week {w}')
        t = approve(); t.press('nav>[href="#bills"]'); t.press('nav>[href="#next-up"]'); s = t.text('#v-next-up .open'); ok('Approved' not in s, f'{w}: leaving the page ends it', s[:120]); t.done(f'leaving {w}')
        t = approve(); t.go('bill', 'HB 1523'); t.pg.go_back(); t.pg.wait_for_timeout(900); s = t.text('#v-next-up .open'); ok('Approved' not in s and s, f'{w}: also by Back', s[:120]); t.done(f'back {w}')
        t = Practice(p, 'JN', size); t.go('next-up', 'dd1'); b = t.pg.locator('#v-next-up .open [data-do=main]').bounding_box(); x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2; n = t.js('return M.logOf().length')
        t.pg.mouse.click(x, y); t.pg.wait_for_timeout(120); t.pg.mouse.click(x, y); t.pg.wait_for_timeout(900); ok(t.js('return M.logOf().length') == n + 1 and t.text('#v-next-up h1') == 'Approved', f'{w}: a second press at once does nothing', t.text('#v-next-up h1')); t.done(f'twice {w}')

@test
def hour_left(p):
    """B5: what the Capitol closes within two hours is marked, also at the top of the phone, and comes first, before what is late (R-451, FINDINGS 1)"""
    for size in BOTH:
        w = size[0]; t = Practice(p, 'KR', size); n = ' '.join(t.text('#v-next-up .open').split())
        ok('SB 3025' in n and 'due in 1 hour' in n and 'By 10:00 AM today' in n, f'{w}: 10:00 is the job in front and says so', n[:160]); ok('Late, accepted until 1:10 PM' in side(t, 'dd2') and ' left' not in side(t, 'dd2'), f'{w}: the late one is beside it, with the time it still has', side(t, 'dd2'))
        l = t.pg.evaluate("() => [...document.querySelectorAll('#v-next-up .nx-side [data-j]')].filter(e => e.getClientRects().length).map(e => e.dataset.j)"); ok(l == (['dd2', 'dd1'] if w > 999 else ['dd2']) and t.js("return M.nextUp().slice(0, 3).map(j => j.id).join()") == 'dd5,dd2,dd1', f'{w}: what closes first, then what is late, then the others by time', l); t.shot(f'front-{w}')
        s = allwith(t); ok(s.count('1 hour left') == 1 and re.search(r'10:00 AM File the testimony 1 hour left', s) and not re.search(r'4:00 PM [^.]*left', s), f'{w}: the list marks that one, and no other', s[:300])
        t.go('next-up', 'dd2'); top = '#v-next-up .nx-pill'
        if w > 999: ok('1 hour left' in side(t, 'dd5') and (not t.pg.locator(top).count() or not t.pg.locator(top).is_visible()), 'on the laptop the card beside another job says it, and says it once', side(t, 'dd5'))
        else:
            ok(t.text(top).startswith('File SB 3025, 1 hour left'), 'the top of the phone names it while another job is open', t.text(top)); b = t.pg.locator(top).bounding_box(); ok(b['y'] + b['height'] < 200 and b['height'] >= 44 and b['x'] + b['width'] <= 390, 'in sight, and as large as a finger', b)
            l = t.pg.locator('#v-next-up .open .acts .btn.main').first.bounding_box(); ok(l['y'] + l['height'] < t.pg.locator('header>nav').bounding_box()['y'], 'the open job’s button is still in the first screen', l)
            t.press(top); ok('SB 3025' in t.text('#v-next-up .open .head'), 'a press opens it', t.text('#v-next-up .open')[:100]); ok(not t.pg.locator(top).count(), 'and then it is not said twice')
        t.done(f'KR {w}')
        t = Practice(p, 'JN', size); s = ' '.join(t.text('#v-next-up .open').split()); ok('Approve by 11:00 AM today' in s and 'deadline is 3:00 PM today' in s, f'{w}: our own time and the Capitol’s, each named', s[:300]); t.done(f'JN {w}')
        t = Practice(p, 'PH', size); s = t.text('#v-next-up'); ok('due in 30 minutes' in s and '30 minutes left' not in s, f'{w}: and never twice', s[:300]); t.done(f'PH {w}')

@test
def short_phone(p):
    """B5 and B8 on a phone with little height: your own hour stays in sight, and so does the first button; a teammate's stands below the job (R-451, SHAPE "Phone, below the job")"""
    for size in ((390, 664), (360, 640), (320, 640), (320, 568), (375, 667)):
        t = Practice(p, 'KR', size); n = f'{size[0]}x{size[1]}'; t.go('next-up', 'dd2'); bar = t.pg.locator('header>nav').bounding_box()['y']
        e = t.pg.locator('#v-next-up .nx-pill'); b = e.is_visible() and e.bounding_box(); ok(b and b['y'] + b['height'] < 160 and b['x'] >= 0 and b['x'] + b['width'] <= size[0] and t.text('#v-next-up .nx-pill').startswith('File SB 3025, 1 hour left'), f'{n}: "SB 3025, 1 hour left" at the top', b)
        b = t.pg.locator('#v-next-up .open .acts .btn.main').first.bounding_box(); ok(b['y'] + b['height'] <= bar, f'{n}: the first button over the menu', [b, bar])
        y = t.pg.locator('#v-next-up .nx-yellow:visible'); b = y.count() == 1 and y.bounding_box(); ok(b and ' '.join(y.inner_text().split()) == 'Patti: testimony for SB 3234, 30 minutes left' and b['x'] >= 0 and b['x'] + b['width'] <= size[0], f'{n}: the teammate’s, once, whole', b)
        ok(t.pg.locator('#v-next-up .nx-since').is_visible() and t.pg.locator('#v-next-up .nx-msg').first.is_visible() and re.match(r'10 with you', t.text('#v-next-up .nx-all')), f'{n}: the message, what is new and the count are still on the page'); t.shot(f'short-{n}'); t.done(n)

@test
def nobody_goes(p):
    """B7: nobody is going to today's hearing: said on the job's card, with "I'm going"; the quiet list keeps its name"""
    for size in BOTH:
        w = size[0]; t = Practice(p, 'KR', size); t.go('next-up', 'dd2'); s = t.text('#v-next-up .open'); ok('Nobody is going yet' in s and 'I’m going' in s, f'{w}: said on the card, with the button', s[-200:]);
        if w > 999: r = t.js("const e = document.querySelector('#v-next-up .open .words'); return [e.clientHeight, e.scrollHeight]"); ok(r[1] - r[0] <= 6, f'{w}: and the whole of a short testimony is still in sight', r)
        t.pg.locator('#v-next-up .open .sheet').evaluate("e => e.scrollIntoView({ block: 'end' })"); t.shot(f'nobody-{w}')
        g = t.pg.locator('#v-next-up .open [data-do=nx-going]')
        if g.count():
            ok(g.bounding_box()['height'] >= (44 if w < 1000 else 32), f'{w}: large enough to press', g.bounding_box()); t.press('#v-next-up .open [data-do=nx-going]'); ok('Nobody is going' not in t.text('#v-next-up .open'), f'{w}: pressed, it is gone'); ok(re.search(r'1:10 PM, room 225 You are going', ' '.join(t.text('#v-next-up .stage').split())), f'{w}: and the page says you go', t.text('#v-next-up .stage')[-300:])
            t.press('#undo [data-do=undo]'); ok('Nobody is going yet' in t.text('#v-next-up .open'), f'{w}: Undo takes it back')
        ok('Other possible action items' in allwith(t), f'{w}: the quiet list keeps its name'); t.done(f'KR {w}')
        t = Practice(p, 'KV', size); s = ' '.join(t.text('#v-next-up .open').split()); ok('Hearing tomorrow 2:00 PM, room 325 Nobody is going yet' in s, f'{w}: tomorrow’s hearing says that it is tomorrow', s[-300:]); t.done(f'KV {w}')

@test
def names_the_bill(p):
    """B8: the alert about a teammate always names the bill; the others who are behind stand in Team, each with the bill"""
    for who in ('KR', 'JN'):
        for size in (PHONE, LAPTOP, (1280, 720), (1100, 700)):
            t = Practice(p, who, size); y = t.pg.locator('#v-next-up .nx-yellow:visible'); ok(y.count() == 1 and ' '.join(y.inner_text().split()) == 'Patti: testimony for SB 3234, 30 minutes left', f'{who} {size[0]}: the one line', y.all_inner_texts()); b = y.bounding_box(); ok(b['x'] >= 0 and b['x'] + b['width'] <= size[0], f'{who} {size[0]}: whole', b); t.shot(f'alert-{who}-{size[0]}'); t.done(f'{who} {size[0]}')
    for size in BOTH:
        t = Practice(p, 'JN', size); t.pg.evaluate("window.__nextup.APP.leaf('team')"); t.pg.wait_for_selector('#v-picture-team h1'); l = [' '.join(x.split()) for x in t.pg.locator('#v-picture-team li.late').all_inner_texts()]
        ok(all(any(b in x and w in x for x in l) for b, w in (('HB 1562', 'Kris'), ('SB 3076', 'Kevin'), ('SB 3234', 'Patti'))), f'JN {size[0]}: the others who are behind, each with the bill', l); t.done(f'JN others {size[0]}')

@test
def whose_time(p):
    """B9: what waits for approval says whose time it is, theirs and then yours, and opens the bill it is about"""
    for size in BOTH + ((1280, 720), (1100, 700)):
        w = size[0]
        for who, l in (('KR', (('HB 1591', 'Tomorrow', 'You file by 1:00 PM tomorrow'), ('HB 1875', 'Tomorrow', 'You file by Wed 9:30 AM'))), ('KV', (('HB 1523', '11:00 AM', 'You file by 3:00 PM today'), ('HB 1573', 'Tomorrow', 'You file by Wed 9:30 AM')))):
            t = Practice(p, who, size); s = allwith(t); ok('2 wait for approval' in s, f'{who} {w}: the line counts them', s[-300:]); rows = [' '.join(x.split()) for x in t.pg.locator('#v-next-up-all .wy-foot .wy-row').all_inner_texts()]
            for bill, theirs, yours in l: ok(any(bill in r and r.startswith(theirs) and 'to approve' in r and yours in r for r in rows), f'{who} {w}: {bill} says who has until when, and when you file', rows[:4])
            t.shot(f'waits-{who}-{w}'); t.pg.locator('#v-next-up-all .wy-foot .wy-row', has_text=l[0][0].replace(' ', '\xa0')).first.click(); t.pg.wait_for_selector('#v-bill h1'); ok(l[0][0] in t.text('#v-bill'), f'{who} {w}: a press opens its page', t.text('#v-bill')[:100]); t.done(f'{who} {w}')

@test
def small_words(p):
    """"Late" as a word on late cards, once, and "Approve by" in place of "Read it by" """
    for size in BOTH:
        w = size[0]; t = Practice(p, 'KR', size); s = side(t, 'dd2'); ok(s.startswith('Late, accepted until 1:10 PM') and s.count('until') == 1, f'{w}: the late one beside the open one says until when it is taken', s); s = side(t, 'dd1'); ok('until' not in s, f'{w}: one that is not late does not', s); s = allwith(t); ok('Late Fix the testimony Youth mental health app pilot, HB 1562. Late, still accepted until 1:10 PM today' in s and len(re.findall(r'still accepted', s.split('wait')[0])) == 1, f'{w}: so does the list, once', s[:400]); t.shot(f'late-{w}')
        t.press('nav>[href="#week"]'); s = t.text('#v-week [data-do=job][data-a=dd2]'); ok(s.startswith('Late.') or ' Late. ' in s, f'{w}: its card in Week too', s); t.shot(f'late-week-{w}'); t.done(f'late {w}')
        # Late, or closing within two hours: one reason stands there, the more pressing one.
        for who, bill, why in (('KV', 'SB 3076', 'Late by our own day, since Friday'), ('PH', 'SB 3234', 'First, because testimony is due in 30 minutes')):
            t = Practice(p, who, size); s = ' '.join(t.text('#v-next-up .open').split()); ok(bill in s and why in s and len(re.findall(r'Late by our own day|First, because', s)) == 1, f'{w}: {who}, the open job says once why it is first', s[:300]); t.shot(f'late-open-{who}-{w}')
            t.press('nav>[href="#week"]'); t.press('#v-week .wk-due'); s = t.text(f'#v-week [data-do=job][data-bills="{bill}"]'); ok('Late by our own day.' in s, f'{w}: {who}, and its card in Week', s); t.done(f'late {who} {w}')
        t = Practice(p, 'JN', size); s = t.text(); ok('Approve by 11:00 AM today' in s and 'Read it by' not in s, f'{w}: Approve by', s[:300]); t.pg.evaluate("window.__nextup.APP.leaf('bill', 'HB 1523')"); t.pg.wait_for_timeout(700); s = t.text('#v-bill'); ok('Approve' in s and 'read it by' not in s.lower(), f'{w}: nor on the bill’s page', s[:400]); t.done(f'approve by {w}')

with sync_playwright() as p:
    for name, f in T.items():
        if ONLY and name not in ONLY.split(','): continue
        print('--', name, flush=True)
        try: f(p)
        except Exception as e: ok(False, f'{name} ran to the end', repr(e))
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
