# Next Up 2 (R-451): what the second round of testing found on a bill, issues, hearings, the week, people, Find and under the name. One check for each fault that could be repeated.
#   python3 tests/nextup2_r2pages.py [base] [--only=name,name]      base defaults to http://127.0.0.1:8833
import sys, json
from playwright.sync_api import sync_playwright
import nextup2_bill as B
from nextup2_bill import Practice, L
ONLY, ok, res = L.ONLY, L.ok, L.res
T = {}
def test(f): T[f.__name__] = f; return f
VIEW = 'main>.view:not([hidden])'
def open_(t, h, needs): t.js('h => window.__nextup.APP.to(h)', h); t.till(needs, h)
def leaf(t, id, arg, needs="!document.querySelector('#leaf').hidden"): t.js('([a, b]) => window.__nextup.APP.leaf(a, b)', [id, arg]); t.till(needs, id)
def find(t, q): t.pg.fill('#find-box', q); t.till(f"document.querySelector('#find-box').value === {json.dumps(q)} && document.querySelectorAll('#find-opts [role=option]').length > 0", q); return t.text('#find-opts')
flat = "e.innerText.replace(/\\s+/g, ' ').trim()"

@test
def bare_number(p):
    """broken: "Add a bill" on an issue finds a bill by its number alone, and a panel one types in has the cursor in its box"""
    t = Practice(p, '#issue/pesticide-free-buffer-zones', who='NT'); n = t.js("() => { const M = window.__nextup.M, i = M.issue('pesticide-free-buffer-zones'); return M.bills().find(b => b.stage === 'second' && !i.bills.some(x => (x.number || x) === b.number)).number; }")
    leaf(t, 'issue-bills', 'pesticide-free-buffer-zones', "document.activeElement?.id === 'is-find'"); ok(True, 'the cursor stands in the box'); t.pg.keyboard.type(n.split()[1]); t.till(f"document.querySelector('.is-offers').innerText.includes({json.dumps(n)})", n); ok(n in t.text('.is-offers'), f'{n.split()[1]} finds {n}', t.text('.is-offers')[:200])
    leaf(t, 'issue-new', '', "document.activeElement?.matches('#leaf input[type=text]')"); ok(True, 'New issue: the cursor stands in its name'); t.done('by its number')

@test
def week_list(p):
    """the week as a list: whole names with their numbers, how the testimony stands, and "I'm going" in the row"""
    for w, h in ((1440, 900), (1024, 768)):
        t = Practice(p, '#week?who=all&as=list', w=w, h=h); t.till("document.querySelector('#v-week .li-r')", 'the rows'); ok(t.wide(), f'{w}: nothing sideways')
        cut = t.js(f"() => [...document.querySelectorAll('#v-week .li-r .li-c, #v-week .li-r .li-go')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => {flat})"); ok(not cut, f'{w}: no name and no testimony is cut', cut[:3]); ok(t.js("() => [...document.querySelectorAll('#v-week .li-r')].every(r => /[HS]B \\d/.test(r.innerText))"), f'{w}: each row has the number of its bill')
        id = t.js("() => document.querySelector('#v-week .li-r [data-do=weekgo]').dataset.a"); t.pg.locator(f'#v-week [data-do=weekgo][data-a="{id}"]').click(); t.till(f"/You/.test(document.querySelector('.li-r[data-key=\"{id}\"]').innerText)", 'You are going'); ok(t.js(f"() => document.activeElement.closest('.li-r')?.dataset.key === '{id}'"), f'{w}: I’m going is pressed in the row, and the focus stays there')
        t.undo(); t.till(f"!!document.querySelector('#v-week [data-do=weekgo][data-a=\"{id}\"]')", 'Undo'); ok(True, f'{w}: Undo takes it back'); t.done(f'week as a list {w}')

@test
def week_due(p):
    """a day says what is due on it in one line, which opens all of it; the other bills of a hearing are named; a deadline leads to its bills"""
    for w, h in ((1440, 900), (390, 844)):
        t = Practice(p, '#week?who=all', w=w, h=h); t.till("document.querySelector('.wk-duein')", 'what is due, under its day'); s = t.js(f"() => [...document.querySelectorAll('.wk-duein')].map(e => {flat})"); n = sum(int(x.split()[0]) for x in s); ok(n == int(t.text('.wk-due em')), f'{w}: the days add up to "What is due"', [s, t.text('.wk-due em')])
        ok('more of our bills' not in t.text('.wk'), f'{w}: no card hides a bill behind a number'); ok(t.wide(), f'{w}: nothing sideways'); t.rest(); t.pg.locator('.wk-duein').first.click(); t.till("document.querySelector('.wk-due1') && /^(H2|H3)$/.test(document.activeElement.tagName)", 'the list, with the focus'); t.pg.wait_for_function("() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.bottom < innerHeight - 100; }"); ok(True, f'{w}: what is due is in sight'); ok(t.pg.locator('.wk-duein').count() == 0, f'{w}: and it is not said twice')
        t.pg.locator('.wk-date[data-do=weekgate]').first.click(); t.till("document.activeElement.matches('#v-ahead [data-do=togate]')", 'Ahead, at that deadline'); ok('without a hearing' in t.text('#v-ahead') or 'pass' in t.text('#v-ahead'), f'{w}: the deadline names its bills', t.text('#v-ahead')[:200]); t.done(f'what is due {w}')
    t = Practice(p, '#week?who=me', who='NT'); t.till("document.querySelector('.wk-empty')", 'a day without one'); ok('None of yours' in t.text('.wk') and 'No hearing ' not in t.text('.wk').replace('No hearings', ''), 'a day with hearings of others says so', t.text('.wk')[:200]); t.done('none of yours')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if ONLY and k not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', str(e)[:600])
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
