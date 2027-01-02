# The fresh design, "The road" (fresh.html, R-451 stage 4): every number on it is the one Next Up 2 counts (nextup2/count.js), for everybody on the team and for each view.
# The page writes them, the engine is asked separately in the same tab, and the lines behind a number are counted as well.
#   python3 tests/fresh_numbers.py [base]      base defaults to http://127.0.0.1:8833
import re, sys
from playwright.sync_api import sync_playwright
BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/'); res = []
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  {str(note)[:900]}' if not c else ''), flush=True)

# a test reaches this laptop and the letters, nothing else: any other address is refused, and named at the end
OKAY = re.compile(r'^(https?://(127\.0\.0\.1|localhost)(:\d+)?/|https://(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)/|about:|data:|blob:)'); refused = []
def only_here(c): c.route('**/*', lambda r: r.continue_() if OKAY.match(r.request.url) else (refused.append(r.request.url.split('?')[0]), r.abort())); return c

READ = """async () => { const C = await import('/nextup2/count.js'), M = await import('/nextup2/m.js'), n = l => l.length, st = b => M.stands(b), of = l => ({ all: n(l), have: n(l.filter(b => st(b) === 'set')), rest: n(C.rest(l)), gates: C.byGate(l).map(g => [g.gate.id, n(g.list)]) });
  const cards = l => l.length, since = M.toT('2026-03-13T15:00:00-10:00'), people = {}; for (const p of M.people()) people[p] = { jobs: cards(C.withYou(p)), today: cards(C.today(p)), leads: n(C.ours(p)) };
  return { me: M.me(), team: of(C.ours()), mine: of((await import('/fresh/facts.js')).onMine()), risk: C.atRisk().map(r => r.b.number), riskMine: C.atRisk(C.ours('me')).map(r => r.b.number), withMe: cards(C.withYou()), today: cards(C.today()), posted: C.posted(since).map(b => b.number), people, nolead: C.ours().filter(b => !b.leads.length).map(b => b.number) }; }"""
LINES = "[...document.querySelectorAll('#road [role=option]')].length"; OPEN = "[...document.querySelectorAll('#road .on')].map(e => e.dataset.n)"

class Page:
    def __init__(self, p, who): self.b = p.chromium.launch(); self.pg = only_here(self.b.new_context(viewport={'width': 1440, 'height': 900})).new_page(); self.pg.set_default_timeout(8000); self.pg.set_default_navigation_timeout(40000); self.errs = []; self.who = who; self.pg.on('pageerror', lambda e: self.errs.append(str(e))); self.go()
    def go(self, at=''): self.pg.goto('about:blank'); self.pg.goto(f'{BASE}/fresh.html?demo=1&as={self.who}{at}'); self.pg.wait_for_function("document.documentElement.dataset.letters === '1'", timeout=40000)
    def text(self, s): return ' '.join(self.pg.inner_text(s).split()) if self.pg.locator(s).count() else ''
    def run(self, js, a=None): return self.pg.evaluate(js, a)
    def caps(self): return dict(self.run("[...document.querySelectorAll('.cap')].map(e => [e.dataset.key, +e.querySelector('b').innerText])"))

def ends(t, x, tag, own):
    """the numbers at the ends of the lines, and the lines behind each"""
    c = t.caps(); want = {f'wall:{i}': n for i, n in x['gates']}; got = {k: v for k, v in c.items() if k.startswith('wall:')}
    # a day before the main one carries its number at the top, beside its name
    top = {k: int(m[1]) for k, s in t.run("[...document.querySelectorAll('#axis [data-key]')].map(e => [e.dataset.key, e.innerText])") if (m := re.search(r': (\d+) needs? a hearing$', s))}; got.update(top)
    # a day all of whose bills stand open with their names needs no number: the lines themselves are counted
    got.update({k: v for k, v in want.items() if k not in got and not own and t.run("async id => { const C = await import('/nextup2/count.js'), g = C.byGate(C.ours()).find(g => `wall:${g.gate.id}` === id), on = [...document.querySelectorAll('#road .on')].map(e => e.dataset.n); return !!g && g.list.every(b => on.includes(b.number)); }", k)})
    ok(all(want.get(k) == v for k, v in got.items()) and (own or got == want), f'{tag}: how many stop on each day', [got, want]); ok(c.get('have', 0) == x['have'], f'{tag}: {x["have"]} have a hearing', c)
    if not own: ok(c.get('rest', 0) == x['rest'], f'{tag}: {x["rest"]} need nothing now', c); ok(c.get('have', 0) + c.get('rest', 0) + sum(got.values()) == x['all'], f'{tag}: the numbers add up to all {x["all"]}', [c, got])
    for k, v in c.items():
        t.run("k => document.querySelector(`.cap[data-key=\"${k}\"]`).click()", k); t.pg.wait_for_function("k => location.hash.includes(encodeURIComponent(k))", arg=k); n = len(t.run(OPEN)); s = t.text('#answer'); ok(n == v and re.search(rf'\b{v}\b', s), f'{tag}: {k}, {v} written, {v} lines behind it', [n, s]); t.pg.click('.back'); t.pg.wait_for_function("document.querySelectorAll('.cap').length > 0")

def person(p, who, name):
    t = Page(p, who); t.go('#mine'); x = t.run(READ); ok(x['me'] == name, f'{name}: is who the page is for', x['me'])
    if x['mine']['all']: ok(t.run(LINES) == x['mine']['all'], f'{name}: my bills are {x["mine"]["all"]} lines', t.run(LINES)); ends(t, x['mine'], f'{name}, my bills', True)
    t.go('#mine'); s = t.text('#say h1'); one = t.run("async () => { const C = await import('/nextup2/count.js'), l = C.withYou(); return l.length ? [l[0].bill, 1 + (l[0].more || []).length] : []; }")
    if x['withMe']:
        ok(one[0] in s or f'{one[1]} bills' in s, f'{name}: {x["withMe"]} with me, and the first of them is the sentence on top', [s, one]); open1 = t.run("[...document.querySelectorAll('#road .on')].map(e => e.innerText).join(' ')"); need = t.run("async () => { const C = await import('/nextup2/count.js'); return C.today().flatMap(j => [j.b, ...(j.more || []).map(x => x.b)]).map(b => b.number); }"); ok(all(n in open1.replace('\u00a0', ' ') for n in need), f'{name}: all {x["today"]} of today stand on the road with their number', [need, open1[:400]])
    else: ok('nothing is with you now' in s, f'{name}: nothing with me, and it says so', s)
    t.go('#all'); ok(t.run(LINES) == x['team']['all'] and f'{len(x["risk"])} of {x["team"]["all"]} bills at risk' in t.text('#say'), f'{name}: everyone’s, {len(x["risk"])} of {x["team"]["all"]} at risk', [t.run(LINES), t.text('#say')]); ok(sorted(t.run(OPEN)) == sorted(x['risk']), f'{name}: and these are the lines that stand open', [t.run(OPEN), x['risk']])
    t.pg.click('#say [data-key=since]'); s = t.text('#answer'); ok(f'{len(x["posted"])} bills got a hearing since Friday' in s, f'{name}: {len(x["posted"])} since Friday', s); t.pg.click('.back'); t.pg.wait_for_function("document.querySelectorAll('.cap').length > 0"); ends(t, x['team'], f'{name}, everyone’s', False)
    t.go('#people'); rows = t.run("[...document.querySelectorAll('#road .on')].map(e => [e.dataset.n, e.innerText.replace(/\\s+/g, ' ').trim()])"); bad = []
    for n, s in rows:
        who1 = x['me'] if n == 'You' or s.startswith('You ') else n
        if n == 'nobody' or s.startswith('Nobody'): want, got = [0, len(x['nolead'])], None
        else: want, got = [x['people'][who1]['jobs'], x['people'][who1]['leads']], None
        got = [int((re.search(r'(\d+) to do', s) or [0, 0])[1]), int((re.search(r'leads? (\d+)', s) or [0, 0])[1])]
        if got != want: bad.append([n, s, want])
    ok(not bad and len(rows) >= sum(1 for v in x['people'].values() if v['jobs'] or v['leads']), f'{name}: by person, {len(rows)} rows, each number the engine’s', bad or rows)
    return t, x

with sync_playwright() as p:
    for who, name in (('KR', 'Kris'), ('KV', 'Kevin'), ('NT', 'Nate'), ('SY', 'Saya')):
        t = None
        try:
            t, x = person(p, who, name)
            if who == 'KR':
                for n, v in x['people'].items():      # find says the same of a person as the picture does
                    t.go(f'#all/find%3A{n}'); s = t.text('#answer'); lead = x['people'][n]['leads']; want = f'{lead} bill' if lead else 'no bills'; do = f'{v["jobs"]} thing' if v['jobs'] else 'nothing to do'; ok(want in s and do in s and (not v['today'] or f'{v["today"]} today' in s), f'find “{n}”: {lead} led, {v["jobs"]} to do, {v["today"]} today', s)
                t.go('#all/risk'); ok(sorted(t.run(OPEN)) == sorted(x['risk']), 'at risk: its lines', t.run(OPEN)); t.go('#all/since'); ok(set(x['posted']) == set(t.run(OPEN)), f'since Friday: {len(x["posted"])} written, and those lines and no others', t.run(OPEN))
                # after something is done the numbers are the engine's again
                t.go('#SB-3025'); t.pg.click('[data-do=filed]'); t.pg.wait_for_selector('#was'); t.pg.click('.back'); t.pg.wait_for_function("document.querySelectorAll('#road .on').length > 0"); y = t.run(READ); t.go('#people'); s = t.text('#road'); ok(y['withMe'] == x['withMe'] - 1 and s.startswith(f'You {y["withMe"]} to do'), 'one filed: one fewer, on the page and in the engine', [s[:60], y['withMe'], y['today']])
            ok(not t.errs, f'{name}: no script error', t.errs[:3])
        except Exception as e: ok(False, f'{name} broke off', repr(e)[:900])
        finally:
            if t: t.b.close()
ok(not refused, 'no other address was asked for, by this page or by the full app in a tab beside it', sorted(set(refused)))
print(f'{sum(res)} of {len(res)} passed'); sys.exit(0 if res and all(res) else 1)
