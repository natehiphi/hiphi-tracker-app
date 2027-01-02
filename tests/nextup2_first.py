# Next Up 2, the first screen (R-451, SHAPE.md): it holds what it may hold and no more, counted the way count.js counts; the main button is in sight on every size;
# what comes first is first, says why, and is followed by what the list says is next.
#   python3 tests/nextup2_first.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, pathlib, datetime, re
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import nextup2_live as L
from nextup2_live import Page, ok, quiet, BASE, SHOTS
ROOT = pathlib.Path(__file__).resolve().parent.parent; T = {}
def test(f): T[f.__name__] = f; return f
# The counting of docs/requests/R-451/shape/final/count.js (backend), word for word in what it counts; the words of a testimony that is there to be approved are left out, as SHAPE.md says.
COUNT = r"""() => { const W = innerWidth, H = innerHeight, shown = e => { for (; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0 || e.classList.contains('sr') || e.tagName === 'SCRIPT' || e.tagName === 'STYLE') return false; } return true; };
  const inside = r => r.width > 0 && r.height > 0 && r.bottom > 1 && r.right > 1 && r.top < H - 1 && r.left < W - 1, sign = /^(approve|second)$/.test(window.__nextup.M.job(document.querySelector('#v-next-up .open')?.dataset.k?.slice(4))?.kind); let words = 0, seen = 0; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) { if (!n.data.trim() || !shown(n.parentElement) || sign && n.parentElement.closest('.sheet .words')) continue; for (const m of n.data.matchAll(/[^\s\u00a0]+/g)) { if (!/[\p{L}\p{N}]/u.test(m[0])) continue; const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const r = [...g.getClientRects()].find(inside); if (!r) continue; words++;
    const t = document.elementFromPoint(Math.min(W - 1, Math.max(0, r.left + r.width / 2)), Math.min(H - 1, Math.max(0, r.top + r.height / 2))); if (t && (t.contains(n.parentElement) || n.parentElement.contains(t))) seen++; } }
  const press = [...document.querySelectorAll('a[href],button,input,select,textarea,summary,[role=button],[tabindex="0"]')].filter(e => shown(e) && inside(e.getBoundingClientRect())), covered = e => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(Math.min(W - 1, Math.max(0, r.left + r.width / 2)), Math.min(H - 1, Math.max(0, r.top + Math.min(r.height, 40) / 2))); return !(t && (e.contains(t) || t.contains(e))); };
  return { words, seen, buttons: press.length, press: press.filter(e => !covered(e)).length }; }"""
READY = "document.documentElement.dataset.ready === '1' && !!window.__nextup?.M.me() && !!document.querySelector('#v-next-up .stage h1')"
class Demo:
    """the practice copy, as somebody, on 16 March or on another day of the practice weeks"""
    def __init__(self, p, who='KR', w=1440, h=900, week=None):
        self.b = p.chromium.launch(); c = self.b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); self.pg = c.new_page(); self.pg.set_default_timeout(8000); self.errs = []
        self.pg.on('pageerror', lambda e: self.errs.append(str(e))); self.pg.on('console', lambda m: self.errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)
        if week: page = (ROOT / 'nextup-weeks.html').read_text().replace('nextup/weeks', 'nextup2/weeks'); c.route('**/nextup-weeks.html*', lambda r: r.fulfill(status=200, content_type='text/html', body=page))      # until Next Up 2 has a page of its own for the practice weeks
        self.pg.goto(f'{BASE}/nextup-weeks.html?demo=1&week={week}&as={who}' if week else f'{BASE}/nextup2.html?demo=1&as={who}'); self.pg.wait_for_function(READY, timeout=30000); self.pg.evaluate("Promise.all([400, 600, 700, 800].map(w => document.fonts.load(w + ' 20px Commissioner')))"); self.still()
    def still(self): self.pg.wait_for_function("() => { const s = document.querySelector('#v-next-up .stage'), t = s.innerText + s.getBoundingClientRect().height + document.getAnimations().filter(a => a.playState === 'running').length, was = window.__t; window.__t = t; return was === t; }", polling=250)
    def text(self, s): return ' '.join(self.pg.inner_text(s).split()) if self.pg.locator(s).count() else ''
    def run(self, js, a=None): return self.pg.evaluate(js, a)
    def go(self, id): self.run("id => window.__nextup.APP.go('next-up', id)", id); self.still()
    def end(self, tag): ok(not self.errs, f'{tag}: no script error', ' | '.join(self.errs)); self.b.close()
def shot(t, name):
    if SHOTS: t.pg.screenshot(path=f'{SHOTS}/{name}.png')

# who, day, the kind of job to open: the most words and presses on a laptop; on a phone the words and presses one can see. Two thirds of what Next Up had on 30 Dec 2026, and Kris's own ceilings (174 and 18, 62 and 12).
# One word and one press more on the laptop since 1 Jan 2027: More, which Nate asked for. On the phone it took Find's place.
# Three stand above two thirds in presses and say so: the phone's own bar and top have eight to ten of them.
# Nate's day has more since round 1: what waits for his yes is his job, where it said "Nothing due today" over an empty clock, and a teammate's last minutes stand there too (41 and 12 on a phone before).
# Since the night of 1 Jan the line with the number that is with you stands above the testimony on a phone, in sight (five words and one press), a to-do that is due is said in it, and late is said as what it is: by our own day, or the Capitol's.
SCREENS = [('KR', None, None, 175, 19, 62, 13), ('KR', '2026-02-09', None, 192, 21, 63, 13), ('KV', None, None, 163, 17, 67, 11), ('NT', None, None, 151, 19, 54, 14), ('KR', None, 'approve', 179, 20, 65, 14)]
@test
def ceilings(p):
    for who, week, kind, w1, b1, w2, b2 in SCREENS:
        for w, h, words, press in ((1440, 900, w1, b1), (390, 844, w2, b2)):
            t = Demo(p, who, w, h, week); tag = f"first screen: {who}{f' on {week}' if week else ''}{', an approval' if kind else ''}, {w}"
            if kind: t.go(t.run("k => window.__nextup.M.nextUp().find(j => j.kind === k).id", kind))
            c = t.run(COUNT); a, b = (c['words'], c['buttons']) if w > 999 else (c['seen'], c['press']); print('   ', tag, c); shot(t, f"first-{who}{week or ''}{kind or ''}-{w}")
            ok(a <= words, f'{tag}: at most {words} words', a); ok(b <= press, f'{tag}: at most {press} things to press', b); t.end(tag)
    # 30 on the laptop: Get started stands beside the answer now (home-38), six words in view; the plan's own count for such a day is 82 (SHAPE.md).
    for w, h, words, press in ((1440, 900, 31, 11), (390, 844, 30, 9)):
        t = Page(p, w, h, setup=quiet, on=datetime.datetime(2026, 12, 30, 19, 0)); c = t.pg.evaluate(COUNT); print('    December', w, c); s = t.text('#v-next-up .stage')
        ok(c['words'] <= words and c['buttons'] <= press, f'first screen: a December day, {w}: at most {words} words and {press} things to press', c); ok('Nothing due' in s and 'The session opens Wed 20 Jan' in s, 'December: it says when the session opens', s); t.done(f'December, {w}'); t.b.close()

MAIN = "() => { const b = document.querySelector('#v-next-up .open .btn.main'), r = b.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.bottom - 6); return { in: r.top >= 0 && r.bottom <= innerHeight && b.contains(t), wide: document.documentElement.scrollWidth - innerWidth, bottom: r.bottom }; }"
@test
def in_sight(p):
    """the main button is in sight without scrolling, on every size, and nothing is wider than the window"""
    for w, h in ((1280, 720), (1024, 768), (390, 844), (360, 740), (320, 568)):
        for who in ('KR', 'KV', 'NT'):
            t = Demo(p, who, w, h); m = t.run(MAIN); ok(m['in'] and m['wide'] <= 0, f'main button in sight: {who} at {w}x{h}', m)
            if who == 'KR': t.go(t.run("window.__nextup.M.nextUp().find(j => j.kind === 'approve').id")); m = t.run(MAIN); ok(m['in'] and m['wide'] <= 0, f'main button in sight: an approval at {w}x{h}', m)
            t.end(f'{who} at {w}x{h}')

@test
def order(p):
    """what the Capitol closes within two hours, then what is late, then by time; it says why; and what is done is followed by what the list has first"""
    for w, h in ((1440, 900), (390, 844)):
        t = Demo(p, 'KR', w, h); s = t.text('#v-next-up .open'); ok('SB 3025' in s and 'First, because testimony is due in 1 hour' in s, f'order, {w}: what closes within the hour is first, and says why', s[:300])
        nxt = t.run("window.__nextup.M.nextUp()[1].bill"); ok(nxt in t.text('.nx-side'), f'order, {w}: the next of the list stands beside it', [nxt, t.text('.nx-side')])
        t.pg.click('#v-next-up .open [data-do=finish]'); t.pg.wait_for_function("n => document.querySelector('#v-next-up .open .name')?.innerText.replace(/\\u00a0/g, ' ').includes(n)", arg=nxt); s = t.text('#v-next-up .open'); ok('Late, so it comes first' in s and 'Accepted until 1:10 PM' in s, f'order, {w}: then what is late, the first of the list', s[:300])
        ok('Undo' in t.text('#undo'), f'order, {w}: done, and Undo, in the one line at the foot', t.text('#undo')); t.pg.wait_for_timeout(900); t.pg.click('#undo [data-do=undo]'); t.pg.wait_for_function("document.querySelector('#v-next-up .open .name')?.innerText.includes('3025')"); ok(True, f'order, {w}: Undo brings it back'); t.end(f'order, {w}')
    # my own that closes soon while another job is open: in orange beside it, and above it on a phone
    t = Demo(p); t.go(t.run("window.__nextup.M.nextUp().find(j => j.kind === 'approve').id")); s = t.text('.nx-card.hot'); ok('1 hour left' in s and 'SB 3025' in s and t.run("document.querySelector('.nx-side').firstElementChild.classList.contains('hot')"), 'closes soon: the first place beside the open job', s); t.end('closes soon')
    t = Demo(p, 'KR', 390, 844); t.go(t.run("window.__nextup.M.nextUp().find(j => j.kind === 'approve').id")); ok(t.text('.nx-pill') == 'File SB 3025, 1 hour left', 'closes soon: above the job on a phone', t.text('.nx-pill')); t.pg.click('.nx-pill'); t.pg.wait_for_function("document.querySelector('#v-next-up .open .name')?.innerText.includes('3025')"); ok(True, 'closes soon: a press opens it'); t.end('closes soon, phone')

@test
def not_now(p):
    """put down until an hour, always before its own; what is due by tomorrow goes before it, next week's work never does, and it says when it is back"""
    t = Demo(p); t.pg.click('#v-next-up .nx-else[data-do=u-menu]'); s = t.text('[role=menu]'); back = re.search(r'Back at (9:(?:15|30|45) AM)', s); ok('Later today' in s and back, 'not now: it is back before the Capitol closes at 10', s); t.pg.locator('[role=menuitem]', has_text='Later today').click()
    t.pg.wait_for_function("document.querySelector('#v-next-up .open .name')?.innerText.includes('1562')"); ids = t.run("(async () => { const m = await import([...performance.getEntriesByType('resource')].map(r => r.name).find(n => /nextup2\\/next\\.js/.test(n))); return m.queue().map(j => [j.bill, window.__nextup.M.dayOf(window.__nextup.M.due(j).t) <= 1]); })()")
    at = [x[0] for x in ids].index('SB 3025'); ok(all(x[1] for x in ids[:at]), 'not now: only what is due by tomorrow goes before it', ids); t.pg.wait_for_timeout(900); t.pg.click('.nx-all'); t.pg.wait_for_selector('#leaf .wy'); s = t.text('#leaf .wy'); ok(back and f'Put down, back at {back[1]}' in s, 'not now: the list says when it is back', s[:400]); t.end('not now')

@test
def words(p):
    """one word for one thing: position, second approval"""
    for who in ('KR', 'KV', 'NT', 'JT'):
        t = Demo(p, who); t.pg.click('.nx-all'); t.pg.wait_for_selector('#leaf .wy'); s = t.text('#v-next-up') + ' ' + t.text('#leaf'); bad = [x for x in ('our side', 'second look', 'vape', 'undefined', 'NaN') if x in s]; ok(not bad, f'words, {who}: none of the old ones', bad); t.end(f'words, {who}')
    t = Demo(p); s = t.run("window.__nextup.M.nextUp().map(j => window.__nextup.M.kind(j).title).join(' | ')"); ok('Choose our position' in s, 'words: Choose our position', s); t.end('words')

if __name__ == '__main__':
    with sync_playwright() as p:
        for n, f in T.items():
            if L.ONLY and L.ONLY not in n: continue
            try: f(p)
            except Exception as e: ok(False, f'{n}: ran to its end', repr(e)[:600])
    bad = L.res.count(False); print(f'{len(L.res)} checks, {bad} failed'); sys.exit(1 if bad else 0)
