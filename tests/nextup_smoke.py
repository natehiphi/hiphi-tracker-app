# Next Up, the practice copy (R-438): every screen and every panel at four widths. Whole (no script error, no "undefined", no sideways scroll), every control named and
# answered, a thumb's height on the phone, and words that can be read (contrast of at least 4.5, or 3 for large ones).
#   python3 tests/nextup_smoke.py [base] [--w=390] [--as=KR] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys
from playwright.sync_api import sync_playwright
BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/')
opt = lambda k, d=None: next((a.split('=', 1)[1] for a in sys.argv if a.startswith(f'--{k}=')), d)
SIZES = {1440: 900, 1280: 720, 390: 844, 360: 740}; W = [int(x) for x in opt('w', '1440,1280,390,360').split(',')]; WHO = opt('as'); SHOTS = opt('shots')
res = []
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  {str(note)[:900]}' if note and not c else ''), flush=True)
CHECK = r"""() => { const V = window.__nextup.APP.verbs, r = [], leaf = document.querySelector('#leaf:not([hidden])'), root = leaf || document.querySelector('#page'), phone = innerWidth < 821;
  const vis = e => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && +s.opacity > 0; }, reach = e => { const s = getComputedStyle(e, '::before'), t = parseFloat(s.top); return s.position === 'absolute' && s.content !== 'none' && t < 0 ? -2 * t : 0; };
  root.querySelectorAll('[data-do]').forEach(e => { if (!V[e.dataset.do]) r.push('nothing answers ' + e.dataset.do); });
  root.querySelectorAll('button,a[href],input,textarea,select').forEach(e => { if (!vis(e)) return; const b = e.getBoundingClientRect(), n = (e.getAttribute('aria-label') || e.innerText || e.placeholder || (e.labels && e.labels[0] && e.labels[0].innerText) || '').trim().replace(/\s+/g, ' ');
    if (!n) r.push('no name ' + e.outerHTML.slice(0, 90)); if (b.width && (b.right > innerWidth + 1 || b.left < -1) && !e.closest('[data-slides]')) r.push('outside the page: ' + n.slice(0, 40)); if (phone && b.height && b.height + reach(e) < 43.5 && !e.classList.contains('cover')) r.push(`small ${Math.round(b.height)}: ${n.slice(0, 30)}`); });
  if (document.documentElement.scrollWidth > innerWidth + 1) r.push('sideways ' + document.documentElement.scrollWidth);
  root.querySelectorAll('*').forEach(e => { const s = getComputedStyle(e); if (/auto|scroll/.test(s.overflowY) && s.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 200 && s.overflowX !== 'hidden') r.push(`sideways inside ${e.className || e.id}: ${e.scrollWidth} > ${e.clientWidth}`); });
  const t = root.innerText, w = t.match(/.{0,30}(undefined|\bNaN\b|\[object|Invalid Date|\bnull\b).{0,20}/); if (w) r.push('bad word: ' + w[0]); const v = t.match(/.{0,20}\bvap(e|es|ing)\b.{0,20}/i); if (v) r.push('word: ' + v[0]);
  // contrast: the words against the nearest painted ground behind them
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; }, lum = c => { const f = x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const seen = new Set(); const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { const p = walk.currentNode.parentElement, s = walk.currentNode.nodeValue.trim(); if (!s || !p || !vis(p) || p.closest('.sr,[inert],svg,option,.p-way')) continue; const b = p.getBoundingClientRect(); if (b.width < 2) continue; const cs = getComputedStyle(p), key = cs.color + p.className + p.parentElement.className; if (seen.has(key)) continue; seen.add(key);
    let g = null, e = p; for (; e && !g; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3] > 250) g = c; else { const f = e.querySelector(':scope > .g'); if (f) { const d = rgb(getComputedStyle(f).backgroundColor); if (d[3] > 250) g = d; } } } g = g || [255, 255, 255, 255]; const ink = rgb(cs.color); if (ink[3] < 250) continue; const a = lum(ink), z = lum(g), k = (Math.max(a, z) + .05) / (Math.min(a, z) + .05), big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.6 && +cs.fontWeight >= 700); if (k < (big ? 3 : 4.5)) r.push(`contrast ${k.toFixed(1)}: ${s.slice(0, 30)} (${p.className || p.parentElement.className})`); if (phone && parseFloat(cs.fontSize) < 11) r.push('tiny ' + s.slice(0, 30)); }
  return [...new Set(r)].slice(0, 14); }"""
FIND = """() => { const M = window.__nextup.M, B = M.bills(), H = M.hearings(), k = f => (B.find(f) || {}).number, p = n => n && '#bill/' + (n.includes(' of ') ? n.replace(/(\\S+) (\\d+) of (\\d+)/, '$3/$1$2') : n.replace(' ', ''));
  const two = k(b => b.at.length > 1 && b.position > 0), I = M.issueNames().map(n => [n, B.filter(b => (b.issues || []).some(i => i.name === n)).length]).sort((a, b) => b[1] - a[1]);
  return { views: ['#next-up', '#week', '#ahead', '#bills', '#bills/testimony', '#legislators', '#nowhere', p(k(b => M.isLead(b) && b.stage === 'second')), p(two), p(k(b => b.position === 'm' && b.stage === 'second')), p(k(b => b.stage === 'stopped' && b.past.length)), p(k(b => b.position == null)), p(k(b => b.stage === 'final')), '#legislator/' + M.slug(M.legislator(M.committee('HLT').chairId).name.replace(/^\\S+ /, '')), '#legislator/' + M.slug(M.legislator(M.committee('WAM').chairId).name.replace(/^\\S+ /, '')), '#issue/' + M.slug(I[0][0]), '#issue/' + M.slug(I[I.length - 1][0])].filter(Boolean),
    leaves: [['bill', k(b => M.isLead(b) && b.stage === 'second')], ['bill', two], ['bill', k(b => b.position === 'm' && b.stage === 'second')], ['bill', k(b => b.stage === 'stopped' && b.position > 0)], ['bill', k(b => b.position == null)], ['bill', k(b => !b.leads.length && b.position > 0 && b.stage === 'second')], ['hearing', H[0] && H[0].id], ['hearing', (H.find(h => h.by.length > 1) || {}).id], ['committee', 'HLT'], ['legislator', M.committee('HLT').chairId], ['team'], ['person', M.people()[3]], ['nolead'], ['me'], ['told', k(b => M.isLead(b))], ['sort'], ['help'], ['word', 'Lateral'], ['past', B.find(b => b.past.length).past[0].draft.id], ['untracked', 'HB 5'], ['untracked', 'HB 99999']].filter(x => x.length < 2 || x[1]) }; }"""
def run(p, w, who):
    b = p.chromium.launch(); c = b.new_context(viewport={'width': w, 'height': SIZES.get(w, 800)}, has_touch=w < 821, is_mobile=w < 821); pg = c.new_page(); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'{BASE}/nextup.html?demo=1&as={who}'); pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000); pg.wait_for_timeout(400); f = pg.evaluate(FIND); tag = f'{who} {w}'
    def look(name):
        bad = pg.evaluate(CHECK); ok(not bad, f'{tag} {name}', bad)
        if SHOTS: pg.screenshot(path=f"{SHOTS}/{w}{name.replace('#', '-').replace('/', '-').replace(' ', '-')}.png")
    for v in f['views']: pg.evaluate("h => { location.hash = h; }", v); pg.wait_for_timeout(380); look(v)
    pg.evaluate("() => { location.hash = '#next-up'; }"); pg.wait_for_timeout(300)
    for i, l in enumerate(f['leaves']): pg.evaluate("([k, a]) => { const A = window.__nextup.APP; A.close(true); A.leaf(k, a); }", [l[0], l[1] if len(l) > 1 else None]); pg.wait_for_timeout(520); look(f"panel {l[0]} {l[1] if len(l) > 1 else ''}".strip())
    ok(not errs, f'{tag}: no script error', ' | '.join(errs)); b.close()
if __name__ == '__main__':
    with sync_playwright() as p:
        for i, w in enumerate(W): run(p, w, WHO or ['NT', 'KR', 'KV', 'LR'][i % 4])
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
