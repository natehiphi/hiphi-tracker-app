# Next Up 2, the words (R-439): Nate, 23 Dec: "letters" should be referred to as "testimony". The practice copy, every page, panel, fold and kind of open
# job, on laptop and phone: nothing seen or read out says letter, letters, Staff v6, vape, undefined or NaN.
#   python3 tests/nextup2_words.py [base] [--only=KV] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys
from playwright.sync_api import sync_playwright

BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/')
opt = lambda k: next((a.split('=', 1)[1] for a in sys.argv if a.startswith(f'--{k}=')), None)
ONLY, SHOTS = opt('only'), opt('shots')
PEOPLE = [ONLY] if ONLY else ['KV', 'KR', 'NT', 'LR']
READY = "document.documentElement.dataset.ready === '1'"
SAME = {'help', 'word', 'untracked', 'committee', 'legislator', 'person', 'bill', 'hearing', 'past', 'early', 'member', 'talk', 'cal', 'way', 'wrote', 'pinned', 'issue-new', 'issue-who', 'issue-words', 'issue-partner', 'issue-prep'}
found, looked, broke = {}, 0, []

# what can be seen (and the words only a screen reader gets), then what is only read out or shown on hover
READ = r"""() => { const bad = /\bletters?\b|staff\s*v\s*6|\bvape|undefined|\bNaN\b/i, out = [];
  const add = (how, s) => { s.split('\n').forEach(l => { l = l.replace(/\s+/g, ' ').trim(); const m = l.match(bad); if (m) out.push([how, m[0].toLowerCase(), l.length > 140 ? l.slice(Math.max(0, m.index - 60), m.index + 70) : l]); }); };
  add('text', document.body.innerText); add('page title', document.title);
  document.querySelectorAll('option').forEach(o => add('option', o.textContent));
  document.querySelectorAll('[aria-label],[title],[placeholder],[alt],[aria-description],[aria-valuetext]').forEach(e => { if (!e.getClientRects().length) return; for (const a of ['aria-label', 'title', 'placeholder', 'alt', 'aria-description', 'aria-valuetext']) if (e.getAttribute(a)) add(a, e.getAttribute(a)); });
  return out; }"""
# every fold and every "show all" on the page or in the panel over it
UNFOLD = """() => { const r = document.querySelector('#leaf:not([hidden])') || document.querySelector('.view:not([hidden])') || document.querySelector('#page'); let n = 0;
  r.querySelectorAll('details:not([open])').forEach(d => { d.open = true; n++; });
  [...r.querySelectorAll('[aria-expanded=false], [data-do=billsmore], [data-do=ltmore]')].forEach(b => { if (b.isConnected && b.getClientRects().length) { b.click(); n++; } }); return n; }"""
PLAN = r"""() => { const M = window.__nextup.M, A = window.__nextup.APP, B = M.bills(), H = M.hearings(), J = M.state().jobs, k = f => (B.find(f) || {}).number;
  const hash = n => n && '#bill/' + (n.includes(' of ') ? n.replace(/(\S+) (\d+) of (\d+)/, '$3/$1$2') : n.replace(' ', ''));
  const byKind = new Map(); J.filter(j => !j.done).forEach(j => { const key = j.kind + (j.nodoc ? ' no doc' : '') + (M.has(j) ? ' mine' : ''); if (!byKind.has(key)) byKind.set(key, j); });
  const jobs = [...byKind].map(([key, j]) => ({ key, id: j.id, bill: j.bill, mine: M.has(j) }));
  const slug = c => M.slug(M.legislator(M.committee(c).chairId).name.replace(/^\S+ /, '')), I = M.issueNames();
  const views = ['#next-up', '#week', '#ahead', '#bills', '#bills?who=all&group=by', '#bills?who=all&group=issue', '#bills?who=all&also=watch,stopped', '#bills/issues', '#bills/testimony', '#bills/new', '#picture', '#next-up/all', '#team', '#coalitions', '#supporters', '#me', '#find?q=school', '#legislators', '#committees', '#plan', '#nowhere', '#legislator/' + slug('HLT'), '#issue/' + M.slug(I[0]), '#issue/' + M.slug(I[I.length - 1]),
    ...[k(b => M.isLead(b) && b.stage === 'second'), k(b => b.position === 'm' && b.stage === 'second'), k(b => b.stage === 'stopped' && b.past.length), k(b => b.position == null), k(b => b.stage === 'final'), ...jobs.map(j => j.bill)].map(hash).filter(Boolean)];
  const past = B.find(b => b.past.length);
  const leaves = [['bill', k(b => M.isLead(b) && b.stage === 'second')], ['bill', k(b => b.position === 'm')], ['bill', k(b => b.stage === 'stopped')], ['bill', k(b => !b.leads.length && b.position > 0)], ['hearing', H[0] && H[0].id], ['hearing', (H.find(h => h.by.length > 1) || {}).id],
    ['committee', 'HLT'], ['legislator', M.committee('HLT').chairId], ['person', M.people()[3]], ['message', k(b => M.isLead(b))], ['word', 'Monitor'], ['word', 'Second approval'], ['past', past && past.past[0].draft.id], ['nudge', (J.find(j => !j.done && !M.has(j) && j.ids.length && j.b.leads.length) || {}).id], ['member', M.committee('HLT').chairId + '|' + k(b => b.at.includes('HLT'))], ['talk', 'bill:' + k(b => M.isLead(b))], ['cal', 'week'], ['way', k(b => M.isLead(b))], ['wrote', k(b => M.isLead(b))], ['pinned', k(b => M.isLead(b))], ['picture-lead', k(b => !b.leads.length)],
    ...['new', 'who', 'words', 'partner', 'prep'].map(x => ['issue-' + x, x === 'new' ? k(b => M.isLead(b)) : M.slug(I[0]) + (x === 'partner' ? '|' : '')]), ['coalition', k(b => M.isLead(b))], ...['lead', 'name', 'issue', 'mute', 'stage', 'stop', 'copy'].map(x => ['billmenu-' + x, k(b => M.isLead(b) && b.stage === 'second')]), ['untracked', 'HB 5'], ['untracked', 'HB 99999'],
    ['early', k(b => M.nextLetter(b.number) === 'early')], ['list', 'bills'], ['filter', 'bills'], ['help'], ['help', 'dates'], ['help', 'words'], ...[0, 1, 2, 3, 4, 5, 6, 7].map(n => ['help', 'how:' + n]), ...jobs.filter(j => j.mine).map(j => ['outside', j.id]), ...jobs.filter(j => j.mine).map(j => ['outside', 'doc:' + j.id])].filter(x => x.length < 2 || x[1]);
  // a panel added later is opened too, without having to be named here
  Object.keys(A.places || {}).filter(p => p !== 'early' && !leaves.some(l => l[0] === p)).forEach(p => leaves.push([p]));
  return { views: [...new Set(views)], leaves, jobs: jobs.filter(j => j.mine), bills: jobs.map(j => j.bill) }; }"""

def look(pg, where):
    global looked
    looked += 1
    for how, word, text in pg.evaluate(READ):
        if 'CTFH letter' in text: continue      # a teammate's own message in the practice copy's data (staff6/data.js), not the app's words
        at = found.setdefault((word, how, text), [])
        if where not in at: at.append(where)
def both(pg, where):
    look(pg, where)
    if pg.evaluate(UNFOLD): pg.wait_for_timeout(20); pg.evaluate(UNFOLD); pg.wait_for_timeout(20); look(pg, where + ', unfolded')
def tried(tag, where, f):
    try: f()
    except Exception as e: broke.append(f'{tag} {where}: {str(e).splitlines()[0][:160]}')

def run(b, who, w, h):
    phone = w < 1000; tag = f'{who} {w}'; c = b.new_context(viewport={'width': w, 'height': h}, has_touch=phone, is_mobile=phone, reduced_motion='reduce'); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}'); pg.wait_for_function(READY, timeout=20000); pg.wait_for_timeout(300); plan = pg.evaluate(PLAN)
    def shut(): pg.evaluate("() => window.__nextup.APP.close(true)")
    def view(v):
        shut(); pg.evaluate("h => { location.hash = h; }", v); pg.wait_for_timeout(40); both(pg, f'{tag} {v}')
        if v == '#plan' and pg.locator('#v-plan').is_visible():      # My Plan: only whoever has one gets past Next Up here
            for i in (1, 2, 3): pg.evaluate("i => window.__nextup.APP.verbs.planstage(i)", i); pg.wait_for_timeout(40); both(pg, f'{tag} {v}, stage {i + 1}')
        if v == '#bills':
            for by in ('', 'lead', 'issue', 'by'):
                for of in ('me', 'all'): pg.evaluate("h => { location.hash = h; }", f'#bills?who={of}&group={by}'); pg.wait_for_timeout(60); both(pg, f'{tag} Bills {by} {of}')
        if v in ('#week', '#ahead', '#bills/testimony'):
            if pg.evaluate("() => { const b = [...document.querySelectorAll('.view:not([hidden]) [data-a=all]')].find(x => x.getClientRects().length); if (b) b.click(); return !!b; }"):
                pg.wait_for_timeout(50); both(pg, f'{tag} {v} Everyone'); pg.evaluate("() => [...document.querySelectorAll('.view:not([hidden]) :is([data-a=mine],[data-do=li-who][data-a=me])')].forEach(x => x.click())")
    def job(j): shut(); pg.evaluate("i => window.__nextup.APP.go('next-up', i)", j['id']); pg.wait_for_timeout(150); both(pg, f"{tag} job {j['key']}")
    def leaf(k, a):
        if k in ('list', 'filter'): shut(); pg.evaluate("() => { location.hash = '#bills'; }"); pg.wait_for_timeout(200)      # they stand over the list they are about
        pg.evaluate("([k, a]) => { const A = window.__nextup.APP; A.close(true); A.leaf(k, a); }", [k, a]); pg.wait_for_timeout(50); both(pg, f'{tag} panel {k} {a or ""}'.strip())
    def menu(): shut(); pg.evaluate("window.__nextup.APP.leaf('me')"); pg.wait_for_timeout(30); look(pg, f'{tag} your name'); pg.keyboard.press('Escape')
    def search():
        shut(); pg.wait_for_timeout(800)      # on a phone the bar takes no press in its first 0.3 s after somebody typed, and Find is in it now
        if phone: pg.locator('header>nav>[data-of=find]').click()
        else: pg.locator('#find-box').click()
        for q in ('', 'how', 'testimony', 'other', 'zzzz'):
            pg.locator('#find-box').fill(q); pg.wait_for_timeout(40); look(pg, f'{tag} search "{q}"')
        pg.keyboard.press('Escape')
    for v in plan['views']: tried(tag, v, lambda: view(v))
    for j in plan['jobs']: tried(tag, 'job ' + j['key'], lambda: job(j))
    # panels that read much the same whoever is looking are opened once, by the first person; their own jobs and pages everyone opens
    for l in [x for x in plan['leaves'] if who == PEOPLE[0] or x[0] not in SAME]: tried(tag, f'panel {l}', lambda: leaf(l[0], l[1] if len(l) > 1 else None))
    tried(tag, 'More', menu); tried(tag, 'search', search)
    if SHOTS:
        for name, v in (('week', '#week'), ('ahead', '#ahead'), ('testimony', '#bills/testimony')):
            shut(); pg.evaluate("h => { location.hash = h; }", v); pg.wait_for_timeout(700); pg.screenshot(path=f'{SHOTS}/{w}-{who}-{name}.png')
        shut(); pg.evaluate("() => window.__nextup.APP.leaf('help')"); pg.wait_for_timeout(500); pg.locator('#leaf [aria-expanded=false]').nth(1).click(); pg.wait_for_timeout(500); pg.screenshot(path=f'{SHOTS}/{w}-{who}-help.png')
    for e in errs: broke.append(f'{tag}: script error: {e[:200]}')
    print(f'    {tag}: {len(plan["views"])} pages, {len(plan["leaves"])} panels, jobs: {", ".join(j["key"].replace(" mine", "") for j in plan["jobs"]) or "none of their own"}', flush=True); c.close()

if __name__ == '__main__':
    with sync_playwright() as p:
        b = p.chromium.launch()
        for who in PEOPLE:
            for w, h in ((1440, 900), (390, 844)): run(b, who, w, h)
        b.close()
    for word in sorted({k[0] for k in found}):
        rows = [(k, v) for k, v in found.items() if k[0] == word]
        print(f'\nFAIL "{word}": {len(rows)}')
        for (_, how, text), at in sorted(rows, key=lambda r: r[0][2]): print(f'  [{how}] {text!r}\n      at {at[0]}' + (f' (+{len(at) - 1})' if len(at) > 1 else ''))
    for x in broke: print('FAIL', x)
    print(f'\n{looked} looks, {len(found)} wrong words, {len(broke)} things that could not be opened or threw'); sys.exit(1 if found or broke else 0)
