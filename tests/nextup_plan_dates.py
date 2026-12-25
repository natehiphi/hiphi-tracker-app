# My Plan's dates and calendar (R-443), on the practice copy as the made-up coordinator (?demo=1&as=CC), where the clock is 16 March 2026 and the plan opens on April.
# It proves that a date keeps its day and hours (also in a browser in another time zone), that it goes and comes back with its pick, that the list, the calendar, the panel,
# the copied text, paper and an admin's view say the same, and that the real tracker has nothing of it. One browser at a time.
#   python3 tests/nextup_plan_dates.py [base] [--only=a,b]      base defaults to http://127.0.0.1:8833
import sys, re, time, types, pathlib
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
from playwright.sync_api import sync_playwright
# nextup_plan.py runs its tests when it is loaded, so only the part above that is taken: its browser, its helpers and its stand-in for the real tables
P = types.ModuleType('nextup_plan_helpers'); P.__file__ = str(HERE / 'nextup_plan.py'); src = (HERE / 'nextup_plan.py').read_text(); exec(compile(src[:src.index('\nnames = [n for n in T')], P.__file__, 'exec'), P.__dict__)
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
        b.open_form('G1'); ok(b.focus() == 'INPUT pld-on' and pg.get_attribute('#pld-on', 'min') == '2026-04-01' and pg.get_attribute('#pld-on', 'max') == '2026-04-30', f'{tag}: the form opens on the date, within the month', b.focus())
        b.fill('2026-04-11', '09:00', '12:00', 'Kapolei Library'); b.save(); ok(b.lines() == [SATLINE] and not b.form(), f'{tag}: a saved date is one line', b.lines())
        d = b.dates()[0]; ok((d['pick_id'], d['on'], d['from'], d['to'], d['place'], d['removed_at']) == (g, '2026-04-11', '09:00', '12:00', 'Kapolei Library', None) and d['id'] and d['created_at'], f'{tag}: kept as one row', d)
        ok(b.focus() == f'BUTTON plandate {g}', f'{tag}: the keyboard is on the new line', b.focus())
        label = pg.get_attribute('#v-plan .pld-lines button', 'aria-label'); ok('Saturday, April 11, 2026' in label and 'Speak at a library book club' in label, f'{tag}: a screen reader hears the full date', label)
        b.press('#v-plan .pld-lines button', 200); ok(b.vals() == ['2026-04-11', '09:00', '12:00', 'Kapolei Library'] and pg.locator('[data-do=plandateremove]').count() == 1, f'{tag}: the line opens the same form, with Remove', b.vals())
        b.fill('2026-04-12', '13:30', '', ''); b.save(); ok(b.lines() == ['Sun, April 12, 1:30 PM'] and len(b.dates(False)) == 1, f'{tag}: changed, a Sunday, still one row', [b.lines(), b.dates(False)])
        b.add('G1', '2026-04-30', '16:00', '17:00'); b.add('G1', '2026-04-01'); ok(b.lines() == ['Wed, April 1', 'Sun, April 12, 1:30 PM', 'Thu, April 30, 4 PM to 5 PM'], f'{tag}: several dates on one pick, in order, at both edges of the month', b.lines())
        b.press('#v-plan .pld-lines button', 200); b.press('[data-do=plandatecancel]', 200); ok(not b.form() and b.focus() == f'BUTTON plandate {g}' and len(b.dates()) == 3, f'{tag}: Cancel changes nothing', b.focus())
        b.press('#v-plan .pld-lines button', 200); b.press('[data-do=plandateremove]', 300); ok(len(b.lines()) == 2 and 'That date is removed' in b.text('#undo'), f'{tag}: removed, with Undo', [b.lines(), b.text('#undo')])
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
        for on, f, t, say, at in (('', '', '', 'Pick a day in April.', 'on'), ('2026-05-01', '', '', 'Pick a day in April. For a day in May, add this idea to May first.', 'on'), ('2026-03-31', '', '', 'Pick a day in April.', 'on'), ('2026-04-11', '10:00', '09:00', 'The end needs to be after the start.', 'to'), ('2026-04-11', '10:00', '10:00', 'The end needs to be after the start.', 'to'), ('2026-04-11', '', '10:00', 'Add a start time too.', 'from')):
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
    b = B(p); b.fresh(); N = "async () => (await import(new URL('nextup/plan-dates.js', location.href).href)).stamp()"; n = lambda: b.pg.evaluate(N); seen = [n()]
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
        b.press('#v-plan [data-do=planday][data-a="2026-04-07"]', 250); ok('Nothing is picked' in b.text('.pld-ask'), f'{tag}: an empty day with no picks says so'); b.press('.pld-ask [data-do=planview]', 250); ok(pg.locator('#v-plan .pl-row').count() == 6, f'{tag}: and leads to the list')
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
    ASK = "async ([a, z]) => (await import(new URL('nextup/plan-dates.js', location.href).href)).datesBetween(a, z)"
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
        pg.evaluate("window.__nextup.APP.go('week')"); pg.wait_for_timeout(500)
        cards = lambda s='': pg.eval_on_selector_all(f'#v-week {s} .wk-mine', MINE)
        ok(sorted(cards('.wk-day')) == ['2:00 PM Speak at a library book club Until 3:30 PM Kapolei Library From My Plan', 'Host a potluck From My Plan'], f'{tag}: two weekday dates on their days', cards('.wk-day'))
        heads = pg.eval_on_selector_all('#v-week .wk-day', "l => l.filter(x => x.querySelector('.wk-mine')).map(x => x.querySelector('h2').textContent)"); ok(heads == ['Tue 17', 'Wed 18'], f'{tag}: on the right days', heads)
        ok(pg.eval_on_selector_all('#v-week .wk-end section', MINE) == ['Sat 21 9:00 AM Speak at a library book club Until noon A made-up fair From My Plan'], f'{tag}: the Saturday stands under the week', pg.eval_on_selector_all('#v-week .wk-end section', MINE))
        ok(pg.locator('#v-week .wk-hear').count() > 0, f'{tag}: the hearings are there as before')
        ok(pg.evaluate("(e => e.scrollWidth <= e.clientWidth)(document.querySelector('#v-week .wk')) && document.documentElement.scrollWidth <= innerWidth"), f'{tag}: no sideways scroll'); ok(pg.evaluate("[...document.querySelectorAll('#v-week .wk-mine')].every(x => x.offsetHeight >= 44 && x.scrollWidth <= x.clientWidth)"), f'{tag}: cards are tall enough to press, and nothing is cut off')
        b.press('#v-week .pick [data-a=all]', 400); every = cards(); ok(len(every) == 3 and all(c.endswith('From My Plan. Only you see it here') for c in every) and pg.locator('#v-week .wk-hear').count() > 0, f'{tag}: under Everyone they stand beside the hearings, and it says who sees them', every); b.press('#v-week .pick [data-a=mine]', 400); ok(len(cards()) == 3, f'{tag}: and back under Yours', cards())
        b.press('#v-week .wk-end .wk-mine', 700); ok(pg.locator('#v-plan .pld-form').count() == 1 and b.vals() == ['2026-03-21', '09:00', '12:00', 'A made-up fair'] and b.text('#v-plan h1') == 'March calendar', f'{tag}: a press opens that date in the calendar', [b.text('#v-plan h1'), b.form() and b.vals()])
        b.fill('2026-03-20'); b.save(); pg.evaluate("window.__nextup.APP.go('week')"); pg.wait_for_timeout(500); ok(not pg.locator('#v-week .wk-end').count() and len(cards('.wk-day')) == 3, f'{tag}: moved to Friday, it moves here too', cards())
        pg.evaluate("window.__nextup.APP.go('plan')"); pg.wait_for_timeout(300); b.lst(); b.stage(0); b.pick('G1'); pg.evaluate("window.__nextup.APP.go('week')"); pg.wait_for_timeout(500); ok([c.split(' From')[0] for c in cards()] == ['Host a potluck'], f'{tag}: a pick taken out takes its dates along', cards())
        b.carried(size, '#week', wait=False); pg = b.pg; pg.wait_for_timeout(900); ok(len(pg.eval_on_selector_all('#v-week .wk-mine', MINE)) == 1, f'{tag}: they are there when Week is the first page opened', pg.eval_on_selector_all('#v-week .wk-mine', MINE))
        b.press('#v-week .wk-mine', 1200); ok(b.text('#v-plan h1') == 'March calendar' and pg.locator('#v-plan .pld-form').count() == 1, f'{tag}: and a press opens My Plan for the first time on that date', b.text('#v-plan h1'))
    b.done('week')

@test
def week_far(p):
    """dates in a week further on, and a week with nothing but a weekend"""
    b = B(p); pg = b.fresh(); b.pick('G1'); b.add('G1', '2026-04-11', '09:00', '12:00'); b.add('G1', '2026-04-26', '', ''); pg.evaluate("window.__nextup.APP.go('week')"); pg.wait_for_timeout(400)
    seen = {}
    for i in range(6):
        seen[b.text('#v-week .wk-span')] = pg.eval_on_selector_all('#v-week .wk-end section', MINE)
        if i < 5: b.press('#v-week .wk-arrow[data-a="+"]', 350)
    while b.text('#v-week .wk-span') != '20 to 26 April': b.press('#v-week .wk-arrow[data-a="-"]', 350)
    for who, say in (('mine', 'Nothing of yours from Monday to Friday'), ('all', 'Nothing from Monday to Friday')): b.press(f'#v-week .pick [data-a={who}]', 400); t = b.text('#v-week .wk'); ok('Sun 26' in t and 'Nothing due yet' not in t and (say in t or pg.locator('#v-week .wk-day .wk-card').count()), f'week far: {who}: no "Nothing due yet" over a date of their own', t)
    got = {k: v for k, v in seen.items() if v}; ok(got == {'6 to 11 April': ['Sat 11 9:00 AM Speak at a library book club Until noon From My Plan'], '20 to 26 April': ['Sun 26 Speak at a library book club From My Plan']}, 'week far: each weekend under its own week', seen)
    b.done('week far')

@test
def week_weekend(p):
    """at the weekend itself, what is left of it comes first, above the week that begins on Monday"""
    b = B(p); pg = b.fresh(); b.press('#v-plan [data-do=planmonth][data-a="-1"]', 250); b.pick('G1'); b.add('G1', '2026-03-21', '09:00', '12:00'); b.add('G1', '2026-03-22', '13:00')
    r = pg.evaluate("""async () => { const t = await import(new URL('nextup/time.js', location.href).href), real = Date.now, out = [], look = async () => { t.dawn(); window.__nextup.APP.go('ahead'); window.__nextup.APP.go('week'); await new Promise(r => setTimeout(r, 120)); const f = document.querySelector('#v-week .wk-first'); out.push(f ? f.innerText.replace(/\\s+/g, ' ').trim() : ''); };
      const at = s => { const ms = Date.parse(s); Date.now = () => ms; }; try { for (const s of ['2026-03-20T10:00:00-10:00', '2026-03-21T10:00:00-10:00', '2026-03-22T10:00:00-10:00']) { at(s); await look(); } } finally { Date.now = real; t.dawn(); } return out; }""")
    ok(r == ['', 'Sat 21 Today 9:00 AM Speak at a library book club Until noon From My Plan Sun 22 1:00 PM Speak at a library book club From My Plan', 'Sun 22 Today 1:00 PM Speak at a library book club From My Plan'], 'week weekend: Friday nothing on top, Saturday both, Sunday only itself', r)
    b.done('week weekend')

@test
def real(p):
    """the real tracker's path: none of it, and no table of dates is asked for"""
    for size in (WIDE, PHONE):
        db = P.Tables(picks=[dict(idea='G3', amount='two')]); asked = []
        t = P.Live(p, db, size); pg = t.pg; tag = f'real {size[0]}'; pg.on('request', lambda r: asked.append(r.url)); t.again(); t.pick('G1')
        ok(not pg.locator('#v-plan [data-do=plandate], #v-plan .pld-switch, #v-plan [data-do=planview]').count() and 'Add a date' not in t.text('#v-plan') and 'Calendar' not in t.text('#v-plan'), f'{tag}: no Add a date and no Calendar switch')
        ok(not [u for u in asked if re.search(r'plan_dates|/rest/v1/[a-z_]*date|plan-dates', u)] and not [x['path'] for x in t.rec.reads if 'date' in x['path'].rsplit('/', 1)[-1]], f'{tag}: no dates table and no sheet of its own is asked for', [u for u in asked if 'date' in u])
        pg.evaluate("window.__nextup.APP.go('week')"); pg.wait_for_timeout(500); ok(not pg.locator('#v-week .wk-mine, #v-week .wk-end').count(), f'{tag}: Week as before'); pg.evaluate("window.__nextup.APP.go('plan')"); pg.wait_for_timeout(300)
        t.press('#v-plan [data-do=plansee]:visible', 600); ok(not pg.locator('#leaf .pld-said').count() and not pg.locator('#pl-paper em').count(), f'{tag}: none in the panel or on paper')
        t.done(tag)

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
