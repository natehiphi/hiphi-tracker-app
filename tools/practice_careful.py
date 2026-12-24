# The careful run (R-440): a program plays all twelve people through a practice week of Next Up by pressing the real buttons, then compares what was on
# their screens, and what got filed, with a separate count made from the raw data (tools/practice_expect.mjs).
#   python3 tools/practice_careful.py --week=2026-02-09 [--stops=2] [--cover[=JN]] [--out=FOLDER]     one week. The three weeks can run side by side.
#   python3 tools/practice_careful.py --report=FOLDER [--week=...]                               the comparison again, from what a run saved
# No database and nothing sent anywhere: a shared practice record on 127.0.0.1 (tools/practice_share.mjs), nobody played. window.__nextup.M is only READ,
# to know what is on a list and what is saved; everything is DONE with the screen's own buttons. Position and lead choices are left, and counted.
import json, os, socket, subprocess, sys, tempfile, time, urllib.request, collections
from datetime import datetime, timezone, timedelta
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OPT = dict((a[2:].split('=', 1) + [True])[:2] for a in sys.argv[1:] if a.startswith('--'))
WEEKS = ['2026-01-26', '2026-02-09', '2026-03-02']; HST = timezone(timedelta(hours=-10)); HR = 36e5
say = lambda t: datetime.fromtimestamp(t / 1000, HST).strftime('%a %-d %b %-I:%M %p') if t else '-'
ms = lambda s: datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp() * 1000 if s else None
READY = "document.documentElement.dataset.ready === '1' && !document.documentElement.dataset.moving && !!window.__nextup?.M?.me() && !!window.HIPHI_WEEK"
# what is on this person's list: every line, and the jobs folded into it. `shown`: it has a place on the screen without opening "Later".
LIST = r"""() => { const M = window.__nextup.M, V = document.querySelector('#v-next-up'), shown = new Set();
  V.querySelectorAll('.nx-one [data-k^="job:"]:not(.done):not(.nx-out), .nx-side [data-k^="job:"]').forEach(e => shown.add(e.dataset.k.slice(4)));
  return M.nextUp().flatMap(j => { const line = [j, ...(j.more || [])], here = line.some(x => shown.has(String(x.id))); return line.map(x => ({ id: String(x.id), head: String(j.id), kind: x.kind, bill: String(x.bill).replace(/\s/g, ''), committee: x.h?.committee || null, draft: x.d?.id || null, status: x.d?.status || null, nodoc: !!x.nodoc, soon: !!x.soon, shown: here })); }); }"""
DRAFTS = """() => import('/staff6/data.js').then(({ S }) => S.bills.flatMap(b => (S.drafts[b.id] || []).map(d => ({ id: d.id, bill: b.bill_number, committee: d.committee, hearing: d.hearing_id, status: d.status, by: (S.advocates.find(a => a.id === d.submitted_by) || {}).initials || null,
  submitted: d.submitted_at, approved: d.approved_at, second: d.second_approved_at, filed: d.filed_at, filer: (S.advocates.find(a => a.id === d.filed_by) || {}).initials || null }))))"""
ACT = ('write', 'fix', 'approve', 'second', 'file', 'late', 'check', 'ask', 'vote', 'no')


class Run:
    def __init__(s, week, out):
        s.week, s.out = week, out; s.presses, s.faults, s.lists, s.screens, s.errors, s.left, s.sixhour = [], [], [], [], [], {}, []; os.makedirs(os.path.join(out, 'pictures'), exist_ok=True)

    def get(s, path, body=None):
        return json.load(urllib.request.urlopen(urllib.request.Request(s.base + path, json.dumps(body).encode() if body is not None else None, {'content-type': 'application/json'}), timeout=30))

    # ---------- one person's page ----------
    def open(s, b, who):
        c = b.new_context(viewport={'width': 1280, 'height': 900}, reduced_motion='reduce')
        pg = c.new_page(); pg.who = who; pg.since = -1
        pg.on('pageerror', lambda e: s.errors.append([who, s.stop, str(e)[:300]]))
        pg.on('console', lambda m: s.errors.append([who, s.stop, m.text[:300]]) if m.type == 'error' and 'ERR_FAILED' not in m.text and 'ERR_NAME_NOT_RESOLVED' not in m.text else None)
        pg.on('request', lambda r: setattr(pg, 'since', int(r.url.split('since=')[1])) if 'since=' in r.url else None)
        pg.goto(f'{s.base}nextup-weeks.html?shared=wk&as={who}#next-up', wait_until='domcontentloaded')
        return pg

    def ready(s, pg):
        pg.wait_for_function(READY + f' && window.HIPHI_WEEK.stop === {s.stop}', timeout=90000)

    def sync(s, pg):
        """until the page has taken in everything the others did"""
        s.ready(pg); last = max([x['n'] for x in s.get('practice/wk')['steps']] or [0]); end = time.time() + 20
        while pg.since < last:
            if time.time() > end: s.errors.append([pg.who, s.stop, f'did not catch up with the shared record ({pg.since} of {last})']); return
            pg.wait_for_timeout(100)
        pg.wait_for_timeout(50)

    def calm(s, pg):
        try: pg.wait_for_function('!window.__nextup.APP.busy()', timeout=8000)
        except Exception: pass
        pg.wait_for_timeout(700)      # the app takes no press for a moment after one (APP.rest, and a second press in the same place)

    def home(s, pg):
        for _ in range(3):
            if pg.locator('#leaf:not([hidden])').count(): pg.keyboard.press('Escape'); s.calm(pg)
        if not pg.locator('#v-next-up').is_visible(): pg.locator('nav a[href="#next-up"]').first.click(); s.calm(pg)

    def words(s, pg):
        return pg.evaluate("() => [...document.querySelectorAll('#undo:not([hidden]), [role=alert]')].map(e => e.innerText.trim()).filter(Boolean).join(' | ')")

    def picture(s, pg, name):
        f = os.path.join(s.out, 'pictures', f'{s.week}-{s.stop}-{pg.who}-{name}.png'.replace('/', '_').replace(' ', ''))
        try: pg.screenshot(path=f)
        except Exception: return None
        return f

    def fault(s, pg, job, what, words=''):
        s.faults.append({'week': s.week, 'stop': s.stop, 'at': say(s.at), 'who': pg.who, 'bill': job.get('bill'), 'committee': job.get('committee'), 'kind': job.get('kind'), 'what': what, 'screen': words[:400], 'picture': s.picture(pg, f"{job.get('bill')}-{job.get('kind')}")})

    # ---------- pressing ----------
    def show(s, pg, job):
        """bring this job to the open place, by pressing its line as a person would"""
        opened = pg.locator(f'#v-next-up .nx-one article[data-k="job:{job["id"]}"]:not(.done):not(.nx-out)')
        if opened.count(): return opened
        for target in (job['head'], job['id']):
            if opened.count(): break
            line = pg.locator(f'#v-next-up .nx-side [data-k="job:{target}"] button.cover, #v-next-up button.nx-mates[data-a="{target}"], #v-next-up .nx-mates button[data-a="{target}"]')
            if not line.count() and pg.locator('#v-next-up [data-do=nx-next]').count(): pg.locator('#v-next-up [data-do=nx-next]').first.click(); s.calm(pg)
            if not line.count() and pg.locator('#v-next-up button.nx-later[aria-expanded="false"]').count(): pg.locator('#v-next-up button.nx-later').click(); s.calm(pg)
            if opened.count(): break
            if line.count(): line.first.click(); s.calm(pg)
        return opened if opened.count() else None

    def press(s, pg, job):
        """-> (the words on the button, or None when there was no button to press)"""
        art = s.show(pg, job)
        if art is None: return None, 'the job cannot be opened from the screen. Open now: ' + str(pg.evaluate("[...document.querySelectorAll('#v-next-up .nx-one article')].map(e => e.dataset.k + ' ' + e.className)"))
        k = job['kind']; fin = art.locator('[data-do=finish]')
        if k in ('write', 'fix') and job['nodoc']: btn = art.locator('.acts [data-do=main]')
        elif k in ('write', 'fix', 'file', 'late', 'ask', 'vote'): btn = fin
        elif k in ('approve', 'second'): btn = art.locator('.acts [data-do=main]')
        elif k == 'check': btn = art.locator('[data-do=notfiled]')      # nothing in this run goes in without "Mark as filed", so the honest answer is no
        else: btn = art.locator('[data-do=tellno]')
        if not btn.count():
            return None, 'no such button. The open job says: ' + art.first.inner_text()[:300].replace('\n', ' / ')
        label = btn.first.inner_text().split('\n')[0].strip()
        if not btn.first.is_enabled(): return None, f'the button "{label}" cannot be pressed'
        btn.first.click(timeout=8000); s.calm(pg)
        if k == 'no':
            leaf = pg.locator('#leaf:not([hidden]) button', has_text='Post')
            if not leaf.count(): leaf = pg.locator('#leaf:not([hidden]) button.btn.main')
            if leaf.count(): label += ' / ' + leaf.first.inner_text().split('\n')[0]; leaf.first.click(); s.calm(pg)
        return label, ''

    def went(s, pg, job):
        """has the press been taken? The job is gone from the list, or the app has said why not"""
        gone = "([id, kind, nodoc]) => { const on = window.__nextup.M.nextUp().flatMap(j => [j, ...(j.more || [])]).some(j => String(j.id) === id && (nodoc ? j.nodoc : j.kind === kind)); return !on ? 'yes' : document.querySelector('#undo.bad:not([hidden])') ? 'no' : false; }"
        try: return pg.wait_for_function(gone, arg=[job['id'], job['kind'], job['nodoc']], timeout=4000).json_value() == 'yes'
        except Exception: return False

    def turn(s, pg, tried):
        s.sync(pg); s.home(pg); done = 0
        for _ in range(150):
            l = pg.evaluate(LIST); s.note(pg.who, l)
            todo = [j for j in l if j['kind'] in ACT and not j['soon'] and j['shown'] and (j['id'], j['kind']) not in tried[pg.who]]      # not what is under Later
            if not todo: break
            job = todo[0]; rec = {'week': s.week, 'stop': s.stop, 'who': pg.who, 'bill': job['bill'], 'committee': job['committee'], 'kind': job['kind'], 'draft': job['draft'], 'status': job['status']}
            
            try:
                label, why = s.press(pg, job)
                if label is None:      # once more, after a moment: the screen may still have been moving
                    pg.wait_for_timeout(1500); s.home(pg); label, why = s.press(pg, job)
                if label is None: s.fault(pg, job, 'button missing', why); s.presses.append({**rec, 'result': 'no button', 'words': why}); tried[pg.who].add((job['id'], job['kind'])); s.home(pg); continue
                ok = s.went(pg, job); said = s.words(pg); again = False
                if not ok and not said:      # nothing happened and nothing was said: once more, as a person would
                    pg.wait_for_timeout(2000); s.home(pg); l2, _ = s.press(pg, job); again = l2 is not None; ok = s.went(pg, job); said = s.words(pg)
                rec.update(button=label, result='done' if ok else 'refused', words=said, again=again); s.presses.append(rec)
                if ok: done += 1
                else:
                    tried[pg.who].add((job['id'], job['kind']))
                    if '6 hours before' in said: s.sixhour.append({'stop': s.stop, 'who': pg.who, 'bill': job['bill'], 'committee': job['committee']})
                    else: s.fault(pg, job, f'pressed "{label}" and the job stayed', said or 'the screen said nothing')
                if job['nodoc'] and not ok: tried[pg.who].add((job['id'], job['kind']))
                s.home(pg)
            except Exception as e:
                tried[pg.who].add((job['id'], job['kind'])); s.fault(pg, job, 'the press did not work', str(e).split('\n')[0]); s.presses.append({**rec, 'result': 'error', 'words': str(e)[:300]}); s.home(pg)
        for j in pg.evaluate(LIST):
            if j['kind'] in ('position', 'assign'): s.left[f"{j['kind']}|{j['bill']}"] = pg.who
        return done

    def note(s, who, l):
        seen = s.lists[s.stop]['seen'].setdefault(who, {})
        for j in l: seen.setdefault(f"{j['id']}|{j['kind']}", j)

    def screen(s, pg):
        """the words on this person's Next Up, with what is under Later"""
        s.sync(pg); s.home(pg); more = pg.locator('#v-next-up button.nx-later[aria-expanded="false"]')
        if more.count(): more.click(); s.calm(pg)
        text = pg.locator('#v-next-up').inner_text(); l = pg.evaluate(LIST)
        for j in l:      # every line on the list is on the screen, once Later is open
            if not j['soon'] and j['id'] == j['head'] and j['bill'] not in text.replace('\xa0', '').replace(' ', ''): s.fault(pg, j, 'on the list but not on the screen', text[:300])
        if pg.locator('#v-next-up button.nx-later[aria-expanded="true"]').count(): pg.locator('#v-next-up button.nx-later').click(); s.calm(pg)
        said = pg.locator('.wk-said'); s.note(pg.who, l)
        return {'who': pg.who, 'stop': s.stop, 'at': pg.evaluate('new Date().toISOString()'), 'said': said.inner_text() if said.count() else '', 'text': text, 'lines': l}

    def cover(s, pages):
        """March with --cover (Kris) or --cover=JN: somebody who may takes over what is on the list of whoever is away, with the screen's own control"""
        away = [w for w in s.away if w in pages]; taker = pages.get(OPT['cover'] if isinstance(OPT.get('cover'), str) and OPT['cover'] in pages else 'KR')
        if not away or not taker: return 0
        theirs = []
        for w in away:
            s.sync(pages[w]); theirs += [{**j, 'of': w} for j in pages[w].evaluate(LIST) if j['kind'] in ('write', 'fix', 'file', 'late', 'ask', 'vote') and not j['soon']]
        n = 0
        for j in theirs:
            s.sync(taker); s.home(taker)
            if any(x['id'] == j['id'] for x in taker.evaluate(LIST)): continue
            if j['id'] in s.covered: continue
            s.covered.add(j['id'])
            # the Team button, then the person who is away, then "Do it yourself" on that job
            name = taker.evaluate("i => { const M = window.__nextup.M; return M.people().find(p => M.personOf(p)?.initials === i); }", j['of'])
            opener = taker.locator('[data-do=leaf][data-a="team"]:visible, header :text-is("Team"):visible')
            if opener.count(): opener.first.click(); s.calm(taker)
            person = taker.locator(f'[data-do=leaf][data-a="person"][data-b="{name}"]:visible')
            if person.count(): person.first.click(); s.calm(taker)
            btn = taker.locator(f'[data-do=takeover][data-a="{j["id"]}"]:visible')
            if btn.count(): btn.first.click(); s.calm(taker); n += 1; s.presses.append({'week': s.week, 'stop': s.stop, 'who': taker.who, 'bill': j['bill'], 'committee': j['committee'], 'kind': j['kind'], 'button': 'Do it yourself', 'result': 'done'})
            else: s.fault(taker, j, 'no control found to take this over from the person who is away', taker.locator('body').inner_text()[:400])
            s.home(taker)
        return n

    def go(s):
        from playwright.sync_api import sync_playwright
        snap = json.load(open(os.path.join(ROOT, 'demo', 'snapshot.json'))); wk = json.load(open(os.path.join(ROOT, 'demo', 'weeks.json')))
        stops = [x['at'] for x in wk['weeks'][s.week]][:int(OPT.get('stops', 15))]; people = [a['initials'] for a in snap['advocates'] if a.get('is_active') is not False]
        s.away = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import {{AWAY}} from '{ROOT}/nextup/surprises.js'; console.log(JSON.stringify(AWAY['{s.week}']||[]))"])); s.covered = set()
        sk = socket.socket(); sk.bind(('127.0.0.1', 0)); port = sk.getsockname()[1]; sk.close(); s.base = f'http://127.0.0.1:{port}/'
        srv = subprocess.Popen(['node', os.path.join(ROOT, 'tools', 'practice_share.mjs'), str(port), tempfile.mkdtemp(dir=s.out)], stdout=subprocess.PIPE); srv.stdout.readline()
        drafts = []; t0 = time.time()
        try:
            with sync_playwright() as p:
                b = p.chromium.launch(args=['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1',      # nothing leaves this computer. (Stopping requests one by one, with route, made the browser drop large sends to the shared record.)
                    '--disable-background-timer-throttling', '--disable-renderer-backgrounding'])
                s.get('practice/wk/new', {'week': s.week, 'stop': 0}); s.stop = 0; pages = {}
                for who in people: pages[who] = s.open(b, who); s.ready(pages[who])
                for i, at in enumerate(stops):
                    if i: s.get('practice/wk/stop', {'stop': i})
                    s.stop, s.at = i, at; s.lists.append({'stop': i, 'at': at, 'seen': {}, 'start': {}}); tried = collections.defaultdict(set)
                    for pg in pages.values(): s.ready(pg); pg.since = -1 if i else pg.since
                    for who, pg in pages.items():      # everybody's list as the stop begins, before anybody has done anything
                        s.sync(pg); s.home(pg); s.lists[i]['start'][who] = pg.evaluate(LIST); s.note(who, s.lists[i]['start'][who])
                    rounds = 0
                    while rounds < 10:
                        rounds += 1; n = 0
                        for who, pg in pages.items():
                            if who not in s.away: n += s.turn(pg, tried)
                        if OPT.get('cover'): n += s.cover(pages)
                        if not n: break
                    for pg in pages.values(): s.screens.append(s.screen(pg))
                    drafts = pages[people[0]].evaluate(DRAFTS)
                    print(f'{s.week} stop {i + 1}/{len(stops)} {say(at)}: {len(s.presses)} presses, {len(s.faults)} faults, {rounds} rounds, {int(time.time() - t0)} s', flush=True)
                    s.save(drafts, people)
                b.close()
        finally: srv.terminate()
        s.save(drafts, people)

    def save(s, drafts, people):
        data = {'week': s.week, 'people': people, 'away': s.away, 'cover': bool(OPT.get('cover')), 'presses': s.presses, 'faults': s.faults, 'lists': s.lists, 'drafts': drafts, 'left': s.left, 'errors': s.errors, 'sixhour': s.sixhour}
        with open(os.path.join(s.out, f'{s.week}-run.json'), 'w') as f: json.dump(data, f)
        with open(os.path.join(s.out, f'{s.week}-screens.json'), 'w') as f: json.dump(s.screens, f, ensure_ascii=False)


# ---------- the comparison ----------
def compare(out, week):
    run = json.load(open(os.path.join(out, f'{week}-run.json'))); e = json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'tools', 'practice_expect.mjs'), week]))
    stops = e['stops'][:len(run['lists'])]; last = len(stops) - 1; drafts = [d for d in run['drafts'] if not d['id'].startswith('was-')]
    seen = lambda i, who, f: any(f(j) for j in run['lists'][i]['seen'].get(who, {}).values())
    anyone = lambda f: [(i, who) for i in range(len(stops)) for who in run['people'] if seen(i, who, f)]
    rows = []
    for x in e['testimony']:
        if x['first'] is None or x['first'] > last: continue
        mine = lambda j: j['bill'] == x['bill'] and j['committee'] == x['committee'] and j['kind'] in ('write', 'fix')
        d = next((d for d in drafts if d['bill'] == x['bill'] and d['committee'] == x['committee']), None)
        leads = x['leads']; on = [i for i in range(x['first'], len(stops)) if any(seen(i, w, mine) for w in leads)]
        first_on = on[0] if on else None; at_first = first_on == x['first']
        # nobody can write what has already been written
        filed = ms(d['filed']) if d and d['status'] == 'filed' else None; dl, hr = x['deadline'], x['hearing']
        nate = bool(leads) and all(w in e['away'] for w in leads) and not run['cover']
        chances = [i for i in range(x['first'], len(stops)) if stops[i] < dl]
        own = bool(set(leads) & set(e['primary']))      # the approver's own testimony
        window = [i for i in chances if stops[i] >= dl - 6 * HR]
        if filed and filed <= dl: result, why = 'in time', ''
        else:
            result = 'late' if filed and filed <= hr else 'after the hearing' if filed else 'never'
            if not leads: why = 'FAULT: nobody leads it'
            elif nate: why = 'Nate away'
            elif not chances: why = 'nothing could be done: no stop between the notice and the deadline' if dl <= stops[-1] else 'FAULT'
            elif own and not window: why = '6-hour rule: the approver wrote it and no stop falls in the last 6 hours' if dl <= stops[-1] else 'not due in the run (6-hour rule holds the approval)'
            elif own and 'NT' in e['away']: why = '6-hour rule' if result != 'never' or dl <= stops[-1] else 'not due in the run (6-hour rule holds the approval)'
            elif dl > stops[-1]: why = 'not due in the run' + (' (6-hour rule holds the approval)' if own else '')
            else: why = 'FAULT'
        if not at_first and not nate and first_on is None and leads and not d: why = (why + '; ' if why else '') + 'FAULT: never on the lead\'s list'
        rows.append({'bill': x['bill'], 'committee': x['committee'], 'leads': leads, 'notice stop': x['first'], 'notice': say(stops[x['first']]), 'deadline': say(dl), 'hearing': say(hr), 'due in run': dl <= stops[-1], 'moved': x['moved'],
                     'first on lead screen': first_on, 'on screen at first stop': at_first, 'status': d['status'] if d else 'no testimony row', 'filed': say(filed) if filed else None, 'result': result, 'why': why})
    # who else had to see it: an approval and a second look. Testimony that waits must be on somebody's list at the last stop.
    stuck = []
    for d in drafts:
        if d['status'] in ('review', 'second_review', 'approved'):
            holders = [w for w in run['people'] if seen(last, w, lambda j: j['draft'] == d['id'])]
            if not holders: stuck.append({'bill': d['bill'], 'committee': d['committee'], 'status': d['status'], 'why': 'on nobody\'s list at the last stop'})
    chairs = []
    for c in e['chairs']:
        if c['first'] > last: continue
        f = lambda j: j['bill'] == c['bill'] and j['kind'] == 'ask'
        hits = anyone(f); lead_hits = [i for i, w in hits if w in c['leads'] and i >= c['first']]; got = lead_hits[0] if lead_hits else (0 if hits else None)
        # by our ask-by day; where that day had passed already, at the first stop the bill could be asked about
        if lead_hits and (stops[lead_hits[0]] <= c['askBy'] or lead_hits[0] == c['first']): result = 'on screen in time'
        elif lead_hits: result = 'on screen after our ask-by day'
        elif hits: result = 'on another list only, or earlier'
        else: result = 'never on a list'
        asked = [p for p in run['presses'] if p['bill'] == c['bill'] and p['kind'] == 'ask' and p['result'] == 'done']
        chairs.append({'bill': c['bill'], 'committee': c['committee'], 'leads': c['leads'], 'deadline': c['deadline'], 'result': result, 'asked': say(stops[asked[0]['stop']]) if asked else None,
                       'why': 'Nate away' if result != 'on screen in time' and c['leads'] and all(w in e['away'] for w in c['leads']) else ''})
    # the other way round: what was on a list and the count does not expect
    want = {(x['bill'], x['committee']) for x in e['testimony']}; off = {(x['bill'], x['committee']) for x in e['calledOff']}; wc = {c['bill'] for c in e['chairs']}
    extra = {}
    for i, l in enumerate(run['lists'][:len(stops)]):
        for who, js in l['seen'].items():
            for j in js.values():
                k = j['kind']
                if k in ('write', 'fix', 'approve', 'second', 'file', 'late', 'check') and (j['bill'], j['committee']) not in want: tag = 'testimony, hearing called off' if (j['bill'], j['committee']) in off else 'testimony the count does not expect'
                elif k == 'ask' and j['bill'] not in wc: tag = 'ask the count does not expect (its chair rule is narrow)'
                elif k in ('vote', 'no', 'position', 'assign'): tag = f'{k} (not counted)'
                else: continue
                extra.setdefault(tag, {}).setdefault(f"{j['bill']}|{j['committee']}|{k}", {'who': who, 'stop': i})
    tally = collections.Counter
    rep = {'week': week, 'stops run': len(stops), 'testimony': {'expected': len(rows), 'due in the run': sum(r['due in run'] for r in rows), 'on lead screen at first stop': sum(r['on screen at first stop'] for r in rows),
                                                               'results': tally(r['result'] for r in rows), 'results of those due in the run': tally(r['result'] for r in rows if r['due in run']), 'reasons': tally(f"{r['result']}: {r['why']}" for r in rows if r['why']), 'rows': rows},
           'called off (not expected)': [x['key'] for x in e['calledOff']], 'filed the week before': e['filedBefore'], 'testimony waiting on nobody': stuck,
           'chairs': {'expected': len(chairs), 'results': tally(c['result'] for c in chairs), 'rows': chairs},
           'not expected': {k: {'count': len(v), 'first ten': dict(list(v.items())[:10])} for k, v in extra.items()},
           'presses': tally(f"{p['kind']}: {p['result']}" for p in run['presses']), 'left for a person': tally(k.split('|')[0] for k in run['left']),
           'faults from the run': run['faults'], 'refused by the 6-hour rule': run['sixhour'], 'script errors': tally(x[2].split('\n')[0][:160] for x in run['errors'])}
    with open(os.path.join(out, f'{week}-report.json'), 'w') as f: json.dump(rep, f, indent=1, ensure_ascii=False)
    return rep


def table(reps):
    head = ['week', 'testimony expected', 'on screen at first stop', 'in time', 'late', 'after hearing', 'never', 'chairs: in time / expected', 'presses', 'faults']
    print('| ' + ' | '.join(head) + ' |\n|' + '---|' * len(head))
    for r in reps:
        t = r['testimony']; c = r['chairs']
        print('| ' + ' | '.join(str(v) for v in [r['week'], t['expected'], t['on lead screen at first stop'], t['results'].get('in time', 0), t['results'].get('late', 0), t['results'].get('after the hearing', 0), t['results'].get('never', 0),
              f"{c['results'].get('on screen in time', 0)} / {c['expected']}", sum(r['presses'].values()), len(r['faults from the run'])]) + ' |')
    for r in reps:
        print(f"\n{r['week']}: reasons {dict(r['testimony']['reasons'])}\n  chairs {dict(r['chairs']['results'])}\n  presses {dict(r['presses'])}\n  left {dict(r['left for a person'])}\n  not expected { {k: v['count'] for k, v in r['not expected'].items()} }\n  waiting on nobody {len(r['testimony waiting on nobody'])}  script errors {sum(r['script errors'].values())}, refused by the 6-hour rule {len(r['refused by the 6-hour rule'])}")


if __name__ == '__main__':
    if 'report' in OPT:
        out = OPT['report']; table([compare(out, w) for w in ([OPT['week']] if 'week' in OPT else WEEKS) if os.path.exists(os.path.join(out, f'{w}-run.json'))])
    else:
        week = OPT.get('week'); out = OPT.get('out') or tempfile.mkdtemp(prefix='careful-')
        if week not in WEEKS: sys.exit(f'--week= one of {", ".join(WEEKS)}')
        print('saving in', out, flush=True); Run(week, out).go(); table([compare(out, week)])
