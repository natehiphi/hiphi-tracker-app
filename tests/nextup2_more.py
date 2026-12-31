# Next Up 2, the menu and "yours first" (R-438, Nate 23 Dec 2026; the places of R-451): the menu on laptop and phone, the committees page, old addresses, no way left to the older app,
# a day's requests for hearings folded in Week, and whose late work Next Up shows. The live code path against tests/fake_supa.py, and the practice copy.
#   python3 tests/nextup2_more.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, re, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import nextup2_live as L
from nextup2_live import Page, ok, quiet, fresh, lead, hearing, draft, by, plain, BASE, SHOTS
ROOT = pathlib.Path(__file__).resolve().parent.parent
T = {}
def test(f): T[f.__name__] = f; return f
# every link to the older app, and every word of its name, in what can be seen or read out
OLD = """() => [...document.querySelectorAll('a[href]')].filter(a => /staff\\d|index\\.html/.test(a.getAttribute('href'))).map(a => a.getAttribute('href'))
  .concat((document.body.innerText + ' ' + [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).join(' ')).match(/staff\\s*v\\s*\\d/gi) || [])"""
CURRENT = "() => [...document.querySelectorAll('header>nav>[aria-current]')].map(a => a.textContent.trim())"
PEOPLE = lambda w: 'Find' if w < 1000 else 'People'      # on a phone People is reached through Find
go = lambda t, h: (t.pg.evaluate("h => { window.__nextup.APP.close(true); location.hash = h; }", h), t.pg.wait_for_timeout(600))
def small(t, s): return t.pg.evaluate("s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < 43.5).map(e => e.textContent.trim().slice(0, 40))", s)

@test
def day_labels(p):
    """Week on a laptop: Morning and Afternoon stay in sight at the same height, and never one through the other (found 25 Dec 2026)."""
    seen = """() => { const [a, b] = ['am', 'pm'].map(c => { const e = document.querySelector('#v-week .wk-band.' + c), r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), k = e.getBoundingClientRect(); return { e, t, k }; });
      const meet = Math.min(a.t.bottom, b.k.bottom) - Math.max(a.t.top, b.k.top), y = Math.max(a.t.top, b.k.top) + meet / 2, v = document.querySelector('#v-week .wk');
      return { am: Math.round(a.t.top), pm: Math.round(b.t.top), meet, over: meet <= 0 || (document.elementFromPoint(a.t.left + 6, y) === b.e && getComputedStyle(b.e).backgroundColor === 'rgb(255, 255, 255)'), solid: getComputedStyle(b.e).backgroundColor, wide: b.k.right >= a.t.right && b.k.left <= a.t.left, hidden: b.k.top <= a.t.top && b.k.bottom >= a.t.bottom, end: v.scrollTop + v.clientHeight >= v.scrollHeight - 1 }; }"""
    for w, h in ((1440, 900), (1280, 800), (1024, 700)):
        t = Page(p, w, h, march=True, at='#week'); pg = t.pg; tag = f'day labels {w}'; pg.evaluate("window.__nextup.APP.verbs.weekof('all')"); pg.wait_for_timeout(700)
        first = pg.evaluate(seen); ok(first['pm'] > first['am'] + 60, f'{tag}: at the top, Morning above Afternoon', first); wrong, covered, y, s = [], False, 0, first
        while not s['end'] and y < 4000:
            y += 7; pg.evaluate("y => { document.querySelector('#v-week .wk').scrollTop = y; }", y); s = pg.evaluate(seen); covered |= s['hidden']
            if not s['over'] or s['pm'] < first['am'] or (s['pm'] == first['am'] and not s['hidden']): wrong.append((y, s))
        ok(first['wide'] and first['solid'] == 'rgb(255, 255, 255)', f'{tag}: Afternoon is on a solid field as wide as Morning', first); ok(covered, f'{tag}: the week is long enough here for the two to meet', s)
        ok(not wrong, f'{tag}: wherever they meet, only Afternoon is seen, and it stops where Morning stood', wrong[:2]); ok(s['pm'] == first['am'], f'{tag}: at the end Afternoon stands there', s)
        if SHOTS: pg.screenshot(path=f'{SHOTS}/day-labels-{w}.png')
        t.done(tag)

@test
def menu(p):
    """More and Team are gone (R-451). What they held: Legislators and Committees under People, Ahead beside Week, the words and dates in Help, the panels for whoever may use them under the name, the team's day in Big Picture"""
    for w, h in ((1440, 900), (1280, 800), (390, 844), (360, 740)):
        t = Page(p, w, h, march=True); tag = f'menu {w}'; pg = t.pg; phone = w < 1000
        names = pg.eval_on_selector_all('header>nav>a', 'l => l.filter(a => a.getClientRects().length).map(a => a.textContent.trim())'); ok(names == ['Next Up', 'Big Picture', 'Week', 'Bills', 'Find' if phone else 'People'], f'{tag}: five places', names)
        ok(not pg.locator('#more, #more-menu, header [data-a=team]').count(), f'{tag}: no More and no Team in the menu'); ok(not small(t, 'header>nav>*'), f'{tag}: a thumb’s height', small(t, 'header>nav>*'))
        for v in ('legislators', 'committees'):
            if phone: pg.click('header>nav>[data-of=find]'); pg.wait_for_timeout(400); pg.click(f'#v-find [data-a={v}]')
            else: pg.click('header>nav>[data-of=people]'); pg.wait_for_timeout(400); pg.click(f'.u-tops a[href="#{v}"]:visible')
            pg.wait_for_timeout(600); ok(pg.evaluate('location.hash') == f'#{v}' and pg.locator(f'#v-{v}').is_visible() and pg.evaluate(CURRENT) == [PEOPLE(w)], f'{tag}: {v} opens, {PEOPLE(w)} is marked', [pg.evaluate('location.hash'), pg.evaluate(CURRENT)])
            t.shot(f'{v}-{w}'); ok(not pg.evaluate(OLD), f'{tag}: {v}, no way to the older app', pg.evaluate(OLD))
        go(t, '#next-up'); pg.click('#me'); pg.wait_for_timeout(600); items = pg.eval_on_selector_all('#leaf .p-line b', 'l => l.map(a => a.textContent)'); ok(items == ['Messages', 'Alerts', 'Help and keys', 'Started and sent', 'Setup'], f'{tag}: under the name, what is for them', items); t.shot(f'name-{w}'); ok(not small(t, '#leaf .p-line'), f'{tag}: a thumb’s height there too', small(t, '#leaf .p-line'))
        inside = pg.evaluate("() => { const r = document.querySelector('#leaf').getBoundingClientRect(); return [r.left >= 0, r.right <= innerWidth, r.top >= 0, r.bottom <= innerHeight, document.documentElement.scrollWidth <= innerWidth]; }"); ok(all(inside), f'{tag}: it is wholly on the screen', inside)
        pg.click('#leaf [data-do=go][data-a="me/help"]'); pg.wait_for_timeout(600); s = t.text('#v-me-help'); ok('Crossover' in s and 'Write testimony and get it filed' in s and 'Undo what you just did' in s, f'{tag}: Help has the words, the dates, how to, and the keys', s[:300]); ok(not pg.evaluate(OLD), f'{tag}: help, no way to the older app', pg.evaluate(OLD))
        go(t, '#next-up'); pg.click('#me'); pg.wait_for_timeout(500); pg.keyboard.press('Escape'); pg.wait_for_timeout(500); ok(not pg.locator('#leaf').is_visible() and pg.evaluate('document.activeElement.id') == 'me', f'{tag}: Escape closes it and focus goes back')
        go(t, '#picture'); ok('Today' in t.text('#v-picture') and pg.evaluate(CURRENT) == ['Big Picture'], f'{tag}: the team’s day is in Big Picture', t.text('#v-picture')[:200])
        go(t, '#week'); ok(pg.evaluate(CURRENT) == ['Week'], f'{tag}: Week is marked on Week', pg.evaluate(CURRENT)); pg.click('#tops a[href="#ahead"]'); pg.wait_for_timeout(500); ok(pg.locator('#v-ahead').is_visible() and pg.evaluate(CURRENT) == ['Week'], f'{tag}: Ahead stands beside it', pg.evaluate(CURRENT))
        if w > 1000: pg.keyboard.press('5'); pg.wait_for_timeout(300); ok(pg.locator('#v-legislators').is_visible(), f'{tag}: the key 5 is People'); pg.keyboard.press('4'); pg.wait_for_timeout(400); ok(pg.evaluate('window.__nextup.APP.view') == 'bills', f'{tag}: the key 4 is Bills')
        t.done(tag)

@test
def sign_in(p):
    """signed out there is no menu: nothing of the frame may run into its absence"""
    b = p.chromium.launch(); c = b.new_context(); L.install(c, me_email='nate@example.test'); c.add_init_script('localStorage.clear()'); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE + '/nextup2.html', wait_until='load'); pg.wait_for_timeout(1500)
    pg.evaluate("() => { const i = document.querySelector('input'); if (i) i.focus(); document.body.click(); }"); pg.keyboard.press('Escape'); pg.wait_for_timeout(300); ok(not errs, 'sign-in or signed in: no script error from the menu', errs); b.close()

@test
def addresses(p):
    t = Page(p, march=True); pg = t.pg; l = pg.evaluate("() => { const M = window.__nextup.M, x = M.legs()[0]; return [x.id, M.slug(x.name.replace(/^\\S+ /, '')), x.name]; }")
    for h, v, said in [('#legislators', 'legislators', 'legislators'), ('#/legislators', 'legislators', 'legislators'), ('#/lawmakers', 'legislators', 'legislators'), ('#committees', 'committees', 'committees'), ('#/committees', 'committees', 'committees'), (f'#legislator/{l[1]}', 'legislator', l[2]), (f'#legislator/{l[0]}', 'legislator', l[2]), (f'#/legislator/{l[0]}', 'legislator', l[2])]:
        go(t, '#next-up'); go(t, h); s = t.text('.view:not([hidden])'); ok(pg.evaluate('window.__nextup.APP.view') == v and said.lower() in s.lower() and pg.evaluate(CURRENT) == ['People'], f'address {h} opens {v}', [pg.evaluate('window.__nextup.APP.view'), s[:120]])
    t.done('addresses')

@test
def committees_yours_first(p):
    def setup(rec): quiet(rec); b = fresh(rec); b.update(stage='first_decking'); lead(rec, b, rec.me['id']); return b
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, setup=setup, march=True, at='#committees'); pg = t.pg
        # Since R-451 the committees are a list: yours by itself first, the hearing beside each is one with a bill of yours, and a press goes on to the committee's page.
        rows = "() => [...document.querySelectorAll('#v-committees .li-r')].map(r => [r.dataset.key, r.innerText])"; pg.wait_for_function("document.querySelector('#v-committees .li-r')")
        want = pg.evaluate("() => { const M = window.__nextup.M, mine = M.bills().filter(b => b.stage === 'second' && (M.isLead(b) || M.follows(b))); return M.committees().filter(c => c.members.length && mine.some(b => b.at.includes(c.code))).map(c => c.code); }"); got = pg.evaluate(rows); ok(want and sorted(k for k, _ in got) == sorted(want), f'committees {w}: opens on yours', [want, got])
        own = pg.evaluate("""ks => { const M = window.__nextup.M, mine = b => M.isLead(b) || M.follows(b); return ks.map(c => { const h = M.hearings().filter(h => h.by.includes(c) && h.bills.some(n => M.bill(n) && mine(M.bill(n)))).sort((a, b) => a.at - b.at)[0]; return [c, h ? M.when(h.at) : '']; }); }""", [k for k, _ in got]); ok(all(x in dict(map(tuple, got))[c].replace('\u00a0', ' ') for c, x in own), f'committees {w}: beside your bills, the hearing is one of yours', [own, got])
        go(t, '#committees?who=all'); pg.wait_for_function("document.querySelectorAll('#v-committees .li-g').length > 1"); g = pg.eval_on_selector_all('#v-committees .li-g h2', "l => l.map(h => h.firstChild.textContent.trim())"); all_ = [k for k, _ in pg.evaluate(rows)]; ok(g[0] == 'With your bills' and sorted(all_[:len(want)]) == sorted(want) and len(all_) > len(want), f'committees {w}: among all of them yours first, under their own heading', [g, all_])
        go(t, f'#committee/{want[0]}'); s = t.text('#v-committee'); ok('members' in s and 'Our bills there' in s and pg.evaluate(CURRENT) == [PEOPLE(w)], f'committees {w}: its page opens', s[:200]); ok(pg.locator('#v-committee .people-members li').count() > 2, f'committees {w}: with its members')
        go(t, '#legislators?who=all&group=island'); pg.wait_for_function("document.querySelectorAll('#v-legislators .li-g').length > 1"); c = pg.eval_on_selector_all('#v-legislators .li-g h2', "l => l.map(h => h.firstChild.textContent.trim())"); ok('Oʻahu' in c and 'Kauaʻi' in c, f'committees {w}: Legislators can be read by island too', c); t.done(f'committees {w}')

@test
def no_old_app(p):
    mine = 'nextup2.html nextup2/app.js nextup2/main.js nextup2/links.js nextup2/me.js nextup2/interim.js nextup2/setup.js nextup2/alerts.js nextup2/signin.js nextup2/help.js nextup2/people.js nextup2/week.js nextup2/ahead.js nextup2/next.js'.split()
    bad = [(f, i + 1) for f in mine for i, l in enumerate((ROOT / f).read_text().split('\n')) if re.search(r'Staff(\s|\\u00a0|&nbsp;)v\d|staff\d\.html', l) and not l.startswith(('export const six', '//'))]
    ok(not bad, 'source: no link and no words to the older app in these files', bad)
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, march=True); pg = t.pg
        for v in ('#next-up', '#week', '#ahead', '#legislators', '#committees', '#nowhere'): go(t, v); ok(not pg.evaluate(OLD), f'old {w} {v}', pg.evaluate(OLD))
        for k in ('me', 'team', 'help'): pg.evaluate("k => { const A = window.__nextup.APP; A.close(true); A.leaf(k); }", k); pg.wait_for_timeout(500); ok(not pg.evaluate(OLD), f'old {w} panel {k}', pg.evaluate(OLD)); t.shot(f'panel-{k}-{w}')
        pg.evaluate("() => { const A = window.__nextup.APP; A.close(true); A.leaf('me'); }"); pg.wait_for_timeout(500); s = t.text('#leaf'); ok('Sign out' in s and 'Alerts' in s and 'Every alert' not in s and 'practice copy' in s, f'old {w}: under your name, alerts, practice and sign out', s[:400]); t.done(f'old {w}')
    b = p.chromium.launch(); pg = b.new_page(); pg.route('**/demo/**', lambda r: r.abort()); pg.goto(BASE + '/nextup2.html?demo=1'); pg.wait_for_selector('.sorry', timeout=20000); s = pg.inner_text('.sorry')
    ok('did not load' in s and pg.locator('.sorry button', has_text='Try again').count() == 1 and not pg.locator('.sorry a').count(), 'the failure page offers Try again and no other app', s); b.close()

# ---------- Week ----------
DAYS = """([scope, k]) => { const M = window.__nextup.M, out = [0, 0, 0, 0, 0].map(() => [0, 0]); M.week(scope, k).forEach(e => { if ((e.follow || []).length) return; const a = e.type === 'job' ? !e.job.done && M.asking(e.job) : e.type === 'capitol' && !e.asked && M.asking(e.job); if (a) { out[e.day][0]++; if (M.has(e.job)) out[e.day][1]++; } }); return out; }"""
SAID = "() => [...document.querySelectorAll('#v-week .wk-asks')].map(e => [e.dataset.a.split('|')[1], e.textContent.replace(/\\s+/g, ' ').trim(), e.getAttribute('aria-expanded')])"
def want(n, y, scope): return rf"^{n} (hearings|hearing|votes|vote|hearings and votes) to ask for" + (rf", {y} yours$" if scope == 'all' and y else '$')

@test
def week_fold(p):
    for w, h in ((1440, 900), (390, 844)):
        t = Page(p, w, h, march=True, at='#week'); pg = t.pg; folded_any = 0
        for k in (0, 1):
            for scope in ('all', 'mine'):
                pg.evaluate("([s, k]) => { const A = window.__nextup.APP; A.verbs.weekof(s); A.verbs.weekto(k); }", [scope, k]); pg.wait_for_timeout(900)
                n = pg.evaluate(DAYS, [scope, k]); said = {int(d): s for d, s, _ in pg.evaluate(SAID)}; need = {d for d, (a, _) in enumerate(n) if a > (1 if scope == 'all' else 3)}
                ok(set(said) == need and all(re.match(want(n[d][0], n[d][1], scope), said[d]) for d in said), f'week {w} {scope} {k}: a line for each day with many, with the right counts', [n, said])
                folded_any += len(said)
                if scope == 'all' and said:
                    t.shot(f'week-{w}-{k}'); before = pg.locator('#v-week .wk-card').count(); d = max(said, key=lambda d: n[d][0]); line = pg.locator(f'#v-week .wk-asks[data-a$="|{d}|asks"]'); line.click(); pg.wait_for_timeout(500)
                    ok(pg.locator('#v-week .wk-card').count() == before + n[d][0] and line.get_attribute('aria-expanded') == 'true' and pg.evaluate("document.activeElement.classList.contains('wk-asks')"), f'week {w} {k}: unfolds in place into that many', [before, pg.locator('#v-week .wk-card').count(), n[d]])
                    t.shot(f'week-{w}-{k}-open'); line.click(); pg.wait_for_timeout(500); ok(pg.locator('#v-week .wk-card').count() == before, f'week {w} {k}: and folds again')
        ok(folded_any > 0, f'week {w}: there was something to fold'); ok(not small(t, '#v-week .wk-asks'), f'week {w}: a thumb’s height'); t.done(f'week {w}')

# ---------- Next Up: whose late work ----------
def late(rec, follow=False, mine=False):
    """a teammate's letter that is behind, on a bill that is not yours; and a bill nobody leads with a hearing"""
    quiet(rec); plain(rec); kv = by(rec, 'KV')['id']; b, c = fresh(rec), fresh(rec, 1); lead(rec, b, kv, *([rec.me['id']] if mine else [])); draft(rec, b, hearing(rec, b, days=0.3, due=1), 'draft', submitted_by=kv)
    if follow: rec.data['bill_follows'] = [{'advocate_id': rec.me['id'], 'bill_id': b['id']}]
    lead(rec, c); hearing(rec, c, days=9); return b
LATE = "() => window.__nextup.M.behind().map(j => j.bill)"
@test
def whose_late(p):
    num = lambda b: f"{b['bill_number'][:2]} {int(b['bill_number'][2:])}"
    for tag, kw, shown, admin in [('not yours', {}, False, False), ('you follow', {'follow': True}, False, False), ('you lead with them', {'mine': True}, None, False), ('you approve', {}, True, 'approver'), ('an admin, while somebody else approves', {}, False, True)]:
        def setup(rec, kw=kw, admin=admin):
            b = late(rec, **kw)
            if admin == 'approver': rec.me.update(can_approve=True)
            elif admin: rec.me.update(is_admin=True)
            return b
        t = Page(p, setup=setup); b = t.x; n = num(b); s = t.text()
        ok(n in t.pg.evaluate(LATE), f'late, {tag}: the letter is behind', t.pg.evaluate(LATE))
        seen = t.pg.locator('#v-next-up .nx-urgent, #v-next-up .nx-too').count() > 0
        if shown is not None: ok(seen == shown, f"late, {tag}: {'said' if shown else 'not said'} in Next Up", s[:400])
        # a bill nobody leads is a job, "Choose who leads it", for whoever approves; an admin gets it only when nobody does (R-439)
        lists = t.pg.evaluate("() => window.__nextup.M.nextUp().some(j => j.kind === 'assign')")
        ok(lists == (admin == 'approver'), f"late, {tag}: choosing who leads the bill nobody leads is {'' if admin == 'approver' else 'not '}on your list", s[:400])
        t.pg.evaluate("window.__nextup.APP.leaf('team')"); t.pg.wait_for_timeout(600); ok('behind' in t.text('#leaf') and 'Nobody is behind' not in t.text('#leaf'), f'late, {tag}: the team’s day still has the whole list'); t.done(f'late {tag}')

@test
def ahead_yours(p):
    t = Page(p, march=True, at='#ahead'); r = t.pg.evaluate("() => { const M = window.__nextup.M; return [...document.querySelectorAll('#v-ahead .ah [data-do=leaf][data-a=bill]')].map(e => e.dataset.b).filter(n => { const b = M.bill(n); return !(M.mineToo(n) || M.follows(b) || M.isLead(b)); }); }")
    ok(t.pg.locator('#v-ahead .pick [data-a=mine]').get_attribute('aria-pressed') == 'true' and not r, 'Ahead opens on Yours with nothing of anybody else’s', r); t.done('ahead')

@test
def practice_copy(p):
    for who in ('NT', 'KV', 'KR'):
        for w, h in ((1440, 900), (390, 844)):
            b = p.chromium.launch(); pg = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000).new_page(); errs = []
            pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}'); pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=20000); pg.wait_for_timeout(500)
            shot = lambda n: SHOTS and pg.screenshot(path=f'{SHOTS}/demo-{who}-{n}-{w}.png'); shot('next-up')
            bad = pg.evaluate("() => { const M = window.__nextup.M, f = document.querySelector('#v-next-up .nx-loud'), s = f ? f.innerText : ''; return M.behind().filter(j => !M.has(j) && !M.isLead(j.b) && !M.follows(j.b) && j.by !== M.me() && !(M.canApprove() && (!M.admin() || j.ids.some(id => M.personOf(M.nameOfId(id))?.can_approve))) && s.includes(j.bill)).map(j => j.bill); }"); ok(not bad, f'{who} {w}: no late work of others that does not touch you', bad)
            ok(('with no lead' in pg.inner_text('#v-next-up')) <= pg.evaluate('window.__nextup.M.admin()'), f'{who} {w}: no lead only for admins')
            pg.click('#me'); pg.wait_for_timeout(500); shot('name'); pg.keyboard.press('Escape')
            pg.evaluate("location.hash = '#committees'"); pg.wait_for_timeout(600); shot('committees')
            pg.evaluate("location.hash = '#week'"); pg.wait_for_timeout(500); pg.evaluate("() => { const A = window.__nextup.APP; A.verbs.weekof('all'); A.verbs.weekto(1); }"); pg.wait_for_timeout(900); ok(pg.locator('#v-week .wk-asks').count() > 0, f'{who} {w}: Week for Everyone folds the requests'); shot('week-all')
            ok(not pg.evaluate(OLD), f'{who} {w}: no way to the older app', pg.evaluate(OLD)); ok(not errs, f'{who} {w}: no script error', errs); b.close()

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if L.ONLY and k not in L.ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
