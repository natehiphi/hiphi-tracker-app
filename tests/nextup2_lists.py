# Next Up 2 (R-451): Bills, Testimony and New to sort, the three lists of the Bills page: one thing for several bills (picked.js), your coalitions' bills, saved lists under another name, bills by
# chair, changes in the rows, testimony by where it stands (letters.js), and new bills put off, looked at for everyone and taken back (sort.js).
# The practice copy says what is seen; the stand-in database (fake_supa.py) says what is sent: the same tables, functions and fields as Staff v6.
#   python3 tests/nextup2_lists.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, re, json, pathlib, uuid
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from fake_supa import RPC
import nextup2_live as LIVE
from nextup2_live import ok, res, by, lead, BASE, ONLY, SHOTS
import nextup2_list as LIST
from nextup2_list import Page as Practice
LIST.res = res      # one count for both

T = {}
def test(f): T[f.__name__] = f; return f
PICKED = "async () => (await import('/nextup2/list.js')).picked('bills')"
M = 'window.__nextup.M'
def pick(t, keys):
    for k in keys: t.click(f'#v-bills .li-r[data-key="{k}"] .li-box')
def bar(t, w): t.pg.locator('#u-bar button', has_text=re.compile('^' + w)).first.click(); t.wait(450)
def undo(t): return ' '.join(t.pg.locator('#undo').inner_text().split())
def until(t, js, arg=None):
    try: t.pg.wait_for_function(js, arg=arg, timeout=15000); return True
    except Exception: return False
def said(t, words): return until(t, "w => (document.querySelector('#undo')?.textContent || '').includes(w)", words)
def back(t, words):
    """Undo, until it is said; the page takes no press in the moment after it has changed"""
    t.click('#undo [data-do=undo]'); r = until(t, "w => !(document.querySelector('#undo')?.textContent || '').includes(w) || /taken back|undone|again/i.test(document.querySelector('#undo').textContent)", words); t.wait(750); return r
def leads(t, ks): return t.js(f"ks => ks.map(k => {M}.bill(k).leads)", ks)
def places(t, ks): return t.js(f"ks => ks.map(k => {M}.bill(k).position)", ks)

# ---------- the practice copy ----------
@test
def several(p):
    """lead, position, coalition, follow for the ones that are picked, each with one Undo; the green line never lies on the bar"""
    t = Practice(p); ks = [k for k, l in zip(t.keys(), leads(t, t.keys())) if len(l) < 2][:3]; was, side = leads(t, ks), places(t, ks); pick(t, ks); ok(t.js(PICKED) == ks, 'three are picked', t.js(PICKED))
    bar(t, 'Choose a lead'); ok(t.pg.locator('#leaf [data-do=picked-save]').is_disabled(), 'nothing is saved before somebody is chosen'); t.pg.locator('#leaf .man', has_text='Patti').first.click(); t.wait(); b = t.pg.locator('#leaf [data-do=picked-save]'); ok('Patti leads 3 bills' in b.inner_text(), 'the button says what it does', b.inner_text()); t.shot('picked-lead'); b.click()
    ok(said(t, 'Patti leads 3 bills') and leads(t, ks) == [['Patti']] * 3, 'Patti leads the three', [undo(t), leads(t, ks)]); ok(t.js(PICKED) == ks, 'they stay picked for the next thing')
    ok(until(t, "() => document.querySelector('#undo').getBoundingClientRect().bottom <= document.querySelector('#u-bar').getBoundingClientRect().top"), 'the green line stands above the bar')
    back(t, 'Patti leads'); ok(until(t, f"([ks, was]) => JSON.stringify(ks.map(k => {M}.bill(k).leads)) === JSON.stringify(was)", [ks, was]), 'one Undo: the three as they were', leads(t, ks))
    bar(t, 'Our position'); o = t.pg.locator('#leaf .stand button').all_inner_texts(); ok(o == ['Strongly support', 'Support', 'Oppose', 'Strongly oppose', 'Neutral', 'Monitor, no testimony', 'No position yet'], 'positions in the usual order', o)
    t.pg.locator('#leaf .stand button', has_text='Strongly support').click(); t.wait(); t.click('#leaf [data-do=picked-save]'); ok(said(t, 'Strongly support') and places(t, ks) == [2, 2, 2], 'the position of three', [undo(t), places(t, ks)]); back(t, 'Strongly support'); ok(until(t, f"([ks, was]) => JSON.stringify(ks.map(k => {M}.bill(k).position)) === JSON.stringify(was)", [ks, side]), 'and back', places(t, ks))
    camp = "async ks => { const { S } = await import('/staff6/data.js'); return ks.map(k => (S.billCampaigns[window.__nextup.M.bill(k).id] || []).slice().sort()); }"; c0 = t.js(camp, ks); bar(t, 'Coalition'); t.shot('picked-coalition'); one = t.pg.locator('#leaf .fi-one').filter(has_not_text=re.compile('in it')).first; name = one.locator('span').inner_text(); one.click(); t.wait()
    ok(f'Put 3 bills in {name}' in t.pg.locator('#leaf [data-do=picked-save]').inner_text(), 'a coalition: the button says how many and where'); t.click('#leaf [data-do=picked-save]'); ok(said(t, f'3 bills are in {name} now') and all(len(a) == len(b) + 1 for a, b in zip(t.js(camp, ks), c0)), 'the three are in it', undo(t))
    bar(t, 'Coalition'); t.pg.locator('#leaf .fi-one', has_text=name).click(); t.wait(); ok(t.pg.locator('#leaf [data-do=picked-save]').count() == 0 and 'Take 3 bills out' in t.pg.locator('#leaf [data-do=picked-out]').inner_text(), 'all in it: only the way out is offered'); t.click('#leaf [data-do=picked-out]'); ok(said(t, 'out of') and t.js(camp, ks) == c0, 'and out again', undo(t))
    t.pg.keyboard.press('Escape'); t.wait(); ok(t.js(PICKED) == [] and t.pg.locator('#u-bar').is_hidden(), 'Esc puts them down')
    t.go('#bills?who=all'); f = t.js(f"() => {M}.bills().filter(b => b.stage !== 'stopped' && b.stage !== 'law' && b.position !== 'm' && !{M}.yoursBill(b)).slice(0, 2).map(b => b.number)"); n = t.js("async () => (await import('/nextup2/list.js')).rows('bills', { who: 'me' }).length"); pick(t, f); bar(t, 'Follow')
    ok(said(t, 'You follow 2 bills more') and t.js("async () => (await import('/nextup2/list.js')).rows('bills', { who: 'me' }).length") == n + 2, 'followed: they are in Yours', undo(t)); ok(t.pg.locator('#u-bar button', has_text='Unfollow').count() == 1, 'and the bar offers Unfollow'); t.pg.locator('#u-bar button', has_text='Unfollow').press('Enter'); ok(said(t, 'no longer follow 2 bills'), 'unfollowed', undo(t)); t.done('several')

@test
def asked(p):
    """asked the chair, for the picked ones only, and one Undo"""
    t = Practice(p, at='#bills?who=all&hearing=need'); jobs = f"() => [...document.querySelectorAll('.li-r')].map(e => e.dataset.key).filter(n => {M}.jobsFor(n).some(j => {M}.asking(j)))"; ks = t.js(jobs)[:2]; open_ = f"n => {M}.jobsFor(n).some(j => {M}.asking(j))"; all_ = f"() => {M}.bills().filter(b => {M}.jobsFor(b.number).some(j => {M}.asking(j))).length"; n = t.js(all_)
    pick(t, ks); bar(t, 'Asked the chair'); ok(said(t, 'The chair was asked about 2 bills'), 'said for both', undo(t)); ok(not any(t.js(open_, k) for k in ks) and t.js(all_) == n - 2, 'the two are asked, and no other bill with them', [n, t.js(all_)]); back(t, 'was asked'); ok(until(t, f"n => {M}.bills().filter(b => {M}.jobsFor(b.number).some(j => {M}.asking(j))).length === n", n), 'Undo: to ask again, both', t.js(all_)); t.done('asked')

@test
def coalitions(p):
    """whoever helps a coalition has its bills as a third choice, and lands there with none of their own"""
    t = Practice(p, who='SY'); ok(t.title() == 'Your coalitions’ 6 bills' and t.pg.locator('#v-bills .li-who [aria-pressed=true]').inner_text() == 'Your coalitions', 'opens on the coalition’s bills', t.title()); n = t.js("async () => { const { S } = await import('/staff6/data.js'), c = S.me.prefs.coalitions; return (await import('/nextup2/count.js')).ours().filter(b => (S.billCampaigns[b.id] || []).some(id => c.includes(id))).length; }"); ok(n == 6, 'the bills of the coalitions in their settings', n); t.done('coalitions')
    for w, h in ((390, 844), (360, 740)):
        t = Practice(p, w, h, who='SY'); r = t.js("() => ['.li-who', '.li-do', '.li-chips'].map(s => { const l = [...document.querySelectorAll(`#v-bills ${s} button`)].filter(e => e.getClientRects().length).map(e => Math.round(e.getBoundingClientRect().top)); return new Set(l).size; }).concat(document.documentElement.scrollWidth <= innerWidth)"); ok(r == [1, 1, 1, True], f'{w}: whose, Filter and the three quick choices take one row each', r)
        t.click('#v-bills .li-who button'); ok([x.split('\n')[0] for x in t.pg.locator('#u-menu button').all_inner_texts()] == ['Yours', 'Your coalitions', 'Everyone'], f'{w}: the three choices, in a menu', t.pg.locator('#u-menu button').all_inner_texts()); t.pg.locator('#u-menu button', has_text='Everyone').click(); t.wait(); ok(t.title() == 'Everyone’s 75 bills', f'{w}: everyone’s', t.title()); t.shot('whose'); t.done(f'coalitions {w}')

@test
def renamed(p):
    t = Practice(p, at='#bills?who=all&hearing=need'); t.click('.li-filter'); t.js("() => document.querySelector('[data-do=fi-save]').click()"); t.wait(); t.pg.locator('.fi-form input').fill('To ask'); t.pg.keyboard.press('Enter'); t.wait(600); ok(t.chip('To ask').count() == 1, 'a list is saved')
    if not t.pg.locator('.fi-ren').count(): t.click('.fi-name[data-a=":lists"]')
    t.click('.fi-ren'); i = t.pg.locator('.fi-form input'); ok(i.input_value() == 'To ask', 'Rename: its name stands there'); i.fill('Chairs to ask'); t.pg.keyboard.press('Enter'); t.wait(600); ok(t.chip('Chairs to ask').count() == 1 and t.chip('To ask').count() == 0, 'it has another name', t.pg.locator('.li-chip').all_inner_texts())
    ok(said(t, 'Chairs to ask'), 'and says so', undo(t)); t.click('#undo [data-do=undo]'); t.wait(600); ok(t.chip('To ask').count() == 1, 'Undo: the name it had')
    # what somebody saved in Staff v6 is offered when all of it can be asked here, and only then
    t.js("async () => { const { S } = await import('/staff6/data.js'), kv = S.advocates.find(a => a.initials === 'KV').id; S.me.prefs = { ...S.me.prefs, views: [{ id: 'v1', name: 'Kevin, no hearing', f: { scope: 'all', owners: [kv], stands: ['a'] } }, { id: 'v2', name: 'Three committees', f: { scope: 'all', tripleF: true } }] }; }"); t.go('#bills?who=all'); f = t.pg.locator('.fi-name[data-a=":earlier"]')
    if not f.count(): t.click('.li-filter')
    f.click(); t.wait(); l = t.pg.locator('[data-do=fi-early]'); ok(l.all_inner_texts() == ['Kevin, no hearing'], 'a list from Staff v6', l.all_inner_texts()); l.first.click(); t.wait(); ok(t.q() == {'who': 'all', 'lead': 'KV', 'hearing': 'need'}, 'opens the same question here', t.q()); t.done('renamed')

@test
def groups(p):
    """by issue, a bill with two stands under both and counts once; the name of a group opens its page; by chair, whom to ask"""
    t = Practice(p, at='#bills?who=all&group=issue'); two = t.js(f"async () => {{ const {{ S }} = await import('/staff6/data.js'), b = {M}.bill('HB 2121'), i = S.issues.find(i => !i.archived_at && !b.issues.some(x => x.id === i.id) && S.billIssues.some(x => x.issue_id === i.id)); S.billIssues.push({{ bill_id: b.id, issue_id: i.id }}); {M}.refresh('own'); await new Promise(r => setTimeout(r, 400)); return b.issues.map(x => x.name).concat(i.name); }}")
    ks = t.js("async () => (await import('/nextup2/list.js')).rows('bills').map(b => b.number)"); ok(len(ks) == len(set(ks)) == 75, 'counted once', len(ks)); g = t.js("() => { const o = {}; let g = ''; document.querySelectorAll('.li-g, .li-r').forEach(e => { if (e.matches('.li-g')) g = e.querySelector('h2').firstElementChild?.firstChild?.textContent.trim() || e.textContent; else if (e.dataset.key === 'HB 2121') (o[g] = 1); }); return Object.keys(o); }"); ok(len(g) == 2 and all(any(x in y for y in g) for x in two), 'it stands under both', [g, two])
    a = t.pg.locator('.li-g a').first; name = a.evaluate('e => e.firstChild.textContent.trim()'); a.click(); t.wait(600); ok(t.js('() => location.hash').startswith('#issue/'), f'{name}: its name opens the issue', t.js('() => location.hash')); t.pg.go_back(); t.wait(500)
    t.go('#bills?who=all&hearing=need&group=committee'); h = [' '.join(x.split()) for x in t.pg.locator('.li-g h2').all_inner_texts()]; ok(sum(int(x.split()[-1]) for x in h) == 49 and all(re.search(r'(Rep|Sen)\. ', x) for x in h), 'by chair: every bill that needs a hearing, under whoever decides', h[:4]); t.shot('by-chair')
    t.click('.li-g a'); t.wait(500); ok(t.js('() => location.hash').startswith('#committee/'), 'the committee opens', t.js('() => location.hash')); t.done('groups')

@test
def in_the_rows(p):
    """More, Change in the list: lead and position changed where they stand, saved at once, with Undo"""
    t = Practice(p, at='#bills?who=all'); t.pg.locator('.li-do .btn', has_text='This list').click(); t.pg.locator('#u-menu button', has_text='Change in the list').click(); t.wait(); ok(t.pg.locator('.picked-in select').count() > 40 and t.pg.locator('#u-bar').is_visible(), 'the leads and positions can be chosen'); s = t.pg.locator('.picked-in select[data-b=lead]').first; k = s.get_attribute('data-a'); was = leads(t, [k])[0]; to = 'Kevin' if was != ['Kevin'] else 'Patti'
    s.select_option(to); ok(said(t, f'{to} leads {k}') and leads(t, [k]) == [[to]], 'a lead', undo(t)); back(t, f'{to} leads'); ok(until(t, f"([k, w]) => JSON.stringify({M}.bill(k).leads) === JSON.stringify(w)", [k, was]) and until(t, "([k, w]) => document.querySelector(`.picked-in select[data-a=\"${k}\"][data-b=lead]`).value === (w[0] || '')", [k, was]), 'Undo: the row says it too', leads(t, [k]))
    s = t.pg.locator(f'.picked-in select[data-b=side][data-a="{k}"]'); s.select_option('2'); ok(said(t, 'Strongly support') and places(t, [k]) == [2], 'a position', undo(t)); t.shot('change'); t.pg.keyboard.press('Escape'); t.wait(); ok(t.pg.locator('.picked-in').count() == 0 and t.pg.locator('#u-bar').is_hidden(), 'Esc: the list as it was'); t.done('in the rows')

@test
def sheets(p):
    t = Practice(p); pick(t, t.keys()[:2]); t.pg.locator('.li-do .btn', has_text='This list').click(); ok(t.pg.locator('#u-menu button', has_text='the 2 picked').count() == 2, 'a copy and a file are of the picked ones', t.pg.locator('#u-menu button').all_inner_texts())
    with t.pg.expect_download() as d: t.pg.locator('#u-menu button', has_text='Download the 2 picked').click()
    rows = open(d.value.path(), encoding='utf-8-sig', newline='').read().strip().split('\r\n'); ok(len(rows) == 3, 'two bills and the headings', rows[:1]); t.go('#bills?words=zzzz'); ok('No bill of ours has “zzzz” in it.' in t.pg.locator('.li-none, .u-empty').first.inner_text(), 'words nobody has: it says so', t.pg.locator('.li-main').inner_text()[-200:])
    t.go('#bills?words=telone'); w = t.pg.locator('.li-main').inner_text(); ok(len(t.keys()) >= 1 or 'of everyone’s' in w, 'words of somebody else’s bill lead there', w[-200:]); t.go('#bills?sent=FIN&who=all'); ok(t.n({'who': 'all', 'sent': 'FIN'}) > t.n({'who': 'all', 'committee': 'FIN'}), 'a committee, also when it is done with the bill or still to come', t.title()); t.done('sheets')

@test
def testimony(p):
    """all of it by where it stands, mine or everyone's; what did not go in and earlier sessions when they are asked for; one filter for all"""
    t = Practice(p, at='#bills/testimony?who=all'); L = "async q => (await import('/nextup2/list.js')).rows('bills/testimony', q).length"; c = t.js(f"() => ({{ open: {M}.letters('all').length, mine: {M}.letters('mine').length, by: {M}.letters('mine').filter(x => {M}.has(x.job)).length, filed: {M}.filed('all').length, past: {M}.pastLetters('').length, missed: {M}.bills().reduce((n, b) => n + {M}.wentWithout(b.number).length, 0) }})")
    ok(t.title() == f'Everyone’s testimony: {c["open"]} to finish', 'the title: whose, and how many are to finish', t.title()); ok(t.js(L, {'who': 'all'}) == c['open'] + c['filed'], 'everything of this session', c); ok(t.js(L, {'who': 'all', 'also': 'last'}) == c['open'] + c['past'], 'and of the earlier ones'); ok(t.js(L, {'who': 'all', 'state': 'missed'}) == c['missed'] > 0, 'what did not go in, the whole session', c)
    h = [x.rsplit(' ', 1)[0] for x in t.pg.locator('#v-bills-testimony .li-g h2').all_inner_texts()]; ok(h == [x for x in ['Did it go in?', 'Late, still accepted', 'To write', 'Sent back', 'Waiting for approval', 'Second approval', 'Ready to file', 'Filed'] if x in h] and 'Filed' in h and len(h) > 4, 'its states are the groups', h); ok('Second look' not in t.pg.locator('#v-bills-testimony').inner_text(), 'a second approval is called that'); t.shot('testimony')
    for w, q in (('To write or fix', 'write,fix'), ('To approve', 'approve,second'), ('To file', 'file,check'), ('Heard without us', 'missed')): x = t.pg.locator('#v-bills-testimony .li-chip', has_text=re.compile('^' + w)).first; n = int(x.locator('em').inner_text()); x.click(); t.wait(); ok(len(t.keys()) == n and t.q().get('state') == q, f'{w}: {n}', [len(t.keys()), t.q()]); t.shot('testimony-' + q.split(',')[0]); x.click(); t.wait()
    # mine opens where it is done, somebody else's its bill
    t.go('#bills/testimony?who=me'); ok(t.title() == f'Your testimony: {c["mine"]} to finish' + (f', {c["by"] or "none"} of them by you' if c['by'] < c['mine'] else ''), 'yours', t.title()); r = t.js(f"() => {M}.letters('mine').find(x => {M}.has(x.job)).job.id"); t.click(f'.li-r[data-key="j:{r}"] .li-go'); ok(t.pg.locator('.li-beside').is_visible() and t.pg.locator('.li-page').inner_text() == 'Open it in Next Up', 'a press: beside the list', t.q()); t.click('.li-page'); t.wait(500); ok(t.js('() => location.hash').startswith('#next-up'), 'and where it is done', t.js('() => location.hash')); t.pg.go_back(); t.wait(500)
    t.go('#bills/testimony?who=all'); r = t.js(f"() => {M}.letters('all').find(x => !{M}.has(x.job)).job.id"); t.click(f'.li-r[data-key="j:{r}"] .li-go'); ok('Next Up' not in t.pg.locator('.li-page').inner_text(), 'not one’s own: its bill'); t.click('.li-page'); t.wait(500); ok(re.match(r'#bill/\w+(/testimony)?$', t.js('() => location.hash')), 'its bill', t.js('() => location.hash')); t.pg.go_back(); t.wait(500)
    # earlier testimony by the same filter: words, without marks, in any year; a press reads it
    x = t.js(f"() => {{ const l = {M}.pastLetters(''), o = l.find(x => +x.year < {M}.state().year); return o && [o.key, o.year, o.num]; }}")
    if x: t.go(f'#bills/testimony?who=all&words={x[2].replace(" ", "")}%20{x[1]}'); ok(f'p:{x[0]}' in t.keys(), 'an earlier one, by its number and year', [x, t.title()]); t.click(f'.li-r[data-key="p:{x[0]}"] .li-go'); t.wait(500); ok(t.pg.locator('#leaf').is_visible() and 'Testimony' in t.pg.locator('#leaf').inner_text(), 'a press: it can be read'); t.pg.keyboard.press('Escape'); t.wait(500)
    t.go('#bills/testimony?who=all&words=kupuna'); a = len(t.keys()); t.go('#bills/testimony?who=all&words=k%C5%ABpuna'); ok(a == len(t.keys()), 'with or without the marks', [a, len(t.keys())]); t.go('#bills/testimony?who=all&committee=FIN'); ok(len(t.keys()) > 0, 'by committee', t.title()); t.done('testimony')
    t = Practice(p, 390, 844, at='#bills/testimony'); r = t.js("() => [new Set([...document.querySelectorAll('#v-bills-testimony .li-chip')].map(e => Math.round(e.getBoundingClientRect().top))).size, document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('#v-bills-testimony button, #v-bills-testimony .li-go')].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < 43.5).length]"); ok(r == [1, True, 0], 'phone: one row of quick choices, nothing at the side, a thumb’s height', r); t.shot('testimony-phone'); t.done('testimony, phone')
    # Kept from the old page: on a slow day nothing takes longer than a blink with every letter of four years
    t = Practice(p, at='#bills/testimony?who=all&also=missed,last'); ms = t.js("() => { const s = performance.now(); window.__nextup.APP.draw(); document.body.offsetHeight; return performance.now() - s; }"); ok(ms < 150, f'drawn in {ms:.0f} ms', ms); t.done('testimony, fast')

@test
def new_ones(p):
    """the new bills as a list: one pressed is the one that opens; put off, it comes after the others; what was answered can be looked at and taken back; everyone's"""
    t = Practice(p, at='#bills/new'); ok(until(t, "() => document.querySelectorAll('#v-bills-new .li-r').length === 12"), 'a dozen in the practice copy', t.keys()); ok(t.title() == '12 new bills to sort', 'the title', t.title()); ks = t.keys(); t.shot('new'); num = lambda k: t.js("k => document.querySelector(`#v-bills-new .li-r[data-key=\"${k}\"] .nb`).textContent", k); third, fourth = num(ks[2]), num(ks[3])
    t.click(f'#v-bills-new .li-r[data-key="{ks[2]}"] .li-go'); t.wait(500); ok(third in t.pg.locator('#leaf').inner_text(), 'the one that was pressed', [third, t.pg.locator('#leaf-title').inner_text()]); t.click('#leaf .p-later'); t.wait(500); ok(fourth in t.pg.locator('#leaf').inner_text(), 'Decide later: the next one', t.pg.locator('#leaf-title').inner_text())
    t.click('#leaf [data-do=sort][data-b=skip]'); t.wait(900); t.pg.keyboard.press('Escape'); t.wait(500); h = [' '.join(x.split()) for x in t.pg.locator('#v-bills-new .li-g h2').all_inner_texts()]; ok(h == ['To sort 10', 'Put off until later 1', 'Sorted lately 1'], 'the list says all three', h); t.shot('new-sorted')
    t.click('#v-bills-new .li-r[data-key^="d:"] .li-go'); t.wait(500); s = t.pg.locator('#leaf').inner_text(); ok('not for us' in s and 'You sorted it' in s, 'what was answered, and by whom', s); t.click('#leaf [data-do=sortback]'); t.wait(900); ok(t.title() == '12 new bills to sort' and 'is among the new bills again' in undo(t), 'put back', [t.title(), undo(t)]); t.click('#undo [data-do=undo]'); t.wait(900); ok(t.title() == '11 new bills to sort', 'and Undo of that', t.title())
    t.pg.locator('#v-bills-new .li-who button', has_text='Everyone').click(); ok(until(t, "() => /^Everyone’s \\d+ new bills/.test(document.querySelector('#v-bills-new #li-title').textContent)"), 'everyone’s, once they are read', t.title()); n = int(re.search(r'\d+', t.title()).group()); ok(n > 100, f'{n} of them'); t.done('new ones')

@test
def kept(p):
    """what Next Up could do with its lists before, one after the other: soon heard, at risk, by the day it stops, nobody leads, one person's, by who introduced it, the keys for sorting"""
    t = Practice(p, at='#bills?who=all'); count = lambda q: t.n({'who': 'all', **q}); fact = lambda f: t.js(f"async () => {{ const M = {M}, C = await import('/nextup2/count.js'); return ({f}).length; }}")
    ok(count({'hearing': 'week'}) == fact("C.ours().filter(b => M.stands(b) === 'set' && M.hearingsOf(b.number)[0] && M.dayOf(M.hearingsOf(b.number)[0].at) < 7)") > 0, 'a hearing within seven days', count({'hearing': 'week'})); ok(count({'risk': '1'}) == fact('C.atRisk()') > 0, 'at risk'); ok(count({'lead': 'nobody'}) == fact('C.ours().filter(b => !b.leads.length)') > 0, 'nobody leads'); ok(count({'lead': 'PH'}) == fact("C.ours().filter(b => M.isLead(b, 'Patti'))") > 0, 'one person’s')
    who = t.js(f"() => {{ const n = new Map(); {M}.bills().forEach(b => b.from.forEach(i => n.set(String(i), (n.get(String(i)) || 0) + 1))); return [...n].sort((a, b) => b[1] - a[1])[0]; }}"); t.go(f'#bills?who=all&sponsor={who[0]}'); ok(len(t.keys()) > 0 and all(t.js(f"([k, w]) => {M}.bill(k).from.map(String).includes(w)", [k, who[0]]) for k in t.keys()[:10]), 'introduced by one legislator', [who, t.title()])
    # a lead for a bill that has none, from the list of those
    t.go('#bills?who=all&lead=nobody'); k = t.keys()[0]; pick(t, [k]); bar(t, 'Choose a lead'); t.pg.locator('#leaf .man', has_text='Lauren').first.click(); t.wait(); t.click('#leaf [data-do=picked-save]'); ok(said(t, 'Lauren leads 1 bill') and leads(t, [k]) == [['Lauren']], 'a bill nobody led has a lead', undo(t)); t.pg.keyboard.press('Escape'); t.wait()
    t.go('#bills/new'); until(t, "() => document.querySelectorAll('#v-bills-new .li-r').length === 12"); t.click('#v-bills-new .btn.main'); t.wait(700); t.pg.keyboard.press('3'); ok(until(t, f"() => window.__nextup.APP.toSort === 11"), '3: not for us', t.js('() => window.__nextup.APP.toSort')); t.wait(1300); t.pg.keyboard.press('1'); ok(until(t, "() => window.__nextup.APP.toSort === 10"), '1: we monitor it', t.js('() => window.__nextup.APP.toSort')); t.wait(1300); t.pg.keyboard.press('2'); t.wait(700); ok(t.pg.locator('#leaf [data-do=sortnext]').count() == 1, '2: work on it, and its questions'); t.done('kept')

# ---------- the stand-in database: what is sent ----------
def live(p, at, setup, **k):
    t = LIVE.Page(p, setup=setup, march=True, at=at, **k); t.wait = lambda ms=350: t.pg.wait_for_timeout(ms); t.js = lambda x, a=None: t.pg.evaluate(x, a); t.click = lambda sel, **kw: (t.pg.locator(sel).first.click(**kw), t.wait()); return t
def three(rec):
    """three bills in committee that one other person leads"""
    l = [b for b in rec.data['bills'] if b.get('tracked') and b['bill_number'].startswith('HB') and b.get('nickname') and b.get('position') == 'support' and b.get('stage') not in ('dead', 'vetoed', 'enacted', 'governor', 'conference')][:3]
    for b in l: lead(rec, b, by(rec, 'KV')['id'])
    return l
spaced = lambda b: re.sub(r'(\D+)(\d+)', r'\1 \2', b['bill_number'])
def begin(p, setup=three, **k):
    t = live(p, '#bills?who=all', setup, **k); ks = [spaced(b) for b in t.x]; t.js("async ks => { const L = await import('/nextup2/list.js'); }", ks)
    for k_ in ks: t.js("k => { const e = document.querySelector(`#v-bills .li-r[data-key=\"${k}\"] .li-box`); if (e) e.click(); else throw new Error('no row ' + k); }", k_); t.wait(80)
    return t, ks
def draw_all(t): t.js("async () => { const m = document.querySelector('#v-bills .li-main'); for (let i = 0; i < 8; i++) { m.scrollTop = m.scrollHeight; await new Promise(r => setTimeout(r, 60)); } m.scrollTop = 0; }")

@test
def sends(p):
    t, ks = begin(p); ids = {b['id'] for b in t.x}; ok(sorted(t.js(PICKED)) == sorted(ks), 'live: three picked', [t.js(PICKED), ks]); pt, kv = by(t.rec, 'PT')['id'], by(t.rec, 'KV')['id']
    bar(t, 'Choose a lead'); t.pg.locator('#leaf .man', has_text=t.js(f'i => {M}.nameOfId(i)', pt)).first.click(); t.wait(); n = len(t.rec.writes); t.click('#leaf [data-do=picked-save]'); said(t, 'leads 3 bills'); w = t.rec.writes[n:]
    ok({(x['method'], x['path'].split('/')[-1]) for x in w} <= {('POST', 'bill_assignments'), ('DELETE', 'bill_assignments')}, 'a lead: only bill_assignments, as in v6', w[:2]); rows = [r for x in w if x['method'] == 'POST' for r in (x['body'] if isinstance(x['body'], list) else [x['body']])]; ok({r['bill_id'] for r in rows} == ids and {r['advocate_id'] for r in rows} == {pt}, 'one row for each bill, for the one chosen', rows)
    ok(not t.rec.rpc_calls('set_bill_leads'), 'never the call that throws several leads out'); now = lambda: {a['advocate_id'] for a in t.rec.data['bill_assignments'] if a['bill_id'] in ids}; ok(now() == {pt}, 'the database has them', now()); t.click('#undo [data-do=undo]'); t.wait(1800); ok(now() == {kv}, 'one Undo: whoever led them does again', now())
    bar(t, 'Our position'); t.pg.locator('#leaf .stand button', has_text='Strongly support').click(); t.wait(); n = len(t.rec.writes); t.click('#leaf [data-do=picked-save]'); said(t, 'Strongly support'); w = [x for x in t.rec.writes[n:] if x['path'].endswith('/bills')]; ok(len(w) == 3 and all(x['method'] == 'PATCH' and x['body'].get('position') == 'strongly_support' for x in w) and {x['query']['id'][3:] for x in w} == ids, 'a position: bills.position of each', w); t.click('#undo [data-do=undo]'); t.wait(1800); ok({b['position'] for b in t.rec.data['bills'] if b['id'] in ids} == {'support'}, 'and back')
    camp = next(c for c in t.rec.data['campaigns'] if not c.get('archived_at') and not any(x['bill_id'] in ids and x['campaign_id'] == c['id'] for x in t.rec.data['bill_campaigns'])); bar(t, 'Coalition'); t.click(f'#leaf [data-do=picked-camp][data-a="{camp["id"]}"]'); n = len(t.rec.writes); t.click('#leaf [data-do=picked-save]'); said(t, '3 bills are in'); w = t.rec.writes[n:]
    ok(len(w) == 1 and w[0]['path'].endswith('/bill_campaigns') and w[0]['method'] == 'POST' and w[0]['query'].get('on_conflict') == 'bill_id,campaign_id' and sorted(w[0]['body'], key=str) == sorted([{'bill_id': i, 'campaign_id': camp['id']} for i in ids], key=str), 'a coalition: one save of the three rows, as DB.addToCampaign sends them', w); n = len(t.rec.writes); t.click('#undo [data-do=undo]'); t.wait(1500); w = t.rec.writes[n:]
    ok(len(w) == 3 and all(x['method'] == 'DELETE' and x['path'].endswith('/bill_campaigns') and x['query'].get('campaign_id') == f'eq.{camp["id"]}' for x in w) and {x['query']['bill_id'][3:] for x in w} == ids, 'Undo: those three out of that one, as DB.toggleCampaign does', w)
    n = len(t.rec.writes); bar(t, 'Follow'); said(t, 'You follow 3'); w = t.rec.writes[n:]; ok(len(w) == 3 and all(x['path'].endswith('/bill_follows') for x in w), 'follow: bill_follows, one each', w); t.done('sends')

@test
def not_saved(p):
    """a save that fails: a plain sentence, and the page as it was"""
    t, ks = begin(p); camp = "async ks => { const { S } = await import('/staff6/data.js'); return ks.map(k => (S.billCampaigns[window.__nextup.M.bill(k).id] || []).length); }"; was = t.js(camp, ks); t.pg.route('**/rest/v1/bill_campaigns*', lambda r: r.fulfill(status=500, headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}, body='{"message":"no"}') if r.request.method != 'OPTIONS' else r.fallback())
    bar(t, 'Coalition'); t.pg.locator('#leaf .fi-one').filter(has_not_text=re.compile('in it')).first.click(); t.wait(); t.click('#leaf [data-do=picked-save]'); t.wait(1500); ok(t.js(camp, ks) == was, 'nothing changed on the page', t.js(camp, ks)); s = t.js("() => [...document.querySelectorAll('[role=alert], .trouble, #trouble, #undo')].filter(e => e.getClientRects().length).map(e => e.textContent).join(' ')"); ok(s.strip() and 'now' not in s.split('Undo')[0][-20:], 'and it says so', s); ok(t.js(PICKED) == t.js(PICKED) and len(t.js(PICKED)) == 3, 'the three stay picked'); t.done('not saved', allow=('500', 'Failed to load', '{message: no}'))

@test
def half_out(p):
    """three bills are taken out of a coalition one after the other; the third is refused, so the first two go back in"""
    def setup(rec): l = three(rec); c = next(x for x in rec.data['campaigns'] if not x.get('archived_at')); ids = {b['id'] for b in l}; rec.data['bill_campaigns'] = [x for x in rec.data['bill_campaigns'] if x['bill_id'] not in ids] + [{'bill_id': i, 'campaign_id': c['id']} for i in ids]; rec.camp = c; return l
    t, ks = begin(p, setup); c = t.rec.camp; ids = {b['id'] for b in t.x}; here = lambda: {x['bill_id'] for x in t.rec.data['bill_campaigns'] if x['campaign_id'] == c['id'] and x['bill_id'] in ids}; ok(here() == ids, 'half out: all three are in', here()); seen = []
    def third(r):
        if r.request.method != 'DELETE': return r.fallback()
        seen.append(1); return r.fallback() if len(seen) < 3 else r.fulfill(status=500, headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}, body='{"message":"no"}')
    t.pg.route('**/rest/v1/bill_campaigns*', third); bar(t, 'Coalition'); t.click(f'#leaf [data-do=picked-camp][data-a="{c["id"]}"]'); t.click('#leaf [data-do=picked-out]'); t.wait(2500)
    ok(len(seen) == 3 and here() == ids, 'half out: the first two are back in when the third is refused', [len(seen), len(here())]); ok(t.js("async ([ks, c]) => { const { S } = await import('/staff6/data.js'); return ks.every(k => S.billCampaigns[window.__nextup.M.bill(k).id].includes(c)); }", [ks, c['id']]), 'half out: and the page still has all three in it')

@test
def sorted_lately(p):
    """what the team answered lately is read from bill_triage; taking it back calls the function v6 calls for that answer"""
    def setup(rec):
        LIVE.quiet(rec); rec.me['can_approve'] = True; kr = by(rec, 'KR'); a, b = [{**{x: None for x in rec.data['bills'][0]}, 'id': str(uuid.uuid4()), 'bill_number': n, 'chamber': 'House', 'title': f'RELATING TO {w}.', 'description': w, 'session_year': 2026, 'tracked': k, 'is_public': False, 'referrals': [], 'sponsors': [], 'companions': []} for n, w, k in (('HB9001', 'SAFETY', False), ('HB9002', 'ZEBRAS', False))]
        rec.data['bills'] += [a, b]; rec.data['bill_triage'] = [{'bill_id': a['id'], 'decision': 'skip', 'decided_by': kr['id'], 'decided_at': '2026-03-15T20:00:00Z'}, {'bill_id': b['id'], 'decision': 'track', 'decided_by': rec.me['id'], 'decided_at': '2026-03-14T20:00:00Z'}]
        RPC['triage_queue'] = lambda body, r: []; RPC['triage_undo'] = lambda body, r: None; RPC['triage_track_team_undo'] = lambda body, r: {'bill': body['p_bill'], 'undone': False, 'reason': 'changed'}; return a, b
    t = live(p, '#bills/new?who=all', setup); a, b = t.x; ok(until(t, "() => document.querySelectorAll('#v-bills-new .li-r').length === 2"), 'the last answers', t.pg.locator('#v-bills-new').inner_text()[-300:]); s = t.pg.locator('#v-bills-new').inner_text(); ok('Sorted lately' in s and 'Not for us, by Kris' in s and 'by you' in s, 'who said what', s[-300:])
    t.click(f'#v-bills-new .li-r[data-key="d:{a["id"]}"] .li-go'); t.wait(500); t.click('#leaf [data-do=sortback]'); t.wait(1200); c = t.rec.rpc_calls('triage_undo'); ok([x['body'] for x in c] == [{'p_bill': a['id']}] and not t.rec.rpc_calls('triage_track_team_undo'), 'not for us, taken back: triage_undo', c)
    if t.pg.locator('#leaf').is_visible(): t.pg.keyboard.press('Escape'); t.wait(400)
    t.click(f'#v-bills-new .li-r[data-key="d:{b["id"]}"] .li-go'); t.wait(500); t.click('#leaf [data-do=sortback]'); t.wait(1200); c = t.rec.rpc_calls('triage_track_team_undo'); s = t.pg.locator('body').inner_text(); ok([x['body'] for x in c] == [{'p_bill': b['id']}] and 'has changed since' in s, 'on our list and worked on since: it stays, and says so', [c, s[-300:]]); t.done('sorted lately')

if __name__ == '__main__':
    with sync_playwright() as p:
        for n, f in T.items():
            if ONLY and n not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{n} broke off', repr(e)[:700])
    print(f'{sum(res)} of {len(res)} passed'); sys.exit(0 if all(res) else 1)
