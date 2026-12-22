# R-012 (Nate 21 Dec: "the switch beginning on January 12"): the staff apps move into a new session with no hard switch. On the practice
# January (?demo=1&season=newyear&day=...): before 12 January only 2026; from the 12th both sessions together, each bill with its year;
# from opening day (the 20th) the new session, last session's bills in a tab of their own, and no issue lost from the Issues list.
#   python3 tests/new_session.py [base]
import re, sys
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8832/').rstrip('/') + '/'
def look(job):
    app, day, route = job
    with sync_playwright() as p:
        b = p.chromium.launch(); g = b.new_page(viewport={'width': 1280, 'height': 900}); errs = []
        g.on('pageerror', lambda e: errs.append(str(e)))
        g.goto(f'{BASE}{app}.html?demo=1&as=NT&season=newyear&day={day}{route}')
        g.wait_for_selector('main h1, h1', timeout=20000); g.wait_for_timeout(1500)
        t = re.sub(r'\s+', ' ', g.inner_text('body')); b.close(); return t, errs
J = {'8a': ('staff8', '2027-01-11', '#/bills?f=all'), '8b': ('staff8', '2027-01-12', '#/bills?f=all'), '8c': ('staff8', '2027-01-20', '#/bills?f=all'), '8d': ('staff8', '2027-01-20', '#/bills?f=last'),
     '7a': ('staff7', '2027-01-11', '#/issues/bills?who=all'), '7b': ('staff7', '2027-01-12', '#/issues/bills?who=all'), '7c': ('staff7', '2027-01-20', '#/issues/bills?who=all'),
     'new': ('staff8', '2027-01-14', '#/bill/HB10'), 'old': ('staff8', '2027-01-14', '#/bill/2026/HB10'), 'pub': ('staff8', '2027-01-14', '#/public/bill/2026%2FHB10'),
     'i1': ('staff8', '2027-01-12', '#/issues'), 'i2': ('staff8', '2027-01-20', '#/issues'), '6': ('staff6', '2027-01-14', '#/issues')}
with ThreadPoolExecutor(4) as ex: R = dict(zip(J, ex.map(look, J.values())))
T = {k: v[0] for k, v in R.items()}; bad = 0
def ok(c, m):
    global bad; bad += not c; print(('PASS ' if c else 'FAIL ') + m)
issues = lambda t: sum(int(n) for n in re.findall(r'(?:AT RISK|MOVING|STOPPED THIS YEAR|PAST COMMITTEES)[^·]{0,30}· (\d+)', t, re.I))
ok('All tracked 734' in T['8a'] and '(2027)' not in T['8a'], 'staff8, 11 Jan: 2026 only')
ok('All tracked 740' in T['8b'] and 'HB 10 (2027)' in T['8b'] and 'SB 106 (2026)' in T['8b'], 'staff8, 12 Jan: both sessions, each with its year')
ok('All tracked 6 ' in T['8c'] and '2026 session 734' in T['8c'] and '(2027)' not in T['8c'], 'staff8, 20 Jan: 2027, and a 2026 session tab')
ok('SB 106 (2026)' in T['8d'] and 'the team tracked in 2026' in T['8d'], 'staff8, 20 Jan: the 2026 session tab opens')
ok('734 bills' in T['7a'], 'staff7, 11 Jan: 2026 only'); ok('740 bills' in T['7b'] and 'HB 10 (2027)' in T['7b'], 'staff7, 12 Jan: both sessions'); ok(' 6 bills' in T['7c'], 'staff7, 20 Jan: 2027')
ok('Free school meals for all students · HB 10 (2027)' in T['new'], 'HB 10 opens the new session’s bill')
ok('HB 10 (2026)' in T['old'] and 'Cigars' in T['old'], '2026/HB10 opens last session’s'); ok('Cigars' in T['pub'], 'and so do its public words')
ok(issues(T['i1']) > 5 and issues(T['i1']) == issues(T['i2']), f"no issue leaves the list on opening day ({issues(T['i1'])}, {issues(T['i2'])})")
errs = {k: v[1] for k, v in R.items() if v[1]}; ok(not errs, f'no page errors {errs or ""}')
sys.exit(1 if bad else 0)
