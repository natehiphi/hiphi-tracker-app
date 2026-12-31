#!/usr/bin/env python3
"""The bill panel and a bill's page after the design review (R-450: A4, B12, B13, B14, B15), on the practice copy, laptop and phone.
  python3 tests/nextup2_r450_c.py [base] [--only=A4|B12|B13|B14|B15] [--shots=folder]"""
import sys
from playwright.sync_api import sync_playwright

BASE = next((a for a in sys.argv[1:] if not a.startswith('--')), 'http://127.0.0.1:8843').rstrip('/')
ONLY = next((a[7:] for a in sys.argv if a.startswith('--only=')), ''); SHOTS = next((a[8:] for a in sys.argv if a.startswith('--shots=')), '')
SIZES = {'laptop': (1440, 900), 'phone': (390, 844)}
fails = []
def ok(cond, what, more=''):
    print(('PASS ' if cond else 'FAIL ') + what + ('' if cond or more == '' else f'  {str(more)[:300]}'))
    if not cond: fails.append(what)

# Words that stand on other words: every line of text in the panel against every other one.
OVER = '''() => { const l = [], w = document.createTreeWalker(document.querySelector('#leaf .leaf-body'), NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (!n.nodeValue.trim() || e.closest('.sr, svg, textarea, select') || !e.getClientRects().length) continue; const r = document.createRange(); r.selectNodeContents(n);
    for (const c of r.getClientRects()) if (c.width > 2) l.push([c.left, c.top + c.height * .1, c.right, c.bottom - c.height * .1, n.nodeValue.trim().slice(0, 40)]); }
  const bad = []; l.forEach((a, i) => l.slice(i + 1).forEach(b => { if (a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1) bad.push([a[4], b[4]]); })); return bad; }'''
# Dark buttons in sight. Send, Save and the like open only after a press, so an untouched panel has none of them.
DARK = "root => [...document.querySelectorAll(root + ' :is(a, button)')].filter(e => e.getClientRects().length && getComputedStyle(e).backgroundColor === 'rgb(43, 19, 33)').map(e => e.textContent.trim().slice(0, 40))"
BOX = "s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), Math.round(r.height)]; }"
FLAT = "s => (document.querySelector(s)?.innerText || '').replace(/\\s+/g, ' ').trim()"

with sync_playwright() as p:
    br = p.chromium.launch()
    for size, (w, h) in SIZES.items():
        opened = []
        def page(who, hash=''):
            for c in opened: c.close()
            opened.clear(); c = br.new_context(viewport={'width': w, 'height': h}); opened.append(c); g = c.new_page(); g.errs = []; g.on('pageerror', lambda e: g.errs.append(str(e)))
            g.goto(f'{BASE}/nextup2.html?demo=1&as={who}{hash}'); g.wait_for_function("document.documentElement.dataset.ready === '1'"); g.evaluate("document.fonts.ready.then(() => true)"); g.wait_for_timeout(500); return g
        def panel(g, n): g.evaluate("() => { if (__nextup.APP.leafOpen) __nextup.APP.close(true); }"); g.evaluate("n => __nextup.APP.leaf('bill', n)", n); g.wait_for_timeout(500)
        def shot(g, name):
            if SHOTS: g.screenshot(path=f'{SHOTS}/{name}-{size}.png')
        want = lambda x: not ONLY or x in ONLY.split(',')

        if want('A4'):
            g = page('KV')
            for n in ('HB 756', 'HB 1870', 'HB 1563', 'HB 1523', 'HB 1079', 'HB 10'):
                panel(g, n); bad = g.evaluate(OVER); ok(not bad, f'A4 {size}: {n}, no words are printed over other words', bad); shot(g, 'A4-' + n.replace(' ', ''))
                gap = g.evaluate("() => { const a = document.querySelector('#leaf .p-top>.p-cap'), b = a && a.nextElementSibling; return b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null; }")
                if n in ('HB 756', 'HB 1870'): ok(gap is not None and gap >= 12, f'A4 {size}: {n}, the committees and what follows have a space between them', gap)
            ok(not g.errs, f'A4 {size}: no script errors', g.errs)

        if want('B12'):
            for who in ('KV', 'KR', 'NH'):
                g = page(who); l = g.evaluate("() => { const M = __nextup.M, seen = {}; return M.bills().filter(b => b.stage !== 'stopped').map(b => [b.number, M.moveOf(b.number)]).filter(([n, w]) => w.tone === 'mate' && (seen[w.job.kind] = (seen[w.job.kind] || 0) + 1) <= 3).map(([n, w]) => [n, w.job.kind]); }")
                bad = []
                for n, k in l:
                    panel(g, n); bad += [('panel', n, k, x) for x in g.evaluate(DARK, '#leaf')]
                    if k in ('approve', 'second'): g.evaluate("n => __nextup.APP.leaf('past', n + '|now')", n); g.wait_for_timeout(350); bad += [('testimony', n, k, x) for x in g.evaluate(DARK, '#leaf')]
                    g.evaluate("n => { __nextup.APP.close(true); location.hash = '#bill/' + n.replace(' ', ''); }", n); g.wait_for_timeout(350); bad += [('page', n, k, x) for x in g.evaluate(DARK, '#v-bill')]
                ok(l and not bad, f'B12 {size}: {who}, a teammate’s job has no dark button ({len(l)} bills)', bad)
            g = page('NH', '#bill/HB1523'); t = g.evaluate("() => [...document.querySelectorAll('#v-bill .bp-move .bp-do .btn')].map(e => [e.textContent.trim(), e.className])")
            ok([x[0] for x in t] == ['Approve', 'Read the testimony'] and all('second' in x[1] for x in t), f'B12 {size}: whoever may approve it still can, with two outlined buttons', t); shot(g, 'B12')
            g.locator('#v-bill .bp-do .btn', has_text='Read the testimony').first.click(); g.wait_for_timeout(1200); t = g.evaluate("() => [...document.querySelectorAll('#v-next-up .open .acts .btn')].map(b => [b.innerText.trim(), b.className])")
            ok([x[0] for x in t] == ['Approve', 'Ask for a change'] and all('second' in x[1] and 'main' not in x[1] for x in t), f'B12 {size}: the same on Next Up, opened with Read the testimony', t); shot(g, 'B12-next-up')
            g = page('KR', '#bill/HB1523'); ok(g.evaluate(DARK, '#v-bill .bp-move'), f'B12 {size}: your own job keeps its dark button')

            for who, at, say in (('KR', '#legislator/135/bills', 'Rick will ask'), ('KR', '#legislator/130/bills', 'Kevin will ask'), ('PT', '#issue/let-counties-regulate-tobacco', 'Kevin will ask')):
                g = page(who, at); t = g.evaluate("() => [...document.querySelectorAll('.pn-ask.mate, .is-job.mate')].filter(e => e.getClientRects().length).map(e => [e.innerText.replace(/\\s+/g, ' '), [...e.querySelectorAll('.btn')].map(b => [b.innerText.trim(), getComputedStyle(b).backgroundColor === 'rgb(43, 19, 33)'])])"); shot(g, 'B12-' + at[1:].replace('/', '-'))
                ok(t and any(say in x[0] for x in t) and all(len(x[1]) == 2 and not any(b[1] for b in x[1]) for x in t), f'B12 {size}: {who} {at}, a teammate’s ask has its two buttons, outlined', t)
            g = page('KR', '#legislator/130/bills'); ok(g.evaluate(DARK, '#v-legislator .pn-ask.far'), f'B12 {size}: your own ask there keeps its dark button')

        if want('B13'):
            for who, n in (('KR', 'HB1518'), ('KR', 'HB2360'), ('KR', 'HB1732'), ('KV', 'HB1563')):
                if size == 'phone':
                    g = page(who, '#bill/' + n); y = g.evaluate(BOX, '#v-bill .ln-say'); bar = g.evaluate(BOX, 'nav')[0]; b = g.evaluate(BOX, '#v-bill .bp-move .bp-do .btn'); shot(g, 'B13-line-' + n)
                    ok(y and y[1] <= bar and any(x in g.evaluate(FLAT, '#v-bill .ln-say') for x in ('Senate', 'House')), f'B13 phone: {n}, where the bill is stands on the first screen, over the card', (y, bar)); ok(b[1] <= bar, f'B13 phone: {n}, and the first button too', (b, bar))
                else:
                    for lw, lh in ((1440, 780), (1366, 768)):
                        g = page(who, '#bill/' + n); g.set_viewport_size({'width': lw, 'height': lh}); g.wait_for_timeout(400); y = g.evaluate(BOX, '#v-bill .pa-full'); ok(y[1] <= lh, f'B13 {lw}x{lh}: {n}, the whole line is on the first screen', y)
                        x = g.evaluate("() => [...document.querySelectorAll('#v-bill .bp-move .btn')].filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map(e => e.innerText)"); ok(not x, f'B13 {lw}x{lh}: {n}, the words fit in its buttons', x); shot(g, f'B13-{lw}-{n}')
            for who, n, was in (('KV', 'HB1563', 703 if size == 'laptop' else 622), ('KR', 'HB2360', 721 if size == 'laptop' else 622), ('KR', 'HB1732', 558 if size == 'laptop' else 522)):
                g = page(who, '#bill/' + n); card, way = g.evaluate(BOX, '#v-bill .bp-move'), g.evaluate(BOX, '#v-bill .pa-full'); shot(g, 'B13-' + n)
                less = 80 if size == 'laptop' else 30; ok(card[2] <= was - less, f'B13 {size}: {n}, the card is at least {less}px shorter than it was ({was})', card)
                if size == 'laptop': ok(way[1] <= h, f'B13 {size}: {n}, the whole line of the bill’s progress is on the first screen', way)
                t = g.evaluate(FLAT, '#v-bill .bp-move'); ok(all(x in t for x in ('for a hearing', 'it stops', 'Write it down', 'Write down a talk', 'Mark as asked', '808-586')), f'B13 {size}: {n}, everything on the card is still there', t)
                small = size == 'phone' and g.evaluate("() => [...document.querySelectorAll('#v-bill .bp-move :is(a, button)')].filter(e => e.getBoundingClientRect().height < 43.5).map(e => e.textContent.trim())"); ok(not small, f'B13 {size}: {n}, nothing on it is too small to press', small)

        if want('B14'):
            g = page('KV'); panel(g, 'HB 1563'); t = g.evaluate(FLAT, '#leaf'); shot(g, 'B14-HB1563')
            ok(t.count('27 March') == 1 and t.count('30 March') == 1, f'B14 {size}: your ask, its two days stand once', (t.count('27 March'), t.count('30 March')))
            ok(t.count('Let counties regulate tobacco sales') == 1, f'B14 {size}: an issue with the bill’s own name is not named again', t[:200])
            ok(g.locator('#leaf [data-do=page][data-a=issue]').count() == 1 and 'Change issue' in t, f'B14 {size}: the issue still opens from there')
            ok(g.locator('#leaf [data-do=tellteam]').count() == 1, f'B14 {size}: one way to tell the team', g.locator('#leaf [data-do=tellteam]').count())
            BLUE = "() => { const e = document.querySelector('#leaf .p-box.p-cap'); const l = [...e.children].filter(x => x.getClientRects().length).pop(); return Math.round(e.getBoundingClientRect().bottom - l.getBoundingClientRect().bottom); }"
            ok(g.evaluate(BLUE) >= 20, f'B14 {size}: the blue block has its space at the bottom', g.evaluate(BLUE))
            panel(g, 'HB 1870'); t = g.evaluate(FLAT, '#leaf'); ok('Issue: Safety for immigrant families' in t, f'B14 {size}: an issue with another name is named', t[:200])
            panel(g, 'HB 1523'); t = g.evaluate(FLAT, '#leaf'); ok(t.count('You wrote it') == 1, f'B14 {size}: who wrote it stands once', t.count('You wrote it')); ok('The team’s messages (3)' in t, f'B14 {size}: messages that are there are still counted')
            panel(g, 'HB 1518'); t = g.evaluate(FLAT, '#leaf'); a = g.evaluate("n => { const M = __nextup.M; return M.date(M.askDay(n)); }", 'HB 1518'); ok(t.count(a) == 1, f'B14 {size}: a teammate’s ask, its day stands once', (a, t.count(a), t[:400])); ok('it stops' in t, f'B14 {size}: and when the bill stops is still said')
            panel(g, 'HB 756'); ok('Without a hearing it stops' in g.evaluate(FLAT, '#leaf'), f'B14 {size}: a bill nobody has a job on still says when it stops')
            panel(g, 'HB 10'); t = g.evaluate(FLAT, '#leaf'); ok(t.count('House Health') == 1, f'B14 {size}: a stopped bill names where it stopped once', t[:300])
            ok(not g.errs, f'B14 {size}: no script errors', g.errs)

        if want('B15') and size == 'phone':
            g = page('KV')
            for n in ('HB 1563', 'HB 756', 'HB 1523', 'HB 10'):
                panel(g, n); g.evaluate("() => { document.querySelector('#leaf .leaf-body').scrollTop = 500; }"); g.wait_for_timeout(200); shot(g, 'B15-' + n.replace(' ', ''))
                stays = g.evaluate("() => { const b = document.querySelector('#leaf .leaf-body'), r = document.querySelector('#leaf .leaf-head'); return [Math.round(r.getBoundingClientRect().bottom), [...r.querySelectorAll('button')].map(e => e.getAttribute('aria-label') || e.textContent), b.scrollTop]; }")
                ok(stays[0] <= h * .17 and (stays[2] > 100 or n == 'HB 10'), f'B15: {n} scrolled, at most a sixth of the phone stays', stays)
                ok(all(x in ('Close', 'Change the short name') for x in stays[1]), f'B15: {n}, only the name and Close stay', stays[1])
            panel(g, 'HB 1563'); t = g.evaluate(FLAT, '#leaf'); ok(all(x in t for x in ('Open the full page', 'Tell the team', 'HB 1563', 'Strongly support', 'You lead')), 'B15: the rest is there, under the name', t[:200])
            x = g.evaluate("() => { const a = document.querySelector('#leaf-title').getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(document.querySelector('#leaf-title')); const c = document.querySelector('#leaf [data-do=close]').getBoundingClientRect(); return [...r.getClientRects()].some(q => q.right > c.left && q.bottom > c.top && q.top < c.bottom); }"); ok(not x, 'B15: the name does not run under Close')
            g.click('#leaf [data-key="pos"]'); g.wait_for_timeout(300); ok(g.locator('#leaf .stand button').count() >= 5, 'B15: our position still opens there')
            g.evaluate("() => { document.querySelector('#leaf .leaf-body').scrollTop = 500; }"); g.click('#leaf [data-key="name:HB 1563"]'); g.wait_for_timeout(700)
            ok(g.evaluate("() => { const i = document.querySelector('#leaf .p-form input'); if (!i || document.activeElement !== i) return false; const r = i.getBoundingClientRect(); return i.contains(document.elementFromPoint(r.x + 20, r.y + r.height / 2)); }"), 'B15: the pencil opens the short name in sight, also from further down')
            g = page('KV'); g.evaluate("() => { __nextup.APP.leaf('committee', __nextup.M.bill('HB 1563').at[0]); }"); g.wait_for_timeout(500); g.evaluate("() => __nextup.APP.leaf('bill', 'HB 1563')"); g.wait_for_timeout(500); shot(g, 'B15-back')
            r = g.evaluate("() => { const b = document.querySelector('#leaf [data-do=back]').getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(document.querySelector('#leaf-title')); return [[...r.getClientRects()].some(q => q.left < b.right && q.bottom > b.top && q.top < b.bottom), document.querySelector('#leaf .leaf-head').offsetHeight]; }")
            ok(not r[0] and r[1] <= h * .17, 'B15: with Back beside it the name is clear of it, and the head is as low', r); ok(g.evaluate("document.querySelector('#leaf').scrollWidth <= innerWidth"), 'B15: nothing is wider than the phone')
            ok(not g.errs, 'B15: no script errors', g.errs)
        for c in opened: c.close()
    br.close()
print(f'\n{len(fails)} failed' if fails else '\nall passed'); sys.exit(1 if fails else 0)
