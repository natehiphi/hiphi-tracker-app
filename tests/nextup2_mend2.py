# Next Up 2 (R-451): what three reviewers found on 31 December 2026 in finding, bills, issues, the week, people and what is under your name. One check for each thing that was broken or worse than Next Up.
# Read on the practice copy; what goes to the database is tried on tests/fake_supa.py. (Two saves of the same review, a teammate's words written over and a hearing half saved, are in nextup2_saves.py.)
#   python3 tests/nextup2_mend2.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import nextup2_live as L
from nextup2_live import Page, ok, plain, BASE, SHOTS
T = {}
OPTIONS = "() => [...document.querySelectorAll('#find-list .fd-g')].map(g => [g.getAttribute('aria-label'), [...g.querySelectorAll('[role=option]')].map(e => e.innerText.replace(/\\s+/g, ' ').trim())])"
def test(f): T[f.__name__] = f; return f
class Practice:
    """the practice copy, as one of the people in it"""
    def __init__(self, p, who='KR', w=1440, h=900, at=''):
        self.b = p.chromium.launch(); c = self.b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000); self.pg = c.new_page(); self.pg.set_default_timeout(20000); self.errs = []
        self.pg.on('pageerror', lambda e: self.errs.append(str(e))); self.pg.goto(f'{BASE}/nextup2.html?demo=1&as={who}{at}'); self.wait("document.documentElement.dataset.ready === '1'"); self.js("() => { window.__t = performance.now(); }"); self.wait('performance.now() - window.__t > 1200')      # it takes no press in its first moment
    def js(self, f, a=None): return self.pg.evaluate(f, a)
    def wait(self, js, arg=None):
        try: self.pg.wait_for_function(js, arg=arg, timeout=20000); return True
        except Exception: return False
    def text(self, s): return ' '.join(self.pg.locator(s).first.inner_text().split()) if self.pg.locator(s).count() else ''
    def view(self): return self.text('.view:not([hidden])')
    def go(self, h): self.js("h => { const A = window.__nextup.APP; A.close(true); A.to(h); }", h); self.wait("h => decodeURIComponent(location.hash).startsWith(decodeURIComponent(h)) && document.querySelector('.view:not([hidden])')?.innerText.trim()", h)
    def leaf(self, i, a): self.js("([i, a]) => window.__nextup.APP.leaf(i, a)", [i, a]); self.pg.locator('#leaf').wait_for(state='visible'); self.wait("document.querySelector('#leaf').innerText.trim()")
    def find(self, q):
        box = self.pg.locator('#find input'); box.click(); box.fill(q); self.wait("q => document.querySelector('#find input').value === q && !document.querySelector('#find-list').hidden && !/^Looking/.test(document.querySelector('#find-list .s-none')?.textContent || '')", q)
        return self.js(OPTIONS)
    def done(self, tag): ok(not self.errs, f'{tag}: no script error', self.errs); self.b.close()

@test
def message(p):
    """the mark "1 message for you, from Kevin" opens that message, not a note of the tracker's that came later; what is not read is counted the same in the menu and on the page"""
    t = Practice(p, at='#me'); n = t.text('.view:not([hidden]) [data-a="me/messages"]'); t.go('#me/messages'); s = t.view(); k = s.split('Not read ')[1].split()[0]; ok(f'{k} not read' in n and 'from the tracker' in n, 'unread: the menu says the page’s number, and whose they are', [n, s[:120]])
    t.js("() => window.__nextup.APP.verbs.word()"); t.pg.locator('#leaf textarea').first.wait_for(state='visible'); s = t.text('#leaf'); ok('Kevin wrote to you' in s and 'Who is attending?' in s, 'the mark opens what the teammate wrote', s[:200]); box = t.pg.locator('#leaf textarea').first; ok(box.get_attribute('placeholder') == 'Answer Kevin', 'the box says whom it answers', box.get_attribute('placeholder'))
    box.fill('Jess and I are.'); t.pg.locator('#leaf .p-say [data-do=tell]').click(); t.wait("!document.querySelector('#undo').hidden && /Kevin/.test(document.querySelector('#undo').innerText)"); ok('Kevin gets your message on HB 1562' in t.text('#undo'), 'sent: it says that Kevin gets it', t.text('#undo'))
    ok(t.wait("!/Not answered/.test(document.querySelector('#v-me-messages').innerText)"), 'sent: it does not stay under "Not answered"', t.view()[:300]); t.wait("!window.__nextup.APP.busy()"); t.js("() => window.__nextup.APP.undo()"); ok(t.wait("[...document.querySelectorAll('#leaf textarea, .view:not([hidden]) textarea')].some(e => e.value === 'Jess and I are.') || Object.values(window.__nextup.K?.drafts || {}).includes('Jess and I are.')"), 'Undo: what was typed is in the box again'); t.done('message')

@test
def going(p):
    """who goes: a colleague on the way to a hearing of a bill we only monitor counts"""
    t = Practice(p); g = dict(t.find('who is going')); ok('nobody is going to any' not in g['Answer'][0] and 'Jaylen is going' in g['Hearings'][0], 'who is going: Jaylen goes, and stands first', [g['Answer'], g['Hearings'][:2]])
    t.leaf('other', ''); s = t.text('#leaf'); ok('Nobody has said they are going to a hearing today' not in s, 'other possible action items: it speaks of your bills only', s[:200]); t.done('going')

@test
def leads(p):
    """choosing who leads: the numbers are the ones the page Team says"""
    t = Practice(p); r = t.js("async () => { const M = await import('/nextup2/m.js'); return Object.fromEntries(M.people().map(x => [x, M.working().filter(b => b.leads.includes(x)).length])); }"); t.go('#picture?who=all'); n = t.js("async () => { const C = await import('/nextup2/count.js'); return C.atRisk(C.ours()).find(x => x.why === 'nolead')?.b.number; }")
    ok(n, 'a bill at risk that nobody leads'); t.js("n => window.__nextup.APP.leaf('billmenu-lead', n)", n); t.wait("/Leads? \\d|leads? \\d/.test(document.querySelector('#leaf').innerText)"); s = t.text('#leaf'); ok(all(f' {n} ' in f' {s} ' for x, n in r.items() if n and x in s) and '106' not in s, 'the panel says what Team says', [r, s[:400]]); t.done('leads')

@test
def finding(p):
    """a bill's number with a space, giving somebody else's bill, words for a setting, a last name of two words"""
    t = Practice(p)
    for q, n in (('HB 5', 'HB 5'), ('SB 9', 'SB 9'), ('HB5', 'HB 5')): g = t.find(q); t.wait("n => [...document.querySelectorAll('#find-list [role=option]')].some(e => new RegExp(`, ${n}(?![0-9])`).test(e.innerText))", n); g = t.js(OPTIONS); ok(g and f', {n} ' in f'{g[0][1][0]} ', f'{q}: that very bill stands first', g[:1])
    g = dict(t.find('give HB 2121 to James')); ok(g.get('Do', [''])[0].startswith('Give HB 2121 to James') and 'Kevin leads it now' in g['Do'][0] and len(g.get('Bills', [])) == 1, 'give a colleague’s bill to another: offered, and it says from whom', g)
    for q, w in (('settings', 'Alerts'), ('change my email', 'Alerts'), ('text size', 'Help and keys')): g = t.find(q); ok(g[0][0] == 'Pages' and g[0][1][0].startswith(w), f'{q}: the page for it stands first', g[:2])
    g = t.find('oppose'); ok(g[0][0] == 'Answer' and 'oppose' in g[0][1][0], 'oppose: the bills we oppose', g[:2]); g = t.find('language before the hearing'); ok(g[0][0] == 'Messages', 'words out of a message find the message, not an empty answer', g[:2])
    g = dict(t.find('San Buenaventura')); do = next((x for x in g.get('Do', []) if x.startswith('Ask')), ''); ok(do.startswith('Ask Sen. San Buenaventura for a hearing'), 'her last name has two words', g.get('Do')); n = next(w for w in (do.rsplit(', ', 1)[-1],))
    t.pg.locator('#find-list [role=option]', has_text='Ask Sen. San Buenaventura').click(); ok(t.wait("n => window.__nextup.APP.at.v === 'bill' && window.__nextup.APP.at.a === n", n), 'asking her opens the bill it names, not another job', [n, t.js('location.hash')]); t.done('finding')

@test
def address(p):
    """a street address is personal: also with a direction in it, it never stands in the address of a page"""
    for q in ('1130 N Nimitz Hwy', '2100 S King St', '1250 Punchbowl St'):
        t = Practice(p, at='#legislators'); b = t.pg.locator('#v-legislators input').first; b.click(); b.press_sequentially(q, delay=20); t.js("() => { window.__t = performance.now(); }"); t.wait('performance.now() - window.__t > 900'); h = t.js('decodeURIComponent(location.href)'); ok(not any(w in h for w in ('Nimitz', 'King', 'Punch', '1130', '2100', '1250')), f'People, {q}: not in the page’s address', h); t.done(f'People, {q}')
        t = Practice(p, w=390, h=844, at='#find'); b = t.pg.locator('#v-find input, #find input').first; b.click(); b.press_sequentially(q, delay=20); t.js("() => { window.__t = performance.now(); }"); t.wait('performance.now() - window.__t > 900'); h = t.js('decodeURIComponent(location.href) + JSON.stringify(history.state)'); ok(not any(w in h for w in ('Nimitz', 'King', 'Punch', '1130', '2100', '1250')), f'phone, Find, {q}: not in the page’s address', h); t.done(f'phone, {q}')

@test
def days(p):
    """what is due today says today under every day; a lead to choose is not "testimony due"; a bill whose hearing you asked for stays yours"""
    t = Practice(p, at='#week'); s = t.view(); ok('due 10:00 AM today, 1 hour left' in s.replace('\xa0', ' ') and 'Mon 10:00 AM' not in s and 'by Mon 11:00' not in s, 'Week: due today, and how long is left', s[:900])
    t.go('#ahead'); s = t.view(); ok('Choose a lead for 1 bill' in s, 'Ahead: to choose a lead has its own words', s[:1200]); rows = t.js("() => [...document.querySelectorAll('.view:not([hidden]) li, .view:not([hidden]) details')].map(e => e.innerText).filter(x => /^Testimony due/.test(x))"); ok(not any('HB 2444' in x or 'SB 3125' in x for x in rows), 'Ahead: a bill without a lead is not under testimony', rows)
    r = t.js("""async () => { const M = await import('/nextup2/m.js'), A = await import('/nextup2/act.js'), C = await import('/nextup2/count.js'), APP = window.__nextup.APP, j = M.mine(M.me()).find(x => x.kind === 'ask' && x.bill === 'HB 1991'), n = C.ours('me').length; if (!j) return null;
      await APP.change(() => A.finish(j.id), { stay: true }); return [n, C.ours('me').length, M.touches(M.bill('HB 1991')) && !M.yoursBill(M.bill('HB 1991')), M.bill('HB 1991').asked]; }"""); ok(r and r[3] and r[2] and r[0] == r[1], 'asked: it changes none of your numbers, and what becomes of the bill is still told to you (R-451: yours is what you lead or follow)', r); t.done('days')

@test
def billpage(p):
    """a bill's page says who goes to its hearing, takes "I'm going", and opens the hearing"""
    t = Practice(p, at='#bill/HB1523'); s = t.view(); ok('Nobody is going yet' in s and 'I’m going' in s, 'who goes stands with the hearing', s[:300]); t.pg.click('#v-bill [data-do=billpage-going]'); ok(t.wait("/You are going/.test(document.querySelector('#v-bill .ln-head, #v-bill').innerText) && !document.querySelector('#v-bill [data-do=billpage-going]')"), 'I’m going: it is said', t.view()[:300]); t.wait("!window.__nextup.APP.busy()")
    t.js("() => { window.__t = performance.now(); }"); t.wait('performance.now() - window.__t > 700'); t.pg.click('#v-bill .billpage-when'); ok(t.wait("window.__nextup.APP.at.v === 'hearing'"), 'the day opens the hearing', t.js('location.hash')); t.done('billpage')

@test
def filed(p):
    """the Capitol's confirmation can be opened from the newest testimony too"""
    t = Practice(p); u = 'https://www.capitol.hawaii.gov/confirm/1'; n = t.js("""async u => { const M = await import('/nextup2/m.js'), A = await import('/nextup2/act.js'), j = M.mine(M.me()).find(x => x.kind === 'file'); await window.__nextup.APP.change(() => A.finish(j.id, u), { stay: true }); return j.bill; }""", u)
    t.go(f"#bill/{n.replace(' ', '')}/testimony"); ok(t.wait("u => !!document.querySelector(`#v-bill a[href=\"${u}\"]`)", u), 'filed with a link: it stands with the testimony', t.view()[:600]); t.done('filed')

@test
def practice(p):
    """one tab, Next Up 2 first and today's Next Up after it: the same one bill has no position"""
    t = Practice(p); f = "async m => { const M = await import(m); return M.bills().filter(b => b.position == null && b.year === M.state().year).map(b => b.number); }"; a = t.js(f, '/nextup2/m.js'); t.pg.goto(f'{BASE}/nextup.html?demo=1&as=KR'); t.wait("document.documentElement.dataset.ready === '1' || !!window.__nextup"); b = t.js(f, '/nextup/m.js'); ok(a == b and len(a) == 1, 'the practice day is one day in both', [a, b]); t.b.close()

@test
def names(p):
    """coalitions by their full names; Supporters is offered once there is something to see; a photo that does not come leaves no box"""
    t = Practice(p, at='#coalitions'); s = t.view().replace(' ,', ','); ok('Tobacco-Free Hawaiʻi, CTFH' in s and 'Drug-Free Hawaiʻi' in s and 'Climate & Health,' not in s, 'coalitions: full names, and the short one beside them where the team uses it', s[:300]); real = t.js("() => !!window.__nextup.APP.views.supporters.top"); ok(real or 'Supporters' not in t.text('#tops'), 'no word for a page that is not here yet', t.text('#tops'))
    t.pg.route('**/*.jpg', lambda r: r.abort()); t.go('#legislator/' + str(t.js("async () => { const M = await import('/nextup2/m.js'); return M.legs().find(l => l.photo).id; }"))); ok(t.js("() => [...document.querySelectorAll('.people-photo')].every(e => getComputedStyle(e).visibility === 'hidden' || e.naturalWidth > 0)"), 'no grey box where a photo has not come')
    t.go('#committees'); s = t.view(); n = s.split(' committees have a bill of yours')[0].split()[-1]; ok(f'Have a bill of yours {n}' in s, 'committees: one number for yours', s[:300]); t.done('names')

@test
def talk(p):
    """a talk corrected to say something else asks again where they stand; somebody else's talk can be read, not changed"""
    t = Practice(p); r = t.js("async () => { const M = await import('/nextup2/m.js'); return M.state().notes.filter(x => x.leg).map(x => [x.id, M.canEditNote(x)]); }"); other = next((x for x in r if not x[1]), None)
    ok(other, 'there is a talk of somebody else’s', r[:3])
    if other: t.leaf('talk', f'note:{other[0]}'); s = t.text('#leaf'); ok('Save the change' not in s and not t.pg.locator('#leaf textarea').count(), 'somebody else’s talk: to read only', s[:200]); t.js("() => window.__nextup.APP.close(true)")
    e = t.js("""async () => { const M = await import('/nextup2/m.js'), g = M.deciders('HB 1563').members[0]; window.__nextup.APP.leaf('talk', `leg:${g.id}|bill:HB 1563`); return [String(g.id), g.name]; }"""); t.pg.locator('#talk-said').wait_for(state='visible'); t.pg.fill('#talk-said', 'She is for it.'); t.pg.click('#leaf [data-do=talk-save]'); t.pg.locator('#leaf .talk-four').first.wait_for(state='visible'); t.pg.locator('#leaf .talk-four button').nth(1).click(); t.wait("document.querySelector('#leaf').hidden || !document.querySelector('#leaf .talk-four')")
    n = t.js("async () => { const M = await import('/nextup2/m.js'); return M.state().notes.find(x => x.text === 'She is for it.')?.id || null; }"); ok(n, 'the talk is there to correct', e)
    if n: t.leaf('talk', f'note:{n}'); t.pg.fill('#talk-said', 'She is against it.'); t.pg.click('#leaf [data-do=talk-save]'); ok(t.wait("/The talk is changed/.test(document.querySelector('#leaf').innerText) && document.querySelectorAll('#leaf .talk-four button').length === 4"), 'corrected: it asks where she stands now', t.text('#leaf')[:200])
    t.done('talk')

def owned(rec): plain(rec); i = next(i for i in rec.data['issues'] if i['slug'] == 'free-school-meals-for-every-student'); i.update(owner_id=rec.me['id'], talking_points=['One.', 'Two.', 'Three.'], goal=None); return i
def waiting(rec): i = owned(rec); rec.data['public_changes'] = [{'id': 'pc1', 'kind': 'issue', 'target_id': i['id'], 'fields': {'talking_points': ['One.', 'Two.', 'Three.', 'Four.']}, 'before': {'talking_points': ['One.', 'Two.', 'Three.']}, 'status': 'waiting', 'proposed_by': rec.me['id'], 'proposed_at': '2026-03-16T10:00:00Z', 'decided_by': None, 'decided_at': None}]; return i
@test
def points(p):
    """getting an issue ready: a point that waits for an admin goes along with the next, and too many or too long is said before anything is sent"""
    def box(t):
        t.pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=60000); t.pg.evaluate("() => { window.__t = performance.now(); }"); t.pg.wait_for_function('performance.now() - window.__t > 2200', timeout=60000); t.pg.evaluate("i => window.__nextup.APP.leaf('prep-step', i + '|points')", t.x['id']); b = t.pg.locator('#leaf textarea').first; b.wait_for(state='visible', timeout=20000); return b
    said = lambda t: ' '.join(t.pg.inner_text('body').split()); sent = lambda t: [w for w in t.rec.writes if w['path'].endswith('/issues')]
    t = Page(p, setup=waiting, march=True); b = box(t); ok(b.input_value() == 'One.\nTwo.\nThree.\nFour.' and 'wait for an admin' in t.pg.inner_text('#leaf'), 'the point that waits is shown', b.input_value()); b.fill(b.input_value() + '\nFive.'); t.pg.click('#leaf .u-send'); t.pg.wait_for_function("() => !document.querySelector('#undo').hidden", timeout=20000)
    w = sent(t); ok(w and L.json.loads(w[-1]['body'])['talking_points'] == ['One.', 'Two.', 'Three.', 'Four.', 'Five.'] if w and isinstance(w[-1]['body'], str) else w and w[-1]['body']['talking_points'] == ['One.', 'Two.', 'Three.', 'Four.', 'Five.'], 'the fourth point goes along with the fifth', w); t.b.close()
    t = Page(p, setup=owned, march=True); b = box(t)
    for words, want in (('1.\n2.\n3.\n4.\n5.\n6.', '5 talking points at most'), ('One.\n' + 'x' * 201, 'Point 2 is too long: 201 letters')):
        b.fill(words); t.pg.click('#leaf .u-send'); ok(bool(t.pg.wait_for_function("w => document.body.innerText.replace(/\\s+/g, ' ').includes(w)", arg=want, timeout=20000)), f'{want}: said in words'); ok(b.input_value() == words and not sent(t), f'{want}: the words stay, nothing is sent', sent(t)); t.pg.wait_for_function('!window.__nextup.APP.busy()'); t.pg.evaluate("() => { window.__t = performance.now(); }"); t.pg.wait_for_function('performance.now() - window.__t > 900')
    t.b.close()

@test
def find_by_address(p):
    """the address of Find on a laptop (a link sent from a phone, or "search everything" under an empty list): its answers stand open, and the box is empty again on the next page"""
    t = Practice(p); state = "() => [document.querySelector('#find input').value, !document.querySelector('#find-list').hidden, window.__nextup.APP.at.v]"
    t.js("() => window.__nextup.APP.to('#find?q=lunch')"); t.wait(f"({state})()[1]"); t.pg.wait_for_timeout(500); ok(t.js(state) == ['lunch', True, 'find'], 'Find by its address, 1440: the answers stand open', t.js(state))
    t.pg.go_back(); t.wait(f"({state})()[2] !== 'find'"); t.pg.wait_for_timeout(300); s = t.js(state); ok(s[:2] == ['', False], 'after Back the box is empty and nothing lies over the page', s); t.done('find_by_address')

@test
def nothing_at_risk(p):
    """Big Picture of somebody with no bill at risk: no heading over nothing, and one press to the team's, whose number is the number of rows it opens"""
    for w, h in ((1440, 900), (390, 844)):
        t = Practice(p, 'NT', w, h, '#picture/yours'); t.wait("document.querySelector('.view:not([hidden]) .picture-others')"); s = t.view(); n = int((s.split(' of the team’s other bills')[0].split() or ['0'])[-1]) if ' of the team’s other bills' in s else 0
        ok(n and t.js("() => ![...document.querySelectorAll('.view:not([hidden]) h2')].some(h => h.innerText.trim() === 'At risk')"), f'nothing of mine at risk, {w}: it says how many of the others are, and no heading stands over nothing', s[:300])
        t.pg.locator('.view:not([hidden]) .picture-others').click(); t.wait("document.querySelector('#leaf li[data-n]')"); k = t.js("() => document.querySelectorAll('#leaf li[data-n]').length"); ok(k == n, f'nothing of mine at risk, {w}: the number is the number of rows it opens', [k, n]); t.done(f'nothing_at_risk {w}')

if __name__ == '__main__':
    with sync_playwright() as p:
        for n, f in T.items():
            if L.ONLY and n not in L.ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{n}: ran to the end', str(e)[:400])
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
