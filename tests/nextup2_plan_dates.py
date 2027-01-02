# My Plan's dates and calendar (R-443), on the practice copy as the made-up coordinator (?demo=1&as=CC), where the clock is 16 March 2026 and the plan opens on April.
# It proves that a date keeps its day and hours (also in a browser in another time zone), that it goes and comes back with its pick, that the list, the calendar, the panel,
# the copied text, paper and an admin's view say the same, and that on the real tracker only somebody with a plan has any of it. The live tests save to a stand-in for the table:
# a lost connection never loses a date or makes it twice. One browser at a time.
#   python3 tests/nextup2_plan_dates.py [base] [--only=a,b]      base defaults to http://127.0.0.1:8833
import sys, re, time, types, pathlib
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
from playwright.sync_api import sync_playwright
# nextup2_plan.py runs its tests when it is loaded, so only the part above that is taken: its browser, its helpers and its stand-in for the real tables
P = types.ModuleType('nextup_plan_helpers'); P.__file__ = str(HERE / 'nextup2_plan.py'); src = (HERE / 'nextup2_plan.py').read_text(); exec(compile(src[:src.index('\nnames = [n for n in T')], P.__file__, 'exec'), P.__dict__)
L, ok, WIDE, PHONE, KEEP, BASE = P.L, P.ok, P.WIDE, P.PHONE, P.KEEP, P.BASE
T = {}
def test(f): T[f.__name__] = f; return f

ADD = lambda i: f'#v-plan [data-do=plandate][data-a="{i}"]:not([data-b])'
class B(P.B):
    zone = None
    def __init__(self, p, zone=None):
        super().__init__(p)
        if zone:
            make = self.b.new_context
            self.b.new_context = lambda **k: make(timezone_id=zone, **k)
    def rid(self, idea, month='2026-04-01'): return self.row(idea, month)['id']
    def dates(self, live=True): return [d for d in self.pg.evaluate(f"async () => {{ {KEEP} return k.store.dates[S.me.id] || []; }}") if not live or not d['removed_at']]
    def lines(self): return [' '.join(x.split()) for x in self.pg.locator('#v-plan .pld-lines button').all_inner_texts()]
    def open_form(self, idea, month='2026-04-01'): self.press(ADD(self.rid(idea, month)), 200)
    def fill(self, on=None, f=None, t=None, place=None):
        for k, v in (('on', on), ('from', f), ('to', t), ('place', place)):
            if v is not None: self.pg.fill(f'#pld-{k}', v)
    def save(self): self.press('#v-plan [data-do=plandatesave]', 300)
    def add(self, idea, on, f='', t='', place=''): self.open_form(idea, on[:7] + '-01'); self.fill(on, f, t, place); self.save()
    def cal(self): self.press('#v-plan [data-do=planview][data-a=cal]', 250)
    def carried(self, size, frag='#plan', wait=True):
        """the same tab's storage in a browser of another size: a new one would start empty"""
        kept = self.pg.evaluate('JSON.stringify({ ...sessionStorage })')
        return self.open(size, 'CC', frag, before=lambda pg: pg.add_init_script(f"if (!sessionStorage.length) Object.entries({kept}).forEach(([k, v]) => sessionStorage.setItem(k, v))"), wait=wait)
    def lst(self): self.press('#v-plan .pld-switch [data-a=list]', 250)
    def form(self): return self.pg.locator('#v-plan .pld-form').count()
    def vals(self): return [self.pg.input_value(f'#pld-{k}') for k in ('on', 'from', 'to', 'place')]
    def fresh(self, size=WIDE, as_='CC'):
        if self.pg: self.pg.evaluate('sessionStorage.clear()')
        return self.open(size, as_)

SATLINE = 'Sat, April 11, 9 AM to noon, Kapolei Library'

@test
def add_change(p):
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.fresh(size); tag = f'add {size[0]}'; b.pick('G1'); g = b.rid('G1')
        ok(pg.locator(ADD(g)).count() == 1 and pg.locator('#v-plan [data-do=plandate]').count() == 1, f'{tag}: only a picked row offers Add a date')
        b.open_form('G1'); ok(b.focus() == 'INPUT pld-on' and pg.get_attribute('#pld-on', 'min') == '2026-04-01' and pg.get_attribute('#pld-on', 'max') == '2027-02-28', f'{tag}: the form opens on the date, from this month on', b.focus())
        b.fill('2026-04-11', '09:00', '12:00', 'Kapolei Library'); b.save(); ok(b.lines() == [SATLINE] and not b.form(), f'{tag}: a saved date is one line', b.lines())
        d = b.dates()[0]; ok((d['pick_id'], d['on'], d['from'], d['to'], d['place'], d['removed_at']) == (g, '2026-04-11', '09:00', '12:00', 'Kapolei Library', None) and d['id'] and d['created_at'], f'{tag}: kept as one row', d)
        ok(b.focus() == f'BUTTON plandate {g}', f'{tag}: the keyboard is on the new line', b.focus())
        label = pg.get_attribute('#v-plan .pld-lines button', 'aria-label'); ok('Saturday, April 11, 2026' in label and 'Speak at a library book club' in label, f'{tag}: a screen reader hears the full date', label)
        b.press('#v-plan .pld-lines button', 200); ok(b.vals() == ['2026-04-11', '09:00', '12:00', 'Kapolei Library'] and pg.locator('[data-do=plandateremove]').count() == 1, f'{tag}: the line opens the same form, with Remove', b.vals())
        b.fill('2026-04-12', '13:30', '', ''); b.save(); ok(b.lines() == ['Sun, April 12, 1:30 PM'] and len(b.dates(False)) == 1, f'{tag}: changed, a Sunday, still one row', [b.lines(), b.dates(False)])
        b.add('G1', '2026-04-30', '16:00', '17:00'); b.add('G1', '2026-04-01'); ok(b.lines() == ['Wed, April 1', 'Sun, April 12, 1:30 PM', 'Thu, April 30, 4 PM to 5 PM'], f'{tag}: several dates on one pick, in order, at both edges of the month', b.lines())
        b.press('#v-plan .pld-lines button', 200); b.press('[data-do=plandatecancel]', 200); ok(not b.form() and b.focus() == f'BUTTON plandate {g}' and len(b.dates()) == 3, f'{tag}: Cancel changes nothing', b.focus())
        b.press('#v-plan .pld-lines button', 200); b.press('[data-do=plandateremove]', 300); ok(len(b.lines()) == 2 and 'It’s off that day, and still in your plan' in b.text('#undo') and b.text('#v-plan .pl-list').count('Take off') == 0, f'{tag}: removed, with Undo', [b.lines(), b.text('#undo')])
        ok(sum(bool(d['removed_at']) for d in b.dates(False)) == 1 and len(b.dates(False)) == 3 and b.focus() != 'BODY', f'{tag}: the row is kept, marked', b.focus())
        b.press('#undo [data-do=undo]', 700); ok(len(b.lines()) == 3 and not any(d['removed_at'] for d in b.dates(False)) and b.focus().startswith('BUTTON plandate'), f'{tag}: Undo brings it back', [b.lines(), b.focus()])
        b.open_form('G1'); b.fill('2026-04-15'); pg.press('#pld-on', 'Enter'); pg.wait_for_timeout(250); ok(len(b.lines()) == 4, f'{tag}: Enter saves', b.lines())
        b.open_form('G1'); pg.press('#pld-on', 'Escape'); pg.wait_for_timeout(200); ok(not b.form() and b.focus() == f'BUTTON plandate {g}', f'{tag}: Escape closes it', b.focus())
    b.done('add change')

@test
def refused(p):
    b = B(p)
    for size in (WIDE, PHONE):
        b.fresh(size); tag = f'refused {size[0]}'; b.pick('G1'); b.open_form('G1')
        for on, f, t, say, at in (('', '', '', 'Pick a day in April.', 'on'), ('2026-05-01', '', '', 'This is your April plan. Pick a day in April, or:', 'on'), ('2028-05-01', '', '', 'That day is in 2028. Pick a day in April 2026.', 'on'), ('2025-04-11', '', '', 'That day is in 2025. Pick a day in April 2026.', 'on'), ('2026-02-27', '', '', 'Pick a day in April.', 'on'), ('2026-03-31', '', '', 'This is your April plan. Pick a day in April, or:', 'on'), ('2026-04-11', '10:00', '09:00', 'The end needs to be after the start.', 'to'), ('2026-04-11', '10:00', '10:00', 'The end needs to be after the start.', 'to'), ('2026-04-11', '', '10:00', 'Add a start time too.', 'from')):
            b.fill(on, f, t); b.save(); ok(b.text('#pld-err') == say and b.pg.get_attribute(f'#pld-{at}', 'aria-invalid') == 'true' and b.focus() == f'INPUT pld-{at}' and not b.dates(False) and b.form(), f'{tag}: {on or "no day"} {f} {t} is refused beside its box', [b.text('#pld-err'), b.focus(), b.dates(False)])
        b.fill('2026-04-11', '09:00', '11:00'); b.save(); ok(len(b.dates()) == 1, f'{tag}: put right, it is saved', b.dates())
    b.done('refused')

@test
def with_its_pick(p):
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.fresh(size); tag = f'with its pick {size[0]}'; b.pick('G1'); b.add('G1', '2026-04-11', '09:00', '12:00', 'Kapolei Library'); before = b.dates(False)
        b.pick('G1', 500); ok(not b.lines() and b.dates(False) == before, f'{tag}: taken out, the date is not shown and not written to', b.lines())
        b.press('#undo [data-do=undo]', 700); ok(b.lines() == [SATLINE], f'{tag}: Undo brings it back with the pick', b.lines())
        b.pick('G1', 500); b.pick('G1', 500); ok(b.lines() == [SATLINE], f'{tag}: picking the idea again brings it back', b.lines())
        b.press('[data-do=planclear]', 500); b.cal(); ok(not pg.locator('#v-plan .pld-e').count(), f'{tag}: a cleared month has nothing in the calendar'); b.lst()
        b.press('#v-plan [data-do=planback]', 700); ok(b.lines() == [SATLINE] and b.dates(False) == before, f'{tag}: Bring back my pick brings its date', b.lines())
        # an own idea worded anew is a new pick: its date goes with it
        b.press('[data-do=planown]'); pg.fill('#pl-own', 'Talk with my neighbors'); b.press('[data-do=planadd]', 500); own = next(r['id'] for r in b.rows() if r['own_title'])
        b.press(ADD(own), 200); b.fill('2026-04-20'); b.save(); b.press(f'[data-do=planedit][data-a="{own}"]', 200); pg.fill('#pl-fix', 'Talk with my street'); b.press('.pl-fix .btn', 700)
        now = next(r['id'] for r in b.rows() if r['own_title'] == 'Talk with my street' and not r['removed_at']); ok([d['pick_id'] for d in b.dates() if d['on'] == '2026-04-20'] == [now] and 'Mon, April 20' in b.lines(), f'{tag}: a reworded idea keeps its date', [now, b.lines(), [(d['on'], d['pick_id'], d['removed_at']) for d in b.dates(False)]])
    b.done('with its pick')

@test
def stamp(p):
    b = B(p); b.fresh(); N = "async () => (await import(new URL('nextup2/plan-dates.js', location.href).href)).stamp()"; n = lambda: b.pg.evaluate(N); seen = [n()]
    def up(what): seen.append(n()); ok(seen[-1] > seen[-2], f'stamp: goes up when {what}', seen[-2:])
    b.pick('G1', 300); up('a pick is made'); b.add('G1', '2026-04-11'); up('a date is added'); b.press('#v-plan .pld-lines button', 200); b.fill('2026-04-12'); b.save(); up('it is changed')
    b.press('#v-plan .pld-lines button', 200); b.press('[data-do=plandateremove]', 300); up('it is removed'); b.press('#undo [data-do=undo]', 700); up('it is put back')
    b.pick('G1', 500); up('a pick is taken out'); b.press('#undo [data-do=undo]', 700); up('it is put back again'); b.pick('G2', 300); b.stage(1); at = n(); b.stage(0); ok(n() == at, 'stamp: looking around does not move it'); b.done('stamp')

@test
def reload(p):
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.fresh(size); tag = f'reload {size[0]}'; b.pick('G1'); b.add('G1', '2026-04-11', '09:00', '12:00', 'Kapolei Library')
        b.open_form('G1'); b.fill('2026-04-25', '08:00', '', 'Half a pl'); pg.wait_for_timeout(100); b.pick('G2', 300); ok(b.form() and b.vals() == ['2026-04-25', '08:00', '', 'Half a pl'], f'{tag}: typed words stay through a redraw', b.form() and b.vals())
        b.reload(); ok(b.lines() == [SATLINE] and b.form() and b.vals() == ['2026-04-25', '08:00', '', 'Half a pl'], f'{tag}: saved dates and half-typed words are there after a reload', [b.lines(), b.form() and b.vals()])
        b.press('#v-plan [data-do=planmonth][data-a="1"]', 250); ok(not b.form(), f'{tag}: another month shows no form'); b.press('#v-plan [data-do=planmonth][data-a="-1"]', 250); ok(b.form() and b.vals()[3] == 'Half a pl', f'{tag}: and back, it is there')
        b.press('[data-do=plandatecancel]', 200); b.open_form('G1'); ok(b.vals() == ['', '', '', ''], f'{tag}: Cancel lets the words go', b.vals())
        b.cal(); b.reload(False); ok(pg.locator('#v-plan .pld-grid').count() == 1, f'{tag}: opened again as a calendar')
    b.done('reload')

@test
def edges(p):
    b = B(p); b.fresh(); b.pick('G1'); b.add('G1', '2026-04-01'); b.add('G1', '2026-04-30', '23:30'); b.cal(); pg = b.pg
    days = pg.eval_on_selector_all('#v-plan .pld-n', 'l => l.map(x => x.dataset.a)'); ok(len(days) == 30 and days[0] == '2026-04-01' and days[-1] == '2026-04-30', 'edges: April has its 30 days', [len(days), days[:1], days[-1:]])
    col = "d => { const c = document.querySelector(`#v-plan .pld-n[data-a='${d}']`).parentElement, w = [...document.querySelectorAll('#v-plan .pld-wd')]; const x = c.getBoundingClientRect().left; return w.findIndex(h => Math.abs(h.getBoundingClientRect().left - x) < 2); }"
    ok([pg.evaluate(col, d) for d in ('2026-04-01', '2026-04-11', '2026-04-12')] == [3, 6, 0], 'edges: Wednesday, Saturday and Sunday stand in their columns', [pg.evaluate(col, d) for d in ('2026-04-01', '2026-04-11', '2026-04-12')])
    w = pg.eval_on_selector_all('#v-plan .pld-cell', 'l => l.map(x => Math.round(x.getBoundingClientRect().width))'); ok(max(w) - min(w) <= 1, 'edges: weekends are as wide as weekdays', [min(w), max(w)])
    b.press('#v-plan [data-do=planmonth][data-a="1"]', 250); ok(pg.locator('#v-plan .pld-n').count() == 31 and not pg.locator('#v-plan .pld-e').count(), 'edges: May has 31, and April’s dates are not in it')
    b.lst(); b.pick('G1'); b.add('G1', '2026-05-31'); ok(b.lines() == ['Sun, May 31'], 'edges: the 31st of a long month', b.lines())
    b.press('#v-plan [data-do=planmonth][data-a="-1"]', 250); b.press('#v-plan [data-do=planmonth][data-a="-1"]', 250); b.cal()
    t = pg.locator('#v-plan .today-is'); ok(t.count() == 1 and 'Today' in t.inner_text() and '16' in t.inner_text(), 'edges: today is marked by a word', t.count() and t.inner_text())
    b.done('edges')

@test
def zones(p):
    seen = {}
    for zone in ('Asia/Tokyo', 'America/New_York', 'Pacific/Honolulu'):
        b = B(p, zone); pg = b.fresh(); ok(pg.evaluate('Intl.DateTimeFormat().resolvedOptions().timeZone') == zone, f'zones {zone}: the browser is there')
        b.pick('G1'); b.add('G1', '2026-04-11', '09:00', '12:00', 'Kapolei Library'); b.add('G1', '2026-04-01', '00:15'); b.cal(); b.reload(False)
        cal = pg.eval_on_selector_all('#v-plan .pld-cell.has', "l => l.map(x => [x.querySelector('.pld-n').dataset.a, x.querySelector('.pld-e b').textContent])"); b.lst()
        seen[zone] = (b.lines(), cal, [(d['on'], d['from']) for d in b.dates()]); ok(b.lines() == ['Wed, April 1, 12:15 AM', SATLINE] and cal == [['2026-04-01', '12:15 AM'], ['2026-04-11', '9 AM']], f'zones {zone}: the same day and time', seen[zone]); b.done(f'zones {zone}')

@test
def calendar(p):
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.fresh(size); tag = f'calendar {size[0]}'
        b.cal(); ok('Nothing is picked for April yet' in b.text('#v-plan .pld-cal'), f'{tag}: no picks: one line that points to the list', b.text('.pld-none'))
        b.press('#v-plan [data-do=planday][data-a="2026-04-07"]', 250); ok('Choose an idea' in b.text('.pld-ask'), f'{tag}: an empty day with no picks leads to the list'); b.press('.pld-ask [data-do=planbring]', 250); ok(pg.locator('#v-plan .pl-row').count() == 6, f'{tag}: and leads to the list'); b.press('[data-do=planbringx]', 250); b.press('#v-plan [data-do=planview][data-a=list]', 250)
        b.pick('G1'); b.pick('G2'); b.cal(); g1, g2 = b.rid('G1'), b.rid('G2')
        any_ = b.text('#v-plan .pld-any'); ok('Any day in April' in any_ and 'Speak at a library book club' in any_ and not re.search(r'\d+ (of|left|picks?)|%', any_), f'{tag}: picks with no date are listed under Any day, with no count', any_)
        b.press('#v-plan [data-do=planday][data-a="2026-04-11"]', 250); ok('What are you doing on Saturday, April 11?' in b.text('.pld-ask') and pg.locator('.pld-choose button').count() == 2 and b.focus().endswith('pld-q'), f'{tag}: an empty day asks, with this month’s picks', [b.text('.pld-ask'), b.focus()])
        b.press(f'.pld-choose [data-a="{g1}"]', 250); ok(b.vals()[0] == '2026-04-11' and b.focus() == 'INPUT pld-from', f'{tag}: the form has the day filled in', [b.vals(), b.focus()])
        b.fill(f='09:00', t='12:00', place='Kapolei Library'); b.save(); ok(b.focus() == f'BUTTON plandate {g1}', f'{tag}: the keyboard is on the date that was saved', b.focus())
        for f, i in (('13:00', g2), ('08:00', g2), ('15:00', g1), ('17:00', g2)):
            b.lst(); b.press(ADD(i), 200); b.fill('2026-04-11', f); b.save(); b.cal()
        if size == WIDE:
            cell = '#v-plan .pld-cell:has([data-a="2026-04-11"])'; times = pg.locator(f'{cell} .pld-e b').all_inner_texts(); ok(times == ['8 AM', '9 AM', '1 PM'] and b.text(f'{cell} .pld-rest') == '2 more', f'{tag}: a full day shows three and 2 more, time first', [times, b.text(f'{cell} .pld-rest')])
            b.press(f'{cell} .pld-rest', 250); ok(pg.locator(f'{cell} .pld-e').count() == 5 and b.focus().startswith('BUTTON plandate'), f'{tag}: 2 more opens them in place', [pg.locator(f'{cell} .pld-e').count(), b.focus()])
            colours = pg.eval_on_selector_all(f'{cell} .pld-e', 'l => [...new Set(l.map(x => getComputedStyle(x).backgroundColor))]'); ok(colours == ['rgb(245, 138, 88)'], f'{tag}: in the stage’s colour', colours)
        else:
            ok(pg.locator('#v-plan .pld-n i').count() == 1 and pg.locator('#v-plan .pld-days .pld-e').count() == 5 and not pg.locator('#v-plan .pld-grid .pld-e').count(), f'{tag}: a mark on the day, and the dates listed under the grid')
            small = pg.eval_on_selector_all('#v-plan .pld-n', 'l => l.map(x => x.parentElement.getBoundingClientRect()).filter(r => r.width < 43.5 || r.height < 43.5).length'); ok(small == 0, f'{tag}: every day is a thumb wide and high', small)
            b.press('#v-plan [data-do=planday][data-a="2026-04-11"]', 800); ok(pg.evaluate("document.activeElement.dataset.day") == '2026-04-11' and not pg.locator('.pld-ask').count(), f'{tag}: pressing a day moves to it in the list', b.focus())
        listed = sorted((d['on'], d['from']) for d in b.dates())
        b.press(f'#v-plan .pld-cal .pld-e >> nth=0', 250); ok(b.form() and b.vals()[:2] == ['2026-04-11', '08:00'], f'{tag}: pressing a date opens its form', b.form() and b.vals())
        b.fill(on='2026-04-25'); b.save(); ok(pg.locator(f'#v-plan .pld-n[data-a="2026-04-25"]').get_attribute('aria-label').startswith('Saturday, April 25, 2026. 8 AM Ask a canoe club for ten minutes'), f'{tag}: moved in the grid too', pg.locator('#v-plan .pld-n[data-a="2026-04-25"]').get_attribute('aria-label'))
        labels = pg.eval_on_selector_all('#v-plan .pld-n', 'l => l.map(x => x.getAttribute("aria-label"))'); inGrid = sum(len(re.findall(r'(?:AM|PM|noon) (?:Speak|Ask)', s)) for s in labels)
        shown = pg.locator('#v-plan .pld-e').count(); ok(inGrid == 5 and shown == 5 and len(listed) == 5, f'{tag}: the grid, the list and what is kept agree', [inGrid, shown, listed])
        b.press('#v-plan .pld-cal .pld-e >> nth=0', 250); b.press('[data-do=plandateremove]', 300); ok(pg.locator('#v-plan .pld-e').count() == 4 and b.focus() != 'BODY', f'{tag}: removed from the calendar', b.focus()); b.press('#undo [data-do=undo]', 700); ok(pg.locator('#v-plan .pld-e').count() == 5, f'{tag}: and Undo')
        b.press('#v-plan [data-do=planday][data-a="2026-04-07"]', 250); pg.keyboard.press('Escape'); pg.wait_for_timeout(200); ok(not pg.locator('.pld-ask').count() and b.focus() == 'BUTTON planday 2026-04-07', f'{tag}: Escape closes the question, back on the day', b.focus())
        # Any day: a pick's first date from there
        b.lst(); b.pick('G3'); b.cal(); g3 = b.rid('G3'); b.press(f'#v-plan .pld-any [data-a="{g3}"]', 250); ok(pg.locator('.pld-any .pld-form').count() == 1, f'{tag}: the form opens beside the pick'); b.fill('2026-04-03'); b.save(); ok('Any day in April' not in b.text('#v-plan .pld-cal') and b.focus() == f'BUTTON plandate {g3}', f'{tag}: with a date it leaves Any day', b.focus())
        if size == WIDE: b.stage(1); ok(pg.locator('#v-plan .pl-row').count() and not pg.locator('#v-plan .pld-grid').count(), f'{tag}: a stage beside it opens the list')
    b.done('calendar')

@test
def pressed_day(p):
    """an idea chosen for a pressed day is on that day at once, and what is typed after that is never lost without a word"""
    b = B(p); day = lambda d, w=250: b.press(f'#v-plan [data-do=planday][data-a="{d}"]', w); on = lambda: [(d['on'], d['from'], d['place']) for d in b.dates()]
    for size in (WIDE, PHONE):
        pg = b.fresh(size); tag = f'pressed day {size[0]}'; b.pick('G1'); b.pick('G2'); g1, g2 = b.rid('G1'), b.rid('G2'); b.cal(); said = lambda: ' '.join(pg.locator('#undo').inner_text().split())
        day('2026-04-11'); b.press(f'.pld-choose [data-a="{g1}"]', 250); ok(on() == [('2026-04-11', '', '')], f'{tag}: on the day as soon as it is chosen', on())
        ok(b.text('.pld-is') == 'It’s on your calendar for Saturday, April 11. Add a time and a place if you like.' and not pg.locator('.pld-form [data-do=plandatecancel]').count() and pg.locator('.pld-form [data-do=plandateremove]').count() == 1, f'{tag}: the form says so, with Save and Remove', b.text('.pld-form'))
        ok(pg.locator('#v-plan .pld-wide .pld-form').count() == 1 and pg.evaluate("(r => r.top >= 0 && r.bottom <= innerHeight + 1)(document.querySelector('.pld-form').getBoundingClientRect())"), f'{tag}: under its week, whole in sight')
        day('2026-04-21'); ok(on() == [('2026-04-11', '', '')] and 'April 21' in b.text('.pld-ask') and not b.form(), f'{tag}: pressing another day leaves it there', [on(), b.text('.pld-ask')])
        b.press(f'.pld-choose [data-a="{g2}"]', 250); b.fill(f='09:00', place='Sample pier'); day('2026-04-28', 350); ok(('2026-04-21', '09:00', 'Sample pier') in on() and 'April 28' in b.text('.pld-ask'), f'{tag}: a time and place typed are kept when another day is pressed', on())
        ok('Saved: Ask a canoe club for ten minutes, Tue, April 21, 9 AM, Sample pier' in said(), f'{tag}: and it is said', said())
        b.press(f'.pld-choose [data-a="{g1}"]', 250); b.fill(t='10:00'); day('2026-04-07', 350); ok(b.text('#pld-err') == 'Add a start time too.' and b.form() == 1 and not pg.locator('.pld-ask').count() and b.vals()[2] == '10:00', f'{tag}: what cannot be saved stays open and says why', [b.text('#pld-err'), b.form()])
        b.fill(f='08:00'); b.save(); ok(('2026-04-28', '08:00', '') in on() and len(on()) == 3, f'{tag}: put right, it is saved, once', on())
        # Escape keeps the date and lets the half-typed words go; Remove takes it off, with Undo
        day('2026-04-07'); b.press(f'.pld-choose [data-a="{g1}"]', 250); pg.fill('#pld-place', 'Half'); pg.keyboard.press('Escape'); pg.wait_for_timeout(250); ok(('2026-04-07', '', '') in on() and not b.form() and b.focus() != 'BODY', f'{tag}: Escape leaves it on the day', [on(), b.focus()])
        day('2026-04-08'); b.press(f'.pld-choose [data-a="{g1}"]', 250); b.press('[data-do=plandateremove]', 300); ok(not [x for x in on() if x[0] == '2026-04-08'], f'{tag}: Remove takes it off', on()); b.press('#undo [data-do=undo]', 700); ok(('2026-04-08', '', '') in on(), f'{tag}: and Undo puts it back', on())
        # another date pressed while one is being changed
        ids = {d['on']: d['id'] for d in b.dates()}; e = lambda d: b.press(f'#v-plan .pld-e[data-b="{ids[d]}"]', 300)
        e('2026-04-11'); b.fill(place='Sample library'); e('2026-04-21'); ok(('2026-04-11', '', 'Sample library') in on() and b.vals()[0] == '2026-04-21', f'{tag}: pressing another date keeps what was typed in the first', [on(), b.vals()])
        b.fill(place='Sample dock'); b.press('[data-do=plandatecancel]', 250); ok(('2026-04-21', '09:00', 'Sample pier') in on(), f'{tag}: Cancel is the way to let it go', on())
    b.done('pressed day')

@test
def put_back_whole(p):
    """an event taken off its day and put back keeps its hours and its place: from the list, from the calendar and in another month. Both were lost without a word (two testers of 26 December). And words of their own, left on a day, are not doubled"""
    b = B(p); vals = lambda: [b.pg.input_value(f'#pld-{k}') for k in ('on', 'from', 'to', 'place')]; off = lambda: (b.press('#v-plan [data-do=plandateremove]', 300), b.pg.wait_for_timeout(1300))
    for size in (WIDE, PHONE):
        tag = f'put back {size[0]}'; pg = b.open(size); b.pick('G1'); b.add('G1', '2026-04-11', '17:00', '19:00', 'Hall'); b.press('#v-plan .pl-list [data-do=plandate][data-b]', 300); off(); b.open_form('G1')
        ok(vals() == ['', '17:00', '19:00', 'Hall'] and 'The time and place it had before are filled in.' in b.text('.pld-form'), f'{tag}: list: the form has the time and the place it had, and says so', [vals(), b.text('.pld-form')[:200]]); b.press('#v-plan [data-do=plandatecancel]', 250); ok(not b.dates(), f'{tag}: Cancel saves nothing')
        b.open_form('G1'); b.fill('2026-04-18'); b.save(); d = b.dates(); ok(len(d) == 1 and [d[0][k] for k in ('on', 'from', 'to', 'place')] == ['2026-04-18', '17:00', '19:00', 'Hall'], f'{tag}: list: saved whole on its new day', d)
        b.press('#v-plan .pl-list [data-do=plandate][data-b]', 300); off(); b.cal(); b.press('#v-plan [data-do=planday][data-a="2026-04-11"]', 250); b.press('.pld-choose button', 350); d = b.dates()
        ok(len(d) == 1 and [d[0][k] for k in ('on', 'from', 'to', 'place')] == ['2026-04-11', '17:00', '19:00', 'Hall'] and vals()[1:] == ['17:00', '19:00', 'Hall'] and 'with the time and place it had before' in b.text('.pld-form'), f'{tag}: calendar: on its day at once, whole, and says so', [d, b.text('.pld-form')[:200]]); b.save()
        b.lst(); b.press('#v-plan .pl-list [data-do=plandate][data-b]', 300); off(); b.open_form('G1'); b.fill('2026-05-02'); b.save(); b.press('#v-plan [data-do=plandateinto]', 700); d = b.dates(); ok(len(d) == 1 and [d[0][k] for k in ('on', 'from', 'to', 'place')] == ['2026-05-02', '17:00', '19:00', 'Hall'], f'{tag}: in May: whole there too', d)
        b.press('#v-plan [data-do=planmonth][data-a="-1"]', 300); b.lst(); b.open_form('G1') if b.pg.locator(ADD(b.rid('G1'))).count() else b.add('G1', '2026-04-20'); ok(vals()[1:] == ['', '', ''], f'{tag}: a second one in April, while it stands in May, begins empty', vals()); b.press('#v-plan [data-do=plandatecancel]', 250)
        # their own words on a day of the calendar
        b.cal(); b.press('#v-plan [data-do=planday][data-a="2026-04-22"]', 250); b.press('.pld-ask [data-do=planwrite]', 250); pg.keyboard.type('Garden workday'); b.lst(); b.cal(); b.press('#v-plan [data-do=planday][data-a="2026-04-23"]', 250); b.press('.pld-ask [data-do=planwrite]', 250); ok(pg.input_value('#pld-own') == 'Garden workday', f'{tag}: own words are kept for another day', pg.input_value('#pld-own'))
        pg.keyboard.type('Garden workday'); ok(pg.input_value('#pld-own') == 'Garden workday', f'{tag}: and typed again they stand there once', pg.input_value('#pld-own'))
    b.done('put back whole')

@test
def bring(p):
    """a day can be pressed before anything is picked: the day goes along to the list and back, and is never typed again"""
    b = B(p); day = lambda d, w=250: b.press(f'#v-plan [data-do=planday][data-a="{d}"]', w); on = lambda: sorted((d['on'], d['pick_id']) for d in b.dates())
    for size in (WIDE, PHONE):
        pg = b.fresh(size); tag = f'bring {size[0]}'; b.cal(); ok(b.text('#v-plan .pl-lead') == 'Press a day to add something.', f'{tag}: the calendar says what to do, with nothing picked', b.text('#v-plan .pl-lead'))
        day('2026-04-21'); ok('What are you doing on Tuesday, April 21?' in b.text('.pld-ask') and 'Choose an idea' in b.text('.pld-ask') and 'Write my own' in b.text('.pld-ask'), f'{tag}: the day asks', b.text('.pld-ask'))
        b.press('.pld-ask [data-do=planbring]', 300); ok(b.text('.pld-bring').startswith('For Tuesday, April 21: tap an idea, or add your own.') and pg.locator('#v-plan .pl-row').count() and not pg.evaluate(P.WIDER), f'{tag}: the list says which day it is for', b.text('#v-plan .pl-lead'))
        b.stage(1); ok('Tuesday, April 21' in b.text('.pld-bring'), f'{tag}: in the next stage too'); b.pick('R1', 350); r1 = b.rid('R1'); ok(on() == [('2026-04-21', r1)] and b.form() == 1 and 'It’s on your calendar for Tuesday, April 21' in b.text('.pld-form') and pg.locator('#v-plan .pld-grid').count(), f'{tag}: one press, and it is on that day in the calendar', [on(), b.text('.pld-form')])
        b.fill(f='18:00', place='Sample cafeteria'); b.save(); ok(b.dates()[0]['from'] == '18:00' and b.dates()[0]['place'] == 'Sample cafeteria', f'{tag}: with its time and place', b.dates())
        # their own words are written on the day itself, and one press says what it is for: nothing goes under a stage that happened to be open
        day('2026-04-22'); b.press('.pld-ask [data-do=planwrite]', 250); ok(b.focus().startswith('INPUT pld-own') and pg.locator('#v-plan .pld-grid').count() and 'Wednesday, April 22' in b.text('.pld-ask') and [x.strip() for x in pg.locator('.pld-ask .pld-choose button').all_inner_texts()] == ['Get new sign-ups', 'Get them ready to act', 'Help them act'] and not pg.evaluate(P.WIDER), f'{tag}: Write my own stays on the day', [b.focus(), b.text('.pld-ask')])
        n = len(b.rows()); b.press('.pld-ask [data-do=planownday][data-a=e]', 200); ok(len(b.rows()) == n and b.focus().startswith('INPUT pld-own'), f'{tag}: no words, nothing added', b.focus())
        pg.keyboard.type('Talk with the paddling crew'); b.press('.pld-ask [data-do=planwrite]', 250); ok('Another idea' in b.text('.pld-ask') or 'Choose an idea' in b.text('.pld-ask'), f'{tag}: Back is the day\'s question'); b.press('.pld-ask [data-do=planwrite]', 250); ok(pg.input_value('#pld-own') == 'Talk with the paddling crew', f'{tag}: and the words are kept')
        pg.keyboard.press('Enter'); pg.wait_for_timeout(100); ok(len(b.rows()) == n and b.focus().startswith('BUTTON planownday'), f'{tag}: Enter goes on to what it is for, and adds nothing yet', b.focus())
        b.press('.pld-ask [data-do=planownday][data-a=e]', 400); own = next(r for r in b.rows() if r['own_title']); ok((own['own_title'], own['own_stage']) == ('Talk with the paddling crew', 'e') and ('2026-04-22', own['id']) in on() and b.form() == 1, f'{tag}: their own words are on the day, under the stage they said', [on(), own]); b.save()
        b.press('#v-plan [data-do=planview][data-a=list]', 250); b.stage(1); ok('Add another date' in b.text(f'#v-plan [data-id="R1"]'), f'{tag}: one that has a date offers another', b.text('#v-plan [data-id="R1"]')); b.cal()
        day('2026-04-28'); b.press('.pld-ask [data-do=planbring]:has-text("Another idea")', 300); b.stage(1); b.pick('R1', 350); ok(('2026-04-28', r1) in on() and ('2026-04-21', r1) in on() and not b.row('R1')['removed_at'], f'{tag}: one that is picked already goes on the day too, and is not taken out', on()); b.save()
        day('2026-04-29'); b.press('.pld-ask [data-do=planbring]:has-text("Another idea")', 300); b.press('[data-do=planbringx]', 300); ok(pg.locator('#v-plan .pld-grid').count() and len(on()) == 3 and '2026-04-29' in (pg.evaluate("document.activeElement.dataset.a") or ''), f'{tag}: Back to the calendar puts nothing on it', on())
        b.press('#v-plan [data-do=planview][data-a=list]', 250); ok(not pg.locator('.pld-bring').count(), f'{tag}: the list is the list again'); b.pick('R1', 300); ok(b.row('R1')['removed_at'] and pg.locator('#v-plan .pl-row').count(), f'{tag}: and a press there takes it out, as always')
        b.press('#undo [data-do=undo]', 600); day_ = len(on()); b.cal(); day('2026-04-30'); b.press('.pld-ask [data-do=planbring]:has-text("Another idea")', 300); b.press('#v-plan [data-do=planmonth][data-a="1"]', 300); ok(not pg.locator('.pld-bring').count() and len(on()) == day_, f'{tag}: another month lets the day go')
    b.done('bring')

@test
def side_by_side(p):
    """in a picked row nothing lies over anything else, with a date and without one, and the number's question is read whole. "Add another date" lay over the number on every laptop for an afternoon (25 December)"""
    b = B(p); OVER = """() => [...document.querySelectorAll('#v-plan .pl-row.on')].flatMap(r => { const l = [...r.querySelectorAll('.pl-pick b, .pl-pick small, .pl-n, .pld-add, .pl-how, .pld-lines button')].filter(e => e.getClientRects().length).map(e => { const g = document.createRange(); g.selectNodeContents(e); const a = e.matches('.pl-n') ? e.getBoundingClientRect() : g.getBoundingClientRect(); return [(e.textContent || e.placeholder).slice(0, 30), a.left, a.top, a.right, a.bottom]; });
      return l.flatMap((x, i) => l.slice(i + 1).filter(y => x[1] < y[3] - 1 && y[1] < x[3] - 1 && x[2] < y[4] - 1 && y[2] < x[4] - 1).map(y => `${x[0]} / ${y[0]}`)); })"""
    ROOM = """() => { const e = [...document.querySelectorAll('#v-plan .pl-n')].find(e => e.getClientRects().length), s = getComputedStyle(e), c = document.createElement('canvas').getContext('2d'); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return [c.measureText(e.placeholder).width, e.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)]; }"""
    for size in ((1920, 1080), WIDE, (1366, 768), (1280, 720), (1180, 820), (1024, 768), (820, 1100), PHONE, (320, 640)):
        pg = b.fresh(size); tag = f'side by side {size[0]}'; [b.pick(i) for i in ('G1', 'G4')]; r = pg.evaluate(ROOM); ok(not pg.evaluate(OVER) and r[0] <= r[1], f'{tag}: picked', [pg.evaluate(OVER), r])
        b.open_form('G1'); b.fill('2026-04-08', '09:00', '11:30', 'Sample community center, upstairs'); b.save(); b.open_form('G1'); b.fill('2026-04-15'); b.save(); r = pg.evaluate(ROOM); ok(not pg.evaluate(OVER) and r[0] <= r[1] and not pg.evaluate(P.WIDER), f'{tag}: with two dates', [pg.evaluate(OVER), r])
    b.done('side by side')

@test
def left_open(p):
    """a form that was only opened is closed on another day; one with words in it waits for them"""
    b = B(p); pg = b.fresh(PHONE); b.pick('G1'); b.open_form('G1'); b.reload(); ok(b.form() == 1, 'left open: the same day it is still there')
    older = """() => { const k = Object.keys(sessionStorage).find(k => /planDate/.test(sessionStorage[k])); sessionStorage[k] = sessionStorage[k].replace(/"at":"2026-03-16"/, '"at":"2026-03-09"'); return k; }"""
    pg.evaluate(older); b.reload(); ok(b.form() == 0, 'left open: a week later it is closed'); b.open_form('G1'); b.fill(place='Half a word'); pg.evaluate(older); b.reload(); ok(b.form() == 1 and b.vals()[3] == 'Half a word', 'left open: with words in it, it waits', b.vals())
    b.done('left open')

@test
def other_month(p):
    """an event goes to another month with its times and its place, and its idea goes along. Two of the third round's three typed it all again"""
    b = B(p)
    for size in (PHONE, WIDE):
        pg = b.fresh(size); tag = f'other month {size[0]}'; row = lambda m, own=None, idea=None: [r for r in b.rows() if r['month'] == m and (r['own_title'] == own if own else r['idea_id'] == idea) and not r['removed_at']]
        on = lambda: sorted((d['on'], d['from'], d['to'], d['place'], d['pick_id']) for d in b.dates())
        b.press('#v-plan [data-do=planview][data-a=cal]', 250); b.press('#v-plan [data-do=planday][data-a="2026-04-25"]', 250); b.press('.pld-ask [data-do=planwrite]', 250); pg.keyboard.type('Garden workday'); b.press('.pld-ask [data-do=planownday][data-a=r]', 400)
        ok(not pg.locator('[data-do=plandateinto]').count(), f'{tag}: no other month is offered before one is typed'); b.fill('2026-05-02', '09:00', '08:00', 'Sample school'); b.save(); ok(b.text('.pld-into') == 'Put it in May' and b.focus() == 'INPUT pld-on' and len(on()) == 1, f'{tag}: a day in May: it can go there', b.text('.pld-form'))
        b.press('[data-do=plandateinto]', 400); ok(b.text('#pld-err') == 'The end needs to be after the start.' and b.text('#v-plan h1') == 'April calendar' and on()[0][0] == '2026-04-25', f'{tag}: a wrong time is said first, and nothing has moved', [b.text('#pld-err'), on()])
        b.fill(t='11:00'); b.save(); b.press('[data-do=plandateinto]', 700); may = row('2026-05-01', 'Garden workday'); ok(len(may) == 1 and may[0]['own_stage'] == 'r' and not row('2026-04-01', 'Garden workday') and on() == [('2026-05-02', '09:00', '11:00', 'Sample school', may[0]['id'])], f'{tag}: in May with everything, once, and not in April', [on(), b.rows()])
        ok(b.text('#v-plan h1') == 'May calendar' and 'Moved to your May plan: Sat, May 2, 9 AM to 11 AM, Sample school' in b.text('#undo') and pg.evaluate("() => { const r = document.activeElement.getBoundingClientRect(); return document.activeElement.textContent.includes('Garden workday') && r.top >= 0 && r.bottom <= innerHeight; }") and not b.form() and not pg.evaluate(P.WIDER), f'{tag}: the calendar is at May, and the event is in sight', [b.text('#undo'), b.focus()])
        b.press('#undo [data-do=undo]', 700); apr = row('2026-04-01', 'Garden workday'); ok(b.text('#v-plan h1') == 'April calendar' and len(apr) == 1 and not row('2026-05-01', 'Garden workday') and on() == [('2026-04-25', '', '', '', apr[0]['id'])], f'{tag}: Undo: April as it was, and nothing in May', [on(), b.rows()])
        ok(b.text('#say') == 'Taken back. This is no longer so: the move to your May plan', f'{tag}: what is read out after Undo is that it was undone, not that it moved', b.text('#say'))
        b.press('#v-plan .pld-e' if size[0] > 1000 else '#v-plan .pld-days .pld-e', 250); b.fill('2026-05-02', '09:00', '11:00', 'Sample school'); b.save(); pg.locator('[data-do=plandateinto]').dblclick(); pg.wait_for_timeout(700); may = row('2026-05-01', 'Garden workday'); ok(len(may) == 1 and on() == [('2026-05-02', '09:00', '11:00', 'Sample school', may[0]['id'])], f'{tag}: again, with a double press: once', on())
        b.press('#v-plan [data-do=planmonth][data-a="-1"]', 300); ok('Garden workday' not in b.text('#v-plan'), f'{tag}: April has nothing of it'); b.press('#v-plan [data-do=planview][data-a=list]', 250)
        # an idea of the list with two dates: one goes to the current month, and the idea stays here for the other
        b.pick('G1'); b.amount('G1', '3') if hasattr(b, 'amount') else None
        for d in ('2026-04-08', '2026-04-15'): b.open_form('G1'); b.fill(d); b.save()
        b.press('#v-plan .pld-lines [data-do=plandate]', 250); b.fill('2026-03-24'); b.save(); ok(b.text('.pld-into') == 'Put it in March', f'{tag}: an earlier month from this one on', b.text('.pld-form')); b.press('[data-do=plandateinto]', 700)
        a, m = row('2026-04-01', idea='G1'), row('2026-03-01', idea='G1'); ok(len(a) == len(m) == 1 and {(x[0], x[4]) for x in on()} == {('2026-03-24', m[0]['id']), ('2026-04-15', a[0]['id']), ('2026-05-02', may[0]['id'])}, f'{tag}: one date moved, the other stayed with the idea', on())
        # a second one goes there too: the idea is there already
        b.press('#v-plan [data-do=planmonth][data-a="1"]', 300); b.press('#v-plan [data-do=planview][data-a=list]', 250); b.press('#v-plan .pld-lines [data-do=plandate]', 250); b.fill('2026-03-31'); b.save(); b.press('[data-do=plandateinto]', 700); ok(len(row('2026-03-01', idea='G1')) == 1 and not row('2026-04-01', idea='G1') and [x[0] for x in on()] == ['2026-03-24', '2026-03-31', '2026-05-02'], f'{tag}: the same idea is there once, with both dates', on())
        b.press('#v-plan [data-do=planview][data-a=list]', 250); b.reload(); ok([x[0] for x in on()] == ['2026-03-24', '2026-03-31', '2026-05-02'], f'{tag}: the same after a reload', on())
        # a new date for another month: this month keeps its idea, its number and all. And an idea that was taken out there comes back without the dates it had
        b.press('#v-plan [data-do=planmonth][data-a="1"]', 300) if 'March' in b.text('#v-plan .pl-month') else None; b.pick('G2'); b.num('G2').fill('3'); b.open_form('G2'); b.fill('2026-05-20', place='Old hall'); b.save(); b.press('[data-do=plandateinto]', 700); a, m = row('2026-04-01', idea='G2'), row('2026-05-01', idea='G2')
        ok(len(a) == len(m) == 1 and a[0]['amount'] == '3' and m[0]['amount'] == '' and ('2026-05-20', '', '', 'Old hall', m[0]['id']) in on() and 'In your May plan too: Wed, May 20, Old hall' in b.text('#undo'), f'{tag}: a new date there: April keeps its idea', [b.rows(), on(), b.text('#undo')])
        b.press('#v-plan [data-do=planview][data-a=list]', 250); b.press('#v-plan [data-do=planpick][data-a=G2]', 400); b.press('#v-plan [data-do=planmonth][data-a="-1"]', 300); b.open_form('G2'); b.fill('2026-04-10'); b.save(); b.press('#v-plan .pl-row[data-id=G2] .pld-lines [data-do=plandate]', 250); b.fill('2026-05-05'); b.save(); b.press('[data-do=plandateinto]', 700); m = row('2026-05-01', idea='G2')
        may = lambda: [x[0] for x in on() if x[4] == m[0]['id']]; ok(len(m) == 1 and m[0]['amount'] == '' and may() == ['2026-05-05'] and [r['amount'] for r in row('2026-04-01', idea='G2')] == ['3'] and 'Your April plan still says 3 times' in b.text('#undo'), f'{tag}: taken out there before, with a date: only the new one; and April keeps an idea that is planned three times, and says so', [on(), b.rows(), b.text('#undo')])
        b.press('#undo [data-do=undo]', 700); a = row('2026-04-01', idea='G2'); ok(len(a) == 1 and a[0]['amount'] == '3' and not row('2026-05-01', idea='G2') and '2026-04-10' in [x[0] for x in on() if x[4] == a[0]['id']], f'{tag}: and Undo', [on(), b.rows()])
    b.done('other month')

@test
def live_other_month(p):
    """the same on the real tracker's path, where a date belongs to its month's pick; one that is refused is back where it was"""
    for size in (WIDE, PHONE):
        db = Days(); t = Real(p, db, size); tag = f'live other month {size[0]}'; rows = lambda m: [r for r in db.rows if r['month'] == m and not r['removed_at']]; days = lambda: sorted((d['day'], d['pick_id'], d['month']) for d in db.live())
        t.press('#v-plan [data-do=planview][data-a=cal]', 250); t.press('#v-plan [data-do=planday][data-a="2026-04-21"]', 250); t.press('.pld-ask [data-do=planbring]', 300); t.pick('G1', 300); t.until(lambda: len(db.live()) == 1); t.pg.fill('#pld-on', '2026-05-05'); t.pg.fill('#pld-place', 'Sample hall'); t.save(); t.press('[data-do=plandateinto]', 500)
        t.until(lambda: rows('2026-05-01') and not rows('2026-04-01') and [d[0] for d in days()] == ['2026-05-05']); may = rows('2026-05-01'); ok(len(may) == 1 and days() == [('2026-05-05', may[0]['id'], '2026-05-01')] and not rows('2026-04-01') and db.live()[0]['place'] == 'Sample hall', f'{tag}: a new pick and a new date in May, and April has neither', [days(), db.rows])
        t.press('#v-plan [data-do=planview][data-a=list]', 250); t.again(); ok('Sample hall' in t.text('#v-plan') and not t.pg.locator('#v-plan .pld-late').count() and len(days()) == 1, f'{tag}: the same after a reload', days())
        # one save lost on the way, whichever it is: the event is where it was, the form is open with what was typed, and the next press does it
        for n, lost in enumerate(('the idea', 'the date')):
            t.press('#v-plan [data-do=planmonth][data-a="-1"]', 300) if 'April' not in t.text('#v-plan .pl-month') else None; t.press('#v-plan [data-do=planview][data-a=cal]', 250); d = f'2026-04-{14 + n}'; t.press(f'#v-plan [data-do=planday][data-a="{d}"]', 250); t.press('.pld-ask [data-do=planwrite]', 250); t.pg.keyboard.type(f'Own event {n}'); t.press('.pld-ask [data-do=planownday][data-a=r]', 500); t.until(lambda: d in [x['day'] for x in db.live()])
            t.pg.fill('#pld-on', f'2026-05-{12 + n}'); t.pg.fill('#pld-place', 'Sample park'); t.save(); before = days(), sorted(r['id'] for r in db.rows if not r['removed_at'])
            if n: db.odd = ['away', 'away']
            else: db.wrong = '500'
            t.press('[data-do=plandateinto]', 1200); db.wrong = None; db.odd = []; ok(days() == before[0] and sorted(r['id'] for r in db.rows if not r['removed_at']) == before[1] and ('did not go through', 'The connection broke')[n] in t.bad() and t.pg.input_value('#pld-place') == 'Sample park' and t.text('#v-plan h1') == 'April calendar', f'{tag}: {lost} could not be saved: the event stays in April, and what was typed is there', [t.bad(), t.text('#v-plan h1'), t.pg.input_value('#pld-place') if t.pg.locator('#pld-place').count() else None, days() == before[0], sorted(r['id'] for r in db.rows if not r['removed_at']) == before[1], days(), before])
            if n: t.pg.evaluate("dispatchEvent(new Event('online'))"); t.pg.wait_for_timeout(500); ok(days() == before[0], f'{tag}: and when the connection is back, still only there', days())
            t.save(); t.press('[data-do=plandateinto]', 900); t.until(lambda: f'2026-05-{12 + n}' in [x['day'] for x in db.live()]); own = [r for r in db.rows if r['own_title'] == f'Own event {n}' and not r['removed_at']]; ok(len(own) == 1 and own[0]['month'] == '2026-05-01' and [x['day'] for x in db.live() if x['pick_id'] == own[0]['id']] == [f'2026-05-{12 + n}'] and d not in [x['day'] for x in db.live()], f'{tag}: pressed again, it is in May, once', [days(), db.rows])
        t.press('#v-plan [data-do=planview][data-a=list]', 250); t.again(); ok(len(days()) == 3 and not t.pg.locator('#v-plan .pld-late').count(), f'{tag}: and after a reload', days()); t.done(tag, P.NOISE)

@test
def moved_more(p):
    """what else somebody does around a move: more in the new month before Undo, a number of its own there, and the form while it is on its way"""
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.fresh(size); tag = f'moved more {size[0]}'; row = lambda m, i: [r for r in b.rows() if r['month'] == m and r['idea_id'] == i]; on = lambda i, m: sorted(d['on'] for d in b.dates() if d['pick_id'] in [r['id'] for r in row(m, i) if not r['removed_at']])
        move = lambda i, a, z: (b.press(f'#v-plan .pl-row[data-id={i}] .pld-lines [data-do=plandate]', 250), b.fill(z), b.save(), b.press('[data-do=plandateinto]', 700)); lst = lambda: b.press('#v-plan [data-do=planview][data-a=list]', 250) if not pg.locator('#v-plan .pl-row').count() else None; month = lambda n: (lst(), b.press(f'#v-plan [data-do=planmonth][data-a="{n}"]', 300))
        # another date there since, from another device: Undo takes back the one that was moved
        b.pick('G1'); b.add('G1', '2026-04-14'); move('G1', 0, '2026-05-05'); pg.evaluate("async pick => { const k = await import('./nextup2/keep.js'); await k.dates.save({ id: crypto.randomUUID(), pick_id: pick, removed_at: null }, { on: '2026-05-22', from: '', to: '', place: '' }); await (await import('./nextup2/plan-dates.js')).load(); }", row('2026-05-01', 'G1')[0]['id'])
        b.press('#undo [data-do=undo]', 700); ok(on('G1', '2026-04-01') == ['2026-04-14'] and on('G1', '2026-05-01') == ['2026-05-22'], f'{tag}: Undo leaves what was added there since', [on('G1', '2026-04-01'), on('G1', '2026-05-01')])
        # another date saved here since: the step back before it is gone, at the foot of the page and for the keyboard
        lst(); month(-1) if 'May' in b.text('#v-plan .pl-month') else None; move('G1', 0, '2026-05-06'); had = pg.locator('#undo [data-do=undo]').is_visible(); lst(); b.add('G1', '2026-05-27'); pg.keyboard.press('Control+z'); pg.wait_for_timeout(500); ok(had and not pg.locator('#undo [data-do=undo]').is_visible() and on('G1', '2026-05-01') == ['2026-05-06', '2026-05-22', '2026-05-27'], f'{tag}: a newer date is saved: the older Undo is gone', [had, on('G1', '2026-05-01')])
        # taken out there with a number: it has that one when it comes back without one, and after Undo it is as it was
        pg = b.fresh(size); month(1); b.pick('G1'); b.num('G1').fill('7'); pg.wait_for_timeout(900); b.pick('G1', 300); month(-1); b.pick('G1'); b.num('G1').fill('3'); pg.wait_for_timeout(900); b.add('G1', '2026-04-14'); b.add('G1', '2026-04-15'); move('G1', 0, '2026-05-05'); a, m = row('2026-04-01', 'G1')[0], row('2026-05-01', 'G1')[0]; ok('Your April plan still says 3 times' in b.text('#undo'), f'{tag}: one of two dates: it says that April\'s number stands', b.text('#undo'))
        ok(a['amount'] == '3' and not a['removed_at'] and m['amount'] == '7' and not m['removed_at'] and on('G1', '2026-05-01') == ['2026-05-05'], f'{tag}: one of two dates: each month keeps its number', [a, m]); b.press('#undo [data-do=undo]', 700); m = row('2026-05-01', 'G1')[0]; ok(m['amount'] == '7' and m['removed_at'] and len(on('G1', '2026-04-01')) == 2, f'{tag}: and Undo', [m, on('G1', '2026-04-01')])
        lst(); b.press('#v-plan .pl-row[data-id=G1] .pld-lines [data-do=plandate]', 250); b.press('#v-plan [data-do=plandateremove]', 400); move('G1', 0, '2026-05-05'); m = row('2026-05-01', 'G1')[0]; ok(m['amount'] == '7' and not row('2026-04-01', 'G1')[0]['removed_at'], f'{tag}: the only date of an idea for three times: April keeps the idea', b.rows()); b.press('#undo [data-do=undo]', 700); lst(); b.num('G1').fill('1'); pg.wait_for_timeout(900); move('G1', 0, '2026-05-05'); m = row('2026-05-01', 'G1')[0]; ok(m['amount'] == '1' and row('2026-04-01', 'G1')[0]['removed_at'] and 'The idea is no longer in your April plan' in b.text('#undo'), f'{tag}: the only date of an idea for one time: it goes along, and that is said', [m, b.text('#undo')]); b.press('#undo [data-do=undo]', 700); m = row('2026-05-01', 'G1')[0]; ok(m['amount'] == '7' and m['removed_at'] and row('2026-04-01', 'G1')[0]['amount'] == '1' and not row('2026-04-01', 'G1')[0]['removed_at'], f'{tag}: and with Undo it has its own again', b.rows())
    b.done('moved more')
    # on its way: the form is as it was sent, so nothing typed there is taken off with the old day
    for size in (WIDE, PHONE):
        db = Days([dict(idea='G1', on='2026-04-21')], picks=[dict(idea='G1')]); t = Real(p, db, size); pg = t.pg; tag = f'moved more live {size[0]}'; t.press('#v-plan .pl-row[data-id=G1] .pld-lines [data-do=plandate]', 250); pg.fill('#pld-on', '2026-05-05'); t.save(); db.writes = []; t.press('[data-do=plandateinto]', 400)
        ok(pg.evaluate("() => { const e = document.querySelector('#v-plan .pld-form'); return e.inert && e.querySelector('.pld-into').innerText; }") == 'Saving it in May…', f'{tag}: the form says that it is saving, and is closed to changes', t.text('#v-plan .pld-form')); pg.evaluate("() => { document.querySelector('#pld-on').value = '2026-04-14'; window.__nextup.APP.verbs.plandatesave(); window.__nextup.APP.verbs.plandateremove(); window.__nextup.APP.verbs.plandatecancel(); }"); pg.wait_for_timeout(300)
        ok([d['day'] for d in db.live()] == ['2026-04-21'], f'{tag}: nothing else is saved meanwhile', db.live()); db.let_go(); t.until(lambda: [d['day'] for d in db.live()] == ['2026-05-05']); ok([d['day'] for d in db.live()] == ['2026-05-05'] and not pg.locator('#v-plan .pld-form').count() and t.text('#v-plan h1') == 'May calendar', f'{tag}: then it is in May', [db.live(), t.text('#v-plan h1')]); t.done(tag, P.NOISE)

@test
def half_way(p):
    """a move to another month that goes wrong on the way, on the real tracker's path: at each of its four saves the server fails, the connection breaks, the answer is lost or never comes, or the page is closed. After
    each the event stands on one day, on the page and, once the connection is back, in the table; and the page has said what happened. On 29ee2b14 it was on no day, or on two"""
    HOW = [('may pick', k) for k in ('err', 'away', 'lost', 'mute', 'mute closed', 'kept closed')] + [('may date', k) for k in ('err', 'away', 'lost', 'mute', 'kept', 'mute closed', 'kept closed')] + [('april date', k) for k in ('err', 'away', 'lost', 'mute closed', 'kept closed')] + [('april pick', k) for k in ('err', 'lost', 'mute closed', 'kept closed')]
    for n, (step, how) in enumerate(HOW):
        size = (WIDE, PHONE)[n % 2]; word, closed = how.split()[0], how.endswith('closed'); tag = f'half way {size[0]}: {step}, {how}'; db = Days([dict(idea='G1', on='2026-04-21', place='Sample hall')], picks=[dict(idea='G1', amount='1')]); t = Real(p, db, size); pg = t.pg; hit = []
        def broken(route):
            q = route.request; b = json.loads(q.post_data) if q.post_data else {}; pick = '/plan_picks' in q.url
            mine = q.method in ('POST', 'PATCH') and not hit and step == ('may' if (b.get('month') or b.get('day') or '')[:7] == '2026-05' else 'april' if q.method == 'PATCH' and b.get('removed_at') else '-') + (' pick' if pick else ' date')
            if not mine: return route.fallback()
            hit.append(q.method); db.now()
            if not pick: db.odd = [word]; return route.fallback()
            if word == 'mute': return db.held.append(route)
            if word == 'away': return route.abort('connectionreset')
            if word == 'err': db.wrong = '500'; return route.fallback()
            if word == 'lost': db.wrong = 'lost'; return route.fallback()
            db.writes = []; return route.fallback()
        pg.route(re.compile(r'/rest/v1/plan_(picks|dates)'), broken)
        on = lambda: sorted(d['day'] for d in db.live() if any(r['id'] == d['pick_id'] and not r['removed_at'] for r in db.rows)); t.press('#v-plan [data-do=planview][data-a=cal]', 250); t.press('#v-plan .pld-e' if size[0] > 1000 else '#v-plan .pld-days .pld-e', 250); pg.fill('#pld-on', '2026-05-05'); t.save(); t.press('[data-do=plandateinto]', 60); t.until(lambda: hit, 5); ok(bool(hit), f'{tag}: that save was met', [r[:2] for r in db.put])
        again = lambda: (pg.reload(wait_until='load', timeout=20000), pg.wait_for_selector('#v-plan .pld-cal h1, #v-plan .pl-row, #v-plan h1', timeout=20000), pg.wait_for_timeout(500)); shown = lambda: (lambda l: [pg.evaluate(f"async m => {{ {KEEP} const d = await import('./nextup2/plan-dates.js'); return (await d.datesBetween(m + '-01', m + '-31')).map(x => x.on); }}", m) for m in l])(('2026-04', '2026-05'))
        if closed: pg.wait_for_timeout(250); db.writes = None; again(); pg.wait_for_timeout(1200)
        elif word in ('mute', 'kept'):
            say = pg.locator('.pld-into').inner_text() if pg.locator('.pld-into').count() else ''; ok(say == 'Saving it in May…', f'{tag}: meanwhile it says that it is saving', say); t.until(lambda: t.bad() or t.text('#undo').strip(), 19); pg.wait_for_timeout(900)
        else: t.until(lambda: t.text('#undo').strip(), 6); pg.wait_for_timeout(700)
        said = ' '.join(t.text('#undo').split()) if pg.locator('#undo').count() else ''; s = shown(); ok(len(s[0] + s[1]) == 1, f'{tag}: on the page it is on one day', [s, on(), said])
        pg.evaluate("dispatchEvent(new Event('online'))"); pg.wait_for_timeout(1300); s2 = shown(); ok(len(on()) == 1 and s2[0] + s2[1] == on(), f'{tag}: and in the table, the same one', [on(), s2, [(d['day'], bool(d['removed_at'])) for d in db.days]])
        ok(bool(said) or closed and (step == 'may pick' and on() == ['2026-04-21'] and pg.locator('#pld-on').count() and pg.input_value('#pld-on') == '2026-05-05' or step.startswith('april')), f'{tag}: and the page said what happened, or its form still stands as it was', said); ok(not closed or on() == [('2026-05-05', '2026-04-21')[step == 'may pick']], f'{tag}: closed on the way, it is finished when the page is back', on()); print(f'    {step}, {how}: {on()} | {said}')
        if on() == ['2026-04-21'] and not closed: ok(not [r for r in db.rows if r['month'] == '2026-05-01' and not r['removed_at']], f'{tag}: and nothing is left behind in May', db.rows)
        again(); s3 = shown(); ok(s3 == s2, f'{tag}: the same after a reload', [s2, s3])
        for r in db.held:
            try: r.abort()
            except Exception: pass      # its page is gone
        db.let_go() if db.writes else None; t.done(tag, P.NOISE + ('timed out',))
    # and on the practice copy, which saves on the device
    b = B(p); BREAK = "async ([step, how]) => { " + KEEP + ''' let hit = 0; for (const [o, kind] of [[k.plans, 'pick'], [k.dates, 'date']]) { const save = o.save; o.save = async (r, c) => { const m = String(kind === 'pick' ? r.month : c.on || r.on).slice(0, 7);
      if (hit || step !== `${m === '2026-05' ? 'may' : c.removed_at ? 'april' : '-'} ${kind}`) return save(r, c); hit = window.__hit = 1; if (/lost|kept/.test(how)) await save(r, c); if (/closed/.test(how)) return new Promise(() => {}); throw how === 'err' ? { code: 'XX000', message: 'no answer' } : new TypeError('Failed to fetch'); }; } }'''
    for n, (step, how) in enumerate((s, h) for s in ('may pick', 'may date', 'april date', 'april pick') for h in ('err', 'away', 'lost', 'mute closed', 'kept closed')):
        size = (WIDE, PHONE)[n % 2]; pg = b.fresh(size); tag = f'half way practice {size[0]}: {step}, {how}'; on = lambda: [d['on'] for d in b.dates() if any(r['id'] == d['pick_id'] and not r['removed_at'] for r in b.rows())]
        b.pick('G1'); b.add('G1', '2026-04-21', place='Sample hall'); b.press('#v-plan .pl-row[data-id=G1] .pld-lines [data-do=plandate]', 250); pg.evaluate(BREAK, [step, how]); b.fill('2026-05-05'); b.save(); b.press('[data-do=plandateinto]', 900); said = ' '.join(b.text('#undo').split()) if pg.locator('#undo').count() else ''; ok(pg.evaluate('window.__hit') == 1, f'{tag}: that save was met')
        if 'closed' in how: pg.reload(wait_until='load'); pg.wait_for_selector('#v-plan h1'); pg.wait_for_timeout(900)
        else: ok(bool(said) and (not step.startswith('april') or said.startswith('Moved to your May plan') and said.endswith('Undo') and ('tries again by itself' in said or 'may still be in your April list' in said)), f'{tag}: the page said what happened, and once it is in May, that and Undo stay in sight', said)
        pg.evaluate("dispatchEvent(new Event('online'))"); pg.wait_for_timeout(500); a = on(); pg.reload(wait_until='load'); pg.wait_for_selector('#v-plan h1'); pg.wait_for_timeout(600); ok(len(a) == 1 and on() == a, f'{tag}: it is on one day, after a reload too', [a, on(), said]); print(f'    practice: {step}, {how}: {a} | {said}')
    b.done('half way practice', P.NOISE + ('no answer', '[object Object]', 'Object'))

@test
def live_bring(p):
    """the same on the real tracker's path: the pick is saved, then its date, once each"""
    for size in (WIDE, PHONE):
        db = Days(); t = Real(p, db, size); tag = f'live bring {size[0]}'; go = lambda d: (t.press('#v-plan [data-do=planview][data-a=cal]', 250) if not t.pg.locator('#v-plan .pld-grid').count() else None, t.press(f'#v-plan [data-do=planday][data-a="{d}"]', 250), t.press('.pld-ask [data-do=planbring]', 300))
        go('2026-04-21'); t.pick('G1', 300); t.until(lambda: len(db.live()) == 1); d = db.live(); ok(len(d) == 1 and d[0]['day'] == '2026-04-21' and d[0]['pick_id'] == db.find('G1')[0]['id'] and not db.find('G1')[0]['removed_at'], f'{tag}: the idea and its day are saved', d); t.save()
        t.press('#v-plan [data-do=planday][data-a="2026-04-22"]', 250); t.press('.pld-ask [data-do=planwrite]', 250); t.pg.keyboard.type('Talk with the paddling crew'); t.press('.pld-ask [data-do=planownday][data-a=r]', 300); t.until(lambda: len(db.live()) == 2); own = [r for r in db.rows if r['own_title']]; ok(len(own) == 1 and own[0]['own_stage'] == 'r' and [x['day'] for x in db.live() if x['pick_id'] == own[0]['id']] == ['2026-04-22'], f'{tag}: their own words too', [own, db.live()]); t.save(); t.press('#v-plan [data-do=planview][data-a=list]', 250); t.again(); ok(len(db.live()) == 2 and not t.pg.locator('#v-plan .pld-late').count(), f'{tag}: the same after a reload', db.live()); n = len(db.live())
        t.press('#v-plan [data-do=planview][data-a=cal]', 250); t.press('#v-plan [data-do=planday][data-a="2026-04-23"]', 250); t.press('.pld-ask [data-do=planwrite]', 250); t.pg.keyboard.type('Second own idea'); db.wrong = '500'; t.press('.pld-ask [data-do=planownday][data-a=g]', 1200); ok('did not go through' in t.bad() and t.pg.input_value('#pld-own') == 'Second own idea' and 'Second own idea' not in t.text('#v-plan .pld-grid'), f'{tag}: not saved: it says so, and the words are in the box again', [t.bad(), t.text('#v-plan')[:300]])
        db.wrong = None; t.press('.pld-ask [data-do=planownday][data-a=g]', 600); t.until(lambda: len(db.live()) == n + 1); ok(len(db.live()) == n + 1 and len([r for r in db.rows if r['own_title'] == 'Second own idea' and not r['removed_at']]) == 1, f'{tag}: pressed again, it is there once', db.live()); t.done(tag, P.NOISE)

@test
def widths(p):
    b = B(p); b.fresh(); b.pick('G1'); b.pick('G2'); b.add('G1', '2026-04-11', '09:00', '12:00', 'A library with a very long name that goes on and on and on, down by the harbor, upstairs'); b.open_form('G2')
    for size in (WIDE, (1024, 768), (768, 1024), PHONE, (360, 640)):
        pg = b.carried(size); tag = f'widths {size[0]}'
        ok(b.form() == 1, f'{tag}: the open form is there')
        for view in ('list', 'form in the calendar', 'calendar'):
            if view == 'form in the calendar': b.cal()
            if view == 'calendar': b.press('[data-do=plandatecancel]', 200)
            wide = pg.evaluate(P.WIDER) + pg.evaluate("() => [...document.querySelectorAll('#v-plan .pld-form, #v-plan .pld-grid, #v-plan .pld-cal')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => [e.className, e.scrollWidth, e.clientWidth])"); ok(not wide, f'{tag} {view}: no sideways scroll', wide)
            if not b.wide:
                small = pg.evaluate(P.SMALL); ok(not small, f'{tag} {view}: everything is a thumb high', small)
        b.lst(); b.open_form('G2')
    b.done('widths')

@test
def read_it(p):
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.fresh(size); tag = f'read {size[0]}'; pg.context.grant_permissions(['clipboard-read', 'clipboard-write'])
        for i in ('G1', 'G2', 'G3', 'G4', 'G5', 'G6'): b.pick(i, 60)
        b.add('G1', '2026-04-11', '09:00', '12:00', 'Kapolei Library'); b.add('G1', '2026-04-18')
        ok(pg.locator('#pl-paper li em').all_inner_texts() == [SATLINE, 'Sat, April 18'], f'{tag}: the paper has the dates', pg.locator('#pl-paper li em').all_inner_texts())
        pdf = pg.pdf(format='Letter', print_background=True); ok(len(re.findall(rb'/Type\s*/Page\b', pdf)) == 1, f'{tag}: still one page')
        b.press('#v-plan [data-do=plansee]:visible', 600); said = pg.locator('#leaf .pld-said').all_inner_texts(); ok(said == [SATLINE, 'Sat, April 18'], f'{tag}: the panel has them in the same words', said)
        b.press('#leaf [data-do=plancopy]', 300); text = pg.evaluate('navigator.clipboard.readText()'); ok(f'    {SATLINE}\n    Sat, April 18' in text, f'{tag}: the copied text has them', text)
    b.done('read it')

@test
def admin(p):
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.fresh(size, 'NT'); tag = f'admin {size[0]}'; ok(not pg.locator('#v-plan .pld-said, #v-plan .pld-lines').count(), f'{tag}: nothing of theirs is in the admin’s own plan'); b.press('#v-plan [data-do=readplans]', 700)
        names = pg.locator('#leaf .p-row b.p-name').all_inner_texts(); found = []
        for i in (0, 1, 4):
            b.press(f'#leaf .p-row >> nth={i}', 500); days = pg.locator('#leaf .pld-said').all_inner_texts(); paper = pg.locator('#pl-read li em').all_inner_texts(); found.append(days)
            ok(days and days == paper and all(re.match(r'(Mon|Tue|Wed|Thu|Fri|Sat|Sun), April \d+', d) for d in days), f'{tag}: {names[i]}: dates to read, on the screen and on paper', [days, paper])
            ok(not pg.locator('#leaf [data-do^=plandate], #leaf input').count(), f'{tag}: {names[i]}: read only'); b.press('#leaf [data-do=back]', 500)
        ok(any(d.startswith('Sat, ') for l in found for d in l), f'{tag}: one is on a Saturday', found)
    pg = b.fresh(WIDE, 'CC'); b.pick('G1'); b.cal(); ok(not pg.locator('#v-plan .pld-e').count(), 'admin: a coordinator does not see the made-up dates of others'); b.done('admin')

@test
def range_(p):
    """what another page asks for: the dates from one day to another, without My Plan having been opened"""
    b = B(p); b.fresh(); b.pick('G1'); b.stage(1); b.pick('R1'); b.add('R1', '2026-04-12'); b.stage(0); b.add('G1', '2026-04-11', '09:00', '12:00', 'Kapolei Library'); b.add('G1', '2026-04-30'); b.pick('G1')
    ASK = "async ([a, z]) => (await import(new URL('nextup2/plan-dates.js', location.href).href)).datesBetween(a, z)"
    b.carried(WIDE, '#next-up', wait=False); got = b.pg.evaluate(ASK, ['2026-04-01', '2026-04-30']); ok([(d['on'], d['title'], d['stage']) for d in got] == [('2026-04-12', 'Host a potluck', 'r')] and set(got[0]) == {'id', 'on', 'from', 'to', 'place', 'title', 'stage'}, 'range: only dates of picks that are still picked', got)
    ok(b.pg.evaluate(ASK, ['2026-04-13', '2026-04-30']) == [], 'range: only inside the days asked for'); b.done('range')

MINE = "l => l.map(x => x.innerText.replace(/\\s+/g, ' ').trim())"
@test
def week(p):
    """Week shows your own dates beside the hearings: weekdays in the five days, Saturday and Sunday under them, under Yours and under Everyone"""
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.fresh(size); tag = f'week {size[0]}'; b.press('#v-plan [data-do=planmonth][data-a="-1"]', 250); M = '2026-03-01'
        b.pick('G1'); b.add('G1', '2026-03-18', '14:00', '15:30', 'Kapolei Library'); b.add('G1', '2026-03-21', '09:00', '12:00', 'A made-up fair'); b.stage(1); b.pick('R1'); b.add('R1', '2026-03-17')
        pg.evaluate("window.__nextup.APP.to('#week?who=me')"); pg.wait_for_timeout(500)      # whoever has no bills opens on Everyone
        cards = lambda s='': pg.eval_on_selector_all(f'#v-week {s} .wk-mine', MINE)
        ok(sorted(cards('.wk-day')) == ['2:00 PM Speak at a library book club Until 3:30 PM Kapolei Library From My Plan', 'Any time Host a potluck From My Plan'], f'{tag}: two weekday dates on their days', cards('.wk-day'))
        heads = pg.eval_on_selector_all('#v-week .wk-day', "l => l.filter(x => x.querySelector('.wk-mine')).map(x => x.querySelector('h2').textContent)"); ok(heads == ['Tue 17', 'Wed 18'], f'{tag}: on the right days', heads)
        ok(pg.eval_on_selector_all('#v-week .wk-end section', MINE) == ['Sat 21 9:00 AM Speak at a library book club Until noon A made-up fair From My Plan'], f'{tag}: the Saturday stands under the week', pg.eval_on_selector_all('#v-week .wk-end section', MINE))
        ok(pg.evaluate("(e => e.scrollWidth <= e.clientWidth)(document.querySelector('#v-week .li-main')) && document.documentElement.scrollWidth <= innerWidth"), f'{tag}: no sideways scroll'); ok(pg.evaluate("[...document.querySelectorAll('#v-week .wk-mine')].every(x => x.offsetHeight >= 44 && x.scrollWidth <= x.clientWidth)"), f'{tag}: cards are tall enough to press, and nothing is cut off')
        b.press('#v-week .li-who [data-a=all]', 400); every = cards(); ok(len(every) == 3 and all(c.endswith('From My Plan. Only you see it here') for c in every) and pg.locator('#v-week .wk-hear').count() > 0, f'{tag}: under Everyone they stand beside the hearings, and it says who sees them', every); b.press('#v-week .li-who [data-a=me]', 400); ok(len(cards()) == 3, f'{tag}: and back under Yours', cards())
        b.press('#v-week .wk-end .wk-mine', 700); ok(pg.locator('#v-plan .pld-form').count() == 1 and b.vals() == ['2026-03-21', '09:00', '12:00', 'A made-up fair'] and b.text('#v-plan h1') == 'March calendar', f'{tag}: a press opens that date in the calendar', [b.text('#v-plan h1'), b.form() and b.vals()])
        b.fill('2026-03-20'); b.save(); pg.evaluate("window.__nextup.APP.go('week')"); pg.wait_for_timeout(500); ok(not pg.locator('#v-week .wk-end').count() and len(cards('.wk-day')) == 3, f'{tag}: moved to Friday, it moves here too', cards())
        pg.evaluate("window.__nextup.APP.go('plan')"); pg.wait_for_timeout(300); b.lst(); b.stage(0); b.pick('G1'); pg.evaluate("window.__nextup.APP.go('week')"); pg.wait_for_timeout(500); ok([c.split(' From')[0] for c in cards()] == ['Any time Host a potluck'], f'{tag}: a pick taken out takes its dates along', cards())
        b.carried(size, '#week', wait=False); pg = b.pg; pg.wait_for_timeout(900); ok(len(pg.eval_on_selector_all('#v-week .wk-mine', MINE)) == 1, f'{tag}: they are there when Week is the first page opened', pg.eval_on_selector_all('#v-week .wk-mine', MINE))
        b.press('#v-week .wk-mine', 1200); ok(b.text('#v-plan h1') == 'March calendar' and pg.locator('#v-plan .pld-form').count() == 1, f'{tag}: and a press opens My Plan for the first time on that date', b.text('#v-plan h1'))
    b.done('week')

@test
def week_far(p):
    """dates in a week further on, and a week with nothing but a weekend"""
    b = B(p); pg = b.fresh(); b.pick('G1'); b.add('G1', '2026-04-11', '09:00', '12:00'); b.add('G1', '2026-04-26', '', ''); pg.evaluate("window.__nextup.APP.to('#week?who=me')"); pg.wait_for_timeout(400)
    seen = {}
    for i in range(6):
        seen[b.text('#v-week .wk-span')] = pg.eval_on_selector_all('#v-week .wk-end section', MINE)
        if i < 5: b.press('#v-week .wk-arrow[data-a="+"]', 350)
    while b.text('#v-week .wk-span') != '20 to 26 April': b.press('#v-week .wk-arrow[data-a="-"]', 350)
    for who, say in (('me', 'You lead or follow no bills yet'), ('all', 'Nothing is posted yet')): b.press(f'#v-week .li-who [data-a={who}]', 400); t = b.text('#v-week .wk'); ok('Sun 26' in t and 'Nothing due yet' not in t and (say in t or pg.locator('#v-week .wk-day .wk-hear').count()), f'week far: {who}: no "Nothing due yet" over a date of their own', t)
    got = {k: v for k, v in seen.items() if v}; ok(got == {'6 to 11 April': ['Sat 11 9:00 AM Speak at a library book club Until noon From My Plan'], '20 to 26 April': ['Sun 26 Any time Speak at a library book club From My Plan']}, 'week far: each weekend under its own week', seen)
    b.done('week far')

@test
def week_weekend(p):
    """at the weekend itself, what is left of it comes first, above the week that begins on Monday"""
    b = B(p); pg = b.fresh(); b.press('#v-plan [data-do=planmonth][data-a="-1"]', 250); b.pick('G1'); b.add('G1', '2026-03-21', '09:00', '12:00'); b.add('G1', '2026-03-22', '13:00')
    r = pg.evaluate("""async () => { const t = await import(new URL('nextup2/time.js', location.href).href), real = Date.now, out = [], look = async () => { t.dawn(); window.__nextup.APP.go('ahead'); window.__nextup.APP.go('week'); await new Promise(r => setTimeout(r, 120)); const f = document.querySelector('#v-week .wk-first'); out.push(f ? f.innerText.replace(/\\s+/g, ' ').trim() : ''); };
      const at = s => { const ms = Date.parse(s); Date.now = () => ms; }; try { for (const s of ['2026-03-20T10:00:00-10:00', '2026-03-21T10:00:00-10:00', '2026-03-22T10:00:00-10:00']) { at(s); await look(); } } finally { Date.now = real; t.dawn(); } return out; }""")
    r = [x.replace('. Only you see it here', '') for x in r]      # said under Everyone
    ok(r == ['', 'Sat 21 Today 9:00 AM Speak at a library book club Until noon From My Plan Sun 22 1:00 PM Speak at a library book club From My Plan', 'Sun 22 Today 1:00 PM Speak at a library book club From My Plan'], 'week weekend: Friday nothing on top, Saturday both, Sunday only itself', r)
    b.done('week weekend')

@test
def real(p):
    """the real tracker: somebody with no plan sees none of it and no date is asked for, admin or not; somebody with a plan has dates and the calendar, and nothing of what is still off (the people they sign up)"""
    for size in (WIDE, PHONE):
        for admin in (True, False):
            db = P.Tables(marked=False, admin=admin); t = P.Live(p, db, size); pg = t.pg; tag = f'real {size[0]} no plan{" admin" if admin else ""}'
            for v in ('week', 'plan', 'nextup'): pg.evaluate(f"window.__nextup.APP.go('{v}')"); pg.wait_for_timeout(400); ok(not pg.locator('.wk-mine, .wk-end, .pld-switch, [data-do=plandate], [data-do=planview]').count(), f'{tag}: nothing of it on {v}')
            r = [x['path'] for x in t.rec.reads if '/plan_' in x['path']]; ok(t.rec.reads and not r, f'{tag}: no plan and no date is asked for', r); t.done(tag)
        db = Days(picks=[dict(idea='G3', amount='two')]); asked = []; t = Real(p, db, size); pg = t.pg; tag = f'real {size[0]}'; pg.on('request', lambda r: asked.append(r.url)); t.again()
        ok(t.pg.locator('#v-plan [data-do=planview]').count() and 'Add a date' in t.text('#v-plan'), f'{tag}: Add a date, and the switch to the calendar')
        ok(not pg.locator('#v-plan [data-do=planview][data-a=people], #v-plan [data-do=signadd]').count() and 'People' not in t.text('#v-plan .pld-switch') and not [u for u in asked if re.search(r'/rest/v1/[a-z_]*sign_?up', u)], f'{tag}: no list of people, and none is asked for', t.text('#v-plan .pld-switch')); t.done(tag)

# ---------- the real tracker's path, on a stand-in for the table ----------
import json, uuid, datetime
from urllib.parse import urlparse, parse_qs
MAY_ADD, MAY_CHANGE = {'id', 'pick_id', 'advocate_id', 'month', 'day', 'starts', 'ends', 'place', 'removed_at'}, {'pick_id', 'day', 'starts', 'ends', 'place', 'removed_at'}
class Days(P.Tables):
    """plan_dates as migration 223 has it (backend repo): which column may be written, whose date it is, and that it is on that person's pick, inside its month. put: every write that arrived.
    odd: a word for the next writes, one each: 'lost' (saved, but the answer never came), 'away' (it never arrived), 'out' (the sign-in ran out), 'err' (the server failed), 'mute' (it never arrived, and nothing ever says so), 'kept' (saved, and nothing ever says so), 'wait' (saved, and the answer comes when the test calls it: slow). blind: reading does not work either"""
    def __init__(self, days=(), **k): super().__init__(**k); self.first, self.put, self.odd, self.blind, self.ahead, self.swap, self.held, self.slow = list(days), [], [], False, 0, [], [], []
    def setup(self, rec): super().setup(rec); rec.data['plan_dates'] = self.days = [self.day(**d) for d in self.first]
    def now(self, more=0): return datetime.datetime.utcfromtimestamp(time.time() + self.ahead + more).isoformat() + '+00:00'      # by the page's clock, which stands in March
    def day(self, idea, on, starts=None, ends=None, place='', who=None, **k):
        p = next(r for r in self.rows if r['idea_id'] == idea and r['month'] == on[:7] + '-01' and r['advocate_id'] == (who or self.me)); return {'id': str(uuid.uuid4()), 'pick_id': p['id'], 'advocate_id': p['advocate_id'], 'month': p['month'], 'day': on, 'starts': starts, 'ends': ends, 'place': place, 'removed_at': None, 'created_at': '2026-03-01T00:00:00+00:00', 'updated_at': '2026-03-01T00:00:00+00:00', **k}
    def before(self, pg):
        super().before(pg)
        def on(route):
            r = route.fetch(); s = r.text()
            for a, b in self.swap: assert a in s, a; s = s.replace(a, b)
            route.fulfill(response=r, body=s)
        pg.route('**/nextup2/can.js', on); pg.route('**/rest/v1/plan_dates*', self.dated)
    def dated(self, route):
        q = route.request
        if q.method in ('GET', 'HEAD', 'OPTIONS'): return route.abort('connectionreset') if self.blind and q.method == 'GET' else route.fallback()
        def say(st, x): return route.fulfill(status=st, headers={**P.CORS, 'content-type': 'application/json'}, body=json.dumps(x))
        def no(st, code, m): return say(st, {'code': code, 'message': m, 'details': None, 'hint': None})
        odd = self.odd.pop(0) if self.odd else None
        if odd == 'away': return route.abort('connectionreset')
        if odd == 'mute': return self.held.append(route)
        if odd == 'err': return no(500, 'XX000', 'no answer')
        if odd == 'out': return no(401, '42501', 'permission denied for table plan_dates')      # the sign-in ran out: the tracker takes them for nobody
        b, f = json.loads(q.post_data), {k: v[0][3:] for k, v in parse_qs(urlparse(q.url).query).items() if k != 'select'}; self.put.append((q.method, b, f)); now = self.now()
        if set(b) - (MAY_ADD if q.method == 'POST' else MAY_CHANGE): return no(403, '42501', 'permission denied for table plan_dates')
        if q.method == 'POST':
            if not self.marked or b['advocate_id'] != self.me: return no(403, '42501', 'new row violates row-level security policy for table "plan_dates"')
            if any(d['id'] == b['id'] for d in self.days): return no(409, '23505', 'duplicate key value violates unique constraint')
            d = {'starts': None, 'ends': None, 'place': '', 'removed_at': None, 'created_at': now, 'updated_at': now, **b}
        else:
            l = [d for d in self.days if self.marked and d['advocate_id'] == self.me and all(str(d[k]) == v for k, v in f.items())]
            if len(l) != 1: return no(406, 'PGRST116', 'JSON object requested, multiple (or no) rows returned')
            d = {**l[0], **b, 'updated_at': now}
        if not any((r['id'], r['advocate_id'], r['month']) == (d['pick_id'], d['advocate_id'], d['month']) for r in self.rows): return no(409, '23503', 'insert or update on table "plan_dates" violates foreign key constraint')
        if d['day'][:7] != d['month'][:7] or d['ends'] and not (d['starts'] and d['ends'] > d['starts']): return no(400, '23514', 'new row violates check constraint')
        for k in ('starts', 'ends'): d[k] = d[k] and (d[k] + ':00')[:8]      # as Postgres gives a time back
        if q.method == 'POST': self.days.append(d)
        else: l[0].update(d)
        if odd == 'kept': return self.held.append(route)
        back = {k: v for k, v in d.items() if k not in ('advocate_id', 'month', 'updated_at')}; code = 201 if q.method == 'POST' else 200
        if odd == 'wait': return self.slow.append(lambda: say(code, back))
        return route.abort('connectionreset') if odd == 'lost' else say(code, back)
    def live(self): return [d for d in self.days if not d['removed_at'] and d['advocate_id'] == self.me]
class Real(P.Live):
    def __init__(self, p, db, *a, **k): super().__init__(p, db, *a, **k); db.ahead = self.pg.evaluate('Date.now()') / 1000 - time.time()
    def lines(self): return [' '.join(x.split()) for x in self.pg.locator('#v-plan .pld-lines button').all_inner_texts()]
    def add(self, idea, on, f='', t='', place='', wait=500):
        r = next(r for r in self.db.rows if r['idea_id'] == idea and r['month'] == on[:7] + '-01'); self.opens(ADD(r['id'])); self.fill(on, f, t, place); self.press('#v-plan [data-do=plandatesave]', wait)
    def fill(self, *v): [self.pg.fill(f'#pld-{k}', x) for k, x in zip(('on', 'from', 'to', 'place'), v)]
    def vals(self): return [self.pg.input_value(f'#pld-{k}') for k in ('on', 'from', 'to', 'place')] if self.pg.locator('#pld-on').count() else None
    def opens(self, s):
        """a press that opens a date's form. On GitHub one such press opened none (31 December, never seen here; most likely the page was drawn anew just under the pointer): whoever sees no form presses once more, and so does this, and says so. Never while one stands open: that would close it"""
        self.press(s, 200)
        if self.pg.locator('#pld-on').count(): return
        try: self.pg.wait_for_selector('#pld-on', timeout=2000)
        except Exception: print('    the form did not open, pressed again:', s); self.press(s, 200)
    def first(self): self.opens('#v-plan .pld-lines button')
    def form(self): return self.pg.locator('#v-plan .pld-form').count()
    def save(self, wait=500): self.press('#v-plan [data-do=plandatesave]', wait)
TYPED = ['2026-04-11', '09:00', '12:00', 'A made-up library']; TOLD = 'Sat, April 11, 9 AM to noon, A made-up library'

@test
def live(p):
    """a date is one row in the table: added, changed, removed and brought back, there after a reload, on the calendar and in Week"""
    other = str(uuid.uuid4())
    for size in (WIDE, PHONE):
        db = Days(picks=[dict(idea='G1'), dict(idea='G3'), dict(idea='G2', who=other)], days=[dict(idea='G3', on='2026-04-08', starts='17:30:00', place='A sample hall'), dict(idea='G2', on='2026-04-09', who=other, place='somebody else’s')]); t = Real(p, db, size); pg = t.pg; tag = f'live {size[0]}'; asked = []; pg.on('request', lambda r: asked.append(r.url))
        ok(t.lines() == ['Wed, April 8, 5:30 PM, A sample hall'], f'{tag}: a date from the table reads as on the practice copy, and only their own', t.lines()); ok(all(x['query'].get('advocate_id') == f'eq.{db.me}' for x in t.rec.reads if x['path'].endswith('/plan_dates')), f'{tag}: only their own are asked for')
        t.add('G1', *TYPED); g = db.find('G1')[0]; w = db.put; ok(len(w) == 1 and w[0][0] == 'POST' and {k: v for k, v in w[0][1].items() if k != 'id'} == {'advocate_id': db.me, 'pick_id': g['id'], 'month': '2026-04-01', 'day': '2026-04-11', 'starts': '09:00', 'ends': '12:00', 'place': 'A made-up library', 'removed_at': None} and t.lines()[0] == TOLD and not t.bad(), f'{tag}: a date is one new row on its pick', [w, t.lines(), t.bad()])
        t.first(); ok(t.vals() == TYPED, f'{tag}: its form has it as it was typed', t.vals()); t.fill('2026-04-12', '', '', ''); t.save(); ok(w[-1][0] == 'PATCH' and w[-1][1] == {'day': '2026-04-12', 'starts': None, 'ends': None, 'place': ''} and w[-1][2] == {'id': w[0][1]['id'], 'advocate_id': db.me} and t.lines()[0] == 'Sun, April 12', f'{tag}: changed, the same row, and no hours is nothing and not an empty time', [w[-1], t.lines()])
        t.first(); t.press('#v-plan [data-do=plandateremove]', 500); ok(set(w[-1][1]) == {'removed_at'} and len(db.live()) == 1 and len(t.lines()) == 1, f'{tag}: removed, the row stays, marked', w[-1]); t.press('#undo [data-do=undo]', 900); ok(w[-1][1] == {'removed_at': None} and len(db.live()) == 2 and 'Sun, April 12' in t.lines(), f'{tag}: Undo', [w[-1], t.lines()])
        t.again(); ok(sorted(t.lines()) == ['Sun, April 12', 'Wed, April 8, 5:30 PM, A sample hall'], f'{tag}: there after a reload', t.lines()); sw = pg.locator('#v-plan .pld-switch button').all_inner_texts(); ok(sw == ['List', 'Calendar'] and not [u for u in asked if 'plan-sample' in u or 'signups?' in u or '/rest/v1/plan_signups' in u], f'{tag}: a calendar beside the list, and no people yet', sw)
        t.press('#v-plan [data-do=planview][data-a=cal]', 300); s = t.text('#v-plan'); ok('Made-up idea g1' in s and 'April calendar' in s, f'{tag}: both are on the calendar', s[:300]); ok(not pg.evaluate(P.WIDER), f'{tag}: nothing past the edge'); pg.evaluate("window.__nextup.APP.go('week')"); pg.wait_for_timeout(900); ok('undefined' not in t.text('#v-week') and not t.bad(), f'{tag}: Week opens beside it', t.text('#v-week')[:200])
        ok(next(d for d in db.days if d['advocate_id'] == other)['place'] == 'somebody else’s' and all(x[1].get('advocate_id', db.me) == db.me for x in w), f'{tag}: nothing of anybody else’s was written'); t.done(tag)

@test
def live_trouble(p):
    """a lost connection never loses a date and never makes it twice: what is not saved yet stays in the plan, says so, and is sent again"""
    db = Days(picks=[dict(idea='G1'), dict(idea='G3')]); t = Real(p, db); allow = ('ERR_CONNECTION_RESET', 'ERR_INTERNET_DISCONNECTED', 'ERR_FAILED', 'Failed to fetch', 'permission denied', 'row-level security', '500', '409', '403')
    late = lambda: t.pg.locator('#v-plan .pld-late').count(); on = lambda day: [d for d in db.live() if d['day'] == day]
    db.odd = ['lost']; t.add('G1', *TYPED, wait=300); t.until(lambda: not late()); ok(len(db.live()) == 1 and t.lines() == [TOLD] and not late(), 'live trouble: saved, and the answer lost: it is there once', [t.lines(), len(db.live())])
    db.odd = ['away', 'away']; t.add('G3', '2026-04-18', '13:00', '', 'Another made-up hall', wait=300); t.until(lambda: not db.odd); t.pg.wait_for_timeout(800); ok(len(db.live()) == 1 and len(t.lines()) == 2 and late() == 1 and t.bad() and 'not saved yet' in t.pg.locator('#v-plan .pld-lines button', has_text='Another').get_attribute('aria-label'), 'live trouble: never arrived, twice: it stays in the plan, and says that it is not saved yet', [t.lines(), late(), t.bad()])
    t.again(); t.until(lambda: len(db.live()) == 2 and not late()); ok(len(on('2026-04-18')) == 1 and len(t.lines()) == 2 and not late(), 'live trouble: after a reload it is sent again, and saved once', [t.lines(), late()])
    db.odd, db.blind = ['lost', 'lost'], True; t.add('G1', '2026-04-25', '', '', 'A third place', wait=300); t.until(lambda: not db.odd or late()); db.odd = []; t.opens('#v-plan .pld-lines button:has-text("third")'); t.fill('2026-04-25', '', '', 'A third place to go'); db.blind = False; t.save(900); t.until(lambda: not late()); ok([d['place'] for d in on('2026-04-25')] == ['A third place to go'] and len(t.lines()) == 3, 'live trouble: saved with its answer lost, and then changed: one date, with the newer words', [t.lines(), db.live()])
    # two quick changes, the first one lost: what is there in the end is the second
    db.odd = ['away']; t.first(); t.fill('2026-04-12', '10:00', '', 'Moved'); t.save(0); t.first(); t.fill('2026-04-13', '11:00', '', 'Moved twice'); t.save(900); t.until(lambda: not late()); ok('Mon, April 13, 11 AM, Moved twice' in t.lines() and len(on('2026-04-13')) == 1 and len(db.live()) == 3 and not late(), 'live trouble: two quick changes, the first one lost: the second stands, here and there', [t.lines(), db.live()])
    db.odd = ['away', 'away']; n = len(t.lines()); t.first(); t.press('#v-plan [data-do=plandateremove]', 300); t.until(lambda: not db.odd); ok(len(t.lines()) == n - 1 and len(db.live()) == n, 'live trouble: a removal that never arrived: it is out of the plan here', t.lines()); t.again(); t.until(lambda: len(db.live()) == n - 1); ok(len(db.live()) == n - 1 and len(t.lines()) == n - 1, 'live trouble: and once it can be sent, there too', [t.lines(), len(db.live())])
    # closed before the answer: nothing was said yet, and nothing is lost
    held = []; keep = lambda r: held.append(r) if r.request.method == 'POST' else r.fallback(); t.pg.route('**/rest/v1/plan_dates*', keep); t.add('G3', '2026-04-27', '', '', 'Closed at once', wait=100); t.pg.unroute('**/rest/v1/plan_dates*', keep); t.again(); t.until(lambda: on('2026-04-27')); ok(len(on('2026-04-27')) == 1 and any('Closed at once' in x for x in t.lines()), 'live trouble: the page is closed before the answer comes: the date is there when it opens again', [t.lines(), len(held)])
    n = len(t.lines()); t.pg.context.set_offline(True); t.add('G3', '2026-04-29', '', '', 'Offline', wait=400); ok(t.vals() == ['2026-04-29', '', '', 'Offline'] and len(t.lines()) == n, 'live trouble: with no connection nothing is sent, and the box stays open with the words', [t.vals(), t.lines()]); t.pg.context.set_offline(False); t.save(900); ok(len(on('2026-04-29')) == 1 and len(t.lines()) == n + 1, 'live trouble: and with it back, Save saves', t.lines())
    # refused for good: it does not stay as if it might still be saved
    db.marked = False; t.add('G3', '2026-04-30', '', '', 'Refused', wait=900); ok(not on('2026-04-30') and not any('Refused' in x for x in t.lines()) and 'does not let you' in t.bad(), 'live trouble: what the tracker refuses is not in the plan, and the page says why', [t.lines(), t.bad()]); db.marked = True
    # not saved yet, and refused when it is sent again: it goes, and the page says so
    db.odd = ['away', 'away']; t.add('G3', '2026-04-28', '', '', 'Refused later', wait=300); t.until(lambda: late()); db.odd = []; db.marked = False; t.pg.evaluate("dispatchEvent(new Event('online'))"); t.until(lambda: not late()); ok(not on('2026-04-28') and not any('Refused later' in x for x in t.lines()) and 'does not let you' in t.bad(), 'live trouble: refused when it is sent again: out of the plan, and the page says why', [t.lines(), t.bad()]); db.marked = True
    # signing out asks first while a date is not saved
    db.odd = ['away', 'away']; t.add('G3', '2026-04-28', '', '', 'Before signing out', wait=300); t.until(lambda: late()); un = lambda: t.pg.evaluate("import('./nextup2/keep.js').then(k => k.unsent())"); ok(un() is True, 'live trouble: a date that is not saved yet counts as unsaved when signing out'); db.odd = []; t.pg.evaluate("dispatchEvent(new Event('online'))"); t.until(lambda: not late()); ok(un() is False and len(on('2026-04-28')) == 1, 'live trouble: and once it is saved, it does not', [len(on('2026-04-28')), t.pg.evaluate("import('./nextup2/keep.js').then(k => JSON.stringify([k.waiting.all(), k.mine().typed]))")]); n = len(t.lines()) - 1
    db.blind = True; t.pg.reload(wait_until='load'); t.until(lambda: 'could not be read' in t.text('#v-plan'), 20); ok(t.pg.locator('#v-plan .pl-row').count() >= 6 and t.on('G1') and 'Your dates could not be read just now.' in t.text('#v-plan'), 'live trouble: when the dates cannot be read, the plan can, and it says so', t.text('#v-plan')[:200]); db.blind = False; t.press('#v-plan [data-do=planagain]', 900); t.until(lambda: len(t.lines()) == n + 1); ok(len(t.lines()) == n + 1 and 'could not be read' not in t.text('#v-plan'), 'live trouble: Try again brings them', t.lines())
    t.done('live trouble', allow)

@test
def live_pressed(p):
    """an idea chosen for a pressed day, and a date left for another one: each is saved once, "Saved" is said only when it is so, and nothing is lost without a connection"""
    allow = ('ERR_CONNECTION_RESET', 'ERR_INTERNET_DISCONNECTED', 'ERR_FAILED', 'Failed to fetch', 'permission denied', 'row-level security', '403')
    for size in (WIDE, PHONE):
        db = Days(picks=[dict(idea='G1'), dict(idea='G3')]); t = Real(p, db, size); pg, w, tag = t.pg, db.put, f'live pressed {size[0]}'; t.press('#v-plan [data-do=planview][data-a=cal]', 300)
        day = lambda d, wait=300: t.press(f'#v-plan [data-do=planday][data-a="{d}"]', wait); choose = lambda i, wait=500: t.press(f'#v-plan .pld-choose [data-a="{db.find(i)[0]["id"]}"]', wait); said = lambda: ' '.join(pg.locator('#undo').inner_text().split()); on = lambda d: [x for x in db.live() if x['day'] == d]; ask = lambda: pg.locator('#v-plan .pld-ask').count()
        day('2026-04-11'); choose('G1'); ok(len(w) == 1 and w[0][0] == 'POST' and w[0][1]['day'] == '2026-04-11' and w[0][1]['starts'] is None and len(on('2026-04-11')) == 1 and 'on your calendar for Saturday, April 11' in t.text('.pld-is') and 'Not saved' not in t.text('.pld-is'), f'{tag}: chosen, it is one new row at once', [w, t.text('.pld-form')])
        pg.fill('#pld-from', '09:00'); pg.fill('#pld-place', 'A sample pier'); held = []; hold = lambda r: held.append(r) if r.request.method == 'PATCH' else r.fallback(); pg.route('**/rest/v1/plan_dates*', hold); day('2026-04-21', 700)
        ok(len(held) == 1 and 'Saved' not in said() and ask() == 1, f'{tag}: another day pressed: what was typed is on its way, and "Saved" is not said yet', [len(held), said()]); pg.unroute('**/rest/v1/plan_dates*', hold); held[0].fallback(); t.until(lambda: 'Saved' in said())
        ok('Saved: Made-up idea g1, Sat, April 11, 9 AM, A sample pier' in said() and [(x['starts'], x['place']) for x in on('2026-04-11')] == [('09:00:00', 'A sample pier')] and len(w) == 2, f'{tag}: and is said once it is', [said(), db.live()])
        # never arrived: it stays on the day, the line says so, and it goes again
        db.odd = ['away', 'away']; choose('G3', 300); t.until(lambda: not db.odd); pg.wait_for_timeout(600); ok(not on('2026-04-21') and 'Not saved yet' in t.text('.pld-is') and t.bad(), f'{tag}: chosen, and it never arrived: the line says that it is not saved yet', [t.text('.pld-form'), t.bad()])
        # the answer takes a moment, as on a slow phone: until then the event is "not saved yet", and the page takes that away by itself when it comes. It stood there until something else was pressed (26 December)
        notyet = lambda: pg.locator('#v-plan .pld-e[aria-label*="not saved yet"], #v-plan .pld-late').count(); n = len(w); db.odd = ['wait']; pg.fill('#pld-place', 'A sample dock'); t.save(700); t.until(lambda: db.slow); before = notyet(); db.slow.pop()(); t.until(lambda: not notyet())
        ok([x['place'] for x in on('2026-04-21')] == ['A sample dock'] and len(w) == n + 1, f'{tag}: Save sends all of it, once', [db.live(), w[n:]]); ok(before and not notyet(), f'{tag}: "not saved yet" until the answer is there, and not after it', [before, notyet()]); ok(pg.evaluate("document.activeElement?.matches('.pld-e')"), f'{tag}: and the keyboard is still on that event', pg.evaluate("document.activeElement?.outerHTML.slice(0, 90)"))
        # no connection: nothing is begun that cannot be saved, and what is typed stays
        n = len(w); day('2026-04-28'); pg.context.set_offline(True); choose('G1'); ok(ask() == 1 and not t.form() and len(w) == n and t.bad(), f'{tag}: with no connection nothing is put on the day, and the question stays', [ask(), t.form(), t.bad()]); pg.context.set_offline(False); choose('G1'); ok(len(on('2026-04-28')) == 1, f'{tag}: with it back, it is', db.live())
        pg.fill('#pld-place', 'Typed on a boat'); pg.context.set_offline(True); day('2026-04-07'); ok(t.vals()[3] == 'Typed on a boat' and not ask() and t.bad(), f'{tag}: leaving for another day with no connection: the words stay in their box', [t.vals(), ask()]); pg.context.set_offline(False); day('2026-04-07', 700); t.until(lambda: on('2026-04-28')[0]['place']); ok(on('2026-04-28')[0]['place'] == 'Typed on a boat' and ask() == 1, f'{tag}: and are saved once it is back', db.live())
        db.marked = False; choose('G3', 900); ok(not on('2026-04-07') and not t.form() and 'does not let you' in t.bad() and 'undefined' not in t.text('#v-plan'), f'{tag}: what the tracker refuses is not on the calendar, and the page says why', [t.bad(), t.form()]); db.marked = True
        pg.reload(wait_until='load', timeout=20000); pg.wait_for_selector('#v-plan .pld-e', timeout=20000); pg.wait_for_timeout(300); ok(sorted(x['day'] for x in db.live()) == ['2026-04-11', '2026-04-21', '2026-04-28'] and pg.locator('#v-plan .pld-e').count() == 3, f'{tag}: after a reload the three are there, once each', [db.live(), pg.locator('#v-plan .pld-e').count()]); t.done(tag, allow)

@test
def live_order(p):
    """a date waits for the pick it is on; an idea of one's own that is worded anew keeps its dates; a pick made first on another device has them too"""
    allow = ('ERR_CONNECTION_RESET', 'ERR_FAILED', 'Failed to fetch', 'no answer', '500', '409'); db = Days(picks=[dict(idea='G3')]); t = Real(p, db); db.writes = []; t.pick('G1', 200); pid = db.find('G1')[0]['id']; t.press(ADD(pid), 200); t.fill(*TYPED); t.save(500)
    ok(not db.put and t.lines() == [TOLD], 'live order: the pick is still on its way, so the date has not been sent yet, and it shows', [db.put, t.lines()]); db.let_go(); t.until(lambda: db.put); ok(len(db.live()) == 1 and db.live()[0]['pick_id'] == pid and not t.bad(), 'live order: once the pick is there, the date follows', [db.live(), t.bad()])
    db.wrong = '500'; t.pg.locator('#v-plan [data-do=planpick][data-a="G2"]').click(); t.pg.wait_for_timeout(700); ok(not t.on('G2') and len(db.live()) == 1, 'live order: a pick that could not be saved has no date', t.lines())
    # another device picked it first: the row there has another id, and the date goes to that one
    db.rows.append(db.row('G4')); there = db.find('G4')[0]['id']; t.pick('G4', 700); i = t.pg.locator('#v-plan [data-do=plandate]:not([data-b])').evaluate_all("(l) => l.map(x => x.dataset.a)"); ok(there in i, 'live order: picked on another device first, the page takes that row', i); t.press(ADD(there), 200); t.fill('2026-04-20', '', '', ''); t.save(700);
    db.rows.append(db.row('G5')); fifth = db.find('G5')[0]['id']; db.writes = []; t.pick('G5', 200); old = t.pg.locator('#v-plan [data-do=plandate]:not([data-b])').evaluate_all('(l) => l.map(x => x.dataset.a)')[-1]; t.press(ADD(old), 200); t.fill('2026-04-21', '', '', 'Begun before'); db.let_go(); t.pg.wait_for_timeout(700); ok(t.vals() == ['2026-04-21', '', '', 'Begun before'], 'live order: a box that was open meanwhile keeps its words', t.vals()); t.save(700); ok([d['pick_id'] for d in db.live() if d['place'] == 'Begun before'] == [fifth] and not t.vals(), 'live order: and they are saved on that row', db.live())
    ok([d['pick_id'] for d in db.live() if d['day'] == '2026-04-20'] == [there], 'live order: and its date is on it', [there, t.bad(), [(d['day'], d['pick_id']) for d in db.live()]])
    # worded anew: a new pick, and its dates go with it, also when the first try is lost
    t.press('#v-plan [data-do=planown]', 200); t.pg.fill('#pl-own', 'Talk with my aunties'); t.press('#v-plan [data-do=planadd]', 700); own = next(r for r in db.rows if r['own_title']); t.press(ADD(own['id']), 200); t.fill('2026-04-22', '', '', 'Her porch'); t.save(700)
    db.odd = ['away', 'away']; t.press(f'#v-plan [data-do=planedit][data-a="{own["id"]}"]', 300); t.pg.fill('#pl-fix', 'Talk with my uncles'); t.press('#v-plan [data-do=planfix]', 200); t.until(lambda: not db.odd); t.pg.wait_for_timeout(2500); new = next(r for r in db.rows if r['own_title'] == 'Talk with my uncles'); d = next(d for d in db.days if d['place'] == 'Her porch'); ok(d['pick_id'] == own['id'] and not new['removed_at'] and any('Her porch' in x for x in t.lines()), 'live order: worded anew, and its date could not go along yet, but is shown', [t.lines(), t.bad()])
    t.again(); t.until(lambda: d['pick_id'] == new['id']); d = next(d for d in db.days if d['place'] == 'Her porch'); ok(d['pick_id'] == new['id'] and any('Her porch' in x for x in t.lines()), 'live order: at the next opening it does', [d, t.lines()])
    # a pick whose save fails, with a date put on it meanwhile: picked again, the date comes with it
    db.writes = None; held = []; keep = lambda r: held.append(r) if r.request.method == 'POST' else r.fallback(); t.pg.route('**/rest/v1/plan_picks*', keep); had = {r['id'] for r in db.rows}; t.pick('G6', 200); old = next(i for i in t.pg.locator('#v-plan [data-do=plandate]:not([data-b])').evaluate_all('(l) => l.map(x => x.dataset.a)') if i not in had); t.press(ADD(old), 200); t.fill('2026-04-24', '', '', 'With its pick'); t.save(200); t.pg.unroute('**/rest/v1/plan_picks*', keep)
    [r.abort('connectionreset') for r in held]; t.pg.wait_for_timeout(1500); t.pg.evaluate("dispatchEvent(new Event('online'))"); t.pg.wait_for_timeout(600); ok(not [d for d in db.live() if d['place'] == 'With its pick'], 'live order: the pick failed, so its date is not sent', t.lines())
    if not t.on('G6'): t.pick('G6', 900)
    t.until(lambda: [d for d in db.live() if d['place'] == 'With its pick']); ok(len([d for d in db.live() if d['place'] == 'With its pick']) == 1 and any('With its pick' in x for x in t.lines()), 'live order: picked again, the date comes with it, once', t.lines()); ok(t.pg.evaluate("import('./nextup2/keep.js').then(k => k.unsent())") is False, 'live order: with everything saved, signing out asks nothing'); t.done('live order', allow)

@test
def live_apart(p):
    """another tab, another device, a sign-in that ran out, dates that cannot be read: what waits to be saved is not lost, and never stands over something newer"""
    db = Days(picks=[dict(idea='G1'), dict(idea='G3')], days=[dict(idea='G3', on='2026-04-08', place='A sample hall')]); t = Real(p, db); allow = ('ERR_CONNECTION_RESET', 'ERR_FAILED', 'Failed to fetch', 'permission denied', '400', '401', '403', '409'); hall = db.days[0]
    late = lambda: t.pg.locator('#v-plan .pld-late').count(); on = lambda day: [d for d in db.live() if d['day'] == day]; change = lambda word, *v: (t.press(f'#v-plan .pld-lines button:has-text("{word}")', 200), t.fill(*v))
    # another tab keeps its own small things meanwhile, and knows nothing of this date
    db.odd = ['away', 'away']; t.add('G1', *TYPED, wait=300); t.until(late); ok(late() == 1, 'live apart: a date waits', t.lines()); t.pg.evaluate("() => { const k = Object.keys(localStorage).find(k => /^nu2:[^:]+$/.test(k)) || 'nu2:x', o = JSON.parse(localStorage.getItem(k) || '{}'); localStorage.setItem(k, JSON.stringify({ day: o.day || '', typed: {} })); }"); db.odd = []; t.again(); t.until(lambda: on('2026-04-11')); ok(len(on('2026-04-11')) == 1 and TOLD in t.lines(), 'live apart: another tab wrote over this one’s small things: the date is not lost', t.lines())
    # changed here, not saved; changed on the phone later
    db.odd = ['away', 'away']; change('sample hall', '2026-04-09', '', '', 'A sample hall, laptop'); t.save(300); t.until(late); db.odd = []; hall.update(day='2026-04-10', place='A sample hall, phone', updated_at=db.now(3600)); n = len(db.put); t.again(); t.pg.wait_for_timeout(700); ok(hall['place'] == 'A sample hall, phone' and len(db.put) == n and any('hall, phone' in x for x in t.lines()) and not late(), 'live apart: changed later on another device: that one stands', [hall, t.lines()])
    db.odd = ['away', 'away']; hall['updated_at'] = db.now(-3600); change('hall, phone', '2026-04-10', '', '', 'A sample hall, newest'); t.save(300); t.until(late); db.odd = []; t.again(); t.until(lambda: 'newest' in hall['place']); ok(hall['place'] == 'A sample hall, newest', 'live apart: changed here last: this one does', hall)
    db.odd = ['out', 'out']; t.add('G1', '2026-04-14', '', '', 'Signed out', wait=300); t.until(late); ok(late() == 1 and 'signed out' in t.bad(), 'live apart: the sign-in ran out: it stays, and the page says so', [t.lines(), t.bad()]); db.odd = []; t.again(); t.until(lambda: on('2026-04-14')); ok(len(on('2026-04-14')) == 1, 'live apart: and is saved once they are back', t.lines())
    # refused, and changed again before the refusal came
    held = []; keep = lambda r: held.append(r) if r.request.method == 'POST' else r.fallback(); t.pg.route('**/rest/v1/plan_dates*', keep); t.add('G1', '2026-04-16', '', '', 'First words', wait=300); change('First words', '2026-04-16', '', '', 'Second words'); t.save(200); t.pg.unroute('**/rest/v1/plan_dates*', keep); ok(len(held) == 1, 'live apart: one save at a time', len(held))
    [r.fulfill(status=400, headers={**P.CORS, 'content-type': 'application/json'}, body=json.dumps({'code': '23514', 'message': 'new row violates check constraint', 'details': None, 'hint': None})) for r in held]; t.until(lambda: on('2026-04-16')); ok([d['place'] for d in on('2026-04-16')] == ['Second words'] and any('Second words' in x for x in t.lines()) and not late(), 'live apart: the first is refused, and the newer words are asked for all the same', [db.live(), t.lines()])
    # the dates cannot be read: what waits is there all the same, and goes
    db.odd = ['away'] * 4; t.add('G3', '2026-04-23', '', '', 'Before it broke', wait=300); t.until(late); db.blind = True; t.again(); t.until(lambda: 'could not be read' in t.text('#v-plan'), 25); ok(any('Before it broke' in x for x in t.lines()), 'live apart: the dates cannot be read, and what waits still shows', t.lines()); db.odd = []; db.blind = False; t.press('#v-plan [data-do=planagain]', 900); t.until(lambda: on('2026-04-23') and not late()); ok(len(on('2026-04-23')) == 1 and len([x for x in t.lines() if 'Before it broke' in x]) == 1, 'live apart: once they can, it is there once', t.lines())
    # an idea of their own, worded anew while the dates cannot be read
    t.press('#v-plan [data-do=planown]', 200); t.pg.fill('#pl-own', 'Talk with my aunties'); t.press('#v-plan [data-do=planadd]', 700); own = next(r for r in db.rows if r['own_title']); t.press(ADD(own['id']), 200); t.fill('2026-04-22', '', '', 'Her porch'); t.save(700); db.blind = True; t.again(); t.until(lambda: 'could not be read' in t.text('#v-plan'), 25)
    t.press(f'#v-plan [data-do=planedit][data-a="{own["id"]}"]', 300); t.pg.fill('#pl-fix', 'Talk with my uncles'); t.press('#v-plan [data-do=planfix]', 900); db.blind = False; new = next(r for r in db.rows if r['own_title'] == 'Talk with my uncles'); porch = next(d for d in db.days if d['place'] == 'Her porch'); t.again(); t.until(lambda: porch['pick_id'] == new['id']); ok(porch['pick_id'] == new['id'] and any('Her porch' in x for x in t.lines()), 'live apart: worded anew while the dates could not be read: they go along later', [porch, t.lines()])
    t.done('live apart', allow)

@test
def live_admin(p):
    """an admin reads the dates of the coordinators' plans, once both switches are on"""
    db = Days(picks=[dict(idea='G1')]); db.swap.append(('theirPlans: DEMO', 'theirPlans: true')); base = db.setup
    def setup(rec):
        base(rec); one = next(a for a in rec.data['advocates'] if a['id'] != db.me and a.get('is_active') is not False); one.update(has_plan=True, is_admin=False); db.one = one; db.rows.append(db.row('G2', who=one['id'])); db.days += [db.day('G2', '2026-04-11', '09:00:00', '12:00:00', 'A made-up library', who=one['id']), db.day('G2', '2026-04-18', place='Taken out', who=one['id'], removed_at='2026-03-02T00:00:00+00:00')]
    db.setup = setup; t = Real(p, db); t.press('#v-plan [data-do=readplans]', 900); t.press('#leaf .p-row', 600); s = t.text('#leaf'); ok(TOLD in s and 'Taken out' not in s, 'live admin: the date stands under the idea, and none that was removed', s[:300])
    q = [x['query'] for x in t.rec.reads if x['path'].endswith('/plan_dates') and x['query'].get('removed_at')]; ok(q and all(db.one['id'] in x['advocate_id'] and db.me not in x['advocate_id'] for x in q), 'live admin: only theirs are asked for', q); ok(not db.put, 'live admin: nothing is written'); t.done('live admin')

def run(names):
    with sync_playwright() as p:
        for name in names:
            print(f'--- {name}', flush=True); t0 = time.time()
            try: T[name](p)
            except Exception as e: ok(False, f'{name}: the test stopped', str(e)[:700])
            print(f'    {name}: {time.time() - t0:.0f} s', flush=True)

run([n for n in T if not P.ONLY or n in P.ONLY])
passed, failed = sum(L.res), len(L.res) - sum(L.res)
print(f'{passed} passed, {failed} failed'); sys.exit(1 if failed else 0)
