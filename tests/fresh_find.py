# The fresh design, "The road" (fresh.html, R-451): what a colleague types into Find, and whether the answer is true. The truth is counted here from the practice data: the hearings, the positions, the leads and the
# words straight from demo/snapshot.json, which bills still move and what is due from Next Up 2's own model (nextup2/m.js, count.js). Nothing of fresh/ is asked what is right. Then the page is asked: the
# sentence, the bills it lists, and that it names what it did not use. At the end every address that an answer names is opened in Next Up 2.
#   python3 tests/fresh_find.py [base] [--only=questions,places]      base defaults to http://127.0.0.1:8833
import datetime as dt, json, pathlib, re, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; ARGS = [a for a in sys.argv[1:] if a.startswith('--')]; BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8833'])[0].rstrip('/'); res = []
ONLY = next((a[7:].split(',') for a in ARGS if a.startswith('--only=')), [])
def ok(c, m, note=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  {str(note)[:700]}' if not c else ''), flush=True)
OKAY = re.compile(r'^(https?://(127\.0\.0\.1|localhost)(:\d+)?/|https://(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)/|about:|data:|blob:)')
def context(b, w=1440, h=900): c = b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce'); c.route('**/*', lambda r: r.continue_() if OKAY.match(r.request.url) else r.abort()); return c

# ---------- the truth ----------
SNAP = json.loads((ROOT / 'demo/snapshot.json').read_text()); NOW = dt.datetime(2026, 3, 16, 9, 0); HST = dt.timezone(dt.timedelta(hours=-10)); YEAR = SNAP['session_year']
name = lambda n: re.sub(r'^([HS]B)\s*0*', r'\1 ', n)
RAW = {name(b['bill_number']): b for b in SNAP['bills'] if b['session_year'] == YEAR}; CAMP = {c['id']: f"{c['name']} {c['public_name']}" for c in SNAP['campaigns']}; SUBJECT = {}
for x in SNAP['billCampaigns']: SUBJECT[x['bill_id']] = f"{SUBJECT.get(x['bill_id'], '')} {CAMP.get(x['campaign_id'], '')}"
MODEL = """async () => { const M = await import('/nextup2/m.js'), C = await import('/nextup2/count.js'), all = C.ours(), y = M.state().year, job = b => M.job(b.number);
  const J = j => j && { kind: j.soon ? 'soon' : j.kind, who: j.ids.map(M.nameOfId), t: M.due(j).t, day: M.dayOf(M.due(j).t), late: !!j.late || j.kind === 'late', behind: !!j.behind };
  return { now: M.now(), bills: all.map(b => ({ n: b.number, name: b.name, pos: b.position == null ? null : String(b.position), stage: b.stage, chamber: b.chamber, leads: b.leads, ask: !!b.ask, gate: b.gate && b.gate.t < 1e8 ? M.dayOf(b.gate.t) : null, heard: M.hearingsOf(b.number).map(h => [M.dayOf(h.at), M.time(h.at), String(h.room).replace(/^0+/, '')]), job: J(job(b)) })),
    gone: M.bills().filter(b => b.year === y && b.stage === 'stopped').map(b => b.number), goneOurs: C.stopped(C.every(y)).length, watch: M.watched().filter(b => b.year === y).length, law: C.law(C.every(y)).length, governor: C.governor(C.every(y)).length, risk: C.atRisk().map(r => r.b.number), mine: C.ours('me').map(b => b.number),
    jobs: Object.fromEntries(M.people().map(p => [p, C.withYou(p).length])) }; }"""
D = {}
def learn(pg):
    global D; D = pg.evaluate(MODEL); D['by'] = {b['n']: b for b in D['bills']}
L = lambda f: {b['n'] for b in D['bills'] if f(b)}
def position(n): return RAW[n]['position']      # HB 1965 alone differs: the practice morning takes its position away, so that there is one to choose
day = lambda y, m, d: (dt.date(y, m, d) - NOW.date()).days
on = lambda a, z=None: L(lambda b: any(a <= h[0] <= (a if z is None else z) for h in b['heard']))
at = lambda a, z=None: L(lambda b: b['job'] and a <= b['job']['day'] <= (a if z is None else z))
heard = lambda: L(lambda b: b['heard']); rest = lambda b: b['n'] in ('HB 108',) or b['stage'] == 'final'
need = lambda day_=None: L(lambda b: not b['heard'] and b['stage'] != 'final' and (position(b['n']) or '').find('oppose') < 0 and (day_ is None or b['gate'] == day_))
kind = lambda *k: L(lambda b: b['job'] and b['job']['kind'] in k)
def says(*words):
    """ours that still move and hold one of these words, whole, in what the Legislature or we wrote about them, or in the name of their subject"""
    r = re.compile(r'(?<![a-z0-9])(' + '|'.join(words) + r')', re.I); return L(lambda b: r.search(' '.join(str(RAW[b['n']].get(k) or '') for k in ('title', 'description', 'nickname', 'public_summary')) + f" {b['name']} {SUBJECT.get(RAW[b['n']]['id'], '')}"))

# ---------- the questions: [what is typed, the bills (None: not asked), what the answer must say, what it may not say] ----------
def questions():
    late = L(lambda b: b['job'] and b['job']['late']); behind = L(lambda b: b['job'] and b['job']['behind'] and not b['job']['late'] and b['job']['kind'] in ('write', 'fix', 'approve', 'second', 'file')); wed, thu, fri, m30, a10 = day(2026, 3, 18), day(2026, 3, 19), day(2026, 3, 20), day(2026, 3, 30), day(2026, 4, 10)
    pos = lambda w: L(lambda b: (position(b['n']) or '').find(w) >= 0); led = lambda p: L(lambda b: p in b['leads']); first, second = kind('approve'), kind('second'); final = L(lambda b: b['stage'] == 'final'); n = len(D['bills']); kv = led('Kevin') | L(lambda b: b['job'] and 'Kevin' in b['job']['who'])
    num = lambda k, one='bill', more='bills': f'{k} {one if k == 1 else more}'
    return [
        ('late', late | behind, [f'Testimony for {sorted(late)[0]} is late' if len(late) == 1 else f'Testimony for {len(late)} bills is late', 'past our own deadline'], ['at risk']),
        ('overdue', late | behind, ['is late'], ['at risk']), ('is anything late', late | behind, ['is late'], []), ('what is late', late | behind, ['is late'], ['says “what”']),
        ('all bills', L(lambda b: True), [f'All {n} bills', f"{D['goneOurs']} more have stopped"], []), ('bills', L(lambda b: True), [f'All {n} bills'], []), ('how many bills', L(lambda b: True), [f'All {n} bills'], []),
        ('wednesday', on(wed) | at(wed), [f'{num(len(on(wed)))} have a hearing', 'something due'], []), ('friday', on(fri) | at(fri), [f'{num(len(on(fri)))} have a hearing', f'{len(at(fri))} have something due'], []), ('20 march', on(fri) | at(fri), [f'{num(len(on(fri)))} have a hearing'], []), ('march 20', on(fri) | at(fri), [f'{num(len(on(fri)))} have a hearing'], []), ('3/20', on(fri) | at(fri), [f'{num(len(on(fri)))} have a hearing'], []),
        ('thursday', on(thu) | at(thu) | need(thu), ['1 bill has a hearing', f'{len(need(thu))} needs a hearing by then'], []), ('today', on(0) | at(0), [f'{num(len(on(0)))} have a hearing', f'{len(at(0))} have something due'], []), ('tomorrow', on(1) | at(1), [f'{num(len(on(1)))} have a hearing', f'{len(at(1))} have something due'], []),
        ('hearings this week', on(0, 6), [f'{num(len(on(0, 6)))} have a hearing'], []), ("today's hearings", on(0), [f'{num(len(on(0)))} have a hearing'], []), ('hearings', heard(), [f'{num(len(heard()))} have a hearing'], []), ('my hearings', heard() & set(D['mine']), [f"{len(heard() & set(D['mine']))} of your bills have a hearing"], []),
        ('room 229', L(lambda b: any(h[2] == '229' for h in b['heard'])), ['room 229'], []), ('next hearing', L(lambda b: any(h[0] == 0 and h[1] == '1:10 PM' for h in b['heard'])), ['1:10 PM today', 'room 225'], []),
        ('30 march', need(m30), [f'{num(len(need(m30)))} need a hearing'], []), ('support 30 march', need(m30) & pos('support'), [f'{num(len(need(m30) & pos("support")))} that we support need a hearing by Mon 30 March'], []), ('2 april', set(), ['nothing is due'], []), ('31 february', set(), ['There is no 31 February'], []),
        ('deadlines', need(), [f'{len(need(m30))} by Mon 30 March', f'{len(need(a10))} by Fri 10 April'], []), ('what stops on 30 march', need(m30), ['need a hearing by Mon 30 March'], []), ('no hearing', need(), [f'{num(len(need()))} need a hearing'], []), ('bills without a hearing', need(), [f'{num(len(need()))} need a hearing'], []),
        ('support no hearing', need() & pos('support'), [f'{num(len(need() & pos("support")))} that we support need a hearing'], []), ('nobody asked', L(lambda b: b['n'] in need() and not b['ask']), ['nobody has asked for'], []), ('asked', L(lambda b: b['n'] in need() and b['ask']), ['the chair’s answer'], []),
        ('what is a hearing', set(), ['a committee listens to testimony'], []), ('what is second approval', set(), ['approved by two people'], []), ('crossover', set(), ['must be through its committee'], []), ('what passed this year', final, ['None of our bills is law' if not D['law'] else f"{D['law']} ", f'{num(len(final))} have passed both House and Senate'], []), ('governor', set(), ['No bill of ours waits for the Governor'], []), ('conference', final, [f'{num(len(final))} wait for House and Senate'], []),
        ('settings', set(), ['in the full app'], []), ('help', set(), ['Each line is a bill'], []), ('alerts', set(), ['in the full app'], []), ('vice chair', set(), ['in the full app'], []), ('add a bill', set(), ['in the full app'], []), ('who is going to HB 1523', {'HB 1523'}, ['Who goes to a hearing'], []),
        ('approval', first | second, [f'{len(first)} testimony waits for approval', f'{len(second)} for a second one', 'are approved'], []), ('second approval', second, [f'{len(second)} testimonies wait for a second approval'], []), ('approved', kind('file', 'late') | {'HB 1780', 'HB 1870', 'HB 1898', 'SB 2969'}, ['are approved'], []),
        ('to write', kind('write'), [f"{len(kind('write'))} testimonies are to be written"], []), ('fix', kind('fix'), [f"{len(kind('fix'))} testimonies are sent back"], []), ('not filed', kind('write', 'fix', 'approve', 'second', 'file', 'late'), ['not filed yet'], []), ('bills without testimony', None, ['does not understand “without”'], []), ('not support', None, ['does not understand “not”'], []),
        ('at risk', set(D['risk']), [f"{num(len(D['risk']))} are at risk"], []), ('no lead', L(lambda b: not b['leads']), ['have no lead'], []), ('oppose', pos('oppose'), [f"We oppose {len(pos('oppose'))} of our {n}"], []), ('support', pos('support'), [f"We support {len(pos('support'))} of our {n}"], []), ('no position', L(lambda b: b['pos'] is None), ['has no position yet'], []),
        ('monitor', set(), [f"We only monitor {D['watch']} bills"], []), ('stopped', set(), [f"{D['goneOurs']} of our bills have stopped"], []), ('hb 10', set(), ['HB 10', 'stopped'], []), ('hb 9999', set(), ['HB 9999 is not one of our bills'], []), ('who leads HB 1523', {'HB 1523'}, [f"{D['by']['HB 1523']['leads'][0]} leads it"], []), ('HB 1523 and HB 1573', {'HB 1523', 'HB 1573'}, ['HB 1523 and HB 1573'], []),
        ('kevin', kv, [f"Kevin has {num(D['jobs']['Kevin'], 'thing', 'things')} to do", f"leads {num(len(led('Kevin')))}"], []), ('kevin hearings', kv & heard(), [f'{num(len(kv & heard()))} that Kevin leads or works on have a hearing'], []), ('saya', set(), ['Saya has nothing to do now', 'leads no bills'], []), ('chair chang', L(lambda b: b['n'] in need() and 'HOU' == (RAW[b['n']].get('referrals') or [''])[-1]) or None, ['Chang chairs Senate Housing'], []),
        ('house', L(lambda b: b['chamber'] == 'House'), ['are in the House'], []), ('passed the senate', L(lambda b: b['n'][0] == 'S' or b['stage'] == 'final'), ['have passed the Senate'], []),
        ('tobacco', says('tobacco'), ['Looked through our', 'have stopped'], []), ('tobaco', says('tobacco'), ['so this is “tobacco”'], []), ('bus', says('bus', 'buses') - says('busi'), ['HB 1780'], []), ('fluoride', set(), ['None of our bills says “fluoride”', 'not on our list'], []), ('tobacco no hearing', says('tobacco') & need(), ['for “tobacco” need a hearing'], []),
        ('fluoride support', set(), ['No bill of ours says “fluoride”'], []), ('zzyzx', set(), ['None of our bills says “zzyzx”'], []), ('tobacco zzyzx', None, ['none has “zzyzx”'], []), ('yesterday', set(), ['looks ahead only'], []), ('what did i do', set(), ['looks ahead only'], []), ('minimum wage', set(), ['No bill of ours has all of “minimum wage”'], []),
        ('testimony due today', at(0) & kind('write', 'fix', 'approve', 'second', 'file', 'late'), [f"{num(len(at(0) & kind('write', 'fix', 'approve', 'second', 'file', 'late')))} have testimony due"], []), ('testimony due tomorrow', at(1) & kind('write', 'fix', 'approve', 'second', 'file', 'late'), ['have testimony due'], []), ('james tomorrow', L(lambda b: b['job'] and b['job']['day'] == 1 and 'James' in b['job']['who']), ['something due for James'], []), ('patti tomorrow', L(lambda b: b['job'] and b['job']['day'] == 1 and 'Patti' in b['job']['who']), ['nothing is due for Patti'], []),
        ('strongly support', L(lambda b: position(b['n']) == 'strongly_support' or b['pos'] == '2'), [f"We strongly support {len(L(lambda b: b['pos'] == '2'))} of our {n}"], []), ('house bills', L(lambda b: b['n'][0] == 'H'), [f"{len(L(lambda b: b['n'][0] == 'H'))} bills that began in the House"], []), ('senate bills no hearing', L(lambda b: b['n'][0] == 'S') & need(), ['that began in the Senate need a hearing'], []),
        ('who chairs transportation', L(lambda b: b['stage'] == 'second' and re.search(r'TR[NS]', (RAW[b['n']].get('current_committee') or ''))) or None, ['House Transportation', 'Senate Transportation', '808-'], []), ('what is new', None, ['got a hearing since Friday'], []), ('who do i ask', L(lambda b: b['n'] in need() and not b['ask'] and b['n'] in D['mine']), ['of yours need a hearing nobody has asked for'], []), ('what stops in march', L(lambda b: b['n'] in need() and b['gate'] <= 15), [f"{len(L(lambda b: b['n'] in need() and b['gate'] <= 15))} bills need a hearing or stop in the rest of March"], []),
        ('1523 1562', {'HB 1523', 'HB 1562'}, ['HB 1523 and HB 1562'], []), ('what can i ignore', set(), ['says “ignore”'], ['bills of yours']), ('who is away', set(), ['in the full app'], []),
    ]

SEEN = """() => { const say = document.querySelector('#say'), t = e => (e?.innerText || '').replace(/\\s+/g, ' ').trim(); return { h: t(document.querySelector('#answer')), all: t(say), bills: [...document.querySelectorAll('#road [role=option]')].map(o => o.dataset.n),
  links: [...say.querySelectorAll('a[target=_blank]')].map(a => a.getAttribute('href')), view: document.body.dataset.view, tab: t(document.querySelector('#scope [aria-pressed=true]')), high: document.querySelector('#top').getBoundingClientRect().height }; }"""
def main():
    with sync_playwright() as p:
        b = p.chromium.launch(); c = context(b); errs = []; pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(f'{BASE}/fresh.html?demo=1&as=KR'); pg.wait_for_function("document.documentElement.dataset.letters === '1'", timeout=40000); learn(pg); links = {}
        # the model against the snapshot itself: every hearing ahead of a bill of ours, its day and its room
        ids = {b['id']: n for n, b in RAW.items()}; raw = {}
        for h in SNAP['hearings']:
            t = dt.datetime.strptime(h['scheduled_at'][:16], '%Y-%m-%dT%H:%M') - dt.timedelta(hours=10); n = ids.get(h['bill_id'])
            if n in D['by'] and t > NOW and h['status'] == 'scheduled': raw.setdefault(n, set()).add(((t.date() - NOW.date()).days, (re.search(r'\d+', h['room'] or '') or ['0'])[0].lstrip('0')))
        model = {n: {(h[0], h[2]) for h in x['heard']} for n, x in D['by'].items() if x['heard']}; ok(raw == model, f'the {len(model)} bills with a hearing ahead are those of the snapshot, each with its day and room', {n: (raw.get(n), model.get(n)) for n in set(raw) | set(model) if raw.get(n) != model.get(n)})
        if not ONLY or 'questions' in ONLY:
            Q = questions(); ok(len(Q) >= 40, f'{len(Q)} questions, each with the answer that the practice data gives')
            for q, bills, words, never in Q:
                pg.fill('#find', ''); pg.fill('#find', q); pg.wait_for_function("q => document.querySelector('#find').value === q && document.body.dataset.view === 'set' && document.querySelector('#answer')", arg=q); x = pg.evaluate(SEEN); got = set(x['bills']); bad = []
                if bills is not None and got != bills: bad.append(f'lists {len(got)}, true are {len(bills)}; missing {sorted(bills - got)[:6]}, too many {sorted(got - bills)[:6]}')
                bad += [f'does not say “{w}”' for w in words if w not in x['all']] + [f'says “{w}”' for w in never if w in x['all']]; bad += [] if not x['tab'] else [f'“{x["tab"]}” is underlined']
                if not bills and bills is not None and not x['links'] and 'looks ahead' not in x['all'] and q not in ('31 february', 'governor', 'crossover'): bad.append('no bill, and no place to look')
                ok(not bad, f'{q}: {x["h"][:110]}', bad); links.update({a: q for a in x['links']})
        if not ONLY or 'places' in ONLY:
            # every place that stands in an answer, on a bill or in the menu: it opens exactly that, and the numbers said here are the numbers there
            places = pg.evaluate("async () => { const F = await import('/fresh/full.js'), M = await import('/nextup2/m.js'), b = M.bill('HB 1523'); return F.PLACES.flatMap(x => [x[3](b), x[3](null)]).concat(Object.values(F.ON).map(f => f(b)), F.teammate('Kevin'), 'me', 'me/messages', 'me/help', 'picture', 'bills/new', 'bills/testimony', 'legislators', 'next-up', 'week?who=all', 'bills?who=all&stage=stopped', 'bills?who=all&side=monitor', F.words('tobacco'), F.anywhere('fluoride')); }")
            places = sorted(set(places) | {a.split('#', 1)[1] for a in links if '#' in a}); n2 = c.new_page(); n2.on('pageerror', lambda e: errs.append(str(e))); wrong, texts = [], {}
            for a in places:
                n2.goto('about:blank'); n2.goto(f'{BASE}/nextup2.html?demo=1&as=KR#{a}'); n2.wait_for_function("document.documentElement.dataset.ready === '1' && (document.querySelector('main')?.innerText || '').trim().length > 20", timeout=40000); a.startswith('find?q=fluoride') and n2.wait_for_function("document.body.innerText.includes('Not on our list')", timeout=15000); t = ' '.join(n2.inner_text('body' if a.startswith('find?') else 'main').split()); texts[a] = t
                if re.search(r'not found|no such page|nothing here', t[:400], re.I) or n2.url.split('#')[-1].split('?')[0] != a.split('?')[0]: wrong.append((a, n2.url.split('#')[-1], t[:90]))
            ok(not wrong, f'all {len(places)} places open what they name', wrong); tob = len([n for n in RAW if n in D['by'] and n in says('tobacco')]); t = texts['bills?who=all&words=tobacco&also=watch,stopped']; pg.fill('#find', 'tobacco'); pg.wait_for_function("(document.querySelector('#answer')?.innerText || '').includes('tobacco')"); m = re.search(r'(\d+) more have stopped', pg.inner_text('#say'))
            ok(m and str(tob + int(m[1])) in re.findall(r'\d+', t[:400]), f'tobacco: {tob} here and {m and m[1]} that have stopped are the number Next Up 2 gives', t[:300]); t = texts['find?q=fluoride']; ok('Not on our list' in t, 'fluoride: the full app has the others', t[:300])
            t = texts['bills?who=all&stage=stopped']; ok(str(len(D['gone'])) in re.findall(r'\d+', t[:500]), f"stopped: {len(D['gone'])} there, as here", t[:300])
        ok(not errs, 'no script error', errs[:3]); b.close()
    print(f'{sum(res)} of {len(res)}'); sys.exit(0 if all(res) else 1)
main()
