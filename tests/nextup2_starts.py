# Started and sent (R-414): how many testimonies and emails people start on the public page and how many they say they sent, under More. On for the team since 24 Dec 2026 (nextup2/can.js, starts).
# The practice copy (?demo=1&as=..), and the live code path against the fake database with the switch as it is published; the last test turns it off, inside the test. Helpers from nextup2_live.py.
#   python3 tests/nextup2_starts.py [base] [--only=name,name] [--shots=folder]     base defaults to http://127.0.0.1:8833
import sys, pathlib, datetime, re, uuid
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
exec((HERE / 'nextup2_live.py').read_text().split('\nPAIR = ')[0])      # Page, ok, and the helpers that build a day; its tests are not run
T = {}
def test(f): T[f.__name__] = f; return f
LAPTOP, PHONE = (1440, 900), (390, 844)
exec('class Practice:' + (HERE / 'nextup2_todo.py').read_text().split('\nclass Practice:')[1].split('\nTITLES = ')[0])      # one person's page in the practice copy
def opened(t): t.press('#more', 400); t.press('#more-menu [data-a=starts]', 900)
CELLS = "() => [...document.querySelectorAll('.st-weeks tbody tr')].map(r => [...r.children].map(c => c.innerText.trim()))"

@test
def practice(p):
    for who, size in (('KV', LAPTOP), ('KR', PHONE), ('NT', LAPTOP)):
        t = Practice(p, who, size); tag = f'{who} {size[0]}'; ok('Started and sent' not in t.text('#v-next-up'), f'{tag}: nothing of it on the first page'); opened(t); l = t.text('#leaf'); r = t.pg.evaluate(CELLS)
        ok('sample numbers' in l and 'say they sent' in l, f'{tag}: the practice copy says these are samples, and what sent means', l[:240]); ok(len(r) == 8 and r[0][0] == 'This week' and r[-1][0] == '26 Jan', f'{tag}: one row a week, the newest first', r)
        sums = [sum(int(x[i]) for x in r) for i in (1, 2, 3, 4)]; shown = [int(x) for x in t.pg.evaluate("() => [...document.querySelectorAll('.st-one dd')].map(e => e.innerText)")]; ok(sums == shown, f'{tag}: the totals are the rows added up', [sums, shown]); ok(f'{round(100 * sums[1] / sums[0])}% say they sent it' in l and 'were sent' not in l, f'{tag}: the share, as what people say', l); ok(l.index('A start counts when') < l.index('Week by week') and 'never tell us' in l, f'{tag}: what the words mean stands above the weeks', l)
        ok(t.pg.evaluate("[document.getElementById(document.querySelector('.st-weeks').getAttribute('aria-labelledby')).innerText, document.querySelectorAll('.st-weeks colgroup').length]") == ['Week by week', 3], f'{tag}: the table has a name and its groups')
        ok(t.pg.get_attribute('#more', 'aria-current') == 'true', f'{tag}: the menu shows where that is'); wide = t.pg.evaluate("[document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('#leaf *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length]"); ok(wide == [True, 0], f'{tag}: nothing is wider than the screen', wide); t.shot(f'starts-{who}-{size[0]}'); t.done(tag)

@test
def found(p):
    t = Practice(p, 'KV'); t.pg.fill('#find input', 'started'); t.pg.wait_for_timeout(500); t.pg.locator('#find [role=option]', has_text='Started and sent').first.click(); t.pg.wait_for_timeout(900); ok(t.pg.locator('.st-weeks').count() == 1, 'the search opens it'); t.pg.goto(f'{BASE}/nextup2.html?demo=1&as=NT#started'); t.pg.wait_for_function("document.documentElement.dataset.ready === '1'"); t.pg.wait_for_timeout(900); ok(t.pg.locator('.st-weeks').count() == 1, 'its own address opens it'); t.done('found')

# ---------- the real path, against the fake database ----------
def off(pg):
    """the switch, turned off for this test only: it can be taken back"""
    def turn(r): x = r.fetch(); s = x.text(); assert 'starts: true,' in s, 'the switch is not where it was'; r.fulfill(response=x, body=s.replace('starts: true,', 'starts: false,'))
    pg.route('**/nextup2/can.js', turn)
def live(p, rows, day=datetime.datetime(2027, 2, 3, 20, 0), before=None):      # Wed 3 Feb 2027, 10:00 AM in Hawaii
    fake_supa.RPC['act_starts_weekly'] = rows; return Page(p, setup=quiet, before=before, on=day)

@test
def live_numbers(p):
    t = live(p, [{'week': '2027-02-01', 'act': 'testimony', 'started': 12, 'sent': 5}, {'week': '2027-01-18', 'act': 'testimony', 'started': 8, 'sent': 5}, {'week': '2027-01-18', 'act': 'email', 'started': 6, 'sent': 7}, {'week': '2026-11-23', 'act': 'email', 'started': 1, 'sent': 40}]); opened(t); r = t.pg.evaluate(CELLS); l = t.text('#leaf')
    ok(r == [['This week', '12', '5', '0', '0'], ['25 Jan', '0', '0', '0', '0'], ['18 Jan', '8', '5', '6', '7']], 'live: a week with nothing is there with 0, and nothing from before starts were counted', r); ok('50% say they sent it' in l and l.count('% say') == 1 and 'Some were started before these weeks' in l, 'live: a share only where it means something, and why where there is none', l); ok('sample' not in l, 'live: nothing about samples', l)
    c = t.rec.rpc_calls('act_starts_weekly'); ok([x['body'] for x in c] == [{'weeks': 12}], 'live: read once, when it is opened', c); ok(not t.rec.writes, 'live: nothing is written', t.rec.writes[:2]); t.shot('starts-live'); t.done('live numbers')

@test
def live_over_new_year(p):
    t = live(p, [{'week': '2026-12-28', 'act': 'email', 'started': 11, 'sent': 4}, {'week': '2027-01-04', 'act': 'email', 'started': 2, 'sent': 1}], datetime.datetime(2027, 1, 6, 20, 0)); opened(t); r = t.pg.evaluate(CELLS); ok([x[0] for x in r] == ['This week', '28 Dec 2026'], 'live: last year’s weeks carry their year', r); t.done('live new year')

@test
def live_nothing(p):
    t = live(p, []); opened(t); l = t.text('#leaf'); ok('Nothing counted yet' in l and 'A start counts when' in l and not t.pg.locator('.st-weeks').count(), 'live: nothing counted yet, and what would count', l); t.shot('starts-none'); t.done('live nothing')

@test
def live_after_session(p):
    june = datetime.datetime(2027, 6, 16, 20, 0); t = live(p, [], june); opened(t); l = t.text('#leaf'); ok('Nothing counted in the last 12 weeks' in l and 'yet' not in l, 'live: after a counted session it does not say nothing yet', l); t.done('live june')
    t = live(p, [{'week': '2027-05-03', 'act': 'email', 'started': 20, 'sent': 9}], june); opened(t); r = t.pg.evaluate(CELLS); ok(len(r) == 12 and r[-1][0] == '29 March' and 'in the last 12 weeks' in t.text('#leaf'), 'live: all twelve weeks are there, and it says twelve weeks', r); t.done('live june, some')

@test
def live_fails(p):
    calls = []
    def no(body, rec): calls.append(1); raise fake_supa.Refused('no answer')
    t = live(p, no); opened(t); t.pg.wait_for_timeout(1500); l = t.text('#leaf'); ok('could not be read' in l, 'live: it says that it could not be read', l); ok(len(calls) == 1, 'live: and does not ask again by itself', len(calls)); fake_supa.RPC['act_starts_weekly'] = [{'week': '2027-02-01', 'act': 'email', 'started': 3, 'sent': 1}]
    t.press('#leaf [data-do=startsagain]', 900); ok(t.pg.evaluate(CELLS) == [['This week', '0', '0', '3', '1']], 'live: Try again reads it', t.text('#leaf')); ok('Too few to give a share' in t.text('#leaf'), 'live: too few for a share', t.text('#leaf')); t.done('live fails', allow=('400', 'no answer'))

@test
def off_again(p):
    t = live(p, [{'week': '2027-02-01', 'act': 'email', 'started': 3, 'sent': 1}], before=off); t.press('#more', 400); ok('Started' not in t.text('#more-menu') and t.pg.locator('#more-menu>*').count() >= 3, 'off: no row under More', t.text('#more-menu')); t.pg.keyboard.press('Escape'); t.pg.fill('#find input', 'started'); t.pg.wait_for_timeout(600)
    ok('Started and sent' not in t.text('#find'), 'off: the search does not know it'); t.pg.evaluate("location.hash = '#started'"); t.pg.wait_for_timeout(900); ok(t.pg.locator('.st-weeks, .st-how').count() == 0 and 'Started and sent' not in t.text('body'), 'off: its address opens nothing', t.text('body')[:200]); ok(not t.rec.rpc_calls('act_starts_weekly'), 'off: nothing is asked'); t.done('off')

if __name__ == '__main__':
    with sync_playwright() as p:
        for name, f in T.items():
            if ONLY and name not in ONLY.split(','): continue
            print('--', name, flush=True)
            try: f(p)
            except Exception as e: ok(False, f'{name} ran to the end', repr(e))
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
