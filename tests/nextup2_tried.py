# Next Up 2 (R-451): what three people stumbled over who tried the Big Picture of one's own and More on 1 January 2027, and did not build them. A check for each thing that said something untrue or led to the wrong place.
# On the practice copy, which stands still on Monday 16 March.
#   python3 tests/nextup2_tried.py [base] [--only=name] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, pathlib, re
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from nextup2_live import ok
from nextup2_own_picture import copy, V, PHONE
T = {}
def test(f): T[f.__name__] = f; return f
see = lambda t, sel: t.pg.wait_for_selector(sel)
def page(t, h, sel): t.shut(); t.go(h); see(t, sel); t.js("() => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)))")
def leaf(t, *a): t.js("a => window.__nextup.APP.leaf(...a)", list(a)); see(t, '#leaf:not([hidden]) #leaf-title')
WITH = f'{V} [data-part=with]'

@test
def with_you(p):
    """With you says what Next Up says: what waits for a yes, a to-do that is due, a hearing of today, the chairs to ask; nothing to do only where the whole list is empty"""
    t = copy(p, 'NT'); s = t.text(WITH); ok('4 changes wait for your yes' in s and 'chairs to ask, the first by Tue 24 March' in s and 'nothing to do' not in s, 'Nate: the changes that wait, and the chairs to ask', s); t.calm(); t.pg.locator(f'{WITH} button', has_text='wait for your yes').click(); ok(t.till("() => location.hash === '#setup/yes'"), 'and a press opens them', t.js('() => location.hash')); t.shot('with-NT'); t.done('NT')
    t = copy(p, 'LR'); s = t.text(WITH); ok('Nothing is due now' in s and 'by Wed 8 April' in s, 'Lauren: nothing due, and the chair she will ask', s); t.done('LR')
    t = copy(p, 'JN'); s = t.text(WITH); ok('You go to a hearing 1:00 PM today' in s and 'room 229' in s, 'Jaylen: today’s hearing', s); t.panel(); t.flip('hearings'); ok(t.told('“Hearings this week” is on your page') and t.pg.locator(f'{V} [data-part=hearings] li').count() == 1, 'Hearings this week has the one he goes to, though he leads and follows nothing', t.parts()); t.flip('issues'); ok(t.told('comes onto your page once you have bills'), 'a part that stays empty says when it comes', t.text('#undo')); t.done('JN')
    t = copy(p, 'JM', h='#next-up'); s = t.text('#v-next-up .nx-all'); ok('1 to-do due now' in s and 'none due' not in s, 'James: a to-do that is late is never under "none due today"', s); page(t, '#next-up/all', '.wy'); s = t.text(f'{V} h1'); ok('1 to-do due now' in s and 'none due' not in s, 'nor over the list', s); t.done('JM')

@test
def same_bills(p):
    """what is pressed shows what it counted: the day in the sentence, and the line to the team's risks says how soon"""
    t = copy(p, 'KR'); s = t.text(f'{V} .picture-others'); ok(re.search(r'4 more of the team’s, one in 30 min', s), 'the team’s risks, and that one is due in half an hour', s); t.who('all'); t.heads('of our 75'); s = t.text(f'{V} .picture-sub'); ok(s.count(' by ') == 1 and 'later' not in s, 'the sentence has one day', s); t.calm(); t.pg.locator(f'{V} .picture-sub a[href^="#ahead"]').click(); see(t, '#v-ahead:not([hidden]) h1'); s = t.text('#v-ahead h1'); ok(t.js("() => document.querySelector('#v-ahead .li-who [data-a=all]').getAttribute('aria-pressed')") == 'true' and 'of our bills' in s, 'everyone’s day opens everyone’s Ahead', s); t.done('day')
    t = copy(p, 'LR', h='#committees'); see(t, '#v-committees .li-r'); s = t.js("() => [...document.querySelectorAll('#v-committees .li-r')].find(e => /Education/.test(e.innerText) && /Senate/.test(e.innerText)).innerText.replace(/\\s+/g, ' ')"); ok('today' not in s and 'Wed 1:00 PM' in s, 'Lauren: the next hearing beside her bill is her bill’s', s); t.done('LR committees')

@test
def switches(p):
    """several parts switched off one after another: each press counts, because nothing slides under the finger"""
    t = copy(p, 'KR'); t.panel(); t.calm(); at = lambda k: t.pg.locator(f'#leaf [data-do=picture-part][data-a={k}]').bounding_box()['y']
    l = t.rows(); y = {k: at(k) for k in l}
    for k in l: t.js("() => { window.__t = performance.now(); }"); t.pg.wait_for_function('() => !window.__nextup.APP.resting()'); t.pg.locator(f'#leaf [data-do=picture-part][data-a={k}]').click(); ok(t.till("k => document.querySelector(`#leaf [data-do=picture-part][data-a=${k}]`).getAttribute('aria-checked') === 'false'", k), f'{k}: off with one press', t.text('#undo'))
    ok(all(abs(at(k) - y[k]) < 2 for k in l) and not t.rows(), 'each stays where it stood', [(k, y[k], at(k)) for k in l]); t.shot('switches'); t.shut(); t.js("() => new Promise(f => setTimeout(f, 400))"); t.panel(); ok('Not on the page' in t.text('#leaf') and t.js("k => [...document.querySelectorAll('#leaf section')].at(-1).textContent.includes(k)", 'With you'), 'opened again, they stand under Not on the page', t.text('#leaf')[:400]); t.done('switches')

@test
def week(p):
    """Week: a coalition's hearings for whoever helps one; what we only monitor is one's own under Yours; the calendar file says what is true and has a way on"""
    for size in ((1440, 900), PHONE, (360, 740)):
        t = copy(p, 'SY', size, '#week'); see(t, '#v-week .wk-hear'); s = t.text('#v-week h1'); ok(s == 'Your coalition’s 2 hearings this week', f'SY {size[0]}: Week opens with the coalition’s', s); ok(t.js("() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#v-week .li-who button, #v-week .li-do button')].every(e => e.getBoundingClientRect().right <= innerWidth)"), f'SY {size[0]}: nothing hangs out'); t.shot(f'week-SY-{size[0]}')
        page(t, '#bills', '#v-bills .li-r'); ok(t.js("() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#v-bills .li-who button, #v-bills .li-do button')].every(e => e.getBoundingClientRect().right <= innerWidth)"), f'SY {size[0]}: nor on Bills'); t.shot(f'bills-SY-{size[0]}'); t.done(f'SY {size[0]}')
    t = copy(p, 'KV', h='#week'); see(t, '#v-week .wk-hear'); n = t.js("() => { const M = window.__nextup.M; return M.hearings().filter(h => M.dayOf(h.at) < 7 && h.bills.every(n => !M.bill(n) || M.bill(n).position === 'm' && !M.follows(M.bill(n))) && h.bills.some(n => M.bill(n) && M.isLead(M.bill(n))) && !M.goingTo(h).length).length; }"); b = t.pg.locator('#v-week .wk-watch'); ok(b.count() == (1 if n else 0) and (not n or f'Show {n} more' in b.inner_text()), 'KV: only the monitored ones that are his own', [n, b.all_inner_texts()]); t.go('#week?who=all'); ok(t.till("() => /Show 9 more/.test(document.querySelector('#v-week .wk-watch')?.textContent || '')"), 'everyone’s: the nine'); t.done('KV')
    t = copy(p, 'NT', h='#next-up'); leaf(t, 'cal', 'week'); s = t.text('#leaf'); ok('None of your bills has a hearing this week' in s and 'still to come' not in s and 'Everyone’s 12' in s, 'NT: none of his, and the way to everyone’s', s); t.calm(); t.pg.locator('#leaf .wk-calways button', has_text='Everyone’s').click(); ok(t.till("() => document.querySelectorAll('#leaf .wk-cal li').length === 12 && !!document.querySelector('#leaf [data-do=weekfile]')"), 'and there are the twelve, with a file to save', t.text('#leaf')[:200]); t.done('NT calendar')

@test
def people(p):
    """one's own first: a legislator's page and the panel beside the list, with the question nobody has answered on top; the numbers over the list are those of its rows"""
    t = copy(p, 'KV'); s = t.text(f'{V} [data-part=legs]'); ok('No answer yet on HB 756' in s, 'Big Picture: the open question stands first', s); page(t, '#legislators', '#v-legislators .li-r'); t.calm()
    for v, want in (('legislators', 'Hear your bills this week'), ('committees', 'Hear your bills this week')):
        page(t, f'#{v}', f'#v-{v} .li-chip'); c = t.pg.locator(f'#v-{v} .li-chip', has_text=want); ok(c.count() == 1, f'{v}: the choice speaks of yours', t.pg.locator(f'#v-{v} .li-chip').all_inner_texts()); n = int(re.search(r'(\d+)', c.inner_text().replace(want, '')).group(1)); t.calm(); c.click(); ok(t.till("([v, n]) => document.querySelectorAll(`#v-${v} .li-r`).length === n", [v, n]), f'{v}: and opens exactly {n}', t.pg.locator(f'#v-{v} .li-r').count()); ok(v != 'committees' or 'None on yours' not in t.text(f'#v-{v}'), 'and each has a hearing of yours')
    i = t.js("() => window.__nextup.M.legs().find(l => /Keohokalole/.test(l.name)).id"); page(t, f'#legislator/{i}', '#v-legislator .pn-sheet'); l = t.js("() => [...document.querySelectorAll('#v-legislator .pn-sheet .pn-row')].map(e => e.innerText.replace(/\\s+/g, ' '))"); ok('HB 756' in l[0] and 'HB 1573' in ' '.join(l[:3]) and 'HB 2121' in ' '.join(l[:3]), 'the page: his own three first, the one that waits for an answer on top', l[:5]); ok('HB 1562' not in t.text('#v-legislator .ln-head'), 'and the page does not open with a bill of Kris’s', t.text('#v-legislator .ln-head')); t.shot('legislator-KV'); t.done('KV')

@test
def names(p):
    """one name in all places; what is typed finds the page or the thing of that name first"""
    t = copy(p, 'KV', h='#next-up'); first = lambda q: t.js("async q => (await import('/nextup2/find.js')).search(q)[0]?.title", q)
    for q, want in (('calendar', 'Put hearings in my calendar'), ('update', 'Write an update'), ('away', 'I am away'), ('what moved', 'What moved')): ok(first(q) == want, f'“{q}”', first(q))
    leaf(t, 'moved', 'all|me|'); ok(t.text('#leaf-title') == 'What moved', 'the panel', t.text('#leaf-title')); leaf(t, 'cal', 'week'); ok(t.text('#leaf-title') == 'Put hearings in my calendar', 'the panel', t.text('#leaf-title')); page(t, '#me/help', '#v-me-help h1'); ok(t.text('#v-me-help h1') == 'Help and keys', 'the page', t.text('#v-me-help h1')); t.done('names')
    t = copy(p, 'SY', PHONE, '#find'); leaf(t, 'update', ''); s = t.text('#leaf .update-doc h2'); ok(s.startswith('Tobacco-Free Hawaiʻi: week of'), 'SY: an update opens for the coalition she helps', s); t.shut(); t.shot('more-SY'); t.done('SY')
    t = copy(p, 'NT', h='#team'); t.pg.get_by_text('Add a teammate').locator('visible=true').click(); ok(t.till("() => location.hash.startsWith('#setup/team')"), 'an admin adds a teammate from Team', t.js('() => location.hash')); t.done('NT')

@test
def approving(p):
    """whoever approves is told of the messages on that bill, also when none names them"""
    t = copy(p, 'KR', h='#next-up'); t.js("() => { const M = window.__nextup.M, j = M.state().jobs.find(j => j.bill === 'HB 1523' && j.kind === 'approve'); window.__nextup.APP.go('next-up', j.id); }"); see(t, '#v-next-up .nx-talk'); s = t.text('#v-next-up .nx-talk'); ok('3 messages on this bill you have not read' in s, 'three messages on HB 1523', s); t.shot('approve-KR'); t.done('KR')

if __name__ == '__main__':
    ONLY = next((a.split('=', 1)[1].split(',') for a in sys.argv if a.startswith('--only=')), None)
    import nextup2_live as L
    with sync_playwright() as p:
        for name, f in T.items():
            if ONLY and name not in ONLY: continue
            print('--', name, flush=True)
            try: f(p)
            except Exception as e: ok(False, f'{name} ran to the end', repr(e)[:600])
    print(f'{sum(L.res)}/{len(L.res)} passed'); sys.exit(0 if all(L.res) else 1)
