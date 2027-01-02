# The fresh design, "The road" (fresh.html, R-451 stage 4): an experiment on the practice data. Every view at every size for four people, what can be done here and taken back, the keys, find, a day of fifteen,
# and that without ?demo=1 nothing of the tracker is asked for. found_wrong and after it: what three walks found on 31 December 2026, each repeated.
#   python3 tests/fresh_smoke.py [base] [--shots=folder] [--only=name,name]      base defaults to http://127.0.0.1:8833
import re, sys, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; ARGS = [a for a in sys.argv[1:] if a.startswith('--')]; BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/'); res = []; TESTS = []
SHOTS = next((a[8:] for a in ARGS if a.startswith('--shots=')), ''); ONLY = next((a[7:].split(',') for a in ARGS if a.startswith('--only=')), [])
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  {str(note)[:900]}' if not c else ''), flush=True)
def test(f): TESTS.append(f); return f
SIZES = [(1440, 900), (1280, 720), (1024, 768), (390, 844), (360, 740)]; FONTS = ('https://fonts.googleapis.com/', 'https://fonts.gstatic.com/')

# words and things to press in view, counted as tests/nextup2_first.py counts them
COUNT = r"""() => { const W = innerWidth, H = innerHeight, shown = e => { for (; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || e.classList.contains('sr') || e.tagName === 'SCRIPT' || e.tagName === 'STYLE' || e.parentElement?.matches('details:not([open])') && e.tagName !== 'SUMMARY') return false; } return true; };
  const inside = r => r.width > 0 && r.height > 0 && r.bottom > 1 && r.right > 1 && r.top < H - 1 && r.left < W - 1; let words = 0; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) { if (!n.data.trim() || !shown(n.parentElement)) continue; for (const m of n.data.matchAll(/[^\s\u00a0]+/g)) { if (!/[\p{L}\p{N}]/u.test(m[0])) continue; const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); if ([...g.getClientRects()].some(inside)) words++; } }
  return { words, buttons: [...document.querySelectorAll('a[href],button,input,select,textarea,summary,[role=button],[tabindex="0"]')].filter(e => shown(e) && inside(e.getBoundingClientRect())).length }; }"""
# what may not be: something hanging out at the side, words on words, small letters, pale letters, small things to press on a phone
LOOK = r"""() => { const W = innerWidth, out = [], shown = e => { for (; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || e.classList.contains('sr')) return false; } return true; }, text = e => e.innerText.replace(/\s+/g, ' ').trim();
  if (document.documentElement.scrollWidth > W) out.push(`the page is ${document.documentElement.scrollWidth} wide`);
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }, rgb = s => (s.match(/[\d.]+/g) || []).map(Number), back = e => { for (; e && e !== document.body; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > .9) return c.slice(0, 3); } return [217, 229, 232]; };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), boxes = []; for (let n; (n = walk.nextNode());) { const e = n.parentElement; if (!n.data.trim() || !shown(e) || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName)) continue; const s = getComputedStyle(e), g = document.createRange(); g.selectNodeContents(n); const l = [...(s.textOverflow === 'ellipsis' && s.overflowX === 'hidden' ? e : g).getClientRects()].filter(r => r.width > 0); if (!l.length) continue; const t = n.data.trim().slice(0, 40);
    if (l.some(r => r.right > W + 1 || r.left < -1)) out.push(`hangs out: ${t}`); if (parseFloat(s.fontSize) < 15) out.push(`${s.fontSize}: ${t}`); const a = lum(rgb(s.color).slice(0, 3)), b = lum(back(e)), c = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); if (c < 4.5) out.push(`contrast ${c.toFixed(1)}: ${t}`);
    const k = e.closest('#road .on, .cap, #axis span, .key'); if (k) l.forEach(r => boxes.push([k, r, t])); }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const [a, r, x] = boxes[i], [b, q, y] = boxes[j]; if (a !== b && Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 5) out.push(`on each other: ${x} / ${y}`); }
  if (W < 761) document.querySelectorAll('button,a[href],select,input,textarea,.row').forEach(e => { if (!shown(e)) return; const r = e.getBoundingClientRect(); if (r.height && r.height < 43.5) out.push(`${Math.round(r.height)} high: ${text(e) || e.id}`); });
  return out; }"""

# a test reaches this laptop and the letters, nothing else: any other address is refused, and named at the end
OKAY = re.compile(r'^(https?://(127\.0\.0\.1|localhost)(:\d+)?/|https://(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)/|about:|data:|blob:)'); refused = []
def only_here(c): c.route('**/*', lambda r: r.continue_() if OKAY.match(r.request.url) else (refused.append(r.request.url.split('?')[0]), r.abort())); return c

class Page:
    def __init__(self, p, who='KR', w=1440, h=900, at='', demo=True, calm=False, clock=False):
        # opening a page may take as long as the letters may: they come from Google, which on 1 January 2027 took 2 to 5 seconds for each answer, and "loaded" waits for them. What the page does itself still has 8 seconds
        self.b = p.chromium.launch(); c = self.b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 761, is_mobile=w < 761, reduced_motion='reduce' if calm else 'no-preference'); self.c = only_here(c); c.set_default_navigation_timeout(40000); self.pg = c.new_page(); self.pg.set_default_timeout(8000); self.pg.set_default_navigation_timeout(40000); self.errs = []; self.asked = []; self.who, self.w = who, w
        if clock: self.pg.clock.install()      # before the page is there: it sets its own practice morning on top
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
    t = Page(p, demo=False); s = t.text('body'); ok(s == 'Practice This is an experiment on practice data. Open the practice copy', 'without the practice: one line and a link', s); mine = [u for m, u in t.asked if u.startswith(BASE)]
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
                if x or not s or 'Practice' not in t.text('#strip'): bad.append((name, x[:4] or 'says nothing'))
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
        t.end(f'ceiling, {w}'); t = Page(p, 'SY', w, h); ok('Each line is a bill' in t.text('#say'), f'{w}: somebody without a job is told how to read the picture, on the first visit', t.text('#say')); t.pg.click('#road .on'); t.says('#bill h1', 'B '); t.pg.click('.back'); t.still(); ok('Each line is a bill' not in t.text('#say'), f'{w}: once', t.text('#say')); t.end(f'first visit, {w}')

@test
def doing(p):
    """approve, send back, mark filed, ask, choose: through Next Up 2's own actions, each with Undo, and then what is next"""
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, 'KR', w, h); s = t.text('#say'); ok('Kris, file the testimony for SB 3025, due in 1 hour.' in s, f'{w}: the first job in full', s); t.pg.click('#say .b1'); s = t.text('.do'); a = t.run("[...document.querySelectorAll('.do .acts > :not(.err)')].map(e => [e.innerText.trim(), e.href || '', e.target || '', e.rel || ''])")
        ok('File it at the Capitol' in a[0][0] and a[0][1].startswith('https://www.capitol.hawaii.gov/') and a[0][2:] == ['_blank', 'noopener'] and a[1][0] == 'Copy the words' and a[2][0] == 'Mark it as filed', f'{w}: filing goes to the Capitol first, then the words to copy, then the mark', a)
        t.pg.click('[data-do=filed]'); t.says('#was', 'SB 3025 filed'); s = t.text('#was'); ok('Undo' in s and 'Next: fix HB 1562, late, taken until 1:10 PM today' in s, f'{w}: filed, with Undo and what is next', s); ok(t.run("document.activeElement.id") == 'was', f'{w}: the keys are where it is said'); ok('2:' not in s, f'{w}: no other clock')
        t.pg.click('#was [data-do=next]'); t.says('#bill h1', 'HB 1562'); t.pg.evaluate("location.hash = '#HB-1523'"); t.says('#bill h1', 'HB 1523'); s = t.text('.one'); ok('Approve it' in s and 'Or give the testimony back to Kevin, to change something' in s and 'Send it back' in s, f'{w}: the box says that it gives the testimony back', s)
        t.pg.click('.one .b2'); ok('Say what should change first' in t.text('.err'), f'{w}: not sent back without a word', t.text('.err')); t.pg.fill('#nt', 'add the numbers'); t.pg.click('.one .b2'); t.says('#was', 'HB 1523 sent back to Kevin.'); s = t.text('.do'); ok('Kevin fixes it, in time to file by 3:00 PM today' in s and 'You: add the numbers' in s, f'{w}: sent back: who has it now, by when, and the note', s); t.shot(f'sent-back-{w}')
        t.pg.click('#was [data-do=undo]'); t.says('#was', 'Taken back'); ok('to approve by 11:00 AM' in t.text('.do h2'), f'{w}: Undo brings it back to approve', t.text('.do h2')); t.pg.click('[data-do=approve]'); t.says('#was', 'HB 1523 approved.'); ok('Kevin files it, by 3:00 PM today' in t.text('.do h2') and 'Next: fix HB 1562, late, taken until 1:10 PM today' in t.text('#was'), f'{w}: approved: the writer files it, and what is next for me', t.text('#was'))
        t.pg.click('.back'); t.still(); s = t.text('#road'); ok('SB 3025 filed' in s and 'HB 1523 approved' in s and not t.run(LOOK), f'{w}: what is done stays on the road', [s, t.run(LOOK)]); t.shot(f'done-{w}')
        # somebody else in the same tab goes on with it
        t.pg.select_option('#as', 'KV'); t.pg.wait_for_url('**as=KV*'); t.who = 'KV'; t.pg.wait_for_function("document.documentElement.dataset.letters === '1'", timeout=40000); t.still(); s = t.text('#road'); ok('Kevin' in t.text('#say') and 'File 3:00 PM HB 1523' in s, f'{w}: as Kevin, the approved testimony is there to file', s); t.end(f'doing, {w}')
    for n, press, where, said in (('HB-1965', '[data-do=position][data-v="1"]', '.do h2', 'Write the testimony, by 4:00 PM today'), ('HB-1732', '[data-do=asked]', '#was', 'HB 1732: asked ')):
        t = Page(p, 'KR', at=f'#{n}'); t.pg.click(press); t.says(where, said); t.pg.click('#was [data-do=undo]'); t.says('#was', 'Taken back'); ok(t.pg.locator(press).count() == 1, f'{n}: done and taken back'); t.end(n)
    t = Page(p, 'KR', at='#HB-2444'); t.pg.click('.one .b1'); ok('Choose a person first' in t.text('.err'), 'a lead: nobody is chosen by a press alone', t.text('.err')); t.pg.select_option('#ld', 'Kevin'); t.pg.click('.one .b1'); t.says('#was', 'Kevin leads HB 2444 now'); t.pg.click('#was [data-do=undo]'); t.says('#was', 'Taken back'); ok('Nobody leads it' in t.text('#bill .is'), 'a lead: Undo'); t.end('a lead')
    t = Page(p, 'KR', at='#HB-1839'); t.pg.click('[data-do=start]'); t.pg.fill('#wr', 'HIPHI supports this bill.\n\nIt helps.'); t.pg.click('[data-do=send]'); t.says('#was', 'sent to Jaylen or Jess'); t.pg.click('#was [data-do=undo]'); t.says('#was', 'Taken back'); ok(t.pg.input_value('#wr').startswith('HIPHI supports this bill.'), 'writing: sent, taken back, and the words are still there'); t.end('writing')
    t = Page(p, 'NT', at='#HB-1523'); ok('you can approve it too' in t.text('.do') and t.pg.locator('[data-do=approve]').count() == 1, 'Nate may approve it too, and it says whose it is', t.text('.do')); t.end('Nate approves')
    t = Page(p, 'SY', at='#HB-1523'); ok(t.pg.locator('.do button, .do input').count() == 0 and 'Nothing for you to do' in t.text('.do'), 'Saya is shown whose it is, with nothing to press', t.text('.do')); t.end('Saya looks')

@test
def keys(p):
    """everything without a mouse, and less motion for who asked for it"""
    t = Page(p, 'KR'); k = t.pg.keyboard; on = lambda: t.run("document.querySelector('#road [aria-selected=true]')?.dataset.n || ''")
    for _ in range(14):
        k.press('Tab')
        if t.run("document.activeElement.id") == 'road': break
    ok(on() == 'SB 3025', 'Tab reaches the road, at the first thing to do', on()); lit = t.run("getComputedStyle(document.querySelector('#road .cur'), '::before').outlineStyle"); ok(lit == 'solid', 'the line the keys are on is marked at its words', lit); k.press('ArrowDown'); a = on(); k.press('ArrowUp'); k.press('End'); z = on(); k.press('Home'); ok(a == 'HB 1562' and z and on() == 'SB 3025', 'up, down, Home and End', [a, z, on()])
    ok(t.run("(() => { const r = document.querySelector('#road'), o = document.getElementById(r.getAttribute('aria-activedescendant')); return !!o && o.getAttribute('aria-label').startsWith('SB 3025, State program') && r.getAttribute('role') === 'listbox'; })()"), 'a screen reader hears the bill'); k.press('ArrowDown'); k.press('ArrowDown'); k.press('Enter'); t.says('#bill h1', 'HB 1523'); ok(t.run("document.activeElement.id") == 'bt', 'Enter opens it, at its name')
    k.press('Escape'); t.still(); ok(t.run("document.activeElement.id") == 'road' and on() == 'HB 1523', 'Escape goes back to the same line', on()); k.press('/'); ok(t.run("document.activeElement.id") == 'find', '/ goes to find'); k.type('medical debt'); t.says('#answer', 'SB 3025 is in House'); k.press('Enter'); t.says('#bill h1', 'SB 3025'); t.pg.focus('[data-do=filed]'); k.press('Enter'); t.says('#was', 'SB 3025 filed'); t.run("document.activeElement.blur()"); k.press('Meta+z'); t.says('#was', 'Taken back'); ok(True, 'found, opened, filed and undone by the keys')
    t.pg.go_back(); t.still(); ok('SB 3025' in t.text('#say') and t.pg.input_value('#find') == 'medical debt', 'the browser’s Back goes to what was found', [t.text('#say'), t.pg.url]); t.end('keys')
    t = Page(p, 'KR', calm=True); t.pg.click('#scope [data-scope=all]'); ok(t.run("document.activeElement.dataset.scope") == 'all', 'the keys stay on the view that was pressed'); n = t.run("document.getAnimations().filter(a => a.playState === 'running').length"); ok(n == 0, 'less motion: nothing moves', n); t.end('less motion')
    # typing, an answer and the place of the keys are not lost when older hearings arrive and the bill is drawn again
    t = Page(p, 'KR', at='#HB-1523'); t.pg.fill('#nt', 'add the num'); t.run("import('/nextup2/m.js').then(M => M.refresh('fetched'))"); t.pg.wait_for_timeout(400); ok(t.pg.input_value('#nt') == 'add the num' and t.run("document.activeElement.id") == 'nt', 'what somebody was typing stays', t.pg.input_value('#nt')); t.pg.fill('#nt', ''); t.pg.click('.one .b2'); t.pg.focus('[data-do=approve]'); t.run("import('/nextup2/m.js').then(M => M.refresh('fetched'))"); t.pg.wait_for_timeout(400); ok('Say what should change first' in t.text('.err') and t.run("document.activeElement.dataset.do") == 'approve', 'so do the page’s answer and the button the keys were on', [t.text('.err'), t.run('document.activeElement.outerHTML.slice(0, 80)')]); t.end('typing')

FIND = [('HB 1523', 'HB 1523 is in Senate Transportation. Patti leads it. You, Jaylen or Jess must approve the testimony by 11:00 AM today.', 1), ('who has 2444?', 'Nobody leads it. You must choose who leads it by Mon 23 March', 1), ('who leads HB 1523', 'Patti leads it', 1), ('what is due tomorrow', 'Tomorrow: 5 bills have something due.', 5), ('testimony due today', 'Today: 6 bills have testimony due.', 6),
    ('who has the most to do', 'You have the most to do: 10 things, 5 today.', 33), ('bills at risk', '6 bills are at risk.', 6), ('mental heath', 'HB 1562', 1), ('bus pasess', 'HB 1780', 1), ('tranportation', '8 bills for “transportation”.', 8), ('tobacco', '6 bills for “tobacco”.', 6), ('vape', '6 bills', 6), ('crosswalk', '7 bills', 7), ('Kevin', 'Kevin has 2 things to do, 1 today, and leads 6 bills.', 6), ('Jaylin', 'Jaylen has 3 things to do, on 4 bills', 4),
    ('Chair Chang', 'Sen. Stanley Chang chairs Senate Housing.', 3), ('Chang', 'Sen. Stanley Chang chairs Senate Housing.', 3), ('Senate Housing', 'Sen. Stanley Chang chairs Senate Housing.', 3), ('buses', 'HB 1780 is in Senate Education', 1), ('school buses', 'HB 1780 is in Senate Education', 1), ('bus', 'HB 1780 is in Senate Education', 1), ('testimony', '14 testimonies are in the works, 4 are filed.', 18), ('approve', '1 testimony waits for approval, 3 for a second one.', 4), ('second approval', '3 testimonies wait for a second approval.', 3), ('what did the team decide', '7 testimonies for a hearing ahead are approved.', 7),
    ('my hearings', '11 of your bills have a hearing, the next 1:10 PM today.', 11), ('30 march', 'Mon 30 March: 36 bills need a hearing by then or stop.', 36), ('deadlines', '1 bill needs a hearing by Thu 19 March, 36 by Mon 30 March and 12 by Fri 10 April.', 49), ('James tomorrow', 'Tomorrow: 1 bill has something due for James.', 1), ('dead bills', 'have stopped this year.', 0), ('hearings tomorrow', 'Tomorrow: 4 bills have a hearing.', 4), ('HB 9999', 'HB 9999 is not one of our bills.', 0), ('what can I ignore', 'None of our bills says “ignore”.', 0)]
@test
def found(p):
    t = Page(p, 'KR')
    for q, says, n in FIND:
        t.pg.fill('#find', q); t.pg.wait_for_function("q => decodeURIComponent(location.hash).endsWith('find:' + q)", arg=q); a = ' '.join(t.text('#answer').split()); got = t.run("document.querySelectorAll('#road .on').length"); ok(says in a and got == n, f'find “{q}”: {n} lines open, and the answer', [a, got])
    s = t.text('#say'); ok('Looked through our 75 bills that still move' in s and t.pg.locator('#say a[href*="find?q=ignore"]').count() == 1, 'no answer says so, what was searched, and where to look', s); t.pg.fill('#find', 'mental heath'); t.says('#say', 'Nothing says “heath”, so this is “health”'); t.pg.fill('#find', 'chang'); t.says('#say', 'Room 226, 808-586-8420, senchang@capitol.hawaii.gov'); ok(True, 'a mended word is said, and a chair comes with room, phone and email'); t.end('find')

@test
def elsewhere(p):
    """everything else opens the same bill or person in Next Up 2, as the same person, in a new tab"""
    t = Page(p, 'KV', at='#HB-1523'); A = "[...document.querySelectorAll('a[href]')].filter(a => a.offsetWidth && !a.closest('details')).map(a => [a.getAttribute('href'), a.target, a.rel])"; l = t.run(A); t.go('#all/person%3ANate'); l += t.run(A); t.go('#all/find%3Achang'); l += t.run(A)
    # opener: only then does the new tab start with a copy of what was done here
    reach = [x for x in l if x[0].startswith(('tel:808', 'mailto:'))]; l = [x for x in l if x not in reach]; ok(len(l) >= 3 and all(h.startswith('nextup2.html?demo=1&as=KV#') and [a, r] == ['_blank', 'opener'] or h.startswith('https://www.capitol.hawaii.gov/') and [a, r] == ['_blank', 'noopener'] for h, a, r in l), 'links: practice, the same person, a new tab', l); ok(len({x[0].split(':')[0] for x in reach}) == 2, 'a phone number calls and an address writes', reach)
    for h, a, r in l:
        q = t.c.new_page(); q.goto(f'{BASE}/{h}'); q.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=40000); q.wait_for_timeout(700); s = ' '.join(q.inner_text('body').split()); want = 'countdown' if '#bill' in h else 'Nate' if 'teammate' in h else 'Senate Transportation' if '#hearing' in h else 'Chang'; ok(want in s and 'could not find' not in s and 'Not found' not in s, f'{h}: Next Up 2 opens it', s[:300]); q.close()
    t.end('links')

@test
def touch(p):
    """on a phone a fingertip covers several lines, so a touch on a line without a name opens its group by name, at that bill; a name opens its bill"""
    t = Page(p, 'KR', 390, 844); n, x, y = t.run("""async () => { const D = await import('/fresh/draw.js'), L = D.laid(), r = document.querySelector('#stage').getBoundingClientRect(); const [n, q] = [...L.s].filter(([n, q]) => q.a > .5 && q.end < innerWidth).at(-3); return [n, 60, r.top + scrollY + D.yOn(q, 60)]; }"""); t.run('y => scrollTo(0, y - 400)', y); y -= t.run('scrollY'); t.pg.touchscreen.tap(x, y); t.says('#answer', 'hearing'); t.still()
    l = t.run("[...document.querySelectorAll('#road .on')].map(e => [e.dataset.n, e.querySelector('.nick')?.innerText || '', e.classList.contains('cur'), e.getBoundingClientRect().top])"); on = [x for x in l if x[2]]; ok(len(l) >= 2 and all(x[1] for x in l) and len(on) == 1 and 0 < on[0][3] < 800, 'a touch on a thin line: its group by name, the one that was touched marked and in sight', l); ok(not t.run(LOOK), 'and nothing hangs out', t.run(LOOK)); t.shot('touch-390')
    t.pg.locator('#road .cur').tap(); t.says('#bill h1', on[0][0]); ok(True, 'its name opens it'); t.end('touch')
    # one list with all the names, and the hearings day by day, one press from every page
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, 'KR', w, h); t.pg.click('#scope [data-key="all/list"]'); t.says('#answer', 'All 75 bills'); l = t.run("[...document.querySelectorAll('#road .on .nick')].map(e => e.innerText.trim())"); ok(len(l) == 75 and all(l) and t.text('#scope [aria-pressed=true]') == 'List', f'{w}: all 75 bills by name, one press away', [len(l), l[:3]]); t.pg.click('#scope [data-key="all/hearings"]'); t.says('#answer', '19 bills have a hearing'); s = t.text('#road'); d = t.run("[...document.querySelectorAll('.head')].map(e => e.innerText)"); ok(d[:3] == ['Today, Mon 16 March', 'Tomorrow, Tue 17 March', 'Wed 18 March'] and len(re.findall(r'\d+:\d\d [AP]M, room \d+', s)) >= 19 and not t.run(LOOK), f'{w}: the hearings day by day, each with its hour and room', [d, s[:300], t.run(LOOK)]); t.pg.click('#road .on'); t.says('#bill h1', 'HB 1562'); ok(t.pg.locator('#scope button').count() == 5 and t.pg.is_visible('#find'), f'{w}: a bill has Find and the other pages too'); t.end(f'by name, {w}')

HEAVY = """async () => { const M = await import('/nextup2/m.js'), A = await import('/nextup2/act.js'), V = await import('/fresh/view.js'); for (const j of M.state().jobs.filter(j => !j.done && !M.has(j) && j.ids.length)) { try { M.commit(await M.hold(() => A.give(j.id, 'Kris'))); } catch { /* not everything can be handed on */ } }
  M.refresh('own'); let n = 0; M.state().jobs.filter(j => !j.done && !j.soon && M.has(j)).forEach((j, i) => { if (n >= 15) return; if (!M.isToday(j)) { j.team = 10.5 + i % 6; j.cap = Math.max(j.cap, 20); } n++; }); V.again(); const C = await import('/nextup2/count.js'); return C.today().length; }"""
@test
def heavy(p):
    """a day of fifteen, and an empty one"""
    for w, h in ((1440, 900), (1280, 720), (390, 844)):
        t = Page(p, 'KR', w, h); n = t.run(HEAVY); t.still(); x = t.run(LOOK); ok(n >= 13 and not x and t.pg.locator('#road .hot').count() >= 13, f'{w}: {n} things today, each with its words, none on another', [n, x]); t.shot(f'heavy-{w}'); t.end(f'heavy, {w}')
        t = Page(p, 'SY', w, h, at='#mine'); s = t.text('#say'); ok('Saya, nothing is with you now' in s and 'You have no bills yet: somebody on the team gives you one' in s and t.pg.locator('#say [data-scope=all]').count() == 1 and not t.run(LOOK), f'{w}: a day with nothing says so', s); t.go('#mine/list'); ok(t.text('#answer') == 'You lead no bills.' and 'All 75' in t.text('#say'), f'{w}: a list of none says so, with the way to all', t.text('#say')); t.end(f'empty, {w}')

@test
def plain(p):
    """the words: testimony, never letter; no shouting, no emoji; and the list of files in the head is what is loaded"""
    t = Page(p, 'KR'); said = []
    for at in ['', '#all', '#people'] + list(VIEWS.values()) + ['#SB-3025', '#HB-1562', '#HB-1965', '#HB-2444', '#HB-1839', '#HB-108']:
        t.go(at) if at else None; said.append(t.run("(() => { const b = document.body.cloneNode(true); b.querySelectorAll('script,.words,.said,.note,textarea,.nick,h1 + .is + .what').forEach(e => e.remove()); return b.innerText + [...document.querySelectorAll('[aria-label],[placeholder]')].map(e => (e.getAttribute('aria-label') || '') + ' ' + (e.placeholder || '')).join(' '); })()"))
    s = ' '.join(said); bad = re.findall(r'(?i)\b(?:letters?|vap(?:e|es|ing)|undefined|null|NaN)\b|!|[\U0001F300-\U0001FAFF\u2600-\u27BF]', s); ok(not bad, 'plain words', bad[:9])
    want = set(re.findall(r"'((?:fresh|nextup2|staff6)/[\w-]+\.js|stops\.js)'", (ROOT / 'fresh.html').read_text().split('modulepreload')[0])); got = {u[len(BASE) + 1:].split('?')[0] for m, u in t.asked if u.startswith(BASE) and u.split('?')[0].endswith('.js')}; ok(want == got, 'the files named in the head are the ones the page loads', [sorted(want - got), sorted(got - want)]); t.end('words')

# ---------- what the walks of 31 December found ----------
FOUND, WAS = "[...document.querySelectorAll('#road .on')].map(e => e.dataset.n)", 'Sample paragraph'
@test
def found_wrong(p):
    """after a search the keys stay among what was found, and typing goes on finding"""
    t = Page(p, 'SY'); k = t.pg.keyboard; on = lambda: t.run("document.querySelector('#road [aria-selected=true]')?.dataset.n || ''")
    for q in ('school lunch', 'wildfire'):
        t.pg.fill('#find', q); t.pg.wait_for_function("q => decodeURIComponent(location.hash).endsWith('find:' + q)", arg=q); l = t.run(FOUND); k.press('Enter'); seen = [on()]
        for _ in l: k.press('ArrowDown'); seen.append(on())
        ok(len(l) > 1 and seen == l + [l[-1]], f'“{q}”: Enter and the arrows walk the {len(l)} bills that were found and no others', [seen, l]); k.press('Home'); k.press('Enter'); t.says('#bill h1', l[0]); t.pg.click('.back'); t.still()
    t.pg.focus('#find'); t.pg.fill('#find', 'school lunch'); k.press('Enter'); k.type('drunk driving'); t.pg.wait_for_timeout(300); ok(t.pg.input_value('#find') == 'drunk driving' and 'bill' in t.text('#answer') and t.pg.locator('#bill:not([hidden])').count() == 0, 'typed on after Enter: it is found, and no bill opens', [t.pg.input_value('#find'), t.pg.url])
    t.go('#all/rest'); s = t.text('#say'); ok('7 bills need nothing from us now' in s and '1 by Wed 29 April and 5 by Fri 1 May' in s and 'We oppose HB 108' in s, 'the bills that need nothing: each last day with its number', s); d = {}
    for n in ('SB-106', 'SB-1667', 'SB-657'): t.go(f'#{n}'); d[n] = re.search(r'agree by (.+?)\.', t.text('#bill .is'))[1]
    ok(d == {'SB-106': 'Wed 29 April', 'SB-1667': 'Fri 1 May', 'SB-657': 'Fri 1 May'}, 'and each of them says the same day itself', d); t.end('found')

@test
def own_time(p):
    """our own deadline is not said to have passed when the work came back after it"""
    t = Page(p, 'KR', at='#HB-1523'); t.pg.fill('#nt', 'add the numbers'); t.pg.click('.one .b2'); t.says('#was', 'sent back to Kevin'); s = t.text('.do'); ok('has passed' not in s and 'counts as late' in s, 'sent back: nothing has passed', s)
    t.pg.select_option('#as', 'KV'); t.pg.wait_for_url('**as=KV*'); t.pg.wait_for_function("document.documentElement.dataset.letters === '1'", timeout=40000); t.pg.evaluate("location.hash = '#HB-1523'"); t.says('.do h2', 'Fix the testimony'); s = t.text('.do'); ok('has passed' not in s, 'nor for Kevin, who has it now', s); t.end('own deadline')

@test
def cut(p):
    """who and by when is never cut off, however narrow the window and however long the name"""
    for w, h in ((390, 844), (360, 740), (800, 900)):
        t = Page(p, 'KR', w, h); bad = []
        for at in ('#all/have', '#all/since', '#all/risk', '#all/find%3Ahealth', '#all/find%3Atobacco', '#mine/have'):
            t.go(at); x = t.run("[...document.querySelectorAll('#road .on')].filter(e => { const g = document.createRange(); g.selectNodeContents(e); return [...g.getClientRects()].some(r => r.right > innerWidth - 2); }).map(e => e.innerText)"); y = t.run(LOOK)
            if x or y: bad.append((at, x[:2], y[:3]))
        ok(not bad, f'{w}: every row of six lists is whole', bad); t.end(f'whole rows, {w}')
    long = "async t => { const D = await import('/staff6/data.js'), M = await import('/nextup2/m.js'); D.S.bills.find(b => b.bill_number === 'SB3025').nickname = t; M.refresh('own'); (await import('/fresh/view.js')).again(); }"
    for w, at in ((1440, '#mine'), (360, '#all/risk'), (1440, '#SB-3025'), (360, '#SB-3025')):
        for name in ('A sentence that goes on and on ' * 6, 'x' * 180): t = Page(p, 'KR', w, 800, at=at); t.run(long, name); t.still(); x = t.run(LOOK); ok(not x and name[:20] in t.text('body'), f'{w}{at}: a name of {len(name)} letters stays inside', x); t.b.close()

@test
def kept(p):
    """what is typed and not sent is there again after Back, Escape and a reload, and gone once it is sent"""
    t = Page(p, 'KR', at='#HB-2116'); again = lambda: t.pg.wait_for_function("document.documentElement.dataset.letters === '1'", timeout=40000); ok(WAS in t.pg.input_value('#wr') and not t.pg.is_visible('.kept'), 'the testimony as it was'); t.pg.fill('#wr', 'My own words.'); ok(t.pg.is_visible('.kept'), 'it says that this is not sent yet')
    t.pg.click('.back'); t.still(); t.pg.evaluate("location.hash = '#HB-2116'"); t.says('#bill h1', 'HB 2116'); ok(t.pg.input_value('#wr') == 'My own words.', 'after The road', t.pg.input_value('#wr')); t.pg.reload(); again(); ok(t.pg.input_value('#wr') == 'My own words.', 'after a reload', t.pg.input_value('#wr'))
    t.pg.click('[data-do=send]'); t.says('#was', 'sent to'); t.pg.click('#was [data-do=undo]'); t.says('#was', 'Taken back'); ok(t.pg.input_value('#wr') == 'My own words.' and not t.pg.is_visible('.kept'), 'sent and taken back: the words that were sent', t.pg.input_value('#wr'))
    t.go('#HB-1523'); t.pg.fill('#nt', 'add the numbers'); t.pg.press('#nt', 'Escape'); ok('HB-1523' in t.pg.url and t.run("document.activeElement.id") == 'bt', 'Escape in a box leaves the box, not the bill', t.pg.url); t.pg.keyboard.press('Escape'); t.still(); ok('#mine' in t.pg.url, 'and then the bill', t.pg.url)
    t.go('#HB-1523'); ok(t.pg.input_value('#nt') == 'add the numbers', 'what should change is still there'); t.pg.click('.one .b2'); t.says('#was', 'sent back'); t.pg.click('#was [data-do=undo]'); t.says('#was', 'Taken back'); ok(t.pg.input_value('#nt') == '', 'and gone once it was sent'); t.end('kept')
    t = Page(p, 'KV', 390, 844, at='#SB-3076'); r = t.run("(e => [e.clientHeight, e.scrollHeight, e.getBoundingClientRect().top])(document.querySelector('#wr'))"); ok(r[0] >= r[1] and r[2] < 700, 'on a phone the box begins on the first screen and shows its last line whole', r); t.end('the box')

@test
def open_late(p):
    """left open past a deadline, the page says so by itself, and late testimony stays on top"""
    t = Page(p, 'KR', clock=True); ok('SB 3025, due in 1 hour' in t.text('#say'), 'at nine: due in an hour', t.text('#say')); t.pg.clock.fast_forward(62 * 60000); t.pg.wait_for_timeout(500); s = t.text('#road')
    ok(re.search(r'File, late, until 10:00 AM tomorrow SB 3025', s), 'a little after ten: SB 3025 is late, and until when it is taken', s); top = t.run("[...document.querySelectorAll('#road .hot')].map(e => [e.getBoundingClientRect().top, e.dataset.n]).sort((a, b) => a[0] - b[0]).map(x => x[1])"); ok('SB 3025' in top[:2], 'it is among the first, in the colour of what is to do now', top)
    ok('late' in t.text('#say h1'), 'and the first line says what is late', t.text('#say h1')); t.pg.evaluate("location.hash = '#SB-3025'"); t.says('#bill h1', 'SB 3025'); s = t.text('.do'); ok('It was due at the Capitol 10:00 AM today, and is still taken until 10:00 AM tomorrow' in s, 'its page too', s)
    t.end('left open'); t = Page(p, 'KR', at='#SB-3025', clock=True); a = t.text('.do h2'); t.pg.clock.fast_forward(62 * 60000); t.pg.wait_for_timeout(500); b = t.text('.do h2'); ok('by 10:00 AM today' in a and 'late, taken until 10:00 AM tomorrow' in b, 'a bill left open changes as well', [a, b]); t.end('a bill left open')

@test
def seasons(p):
    """the other practice days: January, the days before the session, and after it"""
    for who, name in (('KR', 'Kris'), ('PH', 'Patti'), ('LR', 'Lauren')):
        t = Page(p, who, at='&season=opening'); s = t.text('#say'); ok(s.startswith(name + ', ') and t.pg.locator('#road .on').count() >= 1 and not t.run(LOOK), f'January, {name}: says what to do, with words on the road', [s, t.run(LOOK)]); t.pg.click('#say .b1'); t.says('#bill h1', 'B '); t.pg.go_back(); t.still(); ok(t.pg.locator('#bill[hidden]').count() == 1, f'January, {name}: opened, and Back works', t.pg.url)
        t.go('&season=opening#all'); ok(not t.run(LOOK), f'January, {name}: everyone’s, nothing cut off', t.run(LOOK)); far = t.run("""async () => { const L = await import('/fresh/lay.js'), M = await import('/nextup2/m.js'), s = document.querySelector('#stage').getBoundingClientRect(); return [...document.querySelectorAll('#axis [data-gate]')].filter(e => { const x = L.xOf(M.gates().find(g => g.id === e.dataset.gate).t) + s.left, r = e.getBoundingClientRect(); return x < r.left || x > r.right; }).map(e => e.innerText); }"""); ok(not far, f'January, {name}: a day stands over its own line', far); t.end(f'January, {name}')
    for at, want in (('&season=newyear&day=2027-01-05', 'No bills are moving now. The session opens Wed 20 Jan.'), ('&season=newyear', 'The session opens Wed 20 Jan.'), ('&season=off', 'The session is over.')):
        t = Page(p, 'KR', at=at + '#all'); s = t.text('#say'); ok(want in s and '0 of 0' not in s, f'{at}: says so', s); t.go(at + '#mine'); ok('session' in t.text('#say') or 'newyear' in at, f'{at}: my bills', t.text('#say')); t.end(at)
    t = Page(p, 'NT', at='&season=newyear'); t.pg.select_option('#as', 'KV'); t.pg.wait_for_url('**as=KV*'); ok('season=newyear' in t.pg.url, 'somebody else, on the same practice day', t.pg.url); t.pg.wait_for_function("document.documentElement.dataset.letters === '1'", timeout=40000); h = t.run("import('/fresh/bill.js').then(B => B.there('bills'))"); ok('season=newyear' in h, 'and so do the links to Next Up 2', h); t.end('the same day')

@test
def twice(p):
    """a second click or tap that lands on something new does nothing"""
    for n, who, w, h, what in (('SB-3025', 'KR', 1440, 900, '[data-do=filed]'), ('HB-2300', 'KR', 1280, 720, '[data-do=filed]'), ('HB-1562', 'KR', 1440, 900, '[data-do=send]'), ('HB-1573', 'JS', 1440, 900, '[data-do=approve]')):
        t = Page(p, who, w, h, at=f'#{n}'); t.pg.dblclick(what); t.pg.wait_for_timeout(500); ok(n in t.pg.url and 'Undo' in t.text('#was'), f'{n} at {w}: a double click does it once, and the answer with Undo stays', [t.pg.url, t.text('#was')]); t.end(f'twice, {n}')
    t = Page(p, 'KR', 390, 844, at='#HB-1965'); b = t.pg.locator('[data-do=position][data-v="1"]'); b.scroll_into_view_if_needed(); r = b.bounding_box(); [(t.pg.touchscreen.tap(r['x'] + 20, r['y'] + 20), t.pg.wait_for_timeout(200)) for _ in range(2)]; t.pg.wait_for_timeout(400); ok('HB-1965' in t.pg.url and 'Undo' in t.text('#was'), 'Support tapped twice on a phone: the same bill', [t.pg.url, t.text('#was')]); t.end('twice, on a phone')

@test
def steps_back(p):
    """Back is one step: the same view pressed again is none, The road is the browser's own step, and one is where one was"""
    t = Page(p, 'KR'); [t.pg.click('#scope [data-scope=all]') for _ in range(3)]; t.pg.go_back(); t.still(); ok('#mine' in t.pg.url, 'pressed three times, one step', t.pg.url); t.pg.click('#scope [data-scope=people]'); t.pg.click('#scope [data-scope=mine]'); t.pg.click('#say .b1'); t.says('#bill h1', 'SB 3025'); t.pg.click('.back'); t.still(); t.pg.go_back(); t.still(); ok('#people' in t.pg.url, 'after The road, Back does not return to the bill', t.pg.url); t.end('steps back')
    t = Page(p, 'KR', 360, 740); e = t.pg.locator('#road .row').nth(5); e.scroll_into_view_if_needed(); t.run('scrollBy(0, 200)'); y = t.run('scrollY'); e.click(); t.says('#bill h1', 'B '); t.pg.click('.back'); t.still(); ok(y > 0 and abs(t.run('scrollY') - y) < 4, 'on a phone one comes back to the same place', [y, t.run('scrollY')]); t.end('the same place')

@test
def explained(p):
    """what stood there without a word: at risk, the days, the marks of a bill, who chairs, the other tab"""
    t = Page(p, 'SY'); s = t.text('#say'); ok('Each line is a bill.' in s and '6 of 75 bills at risk.' in s, 'somebody new is told how to read it', s); s = t.text('#road'); ok('Patti: fix 9:30 AM, past our deadline SB 3234' in s and 'Kris: fix, late, until 1:10 PM' in s and 'James: ask for a hearing 8:30 AM tomorrow' in s and 'Kevin: fix 2:00 PM, past our deadline SB 3076' in s and 'Kris: choose a lead 23 March HB 2444' in s, 'the six say what, who and by when', s[:500])
    t.pg.fill('#find', 'at risk'); t.says('#answer', '6 bills are at risk'); s = t.text('#road'); ok(len(t.run(FOUND)) == 6 and s.count('Our own deadline has passed') == 2 and 'Late at the Capitol' in s and 'Nobody has asked for a hearing' in s, 'found: the six, and why each of them is', s); t.pg.click('.back'); t.still(); t.pg.hover('#axis [data-gate=second_lateral]'); s = t.text('#plate'); ok('Mon 30 March' in s and 'must reach its last committee' in s and '36 of our bills have no hearing yet' in s, 'a day says which deadline it is', s); t.pg.click('#axis [data-gate=second_triple]'); t.says('#answer', '1 bill we support needs a hearing by Thu 19 March'); ok(t.run(FOUND) == ['SB 11'], 'and opens its bills')
    t.go('#all/since'); s = t.text('#say'); ok('Also: 4 testimonies sent back, 1 bill moved 7 testimonies approved' in s and all('Hearing ' in x for x in t.run("[...document.querySelectorAll('#road .on')].map(e => e.innerText)")), 'since Friday: ten with their hearings, and the others behind a link', s); t.pg.click('#say [data-key=moved]'); t.says('#answer', 'Since Friday: 4 testimonies sent back'); ok('Sent back: Nate asked for a change' in t.text('#road'), 'which says what became of each', t.text('#road'))
    MARK = "[...document.querySelectorAll('.steps li')].map(e => { const s = getComputedStyle(e, '::before'); return [e.querySelector('strong').innerText, parseFloat(s.width), s.backgroundColor === 'rgb(255, 255, 255)' ? 'open' : 'full', s.borderRadius === '0px' ? 'bar' : 'round']; })"; t.go('#HB-1779'); m = t.run(MARK); ok(m == [['Ask', 20, 'full', 'round'], ['Hearing', 12, 'open', 'round'], ['Stops', 5, 'full', 'bar']], 'a bill’s marks are the road’s: a dot to do, a ring for a hearing, a bar where it stops', m); s = t.text('.do'); ok('Sen. Donna Mercado Kim, chair of Senate Education' in s and 'it is not for this week' in s, 'who chairs, and that there is time', s); t.end('explained')
    t = Page(p, 'NT', at='#mine'); s = t.text('#say'); ok('nothing is with you now. Later: ask for 10 hearings, the first 3 by Tue 24 March. Kevin wrote about HB 1523' in s and 'You: ask' not in t.text('#road') and 'Later: you ask by Tue 24 March' in t.text('#road'), 'Nate: nothing now, what comes later, and who wrote', s); t.end('later')
    t = Page(p, 'KR'); n = t.text('[data-key=have]'); t.pg.evaluate("location.hash = '#HB-1523'"); t.pg.click('[data-do=approve]'); t.says('#was', 'HB 1523 approved'); t.pg.click('.back'); t.still(); ok(n.startswith('12 ') and t.text('[data-key=have]') == n, 'approving takes no hearing away from the number', [n, t.text('[data-key=have]')]); t.end('the number stays')
    t = Page(p, 'KV', 390, 844); l = t.run("[...document.querySelectorAll('#road .row')].map(e => [e.dataset.n, e.classList.contains('plain')])"); ok([x[0] for x in l if not x[1]] == ['SB 3076', 'HB 2121'] and [x[0] for x in l if x[1]][0] == 'HB 1573' and l.index(['HB 2121', False]) < l.index(['HB 1573', True]), 'Kevin on a phone: his own things first, by time, then the bills others are at, marked otherwise', l); t.end('his list')
    t = Page(p, 'KR', at='#SB-3025'); t.pg.click('[data-do=filed]'); t.says('#was', 'SB 3025 filed')
    with t.c.expect_page() as x: t.pg.click('.side a.go[href^="nextup2"]')
    q = x.value; q.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=40000); q.wait_for_timeout(700); s = ' '.join(q.inner_text('body').split()); ok('Mark as filed' not in s and 'SB 3025' in s, 'Next Up 2 in its new tab knows what was done here', s[:400]); q.close(); t.end('the other tab')
    t = Page(p, 'KR', 1366, 768, at='#HB-1523'); t.pg.click('.one .b2'); r = t.run("document.querySelector('.err').getBoundingClientRect().bottom"); ok('Say what should change first' in t.text('.err') and r <= 768, 'what is missing is said in sight', r); t.go('#all/wall%3Asecond_lateral'); t.run('scrollTo(0, 600)'); t.pg.wait_for_timeout(200); r = t.run("['.back', '#find', '#axis .gate'].map(s => document.querySelector(s).getBoundingClientRect().top)"); ok(all(0 <= y < 130 for y in r), 'far down a long list: the way back, find and the days stay', r); t.end('in sight')

@test
def second_walk(p):
    """what somebody else still found wrong on 1 January 2027, each repeated (the questions themselves are in fresh_find.py)"""
    t = Page(p, 'KR', 1280, 720, at='#HB-1562'); r = t.run("(() => { const a = document.querySelector('#wr').getBoundingClientRect(), b = document.querySelector('[data-do=send]').getBoundingClientRect(); return [a.bottom, b.top]; })()"); ok(r[1] >= r[0], 'the button to send stands below the box, never on its words', r); t.shot('write-1280'); t.end('the box and its button')
    t = Page(p, 'KR', 1440, 900, at='#people'); x, y = t.run("async () => { const D = await import('/fresh/draw.js'), L = D.laid(), l = L.labels.find(z => z.n === 'Kevin'), r = document.querySelector('#stage').getBoundingClientRect(); return [r.left + innerWidth * .62, r.top + l.y]; }"); t.pg.mouse.click(x, y); t.says('#answer', 'Kevin has 2 things to do'); ok('SB 3076' in t.run(FOUND) and 'HB 1523' not in t.run(FOUND), 'by person the bar itself opens the person: what they lead, follow or have to do, not what they wrote for somebody else', t.run(FOUND))
    own = Page(p, 'KV', at='#mine/list'); ok(sorted(own.run(FOUND)) == sorted(t.run(FOUND)), 'Kevin’s page as others see it has the bills of his own list', [own.run(FOUND), t.run(FOUND)]); own.end('his own list')
    t.go('#all/person%3AKris'); a = t.run(FOUND); s = t.text('#say'); t.go('#mine/list'); m = t.run(FOUND); more = set(a) - set(m); ok(set(m) <= set(a) and more <= set(t.run("async () => { const F = await import('/fresh/facts.js'); return F.things().flatMap(F.cardBills).map(b => b.number); }")) and '17 hearings to ask for and 1 lead to choose' in s, 'so does Kris’s: her own bills and those she has something to do on, with the lead to choose', [sorted(more), len(a), len(m), s])
    t.go('#all/list'); s = t.text('#say'); ok('174 more have stopped' in s and '91 others that still move we only monitor' in s, 'the list says what is not in it', s); l = t.run("[...document.querySelectorAll('#say a.full')].map(a => [a.innerText.trim(), a.getAttribute('href')])")
    for (words, h), want in zip(l, ('174', '91', 'Type a bill')):
        q = t.c.new_page(); q.goto(f'{BASE}/{h}'); q.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=40000); q.wait_for_timeout(700); x = ' '.join(q.inner_text('main' if want[0] != 'T' else 'body').split()); ok(want in x[:900] and (not words.startswith('The ') or want in words), f'“{words}” opens that', x[:300]); q.close()
    t.pg.click('#more summary'); m = dict((a, b.split('#')[1]) for a, b in t.run("[...document.querySelectorAll('#more a')].map(a => [a.firstChild.data.trim(), a.getAttribute('href')])")); ok(m.get('Add a bill: search its number there') == 'find' and m.get('Testimony that was filed') == 'bills/testimony?who=all&state=filed', 'the menu names what its links open', m)
    # approving something and asking for it: done and still to do are two answers
    t.pg.evaluate("location.hash = '#HB-1523'"); t.says('#bill h1', 'HB 1523'); ok('Next: you, Jaylen or Jess approve the testimony' in t.text('#bill .is'), 'it is the testimony that is approved, not the bill', t.text('#bill .is')); t.pg.click('[data-do=approve]'); t.says('#was', 'HB 1523 approved'); t.pg.fill('#find', 'what did I approve'); t.says('#answer', 'You approved 1 testimony this year'); ok(t.run(FOUND) == ['HB 1523'], 'what did I approve: the one just approved', t.run(FOUND)); t.pg.fill('#find', 'approval'); t.says('#answer', 'testimonies wait for a second approval, none for a first one'); t.end('approved')
    for who, n in (('KV', 'HB-756'), ('NT', 'SB-2695')):
        t = Page(p, who, at=f'#{n}'); s = t.text('.side'); ok('What people said' in s and 'Answer them' not in s and 'Write to the team about it' in s, f'{n}: notes about a talk with a legislator are not answered', s); t.end(n)
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, 'SY', w, h, at='#SB-3125'); s = t.text('.do') + t.text('.steps'); ok('Kris chooses who leads it by Wed 8 April' in s and 'Choose a lead' in s and 'asks for a hearing' not in s and not t.run(LOOK), f'{w}: a bill that nobody leads: a lead is chosen first, as in Next Up 2', [s, t.run(LOOK)]); t.shot(f'nobody-leads-{w}')
        bad = []
        for q in ('health committee', 'what did nate approve', 'which bills died this week', 'guns in schools', 'where do we stand', 'chairs to call this week', 'jaylen and jess', 'HB 2208 chair phone', 'testimony by kevin'):
            t.pg.fill('#find', q); t.pg.wait_for_function("q => decodeURIComponent(location.hash).endsWith('find:' + q)", arg=q); t.still(); x = t.run(LOOK); t.shot(f'{q.replace(" ", "-")}-{w}')
            if x or 'in the full app, in the full app' in t.text('#say'): bad.append((q, x[:3]))
        ok(not bad, f'{w}: the new answers stand without anything cut off or on each other', bad); t.end(f'second walk, {w}')

@test
def broken(p):
    """when the page cannot be drawn it says so, with a way to try again"""
    b = p.chromium.launch(); pg = only_here(b.new_context()).new_page(); src = (ROOT / 'fresh/lay.js').read_text(); pg.route('**/fresh/lay.js', lambda r: r.fulfill(content_type='text/javascript', body=src.replace('export function road(', "export function road() { throw new Error('test'); } function road0("))); pg.goto(f'{BASE}/fresh.html?demo=1&as=KR'); pg.wait_for_function("document.documentElement.dataset.ready === 'no'", timeout=40000); s = ' '.join(pg.inner_text('body').split()); ok('The page did not load' in s and pg.is_visible('#wait button') and not pg.is_visible('#stage'), 'an error while drawing is said', s); b.close()

with sync_playwright() as p:
    for f in TESTS:
        if ONLY and f.__name__ not in ONLY: continue
        try: f(p)
        except Exception as e: ok(False, f'{f.__name__} broke off', repr(e)[:900])
# the full app shows a legislator's photo from the Capitol's own site. It is refused here like the rest, and is not this page's: what this page asks for is held in end()
far = sorted({u for u in refused if not u.startswith('https://data.capitol.hawaii.gov/MemberFiles/RepSenPhotos/')}); ok(not far, 'nothing but a photo from the Capitol was asked for and refused, by the full app in a tab beside this page', far)
print(f'{sum(res)} of {len(res)} passed'); sys.exit(0 if res and all(res) else 1)
