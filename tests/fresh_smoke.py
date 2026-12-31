# The fresh design, "The road" (fresh.html, R-451 stage 4): an experiment on the practice data. Every view at every size for four people, what can be done here and taken back, the keys, find, a day of fifteen,
# and that without ?demo=1 nothing of the tracker is asked for.
#   python3 tests/fresh_smoke.py [base] [--shots=folder] [--only=name,name]      base defaults to http://127.0.0.1:8833
import re, sys, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; ARGS = [a for a in sys.argv[1:] if a.startswith('--')]; BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/'); res = []; TESTS = []
SHOTS = next((a[8:] for a in ARGS if a.startswith('--shots=')), ''); ONLY = next((a[7:].split(',') for a in ARGS if a.startswith('--only=')), [])
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  {str(note)[:900]}' if not c else ''), flush=True)
def test(f): TESTS.append(f); return f
SIZES = [(1440, 900), (1280, 720), (1024, 768), (390, 844), (360, 740)]; FONTS = ('https://fonts.googleapis.com/', 'https://fonts.gstatic.com/')

# words and things to press in view, counted as tests/nextup2_first.py counts them
COUNT = r"""() => { const W = innerWidth, H = innerHeight, shown = e => { for (; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || e.classList.contains('sr') || e.tagName === 'SCRIPT' || e.tagName === 'STYLE') return false; } return true; };
  const inside = r => r.width > 0 && r.height > 0 && r.bottom > 1 && r.right > 1 && r.top < H - 1 && r.left < W - 1; let words = 0; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) { if (!n.data.trim() || !shown(n.parentElement)) continue; for (const m of n.data.matchAll(/[^\s\u00a0]+/g)) { if (!/[\p{L}\p{N}]/u.test(m[0])) continue; const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); if ([...g.getClientRects()].some(inside)) words++; } }
  return { words, buttons: [...document.querySelectorAll('a[href],button,input,select,textarea,summary,[role=button],[tabindex="0"]')].filter(e => shown(e) && inside(e.getBoundingClientRect())).length }; }"""
# what may not be: something hanging out at the side, words on words, small letters, pale letters, small things to press on a phone
LOOK = r"""() => { const W = innerWidth, out = [], shown = e => { for (; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || e.classList.contains('sr')) return false; } return true; }, text = e => e.innerText.replace(/\s+/g, ' ').trim();
  if (document.documentElement.scrollWidth > W) out.push(`the page is ${document.documentElement.scrollWidth} wide`);
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }, rgb = s => (s.match(/[\d.]+/g) || []).map(Number), back = e => { for (; e && e !== document.body; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > .9) return c.slice(0, 3); } return [217, 229, 232]; };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), boxes = []; for (let n; (n = walk.nextNode());) { const e = n.parentElement; if (!n.data.trim() || !shown(e) || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName)) continue; const g = document.createRange(); g.selectNodeContents(n); const l = [...g.getClientRects()].filter(r => r.width > 0); if (!l.length) continue; const t = n.data.trim().slice(0, 40), s = getComputedStyle(e);
    if (l.some(r => r.right > W + 1 || r.left < -1)) out.push(`hangs out: ${t}`); if (parseFloat(s.fontSize) < 15) out.push(`${s.fontSize}: ${t}`); const a = lum(rgb(s.color).slice(0, 3)), b = lum(back(e)), c = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); if (c < 4.5) out.push(`contrast ${c.toFixed(1)}: ${t}`);
    const k = e.closest('#road .on, .cap, #axis span, .key'); if (k) l.forEach(r => boxes.push([k, r, t])); }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const [a, r, x] = boxes[i], [b, q, y] = boxes[j]; if (a !== b && Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 5) out.push(`on each other: ${x} / ${y}`); }
  if (W < 761) document.querySelectorAll('button,a[href],select,input,textarea,.row').forEach(e => { if (!shown(e)) return; const r = e.getBoundingClientRect(); if (r.height && r.height < 43.5) out.push(`${Math.round(r.height)} high: ${text(e) || e.id}`); });
  return out; }"""

class Page:
    def __init__(self, p, who='KR', w=1440, h=900, at='', demo=True, calm=False):
        self.b = p.chromium.launch(); c = self.b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 761, is_mobile=w < 761, reduced_motion='reduce' if calm else 'no-preference'); self.c = c; self.pg = c.new_page(); self.pg.set_default_timeout(8000); self.errs = []; self.asked = []; self.who, self.w = who, w
        self.pg.on('request', lambda r: self.asked.append((r.method, r.url))); self.pg.on('pageerror', lambda e: self.errs.append(str(e))); self.pg.on('console', lambda m: self.errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None); self.go(at, demo)
    def go(self, at='', demo=True): self.pg.goto('about:blank'); self.pg.goto(f'{BASE}/fresh.html{f"?demo=1&as={self.who}{at}" if demo else ""}'); self.pg.wait_for_function("document.documentElement.dataset.letters === '1'" if demo else "document.documentElement.dataset.ready === '1'", timeout=40000); self.still()
    def still(self): self.pg.wait_for_function("() => { const t = document.body.innerText.length + '|' + document.getAnimations().filter(a => a.playState === 'running').length + '|' + document.body.getBoundingClientRect().height, was = window.__t; window.__t = t; return was === t; }", polling=300)
    def text(self, s): return ' '.join(self.pg.inner_text(s).split()) if self.pg.locator(s).count() else ''
    def run(self, js, a=None): return self.pg.evaluate(js, a)
    def says(self, s, t): self.pg.wait_for_function("([s, t]) => (document.querySelector(s)?.innerText || '').replace(/\\s+/g, ' ').includes(t)", arg=[s, t])
    def shot(self, name):
        if SHOTS: self.pg.wait_for_timeout(300); self.pg.screenshot(path=f'{SHOTS}/{name}.png')
    def end(self, tag):
        ok(not self.errs, f'{tag}: no script error', self.errs[:3]); far = [u for m, u in self.asked if not u.startswith((BASE, 'about:', 'data:', 'blob:') + FONTS)]; wrote = [u for m, u in self.asked if m != 'GET']
        ok(not far and not wrote, f'{tag}: nothing is asked of another place but the letters, and nothing is written', far[:3] + wrote[:3]); self.b.close()

@test
def shut(p):
    """without ?demo=1: one line and a link, and no part of the tracker"""
    t = Page(p, demo=False); s = t.text('body'); ok(s == 'Experiment, practice data This is an experiment on practice data. Open the practice copy', 'without the practice: one line and a link', s); mine = [u for m, u in t.asked if u.startswith(BASE)]
    ok(not any(re.search(r'\.js|snapshot|supabase', u) for m, u in t.asked), 'without the practice: no script and no data are asked for', mine); ok(t.run("Object.keys(localStorage).length + Object.keys(sessionStorage).length") == 0, 'without the practice: nothing is kept'); t.pg.click('#only a'); t.pg.wait_for_function("document.documentElement.dataset.ready === '1' && !document.querySelector('#stage').hidden", timeout=40000); ok('demo=1' in t.pg.url, 'the link opens the practice copy', t.pg.url); t.end('without the practice')

VIEWS = {'mine': '#mine', 'all': '#all', 'people': '#people', 'testimony': '#HB-1523', 'a hearing to ask for': '#HB-1732', 'waiting': '#HB-244', 'a day they stop': '#all/wall%3Asecond_decking', 'a chair': '#all/find%3Achair%20Chang', 'no answer': '#all/find%3Azzyzx'}
@test
def views(p):
    """every view, every size, four people"""
    for w, h in SIZES:
        for who in ('KR', 'KV', 'NT', 'SY'):
            t = Page(p, who, w, h); bad = []
            for name, at in [('opens with', '')] + list(VIEWS.items()):
                if at: t.go(at)
                x = t.run(LOOK); s = t.text('#say') + t.text('#bill h1'); t.shot(f'{who}-{name.replace(" ", "-")}-{w}')
                if x or not s or 'Experiment, practice data' not in t.text('#strip'): bad.append((name, x[:4] or 'says nothing'))
                if w > 1100 and name in ('opens with', 'mine', 'all', 'people') and t.run("document.documentElement.scrollHeight - innerHeight") > 0: bad.append((name, 'does not fit the window'))
            ok(not bad, f'{who} at {w}x{h}: {len(VIEWS) + 1} views, nothing at the side, no words on words, letters large and dark enough' + (', a thumb fits' if w < 761 else ''), bad); t.end(f'{who} at {w}x{h}')

@test
def ceiling(p):
    """as Kris on a laptop: at most 130 words and 14 things to press in view on the road, on the first visit and after it"""
    for w, h in ((1440, 900), (1280, 720)):
        t = Page(p, 'KR', w, h)
        for tag, at in (('first visit', ''), ('everyone’s', '#all'), ('by person', '#people')):
            if at: t.go(at)
            c = t.run(COUNT); print('   ', w, tag, c); ok(c['words'] <= 130 and c['buttons'] <= 14, f'{w}: {tag}, at most 130 words and 14 things to press', c)
        t.go(); ok('Lines are bills' in t.text('#say'), f'{w}: how to read the picture, on the first visit'); t.pg.click('#say .b1'); t.pg.click('.back'); t.still(); c = t.run(COUNT); print('   ', w, 'later', c); ok('Lines are bills' not in t.text('#say') and re.search(r'\d more today', t.text('#say')) and c['words'] <= 130, f'{w}: once, then what is still to do stands there', [t.text('#say'), c]); t.end(f'ceiling, {w}')

@test
def doing(p):
    """approve, send back, mark filed, ask, choose: through Next Up 2's own actions, each with Undo, and then what is next"""
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, 'KR', w, h); s = t.text('#say'); ok('Kris, file the testimony for SB 3025. The Capitol closes in 1 hour.' in s, f'{w}: the first job in full', s); t.pg.click('#say .b1'); s = t.text('.do'); a = t.run("[...document.querySelectorAll('.do .acts > *')].map(e => [e.innerText.trim(), e.href || '', e.target || '', e.rel || ''])")
        ok('File it at the Capitol' in a[0][0] and a[0][1].startswith('https://www.capitol.hawaii.gov/') and a[0][2:] == ['_blank', 'noopener'] and a[1][0] == 'Copy the words' and a[2][0] == 'SB 3025 is filed', f'{w}: filing goes to the Capitol first, then the words to copy, then the mark', a)
        t.pg.click('[data-do=filed]'); t.says('#was', 'SB 3025 filed'); s = t.text('#was'); ok('Undo' in s and 'Next: approve HB 1523, by 11:00 AM today' in s, f'{w}: filed, with Undo and what is next', s); ok(t.run("document.activeElement.id") == 'was', f'{w}: the keys are where it is said'); ok('2:' not in s, f'{w}: no other clock')
        t.pg.click('#was [data-do=next]'); t.says('#bill h1', 'HB 1523'); s = t.text('.one'); ok(re.match(r'Approve it or ask Kevin to\s+Send it back', s), f'{w}: approve or send back is one sentence', s)
        t.pg.click('.one .b2'); ok('Say what should change first' in t.text('.err'), f'{w}: not sent back without a word', t.text('.err')); t.pg.fill('#nt', 'add the numbers'); t.pg.click('.one .b2'); t.says('#was', 'HB 1523 sent back to Kevin. Kevin fixes it next, in time to file by 3:00 PM today'); s = t.text('.do'); ok('You: add the numbers' in s, f'{w}: sent back: who has it now, by when, and the note', s); t.shot(f'sent-back-{w}')
        t.pg.click('#was [data-do=undo]'); t.says('#was', 'Taken back'); ok('to approve by 11:00 AM' in t.text('.do h2'), f'{w}: Undo brings it back to approve', t.text('.do h2')); t.pg.click('[data-do=approve]'); t.says('#was', 'HB 1523 approved. Kevin files it next, by 3:00 PM today'); ok('Next: fix HB 1562, late, taken until 1:10 PM today' in t.text('#was'), f'{w}: approved: the writer files it, and what is next for me', t.text('#was'))
        t.pg.click('.back'); t.still(); s = t.text('#road'); ok('SB 3025 filed' in s and 'HB 1523 approved' in s and not t.run(LOOK), f'{w}: what is done stays on the road', [s, t.run(LOOK)]); t.shot(f'done-{w}')
        # somebody else in the same tab goes on with it
        t.pg.select_option('#as', 'KV'); t.pg.wait_for_url('**as=KV*'); t.who = 'KV'; t.pg.wait_for_function("document.documentElement.dataset.letters === '1'", timeout=40000); t.still(); s = t.text('#road'); ok('Kevin' in t.text('#say') and 'File 3:00 PM HB 1523' in s, f'{w}: as Kevin, the approved testimony is there to file', s); t.end(f'doing, {w}')
    for n, press, said in (('HB-1965', '[data-do=position][data-v="1"]', 'You write it next, by 4:00 PM today'), ('HB-1732', '[data-do=asked]', 'hearing asked for')):
        t = Page(p, 'KR', at=f'#{n}'); t.pg.click(press); t.says('#was', said); t.pg.click('#was [data-do=undo]'); t.says('#was', 'Taken back'); ok(t.pg.locator(press).count() == 1, f'{n}: done and taken back'); t.end(n)
    t = Page(p, 'KR', at='#HB-2444'); t.pg.click('.one .b1'); ok('Choose a person first' in t.text('.err'), 'a lead: nobody is chosen by a press alone', t.text('.err')); t.pg.select_option('#ld', 'Kevin'); t.pg.click('.one .b1'); t.says('#was', 'Kevin leads HB 2444 now'); t.pg.click('#was [data-do=undo]'); t.says('#was', 'Taken back'); ok('Nobody leads it' in t.text('#bill .is'), 'a lead: Undo'); t.end('a lead')
    t = Page(p, 'KR', at='#HB-1839'); t.pg.click('[data-do=start]'); t.pg.fill('#wr', 'HIPHI supports this bill.\n\nIt helps.'); t.pg.click('[data-do=send]'); t.says('#was', 'sent to Jaylen or Jess'); t.pg.click('#was [data-do=undo]'); t.says('#was', 'Taken back'); ok(t.pg.input_value('#wr').startswith('HIPHI supports this bill.'), 'writing: sent, taken back, and the words are still there'); t.end('writing')
    t = Page(p, 'NT', at='#HB-1523'); ok('you can approve it too' in t.text('.do') and t.pg.locator('[data-do=approve]').count() == 1, 'Nate may approve it too, and it says whose it is', t.text('.do')); t.end('Nate approves')
    t = Page(p, 'SY', at='#HB-1523'); ok(t.pg.locator('.do button, .do input').count() == 0 and 'Nothing for you to do' in t.text('.do'), 'Saya is shown whose it is, with nothing to press', t.text('.do')); t.end('Saya looks')

@test
def keys(p):
    """everything without a mouse, and less motion for who asked for it"""
    t = Page(p, 'KR'); k = t.pg.keyboard; on = lambda: t.run("document.querySelector('#road [aria-selected=true]')?.dataset.n || ''")
    for _ in range(9):
        k.press('Tab')
        if t.run("document.activeElement.id") == 'road': break
    ok(on() == 'SB 3025', 'Tab reaches the road, at the first thing to do', on()); lit = t.run("getComputedStyle(document.querySelector('#road .cur'), '::before').outlineStyle"); ok(lit == 'solid', 'the line the keys are on is marked at its words', lit); k.press('ArrowDown'); a = on(); k.press('ArrowUp'); k.press('End'); z = on(); k.press('Home'); ok(a == 'HB 1523' and z and on() == 'SB 3025', 'up, down, Home and End', [a, z, on()])
    ok(t.run("(() => { const r = document.querySelector('#road'), o = document.getElementById(r.getAttribute('aria-activedescendant')); return !!o && o.getAttribute('aria-label').startsWith('SB 3025, State program') && r.getAttribute('role') === 'listbox'; })()"), 'a screen reader hears the bill'); k.press('ArrowDown'); k.press('Enter'); t.says('#bill h1', 'HB 1523'); ok(t.run("document.activeElement.id") == 'bt', 'Enter opens it, at its name')
    k.press('Escape'); t.still(); ok(t.run("document.activeElement.id") == 'road' and on() == 'HB 1523', 'Escape goes back to the same line', on()); k.press('/'); ok(t.run("document.activeElement.id") == 'find', '/ goes to find'); k.type('medical debt'); t.says('#answer', 'SB 3025 is in House'); k.press('Enter'); t.says('#bill h1', 'SB 3025'); t.pg.focus('[data-do=filed]'); k.press('Enter'); t.says('#was', 'SB 3025 filed'); t.run("document.activeElement.blur()"); k.press('Meta+z'); t.says('#was', 'Taken back'); ok(True, 'found, opened, filed and undone by the keys')
    t.pg.go_back(); t.still(); ok('SB 3025' in t.text('#say') and t.pg.input_value('#find') == 'medical debt', 'the browser’s Back goes to what was found', [t.text('#say'), t.pg.url]); t.end('keys')
    t = Page(p, 'KR', calm=True); t.pg.click('[data-scope=all]'); n = t.run("document.getAnimations().filter(a => a.playState === 'running').length"); ok(n == 0, 'less motion: nothing moves', n); t.end('less motion')
    # typing, an answer and the place of the keys are not lost when older hearings arrive and the bill is drawn again
    t = Page(p, 'KR', at='#HB-1523'); t.pg.fill('#nt', 'add the num'); t.run("import('/nextup2/m.js').then(M => M.refresh('fetched'))"); t.pg.wait_for_timeout(400); ok(t.pg.input_value('#nt') == 'add the num' and t.run("document.activeElement.id") == 'nt', 'what somebody was typing stays', t.pg.input_value('#nt')); t.pg.fill('#nt', ''); t.pg.click('.one .b2'); t.pg.focus('[data-do=approve]'); t.run("import('/nextup2/m.js').then(M => M.refresh('fetched'))"); t.pg.wait_for_timeout(400); ok('Say what should change first' in t.text('.err') and t.run("document.activeElement.dataset.do") == 'approve', 'so do the page’s answer and the button the keys were on', [t.text('.err'), t.run('document.activeElement.outerHTML.slice(0, 80)')]); t.end('typing')

FIND = [('HB 1523', 'HB 1523 is in Senate Transportation. Patti leads it. You, Jaylen or Jess must approve the testimony by 11:00 AM today.', 1), ('who has 2444?', 'Nobody leads it. You must choose who leads it by Mon 23 March', 1), ('who leads HB 1523', 'Patti leads it', 1), ('what is due tomorrow', '5 things are due tomorrow.', 5), ('testimony due today', '6 testimonies are due today.', 6),
    ('who has the most to do', 'You have the most to do: 10 things, 5 today.', 33), ('bills at risk', '6 bills are at risk.', 6), ('mental heath', 'HB 1562', 1), ('bus pasess', 'HB 1780', 1), ('tranportation', '8 bills for “transportation”.', 8), ('tobacco', '6 bills for “tobacco”.', 6), ('vape', '6 bills', 6), ('crosswalk', '7 bills', 7), ('Kevin', 'Kevin leads 6 bills and has 2 things to do, 1 today.', 6), ('Jaylin', 'Jaylen leads no bills', 4),
    ('Chair Chang', 'Sen. Stanley Chang chairs Senate Housing.', 3), ('Chang', 'Sen. Stanley Chang chairs Senate Housing.', 3), ('Senate Housing', 'Sen. Stanley Chang chairs Senate Housing.', 3), ('hearings tomorrow', '4 bills have a hearing tomorrow.', 4), ('HB 9999', 'HB 9999 is not one of our bills.', 0), ('what can I ignore', 'No answer for “what can I ignore”.', 0)]
@test
def found(p):
    t = Page(p, 'KR')
    for q, says, n in FIND:
        t.pg.fill('#find', q); t.pg.wait_for_function("q => decodeURIComponent(location.hash).endsWith('find:' + q)", arg=q); a = ' '.join(t.text('#answer').split()); got = t.run("document.querySelectorAll('#road .on').length"); ok(says in a and got == n, f'find “{q}”: {n} lines open, and the answer', [a, got])
    s = t.text('#say'); ok('finds words, not meaning' in s and t.pg.locator('#say [data-key]').count() == 3 and 'All bills in Next Up 2' in s, 'no answer says so, with something to press', s); t.pg.fill('#find', 'mental heath'); t.says('#say', 'Nothing says “heath”, so this is “health”'); t.pg.fill('#find', 'chang'); t.says('#say', 'Room 226, 808-586-8420, senchang@capitol.hawaii.gov'); ok(True, 'a mended word is said, and a chair comes with room, phone and email'); t.end('find')

@test
def elsewhere(p):
    """everything else opens the same bill or person in Next Up 2, as the same person, in a new tab"""
    t = Page(p, 'KV', at='#HB-1523'); A = "[...document.querySelectorAll('a[href]')].filter(a => a.offsetWidth).map(a => [a.getAttribute('href'), a.target, a.rel])"; l = t.run(A); t.go('#all/person%3ANate'); l += t.run(A); t.go('#all/find%3Achang'); l += t.run(A)
    ok(len(l) >= 3 and all(h.startswith(('nextup2.html?demo=1&as=KV#', 'https://www.capitol.hawaii.gov/')) and [a, r] == ['_blank', 'noopener'] for h, a, r in l), 'links: practice, the same person, a new tab', l)
    for h, a, r in l:
        q = t.c.new_page(); q.goto(f'{BASE}/{h}'); q.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=40000); q.wait_for_timeout(700); s = ' '.join(q.inner_text('body').split()); want = 'countdown' if '#bill' in h else 'Nate' if 'teammate' in h else 'Chang'; ok(want in s and 'could not find' not in s and 'Not found' not in s, f'{h}: Next Up 2 opens it', s[:300]); q.close()
    t.end('links')

@test
def touch(p):
    """on a phone a fingertip covers several lines: the first touch says what it would open"""
    t = Page(p, 'KR', 390, 844); n, x, y = t.run("""async () => { const D = await import('/fresh/draw.js'), L = D.laid(), r = document.querySelector('#stage').getBoundingClientRect(); const [n, q] = [...L.s].filter(([n, q]) => q.a > .5 && q.end < innerWidth).at(-3); return [n, 60, r.top + scrollY + D.yOn(q, 60)]; }"""); t.run('y => scrollTo(0, y - 400)', y); y -= t.run('scrollY'); t.pg.touchscreen.tap(x, y); t.pg.wait_for_selector('#plate.tap:not([hidden])'); s = t.text('#plate'); m = re.search(r'[HS]B \d+', s); ok(m and 'Open it' in s and 'See all beside it' in s, 'a touch on a thin line says which bill', s); ok(not t.run(LOOK), 'and nothing hangs out', t.run(LOOK)); t.shot('touch-390')
    t.pg.click('#plate [data-open]'); t.says('#bill h1', m.group(0)); ok(True, 'then it opens'); t.end('touch')

HEAVY = """async () => { const M = await import('/nextup2/m.js'), A = await import('/nextup2/act.js'), V = await import('/fresh/view.js'); for (const j of M.state().jobs.filter(j => !j.done && !M.has(j) && j.ids.length)) { try { M.commit(await M.hold(() => A.give(j.id, 'Kris'))); } catch { /* not everything can be handed on */ } }
  M.refresh('own'); let n = 0; M.state().jobs.filter(j => !j.done && !j.soon && M.has(j)).forEach((j, i) => { if (n >= 15) return; if (!M.isToday(j)) { j.team = 10.5 + i % 6; j.cap = Math.max(j.cap, 20); } n++; }); V.again(); const C = await import('/nextup2/count.js'); return C.today().length; }"""
@test
def heavy(p):
    """a day of fifteen, and an empty one"""
    for w, h in ((1440, 900), (1280, 720), (390, 844)):
        t = Page(p, 'KR', w, h); n = t.run(HEAVY); t.still(); x = t.run(LOOK); ok(n >= 13 and not x and t.pg.locator('#road .hot').count() >= 13, f'{w}: {n} things today, each with its words, none on another', [n, x]); t.shot(f'heavy-{w}'); t.end(f'heavy, {w}')
        t = Page(p, 'SY', w, h, at='#mine'); s = t.text('#say'); ok('Saya, nothing is with you now' in s and 'You have no bills yet' in s and not t.run(LOOK), f'{w}: a day with nothing says so', s); t.end(f'empty, {w}')

@test
def plain(p):
    """the words: testimony, never letter; no shouting, no emoji; and the list of files in the head is what is loaded"""
    t = Page(p, 'KR'); said = []
    for at in ['', '#all', '#people'] + list(VIEWS.values()) + ['#SB-3025', '#HB-1562', '#HB-1965', '#HB-2444', '#HB-1839', '#HB-108']:
        t.go(at) if at else None; said.append(t.run("(() => { const b = document.body.cloneNode(true); b.querySelectorAll('script,.words,.side dd,.note,textarea,.nick,h1 + .is + .what').forEach(e => e.remove()); return b.innerText + [...document.querySelectorAll('[aria-label],[placeholder]')].map(e => (e.getAttribute('aria-label') || '') + ' ' + (e.placeholder || '')).join(' '); })()"))
    s = ' '.join(said); bad = re.findall(r'(?i)\b(?:letters?|vap(?:e|es|ing)|undefined|null|NaN)\b|!|[\U0001F300-\U0001FAFF\u2600-\u27BF]', s); ok(not bad, 'plain words', bad[:9])
    want = set(re.findall(r"'((?:fresh|nextup2|staff6)/[\w-]+\.js|stops\.js)'", (ROOT / 'fresh.html').read_text().split('modulepreload')[0])); got = {u[len(BASE) + 1:].split('?')[0] for m, u in t.asked if u.startswith(BASE) and u.split('?')[0].endswith('.js')}; ok(want == got, 'the files named in the head are the ones the page loads', [sorted(want - got), sorted(got - want)]); t.end('words')

with sync_playwright() as p:
    for f in TESTS:
        if ONLY and f.__name__ not in ONLY: continue
        try: f(p)
        except Exception as e: ok(False, f'{f.__name__} broke off', repr(e)[:900])
print(f'{sum(res)} of {len(res)} passed'); sys.exit(0 if res and all(res) else 1)
