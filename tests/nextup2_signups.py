# My Plan's sign-ups (R-443), on the practice copy as the made-up coordinator (?demo=1&as=CC), where the clock is 16 March 2026. Every person in here is made up.
# It proves that a person is added once and only once, that a step, a correction and a removal can be followed and taken back, that half-typed words stay, that names and numbers are on this
# screen and nowhere else, and that the real tracker has nothing of it. Three browsers at a time, or one with --only and a single name.
#   python3 tests/nextup2_signups.py [base] [--only=a,b] [--shots=folder]      base defaults to http://127.0.0.1:8833
import sys, re, time, types, pathlib, datetime, subprocess
from concurrent.futures import ThreadPoolExecutor
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
from playwright.sync_api import sync_playwright
# nextup2_plan.py runs its tests when it is loaded, so only the part above that is taken: its browser, its helpers and its stand-in for the real tables
P = types.ModuleType('nextup_plan_helpers'); P.__file__ = str(HERE / 'nextup2_plan.py'); src = (HERE / 'nextup2_plan.py').read_text(); exec(compile(src[:src.index('\nnames = [n for n in T')], P.__file__, 'exec'), P.__dict__)
L, ok, WIDE, PHONE, KEEP = P.L, P.ok, P.WIDE, P.PHONE, P.KEEP
T = {}
def test(f):
    assert f.__name__ not in T, f'two tests are called {f.__name__}: the first would never run'
    T[f.__name__] = f; return f
SHOTS = next((a[8:] for a in sys.argv if a.startswith('--shots=')), None)

TEN = 'A phone number needs ten digits, or seven for an 808 number.'
WAIT = 'Half Typed still needs a phone number or an email. Short Number still needs a whole phone number.'
GROUPS = ['Welcome these first', 'Invite next', 'See if they came', 'Came']
class B(P.B):
    def __init__(self, p, zone=None):
        super().__init__(p)
        if zone:
            make = self.b.new_context
            self.b.new_context = lambda **k: make(timezone_id=zone, **k)
    def fresh(self, size=PHONE, as_='CC', people=True):
        if self.pg: self.pg.evaluate('sessionStorage.clear()')
        self.open(size, as_)
        if people: self.people()
        return self.pg
    def people(self): self.press('#v-plan .pld-switch [data-a=people]', 300)
    def rows(self, live=True): return [r for r in self.pg.evaluate(f"async () => {{ {KEEP} return k.store.signups[S.me.id] || []; }}") if not live or not r['removed_at']]
    def by(self, name): return next(r for r in self.rows(False) if r['name'] == name)
    def act(self, verb, a=None, wait=300): self.press(f'#v-plan [data-do={verb}]' + (f'[data-a="{a}"]' if a else ''), wait)
    def fill(self, **k):
        for f, v in k.items():
            if f in ('call', 'text', 'mail'): self.pg.set_checked(f'#v-plan .pls-form input[data-k={f}]', v)
            elif f == 'met' and not self.pg.locator('#pls-met').count(): assert v == '*'      # nothing is picked, so there is only the box for their own words
            elif f == 'to': self.pg.select_option('#pls-to', value=v) if v in ('', '*') else self.pg.select_option('#pls-to', label=v)
            elif f == 'met': self.pg.select_option('#pls-met', v)
            else: self.pg.fill(f'#pls-{f}', v)
    def add(self, **k): self.act('signadd'); self.fill(**k); self.save()
    def save(self): self.press('#v-plan .pls-form [data-do=signsave]:not([data-a])', 350)
    def sheet(self, *rows):
        for i, r in enumerate(rows):
            for f, v in zip(('name', 'phone', 'zip'), r): self.pg.fill(f'#pls-{f}-{i}', v)
    def form(self): return self.pg.locator('#v-plan .pls-form').count()
    def tied(self, name): return self.pg.evaluate(f"async n => {{ {KEEP} const r = (await k.signups.read('2026-03-16')).find(r => r.name.startsWith(n)), d = (await k.dates.read()).find(d => d.id === r.invited_id); return [r.invited_day, d?.on || '', !!d && !d.removed_at]; }}", name)      # the day they heard, the day the event is on, and whether that date stands
    def heads(self): return [x.strip() for x in self.pg.locator('#v-plan .pls-g h2').all_text_contents()]
    def under(self, head): return [x.strip() for x in self.pg.locator(f'#v-plan .pls-g[aria-label="{head}"] .pls-name').all_text_contents()]
    def card(self, name): return self.pg.locator('#v-plan .pls-p', has=self.pg.locator('.pls-name', has_text=name))
    def open_card(self, i): self.press(f'#v-plan [data-do=signopen][data-a="{i}"]', 300)
    def step(self, name, wait=350): self.card(name).locator('[data-do=signstep]').click(); self.pg.wait_for_timeout(wait)
    def undo(self): self.press('#undo [data-do=undo]', 700)
    def shot(self, name):
        if SHOTS: self.pg.screenshot(path=f'{SHOTS}/{name}.png', full_page=True)

@test
def empty(p):
    b = B(p); pg = b.fresh(as_='NT')
    ok('Nobody yet. Add the first person you meet.' in b.text('#v-plan .pls') and not b.heads() and pg.locator('#v-plan [data-do=signadd]').count() == 1, 'empty: one line and the button', b.text('#v-plan .pls'))
    ok([x.strip() for x in pg.locator('#v-plan .pld-switch button').all_inner_texts()] == ['List', 'Calendar', 'People'], 'empty: three choices in the switch')
    b.press('#v-plan .pld-switch [data-a=cal]', 250); ok(pg.locator('#v-plan .pld-grid').count() == 1 and not pg.locator('#v-plan .pls').count(), 'empty: the calendar is still there')
    b.press('#v-plan .pld-switch [data-a=list]', 250); ok(pg.locator('#v-plan .pl-row').count() == 6, 'empty: and the list'); b.done('empty')

@test
def adding(p):
    b = B(p)
    for size in (PHONE, WIDE):
        pg = b.fresh(size); tag = f'adding {size[0]}'
        ok(b.heads() == GROUPS and len(b.rows()) == 4, f'{tag}: four made-up people, one at each step', [b.heads(), len(b.rows())])
        b.act('signadd'); ok(b.focus() == 'INPUT pls-name', f'{tag}: the keyboard is in Name', b.focus())
        attr = lambda f, a: pg.get_attribute(f'#pls-{f}', a)
        ok((attr('phone', 'type'), attr('phone', 'inputmode'), attr('phone', 'autocomplete'), attr('zip', 'inputmode')) == ('tel', 'tel', 'off', 'numeric'), f'{tag}: the phone keyboards')
        ok(not pg.is_checked('input[data-k=call]') and not pg.is_checked('input[data-k=text]'), f'{tag}: both yeses start unticked')
        t = b.text('#v-plan .pls-form'); ok('Practice copy: use made-up names.' in t and 'Adults only, 18 and over.' in t, f'{tag}: the two quiet lines', t)
        b.save(); ok(b.text('#pls-err') == 'Add their name.' and len(b.rows()) == 4, f'{tag}: needs a name', b.text('#pls-err'))
        b.fill(name='Zelda Quill'); b.save(); ok(b.text('#pls-err') == 'Add a phone number or an email.' and len(b.rows()) == 4, f'{tag}: and a phone or an email', b.text('#pls-err'))
        b.fill(phone='808 555 017'); b.save(); ok(b.text('#pls-err') == TEN and len(b.rows()) == 4 and pg.input_value('#pls-phone') == '808 555 017' and pg.input_value('#pls-name') == 'Zelda Quill', f'{tag}: nine digits are refused, and nothing is lost', b.text('#pls-err'))
        b.fill(phone='555-0177', zip='96700', met='*', other='Sample night market', text=True); b.save(); r = b.by('Zelda Quill')
        ok((r['phone'], r['zip'], r['met'], r['signed_on'], r['ok_call'], r['ok_text'], r['welcomed_on']) == ('+18085550177', '96700', 'Sample night market', '2026-03-16', False, True, ''), f'{tag}: kept as one row, and seven digits are an 808 number', r)
        ok(not b.form() and b.under('Welcome these first') == ['Zelda Quill', 'Kimo Sample'] and b.focus() == f'BUTTON signopen {r["id"]}', f'{tag}: at the top of the first group, with the keyboard on the name', [b.under('Welcome these first'), b.focus()])
        c = b.card('Zelda'); ok('Sample night market, added Mon, March 16' in c.inner_text(), f'{tag}: where, and the day they were added, in words', c.inner_text())
        ok(c.locator('a[href="sms:+18085550177"]').count() == 1 and not c.locator('a[href^="tel:"]').count(), f'{tag}: Text only, as they said')
        ok('They have not said yes to calls, texts or emails.' in b.card('Noe').inner_text() and 'in person' not in b.card('Noe').inner_text() and not b.card('Noe').locator('a').count() and b.card('Kimo').locator('a').count() == 2, f'{tag}: a no is said quietly, both yeses give both')
        b.act('signadd'); b.fill(name='Mail Only', email='mail@example.org', mail=True); b.press('#v-plan [data-do=signsave][data-a=more]', 350)
        ok(b.form() and b.focus() == 'INPUT pls-name' and pg.input_value('#pls-name') == '' and pg.input_value('#pls-email') == '' and b.by('Mail Only')['email'] == 'mail@example.org', f'{tag}: Save and add another leaves an empty form', [b.focus(), b.form() and pg.input_value('#pls-name')])
        ok(b.card('Mail Only').locator('a').count() == 1 and b.card('Mail Only').locator('a').get_attribute('href') == 'mailto:mail@example.org' and 'not said yes' not in b.card('Mail Only').inner_text(), f'{tag}: somebody with only an email has an Email button', b.card('Mail Only').inner_text())
        b.fill(name='Second One', phone='808 555 0178', met='*', other='Sample hall'); b.press('#v-plan [data-do=signsave][data-a=more]', 350)
        ok(pg.input_value('#pls-other') == '' and pg.input_value('#pls-name') == '' and b.text('[data-do=signsame]') == 'Same place as the last person: Sample hall', f'{tag}: the next form is empty, and the last place is one press away', b.text('.pls-form'))
        b.act('signcancel'); ok(not b.form() and b.focus() == 'BUTTON signadd', f'{tag}: Cancel', b.focus())
        ok(not re.search(r'\d+ of \d|\d+ ?%|\btotal\b|\blate\b', b.text('#v-plan .pls'), re.I), f'{tag}: no counts or lateness', b.text('#v-plan .pls'))
    # what is picked for the month it is comes first, whichever month is open
    pg = b.fresh(people=False); b.press('#v-plan [data-do=planmonth][data-a="-1"]', 250); b.pick('G3'); b.press('#v-plan [data-do=planmonth][data-a="1"]', 250); b.pick('G1'); b.people(); b.act('signadd'); opts = pg.locator('#pls-met option').all_inner_texts()
    ok(opts == ['Choose (optional)', 'Sign people up at a craft fair', 'Speak at a library book club', 'Somewhere else'], 'adding: March’s pick is offered in March, though April is open', opts); b.act('signcancel')
    # this month's picks are choices for where
    pg = b.fresh(people=False); b.pick('G1'); b.people(); b.act('signadd'); opts = pg.locator('#pls-met option').all_inner_texts()
    ok('Speak at a library book club' in opts and opts[-1] == 'Somewhere else' and not pg.locator('#pls-other').is_visible(), 'adding: the month’s picks, then Somewhere else', opts)
    b.fill(name='Pick Person', phone='18085550179', met='Speak at a library book club'); b.save(); ok(b.by('Pick Person')['met'] == 'Speak at a library book club' and b.by('Pick Person')['phone'] == '+18085550179', 'adding: met at a pick, and a 1 in front', b.by('Pick Person'))
    b.done('adding')

@test
def sheet(p):
    b = B(p)
    for size in (PHONE, WIDE):
        pg = b.fresh(size); tag = f'sheet {size[0]}'; b.act('signmany')
        ok(pg.locator('.pls-row').count() == 5 and b.focus() == 'INPUT pls-name-0' and 'Adults only, 18 and over.' in b.text('.pls-many'), f'{tag}: five rows', b.focus())
        b.act('signrows'); ok(pg.locator('.pls-row').count() == 10 and b.focus() == 'INPUT pls-name-5', f'{tag}: Add more rows', b.focus())
        b.fill(met='*', other='Sample fair'); b.sheet(('Ana Paper', '808-555-0131', '96700'), ('Half Typed', '', ''), ('', '', ''), ('Ben Paper', '808.555.0132', ''), ('kimo  sample', '1 (808) 555-0101', ''), ('Short Number', '555', ''), ('Grandma Paper', '808 555 0131', ''))
        pg.check('input[data-k=call][data-i="0"]'); b.save(); names = sorted(r['name'] for r in b.rows())
        ok(names == ['Ana Paper', 'Ben Paper', 'Grandma Paper', 'Keoni Madeup', 'Kimo Sample', 'Lani Example', 'Noe Pretend'], f'{tag}: the complete rows are in, nobody is lost, and a name keeps its capitals', names)
        ok(b.by('Ana Paper')['ok_call'] and not b.by('Grandma Paper')['ok_call'] and not b.by('Ana Paper')['ok_text'] and b.by('Ben Paper')['met'] == 'Sample fair', f'{tag}: each with their own yes, and the one place')
        ok([pg.input_value(f'#pls-name-{i}') for i in range(3)] == ['Half Typed', 'Short Number', ''] and pg.input_value('#pls-phone-1') == '555', f'{tag}: half-typed rows stay with their words')
        x = pg.evaluate("() => { const e = document.querySelector('#pls-err-0').getBoundingClientRect(), f = document.querySelector('#pls-phone-0').getBoundingClientRect(), n = document.querySelector('#pls-name-1').getBoundingClientRect(); return [e.top - f.bottom, n.top - e.bottom]; }"); ok(0 <= x[0] < 16 and x[1] > 0, f'{tag}: right under its box', x)
        ok(b.text('#pls-err-0') == 'Add a phone number or an email.' and b.text('#pls-err-1') == TEN, f'{tag}: each says what it needs', [b.text('#pls-err-0'), b.text('#pls-err-1')])
        told = b.text('.pls-told'); ok(told == f'{WAIT} 3 people are added. Kimo Sample was on your list already, so that card is updated. Grandma Paper has the same number as Ana Paper. Both are on your list.' and b.focus() == 'INPUT pls-phone-0', f'{tag}: it says what became of everybody', [told, b.focus()])
        b.save(); ok(len(b.rows()) == 7 and b.text('.pls-told') == WAIT, f'{tag}: pressing Save again adds nobody', [len(b.rows()), b.text('.pls-told')])
        pg.fill('#pls-phone-0', '8085550133'); pg.fill('#pls-phone-1', '8085550134'); b.save(); ok(not b.form() and len(b.rows()) == 9 and b.text('.pls-told') == '2 people are added.', f'{tag}: put right, all in and the sheet is closed', [b.form(), len(b.rows()), b.text('.pls-told')])
        b.act('signadd'); ok(not pg.locator('.pls-told').count(), f'{tag}: the words go with the next thing done')
    b.done('sheet')

@test
def elsewhere(p):
    """with an idea already picked, as every coordinator has: a place or an invitation in their own words is asked for at once, kept, and never lost without a word"""
    b = B(p); ASKS, NONE = 'Say where you met, or choose another answer.', 'Choose what you invited them to.'
    for size in (PHONE, WIDE):
        pg = b.fresh(size, people=False); tag = f'elsewhere {size[0]}'; b.pick('G1'); b.people(); box = pg.locator('#v-plan #pls-other')
        b.act('signadd'); ok(not box.is_visible(), f'{tag}: no box before it is wanted'); b.fill(met='*'); ok(box.is_visible(), f'{tag}: Somewhere else shows the box at once, before any Save')
        b.fill(met='Speak at a library book club'); ok(not box.is_visible(), f'{tag}: and another answer takes it away'); b.fill(met='*', name='Place Sample', phone='8085550161'); b.save()
        ok(b.text('#pls-err') == ASKS and b.focus() == 'INPUT pls-other' and not [r for r in b.rows() if r['name'] == 'Place Sample'], f'{tag}: an empty box is said on Save, and nobody is saved yet', [b.text('#pls-err'), b.focus()])
        b.fill(other='Sample swap meet'); b.save(); ok(b.by('Place Sample')['met'] == 'Sample swap meet' and 'Sample swap meet, added' in b.card('Place Sample').inner_text(), f'{tag}: the place is on the card', b.card('Place Sample').inner_text())
        # Save and add another keeps it for the next one
        b.act('signadd'); b.fill(met='*', other='Sample swap meet', name='Second Sample', phone='8085550162'); b.press('#v-plan .pls-form [data-do=signsave][data-a=more]', 350); ok(not box.is_visible() and pg.input_value('#pls-met') == '', f'{tag}: Save and add another fills in no place'); b.fill(name='Third Sample', phone='8085550163'); b.press('#v-plan [data-do=signsame]', 250); ok(not box.is_visible() and pg.input_value('#pls-met') == 'Sample swap meet' and pg.input_value('#pls-name') == 'Third Sample' and not pg.locator('#v-plan [data-do=signsame]').count() and b.focus() == 'SELECT pls-met', f'{tag}: one press gives the last place, keeps what was typed, and is gone', [b.text('.pls-form'), b.focus()]); b.press('#v-plan .pls-form [data-do=signsave][data-a=more]', 350)
        b.fill(name='Fourth Sample', phone='8085550164'); b.press('#v-plan .pls-form [data-do=signsave][data-a=more]', 350); ok(b.by('Third Sample')['met'] == 'Sample swap meet' and b.by('Fourth Sample')['met'] == '' and not pg.locator('#v-plan [data-do=signsame]').count(), f'{tag}: left alone, no place is saved, and there is none to offer after it', [b.by('Third Sample')['met'], b.by('Fourth Sample')['met']])
        b.fill(name='Fifth Sample', phone='8085550165', met='Speak at a library book club'); b.press('#v-plan .pls-form [data-do=signsave][data-a=more]', 350); b.press('#v-plan [data-do=signsame]', 250); ok(pg.input_value('#pls-met') == 'Speak at a library book club' and not box.is_visible(), f'{tag}: and the same for a place from the plan', pg.input_value('#pls-met')); b.act('signcancel'); b.act('signadd'); ok(not pg.locator('#v-plan [data-do=signsame]').count() and pg.input_value('#pls-met') == '', f'{tag}: a plain Add a sign-up offers none'); b.act('signcancel'); ok(b.by('Second Sample')['met'] == 'Sample swap meet', f'{tag}: and the one before has it', b.by('Second Sample')['met'])
        # a card opened later
        i = b.by('Place Sample')['id']; b.open_card(i); ok(not box.is_visible() and pg.input_value('#pls-met') == 'Sample swap meet', f'{tag}: opened again, the place is the answer that is chosen'); b.fill(met=''); b.save(); ok(b.by('Place Sample')['met'] == '', f'{tag}: a place can be taken off')
        b.open_card(i); b.fill(met='*'); ok(box.is_visible(), f'{tag}: the box shows on a card opened later'); b.save(); ok(b.text('#pls-err') == ASKS, f'{tag}: and says so when it is empty', b.text('#pls-err')); b.fill(other='Sample beach cleanup'); b.save(); ok(b.by('Place Sample')['met'] == 'Sample beach cleanup', f'{tag}: and keeps the place', b.by('Place Sample')['met'])
        # the paper sheet: one place for everybody on it
        n = len(b.rows()); b.act('signmany'); b.fill(met='*'); ok(box.is_visible(), f'{tag}: the sheet shows the box'); b.sheet(('Sheet One', '8085550163', '96817'), ('Sheet Two', '8085550164', '96822')); b.save()
        ok(b.text('#pls-err') == ASKS and pg.locator('#v-plan .pls-form [role=alert]').count() == 1 and len(b.rows()) == n and pg.input_value('#pls-name-1') == 'Sheet Two', f'{tag}: with an empty box nobody goes in, it is said once, and the rows stay', [b.text('#pls-err'), len(b.rows())])
        b.fill(other='Sample church fair'); b.save(); ok([b.by(x)['met'] for x in ('Sheet One', 'Sheet Two')] == ['Sample church fair'] * 2 and not b.form(), f'{tag}: then both have the place', [b.by(x)['met'] for x in ('Sheet One', 'Sheet Two')])
        # "To what?": what is picked and has no date is offered, and never chosen for them
        b.step('Lani'); opts = pg.locator('#pls-to option').all_inner_texts(); ok(opts == ['Choose', 'Speak at a library book club', 'Something else'] and pg.input_value('#pls-to') == '', f'{tag}: a pick with no date is offered by its name', opts)
        b.save(); ok(b.text('#pls-err') == NONE and b.focus() == 'SELECT pls-to', f'{tag}: Save asks for a choice', [b.text('#pls-err'), b.focus()]); b.fill(to='*'); ok(box.is_visible(), f'{tag}: Something else shows its box at once')
        b.fill(to='Speak at a library book club'); ok(not box.is_visible(), f'{tag}: and the pick takes it away'); b.save(); ok(next(r for r in b.rows() if r['name'].startswith('Lani'))['invited_to'] == 'Speak at a library book club' and 'Invited to Speak at a library book club' in b.card('Lani').inner_text(), f'{tag}: invited to a pick with no date', b.card('Lani').inner_text())
        b.shot(f'elsewhere-{size[0]}')
    b.done('elsewhere')

@test
def steps(p):
    b = B(p)
    pg = b.fresh(people=False); b.pick('G1'); b.press('#v-plan [data-do=plandate]', 200); pg.fill('#pld-on', '2026-04-11'); b.press('#v-plan [data-do=plandatesave]', 300); b.people()
    b.step('Kimo'); ok(b.by('Kimo Sample')['welcomed_on'] == '2026-03-16' and b.under('Invite next') == ['Kimo Sample', 'Lani Example'] and not b.under('Welcome these first') and ' '.join(b.text('#v-plan .pls-did').split()) == 'Kimo Sample Welcomed. Now under Invite next.', 'steps: welcomed, and their place says so', [b.heads(), b.text('#v-plan .pls')[:300]])
    ok('Welcomed Kimo' in b.text('#undo') and 'Sample' not in b.text('#undo') and b.focus().startswith('LI'), 'steps: the message has the first name only', [b.text('#undo'), b.focus()])
    b.undo(); ok(b.by('Kimo Sample')['welcomed_on'] == '' and b.under('Welcome these first') == ['Kimo Sample'], 'steps: Undo')
    b.step('Lani'); opts = pg.locator('#pls-to option').all_inner_texts(); ok(opts == ['Choose', 'Speak at a library book club, Sat, April 11', 'Something else'] and pg.input_value('#pls-to') == '' and b.focus() == 'SELECT pls-to', 'steps: asks to what, from the dated actions, and chooses none', [opts, b.focus()]); b.fill(to=opts[1])
    b.save(); r = b.by('Lani Example'); ok((r['invited_on'], r['invited_to']) == ('2026-03-16', 'Speak at a library book club, Sat, April 11') and 'Lani Example' in b.under('See if they came'), 'steps: invited', r); c = b.card('Lani Example'); ok(not c.locator('[data-do=signstep]').count() and c.locator('[data-do=signnot]').count() == 1, 'steps: nobody can be marked as having come before the day; that they cannot make it, yes', c.inner_text())
    b.undo(); ok(b.by('Lani Example')['invited_on'] == '' and b.by('Lani Example')['invited_to'] == '', 'steps: and Undo')
    b.step('Lani'); b.fill(to='*'); b.save(); ok(b.text('#pls-err') == 'Say what you invited them to.', 'steps: Something else needs words', b.text('#pls-err'))
    ok('Nothing is sent.' in b.text('.pls-invite'), 'steps: the question says that nothing is sent', b.text('.pls-invite')); b.fill(other='A sample picnic'); b.save(); ok(b.by('Lani Example')['invited_to'] == 'A sample picnic', 'steps: in their own words')
    b.card('Keoni').locator('[data-do=signnot]').click(); pg.wait_for_timeout(350); r = b.by('Keoni Madeup'); ok((r['invited_on'], r['invited_to'], r['welcomed_on']) == ('', '', '2026-03-01') and 'Keoni Madeup' in b.under('Invite next') and 'Keoni is back under Invite next' in b.text('#undo'), 'steps: did not come this time, to be asked again', [r, b.text('#undo')]); b.undo(); ok(b.by('Keoni Madeup')['invited_to'] == 'A sample potluck', 'steps: and Undo')
    b.step('Keoni'); ok(b.by('Keoni Madeup')['came_on'] == '2026-03-16' and b.under('Came') == ['Keoni Madeup', 'Noe Pretend'], 'steps: came, newest sign-up first', b.under('Came'))
    x = b.card('Keoni').locator('[data-do=signstep]'); ok(x.all_inner_texts() == ['Invite again'] and 'main' not in x.get_attribute('class').split(), 'steps: after came only Invite again, and it does not push', x.all_inner_texts()); b.undo(); ok(b.by('Keoni Madeup')['came_on'] == '', 'steps: Undo')
    b.step('Lani Example'); c = b.card('Lani Example').inner_text(); ok('Came to A sample picnic' in c and 'Invited to' not in c, 'steps: and the card says to what', c); b.done('steps')

@test
def correcting(p):
    b = B(p)
    for size in (PHONE, WIDE):
        pg = b.fresh(size); tag = f'correcting {size[0]}'; k = b.by('Keoni Madeup')['id']; name = f'#v-plan [data-do=signopen][data-a="{k}"]'
        b.open_card(k)
        ok(pg.get_attribute(name, 'aria-expanded') == 'true' and 'at' in pg.get_attribute(name, 'class').split(), f'{tag}: the open card’s name is dark', pg.get_attribute(name, 'class'))
        ok(pg.input_value('#pls-name') == 'Keoni Madeup' and pg.input_value('#pls-phone') == '808-555-0103' and pg.input_value('#pls-welcomed_on') == '2026-03-01' and pg.input_value('#pls-invited_on') == '2026-03-10' and not pg.locator('#pls-came_on').count(), f'{tag}: the same form, with the days of each step')
        b.fill(note='Likes mornings', name='Keoni M'); b.act('signclear', 'invited_on'); b.save(); r = b.by('Keoni M')
        ok((r['note'], r['invited_on'], r['invited_to'], r['welcomed_on']) == ('Likes mornings', '', '', '2026-03-01') and 'Keoni M' in b.under('Invite next') and len(b.rows()) == 4, f'{tag}: corrected, a day cleared', r)
        b.open_card(k); b.fill(phone='808-555-0101'); b.save(); ok(b.by('Keoni M')['phone'] == '+18085550101' and b.by('Kimo Sample')['phone'] == '+18085550101' and 'Kimo has the same number' in b.text('#undo'), f'{tag}: two people can share a number, and it is said', b.text('#undo'))
        b.open_card(k); b.act('signremove', None, 400)
        ok(len(b.rows()) == 3 and len(b.rows(False)) == 4 and 'Removed Keoni' in b.text('#undo') and b.focus().startswith('LI') and b.text('#v-plan .pls-did').split()[-1] == 'Removed.', f'{tag}: removed, with Undo', [len(b.rows()), b.text('#undo'), b.focus()])
        b.undo(); ok(len(b.rows()) == 4 and 'Keoni M' in b.under('Invite next'), f'{tag}: back')
    b.done('correcting')

@test
def waiting(p):
    """what the front page is told: who has not heard from the coordinator yet, and after a date who was asked to it. First names only, and nothing for anybody who has no plan"""
    b = B(p); W = "() => window.__nextup.APP.views.plan.waits()"
    for size in (PHONE, WIDE):
        pg = b.fresh(size, people=False); tag = f'waiting {size[0]}'; pg.evaluate("window.__nextup.APP.go('next-up')"); pg.wait_for_timeout(300); pg.evaluate(W); pg.wait_for_timeout(300); w = pg.evaluate(W)
        ok(w and w['title'] == 'Say aloha to Kimo' and 'Kimo signed up with you and has not been welcomed yet.' in w['html'] and 'Sample' not in w['title'] + w['html'] and '555' not in w['html'], f'{tag}: the one who waits, by first name', w)
        pg.evaluate("window.__nextup.APP.verbs.signgo()"); pg.wait_for_timeout(700); ok(b.text('#v-plan h1') == 'People you signed up', f'{tag}: its button leads to the people', b.text('#v-plan h1'))
        see = "s => { const e = [...document.querySelectorAll('#v-plan ' + s)].find(x => x.getClientRects().length), r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && e.contains(t); }"
        ok(all(pg.evaluate(see, s) for s in ('[data-do=signadd]', '[data-do=signmany]', '.pls-name')), f'{tag}: and Add a sign-up is in sight above them', [pg.evaluate(see, s) for s in ('[data-do=signadd]', '[data-do=signmany]', '.pls-name')])
        b.add(name='Nobody Reaches', phone='808-555-0149'); b.add(name='Ana <b>x</b>', phone='808-555-0141', call=True); w = pg.evaluate(W); ok(w['title'] == 'Say aloha to Ana and Kimo' and 'They signed up with you and have not been welcomed yet.' in w['html'], f'{tag}: two', w)
        [b.add(name=f'{n} Test', phone=f'808-555-015{i}', text=True) for i, n in enumerate(('Ben', 'Cora'))]; w = pg.evaluate(W); ok(w['title'] == 'Say aloha to Cora, Ben and 2 more', f'{tag}: four', w)
        while pg.locator('#v-plan .pls-g[aria-label="Welcome these first"] [data-do=signstep]').count(): pg.locator('#v-plan .pls-g[aria-label="Welcome these first"] [data-do=signstep]').first.click(); pg.wait_for_timeout(1300)
        w = pg.evaluate(W); ok(w['title'] == 'Your April is still open' and 'Start with how you’ll get new sign-ups.' in w['html'], f'{tag}: all welcomed, and nothing picked for the month to build', w)
        pg.evaluate("window.__nextup.APP.go('next-up')"); pg.wait_for_timeout(200); pg.evaluate("window.__nextup.APP.verbs.planbuild()"); pg.wait_for_timeout(400); ok(b.text('#v-plan h1') == 'Get new sign-ups' and 'April' in b.text('#v-plan .pl-lead') and pg.locator('#v-plan .pl-row').count(), f'{tag}: its button opens the list for that month', b.text('#v-plan .pl-lead')); b.pick('G1'); b.people()
        b.add(name='Joe Unreached', phone='808-555-0148'); w = pg.evaluate(W); ok(w['title'] == 'Who will you invite next?' and 'Say aloha to Joe in person.' in w['html'], f'{tag}: the one with no yes at all is a sentence, after those who can be reached', w); b.card('Joe Unreached').locator('[data-do=signstep]').click(); pg.wait_for_timeout(250)
        w = pg.evaluate(W); ok(w['title'] == 'Who will you invite next?' and 'and others are ready to be asked to something.' in w['html'] and not re.search(r'\d', re.sub('<[^>]*>', '', w['html'])), f'{tag}: all welcomed: the next thing to ask them, with no number', w)
        # somebody was asked to a day that is over
        store = f"async ([on, to]) => {{ {KEEP} await k.signups.save({{ id: 'sample-person-01' }}, {{ welcomed_on: '2026-03-02', invited_on: on, invited_to: to }}); }}"
        for on, to, over in (('2026-03-10', 'Planning evening, Sat, March 14', True), ('2026-03-10', 'Planning evening, Mon, March 16', False), ('2026-03-08', 'A sample walk', True), ('2026-03-10', 'A sample walk', False)):
            pg.evaluate(store, [on, to]); b.reload(False); w = pg.evaluate(W) or (pg.wait_for_timeout(300), pg.evaluate(W))[1]; ok(('Did ' in w['title'] and 'Kimo' in w['title']) == over, f'{tag}: invited on {on} to {to}: ' + ('did they come?' if over else 'not asked yet'), w)
        pg.evaluate(store, ['2026-03-10', 'Planning evening, Sat, March 14']); b.reload(False); pg.evaluate("window.__nextup.APP.go('next-up')"); pg.evaluate(W); pg.wait_for_timeout(300); pg.evaluate("window.__nextup.APP.verbs.signgo()"); pg.wait_for_timeout(900)
        at = pg.evaluate("() => { const r = document.querySelector('#v-plan .pls-g[aria-label=\\'See if they came\\'] .pls-name').getBoundingClientRect(); return [r.top, r.bottom, innerHeight, document.activeElement.textContent]; }"); ok(at[0] >= 0 and at[1] <= at[2] and at[3], f'{tag}: its button lands on the people it named', at)
        b.step('Kimo'); ok(b.by('Kimo Sample')['came_on'] == '2026-03-14', f'{tag}: They came is on the day of the evening, not on the day it was written down', b.by('Kimo Sample'))
    # the front page is the first page of the day: My Plan has not been read yet
    front = lambda: (pg.goto(b.url_front, wait_until='load'), pg.wait_for_selector('#v-next-up h1'), pg.evaluate(W), pg.wait_for_timeout(500), pg.evaluate(W))[-1]
    pg = b.fresh(PHONE); b.url_front = pg.url.split('#')[0] + '#next-up'; n = len(b.errs); w = front(); ok(w and w['title'] == 'Say aloha to Kimo' and len(b.errs) == n, 'waiting: before My Plan was opened today', [w, b.errs[n:]])
    pg.goto(b.url_front.replace('#next-up', '#plan')); pg.reload(wait_until='load'); pg.wait_for_selector('#v-plan h1'); b.press('#v-plan .pld-switch [data-a=list]', 250); b.pick('G1'); b.press('#v-plan [data-do=planview][data-a=cal]', 250); b.press('#v-plan [data-do=planday][data-a="2026-04-11"]', 250); b.press('.pld-choose button', 250); b.press('#v-plan [data-do=plandatesave]', 300); b.people()
    while pg.locator('#v-plan [data-do=signnot]').count(): pg.locator('#v-plan [data-do=signnot]').first.click(); pg.wait_for_timeout(120)
    b.step('Kimo Sample'); b.act('signstep', 'sample-person-01'); to = [o for o in pg.locator('#pls-to option').all_text_contents() if 'April 11' in o]; pg.select_option('#pls-to', label=to[0]); b.press('#v-plan .pls-form .btn.main', 400); w = front()
    ok(b.by('Kimo Sample')['invited_to'] and w['title'] == 'Who will you invite next?' and len(b.errs) == n, 'waiting: nobody is asked whether they came to a day that is still ahead', [b.by('Kimo Sample'), w, b.errs[n:]])
    pg = b.fresh(WIDE, as_='NT', people=False); pg.evaluate(W); pg.wait_for_timeout(300); ok(pg.evaluate(W) is None, 'waiting: an admin who signed nobody up is told nothing', pg.evaluate(W))
    b.done('waiting')

@test
def today(p):
    """something of theirs is on today: what, when and where, before the empty month and after the people who wait"""
    b = B(p); W = "() => window.__nextup.APP.views.plan.waits()"
    for size in (PHONE, WIDE):
        pg = b.fresh(size, people=False); tag = f'today {size[0]}'; b.press('#v-plan [data-do=planmonth][data-a="-1"]', 300); [b.pick(i) for i in ('G1', 'G2')]; b.press('#v-plan [data-do=planview][data-a=cal]', 250)
        def put(n, at='', where=''): b.press('#v-plan [data-do=planday][data-a="2026-03-16"]', 250) if not pg.locator('#v-plan [data-do=planaddon]:visible').count() else b.press('#v-plan [data-do=planaddon]', 250); pg.locator('.pld-choose button').nth(n).click(); pg.wait_for_timeout(250); pg.fill('#pld-from', at); pg.fill('#pld-place', where); b.press('#v-plan [data-do=plandatesave]', 300)
        put(0, '12:00', 'Sample library'); w = pg.evaluate(W); ok(w['title'] == 'Say aloha to Kimo', f'{tag}: people first', w)
        b.people(); b.step('Kimo Sample'); w = pg.evaluate(W); ok(w['title'] == 'Today: Speak at a library book club' and 'Noon, Sample library.' in w['html'] and 'Also' not in w['html'], f'{tag}: then what is on today, when and where', w)
        b.press('#v-plan [data-do=planview][data-a=cal]', 250); put(1); w = pg.evaluate(W); ok('Noon, Sample library. Also today: Ask a canoe club for ten minutes.' in w['html'] or w['title'] == 'Today: Ask a canoe club for ten minutes' and 'Any time.' in w['html'], f'{tag}: two of them', w)
        b.reload(False); pg.evaluate("window.__nextup.APP.go('next-up')"); pg.evaluate(W); pg.wait_for_timeout(500); ok((pg.evaluate(W) or {}).get('title', '').startswith('Today: '), f'{tag}: before My Plan was opened today'); pg.evaluate("window.__nextup.APP.verbs.plantoday()"); pg.wait_for_timeout(500)
        ok(b.text('#v-plan h1') == 'March calendar' and pg.evaluate("() => { const e = document.activeElement, r = e.getBoundingClientRect(); return (e.dataset.day || e.dataset.a) === '2026-03-16' && r.top >= 0 && r.bottom <= innerHeight; }"), f'{tag}: its button opens the calendar at today', b.focus())
    pg = b.fresh(WIDE, as_='NT', people=False); pg.evaluate(W); pg.wait_for_timeout(400); ok(pg.evaluate(W) is None, 'today: an admin with an empty month is told nothing', pg.evaluate(W))
    b.done('today')

@test
def morning_after(p):
    """something that was to bring new sign-ups is over: who signed up? For two days, until somebody is written down. All of the third round's three came back to a page that did not know of it"""
    b = B(p); W = "() => window.__nextup.APP.views.plan.waits()"
    for size in (PHONE, WIDE):
        pg = b.fresh(size, people=False); tag = f'morning after {size[0]}'; b.press('#v-plan [data-do=planmonth][data-a="-1"]', 300); b.pick('G1'); b.press('#v-plan [data-do=planview][data-a=cal]', 250)
        b.press('#v-plan [data-do=planday][data-a="2026-03-15"]', 250); pg.locator('.pld-choose button').first.click(); pg.wait_for_timeout(250); b.press('#v-plan [data-do=plandatesave]', 300)
        w = pg.evaluate(W); ok(w['title'] == 'Who signed up yesterday?' and 'Speak at a library book club. Also: Say aloha to Kimo.' in w['html'], f'{tag}: yesterday, and who waits', w)
        move = lambda d: (b.press('#v-plan .pld-e' if size[0] > 1000 else '#v-plan .pld-days .pld-e', 250), pg.fill('#pld-on', d), b.press('#v-plan [data-do=plandatesave]', 300))
        move('2026-03-14'); w = pg.evaluate(W); ok(w['title'] == 'Who signed up on Saturday?', f'{tag}: two days ago; whoever was signed up at another place that day does not answer it', w); b.reload(False); pg.evaluate(W); pg.wait_for_timeout(400); ok(pg.evaluate(W)['title'] == 'Who signed up on Saturday?', f'{tag}: the same after a reload')
        move('2026-03-13'); ok(pg.evaluate(W)['title'] == 'Say aloha to Kimo', f'{tag}: three days ago is not asked', pg.evaluate(W)); move('2026-03-16'); ok(pg.evaluate(W)['title'] == 'Say aloha to Kimo', f'{tag}: nor is today'); move('2026-03-15')
        b.press('#v-plan .pld-e' if size[0] > 1000 else '#v-plan .pld-days .pld-e', 250); ok(b.text('.pld-form .pld-who') == 'Write down who signed up' and not pg.evaluate(P.WIDER), f'{tag}: the event itself leads there too', b.text('.pld-form')); b.press('.pld-form .pld-who', 700)
        ok(b.text('#v-plan h1') == 'People you signed up' and pg.input_value('#pls-met') == 'Speak at a library book club' and b.focus() == 'INPUT pls-name-0', f'{tag}: the sheet is open, met there', [pg.input_value('#pls-met'), b.focus()]); b.act('signcancel'); pg.evaluate("window.__nextup.APP.go('next-up')"); pg.wait_for_timeout(250)
        pg.evaluate("window.__nextup.APP.verbs.signwrite('Speak at a library book club')"); pg.wait_for_timeout(700); b.sheet(('Ina Test', '808-555-0141')); b.save(); r = b.by('Ina Test'); ok(r['met'] == 'Speak at a library book club' and pg.evaluate(W)['title'] != 'Who signed up yesterday?', f'{tag}: from the front page; written down, it is not asked again', [r, pg.evaluate(W)])
    # what is on today is said too, whatever comes before it; and a list that was begun at another place keeps its place, and says so
    pg = b.fresh(WIDE, people=False); b.press('#v-plan [data-do=planmonth][data-a="-1"]', 300); [b.pick(i) for i in ('G1', 'G2')]; b.press('#v-plan [data-do=planview][data-a=cal]', 250)
    for d, n in (('2026-03-15', 0), ('2026-03-16', 1)): b.press(f'#v-plan [data-do=planday][data-a="{d}"]', 250); pg.locator('.pld-choose button').nth(n).click(); pg.wait_for_timeout(250); pg.fill('#pld-from', '17:00'); b.press('#v-plan [data-do=plandatesave]', 300)
    w = pg.evaluate(W); ok(w['title'] == 'Who signed up yesterday?' and 'Also: Say aloha to Kimo. Today: Ask a canoe club for ten minutes, 5 PM.' in w['html'], 'morning after: today is named with it', w)
    write = "window.__nextup.APP.verbs.signwrite('Speak at a library book club')"; b.people(); b.act('signmany'); b.fill(met='Ask a canoe club for ten minutes'); pg.evaluate(write); pg.wait_for_timeout(600); ok(pg.input_value('#pls-met') == 'Speak at a library book club' and not pg.locator('.pls-told').count(), 'morning after: an empty sheet is for the event that was pressed', pg.input_value('#pls-met'))
    b.fill(met='Ask a canoe club for ten minutes'); b.sheet(('Pua Test', '808-555-0142')); pg.wait_for_timeout(100); pg.evaluate(write); pg.wait_for_timeout(600); ok(pg.input_value('#pls-met') == 'Ask a canoe club for ten minutes' and pg.input_value('#pls-name-0') == 'Pua Test' and b.text('.pls-told') == 'You began this list at another place: Ask a canoe club for ten minutes. Save it, then add the people from Speak at a library book club.', 'morning after: one with names in it keeps its place, and says so', [pg.input_value('#pls-met'), b.text('.pls-told') if pg.locator('.pls-told').count() else ''])
    b.save(); w = pg.evaluate(W); ok(b.by('Pua Test')['met'] == 'Ask a canoe club for ten minutes' and w['title'] == 'Who signed up yesterday?', 'morning after: and yesterday is still asked', w); pg.evaluate(write); pg.wait_for_timeout(500); b.sheet(('Ina Test', '808-555-0143')); b.save(); w = pg.evaluate(W); ok(w['title'].startswith('Say aloha to') and 'Today: Ask a canoe club for ten minutes, 5 PM.' in w['html'], 'morning after: then the aloha, with today named', w)
    b.done('morning after')

@test
def put_right(p):
    """an event that moves takes its invitations along; "Not this time" can be put right the next day; the place somebody was met stays an answer"""
    b = B(p)
    for size in (PHONE, WIDE):
        pg = b.fresh(size, people=False); tag = f'put right {size[0]}'; b.pick('G1'); b.press('#v-plan [data-do=planview][data-a=cal]', 250); b.press('#v-plan [data-do=planday][data-a="2026-04-08"]', 250); pg.locator('.pld-choose button').first.click(); pg.wait_for_timeout(250); b.press('#v-plan [data-do=plandatesave]', 300)
        b.people(); b.add(name='Ina Test', phone='808-555-0141', call=True, met='Speak at a library book club'); b.step('Ina Test'); b.step('Ina Test'); ok(pg.input_value('#pls-to') == '', f'{tag}: the only event is not chosen for them'); b.fill(to='Speak at a library book club, Wed, April 8'); b.save()
        b.press('#v-plan [data-do=planview][data-a=cal]', 250); one = '#v-plan .pld-e' if size[0] > 1000 else '#v-plan .pld-days .pld-e'; b.press(one, 250); pg.fill('#pld-on', '2026-04-09'); b.press('#v-plan [data-do=plandatesave]', 400)
        ok(b.tied('Ina Test') == ['2026-04-08', '2026-04-09', True] and 'Ina was invited to the old day: let them know' in b.text('#undo'), f'{tag}: moved a day: invited to the new one, and it says to tell them', [b.tied('Ina Test'), b.text('#undo')])
        b.press(one, 250); pg.fill('#pld-on', '2026-05-06'); b.press('#v-plan [data-do=plandatesave]', 300); b.press('[data-do=plandateinto]', 700); ok(b.tied('Ina Test') == ['2026-04-08', '2026-05-06', True] and 'Ina was invited to the old day: let them know' in b.text('#undo'), f'{tag}: to another month too', [b.tied('Ina Test'), b.text('#undo')]); b.undo(); ok(b.tied('Ina Test') == ['2026-04-08', '2026-04-09', True], f'{tag}: and back with Undo', b.tied('Ina Test')); b.press(one, 250); pg.fill('#pld-on', '2026-05-06'); b.press('#v-plan [data-do=plandatesave]', 300); b.press('[data-do=plandateinto]', 700)
        pg.evaluate("window.__nextup.APP.verbs.hush()"); b.press(one, 250); pg.fill('#pld-place', 'Sample hall'); b.press('#v-plan [data-do=plandatesave]', 400); ok(not pg.locator('#undo').is_visible(), f'{tag}: a new place alone says nothing of it', b.text('#undo'))
        pg.evaluate(f"async id => {{ {KEEP} await k.signups.save({{ id }}, {{ invited_on: '2026-03-10', invited_id: '', invited_day: '', knows_off: false, invited_to: 'Speak at a library book club, Sat, March 14' }}); }}", b.by('Ina Test')['id']); b.reload(False)      # to one that is over
        b.people(); b.card('Ina Test').locator('[data-do=signnot]').click(); pg.wait_for_timeout(350); b.reload(False); b.people(); c = b.card('Ina Test'); ok('didn’t come. They did come' in ' '.join(c.inner_text().split()), f'{tag}: the next day it can be put right on the card', c.inner_text()); c.locator('[data-do=signdid]').click(); pg.wait_for_timeout(350)
        r = b.by('Ina Test'); ok(r['came_on'] == '2026-03-14' and r['invited_to'] == 'Speak at a library book club, Sat, March 14' and not r['missed_on'] and not r['missed_to'] and 'Came to Speak at a library book club, Sat, March 14' in b.card('Ina Test').inner_text(), f'{tag}: they came to that very thing', r); b.undo(); r = b.by('Ina Test'); ok(r['missed_on'] and not r['came_on'], f'{tag}: and Undo', r)
        b.press('#v-plan [data-do=planview][data-a=list]', 250); b.press('#v-plan [data-do=planmonth][data-a="1"]', 250) if 'May' not in b.text('#v-plan .pl-month') else None; b.pick('G1'); b.people(); b.open_card(b.by('Ina Test')['id']); ok(pg.input_value('#pls-met') == 'Speak at a library book club' and not pg.locator('#pls-other').is_visible(), f'{tag}: an idea taken out of the plan is still where they met', pg.input_value('#pls-met')); b.act('signcancel')
    # words with no day in them: it is the day it is written down, as with They came
    pg = b.fresh(WIDE); b.card('Keoni').locator('[data-do=signnot]').click(); pg.wait_for_timeout(350); b.card('Keoni').locator('[data-do=signdid]').click(); pg.wait_for_timeout(350); r = b.by('Keoni Madeup'); ok(r['came_on'] == '2026-03-16' and r['invited_on'] < '2026-03-16', 'put right: with no day known, not the day they were invited', r)
    b.done('put right')

@test
def off_its_day(p):
    """an event is taken off its day: the page names who was invited to it, and nobody is asked whether they came before that day"""
    b = B(p)
    for size in (WIDE, PHONE):
        pg = b.fresh(size); tag = f'off its day {size[0]}'; who = b.rows()[0]; to = 'Speak at a library book club, Tue, April 21'; card = lambda: b.card(who['name'].split()[0])
        pg.evaluate("window.__nextup.APP.verbs.planview('list')"); pg.wait_for_timeout(300); b.pick('G1') if pg.locator('#v-plan [data-do=planpick][data-a=G1][aria-pressed=false]').count() else None
        pg.evaluate(f"async ([id, to]) => {{ {KEEP} await k.signups.save({{ id }}, {{ invited_on: '2026-03-10', invited_to: to, came_on: '', missed_on: '' }}); const p = (await k.plans.read()).rows.find(r => r.idea_id === 'G1' && !r.removed_at); await k.dates.save({{ id: crypto.randomUUID(), pick_id: p.id, removed_at: null }}, {{ on: '2026-04-21', from: '', to: '', place: '' }}); }}", [who['id'], to]); b.reload(False)
        b.people(); ok(to in card().inner_text() and not card().locator('[data-do=signstep]', has_text='They came').count(), f'{tag}: invited, and the day is not here yet', card().inner_text())
        pg.evaluate("window.__nextup.APP.verbs.planview('list')"); pg.wait_for_timeout(300); b.press('#v-plan .pl-row[data-id=G1] .pld-lines [data-do=plandate]', 250); b.press('#v-plan [data-do=plandateremove]', 400); ok(f"{who['name'].split()[0]} was invited to it: let them know" in b.text('#undo'), f'{tag}: taken off, it says who was invited', b.text('#undo'))
        b.people(); ok(to in card().inner_text() and not card().get_by_text('They came', exact=True).count(), f'{tag}: and does not ask whether they came', card().inner_text())
    # the day of an event is put right, to one before the invitation was written down; and one in the next year
    b.fresh(WIDE); who = b.rows()[0]
    for on, to, came in (('2026-03-16', 'Sat, March 14', True), ('2026-03-16', 'Mon, March 16', True), ('2026-03-16', 'Tue, March 17', False), ('2026-03-16', 'Tue, January 5', False), ('2026-03-01', 'Sun, March 1', True)):
        b.pg.evaluate(f"async ([id, on, to]) => {{ {KEEP} await k.signups.save({{ id }}, {{ invited_on: on, invited_to: 'Book club, ' + to, came_on: '', missed_on: '' }}); }}", [who['id'], on, to]); b.reload(False); b.people(); n = b.card(who['name'].split()[0]).get_by_text('They came', exact=True).count(); ok(bool(n) == came, f'off its day: {to}: They came is {"" if came else "not "}offered', b.card(who['name'].split()[0]).inner_text())
    b.done('off its day')

@test
def let_them_know(p):
    """somebody was invited, and then the day changed: the card says it until the coordinator says that they know, whichever way it changed, and so does the front page"""
    b = B(p); W = "async () => { const s = await import('./nextup2/signups.js'); return s.waits(); }"
    for size in (WIDE, PHONE):
        pg = b.fresh(size); tag = f'let them know {size[0]}'; who = b.rows()[0]; name = who['name'].split()[0]; card = lambda: b.card(name); news = lambda: ' '.join(card().locator('.pls-news').inner_text().split()) if card().locator('.pls-news').count() else ''
        lst = lambda: (pg.evaluate("window.__nextup.APP.verbs.planview('list')"), pg.wait_for_timeout(300)); lst(); b.pick('G1') if pg.locator('#v-plan [data-do=planpick][data-a=G1][aria-pressed=false]').count() else None
        pg.evaluate(f"async id => {{ {KEEP} for (const r of await k.signups.read('2026-03-16')) await k.signups.save({{ id: r.id }}, {{ welcomed_on: '2026-03-02' }}); await k.signups.save({{ id }}, {{ invited_on: '2026-03-10', invited_to: 'Speak at a library book club, Tue, April 21', came_on: '', missed_on: '' }}); const p = (await k.plans.read()).rows.find(r => r.idea_id === 'G1' && !r.removed_at); await k.dates.save({{ id: crypto.randomUUID(), pick_id: p.id, removed_at: null }}, {{ on: '2026-04-21', from: '', to: '', place: '' }}); }}", who['id']); b.reload(False)
        b.people(); ok(news() == '', f'{tag}: nothing has changed yet', news()); opened = lambda: b.press('#v-plan .pl-row[data-id=G1] .pld-lines [data-do=plandate]', 250); to = lambda on: (lst(), opened(), pg.fill('#pld-on', on), b.press('#v-plan [data-do=plandatesave]', 400))
        to('2026-04-23'); b.reload(False); b.people(); ok(news() == f'The day has changed. Let {name} know. They know now' and 'Thu, April 23' in card().inner_text(), f'{tag}: another day: the card says so, after a reload too', news())
        w = pg.evaluate(W); ok(w and w['title'] == f'Let {name} know' and 'has changed' in w['html'], f'{tag}: and the front page', w); to('2026-04-21'); b.people(); ok(news() == '', f'{tag}: moved back: there is nothing to tell', news())
        to('2026-04-23'); b.people(); card().locator('[data-do=signheard]').click(); pg.wait_for_timeout(350); ok(news() == '' and (pg.evaluate(W) or {'title': ''})['title'] != f'Let {name} know', f'{tag}: They know now: it is gone, there and on the front page', news()); b.undo(); ok('The day has changed' in news(), f'{tag}: with Undo it is back', news()); card().locator('[data-do=signheard]').click(); pg.wait_for_timeout(350)
        lst(); b.pick('G1', 300); b.people(); ok(news().startswith('It is off your calendar.'), f'{tag}: the idea is taken out of the plan', news()); card().locator('[data-do=signheard]').click(); pg.wait_for_timeout(350); ok(news() == '', f'{tag}: told', news()); lst(); b.pick('G1', 300); b.people(); ok(news().startswith('It is on your calendar again.'), f'{tag}: and it is on again', news()); card().locator('[data-do=signheard]').click(); pg.wait_for_timeout(350); ok(news() == '', f'{tag}: told that too', news())
        lst(); opened(); b.press('#v-plan [data-do=plandateremove]', 400); b.people(); ok(news().startswith('It is off your calendar.'), f'{tag}: taken off its day', news()); wide = pg.evaluate('document.documentElement.scrollWidth > innerWidth'); ok(not wide, f'{tag}: nothing is wider than the screen')
        pg.evaluate(f"async id => {{ {KEEP} await k.signups.save({{ id }}, {{ invited_id: '', invited_day: '', invited_to: 'Coffee, Thu, April 30' }}); }}", who['id']); b.reload(False); b.people(); ok(news() == '', f'{tag}: something of their own words is on no calendar, and nothing is said of it', news())
        pg.add_init_script("window.__seen = new Set(); new MutationObserver(() => document.querySelectorAll('h1').forEach(h => window.__seen.add(h.textContent.trim()))).observe(document, { childList: true, subtree: true });")
        pg.evaluate("location.hash = 'next-up'"); pg.reload(); pg.wait_for_function("window.__seen.size && document.querySelector('.nx-try')"); pg.wait_for_timeout(900); seen = pg.evaluate('[...window.__seen]'); ok(seen and not any(x.startswith('Let ') for x in seen), f'{tag}: while the front page is still reading, it never says that something changed', seen)
    b.done('let them know')

@test
def still_to_tell(p):
    """what a reviewer found in "let them know": it kept silent when the idea had been worded anew, when the person was off the list while the day changed, and when the form was open meanwhile (25 December)"""
    b = B(p); W = "async () => { const s = await import('./nextup2/signups.js'); return s.waits(); }"
    for size in (PHONE, WIDE):
        pg = b.fresh(size); tag = f'still to tell {size[0]}'; who = b.rows()[0]; name = who['name'].split()[0]; card = lambda: b.card(name); view = lambda v: (pg.evaluate(f"window.__nextup.APP.verbs.planview('{v}')"), pg.wait_for_timeout(300)); news = lambda: ' '.join(card().locator('.pls-news').inner_text().split()) if card().locator('.pls-news').count() else ''
        row = lambda: next(r for r in b.rows() if r['id'] == who['id']); line = '#v-plan .pl-list .pld-lines [data-do=plandate]'
        def to(on): view('list'); b.press(line, 250); pg.fill('#pld-on', on); b.press('#v-plan [data-do=plandatesave]', 450)
        view('list'); b.stage(0) if hasattr(b, 'stage') else None
        pg.evaluate(f"async id => {{ {KEEP} for (const r of await k.signups.read('2026-03-16')) await k.signups.save({{ id: r.id }}, {{ welcomed_on: '2026-03-02' }}); await k.signups.save({{ id }}, {{ invited_on: '2026-03-10', invited_to: 'Talk with my neighbors, Mon, April 20', came_on: '', missed_on: '' }}); const pick = {{ id: crypto.randomUUID(), month: '2026-04-01', idea_id: null, own_title: 'Talk with my neighbors', own_stage: 'g', own_builds: 'leaders', removed_at: null }}; await k.plans.save(pick, {{ amount: '' }}); await k.dates.save({{ id: crypto.randomUUID(), pick_id: pick.id, removed_at: null }}, {{ on: '2026-04-20', from: '', to: '', place: '' }}); }}", who['id']); b.reload(False); view('list')
        b.press('#v-plan .pl-list [data-do=planedit]', 300); pg.fill('#pl-fix', 'Talk with my street'); b.press('#v-plan .pl-fix .btn', 900); view('people'); ok('Invited to Talk with my street, Mon, April 20' in card().inner_text() and row()['invited_day'] == '2026-04-20' and news() == '', f'{tag}: the idea is worded anew: the invitation has the new words, and there is nothing to tell', [row(), news()])
        to('2026-04-27'); b.reload(False); view('people'); ok('Invited to Talk with my street, Mon, April 27' in card().inner_text() and news() == f'The day has changed. Let {name} know. They know now', f'{tag}: then the day changes, and the card says so', [row(), news()])
        card().locator('[data-do=signheard]').click(); pg.wait_for_timeout(300); pg.evaluate(f"async id => {{ {KEEP} await k.signups.save({{ id }}, {{ removed_at: '2026-03-16T19:00:00Z' }}); }}", who['id']); b.reload(False); to('2026-04-28'); pg.evaluate(f"async id => {{ {KEEP} await k.signups.save({{ id }}, {{ removed_at: null }}); }}", who['id']); b.reload(False); view('people'); ok('Talk with my street, Tue, April 28' in card().inner_text() and news().startswith('The day has changed.'), f'{tag}: off the list while the day changed, and brought back: the card says so', [row(), news()])
        pg.evaluate(f"async id => {{ {KEEP} await k.signups.save({{ id }}, {{ invited_on: '', invited_id: '', invited_day: '', knows_off: false, invited_to: '' }}); }}", who['id']); b.reload(False); view('people'); card().locator('[data-do=signstep]').click(); pg.wait_for_timeout(300); pg.select_option('#pls-to', label='Talk with my street, Tue, April 28'); to('2026-04-29'); view('people'); b.save()
        ok('Talk with my street, Wed, April 29' in card().inner_text() and row()['invited_day'] == '2026-04-28' and news().startswith('The day has changed.'), f'{tag}: chosen in an open form, and the day changed before it was saved: the new day, and the card says that they heard the old one', [row(), news()])
        pg.evaluate(f"async id => {{ {KEEP} await k.signups.save({{ id }}, {{ ok_call: false, ok_text: false, ok_email: false }}); }}", who['id']); b.reload(False); view('people'); w = pg.evaluate(W); ok(f'Let {name} know in person.' in news() and w and w['title'] == f'Let {name} know' and f'Tell {name} in person.' in w['html'], f'{tag}: whoever said yes to nothing is told in person, and both places say so', [news(), w])
        pg.evaluate(f"async id => {{ {KEEP} await k.signups.save({{ id }}, {{ came_on: '2026-03-15' }}); }}", who['id']); b.reload(False); view('people'); ok(news() == '', f'{tag}: whoever came needs no word of it', news())
        b.act('signadd'); b.fill(name='Em Test', email='abc@'); b.save(); at = pg.evaluate("document.activeElement.id"); pg.keyboard.type('example.test'); ok(at == 'pls-email' and pg.input_value('#pls-email') == 'abc@example.test', f'{tag}: an email that is not whole: the rest is typed after it', [at, pg.input_value('#pls-email')])
    b.done('still to tell')

@test
def tied_to_it(p):
    """an invitation is tied to its event, not to the words and the day it had: whatever is done to the event, in any order and with any form open, the card shows it as it stands, and says that somebody has to hear
    of it exactly when what they last heard is not so any more (the second look of 25 December, F and G)"""
    b = B(p)
    for size in (PHONE, WIDE):
        pg = b.fresh(size, people=False); tag = f'tied to it {size[0]}'; view = lambda v: (pg.evaluate(f"window.__nextup.APP.verbs.planview('{v}')"), pg.wait_for_timeout(300)); lines = '#v-plan .pl-list .pld-lines [data-do=plandate]'
        def news(n): c = b.card(n).locator('.pls-news'); return ' '.join(c.inner_text().split()) if c.count() else ''
        said = lambda n: ' '.join(b.card(n).inner_text().split())
        def change(on, at=0): view('list'); pg.locator(lines).nth(at).click(); pg.wait_for_timeout(250); pg.fill('#pld-on', on); b.press('#v-plan [data-do=plandatesave]', 450)
        def off(at=0): view('list'); pg.locator(lines).nth(at).click(); pg.wait_for_timeout(250); b.press('#v-plan [data-do=plandateremove]', 450)
        def dated(on): pg.evaluate(f"async on => {{ {KEEP} const p = (await k.plans.read()).rows.find(r => r.own_title && !r.removed_at); await k.dates.save({{ id: crypto.randomUUID(), pick_id: p.id, removed_at: null }}, {{ on, from: '', to: '', place: '' }}); }}", on); b.reload(False)
        def reword(to): view('list'); b.press('#v-plan .pl-list [data-do=planedit]', 300); pg.fill('#pl-fix', to); b.press('#v-plan .pl-fix .btn', 900)
        def begin(n): view('people'); b.card(n).locator('[data-b=welcomed_on]').click() if b.card(n).locator('[data-b=welcomed_on]').count() else None; pg.wait_for_timeout(1300); b.card(n).locator('[data-b=invited_on]').click(); pg.wait_for_timeout(300)
        pg.evaluate(f"async () => {{ {KEEP} await k.plans.save({{ id: crypto.randomUUID(), month: '2026-04-01', idea_id: null, own_title: 'Talk with my neighbors', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }}); }}"); b.reload(False); dated('2026-04-20')
        # F: the form is open, the day changes, then the idea is worded anew
        begin('Kimo'); b.fill(to='Talk with my neighbors, Mon, April 20'); change('2026-04-27'); reword('Talk with my street'); view('people'); b.save(); ok('Invited to Talk with my street, Mon, April 27' in said('Kimo') and news('Kimo').startswith('The day has changed.'), f'{tag}: a form open while the day and the words changed', said('Kimo'))
        change('2026-04-29'); view('people'); ok('Invited to Talk with my street, Wed, April 29' in said('Kimo') and news('Kimo').startswith('The day has changed.'), f'{tag}: and it hears of the next change', said('Kimo'))
        # G: another date is put on the old day, somebody is asked to that one, and it is taken off
        dated('2026-04-20'); begin('Lani'); b.fill(to='Talk with my street, Mon, April 20'); off(0); view('people'); b.save(); ok('Invited to Talk with my street, Mon, April 20' in said('Lani') and news('Lani').startswith('It is off your calendar.'), f'{tag}: taken off before it was saved: that event, and not the one that left the day long ago', said('Lani'))
        ok('Wed, April 29' in said('Kimo'), f'{tag}: the other one is as it was', said('Kimo')); dated('2026-04-20'); view('people'); ok(news('Lani') == '', f'{tag}: written on that day again, it is the same to them', said('Lani')); change('2026-04-21'); view('people'); ok('Tue, April 21' in said('Lani') and news('Lani').startswith('The day has changed.'), f'{tag}: and they hear when that one moves', said('Lani'))
        # the card itself is open, with something typed, while the event changes
        view('people'); b.open_card(b.by('Kimo Sample')['id']); pg.fill('#pls-note', 'Likes mornings'); change('2026-04-30', 1); view('people'); ok(pg.input_value('#pls-note') == 'Likes mornings', f'{tag}: what is typed on the card stays'); b.save(); ok('Thu, April 30' in said('Kimo') and news('Kimo').startswith('The day has changed.') and b.by('Kimo Sample')['note'] == 'Likes mornings', f'{tag}: saved, with the day the event has now', said('Kimo'))
        # put right on the card: it was the other event
        b.open_card(b.by('Kimo Sample')['id']); pg.select_option('#pls-tied', label='Talk with my street, Tue, April 21'); b.save(); ok('Tue, April 21' in said('Kimo') and news('Kimo') == '', f'{tag}: another event chosen on the card: that one, and nothing to tell', said('Kimo'))
        # to another month and back, with a form open
        b.card('Lani').locator('[data-do=signheard]').click(); pg.wait_for_timeout(300); b.card('Lani').locator('[data-do=signnot]').click(); pg.wait_for_timeout(300); begin('Lani'); b.fill(to='Talk with my street, Thu, April 30'); view('list'); pg.locator(lines).nth(1).click(); pg.wait_for_timeout(250); pg.fill('#pld-on', '2026-05-07'); b.press('#v-plan [data-do=plandatesave]', 300); b.press('[data-do=plandateinto]', 800); view('people'); b.save()
        ok('Thu, May 7' in said('Lani') and news('Lani').startswith('The day has changed.'), f'{tag}: chosen in April, and it went to May before it was saved', said('Lani')); b.reload(False); view('people'); ok('Thu, May 7' in said('Lani') and 'Tue, April 21' in said('Kimo'), f'{tag}: the same after a reload', [said('Lani'), said('Kimo')])
        # Undo of an older step, after the event went elsewhere
        b.card('Lani').locator('[data-do=signnot]').click(); pg.wait_for_timeout(300); b.undo(); ok('Thu, May 7' in said('Lani') and news('Lani') != '', f'{tag}: Not this time, and Undo: invited as before', said('Lani')); ok(not pg.evaluate('document.documentElement.scrollWidth > innerWidth'), f'{tag}: nothing is wider than the screen')
        # the day they heard, and a new date on it: the same event to them. Two people, one of whom knows. And their own words are never taken for an event
        pg = b.fresh(size, people=False); pg.evaluate(f"async () => {{ {KEEP} await k.plans.save({{ id: crypto.randomUUID(), month: '2026-04-01', idea_id: null, own_title: 'Talk with my street', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }}); }}"); b.reload(False); dated('2026-04-20')
        for n in ('Kimo', 'Lani'): begin(n); b.fill(to='Talk with my street, Mon, April 20'); b.save()
        change('2026-04-27'); view('people'); b.card('Lani').locator('[data-do=signheard]').click(); pg.wait_for_timeout(300); change('2026-04-29'); view('people'); ok(news('Kimo') and news('Lani'), f'{tag}: a second change: both have to hear', [news('Kimo'), news('Lani')])
        change('2026-04-20'); view('people'); ok(not news('Kimo') and news('Lani').startswith('The day has changed.'), f'{tag}: back on the first day: only the one who had been told of another', [news('Kimo'), news('Lani')])
        change('2026-04-27'); off(); dated('2026-04-20'); view('people'); ok('Mon, April 20' in said('Kimo') and not news('Kimo'), f'{tag}: moved, taken off, and written down on the day they had heard: nothing to tell', [said('Kimo'), said('Lani')])
        b.card('Kimo').locator('[data-do=signnot]').click(); pg.wait_for_timeout(300); begin('Kimo'); b.fill(to='*', other='Talk with my street, Mon, April 20'); b.save(); b.reload(False); change('2026-04-22'); view('people'); ok('Talk with my street, Mon, April 20' in said('Kimo') and not news('Kimo') and b.by('Kimo Sample')['invited_id'] == '', f'{tag}: their own words stay theirs', said('Kimo'))
        # the choice that stands there already is what they heard, too: the ordinary case, several people asked to one event. And another event chosen on the card
        change('2026-04-23'); b.card('Lani').locator('[data-do=signnot]').click() if view('people') and b.card('Lani').locator('[data-do=signnot]').count() else None; pg.wait_for_timeout(300); begin('Lani'); b.fill(to='Talk with my street, Thu, April 23'); b.save()
        b.add(name='Cy Test', phone='8085550146', call=True); begin('Cy'); ok('April 23' in pg.evaluate("document.querySelector('#pls-to').selectedOptions[0].textContent"), f'{tag}: what the last person was asked to stands there'); change('2026-04-24'); view('people'); b.save(); ok('Fri, April 24' in said('Cy') and news('Cy').startswith('The day has changed.'), f'{tag}: not touched, and the day changed before it was saved: that is said', said('Cy'))
        b.add(name='Di Test', phone='8085550147', call=True); begin('Di'); b.act('signcancel'); change('2026-04-25'); begin('Di'); b.save(); ok('Sat, April 25' in said('Di') and not news('Di'), f'{tag}: cancelled and begun again: the day it has now', said('Di')); ok(pg.evaluate("import('./nextup2/keep.js').then(k => k.unsent())") is False, f'{tag}: a form that was only opened is nothing that signing out has to ask about')
        dated('2026-04-28'); view('people'); b.open_card(b.by('Di Test')['id']); pg.select_option('#pls-tied', label='Talk with my street, Tue, April 28'); change('2026-04-29', 1); view('people'); b.save(); ok('Wed, April 29' in said('Di') and news('Di').startswith('The day has changed.'), f'{tag}: another event chosen on the card, which moved before it was saved', said('Di')); off(1); change('2026-04-22')
        # a card from before: words alone, and what they last heard
        pg.evaluate(f"async id => {{ {KEEP} const l = (await import('./nextup2/keep.js')), r = (await k.signups.read('2026-03-16')).find(r => r.id === id); await k.signups.save({{ id }}, {{ invited_on: '2026-03-10', invited_id: undefined, invited_day: undefined, knows_off: undefined, invited_to: 'Talk with my street, Wed, April 22', heard: 'Talk with my street, Mon, April 20' }}); }}", b.by('Kimo Sample')['id']); b.reload(False); view('people'); ok('Wed, April 22' in said('Kimo') and news('Kimo').startswith('The day has changed.') and b.by('Kimo Sample')['invited_day'] == '2026-04-20', f'{tag}: a card from before is tied, and keeps what they had heard', [said('Kimo'), b.by('Kimo Sample')])
    b.done('tied to it')

@test
def left_open(p):
    """a form that was left with something typed in it, or with nothing, while the event it names moves, goes off and is written down again: only what was changed by hand is kept, and the rest is the card as it is by
    then (the third look of 25 December)"""
    b = B(p)
    for size in (PHONE, WIDE):
        pg = b.fresh(size, people=False); tag = f'left open {size[0]}'; view = lambda v: (pg.evaluate(f"window.__nextup.APP.verbs.planview('{v}')"), pg.wait_for_timeout(300)); lines = '#v-plan .pl-list .pld-lines [data-do=plandate]'
        def news(n): c = b.card(n).locator('.pls-news'); return ' '.join(c.inner_text().split()) if c.count() else ''
        said = lambda n: ' '.join(b.card(n).inner_text().split())
        def change(on, at=0): view('list'); pg.locator(lines).nth(at).click(); pg.wait_for_timeout(250); pg.fill('#pld-on', on); b.press('#v-plan [data-do=plandatesave]', 450); view('people')
        def off(at=0): view('list'); pg.locator(lines).nth(at).click(); pg.wait_for_timeout(250); b.press('#v-plan [data-do=plandateremove]', 450); view('people')
        def dated(on): pg.evaluate(f"async on => {{ {KEEP} const p = (await k.plans.read()).rows.find(r => r.own_title && !r.removed_at); await k.dates.save({{ id: crypto.randomUUID(), pick_id: p.id, removed_at: null }}, {{ on, from: '', to: '', place: '' }}); }}", on); b.reload(False); view('people')
        def begin(n): b.card(n).locator('[data-b=welcomed_on]').click() if b.card(n).locator('[data-b=welcomed_on]').count() else None; pg.wait_for_timeout(1300); b.card(n).locator('[data-b=invited_on]').click(); pg.wait_for_timeout(300)
        def note(n, t): b.open_card(b.by(n)['id']); pg.fill('#pls-note', t)
        def again(): b.card('Kimo').locator('[data-do=signnot]').click(); pg.wait_for_timeout(300); begin('Kimo'); b.fill(to='Talk with my street, Mon, April 20'); b.save()
        pg.evaluate(f"async () => {{ {KEEP} await k.plans.save({{ id: crypto.randomUUID(), month: '2026-04-01', idea_id: null, own_title: 'Talk with my street', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }}); }}"); b.reload(False); dated('2026-04-20')
        begin('Kimo'); b.fill(to='Talk with my street, Mon, April 20'); b.save()
        # moved, a note begun, taken off, and the same idea on that new day again: they still have to hear
        change('2026-04-27'); note('Kimo Sample', 'Likes mornings'); off(); dated('2026-04-27'); ok(pg.input_value('#pls-note') == 'Likes mornings', f'{tag}: the note is there still'); b.save()
        ok('Mon, April 27' in said('Kimo') and news('Kimo').startswith('The day has changed.') and b.by('Kimo Sample')['note'] == 'Likes mornings', f'{tag}: a note saved later does not say that they know', [said('Kimo'), b.by('Kimo Sample')])
        # the other way: written down again on the day they had heard
        change('2026-04-20'); again(); note('Kimo Sample', 'Has a van'); change('2026-04-27'); off(); dated('2026-04-20'); b.save(); ok('Mon, April 20' in said('Kimo') and not news('Kimo') and b.by('Kimo Sample')['note'] == 'Has a van', f'{tag}: nor does it put them back on the one that is off', [said('Kimo'), b.by('Kimo Sample')])
        # a step is taken back while something is typed on the card
        b.card('Kimo').locator('[data-do=signnot]').click(); pg.wait_for_timeout(300); note('Kimo Sample', 'Has two vans'); pg.evaluate('window.__nextup.APP.undo()'); pg.wait_for_timeout(700); b.save(); ok('Invited to Talk with my street, Mon, April 20' in said('Kimo') and b.by('Kimo Sample')['note'] == 'Has two vans', f'{tag}: Undo of the step, then Save: they are invited still', [said('Kimo'), b.by('Kimo Sample')])
        # typed and put back: nothing is kept
        note('Kimo Sample', 'x'); pg.fill('#pls-note', 'Has two vans'); ok(pg.evaluate("import('./nextup2/keep.js').then(k => k.unsent())") is False, f'{tag}: typed and put back is nothing unsaved'); b.act('signcancel')
        # "I invited them", left, and pressed again: on the same day the day they heard stays, on a later one it is a new invitation
        again(); begin('Lani'); ok('April 20' in pg.evaluate("document.querySelector('#pls-to').selectedOptions[0].textContent"), f'{tag}: the last event stands there'); b.act('signadd'); b.act('signcancel'); change('2026-04-21'); begin('Lani'); b.save(); ok('Tue, April 21' in said('Lani') and news('Lani').startswith('The day has changed.'), f'{tag}: left, and pressed again the same day: what they heard then', said('Lani'))
        b.card('Lani').locator('[data-do=signnot]').click(); pg.wait_for_timeout(300); begin('Lani'); b.act('signadd'); b.act('signcancel'); pg.evaluate("import('./nextup2/keep.js').then(k => { const l = Object.values(k.mine().signBegun || {}); l.forEach(o => { o.at = '2026-03-10'; }); k.saveMine(); return l.length; })"); change('2026-04-22'); begin('Lani'); b.save(); ok('Wed, April 22' in said('Lani') and not news('Lani'), f'{tag}: pressed again days later: the day it has now', said('Lani'))
        # a form open since yesterday, and the event chosen in it today: that is the day of it
        b.card('Lani').locator('[data-do=signnot]').click(); pg.wait_for_timeout(300); begin('Lani'); b.fill(to='*', other='Tea'); pg.evaluate("import('./nextup2/keep.js').then(k => { const t = k.mine().typed; for (const x in t) if (x.startsWith('signup:invite')) t[x] = JSON.stringify({ ...JSON.parse(t[x]), at: '2026-03-10' }); k.saveMine(); })"); b.fill(to='Talk with my street, Wed, April 22'); b.act('signadd'); b.act('signcancel'); change('2026-04-23'); begin('Lani'); b.save()
        ok('Thu, April 23' in said('Lani') and news('Lani').startswith('The day has changed.'), f'{tag}: open since yesterday, chosen today, and then it moved: that is said', said('Lani'))
        # two dates on one day, theirs is taken off, and the page is opened anew with the card open: the card is drawn again when it goes to the other one
        dated('2026-04-23'); b.card('Kimo').locator('[data-do=signnot]').click(); pg.wait_for_timeout(300); begin('Kimo'); first = pg.evaluate("[...document.querySelectorAll('#pls-to option')].filter(o => o.textContent.includes('April 23')).map(o => o.value)"); pg.select_option('#pls-to', value=first[0]); b.save()
        note('Kimo Sample', 'Two of them'); pg.evaluate(f"async id => {{ {KEEP} await k.dates.save({{ id }}, {{ removed_at: new Date().toISOString() }}); }}", first[0]); b.reload(False); pg.fill('#pls-note', 'One of them'); b.save()
        ok(b.by('Kimo Sample')['invited_id'] == first[1] and not news('Kimo') and b.by('Kimo Sample')['note'] == 'One of them', f'{tag}: a note typed after that leaves them on the one that is there', [first, said('Kimo'), b.by('Kimo Sample')])
        # a place in their own words, while nothing is picked, and then something is
        pg = b.fresh(size); i = b.by('Kimo Sample')['id']; pg.evaluate(f"async id => {{ {KEEP} for (const r of (await k.plans.read()).rows.filter(r => !r.removed_at)) await k.plans.save(r, {{ removed_at: new Date().toISOString() }}); await k.signups.save({{ id }}, {{ met: '' }}); }}", i); b.reload(False); view('people'); b.open_card(i); alone = not pg.locator('#pls-met').count(); pg.fill('#pls-other', 'Swap meet'); view('list'); b.pick('G1'); view('people'); b.save(); ok(alone and b.by('Kimo Sample')['met'] == 'Swap meet', f'{tag}: a place typed before anything was picked is saved', [alone, b.by('Kimo Sample')['met']])
    b.done('left open')

@test
def over_and_undone(p):
    """an event that is over: nobody has to hear of it, and the line at the foot of the page does not say so either. And a step is taken back after the list was read again"""
    b = B(p)
    for size in (PHONE, WIDE):
        pg = b.fresh(size, people=False); tag = f'over {size[0]}'; march = lambda: b.press('#v-plan [data-do=planmonth][data-a="-1"]', 300) if 'March' not in b.text('#v-plan .pl-month') else None
        view = lambda v: (pg.evaluate(f"window.__nextup.APP.verbs.planview('{v}')"), pg.wait_for_timeout(300)); foot = lambda: b.text('#undo')
        def news(): c = b.card('Kimo').locator('.pls-news'); return ' '.join(c.inner_text().split()) if c.count() else ''
        def date(): view('list'); march(); pg.locator('#v-plan .pl-row[data-id=G1] .pld-lines [data-do=plandate]').first.click(); pg.wait_for_timeout(250)
        def change(on): date(); pg.fill('#pld-on', on); b.press('#v-plan [data-do=plandatesave]', 450); t = foot(); view('people'); return t
        march(); b.pick('G1') if pg.locator('#v-plan [data-do=planpick][data-a=G1][aria-pressed=false]').count() else None
        pg.evaluate(f"async id => {{ {KEEP} const p = (await k.plans.read()).rows.find(r => r.idea_id === 'G1' && r.month === '2026-03-01' && !r.removed_at), d = crypto.randomUUID(); await k.dates.save({{ id: d, pick_id: p.id, removed_at: null }}, {{ on: '2026-03-20', from: '', to: '', place: '' }}); await k.signups.save({{ id }}, {{ invited_on: '2026-03-10', invited_id: d, invited_day: '2026-03-20', knows_off: false, invited_to: 'Speak at a library book club, Fri, March 20', came_on: '', missed_on: '' }}); }}", b.by('Kimo Sample')['id']); b.reload(False)
        t = change('2026-03-24'); ok('let them know' in t and news(), f'{tag}: another day that is still to come: both say it', [t, news()])
        t = change('2026-03-11'); ok('let them know' in t and news().startswith('The day has changed.'), f'{tag}: put right to a day that is over, and they still wait for the 20th: both say it', [t, news()])
        pg.evaluate(f"async id => {{ {KEEP} await k.signups.save({{ id }}, {{ invited_day: '2026-03-11', invited_to: 'Speak at a library book club, Wed, March 11' }}); }}", b.by('Kimo Sample')['id']); b.reload(False)
        t = change('2026-03-12'); ok('let them know' not in t and not news(), f'{tag}: both days are over: neither says it', [t, news()])
        b.card('Kimo').locator('[data-do=signnot]').click(); pg.wait_for_timeout(300); pg.evaluate("import('./nextup2/signups.js').then(m => m.load())"); pg.evaluate('window.__nextup.APP.undo()'); pg.wait_for_timeout(700); ok('Invited to Speak at a library book club' in b.card('Kimo').inner_text() and b.by('Kimo Sample')['invited_on'] == '2026-03-10', f'{tag}: the list was read again, and Undo still takes the step back on the card', b.card('Kimo').inner_text())
        date(); b.press('#v-plan [data-do=plandateremove]', 450); t = foot(); view('people'); ok('off that day' in t and 'let them know' not in t and not news(), f'{tag}: over, and taken off: neither says it', [t, news()])
    b.done('over and undone')

@test
def by_another_month(p):
    """an event is taken off, and the same idea comes back to that day by way of another month: the card knows it at once, and not only when the page is opened again (the random test of 25 December)"""
    b = B(p)
    for size in (PHONE, WIDE):
        pg = b.fresh(size, people=False); tag = f'by another month {size[0]}'; lines = '#v-plan .pl-list .pld-lines [data-do=plandate]'; view = lambda v: (pg.evaluate(f"window.__nextup.APP.verbs.planview('{v}')"), pg.wait_for_timeout(300))
        def news(): c = b.card('Kimo').locator('.pls-news'); return ' '.join(c.inner_text().split()) if c.count() else ''
        said = lambda: ' '.join(b.card('Kimo').inner_text().split())
        def date(): view('list'); pg.locator(lines).first.click(); pg.wait_for_timeout(250)
        def off(): date(); b.press('#v-plan [data-do=plandateremove]', 450)
        def into(on): date(); pg.fill('#pld-on', on); b.press('#v-plan [data-do=plandatesave]', 300); b.press('[data-do=plandateinto]', 900)
        def dated(on): pg.evaluate(f"async on => {{ {KEEP} const p = (await k.plans.read()).rows.find(r => r.own_title && !r.removed_at && r.month.slice(0, 7) === on.slice(0, 7)); await k.dates.save({{ id: crypto.randomUUID(), pick_id: p.id, removed_at: null }}, {{ on, from: '', to: '', place: '' }}); }}", on); b.reload(False)
        pg.evaluate(f"async () => {{ {KEEP} await k.plans.save({{ id: crypto.randomUUID(), month: '2026-04-01', idea_id: null, own_title: 'Talk with my street', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }}); }}"); b.reload(False); dated('2026-04-11')
        view('people'); b.card('Kimo').locator('[data-b=welcomed_on]').click() if b.card('Kimo').locator('[data-b=welcomed_on]').count() else None; pg.wait_for_timeout(1300); b.card('Kimo').locator('[data-b=invited_on]').click(); pg.wait_for_timeout(300); b.fill(to='Talk with my street, Sat, April 11'); b.save()
        off(); view('people'); ok(news().startswith('It is off your calendar.'), f'{tag}: taken off, and that is said', said())
        dated('2026-04-25'); into('2026-05-09'); into('2026-04-11'); view('people'); ok('Sat, April 11' in said() and not news(), f'{tag}: the idea is back on that day from May: nothing to tell', said())
        pg.evaluate("window.__nextup.APP.go('next-up')"); pg.wait_for_timeout(500); ok('Kimo know' not in b.text('#v-next-up'), f'{tag}: nor on the front page', b.text('#v-next-up')[:200]); pg.evaluate("window.__nextup.APP.go('plan')"); pg.wait_for_timeout(400)
        date(); pg.fill('#pld-on', '2026-04-14'); b.press('#v-plan [data-do=plandatesave]', 500); ok('Kimo was invited to the old day: let them know' in b.text('#undo'), f'{tag}: it moves on, and that is said', b.text('#undo')); view('people'); ok('Tue, April 14' in said() and news().startswith('The day has changed.'), f'{tag}: on the card too', said()); now = said(); b.reload(False); view('people'); ok(said() == now, f'{tag}: the same after a reload', [now, said()])
        # the date that came to the day somebody was waiting for goes home with Undo: its own people go with it, and that somebody is as before (a random walk, 25 December)
        pg = b.fresh(size, people=False); two = lambda: ' '.join(b.card('Lani').inner_text().split()); [k, u] = [b.by('Kimo Sample')['id'], next(r['id'] for r in b.rows() if r['name'].startswith('Lani'))]
        pg.evaluate(f"async ([a, z]) => {{ {KEEP} const p = crypto.randomUUID(), row = (id, on, gone) => k.dates.save({{ id, pick_id: p, removed_at: gone }}, {{ on, from: '', to: '', place: '' }}); await k.plans.save({{ id: p, month: '2026-04-01', idea_id: null, own_title: 'Talk with my street', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }}); await row('d-old', '2026-04-11', null); await k.dates.save({{ id: 'd-old', pick_id: p, removed_at: null }}, {{ removed_at: '2026-03-15T10:00:00Z' }}); await row('d-new', '2026-04-25', null); for (const [id, at, on, off, day] of [[a, 'd-old', '2026-04-11', true, 'Sat, April 11'], [z, 'd-new', '2026-04-25', false, 'Sat, April 25']]) await k.signups.save({{ id }}, {{ welcomed_on: '2026-03-12', came_on: '', missed_on: '', invited_on: '2026-03-14', invited_id: at, invited_day: on, knows_off: off, invited_to: 'Talk with my street, ' + day }}); }}", [k, u]); b.reload(False); view('people')
        was = said(); ok('Sat, April 11' in was and not news() and 'Sat, April 25' in two(), f'{tag}: one is off and they know, one is on', [was, two()])
        into('2026-05-09'); into('2026-04-11'); view('people'); ok(news().startswith('It is on your calendar again.') and 'The day has changed.' in two(), f'{tag}: the other date comes to the old day of the first', [said(), two()])
        b.undo(); pg.wait_for_timeout(700); view('people'); ok(said() == was, f'{tag}: the move taken back: the first is as before', [was, said()]); ok('Sat, May 9' in two() and 'The day has changed.' in two(), f'{tag}: and the second goes with their event', two())
        b.reload(False); view('people'); ok(said() == was and 'Sat, May 9' in two(), f'{tag}: the same when the page is opened again', [said(), two()])
    b.done('by another month')

@test
def said_no_before(p):
    """"Not this time" pressed before the day is a no beforehand: the card never says "didn't come" of an event that was still ahead, not after its day either (round 1 of 25 December). From the event's own day on it can be said that they did come, whatever stands there, and that is the day it took place"""
    b = B(p); later = lambda n: (pg.evaluate("n => { const was = Date.now.bind(Date); Date.now = () => was() + n * 864e5; }", n), view('list'), view('people'))      # n days go by, until the page is opened again
    for size in (PHONE, WIDE):
        pg = b.fresh(size, people=False); tag = f'said no before {size[0]}'; lines = '#v-plan .pl-list .pld-lines [data-do=plandate]'; view = lambda v: (pg.evaluate(f"window.__nextup.APP.verbs.planview('{v}')"), pg.wait_for_timeout(300)); said = lambda: ' '.join(b.card('Kimo').inner_text().split())
        def change(on): view('list'); pg.locator(lines).first.click(); pg.wait_for_timeout(250); pg.fill('#pld-on', on); b.press('#v-plan [data-do=plandatesave]', 450); view('people')
        def invite(to): b.card('Kimo').locator('[data-b=invited_on]').click(); pg.wait_for_timeout(300); b.fill(to=to); b.save()
        no = lambda: (b.card('Kimo').locator('[data-do=signnot]').click(), pg.wait_for_timeout(350)); S1, S2 = 'Talk with my street, Sat, April 11', 'Talk with my street, Sat, April 18'
        pg.evaluate(f"async () => {{ {KEEP} await k.plans.save({{ id: 'aaaaaaaa-0000-4000-8000-000000000001', month: '2026-04-01', idea_id: null, own_title: 'Talk with my street', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }}); await k.dates.save({{ id: crypto.randomUUID(), pick_id: 'aaaaaaaa-0000-4000-8000-000000000001', removed_at: null }}, {{ on: '2026-04-11', from: '', to: '', place: '' }}); await k.signups.save({{ id: '{b.by('Kimo Sample')['id']}' }}, {{ welcomed_on: '2026-03-15' }}); }}"); b.reload(False); view('people')
        invite(S1); no(); ok(f'Invited to {S1}: not this time' in said() and 'come' not in said(), f'{tag}: a no beforehand, and nothing of coming', said()); ok(b.by('Kimo Sample')['missed_early'] is True and 'Kimo Sample' in b.under('Invite next'), f'{tag}: kept, and asked to something next', b.by('Kimo Sample'))
        invite(S1); ok('not this time' not in said().replace('Not this time', '') and said().count(S1) == 1, f'{tag}: asked to that very thing again: they changed their mind', said()); b.undo(); ok(f'{S1}: not this time' in said(), f'{tag}: and Undo', said())
        change('2026-04-18'); ok(f'{S1}: not this time' in said() and 'know' not in said(), f'{tag}: the event moves after the no: what they said no to, and nobody to tell', said()); invite(S2); ok(f'Invited to {S2}' in said() and f'{S1}: not this time' in said(), f'{tag}: asked to the new day: both can be read', said())
        change('2026-04-25'); no(); ok(f'{S2}: not this time' in said(), f'{tag}: moved, not told, and then a no: to the day they had heard of', said())
        # weeks later: the words stay, and a no on the day after is a "didn't come"
        invite('Talk with my street, Sat, April 25'); no(); b.reload(False); view('people'); later(45); ok('Sat, April 25: not this time. They did come' in said(), f'{tag}: long after the day the words are the same, and it can be put right', said())
        b.reload(False); pg.evaluate(f"async id => {{ {KEEP} await k.signups.save({{ id }}, {{ invited_on: '2026-03-10', invited_id: '', invited_day: '', knows_off: false, invited_to: 'Tea, Sun, March 15', missed_on: '', missed_to: '', missed_early: false }}); }}", b.by('Kimo Sample')['id']); b.reload(False); view('people'); no(); ok('Invited to Tea, Sun, March 15, didn’t come. They did come' in said(), f'{tag}: the day after it: didn’t come, and that can be put right', said()); ok(not pg.evaluate('document.documentElement.scrollWidth > innerWidth'), f'{tag}: nothing is wider than the screen')
        # it went to an earlier day, and nobody told them: they wait for the old one, and nobody stays away from a day they had not heard of. The practice clock goes on through a reload, so this is a fresh one
        pg = b.fresh(size, people=False); pg.evaluate(f"async id => {{ {KEEP} await k.plans.save({{ id: 'aaaaaaaa-0000-4000-8000-000000000001', month: '2026-04-01', idea_id: null, own_title: 'Talk with my street', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }}); await k.dates.save({{ id: 'aaaaaaaa-0000-4000-8000-000000000002', pick_id: 'aaaaaaaa-0000-4000-8000-000000000001', removed_at: null }}, {{ on: '2026-04-25', from: '', to: '', place: '' }}); await k.signups.save({{ id }}, {{ welcomed_on: '2026-03-15', invited_on: '2026-03-10', invited_id: 'aaaaaaaa-0000-4000-8000-000000000002', invited_day: '2026-04-28', knows_off: false, invited_to: 'Talk with my street, Tue, April 28' }}); }}", b.by('Kimo Sample')['id']); b.reload(False); later(41)      # 26 April
        ok('The day has changed. Let Kimo know.' in said(), f'{tag}: over since yesterday, and they wait for the 28th: they have to hear', said()); no(); ok('Tue, April 28: not this time' in said() and 'didn’t come' not in said(), f'{tag}: moved to an earlier day, never told: a no to the day they had heard of', said())
        b.undo(); later(10); ok('know' not in said(), f'{tag}: both days are over', said()); no(); ok('Tue, April 28: not this time. It took place on Sat, April 25. They did come' in said() and 'didn’t come' not in said(), f'{tag}: the same when both are over', said())
        b.card('Kimo').locator('[data-do=signdid]').click(); pg.wait_for_timeout(350); ok('Came to Talk with my street, Sat, April 25' in said() and b.by('Kimo Sample')['came_on'] == '2026-04-25' and not b.by('Kimo Sample')['missed_id'], f'{tag}: they did come, on the day it took place, not the one they had heard', [said(), b.by('Kimo Sample')]); b.undo(); ok('Tue, April 28: not this time. It took place on Sat, April 25. They did come' in said(), f'{tag}: and Undo', said())
        date = lambda gone: pg.evaluate(f"async gone => {{ {KEEP} const d = (await k.dates.read()).find(d => d.id === 'aaaaaaaa-0000-4000-8000-000000000002'); await k.dates.save(d, {{ removed_at: gone }}); }}", gone); date('2026-04-20T10:00:00Z'); b.reload(False); later(51); ok('Tue, April 28: not this time' in said() and 'did come' not in said(), f'{tag}: the event is off: nothing to have come to', said()); date(None); b.reload(False); later(51); ok('not this time. It took place on Sat, April 25. They did come' in said(), f'{tag}: on again', said())
        # what they had heard is what counts: told of the earlier day only when it was over; and told that it is off, then it is on again and nobody told them
        def told(heard, on, off, begins=''): b.fresh(size, people=False); b.pg.evaluate(f"async id => {{ {KEEP} await k.plans.save({{ id: 'aaaaaaaa-0000-4000-8000-000000000001', month: '2026-04-01', idea_id: null, own_title: 'Talk with my street', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }}); await k.dates.save({{ id: 'aaaaaaaa-0000-4000-8000-000000000002', pick_id: 'aaaaaaaa-0000-4000-8000-000000000001', removed_at: null }}, {{ on: '{on}', from: '{begins}', to: '', place: '' }}); await k.signups.save({{ id }}, {{ welcomed_on: '2026-03-15', invited_on: '2026-03-10', invited_id: 'aaaaaaaa-0000-4000-8000-000000000002', invited_day: '{heard}', knows_off: {off}, invited_to: 'Talk with my street, {'Tue, April 28' if heard[-2:] == '28' else 'Sat, April 25'}' }}); }}", b.by('Kimo Sample')['id']); b.reload(False)
        told('2026-04-28', '2026-04-25', 'false'); pg = b.pg; later(41); b.card('Kimo').locator('[data-do=signheard]').click(); pg.wait_for_timeout(350); ok('Invited to Talk with my street, Sat, April 25' in said() and 'Let Kimo know' not in said(), f'{tag}: told when it was over: nothing more to tell', said())
        no(); ok('Sat, April 25: not this time' in said() and 'didn’t come' not in said(), f'{tag}: and nobody stays away from a day they hear of afterwards', said())
        told('2026-04-25', '2026-04-25', 'true'); pg = b.pg; view('people'); ok('It is on your calendar again. Let Kimo know' in said(), f'{tag}: off, they knew, and on again: they have to hear', said()); later(41); no(); ok('Sat, April 25: not this time' in said() and 'didn’t come' not in said(), f'{tag}: never told that it is on again: they did not stay away', said())
        told('2026-04-25', '2026-04-25', 'true'); pg = b.pg; view('people'); b.card('Kimo').locator('[data-do=signheard]').click(); pg.wait_for_timeout(350); later(41); no(); ok('Sat, April 25, didn’t come. They did come' in said(), f'{tag}: told in time that it is on again: didn’t come', said())
        # the day itself, 25 April: they call off in the morning, and nobody stays away from what has not begun
        def at(hour): b.pg.evaluate("async h => { const t = await import('./nextup2/time.js'), was = Date.now.bind(Date), by = (t.dayT('2026-04-25', h) - t.now()) * 36e5; Date.now = () => was() + by; }", hour); view('list'); view('people')
        told('2026-04-25', '2026-04-25', 'false', '18:00'); pg = b.pg; at(9); no(); ok('Sat, April 25: not this time. They did come' in said(), f'{tag}: 9 AM, and it begins at 6 PM: a no beforehand', said()); at(20); ok('Sat, April 25: not this time. They did come' in said(), f'{tag}: the same in the evening', said()); b.card('Kimo').locator('[data-do=signdid]').click(); pg.wait_for_timeout(350); ok('Came to Talk with my street, Sat, April 25' in said(), f'{tag}: called off in the morning, and came all the same', said()); b.undo()
        told('2026-04-25', '2026-04-25', 'false', '18:00'); pg = b.pg; at(17.9); no(); ok('didn’t come' not in said(), f'{tag}: six minutes before it begins', said()); b.undo(); at(18.1); no(); ok('Sat, April 25, didn’t come. They did come' in said(), f'{tag}: six minutes after: didn’t come', said())
        told('2026-04-25', '2026-04-25', 'false'); pg = b.pg; at(9); no(); ok('Sat, April 25: not this time. They did come' in said(), f'{tag}: on the day, no time written: not this time, and they may have come', said()); at(24 + 9); ok('Sat, April 25: not this time. They did come' in said(), f'{tag}: the same words on the day after', said())
        b.card('Kimo').locator('[data-do=signdid]').click(); pg.wait_for_timeout(350); r = b.by('Kimo Sample'); ok(r['came_on'] == '2026-04-25' and not r['missed_on'] and r['missed_early'] is False and 'Came to Talk with my street, Sat, April 25' in said(), f'{tag}: they did come, on that day', [r, said()])
        told('2026-04-25', '2026-04-25', 'false'); pg = b.pg; at(24 + 9); no(); ok('Sat, April 25, didn’t come. They did come' in said(), f'{tag}: the day after, no time written: didn’t come', said())
    b.done('said no before')

@test
def kept_back(p):
    """the front page asks who signed up yesterday, and still names whoever has to hear that a day has changed. And an idea of 90 letters says that no more fit"""
    b = B(p); W = "() => window.__nextup.APP.views.plan.waits()"
    for size in (PHONE, WIDE):
        pg = b.fresh(size, people=False); tag = f'kept back {size[0]}'; ids = [r['id'] for r in b.rows()]
        def write(**k): pg.evaluate(f"async ([ids, w]) => {{ {KEEP} const p = (await k.plans.read()).rows.find(r => r.own_title === 'Table at the fair' && !r.removed_at)?.id || crypto.randomUUID(); await k.plans.save({{ id: p, month: '2026-03-01', idea_id: null, own_title: 'Table at the fair', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }}); if (!(await k.dates.read()).some(d => d.id === '{size[0]}d')) {{ await k.dates.save({{ id: '{size[0]}d', pick_id: p, removed_at: null }}, {{ on: '2026-03-15', from: '', to: '', place: '' }}); await k.dates.save({{ id: '{size[0]}e', pick_id: p, removed_at: null }}, {{ on: '2026-03-28', from: '', to: '', place: '' }}); }} for (const id of ids) await k.signups.save({{ id }}, {{ signed_on: '2026-03-01', welcomed_on: w.hello && id === ids[0] ? '' : '2026-03-02', invited_on: '', came_on: '', missed_on: '' }}); await k.signups.save({{ id: ids[1] }}, {{ invited_on: '2026-03-10', invited_id: '{size[0]}e', invited_day: w.heard, knows_off: false, invited_to: 'Table at the fair, Sat, March 21', ok_call: true, phone: '+18085550199' }}); }}", [ids, k]); b.reload(False); pg.evaluate(W); pg.wait_for_timeout(400); return pg.evaluate(W)
        who = b.rows()[1]['name'].split()[0]; hello = b.rows()[0]['name'].split()[0]
        w = write(hello=True, heard='2026-03-21'); ok(w['title'] == 'Who signed up yesterday?' and f'Also: Say aloha to {hello}. And let {who} know what has changed.' in w['html'], f'{tag}: the aloha, and who has to hear', w)
        w = write(hello=False, heard='2026-03-21'); ok(w['title'] == 'Who signed up yesterday?' and f'Also: Let {who} know what has changed.' in w['html'] and 'undefined' not in w['html'], f'{tag}: only who has to hear', w)
        w = write(hello=True, heard='2026-03-28'); ok(w['title'] == 'Who signed up yesterday?' and f'Also: Say aloha to {hello}.' in w['html'] and 'what has changed' not in w['html'], f'{tag}: nobody has to hear: nothing of it', w)
        # 90 letters: in the list, in Edit, and on a day of the calendar
        T = 'Talk with every neighbor on my street about cleaner air, and bring along something sweet to share'; note = lambda: ' '.join(x for x in pg.locator('#v-plan .pl-full').all_inner_texts() if x); FULL = 'That’s all that fits: 90 letters.'; assert len(T) > 90
        pg.evaluate("window.__nextup.APP.verbs.planview('list')"); pg.wait_for_timeout(300); b.press('#v-plan .pl-foot [data-do=planown]', 300); pg.fill('#pl-own', T[:89]); ok(note() == '', f'{tag}: 89 letters: nothing is said', note()); pg.locator('#pl-own').press('End'); pg.locator('#pl-own').press_sequentially(T[89:]); ok(note() == FULL and pg.input_value('#pl-own') == T[:90] and b.text('#say') == FULL, f'{tag}: 90: it says so', [note(), b.text('#say')]); ok(not pg.evaluate('document.documentElement.scrollWidth > innerWidth'), f'{tag}: nothing is wider than the screen'); b.shot(f'ninety-{size[0]}')
        pg.locator('#pl-own').press('Backspace'); ok(note() == '', f'{tag}: one less, and it is gone', note()); pg.fill('#pl-own', T[:90]); b.press('#v-plan .pl-own [data-do=planadd]', 500); pg.locator('#v-plan .pl-row', has_text='Talk with every').locator('[data-do=planedit]').click(); pg.wait_for_timeout(300); ok(note() == FULL, f'{tag}: in Edit, where it is full already', note()); pg.fill('#pl-fix', 'Talk with my street'); ok(note() == '', f'{tag}: and shorter', note()); b.press('#v-plan .pl-fix .btn', 600)
        pg.evaluate("window.__nextup.APP.verbs.planview('cal')"); pg.wait_for_timeout(300); b.press('#v-plan [data-do=planday][data-a$="-27"]', 300); b.press('.pld-ask [data-do=planwrite]', 300); pg.fill('#pld-own', T[:90]); ok(note() == FULL, f'{tag}: on a day of the calendar too', note()); pg.fill('#pld-own', ''); b.press('.pld-ask [data-do=planwrite]', 200)
    b.done('kept back')

@test
def pressed_twice(p):
    """a press that comes twice on one spot does nothing to what has just come to lie there: Save on a date picked the next idea (a tester of 25 December). Another spot, the same button and the keyboard work at once"""
    b = B(p); PICK = '#v-plan .pl-list .pl-pick'; UNDER = "([x, y]) => document.elementFromPoint(x, y)?.closest('[data-do]')?.dataset.do || ''"
    for size in (PHONE, WIDE):
        tag = f'pressed twice {size[0]}'; n = lambda: b.pg.locator(f'{PICK}[aria-pressed=true]').count(); mid = lambda q: (q['x'] + q['width'] / 2, q['y'] + q['height'] / 2)
        def date(): pg = b.fresh(size, people=False); pg.locator(f'{PICK}[aria-pressed=false]').first.click(); pg.wait_for_timeout(1400); pg.locator('#v-plan .pl-list [data-do=plandate]:not([data-b])').first.click(); pg.wait_for_timeout(500); pg.fill('#pld-on', '2026-04-11'); pg.wait_for_timeout(200); return pg, mid(pg.locator('#v-plan [data-do=plandatesave]').bounding_box())
        for ms in (80, 300, 700, 1000):
            pg, at = date(); pg.mouse.click(*at); under = pg.evaluate(UNDER, at); pg.wait_for_timeout(ms); pg.mouse.click(*at); pg.wait_for_timeout(300); ok(n() == 1 and under == 'planpick' and 'April 11' in b.text('#v-plan .pl-list'), f'{tag}: Save on a date, and again after {ms} ms: saved, and the idea that came to lie there is not picked', [n(), under])
        pg.wait_for_timeout(1600); pg.mouse.click(*at); pg.wait_for_timeout(300); ok(n() == 2, f'{tag}: a moment later it is a press of its own', n())
        pg, at = date(); pg.mouse.click(*at); pg.wait_for_timeout(60); l = pg.locator(f'{PICK}[aria-pressed=false]'); l.last.scroll_into_view_if_needed(); [pg.mouse.click(*mid(l.nth(l.count() - 1).bounding_box())) for _ in 'ab']; pg.wait_for_timeout(300); ok(n() == 3, f'{tag}: two other ideas, one right after the other and right after Save: both are picked', n())
        pg, at = date(); pg.locator('#v-plan [data-do=plandatesave]').press('Enter'); pg.wait_for_timeout(100); l = pg.locator(f'{PICK}[aria-pressed=false]').first; l.focus(); pg.keyboard.press('Enter'); pg.wait_for_timeout(300); ok(n() == 2, f'{tag}: the keyboard works at once', n())
        # People: the next card slid up under the finger. It stays where it is (down_the_list)
        pg = b.fresh(size); [b.add(name=f'Twice {k}', phone=f'808555020{k}', met='*', other='A made-up fair', call=True) for k in (1, 2, 3)]; pg.wait_for_timeout(1300); new = lambda: len(b.under('Welcome these first')); step = pg.locator('#v-plan .pls-g[aria-label="Welcome these first"] [data-do=signstep]'); step.first.click(); pg.wait_for_timeout(1700); step = step.nth(1); step.scroll_into_view_if_needed(); pg.wait_for_timeout(100)
        k = new(); at = mid(step.bounding_box()); pg.mouse.click(*at); pg.wait_for_timeout(700); under = pg.evaluate(UNDER, at); pg.mouse.click(*at); pg.wait_for_timeout(300); ok(new() == k - 1 and under == '', f'{tag}: I welcomed them, pressed twice: one person, and nobody else lies there', [k, new(), under])
        pg.wait_for_timeout(1300); b.act('signadd'); x = pg.locator('#v-plan .pls-form input[data-k=call]'); w = pg.locator('#v-plan .pls-form .pls-tick:has(input[data-k=call]) span'); w.click(); ok(x.is_checked(), f'{tag}: a box is ticked by its words'); w.click(); ok(not x.is_checked(), f'{tag}: and the same press again takes it off')
    b.done('pressed twice')

def two_events(b, size, bo, clock='2026-03-16'):
    """Bo alone on the list, and two events of their own in April: Talk with my street on the 11th and Planning evening on the 25th. clock: the day it is looked at"""
    b.fresh(size, people=False); b.pg.evaluate(f"""async ([X, C, bo]) => {{ {KEEP} for (const [i, [id, t, on]] of [[X, 'Talk with my street', '2026-04-11'], [C, 'Planning evening', '2026-04-25']].entries()) {{ const pick = `aaaaaaaa-0000-4000-8000-00000000004${{i}}`;
        await k.plans.save({{ id: pick, month: '2026-04-01', idea_id: null, own_title: t, own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }}); await k.dates.save({{ id, pick_id: pick, removed_at: null }}, {{ on, from: '', to: '', place: '' }}); }}
      const l = await k.signups.read('2026-03-16'); for (const r of l.slice(1)) await k.signups.save(r, {{ removed_at: '2026-03-16T10:00:00Z' }}); await k.signups.save(l[0], {{ name: 'Bo Sample', welcomed_on: '2026-03-12', invited_on: '2026-03-12', invited_id: X, invited_day: '2026-04-11', knows_off: false, invited_to: 'Talk with my street, Sat, April 11', came_on: '', missed_on: '', ...bo }}); }}""", [X, C, bo]); b.reload(False)
    b.clock = clock; at_day(b)
X, C = 'aaaaaaaa-0000-4000-8000-000000000051', 'aaaaaaaa-0000-4000-8000-000000000052'; STREET, EVENING = 'Talk with my street, Sat, April 11', 'Planning evening, Sat, April 25'
def at_day(b, to=None):
    # both Date.now() and new Date(), as the practice copy's own clock does: what is taken off is stamped with the second one
    # from the day the page has now, whichever that is: opened again it goes on from the day it had, and not from March 16
    b.clock = to or b.clock; b.pg.evaluate("async to => { const t = await import('./nextup2/time.js'); window.__real ||= Date.now.bind(Date); window.__days = (window.__days || 0) + Math.round((Date.parse(to) - Date.parse(t.ymd(t.now()))) / 864e5); const D = window.__D ||= Date; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(Date.now()); } static now() { return window.__real() + window.__days * 864e5; } }; }", b.clock); [(b.pg.evaluate(f"window.__nextup.APP.verbs.planview('{v}')"), b.pg.wait_for_timeout(300)) for v in ('list', 'people')]
def anew(b, to=None): b.reload(False); at_day(b, to)      # opened again, on the day it was or on a later one: the message with Undo is gone
def bo_card(b): return ' '.join(b.card('Bo').inner_text().split())
def bo_form(b): b.card('Bo').locator('.pls-name').click(); b.pg.wait_for_timeout(350); return b.text('.pls-form')
def move(b, id, **c): b.pg.evaluate(f"async ([id, c]) => {{ {KEEP} const d = (await k.dates.read()).find(d => d.id === id); await k.dates.save(d, c); }}", [id, c]); anew(b)
def front_page(b): b.pg.evaluate("window.__nextup.APP.go('next-up')"); b.pg.wait_for_timeout(400); f = ' '.join(b.pg.inner_text('#v-next-up').split()); b.pg.evaluate("window.__nextup.APP.go('plan')"); b.pg.wait_for_timeout(300); at_day(b); return f
def line(b, words): return b.pg.locator('#v-plan .pls-form .pls-day', has_text=words)
def clear(b, words): line(b, words).get_by_role('button').click(); b.pg.wait_for_timeout(200)

@test
def invite_again(p):
    """somebody who came can be invited again (Nate, 27 December: "Yes, build it"; the only way was to erase that they came). What they came to stays on the card whatever happens, each step can be taken back by itself, and the front page does not push it"""
    invited_again(p, PHONE)

@test
def invite_again_wide(p):
    """the same on a laptop"""
    invited_again(p, WIDE)

def invited_again(p, *sizes):
    b = B(p); CAME = dict(came_on='2026-04-11'); HAD, NEW = f'Came to {STREET}', f'Invited to {EVENING}'; again = '#v-plan [data-do=signstep][data-b=invited_on]'; heads = lambda: [h for h in GROUPS if 'Bo Sample' in b.under(h)]; row = lambda: {k: v for k, v in b.by('Bo Sample').items() if v and k not in ('cleared', 'came_was', 'invited_was')}      # an empty field and none are the same; what is kept for putting things back is looked at in by_mistake
    def invite(to=EVENING): b.pg.locator(again).click(); b.pg.wait_for_timeout(350); b.fill(to=to); b.save()
    for size in sizes:
        tag = f'invite again {size[0]}'; two_events(b, size, CAME, '2026-04-11'); was, c0 = row(), bo_card(b); btn = b.pg.locator(again); ok(heads() == ['Came'] and btn.inner_text() == 'Invite again' and btn.get_attribute('aria-label') == 'Invite again: Bo Sample', f'{tag}: whoever came has the button', [heads(), c0]); b.shot(f'came-{size[0]}')
        # the last one anybody was asked to is offered to the next, and never what this person came to: on its own day it is still among the choices
        b.pg.locator(again).click(); b.pg.wait_for_timeout(350); o = b.pg.locator('#pls-to option').all_inner_texts(); ok(b.pg.input_value('#pls-to') == '' and STREET in o and EVENING in o, f'{tag}: the same choices, and nothing chosen for them', o); b.fill(to=STREET); b.act('signcancel'); ok(row() == was, f'{tag}: Cancel changes nothing', row())
        b.act('signadd'); b.fill(name='Ivy Sample', phone='8085550188', call=True); b.save(); b.card('Ivy').locator('[data-do=signstep]').click(); b.pg.wait_for_timeout(300); b.card('Ivy').locator('[data-do=signstep]').click(); b.pg.wait_for_timeout(300); b.fill(to=STREET); b.save()
        b.pg.locator('#v-plan .pls-g[aria-label=Came] [data-do=signstep]').click(); b.pg.wait_for_timeout(350); ok(b.pg.input_value('#pls-to') == '', f'{tag}: somebody else was just asked to what they came to: still nothing chosen', b.pg.input_value('#pls-to')); b.act('signcancel')
        i = b.by('Ivy Sample')['id']; b.open_card(i); b.act('signremove')
        # invited again
        two_events(b, size, CAME, '2026-04-12'); was, c0 = row(), bo_card(b); invite(); c = bo_card(b); ok(HAD in c and NEW in c and heads() == ['See if they came'] and b.pg.locator('#v-plan .pls-did').inner_text().split('\n')[-1] == 'Invited. Now under See if they came.', f'{tag}: invited, with what they came to still there', [heads(), c]); b.shot(f'again-{size[0]}')
        b.undo(); ok(row() == was and bo_card(b) == c0 and heads() == ['Came'], f'{tag}: Undo: all as it was', [row(), was])
        invite(); mid = row(); anew(b); ok(row() == mid and HAD in bo_card(b) and NEW in bo_card(b), f'{tag}: after a reload both are there')
        f = front_page(b); ok('Bo' not in f, f'{tag}: before the day the front page asks nothing of them', f[:300])
        # whatever becomes of the first event, they were there
        for what, ch in (('moved', dict(on='2026-04-18')), ('off', dict(removed_at='2026-04-12T10:00:00Z')), ('on again', dict(removed_at=None, on='2026-04-30'))): move(b, X, **ch); c = bo_card(b); ok(f'{HAD} {NEW}' in c and 'know' not in c, f'{tag}: the first event {what}: not a word changes', c)
        two_events(b, size, CAME); invite()      # in March the plan opens on April by itself
        for what, act in (('its idea taken out', lambda: b.pg.locator('#v-plan .pl-list .pl-row', has_text='Talk with my street').locator('.pl-pick').click()), ('the month cleared', lambda: b.press('#v-plan [data-do=planclear]', 500))): b.pg.evaluate("window.__nextup.APP.verbs.planview('list')"); b.pg.wait_for_timeout(300); act(); b.pg.wait_for_timeout(400); at_day(b); ok(HAD in bo_card(b), f'{tag}: {what}: it stays', bo_card(b))
        # each step taken back by its own Clear, a day later
        two_events(b, size, CAME, '2026-04-12'); was, c0 = row(), bo_card(b); invite(); anew(b, '2026-04-13'); t = bo_form(b); ok(HAD in t and b.pg.locator('#v-plan .pls-day').count() == 3, f'{tag}: the form has a line for each', t[-330:]); b.shot(f'again-form-{size[0]}'); clear(b, 'Invited'); b.save(); ok(row() == was and bo_card(b) == c0 and heads() == ['Came'], f'{tag}: the new invitation cleared: only that is gone', [row(), was])
        invite(); anew(b, '2026-04-26'); f = front_page(b); ok('Did Bo come?' in f, f'{tag}: when it is over: did they come?', f[:300]); mid = row(); b.card('Bo').locator('[data-b=came_on]').click(); b.pg.wait_for_timeout(350); c = bo_card(b); ok(f'{HAD} Came to {EVENING}' in c and heads() == ['Came'] and 'Invite again' in c and b.by('Bo Sample')['came_on'] == '2026-04-25', f'{tag}: they came again: both on the card', c); f = front_page(b); ok('Bo' not in f, f'{tag}: and the front page does not put them forward', f[:300])
        anew(b, '2026-04-27'); both = row(); bo_form(b); line(b, 'Came').last.get_by_role('button').click(); b.save(); ok(row() == mid and heads() == ['See if they came'], f'{tag}: the newer Came cleared: only that one', [row(), mid]); b.card('Bo').locator('[data-b=came_on]').click(); b.pg.wait_for_timeout(350); anew(b); ok(row() == both, f'{tag}: and marked again')
        bo_form(b); clear(b, HAD); b.act('signcancel'); ok(HAD in bo_card(b), f'{tag}: Cancel keeps it'); bo_form(b); clear(b, HAD); b.save(); c = bo_card(b); ok(HAD not in c and f'Came to {EVENING}' in c and heads() == ['Came'], f'{tag}: the first line goes by its own Clear, and nothing else does', c)
        bo_form(b); clear(b, 'Invited'); b.save(); c = bo_card(b); ok(f'Came to {EVENING}' in c and heads() == ['Came'], f'{tag}: the day of the invitation cleared: they came all the same', c); bo_form(b); clear(b, 'Came'); b.save(); c = bo_card(b); ok(EVENING not in c and heads() == ['Invite next'], f'{tag}: and Came cleared too: nothing is left of it', c)
        # a third time, and a no that speaks of the new event only
        two_events(b, size, dict(CAME, missed_on='2026-03-10', missed_id='', missed_to='An old no, Sat, March 14', missed_early=True), '2026-04-12'); ok('An old no' not in bo_card(b), f'{tag}: a no from before they came is not on the card'); was = row(); invite(); c = bo_card(b); ok('An old no' not in c, f'{tag}: and does not come back with a new invitation', c); before = c
        b.act('signnot'); c = bo_card(b); ok(f'{HAD} Invited to {EVENING}: not this time' in c and heads() == ['Came'] and 'Invite again' in c and b.pg.locator('#undo').inner_text().startswith('Bo is back under Came'), f'{tag}: Not this time: back under Came, and the no is about the new one', [c, b.pg.locator('#undo').inner_text()]); b.shot(f'again-no-{size[0]}'); f = front_page(b); ok('Bo' not in f, f'{tag}: a no does not bring them to the front page', f[:300])
        anew(b, '2026-04-13'); bo_form(b); clear(b, 'Not this time'); b.save(); ok(bo_card(b) == before, f'{tag}: the no cleared: invited as before', [bo_card(b), before]); bo_form(b); clear(b, 'Invited'); b.save(); ok(row() == was, f'{tag}: and the invitation cleared: as it was before it', [row(), was])
        invite(); anew(b, '2026-04-26'); b.act('signnot'); c = bo_card(b); ok(f'{HAD} Invited to {EVENING}, didn’t come' in c and 'They did come' in c, f'{tag}: they did not come: the first line stays', c); b.act('signdid'); c = bo_card(b); ok(f'{HAD} Came to {EVENING}' in c, f'{tag}: and came after all: both', c)
        # called off, and told: under Came again
        two_events(b, size, CAME, '2026-04-12'); invite(); move(b, C, removed_at='2026-04-12T10:00:00Z'); c = bo_card(b); ok(f'{HAD} Invited to {EVENING} It is off your calendar. Let Bo know' in c, f'{tag}: the new one is off: they have to hear it', c); b.act('signheard'); c = bo_card(b); ok(f'{HAD} Invited to {EVENING}, which was called off.' in c and heads() == ['Came'] and 'Invite again' in c, f'{tag}: told: under Came again', [heads(), c])
        b.pg.locator(again).click(); b.pg.wait_for_timeout(350); b.fill(to='*', other='A walk on the beach'); b.save(); c = bo_card(b); ok(f'{HAD} Invited to A walk on the beach' in c and len(b.by('Bo Sample')['came_before']) == 1, f'{tag}: and to something in their own words: the first line is there once', c)
        # a card from before this day has no such list at all
        two_events(b, size, CAME, '2026-04-12'); b.pg.evaluate("() => { for (const x of Object.keys(sessionStorage)) { try { const s = JSON.parse(sessionStorage[x]); if (!s.signups) continue; for (const l of Object.values(s.signups)) l.forEach(r => ['came_before', 'no_on', 'no_was', 'told_on', 'told_was'].forEach(f => delete r[f])); sessionStorage[x] = JSON.stringify(s); } catch { } } }"); anew(b); ok(HAD in bo_card(b) and 'came_before' not in b.by('Bo Sample'), f'{tag}: an older card: they came', bo_card(b)); invite(); c = bo_card(b); ok(f'{HAD} {NEW}' in c, f'{tag}: and it keeps its record', c)
    b.done('invite again')

# ---------- an event is over, and then something becomes of it in the calendar ----------
# what, the day it had, what is done from April 5 on, which day it really was for whoever came, and the day it has now (None: off the calendar). A day put right is put right on every card of somebody who came; a day that was still
# ahead when the old one went is another occasion. Everything is done with the page's own forms
AFTER = [
    ('nothing', '04-04', [], '04-04', '04-04'),
    ('the day before', '04-04', ['to 04-03'], '04-03', '04-03'),
    ('there and back', '04-04', ['to 04-03', 'to 04-04'], '04-04', '04-04'),
    ('put right twice', '04-04', ['to 04-03', 'to 04-02'], '04-02', '04-02'),
    ('put right to today', '04-04', ['to 04-05'], '04-05', '04-05'),
    ('from March into April', '03-28', ['month March', 'to 04-03'], '04-03', '04-03'),
    ('from March into April, and Undo', '03-28', ['month March', 'to 04-03', 'undo'], '03-28', '03-28'),
    ('from March into April, and put right there', '03-28', ['month March', 'to 04-03', 'to 04-02'], '04-02', '04-02'),
    ('a day ahead', '04-04', ['to 04-11'], '04-04', '04-11'),
    ('a day ahead, and it passes', '04-04', ['to 04-11', 'day 04-13'], '04-04', '04-11'),
    ('a day ahead, it passes and is put right', '04-04', ['to 04-11', 'day 04-13', 'to 04-10'], '04-04', '04-10'),
    ('a day ahead by mistake, then the right one', '04-04', ['to 04-11', 'to 04-03'], '04-03', '04-03'),
    ('a day ahead by mistake, seen a week later', '04-04', ['to 04-11', 'day 04-13', 'to 04-03'], '04-03', '04-03'),
    ('two days ahead, one after the other, then the right one', '04-04', ['to 04-11', 'to 04-18', 'to 04-03'], '04-03', '04-03'),
    ('into May', '04-04', ['to 05-02'], '04-04', '05-02'),
    ('into May, and Undo', '04-04', ['to 05-02', 'undo'], '04-04', '04-04'),
    ('into May, Undo, and put right', '04-04', ['to 05-02', 'undo', 'to 04-03'], '04-03', '04-03'),
    ('into May by mistake, then the right day', '04-04', ['to 05-02', 'to 04-03'], '04-03', '04-03'),
    ('off', '04-04', ['off'], '04-04', None),
    ('off, and Undo', '04-04', ['off', 'undo'], '04-04', '04-04'),
    ('off, Undo, and put right', '04-04', ['off', 'undo', 'to 04-03'], '04-03', '04-03'),
    ('off, and on again the same day', '04-04', ['off', 'add 04-04'], '04-04', '04-04'),
    ('off, and the right day written down', '04-04', ['off', 'add 04-03'], '04-03', '04-03'),
    ('off, and a day ahead', '04-04', ['off', 'add 04-11'], '04-04', '04-11'),
    ('off, and weeks later another day that is over', '04-04', ['off', 'day 04-20', 'add 04-18'], '04-04', '04-18'),
    ('a day ahead, off, and the right day', '04-04', ['to 04-11', 'off', 'add 04-03'], '04-03', '04-03'),
    ('the idea out', '04-04', ['out'], '04-04', None),
    ('the idea out and in', '04-04', ['out', 'out'], '04-04', '04-04'),
    ('the idea out and in, and put right', '04-04', ['out', 'out', 'to 04-03'], '04-03', '04-03'),
    ('the month cleared', '04-04', ['clear'], '04-04', None),
    ('the month cleared, Undo, and put right', '04-04', ['clear', 'undo', 'to 04-03'], '04-03', '04-03'),
]
def words(d, title='Talk with my street'): return f"{title}, {datetime.date.fromisoformat('2026-' + d).strftime('%a, %B ')}{int(d[3:])}"
def it_is_over(b, size, on='04-04'):
    """April 5. Five people of one event that is over: Abe came. Bea came, and is invited to Planning evening. Cam came, and to Coffee at the park today too. Cy did not come. Una is not marked"""
    b.fresh(size, people=False); b.pg.evaluate(f"""async ([X, C, on, W]) => {{ {KEEP} for (const [i, [id, t, d]] of [[X, 'Talk with my street', on], [C, 'Planning evening', '2026-04-25'], ['aaaaaaaa-0000-4000-8000-000000000053', 'Coffee at the park', '2026-04-05']].entries()) {{ const pick = `aaaaaaaa-0000-4000-8000-00000000006${{i}}`;
        await k.plans.save({{ id: pick, month: d.slice(0, 8) + '01', idea_id: null, own_title: t, own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }}); await k.dates.save({{ id, pick_id: pick, removed_at: null }}, {{ on: d, from: '', to: '', place: '' }}); }}
      for (const r of await k.signups.read('2026-03-16')) await k.signups.save(r, {{ removed_at: '2026-03-16T10:00:00Z' }});
      const was = {{ came_on: on, invited_on: '2026-03-12', invited_id: X, invited_day: on, knows_off: false, invited_to: W }}, none = {{ came_on: '', invited_on: '', invited_id: '', invited_day: '', knows_off: false, invited_to: '' }};
      for (const [i, [n, x]] of [['Abe', was], ['Bea', {{ ...none, invited_on: '2026-04-05', invited_id: C, invited_day: '2026-04-25', invited_to: 'Planning evening, Sat, April 25', came_before: [{{ id: 'b1', ...was }}] }}], ['Cam', {{ ...none, came_on: '2026-04-05', invited_on: '2026-04-04', invited_id: 'aaaaaaaa-0000-4000-8000-000000000053', invited_day: '2026-04-05', invited_to: 'Coffee at the park, Sun, April 5', came_before: [{{ id: 'c1', ...was }}] }}],
        ['Cy', {{ ...none, missed_on: '2026-03-12', missed_id: X, missed_to: W, missed_early: false }}], ['Una', {{ ...was, came_on: '' }}]].entries()) await k.signups.save({{ id: `aaaaaaaa-0000-4000-8000-00000000007${{i}}`, removed_at: null }}, {{ name: `${{n}} Sample`, phone: `+1808555012${{i}}`, email: '', zip: '', met: '', signed_on: '2026-03-10', ok_call: true, ok_text: true, ok_email: false, welcomed_on: '2026-03-11', note: '', missed_on: '', missed_id: '', missed_to: '', missed_early: false, came_before: [], ...x }}); }}""", [X, C, f'2026-{on}', words(on)]); b.reload(False); b.clock = '2026-04-05'; at_day(b)
def in_calendar(b, step):
    k, _, v = step.partition(' '); pg = b.pg
    if k == 'undo': return b.undo()
    if k == 'day': return at_day(b, f'2026-{v}')
    pg.evaluate("window.__nextup.APP.verbs.planview('list')"); pg.wait_for_timeout(250)
    if k == 'month':
        for _ in range(3):
            at = b.text('#v-plan .pl-month b').split()[0]
            if at != v: pg.evaluate("n => window.__nextup.APP.verbs.planmonth(n)", '-1' if at in ('April', 'May') else '1'); pg.wait_for_timeout(300)
        return
    if k == 'out': pg.locator('#v-plan .pl-list .pl-row', has_text='Talk with my street').locator('.pl-pick').click(); return pg.wait_for_timeout(500)
    if k == 'clear': return b.press('#v-plan [data-do=planclear]', 500)
    row = pg.locator('#v-plan .pl-list .pl-row', has_text='Talk with my street'); (row.locator('[data-do=plandate]:not([data-b])') if k == 'add' else row.locator('.pld-lines [data-do=plandate]')).first.click(); pg.wait_for_timeout(250)
    if k == 'off': return b.press('[data-do=plandateremove]', 400)
    pg.fill('#pld-on', f'2026-{v}'); b.press('#v-plan [data-do=plandatesave]', 400)
    if pg.locator('[data-do=plandateinto]').count(): b.press('[data-do=plandateinto]', 900)
def on_cards(b):
    b.pg.evaluate("window.__nextup.APP.verbs.planview('people')"); b.pg.wait_for_timeout(300); return {n: ' '.join(' '.join(x.split()) for x in b.card(n).locator('.pls-met').all_inner_texts()[1:]) for n in ('Abe', 'Bea', 'Cam', 'Cy', 'Una')}

def after_it(p, part, size):
    b = B(p)
    for what, first, steps, was, now in AFTER[part::3]:
        it_is_over(b, size, first); [in_calendar(b, s) for s in steps]; c = on_cards(b); tag = f'after it took place {size[0]}: {what}'; came = f'Came to {words(was)}'; today = b.clock[5:]
        ok(c['Abe'] == came, f'{tag}: who came', c['Abe']); ok(c['Bea'].startswith(f'{came} Invited to {EVENING}') and 'know' not in c['Bea'].replace('They know now', ''), f'{tag}: who came and is invited again', c['Bea']) if what not in ('the month cleared',) else ok(c['Bea'].startswith(f'{came} Invited to {EVENING}'), f'{tag}: who came and is invited again', c['Bea']); ok(c['Cam'] == f'{came} Came to Coffee at the park, Sun, April 5', f'{tag}: who came twice', c['Cam'])
        r = {n: b.by(f'{n} Sample') for n in ('Abe', 'Bea', 'Cam')}; ok([r['Abe']['came_on'], r['Bea']['came_before'][0]['came_on'], r['Cam']['came_before'][0]['came_on'], r['Cam']['came_on']] == [f'2026-{was}'] * 3 + ['2026-04-05'], f'{tag}: and the day in the form is the day in the words', r)
        moved = now and now != first and now <= today; ok(c['Cy'].startswith(f'Invited to {words(first)}, didn’t come') and ('It took place on' in c['Cy'] or 'It is on today' in c['Cy']) == bool(moved) and (not moved or now == today or f"It took place on {words(now, '')[2:]}." in c['Cy']), f'{tag}: who did not come', c['Cy'])
        ok((words(now) in c['Una'] and (now == first or f"Una was told {words(first, '')[2:]}." in c['Una'])) if now else 'called off' in c['Una'] or 'off your calendar' in c['Una'], f'{tag}: who is not marked', c['Una'])
        anew(b); ok(on_cards(b) == c, f'{tag}: the same when the page is opened anew', on_cards(b))
    b.done('after it took place')

@test
def after_it_took_place(p):
    """an event is over and people are marked, and then its day in the calendar turns out to have been wrong: "Came to ..., Sat, April 4" stayed for good (a tester, 27 December). All that can become of it, for five people: is every sentence true?"""
    after_it(p, 0, WIDE)
@test
def after_it_took_place_2(p):
    """the second third of it"""
    after_it(p, 1, WIDE)
@test
def after_it_took_place_3(p):
    """and the last"""
    after_it(p, 2, WIDE)

@test
def came_by_hand(p):
    """the day of a "Came to ..." line and its words change together in the form, the newest and an earlier one, and it is still that event; an older step undone does not bring the wrong day back"""
    b = B(p); W4, W3, W2 = (f'Came to {words(d)}' for d in ('04-04', '04-03', '04-02')); day = lambda w, d: line(b, w).last.locator('input').fill(f'2026-{d}')
    def opened(n): b.card(n).locator('.pls-name').click(); b.pg.wait_for_timeout(350)
    for size in (PHONE, WIDE):
        tag = f'came by hand {size[0]}'; it_is_over(b, size); ids = b.by('Abe Sample')['invited_id']
        opened('Bea'); day(W4, '04-03'); b.act('signcancel'); ok(on_cards(b)['Bea'].startswith(W4), f'{tag}: Cancel changes nothing'); opened('Bea'); day(W4, '04-03'); b.save(); c = on_cards(b); ok(c['Bea'].startswith(f'{W3} Invited to {EVENING}') and c['Abe'] == W4, f'{tag}: an earlier one: the words take the day, on that card only', c); opened('Bea'); ok(W3 in b.text('.pls-form') and line(b, W3).locator('input').input_value() == '2026-04-03', f'{tag}: and so does its line in the form', b.text('.pls-form')[-300:]); b.shot(f'hand-{size[0]}'); b.act('signcancel')
        opened('Abe'); day('Came', '04-03'); b.save(); r = b.by('Abe Sample'); ok(on_cards(b)['Abe'] == W3 and r['came_on'] == '2026-04-03' and r['invited_id'] == ids, f'{tag}: the newest one too', r)
        opened('Abe'); b.fill(invited_to=words('04-02')); b.save(); r = b.by('Abe Sample'); ok(on_cards(b)['Abe'] == W2 and r['came_on'] == '2026-04-02' and r['invited_id'] == ids, f'{tag}: the day changed in the words: the day follows', r)
        opened('Abe'); b.fill(invited_to='A walk on the beach'); b.save(); r = b.by('Abe Sample'); ok(on_cards(b)['Abe'] == 'Came to A walk on the beach' and r['came_on'] == '2026-04-02', f'{tag}: other words are theirs', r)
        in_calendar(b, 'to 04-01'); c = on_cards(b); ok(c['Bea'].startswith(W3) and c['Abe'] == 'Came to A walk on the beach' and c['Cam'].startswith(f"Came to {words('04-01')} "), f'{tag}: what was written by hand stays, the others are put right', c)
        # a step from before the day was put right is undone after it
        it_is_over(b, size); b.card('Abe').locator('[data-b=invited_on]').click(); b.pg.wait_for_timeout(350); b.fill(to=EVENING); b.save(); in_calendar(b, 'to 04-03'); b.pg.evaluate("window.__nextup.APP.verbs.planview('people')"); b.pg.wait_for_timeout(300); ok(on_cards(b)['Abe'].startswith(f'{W3} Invited to'), f'{tag}: invited again, then put right', on_cards(b)['Abe']); b.pg.evaluate("document.activeElement?.blur()"); b.pg.keyboard.press('Control+z'); b.pg.wait_for_timeout(700); c = on_cards(b)['Abe']; ok(c == W3, f'{tag}: the invitation undone: they came, on the right day', c)
        # taken off the list, and brought back after it
        it_is_over(b, size); b.open_card(b.by('Abe Sample')['id']); b.act('signremove'); in_calendar(b, 'to 04-03'); b.pg.evaluate("window.__nextup.APP.verbs.planview('people')"); b.pg.wait_for_timeout(300); b.act('signgone'); b.pg.locator('#v-plan .pls-gone .pls-p', has_text='Abe').locator('[data-do=signreturn]').click(); b.pg.wait_for_timeout(350); ok(on_cards(b)['Abe'] == W3, f'{tag}: brought back: the right day', on_cards(b)['Abe'])
    b.done('came by hand')

# ---------- pressed by mistake, and seen a day later ----------
# Each state a card can be in, how it comes about, and the day it is looked at. In each of them every Clear of the form and every button of the card is pressed by mistake. The next day it is put right on the page, and then the card, its
# heading and its form say what they would have said without the mistake (a tester, 27 December: a Clear beside an earlier "Came to ..." was for good, and "I would be nervous about Clear")
SAID4 = dict(invited_day='2026-04-04', invited_to='Talk with my street, Sat, April 4'); SEEN4 = dict(invited_on='', invited_id='', invited_day='', invited_to='')
def again_to(to, **own): return lambda b: (b.card('Bo').locator('[data-do=signstep][data-b=invited_on]').click(), b.pg.wait_for_timeout(300), b.fill(to=to, **own), b.save())
def tap(verb, field=''): return lambda b: (b.card('Bo').locator(f'[data-do={verb}]' + (f'[data-b={field}]' if field else '')).click(), b.pg.wait_for_timeout(350))
def on_day(d): return lambda b: anew(b, d)
def off_calendar(b): move(b, X, removed_at='2026-04-01T10:00:00Z')
def to_day(id, d): return lambda b: move(b, id, on=d)
STANDS = [
    ('new', dict(welcomed_on='', **SEEN4), '2026-04-05', []),
    ('welcomed', dict(SEEN4), '2026-04-05', []),
    ('invited, still to come', {}, '2026-04-05', []),
    ('invited, over', {}, '2026-04-12', []),
    ('invited in their own words', dict(invited_id='', invited_day='', invited_to='A walk on the beach'), '2026-04-12', []),
    ('still to be told', SAID4, '2026-04-02', []),
    ('told of the new day', SAID4, '2026-04-02', [tap('signheard')]),
    ('told of the new day, both over', SAID4, '2026-04-02', [tap('signheard'), on_day('2026-04-13')]),
    ('told that it is off', {}, '2026-04-02', [off_calendar, tap('signheard')]),
    ('told that it is off, invited anew', {}, '2026-04-02', [off_calendar, tap('signheard'), again_to(EVENING)]),
    ('said no before', {}, '2026-04-05', [tap('signnot')]),
    ('said no, and it is over', {}, '2026-04-05', [tap('signnot'), on_day('2026-04-13')]),
    ('did not come', {}, '2026-04-13', [tap('signnot')]),
    ('did not come, invited to the next', {}, '2026-04-13', [tap('signnot'), again_to(EVENING)]),
    ('came', {}, '2026-04-12', [tap('signstep', 'came_on')]),
    ('came, not told of the new day', SAID4, '2026-04-12', [tap('signstep', 'came_on')]),
    ('came, and it went to a later day', {}, '2026-04-12', [tap('signstep', 'came_on'), to_day(X, '2026-05-02')]),
    ('came after a no', {}, '2026-04-05', [tap('signnot'), on_day('2026-04-13'), tap('signdid')]),
    ('invited again', {}, '2026-04-12', [tap('signstep', 'came_on'), again_to(EVENING)]),
    ('invited again, and a no', {}, '2026-04-12', [tap('signstep', 'came_on'), again_to(EVENING), tap('signnot')]),
    ('came twice', {}, '2026-04-12', [tap('signstep', 'came_on'), again_to(EVENING), on_day('2026-04-26'), tap('signstep', 'came_on')]),
    ('came twice, invited once more', {}, '2026-04-12', [tap('signstep', 'came_on'), again_to(EVENING), on_day('2026-04-26'), tap('signstep', 'came_on'), again_to('*', other='A walk on the beach')]),
    ('came, invited to the same once more, and a no', {}, '2026-04-11', [tap('signstep', 'came_on'), again_to(STREET), tap('signnot')]),
    ('came, invited to the same in their own words, and did not come', dict(invited_id='', invited_day='', invited_to='A walk on the beach', came_on='2026-04-10'), '2026-04-12', [again_to('*', other='A walk on the beach'), on_day('2026-04-20'), tap('signnot')]),
    ('three visits, the days not in a row', dict(came_on='2026-04-06', invited_id='', invited_day='', invited_to='Tea at mine', came_before=[dict(id='v1', came_on='2026-04-08', invited_on='2026-04-01', invited_to='A walk'), dict(id='v2', came_on='2026-04-04', invited_on='2026-04-02', invited_to='A talk')]), '2026-04-12', []),
]
def keep_all(b): return b.pg.evaluate(f"async () => {{ {KEEP} return JSON.stringify(k.store.signups[S.me.id]); }}")
def put_all(b, s, day=None):
    """Bo's card as it was, and the day, in the page that is open: some six hundred times over, a new page each time took a quarter of an hour"""
    b.clock = day or b.clock
    b.pg.evaluate(f"async ([s, to]) => {{ {KEEP} const t = await import('./nextup2/time.js'), g = await import('./nextup2/signups.js'); window.__days += Math.round((Date.parse(to) - Date.parse(t.ymd(t.now()))) / 864e5); if (s) {{ k.store.signups[S.me.id] = JSON.parse(s); k.saveStore(); }} await g.load(); window.__nextup.APP.verbs.planview('people'); }}", [s, b.clock]); b.pg.wait_for_timeout(60)
def bo_all(b):
    """the heading, the card, the form with its days, and what is kept of it, without what the page keeps for putting things back"""
    h = [h for h in GROUPS if 'Bo Sample' in b.under(h)]; c = bo_card(b); open_bo(b); t = b.text('.pls-form').split(' Cleared: ')[0].split(' Practice copy: ')[0]; days = b.pg.evaluate("[...document.querySelectorAll('#v-plan .pls-form :is(input[type=date], #pls-tied, #pls-invited_to)')].map(e => e.id.replace(/was_.*/, 'was') + '=' + e.value)"); shut(b)
    row = {k: v for k, v in b.by('Bo Sample').items() if v and k != 'cleared' and not k.endswith('_was')}; row['came_before'] = [{k: v for k, v in x.items() if v and k != 'id' and not k.endswith('_was')} for x in row.get('came_before', [])]
    return dict(under=h, card=c, form=t, days=days, row=row)
def differs(a, b): return {k: [a[k], b[k]] for k in a if a[k] != b[k]}
def next_day(d): return (datetime.date.fromisoformat(d) + datetime.timedelta(days=1)).isoformat()
def call(b, v, *a): b.pg.evaluate("([v, a]) => { window.__nextup.APP.verbs[v](...a); }", [v, a]); b.pg.wait_for_timeout(40)      # what only leads to the button in question is not pressed: a second press on the same spot within 0.4 seconds is left out by the page
def open_bo(b): call(b, 'signopen', b.by('Bo Sample')['id']); b.pg.locator('#v-plan .pls-form').wait_for()
def push(b, at, wait=60):
    b.pg.wait_for_timeout(max(0, 420 - (time.time() - getattr(b, 'pushed', 0)) * 1000)); at.click(); b.pushed = time.time(); b.pg.wait_for_timeout(wait)
def shut(b): call(b, 'signcancel')
def put_back(b, n=0): push(b, b.pg.locator('#v-plan .pls-form [data-do=signput]').nth(n))
def day_lines(b): return b.pg.locator('#v-plan .pls-form .pls-day label').all_inner_texts()
def clear_nth(b, j): open_bo(b); push(b, b.pg.locator('#v-plan .pls-form .pls-day').nth(j).get_by_role('button')); keep_form(b)
def keep_form(b): push(b, b.pg.locator('#v-plan .pls-form [data-do=signsave]:not([data-a])'))

def by_mistake(p, part, size):
    b = B(p); tag0 = f'by mistake {size[0]}'
    for i, (name, bo, clock, how) in enumerate(STANDS):
        if i % 4 != part: continue
        tag = f'{tag0}, {name}'; two_events(b, size, bo, clock)
        for f in how: f(b)
        ok(not b.form(), f'{tag}: (the card stands, no form is open)')
        now = b.clock; then = next_day(now); s = keep_all(b); same_day = bo_all(b); put_all(b, s, then); want = bo_all(b); put_all(b, s, now); open_bo(b); lines = day_lines(b); shut(b); ok('Cleared:' not in want['form'], f'{tag}: (nothing cleared yet)')
        # every Clear of the form
        for j, l in enumerate(lines):
            put_all(b, s, now); clear_nth(b, j); u = b.pg.locator('#undo').inner_text(); after = bo_card(b); cleared = keep_all(b); ok(u.startswith('Saved: Bo') and 'Undo' in u and 'Cleared' not in after and 'Put it back' not in after, f'{tag}: Clear beside "{l}", saved: there is an Undo, and the card itself says nothing of it', [u, after])
            push(b, b.pg.locator('#undo [data-do=undo]')); d = differs(same_day, bo_all(b)); ok(not d, f'{tag}: "{l}": Undo: all as it was', d)
            put_all(b, cleared, then)
            if not j: anew(b)       # once for each state really opened again
            open_bo(b); t = b.text('.pls-form'); n = b.pg.locator('#v-plan .pls-form [data-do=signput]').count(); ok(n == 1 and t.count('Cleared: ') == 1, f'{tag}: "{l}": the next day the form says what was cleared, once', t[-260:])
            if not n: shut(b); continue
            put_back(b); ok(b.pg.locator('#v-plan .pls-form [data-do=signput]').count() == 0 and day_lines(b) == lines and b.pg.evaluate("document.activeElement.closest('.pls-day') !== null"), f'{tag}: "{l}": put back, it stands in the form again, and the keyboard is there', day_lines(b)); keep_form(b)
            if not j: anew(b)
            d = differs(want, bo_all(b)); ok(not d, f'{tag}: "{l}": put back and saved: as if it had not been cleared', d)
        # every step on the card, and its own Clear the next day
        put_all(b, s, now); steps = b.card('Bo').locator('[data-do=signstep], [data-do=signnot], [data-do=signheard], [data-do=signdid]').evaluate_all("l => l.map(e => [e.dataset.do, e.dataset.b || '', e.innerText.trim()])")
        for verb, field, word in steps:
            put_all(b, s, now); push(b, b.card('Bo').locator(f'[data-do={verb}]' + (f'[data-b={field}]' if field else '')))
            if field == 'invited_on': b.fill(to='*', other='Something quite else'); keep_form(b)
            c = bo_card(b); ok(c != same_day['card'] or field == 'welcomed_on', f'{tag}: {word}: (pressed)', c); put_all(b, None, then); k = {'signnot': 'no_on', 'signheard': 'told_on', 'signdid': 'came_on'}.get(verb, field); open_bo(b); push(b, b.pg.locator(f'#v-plan .pls-form [data-do=signclear][data-a={k}]')); keep_form(b)
            d = differs(want, bo_all(b)); ok(not d, f'{tag}: "{word}" pressed by mistake, cleared the next day: as if it had not been pressed', d)
        # and Remove
        put_all(b, s, now); open_bo(b); push(b, b.pg.locator('#v-plan [data-do=signremove]')); put_all(b, None, then); back = b.pg.get_by_role('button', name='Bring back: Bo Sample'); back.count() or call(b, 'signgone'); push(b, back); d = differs(want, bo_all(b)); ok(not d, f'{tag}: Remove, and brought back the next day: all is there', d)
    b.done(tag0)

@test
def pressed_by_mistake(p):
    """every Clear of the form and every button of the card, in each state a card can be in, pressed by mistake and put right the next day"""
    by_mistake(p, 0, PHONE)

@test
def pressed_by_mistake_2(p):
    """the same, the second part"""
    by_mistake(p, 1, WIDE)

@test
def pressed_by_mistake_3(p):
    """the same, the third part"""
    by_mistake(p, 2, PHONE)

@test
def pressed_by_mistake_4(p):
    """the same, the last part"""
    by_mistake(p, 3, WIDE)

def undo_a_save(p, size):
    b = B(p); tag = f'undo a save {size[0]}'; CAME = dict(came_on='2026-04-11'); HAD, NEW = f'Came to {STREET}', f'Invited to {EVENING}'; strip = lambda: ' '.join(b.pg.locator('#undo').inner_text().split()) if b.pg.locator('#undo').is_visible() else ''
    key = lambda: (b.pg.evaluate("document.activeElement?.blur()"), b.pg.keyboard.press('Control+z'), b.pg.wait_for_timeout(500)); row = lambda: {k: v for k, v in b.by('Bo Sample').items() if v}; plain = lambda: {k: v for k, v in row().items() if k != 'cleared' and not k.endswith('_was')}; sure = lambda: b.pg.wait_for_timeout(420)
    # what was typed over: a phone number, an email, everything. Undo and Command Z put back all of it and nothing else
    two_events(b, size, {}); r0 = b.by('Bo Sample'); i = r0['id']; b.open_card(i); b.save(); ok(strip() == 'Saved: Bo', f'{tag}: nothing changed: saved, and there is nothing to undo', strip()); sure()
    for what, typed in (('the number', dict(phone='8085550199')), ('the email', dict(email='other@example.com')), ('all of it', dict(name='Beau Sample', phone='8085550198', zip='96817', email='x@example.com', note='After work', call=False, mail=True))):
        for how in (b.undo, key):
            b.open_card(i); b.fill(**typed); b.save(); r = next(x for x in b.rows() if x['id'] == i); ok(r != r0 and strip() == f"Saved: {typed.get('name', 'Bo').split()[0]} Undo", f'{tag}: {what} typed over: the message has Undo', [strip(), r]); how(); r = next(x for x in b.rows() if x['id'] == i); ok(r == r0 and not b.form() and strip() == '' or r == r0 and 'Undo' not in strip(), f'{tag}: {what}: as it was', [strip(), {k: [r[k], r0.get(k)] for k in r if r[k] != r0.get(k)}]); sure()
    ok(b.pg.evaluate("document.activeElement.dataset.a") == i, f'{tag}: and the keyboard is on the name'); b.shot(f'undo-a-save-{size[0]}')
    # the same number as somebody else: both are said, and the Undo stands there too
    b.add(name='Cy Sample', phone='8085550177', call=True); sure(); b.open_card(i); b.fill(phone='8085550177'); b.save(); ok(strip() == 'Saved: Bo. Cy has the same number Undo', f'{tag}: the same number: the words and the Undo', strip()); b.shot(f'same-number-undo-{size[0]}'); over = b.pg.evaluate("document.documentElement.scrollWidth - innerWidth"); ok(over <= 0, f'{tag}: it fits', over); b.undo(); ok(b.by('Bo Sample')['phone'] == r0['phone'], f'{tag}: the same number: as it was')
    # somebody new: Undo takes them off again, and they are among who was removed
    sure(); n = len(b.rows()); b.add(name='Dee Sample', phone='8085550166', call=True); ok(strip() == 'Saved: Dee Undo' and len(b.rows()) == n + 1, f'{tag}: somebody new has an Undo', strip()); b.undo(); ok(len(b.rows()) == n and 'Dee Sample' not in b.pg.inner_text('#v-plan'), f'{tag}: and is off the list again', len(b.rows())); b.act('signgone'); b.pg.get_by_role('button', name='Bring back: Dee Sample').click(); b.pg.wait_for_timeout(350); ok(b.card('Dee').count() == 1, f'{tag}: and can be brought back')
    b.act('signadd'); b.fill(name='Eve Sample', phone='8085550155', call=True); b.act('signsave', 'more'); ok(b.form() == 1 and strip() == '', f'{tag}: "Save and add another": the word stands above the form, no message lies over it', strip()); b.act('signcancel')
    # the visit that was lost (a tester, 27 December)
    again = lambda to=EVENING, **k: again_to(to, **k)(b)
    two_events(b, size, CAME, '2026-04-12'); again(); was = plain(); c0 = bo_card(b); sure(); bo_form(b); clear(b, HAD); b.save(); c = bo_card(b); ok(HAD not in c and NEW in c and strip() == 'Saved: Bo Undo', f'{tag}: the visit cleared', [c, strip()]); key(); ok(bo_card(b) == c0 and plain() == was, f'{tag}: Command Z: they were there', bo_card(b))
    sure(); bo_form(b); clear(b, HAD); b.save(); anew(b, '2026-04-13'); t = bo_form(b); ok(f'Cleared: {HAD}. Put it back' in t and b.pg.get_by_role('button', name=f'Put it back: {HAD}').count() == 1, f'{tag}: the next day the form says so', t[-260:]); b.shot(f'cleared-{size[0]}')
    put_back(b); b.act('signcancel'); ok(HAD not in bo_card(b), f'{tag}: Cancel: nothing was put back', bo_card(b)); sure(); t = bo_form(b); ok(f'Cleared: {HAD}.' in t, f'{tag}: and it is still offered', t[-200:])
    put_back(b); b.fill(phone='8085550144', note='Call after six'); sure(); clear(b, HAD); b.save(); ok(plain()['phone'] == '+18085550144' and HAD not in bo_card(b) and [c['k'] for c in row()['cleared']] == ['came_on'], f'{tag}: put back, cleared again in the same form, a number typed: only the number is new, and it is kept once', row()); sure()
    t = bo_form(b); ok(t.count('Cleared: ') == 1, f'{tag}: one line', t[-300:]); put_back(b); b.fill(phone='8085550101', note=''); b.save(); ok(plain() == was and strip() == 'Saved: Bo Undo', f'{tag}: put back, with the old number: all as it was', [plain(), was]); key(); ok(HAD not in bo_card(b) and plain()['phone'] == '+18085550144' and row()['cleared'], f'{tag}: Undo of that: cleared as before, and still to be put back', row()); sure(); bo_form(b); put_back(b); b.fill(phone='8085550101', note=''); b.save()
    # other things happened since: it takes its place among what they came to, by its day
    sure(); bo_form(b); clear(b, HAD); b.save(); anew(b, '2026-04-26'); b.card('Bo').locator('[data-b=came_on]').click(); b.pg.wait_for_timeout(400); again('*', other='A walk on the beach'); c1 = bo_card(b); ok(HAD not in c1 and f'Came to {EVENING} Invited to A walk on the beach' in c1, f'{tag}: (since then they came to the next, and were invited once more)', c1); sure(); bo_form(b); put_back(b); b.save(); c = bo_card(b); ok(f'{HAD} Came to {EVENING} Invited to A walk on the beach' in c, f'{tag}: put back in its place, and nothing else is changed', c)
    sure(); bo_form(b); ok(b.pg.locator('#v-plan .pls-form [data-do=signput]').count() == 0, f'{tag}: and is not offered again'); b.act('signcancel')
    # both visits cleared at once, and put back one after the other, the later one first
    sure(); bo_form(b); clear(b, HAD); sure(); clear(b, f'Came to {EVENING}'); b.save(); c2 = bo_card(b); ok('Came to' not in c2, f'{tag}: both cleared', c2); anew(b, '2026-04-27'); sure(); bo_form(b); n = b.pg.locator('#v-plan .pls-form .pls-back').all_inner_texts(); ok(len(n) == 2 and EVENING in n[0] and STREET in n[1], f'{tag}: two lines, the latest above', n); b.shot(f'cleared-two-{size[0]}'); put_back(b); put_back(b); b.save(); ok(bo_card(b) == c, f'{tag}: both put back, each in its place', bo_card(b))
    # the only thing a card says is that they came: cleared, invited to something else, and it is there again as a line of its own
    two_events(b, size, CAME, '2026-04-12'); sure(); bo_form(b); clear(b, 'Came'); clear(b, 'Invited'); b.save(); c = bo_card(b); ok('Came' not in c and 'Invited' not in c, f'{tag}: Invited and Came cleared: nothing is left', c); again(); sure(); t = bo_form(b); ok(f'Cleared: {HAD}.' in t and t.count('Cleared: ') == 1, f'{tag}: invited to the next: that they came to the first is offered still', t[-300:]); put_back(b); b.save(); c = bo_card(b); ok(f'{HAD} {NEW}' in c, f'{tag}: both on the card', c)
    # an invitation that was cleared is no longer offered once they are invited to something else
    two_events(b, size, {}, '2026-04-05'); sure(); bo_form(b); clear(b, 'Invited'); b.save(); again(); sure(); t = bo_form(b); ok('Cleared' not in t and NEW[11:] in b.pg.locator('#pls-tied option:checked').inner_text(), f'{tag}: a newer invitation stands: the old one is not offered', t[-300:]); b.act('signcancel')
    # removed, and signed up again: a new start, and what they came to can be put back
    two_events(b, size, CAME, '2026-04-12'); again(); sure(); bo_form(b); b.act('signremove'); sure(); b.add(name='Bo Sample', phone='8085550101', call=True); c = bo_card(b); ok(HAD not in c and NEW not in c and strip() == 'Saved: Bo Undo', f'{tag}: removed and signed up again: a new start', [c, strip()]); sure(); t = bo_form(b); ok(f'Cleared: {HAD}.' in t and t.count('Cleared: ') == 1, f'{tag}: what they came to can be put back', t[-300:]); put_back(b); b.save(); ok(HAD in bo_card(b), f'{tag}: and stands again', bo_card(b))
    # a name of an idea is only ever words
    ODD = 'Tea & <b>talk</b> "at mine"'; two_events(b, size, dict(came_on='2026-04-11', invited_id='', invited_day='', invited_to=ODD), '2026-04-12'); again(); c0 = bo_card(b); sure(); bo_form(b); clear(b, 'Came to Tea'); b.save(); sure(); t = bo_form(b); ok(f'Cleared: Came to {ODD}. Put it back' in t, f'{tag}: odd signs stay as they are typed', t[-220:]); put_back(b); ok(any(ODD in l for l in day_lines(b)), f'{tag}: in the label too', day_lines(b)); b.save(); ok(bo_card(b) == c0, f'{tag}: odd signs: as it was', bo_card(b))
    b.done(tag)

@test
def save_undone(p):
    """Save has an Undo and Command Z, as every other step has, and a visit that was cleared can be put back later (a tester, 27 December: that somebody had been there was lost for good)"""
    undo_a_save(p, PHONE)

@test
def save_undone_wide(p):
    """the same on a laptop"""
    undo_a_save(p, WIDE)

@test
def cleared_then_put_right(p):
    """a day put right in the calendar holds, also for what was cleared before it: with Undo, and put back later"""
    b = B(p); sure = lambda: b.pg.wait_for_timeout(420)
    for size in (PHONE, WIDE):
        W4, W3 = f"Came to {words('04-04')}", f"Came to {words('04-03')}"
        for how in ('undo', 'later'):
            it_is_over(b, size); tag = f'cleared, then put right {size[0]}, {how}'; again = lambda n: (b.card(n).locator('[data-b=invited_on]').click(), b.pg.wait_for_timeout(350), b.fill(to=EVENING), b.save()); wipe = lambda n, w: (sure(), b.card(n).locator('.pls-name').click(), b.pg.wait_for_timeout(350), clear(b, w), b.save())
            again('Abe'); c0 = on_cards(b)['Abe']; wipe('Abe', W4); ok('Came to' not in on_cards(b)['Abe'], f'{tag}: (the visit is cleared)', on_cards(b)['Abe']); in_calendar(b, 'to 04-03'); b.pg.evaluate("window.__nextup.APP.verbs.planview('people')"); b.pg.wait_for_timeout(300)
            if how == 'undo': b.pg.evaluate("document.activeElement?.blur()"); b.pg.evaluate("async () => { const m = await import('./nextup2/m.js'), e = [...m.logOf()].reverse().find(e => /^Saved: Abe/.test(e.say)); await window.__nextup.APP.undo(e.n); }"); b.pg.wait_for_timeout(500)
            else: anew(b, '2026-04-07'); b.card('Abe').locator('.pls-name').click(); b.pg.wait_for_timeout(350); t = b.text('.pls-form'); ok(f'Cleared: {W3}. Put it back' in t, f'{tag}: the line has the right day', t[-240:]); put_back(b); b.save()
            ok(on_cards(b)['Abe'] == c0.replace(W4, W3), f'{tag}: they came, on the right day', [on_cards(b)['Abe'], c0])
    b.done('cleared, then put right')

@test
def no_by_mistake(p):
    """"Not this time" pressed for the wrong person on an event still ahead, and seen a day later: the no stayed on the card for good once the event had moved (testers, 26 December). The form has a line for it, and its Clear puts the invitation back as it was"""
    b = B(p); heads = lambda: [h for h in GROUPS if 'Bo Sample' in b.under(h)]; NO = f'Not this time: {STREET}'; row = lambda: b.by('Bo Sample'); INV = ('invited_on', 'invited_day', 'knows_off', 'invited_to', 'told_on', 'told_was')
    for size in (PHONE, WIDE):
        tag = f'no by mistake {size[0]}'; two_events(b, size, {}); before, had = bo_card(b), {k: row().get(k) or None for k in INV}; ok('Not this time:' not in bo_form(b), f'{tag}: no line for it before'); b.act('signcancel'); b.act('signnot'); anew(b, '2026-03-17'); after = bo_card(b); ok(f'Invited to {STREET}: not this time' in after and heads() == ['Invite next'], f'{tag}: pressed', after)
        t = bo_form(b); ok(NO in t and line(b, NO).locator('input').input_value() == '2026-03-16', f'{tag}: the form names it, with the day it was pressed', t[-260:]); b.shot(f'no-form-{size[0]}'); clear(b, NO); b.act('signcancel'); ok(bo_card(b) == after, f'{tag}: Cancel leaves it'); bo_form(b); b.fill(note='Brings a friend'); b.save(); ok(bo_card(b) == after, f'{tag}: so does a note', bo_card(b))
        bo_form(b); clear(b, NO); b.save(); ok(bo_card(b) == before and heads() == ['See if they came'] and {k: row().get(k) or None for k in INV} == had and not row()['missed_on'], f'{tag}: cleared: invited as before', [bo_card(b), row()]); anew(b); c = bo_card(b); t = bo_form(b); l = day_lines(b); ok(c == before and not any('Not this time' in x for x in l) and t.count('Not this time') == 1 and f'Cleared: {NO}. Put it back' in t, f'{tag}: after a reload too, and the line is gone but for the quiet one', [l, t[-260:]]); b.act('signcancel')
        b.act('signnot'); move(b, X, on='2026-04-18'); bo_form(b); clear(b, NO); b.save(); c = bo_card(b); ok('Invited to Talk with my street, Sat, April 18. Bo was told Sat, April 11. The day has changed. Let Bo know' in c and 'not this time' not in c, f'{tag}: the event has moved since: the no is gone, and they have to hear it', c)
        two_events(b, size, {}); b.act('signnot'); move(b, X, removed_at='2026-03-16T10:00:00Z'); bo_form(b); clear(b, NO); b.save(); c = bo_card(b); ok(f'Invited to {STREET} It is off your calendar. Let Bo know' in c, f'{tag}: called off since: they have to hear that', c)
        two_events(b, size, {}); b.act('signnot'); b.step('Bo'); b.fill(to=EVENING); b.save(); c = bo_card(b); ok(f'Invited to {EVENING}' in c and f'{STREET}: not this time' in c, f'{tag}: a no, and invited to something else', c); had = row()['invited_id']; anew(b); bo_form(b); clear(b, NO); b.save(); c = bo_card(b); ok(f'Invited to {EVENING}' in c and 'not this time' not in c and row()['invited_id'] == had and heads() == ['See if they came'], f'{tag}: cleared: only the no goes', c)
        two_events(b, size, dict(knows_off=False, told_on='2026-03-15', told_was=dict(invited_day='2026-04-04', knows_off=False, invited_to='Talk with my street, Sat, April 4'))); had = {k: row().get(k) for k in INV}; b.act('signnot'); anew(b); bo_form(b); clear(b, NO); b.save(); ok({k: row().get(k) for k in INV} == had and 'Told of the change' in bo_form(b), f'{tag}: what they had been told comes back with it', row())
    b.done('no by mistake')

@test
def typed_since(p):
    """a name opened, a word typed, and Save where the name had stood, all within a moment: Save did nothing (26 December). Whoever has typed has seen the page. With nothing typed the second press of a double press still finds nothing to press"""
    b = B(p)
    for size in (PHONE, WIDE):
        for typed_ in (True, False):
            two_events(b, size, {}); pg = b.pg; pg.add_style_tag(content='#v-plan .pls{padding-bottom:1400px}'); pg.wait_for_timeout(1300); pg.evaluate("window.__at = []; addEventListener('pointerdown', e => __at.push(e.timeStamp), true)"); q = b.card('Bo').locator('.pls-name').bounding_box(); x, y = q['x'] + 20, q['y'] + q['height'] / 2
            pg.mouse.click(x, y); pg.wait_for_selector('#pls-name');
            if typed_: pg.evaluate("document.querySelector('#pls-name').focus({ preventScroll: true })"); pg.keyboard.press('End'); pg.keyboard.type('x')
            pg.evaluate("""async y => { const e = [...document.querySelectorAll('#v-plan .pls-form [data-do=signsave]')].find(e => e.getClientRects().length), off = () => { const r = e.getBoundingClientRect(); return r.y + r.height / 2 - y; }, frame = () => new Promise(f => requestAnimationFrame(f));
                for (let still = 0, n = 0; still < 4 && n < 40; n++) { if (Math.abs(off()) <= 2) still++; else { still = 0; for (let q = e.parentElement; q; q = q.parentElement) if (Math.abs(off()) > 2) q.scrollBy({ top: off(), behavior: 'instant' }); } await frame(); } }""", y)      # typing brings its own box into sight, and the page glides there: so this comes after it, until Save has stood still for four frames
            r = pg.locator('#v-plan .pls-form [data-do=signsave]:not([data-a])').bounding_box(); near = abs(r['y'] + r['height'] / 2 - y) < 30 and abs(max(x, r['x'] + 6) - x) < 30; pg.mouse.click(max(x, r['x'] + 6), r['y'] + r['height'] / 2); pg.wait_for_timeout(500); t = pg.evaluate('__at'); quick = t[-1] - t[0] < 1150
            ok(near, f'typed since {size[0]}: Save stands where the name was', [r, x, y])
            if typed_: ok(not b.form() and any('x' in r['name'] for r in b.rows()), f'typed since {size[0]}: Save saves, {t[-1] - t[0]:.0f} ms after the name was opened', b.form())
            elif quick: ok(b.form() == 1, f'typed since {size[0]}: with nothing typed the press is still held', b.form())
    b.done('typed since')

@test
def told_by_mistake(p):
    """"They know now" pressed for somebody who was not told, and seen only when the message with Undo is gone: nothing ever asked again (two testers of 26 December). The form says it was pressed, and its Clear puts back what they had heard"""
    b = B(p); ID = 'aaaaaaaa-0000-4000-8000-000000000032'; card = lambda: ' '.join(b.card('Bo').inner_text().split()); LINE = '#v-plan .pls-form #pls-told_on'; was = lambda: {k: b.by('Bo Sample').get(k) for k in ('invited_id', 'invited_day', 'knows_off', 'invited_to')}
    def seed(size, on, live=True, heard='2026-04-11', off=False):
        b.fresh(size, people=False); b.pg.evaluate(f"""async ([id, on, live, heard, off]) => {{ {KEEP} const pick = 'aaaaaaaa-0000-4000-8000-000000000031'; await k.plans.save({{ id: pick, month: '2026-04-01', idea_id: null, own_title: 'Talk with my street', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }});
          await k.dates.save({{ id, pick_id: pick, removed_at: live ? null : '2026-03-16T10:00:00Z' }}, {{ on, from: '', to: '', place: '' }}); const l = await k.signups.read('2026-03-16'); for (const r of l.slice(1)) await k.signups.save(r, {{ removed_at: '2026-03-16T10:00:00Z' }});
          await k.signups.save(l[0], {{ name: 'Bo Sample', welcomed_on: '2026-03-12', invited_on: '2026-03-12', invited_id: id, invited_day: heard, knows_off: off, invited_to: 'Talk with my street, ' + (heard === '2026-04-11' ? 'Sat, April 11' : 'Fri, March 20'), came_on: '', missed_on: '' }}); }}""", [ID, on, live, heard, off]); b.reload(False); b.people()
    def form(): b.card('Bo').locator('.pls-name').click(); b.pg.wait_for_timeout(350)
    def again(): b.reload(False); b.people()      # the message with Undo is gone
    for size in (PHONE, WIDE):
        for name, says, k in (('another day', 'The day has changed. Let Bo know', dict(on='2026-04-18')), ('off', 'It is off your calendar. Let Bo know', dict(on='2026-04-11', live=False)), ('off, then a new day', 'It has a new day: Sat, April 18. Let Bo know', dict(on='2026-04-18', off=True)), ('a day that is over', 'The day has changed. Let Bo know', dict(on='2026-03-14', heard='2026-03-20'))):
            tag = f'told by mistake {size[0]}, {name}'; seed(size, **k); before, had, head = card(), was(), [h for h in GROUPS if 'Bo Sample' in b.under(h)]; form(); ok(says in before and not b.pg.locator(LINE).count() and 'Told of' not in b.text('.pls-form'), f'{tag}: a reminder, and in the form no word of it', before); b.act('signcancel')
            b.card('Bo').locator('[data-do=signheard]').click(); b.pg.wait_for_timeout(300); again(); after = card(); ok('Let Bo know' not in after and was() != had, f'{tag}: They know now: no reminder', after)
            form(); ok('Told of the change' in b.text('.pls-form') and b.pg.input_value(LINE) == '2026-03-16', f'{tag}: the form says when that was pressed', b.text('.pls-form')[-260:]); b.act('signclear', 'told_on'); ok(b.pg.input_value(LINE) == '', f'{tag}: Clear empties it'); b.shot(f'told-{size[0]}'); b.act('signcancel'); ok(card() == after, f'{tag}: Cancel leaves it as it was', card())
            form(); b.act('signclear', 'told_on'); b.save(); ok(card() == before and was() == had and [h for h in GROUPS if 'Bo Sample' in b.under(h)] == head, f'{tag}: cleared and saved: the reminder is back, word for word', [card(), was(), head]); again(); ok(card() == before, f'{tag}: after a reload too', card()); form(); ok(not b.pg.locator(LINE).count(), f'{tag}: and the line is gone from the form'); b.act('signcancel')
        # something else saved in the form does not touch it, and a new invitation starts without it
        tag = f'told by mistake {size[0]}'; b.card('Bo').locator('[data-do=signheard]').click(); b.pg.wait_for_timeout(300); again(); heard = was(); form(); b.fill(note='Brings a friend'); b.save(); form(); ok(was() == heard and b.pg.input_value(LINE) == '2026-03-16', f'{tag}: a note saved: still told', was()); b.act('signclear', 'invited_on'); b.save(); r = b.by('Bo Sample'); ok(not r['told_on'] and not r['told_was'] and not r['invited_on'], f'{tag}: the invitation cleared: that goes with it', r)
        # once the day is over nobody can be told in time. The card of whoever was not goes on saying so, and one that is taken back only then says so too
        def later(to): b.pg.evaluate("to => { window.__real ||= Date.now.bind(Date); const n = Math.round((Date.parse(to) - Date.parse('2026-03-16')) / 864e5); Date.now = () => window.__real() + n * 864e5; }", to); [(b.pg.evaluate(f"window.__nextup.APP.verbs.planview('{v}')"), b.pg.wait_for_timeout(300)) for v in ('list', 'people')]
        NOT = 'Bo was not marked as told.'; seed(size, on='2026-04-11', live=False); later('2026-04-19'); c = card(); ok(f'Sat, April 11, which was called off. {NOT}' in c and 'They know now' not in c and 'Not this time' not in c and 'Bo Sample' in b.under('Invite next'), f'{tag}: called off, over, and never told: the card says so', c); b.shot(f'never-told-{size[0]}')
        seed(size, on='2026-04-11', live=False); b.card('Bo').locator('[data-do=signheard]').click(); b.pg.wait_for_timeout(300); again(); later('2026-04-19'); c = card(); ok('which was called off.' in c and 'marked as told' not in c, f'{tag}: told in time: not a word of it', c)
        form(); b.act('signclear', 'told_on'); b.save(); c = card(); ok(NOT in c and 'Bo Sample' in b.under('Invite next'), f'{tag}: and taken back when it is over: it says so', c)
        seed(size, on='2026-03-14', heard='2026-03-20'); b.card('Bo').locator('[data-do=signheard]').click(); b.pg.wait_for_timeout(300); b.pg.evaluate(f"async id => {{ {KEEP} const d = (await k.dates.read()).find(d => d.id === id); await k.dates.save(d, {{ on: '2026-04-18' }}); }}", ID); again(); c = card(); ok('The day has changed. Let Bo know' in c and NOT not in c, f'{tag}: told when it was over, and then it has a new day: a reminder', c)
        later('2026-04-19'); c = card(); ok(f'Sat, April 18. {NOT}' in c and 'Let Bo know' not in c and 'They came' in c, f'{tag}: and when that is over: not marked as told', c)
    b.done('told by mistake')

@test
def down_the_list(p):
    """going down a list, one press each: everybody pressed is marked, also at two presses a second, and nobody by the second half of a double press. Whoever is done keeps their place, with a word and no button (two testers of 26 December: three of five were marked)"""
    b = B(p); mid = lambda q: (q['x'] + q['width'] / 2, q['y'] + q['height'] / 2); NEW, NEXT = 'Welcome these first', 'Invite next'
    BTN = lambda head, verb='signstep': b.pg.locator(f'#v-plan .pls-g[aria-label="{head}"] [data-do={verb}]'); did = lambda name: b.pg.locator('#v-plan .pls-did', has=b.pg.locator('b', has_text=name))
    def five(size): pg = b.fresh(size); b.act('signmany'); b.sheet(*[(f'{n} Test', f'808555017{i}') for i, n in enumerate(('Una', 'Dua', 'Tria', 'Quad', 'Penta'))]); b.save(); pg.wait_for_timeout(1400); return pg
    for size in (PHONE, WIDE):
        tag = f'down the list {size[0]}'
        for ms in (250, 700, 1100):
            pg = five(size); n = BTN(NEW).count(); moved = []
            for _ in range(5):
                BTN(NEW).first.scroll_into_view_if_needed(); then = BTN(NEW).nth(1).bounding_box(); pg.mouse.click(*mid(BTN(NEW).first.bounding_box())); pg.wait_for_timeout(ms); moved.append(abs(BTN(NEW).first.bounding_box()['y'] - then['y']) if then and BTN(NEW).count() else 0)
            ok(n - BTN(NEW).count() == 5 and all(x['welcomed_on'] for x in b.rows() if x['name'].endswith(' Test')), f'{tag}: five people, {ms} ms apart: all five are marked', n - BTN(NEW).count()); ok(max(moved) <= 1, f'{tag}: and the next button stays where it is', moved)
        ok(all(did(x).count() == 1 for x in ('Una', 'Dua', 'Tria', 'Quad', 'Penta')) and did('Una').inner_text().split('\n')[1:] == [f'Welcomed. Now under {NEXT}.'] and not did('Una').locator('button,a').count(), f'{tag}: each keeps their place, with a word and no button', did('Una').all_inner_texts())
        ok('Una Test' in b.under(NEXT) and 'Una Test' not in b.under(NEW), f'{tag}: and their card is under {NEXT}', b.under(NEXT)); b.shot(f'down-{size[0]}')
        b.press('#v-plan .pld-switch [data-a=list]', 300); b.people(); ok(not pg.locator('#v-plan .pls-did').count(), f'{tag}: People opened anew: the places are gone')
        # the second half of a double press, at any speed, marks nobody else; Undo brings the card back to its place
        for ms in (30, 300, 900):
            pg = five(size); n = BTN(NEW).count(); BTN(NEW).first.scroll_into_view_if_needed(); at = mid(BTN(NEW).first.bounding_box()); pg.mouse.click(*at); pg.wait_for_timeout(ms); pg.mouse.click(*at); pg.wait_for_timeout(300); ok(BTN(NEW).count() == n - 1, f'{tag}: pressed twice {ms} ms apart: one person', n - BTN(NEW).count())
        b.undo(); ok(BTN(NEW).count() == n and not pg.locator('#v-plan .pls-did').count(), f'{tag}: Undo: the card is in its place again', BTN(NEW).count())
        # the same for what else takes a person to another heading, or off the list
        b.step('Una Test'); b.card('Una Test').locator('[data-do=signstep]').click(); pg.wait_for_timeout(300); b.fill(to='*', other='A made-up fair'); b.save(); ok(did('Una').last.inner_text().split('\n')[1].startswith('Invited. Now under') and pg.locator('#v-plan .pls-g[aria-label="Invite next"] .pls-did').count() == 1, f'{tag}: invited: the place stays', did('Una').all_inner_texts())
        b.card('Dua Test').locator('.pls-name').click(); pg.wait_for_timeout(300); b.act('signremove'); ok(did('Dua').inner_text().split('\n')[1:] == ['Removed.'] and not b.card('Dua Test').count(), f'{tag}: removed: the place stays, and says so', did('Dua').all_inner_texts()); b.undo(); ok(b.card('Dua Test').count() == 1 and not did('Dua').count(), f'{tag}: and Undo brings the card back')
        # a new day, and five who were told the old one: "They know now" leaves them under their heading, with less on the card
        pg = five(size); pg.evaluate(f"""async () => {{ {KEEP} const pick = 'aaaaaaaa-0000-4000-8000-000000000021', id = 'aaaaaaaa-0000-4000-8000-000000000022', heard = 'Talk with my street, Sat, April 11'; await k.plans.save({{ id: pick, month: '2026-04-01', idea_id: null, own_title: 'Talk with my street', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }});
          await k.dates.save({{ id, pick_id: pick, removed_at: null }}, {{ on: '2026-04-18', from: '', to: '', place: '' }}); for (const r of await k.signups.read('2026-03-16')) await k.signups.save(r, r.name.endsWith(' Test') ? {{ welcomed_on: '2026-03-12', invited_on: '2026-03-12', invited_id: id, invited_day: '2026-04-11', knows_off: false, invited_to: heard }} : {{ removed_at: '2026-03-16T10:00:00Z' }}); }}"""); b.reload(False); b.people(); pg.wait_for_timeout(1400)
        SEE = 'See if they came'; moved = []; ok(BTN(SEE, 'signheard').count() == 5, f'{tag}: five have to hear of a new day', BTN(SEE, 'signheard').count())
        for _ in range(5):
            q = BTN(SEE, 'signheard'); q.first.scroll_into_view_if_needed(); then = q.nth(1).bounding_box() if q.count() > 1 else None; pg.mouse.click(*mid(q.first.bounding_box())); pg.wait_for_timeout(700); moved.append(abs(q.first.bounding_box()['y'] - then['y']) if then and q.count() else 0)
        ok(not BTN(SEE, 'signheard').count() and max(moved) <= 1 and len(b.under(SEE)) == 5, f'{tag}: They know now, 700 ms apart: all five are marked, and nothing slides', [BTN(SEE, 'signheard').count(), moved, b.under(SEE)])
    b.done('down the list')

@test
def straight_to_it(p):
    """a number that is too short in the sheet: the keyboard is in that box, so that the next digit is typed and not taken for a shortcut. And the last place is whole on a narrow phone"""
    b = B(p)
    for size in (WIDE, PHONE, (320, 640)):
        pg = b.fresh(size, people=False); tag = f'straight to it {size[0]}'; b.pick('G1'); b.people(); b.act('signmany'); b.fill(met='Speak at a library book club'); b.sheet(('Ina Test', '8085550143'), ('Bo Test', '80855501')); b.save()
        at = pg.evaluate("[document.activeElement.id, document.activeElement.value, document.activeElement.getAttribute('aria-invalid')]"); ok(at[0].startswith('pls-phone-') and at[2] == 'true', f'{tag}: in the box that is wrong', at); pg.keyboard.type('44'); ok(pg.evaluate("[location.hash, document.activeElement.value.replace(/\\D/g, '')]") == ['#plan', '8085550144'], f'{tag}: the next digits go in, and no other page opens', pg.evaluate("[location.hash, document.activeElement.value]"))
        ok(b.by('Ina Test') and 'Bo Test still needs' in b.text('.pls-told'), f'{tag}: and it says what is saved and what is not', b.text('.pls-told')); b.save(); ok(b.by('Bo Test')['phone'] == '+18085550144', f'{tag}: then it is saved', b.by('Bo Test'))
        b.act('signadd'); b.fill(met='*', other='The swap meet at the old sugar mill in Waialua', name='Pua Test', phone='8085550145'); b.press('#v-plan .pls-form [data-do=signsave][data-a=more]', 350); r = pg.evaluate("() => { const e = document.querySelector('.pls-again'), x = e.getBoundingClientRect(), f = e.closest('.pls-form').getBoundingClientRect(); return [Math.round(x.right - f.right), e.scrollWidth - e.clientWidth, Math.round(x.height), innerWidth]; }"); ok(r[0] <= 0 and r[1] <= 0 and (size[0] > 1000 or r[2] >= 44), f'{tag}: Same place as the last person is whole', r)
    b.done('straight to it')

@test
def to_what(p):
    """with more than one dated thing the person says which. The first one stood there chosen, and a quick Save wrote down the wrong evening"""
    b = B(p); pg = b.fresh(WIDE, people=False); [b.pick(i) for i in ('G1', 'G2')]; b.press('#v-plan [data-do=planview][data-a=cal]', 250)
    for d, n in (('2026-04-08', 0), ('2026-04-16', 1)): b.press(f'#v-plan [data-do=planday][data-a="{d}"]', 250); pg.locator('.pld-choose button').nth(n).click(); pg.wait_for_timeout(250); b.press('#v-plan [data-do=plandatesave]', 300)
    b.people(); b.add(name='Ina Test', phone='808-555-0141', call=True); b.add(name='Kai Test', phone='808-555-0143', text=True); [b.step(n) for n in ('Ina Test', 'Kai Test')]
    b.step('Ina Test'); ok(pg.input_value('#pls-to') == '' and 'Choose' in pg.locator('#pls-to option').all_inner_texts(), 'to what: with two dates, none is chosen', pg.locator('#pls-to option').all_inner_texts())
    b.save(); ok(not b.by('Ina Test')['invited_on'] and b.text('#pls-err'), 'to what: Save asks'); it = [o for o in pg.locator('#pls-to option').all_inner_texts() if 'April 16' in o][0]; pg.select_option('#pls-to', label=it); b.save(); ok(b.by('Ina Test')['invited_to'] == it, 'to what: the one they chose', b.by('Ina Test'))
    b.step('Kai Test'); now = pg.evaluate("document.querySelector('#pls-to').selectedOptions[0].textContent"); ok(now == it, 'to what: the next person, asked to the same', now); b.done('to what')

@test
def removed(p):
    """Undo is gone after a while, or after the page is closed. Somebody removed by mistake still comes back, with all their card had"""
    b = B(p)
    for size in (PHONE, WIDE):
        pg = b.fresh(size); tag = f'removed {size[0]}'; k = b.by('Keoni Madeup'); ok('you removed' not in b.text('#v-plan'), f'{tag}: nobody removed, no line about it')
        b.open_card(k['id']); b.act('signremove', None, 400); b.reload(False); b.people(); ok('Keoni Madeup' not in b.text('#v-plan') and 'See who you removed' in b.text('#v-plan'), f'{tag}: after a reload there is a way to them, and their name is not in sight until it is asked for')
        b.act('signgone'); ok('Keoni Madeup' in b.text('.pls-gone') and pg.locator('.pls-gone [data-do=signgone]').get_attribute('aria-expanded') == 'true' and not pg.evaluate("document.documentElement.scrollWidth > innerWidth"), f'{tag}: they are listed', b.text('.pls-gone'))
        b.act('signreturn', k['id'], 500); now = b.by('Keoni Madeup'); ok(not now['removed_at'] and all(now[x] == k[x] for x in k if x != 'removed_at') and 'Keoni Madeup' in b.under('Invite next') + b.under('See if they came') and not pg.locator('.pls-gone').count(), f'{tag}: back where they were, with everything they had', [k, now]); ok('Keoni is back on your list' in b.text('#undo') + b.text('body'), f'{tag}: and it is said')
        b.add(name='Keoni Other', phone='808-555-0177'); b.open_card(k['id']); b.act('signremove', None, 400); ok('Removed Keoni Madeup' in b.text('#undo'), f'{tag}: two with one first name: the message says which', b.text('#undo')); b.undo()
    b.done('removed')

@test
def twice(p):
    b = B(p); pg = b.fresh()
    ASK = 'This number is on your list already. Is this the same person?'
    for typed_ in ('808-555-0101', '(808) 555 0101', '+1 808.555.0101', '18085550101', '555-0101'):
        b.add(name='Kimo S', phone=typed_); t = b.text('.pls-dup'); ok(ASK in t and 'Yes, update Kimo Sample' in t and 'No, add Kimo S' in t and len(b.rows()) == 4 and not pg.locator('#v-plan .pls-form [data-do=signsave]').count(), f'twice: {typed_} is asked about', t)
        b.act('signback'); ok(not pg.locator('.pls-dup').count() and pg.input_value('#pls-name') == 'Kimo S', 'twice: Go back keeps the words'); b.act('signcancel')
    b.add(name='Kimo S', phone='8085550101', zip='96701', met='*', other='Sample other place', text=True); b.act('signupdate', 'sample-person-01', 400); r = b.by('Kimo Sample')
    ok(len(b.rows(False)) == 4 and (r['id'], r['zip'], r['ok_call'], r['ok_text'], r['signed_on'], r['met']) == ('sample-person-01', '96701', True, True, '2026-03-14', 'A made-up craft fair'), 'twice: Yes puts it on the one card, whose name, day and place stay', r)
    b.undo(); ok(b.by('Kimo Sample')['zip'] == '96700', 'twice: and Undo takes it back')
    # a couple, a parent and a grown child, a kupuna and whoever helps them: one number, two people, each with their own yes
    b.add(name='Tutu Sample', phone='8085550101'); b.act('signupdate', 'new', 400); r = b.by('Tutu Sample'); ok(len(b.rows()) == 5 and r['phone'] == '+18085550101' and not r['ok_call'] and b.by('Kimo Sample')['ok_call'], 'twice: No, someone else is another person with the same number, and another yes', r)
    b.add(name='Third Sample', phone='8085550101'); t = b.text('.pls-dup'); ok('Yes, update Kimo Sample' in t and 'Yes, update Tutu Sample' in t and 'No, add Third Sample' in t, 'twice: with two of them, it asks which', t); b.act('signback'); b.act('signcancel')
    b.add(name='Mail', email='Someone@Example.org'); b.add(name='Mail Two', email='someone@example.ORG'); ok('This email is on your list already.' in b.text('.pls-dup') and len(b.rows()) == 6, 'twice: the same email in any case'); b.act('signupdate', b.by('Mail')['id'], 400)
    ok(len(b.rows()) == 6 and b.by('Mail Two')['email'].lower() == 'someone@example.org', 'twice: the same name with more to it is taken', [r['name'] for r in b.rows()])
    b.act('signadd'); b.fill(name='Next One'); pg.press('#pls-name', 'Enter'); ok(b.focus() == 'INPUT pls-phone' and not pg.locator('#pls-err').count(), 'twice: the keyboard’s Next goes to the next box and saves nothing', b.focus()); b.act('signcancel')
    b.act('signadd'); b.fill(name='Double Press', phone='8085550188'); pg.dblclick('#v-plan .pls-form [data-do=signsave]:not([data-a])'); pg.wait_for_timeout(400)
    ok([r['name'] for r in b.rows()].count('Double Press') == 1 and len(b.rows()) == 7 and not any(r['welcomed_on'] == '2026-03-16' for r in b.rows()), 'twice: a double press makes one person, and takes no step', [r['name'] for r in b.rows()])
    b.act('signadd'); b.fill(name='Double Again', phone='8085550189'); pg.dblclick('#v-plan [data-do=signsave][data-a=more]'); pg.wait_for_timeout(400); ok(len(b.rows()) == 8 and not pg.locator('#pls-err').count(), 'twice: nor Save and add another', [len(b.rows()), b.text('#pls-err')])
    b.done('twice')

@test
def reload(p):
    b = B(p); pg = b.fresh()
    again = lambda s: (b.reload(False), pg.wait_for_selector(s))
    b.act('signadd'); b.fill(name='Half Way', phone='808 555', met='*', other='Sample pa', call=True); pg.wait_for_timeout(100); again('.pls-form')
    got = [pg.input_value(f'#pls-{f}') for f in ('name', 'phone', 'other')]; ok(got == ['Half Way', '808 555', 'Sample pa'] and pg.is_checked('input[data-k=call]'), 'reload: what was typed is still there', got)
    b.press('#v-plan .pld-switch [data-a=list]', 250); b.people(); ok(pg.input_value('#pls-name') == 'Half Way', 'reload: and after a look at the list')
    b.act('signcancel'); b.act('signadd'); ok(pg.input_value('#pls-name') == '', 'reload: Cancel lets it go'); b.act('signcancel')
    b.act('signmany'); b.sheet(('Row One', '808', '')); pg.wait_for_timeout(100); again('.pls-many'); ok(pg.input_value('#pls-name-0') == 'Row One', 'reload: the sheet too'); b.done('reload')

@test
def zones(p):
    b = B(p, 'Asia/Tokyo'); pg = b.fresh(); ok(pg.evaluate('Intl.DateTimeFormat().resolvedOptions().timeZone') == 'Asia/Tokyo', 'zones: the browser is there')
    b.add(name='Far Away', phone='8085550190'); ok(b.by('Far Away')['signed_on'] == '2026-03-16' and 'Mon, March 16' in b.card('Far Away').inner_text(), 'zones: Hawaiʻi’s day', b.by('Far Away')); b.done('zones')

@test
def testers(p):
    """what the first full round found (24 December): the message over the question, the invitation that was forgotten, who can see the names, the day that looked like the event's, an email on the sheet"""
    b = B(p)
    for size in (PHONE, WIDE):
        pg = b.fresh(size); tag = f'testers {size[0]}'; s = b.text('.pls-who'); ok(s == 'When this is real, only you and the admins can see these people. No other coordinator can.', f'{tag}: it says who can see them', s)
        b.act('signadd'); b.fill(name='Mele First', phone='8085550155'); b.act('signsave', 'more'); ok(b.text('.pls-told') == 'Saved: Mele' and not pg.locator('#undo').is_visible(), f'{tag}: saved, and said above the form, so that nothing lies over Save', b.text('.pls-told')); hit = pg.evaluate("() => { const x = [...document.querySelectorAll('#v-plan .pls-form [data-do=signsave]')].pop(), r = (x.scrollIntoView({ block: 'center' }), x.getBoundingClientRect()); return x.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }"); ok(hit, f'{tag}: the button is free at once')
        b.fill(name='Lani Quick', phone='8085550155'); b.save(); ok(pg.locator('.pls-dup').is_visible() and not pg.locator('#undo').is_visible(), f'{tag}: the message is gone when the question opens')
        hit = pg.evaluate("() => [...document.querySelectorAll('.pls-dup button')].filter(x => { const r = x.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(e && x.contains(e)); }).map(x => x.textContent)"); ok(not hit, f'{tag}: and each answer can be pressed', hit); b.act('signback'); b.act('signcancel')
        b.card('Keoni').locator('[data-do=signnot]').click(); pg.wait_for_timeout(350); r = b.by('Keoni Madeup'); c = b.card('Keoni').inner_text(); ok('Invited to A sample potluck: not this time' in c and r['missed_to'] == 'A sample potluck' and r['missed_on'] and 'Keoni Madeup' in b.under('Invite next'), f'{tag}: not this time: what they were asked to stays on the card', [c, r])
        pg.click('#undo [data-do=undo]'); pg.wait_for_timeout(400); c = b.card('Keoni').inner_text(); ok(': not this time' not in c and 'Invited to A sample potluck' in c, f'{tag}: and Undo takes it off again', c)
        b.card('Keoni').locator('[data-do=signnot]').click(); pg.wait_for_timeout(350); b.card('Keoni').locator('[data-do=signstep]').click(); pg.wait_for_timeout(350); pg.select_option('#pls-to', '*'); pg.fill('#pls-other', 'A sample walk'); b.save(); c = b.card('Keoni').inner_text(); ok('Invited to A sample walk' in c and 'Invited to A sample potluck: not this time' in c, f'{tag}: asked to something else: both can be read', c)
        b.card('Keoni').locator('[data-do=signstep]').click(); pg.wait_for_timeout(350); ok(': not this time' not in b.card('Keoni').inner_text(), f'{tag}: once they came, nothing of it')
        ok(re.search(r'A made-up craft fair, added \w{3}, March 14', b.card('Kimo').inner_text()), f'{tag}: the day is the day they were added', b.card('Kimo').inner_text())
        b.act('signmany'); pg.fill('#pls-name-0', 'Email Only'); pg.fill('#pls-email-0', 'only@example.test'); pg.check('input[data-k=mail][data-i="0"]'); pg.fill('#pls-name-1', 'Bad Email'); pg.fill('#pls-email-1', 'nope'); b.save(); r = b.by('Email Only')
        ok(r['email'] == 'only@example.test' and r['ok_email'] and not r['phone'] and pg.input_value('#pls-email-0') == 'nope' and b.text('#pls-err-0') == 'Check the email address.' and 'Bad Email still needs a whole email address.' in b.text('.pls-told'), f'{tag}: an email is enough on the sheet', [r, b.text('.pls-told')])
        x = pg.evaluate("() => { const e = document.querySelector('#pls-err-0').getBoundingClientRect(), f = document.querySelector('#pls-email-0').getBoundingClientRect(); return [e.top - f.bottom, Math.abs(e.left - f.left), document.documentElement.scrollWidth - innerWidth]; }"); ok(0 <= x[0] < 16 and x[1] < 6 and x[2] <= 0, f'{tag}: what is wrong stands under its box', x)
    b.done('testers')

@test
def private(p):
    b = B(p); pg = b.fresh(WIDE, people=False); b.pick('G1'); b.people(); b.add(name='Zelda Quill', phone='8085550177', met='Speak at a library book club')
    hide = lambda s: not re.search(r'Zelda|Quill|555.?0177', s)
    ok(hide(pg.url) and hide(pg.title()), 'private: not in the address or the title', [pg.url, pg.title()])
    b.press('#v-plan .pld-switch [data-a=list]', 250); pg.evaluate("document.getElementById('undo').hidden = true; document.getElementById('say').textContent = ''")      # the message of the save, seen and heard, names them by first name to whoever saved them, as it may
    pg.fill('#find input', 'Zelda'); pg.wait_for_timeout(500); found = pg.inner_text('body'); ok('Nothing for “Zelda”.' in found and hide(found.replace('Nothing for “Zelda”.', '')), 'private: the search does not find them', re.findall(r'.{0,40}(?:Zelda|Quill|555.?0177).{0,40}', found)); pg.fill('#find input', ''); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    b.press('#v-plan [data-do=plansee]:visible', 600); ok(hide(pg.inner_html('#leaf')) and hide(pg.inner_html('#pl-paper')), 'private: not in the panel or on paper')
    pg.evaluate("navigator.clipboard.writeText = async t => { window.__copied = t; }"); b.press('#leaf [data-do=plancopy]', 300); copied = pg.evaluate('window.__copied'); ok(copied and hide(copied), 'private: not in the copied text', copied)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400); pg.evaluate("window.__nextup.APP.go('week')"); pg.wait_for_timeout(600); ok(hide(pg.inner_html('#v-week')), 'private: not on Week')
    kept = pg.evaluate('JSON.stringify({ ...sessionStorage })'); carry = lambda g: g.add_init_script(f"if (!sessionStorage.length) Object.entries({kept}).forEach(([k, v]) => sessionStorage.setItem(k, v))")
    pg.evaluate('sessionStorage.clear()'); pg = b.open(WIDE, 'NT', before=carry)
    ok('Zelda' in pg.evaluate("sessionStorage.getItem('nu2_practice')"), 'private: (the admin’s tab has the practice store)')
    b.press('#v-plan [data-do=readplans]', 700); ok(hide(pg.inner_html('body')), 'private: not on the admin’s reading screen', b.text('#leaf')[:200])
    one = pg.locator('#leaf button', has_text='Coordinator').first
    if one.count(): one.click(); pg.wait_for_timeout(500)
    ok(one.count() >= 0 and hide(pg.inner_html('body')), 'private: nor in the plan they read'); pg.evaluate('window.__nextup.APP.close(true)'); pg.wait_for_timeout(500)
    b.people(); ok(hide(pg.inner_html('body')) and 'Nobody yet.' in b.text('#v-plan .pls'), 'private: another person does not see them', b.text('#v-plan .pls')); b.done('private')

SIZES = ((1440, 900), (1024, 768), (768, 1024), PHONE, (360, 740))
WIDER = "() => [...document.querySelectorAll('html, #v-plan .pl, #v-plan .pls, #v-plan .pl-rail, #v-plan .pls-form, #v-plan .pls-p')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className || e.tagName)"
SMALL = "() => [...document.querySelectorAll('#v-plan .pls :is(button, a, input:not([type=checkbox]), select, .pls-tick), #v-plan .pld-switch button')].filter(e => e.getClientRects().length).map(e => [e.textContent || e.id, Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < 43.5 || x[2] < 43.5)"
@test
def fits(p):
    b = B(p)
    for size in SIZES:
        pg = b.fresh(size); tag = f'fits {size[0]}'
        def look(what):
            pg.wait_for_timeout(250); wide = pg.evaluate(WIDER); ok(not wide, f'{tag} {what}: nothing goes sideways', wide); small = pg.evaluate(SMALL); ok(not small, f'{tag} {what}: every target is 44', small[:6])
            if SHOTS: pg.screenshot(path=f'{SHOTS}/{size[0]}-{what}.png')
        look('list'); b.act('signadd'); look('form'); b.act('signcancel'); b.act('signmany'); b.sheet(('Half Typed', '', '')); b.save(); look('several'); b.act('signcancel')
        b.open_card('sample-person-03'); look('person'); b.act('signcancel'); b.step('Lani'); look('invite')
    b.done('fits')

# Who still has to hear, when an event changes: the table of 26 December (R-443-who-has-to-hear.md in the backend repo), one row a kind of change: what is done to the event of Sat, April 11; what has become of it; its new day;
# and the day people had last heard of, where that is another one. A new kind of change is one more row here. The faults it was written for: whoever was invited to an event that was taken off stood there as if it were still on
HEARD = '2026-04-11'
CHANGED = {
    'nothing': ([], 'as it was', None),
    'later in the month': (['to 2026-04-18'], 'moved', '2026-04-18'),
    'earlier in the month': (['to 2026-04-04'], 'moved', '2026-04-04'),
    'to another month': (['into 2026-05-09'], 'moved', '2026-05-09'),
    'to another month, and the card is not saved': (['into 2026-05-09', 'unsaved'], 'moved', '2026-05-09'),
    'off': (['off'], 'off', None),
    'off, and on again': (['off', 'add 2026-04-11'], 'as it was', None),
    'moved, nobody told, then off': (['to 2026-04-18', 'off'], 'off', '2026-04-18'),
    'moved, they were told, then off': (['to 2026-04-18', 'tell', 'off'], 'off', '2026-04-18', '2026-04-18'),
    'moved, nobody told, off, then a new day': (['to 2026-04-18', 'off', 'add 2026-04-25'], 'new day', '2026-04-25'),
    'off, then a new day': (['off', 'add 2026-04-18'], 'new day', '2026-04-18'),
    'off, then a new day, and somebody to welcome': (['aloha', 'off', 'add 2026-04-18'], 'new day', '2026-04-18'),
    'off, then a new day in another month': (['off', 'add 2026-05-09'], 'new day', '2026-05-09'),
    'the idea taken out, picked again, and on another day': (['out', 'again', 'to 2026-04-18'], 'new day', '2026-04-18'),
    'the month cleared, the idea picked again, and on another day': (['clear', 'again', 'to 2026-04-18'], 'new day', '2026-04-18'),
    'off, a new day, and a second one': (['off', 'add 2026-04-18', 'add 2026-04-25'], 'new day', '2026-04-18'),
    'two days off, then one new': (['add 2026-04-25', 'off', 'off', 'add 2026-04-18'], 'new day', '2026-04-18'),
    'off, a new day, and that off': (['off', 'add 2026-04-18', 'off'], 'off', None),
    'off, and the same idea anew in the plan for May': (['off', 'anew 2026-05-09'], 'off', '2026-05-09'),      # another event: nobody from the first one is asked about it
    'off, with a second day all the time': (['add 2026-04-25', 'off', 'add 2026-04-18'], 'off', None),
}
OFF = ('off', 'out', 'clear')
SAY = {'2026-04-04': 'Sat, April 4', '2026-04-11': 'Sat, April 11', '2026-04-18': 'Sat, April 18', '2026-04-25': 'Sat, April 25', '2026-05-09': 'Sat, May 9'}
def against(row, seen, who, r, front, before=False):
    """what is wrong on one card, against the rules of the table. seen: the day it is looked at.
    Ann: nobody told her. Ben: "They know now", after everything. Dan: "They know now" when it was off, and nobody told him what came later. Cal: said no before"""
    steps, now, on, heard = (*row, HEARD)[:4]; has = lambda b: b in r['buttons']; bad = []; over = lambda d: d < seen
    said, next_, came, tells = r['card'], r['under'] == ('Came' if before else 'Invite next'), has('They came'), has('They know now'); asks = any(who in s and 'come?' in s for s in front); day = on or HEARD
    def want(is_, should, what): bad.extend([] if bool(is_) == bool(should) else [f'{what}: {"there" if is_ else "not there"}'])
    # one question for every card and every day: can one see who was never told of the last change? While it is in time by the reminder, and after it by a sentence (a tester of 26 December: once a called-off day was over, two cards read the same, and only one of the two had been told)
    untold = who == 'Ann' and now != 'as it was' and (now == 'off' or day != HEARD) or who == 'Dan' and now != 'off'; said_so = f'{who} was not marked as told.' in said or f'{who} was told {SAY[HEARD]}.' in said
    want(tells or said_so, untold, 'that nobody told them of the last change'); want(tells and 'not marked as told' in said, False, 'the reminder and "not marked as told" at once')
    want(any(who in s and ' know' in s for s in front), tells, 'the front page has to name them if the card does, and only then: named')
    if before:      # invited again after they came to something: that line stays whatever happens, they stand under Came when the new invitation has come to nothing, and the front page never puts them forward
        want('Came to A made-up fair, Sat, March 7' in said, True, 'what they came to before'); want(has('Invite again'), next_, '"Invite again" under Came, and only there'); want(any(who in s and 'ready to be asked' in s for s in front), False, 'the front page names them as somebody to invite next')
    if who == 'Cal':
        want(tells, False, 'a reminder for somebody who said no'); want(next_ and f'{SAY[HEARD]}: not this time' in said, True, 'the no as it was said'); want(has('They did come'), now != 'off' and over(day), '"They did come"'); want(f'It took place on {SAY[day]}.' in said, now != 'off' and over(day) and day != HEARD, 'the day it took place, before "They did come"'); return bad
    if now == 'off':      # the invitation has come to an end: nobody asks after it, there is nothing left to say no to, and it speaks of the day they had last heard of
        ended = who != 'Ann' or over(heard)
        want(SAY[heard] in said, True, 'the day they had heard of'); want(' off' in said, True, 'a word that it was called off'); want(came or asks, False, '"did they come?" of an event that is off')
        want(tells, not ended, 'the reminder'); want(next_, ended, '"Invite next"'); want(ended and has('Not this time'), False, '"Not this time", and it is over'); return bad
    want(SAY[day] in said, True, 'the day it has now')
    if who == 'Dan':      # told that it is off, and not that it is on again: they are not waiting for it, so nobody asks after it. But they may have come, and only the card can say so
        want(tells, not over(day), 'the reminder'); want(asks, False, '"did they come?" on the front page'); want(came, over(day), '"They came"')
        if now == 'new day' or over(day): want(next_, True, '"Invite next"')
        return bad
    # it stands, on the day it had or on another one: a day that follows one that was off is a move to whoever had not heard "off". When both days are over it is asked, told or not: whoever forgot to press "They know now" would never be written down. And whoever was there can be written down from its day on, asked or not
    knows = who == 'Ben' and r['told'] or now == 'as it was'; late = over(day) and over(HEARD)
    want(tells, not knows and not late, 'the reminder'); want(asks, over(day) if knows else late, '"did they come?" on the front page'); want(came, over(day), '"They came"')
    want(f'{who} was told {SAY[HEARD]}.' in said, not knows and day != HEARD, 'which day they were told, for as long as it is another one'); return bad

@test
def who_has_to_hear(p):
    """every row of the table, for four people (against): on the day it changes, the day after the old day and the day after the new one. In two halves, side by side"""
    table(p, 0)

@test
def who_has_to_hear_too(p):
    """the other half of the table, and what is told, undone or left open after it"""
    table(p, 1)

@test
def who_has_to_hear_again(p):
    """the same table for four people who came to something before and were invited again (Nate, 27 December): everything goes for the new invitation as for anybody, and what they came to stays on the card"""
    table(p, 0, True)

@test
def who_has_to_hear_again_too(p):
    """and the other half of it"""
    table(p, 1, True)

def table(p, half, before=False):
    b = B(p); PICK, D1 = 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002'; WHO = ('Ann', 'Ben', 'Dan', 'Cal'); add = '#v-plan .pl-list [data-do=plandate]:not([data-b])'; lines = '#v-plan .pl-list .pld-lines [data-do=plandate]'
    view = lambda v: (b.pg.evaluate(f"window.__nextup.APP.verbs.planview('{v}')"), b.pg.wait_for_timeout(250)); mine = lambda: b.pg.locator('#v-plan .pl-list .pl-row', has_text='Talk with my street').locator('.pl-pick')
    def begin(size):
        pg = b.fresh(size, people=False); pg.evaluate(f"""async ([pick, d1, before]) => {{ {KEEP} await k.plans.save({{ id: pick, month: '2026-04-01', idea_id: null, own_title: 'Talk with my street', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }});
          await k.dates.save({{ id: d1, pick_id: pick, removed_at: null }}, {{ on: '{HEARD}', from: '', to: '', place: '' }}); for (const r of await k.signups.read('2026-03-16')) await k.signups.save(r, {{ removed_at: '2026-03-16T10:00:00Z' }});
          for (const [i, n] of ['Ann', 'Ben', 'Dan', 'Cal'].entries()) {{ const no = n === 'Cal', to = 'Talk with my street, Sat, April 11'; await k.signups.save({{ id: `aaaaaaaa-0000-4000-8000-00000000001${{i}}`, removed_at: null }}, {{ name: `${{n}} Sample`, phone: `+1808555010${{i}}`, email: '', zip: '', met: '', signed_on: '2026-03-10', ok_call: true, ok_text: true, ok_email: false, welcomed_on: '2026-03-11', came_on: '', note: '',
            invited_on: no ? '' : '2026-03-12', invited_id: no ? '' : d1, invited_day: no ? '' : '{HEARD}', knows_off: false, invited_to: no ? '' : to, missed_on: no ? '2026-03-12' : '', missed_id: no ? d1 : '', missed_to: no ? to : '', missed_early: no, came_before: before ? [{{ id: `x${{i}}`, came_on: '2026-03-07', invited_on: '2026-03-01', invited_id: '', invited_day: '', knows_off: false, invited_to: 'A made-up fair, Sat, March 7' }}] : [] }}); }} }}""", [PICK, D1, before]); b.reload(False)
    def do(step):
        k, _, on = step.partition(' '); pg = b.pg
        if k == 'tell': [knows(w) for w in ('Ann', 'Ben', 'Dan')]; return
        if k == 'aloha': pg.evaluate(f"async () => {{ {KEEP} await k.signups.save({{ id: 'aaaaaaaa-0000-4000-8000-000000000019', removed_at: null }}, {{ name: 'Eve Sample', phone: '+18085550109', email: '', zip: '', met: '', signed_on: '2026-03-15', ok_call: true, ok_text: true, ok_email: false, welcomed_on: '', invited_on: '', invited_id: '', invited_day: '', knows_off: false, invited_to: '', missed_on: '', missed_id: '', missed_to: '', missed_early: false, came_on: '', note: '' }}); }}"); b.reload(False); return
        if k == 'anew': pg.evaluate(f"async on => {{ {KEEP} const pick = 'aaaaaaaa-0000-4000-8000-000000000003'; await k.plans.save({{ id: pick, month: '2026-05-01', idea_id: null, own_title: 'Talk with my street', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }}); await k.dates.save({{ id: 'aaaaaaaa-0000-4000-8000-000000000004', pick_id: pick, removed_at: null }}, {{ on, from: '', to: '', place: '' }}); }}", on); b.reload(False); return
        view('list')
        if k == 'unsaved': pg.evaluate(f"async d1 => {{ {KEEP} for (const r of await k.signups.read('2026-03-16')) if (r.invited_id && !r.removed_at) await k.signups.save(r, {{ invited_id: d1 }}); }}", D1); b.reload(False); return
        if k in ('out', 'again'): mine().click(); pg.wait_for_timeout(500); return      # picked again, it has its old day again by itself
        if k == 'clear': b.press('#v-plan [data-do=planclear]', 500); return
        if k == 'add': b.press(add, 250)
        else: pg.locator(lines).first.click(); pg.wait_for_timeout(250)
        if k == 'off': b.press('[data-do=plandateremove]', 400); return
        pg.fill('#pld-on', on); b.press('#v-plan [data-do=plandatesave]', 400)
        if pg.locator('[data-do=plandateinto]').count(): b.press('[data-do=plandateinto]', 800)
    def later(to): b.pg.evaluate("to => { window.__real ||= Date.now.bind(Date); const n = Math.round((Date.parse(to) - Date.parse('2026-03-16')) / 864e5); Date.now = () => window.__real() + n * 864e5; }", to); view('list'); view('people')
    def seen(told):
        view('people'); out = {}
        for w in WHO:
            c = b.card(w); t = lambda s: [' '.join(x.split()) for x in c.locator(s).all_inner_texts()]
            out[w] = {'under': c.evaluate("e => e.closest('.pls-g')?.getAttribute('aria-label')"), 'card': ' '.join(t('.pls-met')), 'buttons': t('.pls-acts button') + t('.pls-met button'), 'told': told}
        b.pg.evaluate("window.__nextup.APP.go('next-up')"); b.pg.wait_for_timeout(400); f = ' '.join(b.pg.inner_text('#v-next-up').split()); b.pg.evaluate("window.__nextup.APP.go('plan')"); b.pg.wait_for_timeout(300); return out, re.split(r'(?<=[.?!]) ', f)
    after = lambda d: str(datetime.date.fromisoformat(d) + datetime.timedelta(1))
    def knows(who):
        view('people'); x = b.card(who).locator('[data-do=signheard]'); there = x.count() > 0
        if there: x.click(); b.pg.wait_for_timeout(350)
        return there
    for what, row in list(CHANGED.items())[half::2]:
        steps, now, on = row[:3]; begin(WIDE); off = next((n for n, s in enumerate(steps) if s in OFF), None)
        for n, s in enumerate(steps):
            do(s)
            if n == off: knows('Dan')
        told = knows('Ben'); first = seen(told); b.reload(False); again = seen(told); ok(first == again, f'who has to hear: {what}: the same when the page is opened anew', [first, again])
        for day in sorted({'2026-03-16', after(HEARD), *([after(on)] if on else [])}):
            later(day); cards, front = seen(told)
            for w in [w for w in WHO if w != 'Dan' or off is not None]: bad = against(row, day, w, cards[w], front, before); ok(not bad, f'who has to hear{" again" if before else ""}: {what}, seen {day}, {w}', [*bad, cards[w]['under'], cards[w]['card'], cards[w]['buttons']])
        # after a new day: whoever came after all is written down with the day it really was
        if what == 'off, then a new day':
            view('people'); came = {}
            for w, verb in (('Ann', 'signstep'), ('Dan', 'signstep'), ('Cal', 'signdid')):
                x = b.card(w).locator(f'[data-do={verb}]' + ('[data-b=came_on]' if verb == 'signstep' else ''))
                if x.count(): x.click(); b.pg.wait_for_timeout(350)
                came[w] = b.by(f'{w} Sample')['came_on']
            ok(set(came.values()) == {on}, f'who has to hear: {what}: they came, on that day', came)
    if not half or before: return b.done('who has to hear')
    # told that it is off, and then of the new day: they are invited to that one like anybody else
    begin(WIDE); do('off'); knows('Dan'); do('add 2026-04-18'); there = knows('Dan'); view('people'); c = ' '.join(b.card('Dan').inner_text().split()); ok(there and 'Dan Sample' in b.under('See if they came') and 'April 18' in c and 'know' not in c, 'who has to hear: told "off", then told the new day: invited to it', [there, c])
    # something else has been saved since: the step back that is still offered at the foot of the page belongs to that, or is gone. It brought the old day back beside the new one
    live = lambda: b.pg.evaluate(f"async () => {{ {KEEP} return (await k.dates.read()).filter(d => !d.removed_at && d.pick_id === '{PICK}').map(d => d.on).sort(); }}")
    def back():
        x = b.pg.locator('#undo [data-do=undo]'); there = x.is_visible()
        if there: x.click(); b.pg.wait_for_timeout(700)
        return live()
    begin(WIDE); do('off'); do('add 2026-04-18'); days = back(); ok(days in (['2026-04-18'], []), 'who has to hear: off, a new day, and Undo: not both days', days)
    begin(WIDE); do('add 2026-04-25'); do('off'); do('to 2026-04-18'); days = back(); ok(days in (['2026-04-18'], ['2026-04-25']), 'who has to hear: one day off, another one moved, and Undo: not the one before', days)
    # the form to invite somebody was left open, and then the event it names is off and gets a new day
    begin(WIDE); view('people'); b.card('Cal').locator('[data-b=invited_on]').click(); b.pg.wait_for_timeout(300); b.fill(to='Talk with my street, Sat, April 11'); do('off'); do('add 2026-04-18'); view('people')
    if b.form(): b.save()
    c = ' '.join(b.card('Cal').inner_text().split()); ok('Invited to Talk with my street, Sat, April 18' in c and 'They know now' in c, 'who has to hear: a form left open, then off and a new day: they are invited to the new one, and have to hear it', c)
    b.done('who has to hear too')

@test
def new_day(p):
    """an event is off, and then the page itself gives it a new day: from the calendar, or into the next month and back with Undo. The line at the foot names who has to hear, and the front page leads to them"""
    b = B(p); PICK, D1 = 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002'; lines = '#v-plan .pl-list .pld-lines [data-do=plandate]'; add = '#v-plan .pl-list [data-do=plandate]:not([data-b])'
    for size in (PHONE, WIDE):
        tag = f'new day {size[0]}'; view = lambda v: (b.pg.evaluate(f"window.__nextup.APP.verbs.planview('{v}')"), b.pg.wait_for_timeout(300)); said = lambda n: ' '.join(b.card(n).inner_text().split()); foot = lambda: b.text('#undo')
        def begin():
            pg = b.fresh(size, people=False); pg.evaluate(f"""async ([pick, d1]) => {{ {KEEP} await k.plans.save({{ id: pick, month: '2026-04-01', idea_id: null, own_title: 'Talk with my street', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }});
              await k.dates.save({{ id: d1, pick_id: pick, removed_at: null }}, {{ on: '2026-04-11', from: '', to: '', place: '' }}); for (const r of await k.signups.read('2026-03-16')) await k.signups.save(r, {{ removed_at: '2026-03-16T10:00:00Z' }});
              for (const [i, [n, off, no]] of [['Ann', false, false], ['Dan', true, false], ['Cal', false, true]].entries()) {{ const to = 'Talk with my street, Sat, April 11'; await k.signups.save({{ id: `aaaaaaaa-0000-4000-8000-00000000001${{i}}`, removed_at: null }}, {{ name: `${{n}} Sample`, phone: `+1808555010${{i}}`, email: '', zip: '', met: '', signed_on: `2026-03-${{12 - i}}`, ok_call: true, ok_text: true, ok_email: false, welcomed_on: '2026-03-12', came_on: '', note: '',
                invited_on: no ? '' : '2026-03-12', invited_id: no ? '' : d1, invited_day: no ? '' : '2026-04-11', knows_off: off, invited_to: no ? '' : to, missed_on: no ? '2026-03-12' : '', missed_id: no ? d1 : '', missed_to: no ? to : '', missed_early: no }}); }} }}""", [PICK, D1]); b.reload(False)
            view('list'); b.pg.locator(lines).first.click(); b.pg.wait_for_timeout(250); b.press('[data-do=plandateremove]', 400)
        begin(); view('people'); was = [said(n) for n in ('Ann', 'Dan', 'Cal')]; ok('It is off your calendar. Let Ann know' in was[0] and 'Sat, April 11, which was called off.' in was[1] and 'Dan Sample' in b.under('Invite next') and 'I invited them' in was[1] and 'Not this time' not in was[1], f'{tag}: off: one has to hear, one knows and is asked to something next', was)
        # into the next month, and back
        view('list'); b.press(add, 250); b.pg.fill('#pld-on', '2026-05-09'); b.press('#v-plan [data-do=plandatesave]', 300); b.press('[data-do=plandateinto]', 800); t = foot(); ok('In your May plan too' in t and 'Ann and Dan were invited to the old day: let them know' in t, f'{tag}: put in May: the line at the foot says who has to hear', t)
        view('people'); ok('Sat, May 9. Ann was told Sat, April 11.' in said('Ann') and 'The day has changed. Let Ann know' in said('Ann') and 'It has a new day: Sat, May 9. Let Dan know' in said('Dan'), f'{tag}: and so do the cards', [said('Ann'), said('Dan')]); b.undo(); view('people'); ok([said(n) for n in ('Ann', 'Dan', 'Cal')] == was and [b.by(f'{n} Sample')['invited_id'] for n in ('Ann', 'Dan')] == [D1, D1] and b.by('Cal Sample')['missed_id'] == D1, f'{tag}: with Undo everybody is as before', [said('Ann'), said('Dan'), said('Cal')])
        b.reload(False); view('people'); ok([said(n) for n in ('Ann', 'Dan', 'Cal')] == was, f'{tag}: and when the page is opened anew', [said('Ann'), said('Dan'), said('Cal')])
        # in the calendar: the day is pressed, and the idea is on it at once
        view('list'); b.press('#v-plan [data-do=planmonth][data-a="-1"]', 250) if 'May' in b.text('#v-plan .pl-month') else None; b.press(lines, 250) if b.pg.locator(lines).count() else None; b.pg.evaluate("window.__nextup.APP.verbs.planview('cal')"); b.pg.wait_for_timeout(300); b.pg.evaluate(f"window.__nextup.APP.verbs.planaddon('2026-04-18')"); b.pg.wait_for_timeout(300); b.press(f'#v-plan [data-do=planchoose][data-a="{PICK}"]', 500); t = foot()
        ok('Saved: Sat, April 18' in t and 'Ann and Dan were invited to the old day: let them know' in t and not b.pg.locator('#undo [data-do=undo]').is_visible(), f'{tag}: a day pressed in the calendar: the same is said, and the older Undo is gone', t); b.press('#v-plan [data-do=plandatesave]', 400)
        view('people'); b.card('Ann').locator('[data-do=signheard]').click(); b.pg.wait_for_timeout(350); ok('Invited to Talk with my street, Sat, April 18' in said('Ann') and 'told' not in said('Ann') and 'Ann Sample' in b.under('See if they came'), f'{tag}: told: invited to the new day', said('Ann'))
        # the front page leads to the one it names, who stands further down
        b.pg.evaluate("window.__nextup.APP.go('next-up')"); b.pg.wait_for_timeout(500); t = b.text('#v-next-up'); b.press('#v-next-up [data-do=signgo]', 900); at = b.pg.evaluate("document.activeElement.textContent.trim()"); ok('Let Dan know' in t and at == 'Dan Sample', f'{tag}: the front page leads to the one it names', [t[:160], at]); wide = b.pg.evaluate('document.documentElement.scrollWidth > innerWidth'); ok(not wide, f'{tag}: nothing is wider than the screen')
        b.card('Dan').locator('[data-do=signheard]').click(); b.pg.wait_for_timeout(350); ok('Dan Sample' in b.under('See if they came') and 'Invited to Talk with my street, Sat, April 18' in said('Dan'), f'{tag}: told, and invited like anybody else', said('Dan')); b.undo(); ok('Dan Sample' in b.under('Invite next') and 'It has a new day' in said('Dan'), f'{tag}: and Undo', said('Dan'))
        # nobody told Ann of the first change either: the card goes on saying so when both days are over, and a no is not put on a day that never was
        begin(); view('list'); b.press(add, 250); b.pg.fill('#pld-on', '2026-04-18'); b.press('#v-plan [data-do=plandatesave]', 400); b.pg.evaluate("window.__real ||= Date.now.bind(Date); Date.now = () => window.__real() + 34 * 864e5"); view('list'); view('people')
        t = said('Ann'); ok('Sat, April 18. Ann was told Sat, April 11.' in t and 'know' not in t and 'They came' in t, f'{tag}: over, and never told: the card still says so', t); b.card('Ann').locator('[data-do=signnot]').click(); b.pg.wait_for_timeout(350)
        t = said('Ann'); ok('Sat, April 11: not this time. It took place on Sat, April 18. They did come' in t, f'{tag}: not this time: and the day it really took place', t); b.card('Ann').locator('[data-do=signdid]').click(); b.pg.wait_for_timeout(350); ok(b.by('Ann Sample')['came_on'] == '2026-04-18' and 'Came to Talk with my street, Sat, April 18' in said('Ann'), f'{tag}: they did come, on that day', said('Ann'))
        # off, told, and on again on the very same day: it is no old day
        begin(); view('list'); b.press(add, 250); b.pg.fill('#pld-on', '2026-04-11'); b.press('#v-plan [data-do=plandatesave]', 400); t = foot(); ok('Dan thinks it is off: let them know' in t and 'old day' not in t and 'Ann' not in t, f'{tag}: the same day again: who thinks it is off', t)
        # the idea is taken out of the plan, or the month is cleared: the line says who was invited, and Undo says only what it brought back
        pick = lambda: b.pg.locator('#v-plan .pl-list .pl-row', has_text='Talk with my street').locator('.pl-pick'); view('list'); b.pg.wait_for_timeout(1300); pick().click(); b.pg.wait_for_timeout(400); t = foot(); ok('Taken out: Talk with my street. Ann was invited to it: let them know' in t, f'{tag}: taken out: who was invited', t); wide = b.pg.evaluate('document.documentElement.scrollWidth > innerWidth'); ok(not wide, f'{tag}: and it fits')
        b.pg.evaluate("() => { window.__said = []; const { APP } = window.__nextup, s = APP.say; APP.say = x => { window.__said.push(x); s(x); }; }"); b.undo(); u = b.pg.evaluate("window.__said"); ok(any(x == 'Undone: Taken out: Talk with my street' for x in u) and pick().get_attribute('aria-pressed') == 'true', f'{tag}: Undo, without the names', u)
        b.press('#v-plan [data-do=planclear]:visible', 500); t = foot(); ok('April is cleared. Ann was invited to something in it: let them know' in t, f'{tag}: the month cleared: who was invited', t); b.undo(); view('people'); ok('know' not in said('Ann'), f'{tag}: and back: nothing to tell Ann', said('Ann'))
    b.done('new day')

@test
def date_put_right(p):
    """the date is put right afterwards: it was written down for next week, and really took place last week. Whoever was there can be written down at once, though they are not asked after yet"""
    b = B(p); PICK, D1 = 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002'; came = '[data-do=signstep][data-b=came_on]'
    for size in (PHONE, WIDE):
        tag = f'date put right {size[0]}'; view = lambda v: (b.pg.evaluate(f"window.__nextup.APP.verbs.planview('{v}')"), b.pg.wait_for_timeout(300)); said = lambda: ' '.join(b.card('Bo').inner_text().split())
        pg = b.fresh(size, people=False); pg.evaluate(f"""async ([pick, d1]) => {{ {KEEP} await k.plans.save({{ id: pick, month: '2026-03-01', idea_id: null, own_title: 'Talk with my street', own_stage: 'g', own_builds: 'leaders', removed_at: null }}, {{ amount: '' }});
          await k.dates.save({{ id: d1, pick_id: pick, removed_at: null }}, {{ on: '2026-03-20', from: '', to: '', place: '' }}); for (const r of await k.signups.read('2026-03-16')) await k.signups.save(r, {{ removed_at: '2026-03-16T10:00:00Z' }});
          await k.signups.save({{ id: 'aaaaaaaa-0000-4000-8000-000000000010', removed_at: null }}, {{ name: 'Bo Sample', phone: '+18085550100', email: '', zip: '', met: '', signed_on: '2026-03-02', ok_call: true, ok_text: true, ok_email: false, welcomed_on: '2026-03-03', came_on: '', note: '',
            invited_on: '2026-03-04', invited_id: d1, invited_day: '2026-03-20', knows_off: false, invited_to: 'Talk with my street, Fri, March 20', missed_on: '', missed_id: '', missed_to: '', missed_early: false }}); }}""", [PICK, D1]); b.reload(False)
        view('people'); c = said(); ok('Fri, March 20' in c and not b.card('Bo').locator(came).count(), f'{tag}: before its day nobody can have come', c)
        view('list'); pg.locator('#v-plan .pl-list .pl-row', has_text='Talk with my street').locator('.pld-lines [data-do=plandate]').first.click(); pg.wait_for_timeout(250); pg.fill('#pld-on', '2026-03-12'); b.press('#v-plan [data-do=plandatesave]', 400)
        view('people'); was = said(); ok('Thu, March 12. Bo was told Fri, March 20.' in was and 'Let Bo know' in was and b.card('Bo').locator(came).count() == 1 and 'Bo Sample' in b.under('See if they came'), f'{tag}: both days, the reminder, and "They came"', was)
        pg.evaluate("window.__nextup.APP.go('next-up')"); pg.wait_for_timeout(400); t = b.text('#v-next-up'); ok('Let Bo know' in t and 'Bo come?' not in t, f'{tag}: the front page does not ask yet', t[:300]); pg.evaluate("window.__nextup.APP.go('plan')"); view('people')
        b.card('Bo').locator(came).click(); pg.wait_for_timeout(400); r = b.by('Bo Sample'); ok(r['came_on'] == '2026-03-12' and 'Bo Sample' in b.under('Came') and 'know' not in said(), f'{tag}: they came, on the day it really was, and there is nothing left to tell', [r['came_on'], said()])
        b.undo(); ok(said() == was, f'{tag}: and Undo', said()); b.card('Bo').locator('[data-do=signheard]').click(); pg.wait_for_timeout(350); c = said(); ok('know' not in c and b.card('Bo').locator(came).count() == 1, f'{tag}: told first, and it is there too', c)
    b.done('date put right')

@test
def real(p):
    """the real tracker's path: no Sign-ups, and neither file of it is asked for"""
    for size in (WIDE, PHONE):
        db = P.Tables(picks=[dict(idea='G3', amount='two')]); asked = []
        t = P.Live(p, db, size); pg = t.pg; tag = f'real {size[0]}'; pg.on('request', lambda r: asked.append(r.url)); t.again(); t.pick('G1')
        s = [' '.join(x.split()) for x in pg.locator('#v-plan .pld-switch button').all_inner_texts()]; ok(s == ['List', 'Calendar'] and not pg.locator('#v-plan [data-do=signadd], #v-plan [data-do=planview][data-a=people]').count(), f'{tag}: List and Calendar, and no list of people', s)
        pg.evaluate("async () => { const { mine, saveMine } = await import('./nextup2/keep.js'); mine().planView = 'people'; saveMine(); }"); t.again(); ok(pg.locator('#v-plan [data-do=planpick]').count() and 'People you signed up' not in t.text('#v-plan'), f'{tag}: a device that remembers that page from the practice copy opens the list')
        n = len(asked); w = pg.evaluate("() => { const { APP } = window.__nextup; APP.go('next-up'); return APP.views.plan.waits(); }"); pg.wait_for_timeout(300); ok(w is None and not [u for u in asked[n:] if '/plan_' in u], f'{tag}: the front page asks My Plan for nothing', [w, asked[n:]])
        got = [u for u in asked if re.search(r'signups|sign_ups', u)]; ok(asked and not got, f'{tag}: neither signups.js nor signups.css is asked for', got)
        t.done(tag)

def run(names):
    with sync_playwright() as p:
        for name in names:
            print(f'--- {name}', flush=True); t0 = time.time()
            try: T[name](p)
            except Exception as e: ok(False, f'{name}: the test stopped', str(e)[:700])
            print(f'    {name}: {time.time() - t0:.0f} s', flush=True)

names = [n for n in T if not P.ONLY or n in P.ONLY]
if len(names) < 2: run(names); passed, failed = sum(L.res), len(L.res) - sum(L.res)
else:      # several at once, each in its own process, as in nextup2_plan.py; the longest first, printed in the file's order
    alone = lambda n: subprocess.run([sys.executable, __file__, P.BASE, f'--only={n}', *(a for a in sys.argv if a.startswith('--shots='))], capture_output=True, text=True); passed = failed = 0
    with ThreadPoolExecutor(3) as pool:
        going = {n: pool.submit(alone, n) for n in sorted(names, key=lambda n: not n.startswith('who_has'))}
        for n in names:
            r = going[n].result(); lines = [l for l in r.stdout.splitlines() if not re.match(r'\d+ passed, \d+ failed$', l)]; print('\n'.join(lines), flush=True); a, z = sum(l.startswith('PASS ') for l in lines), sum(l.startswith('FAIL ') for l in lines)
            if r.returncode and not z: print(f'FAIL {n}: the process stopped  [{r.stderr[-600:]}]'); z = 1
            passed += a; failed += z
print(f'{passed} passed, {failed} failed'); sys.exit(1 if failed else 0)
