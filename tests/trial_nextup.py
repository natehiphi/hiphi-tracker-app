# R-445: the trial run opens Next Up, the admin picks whose seat, Next moves the day, and the band stays clear of Next Up.
# The practice project is faked: its sign-in is put in the browser's storage, the trial's functions are answered here and the
# copy's tables by tests/fake_supa.py (last session's sample rows). Nothing reaches either database.
#   python3 tests/trial_nextup.py            (SHOTS=<folder> keeps the screenshots)
import datetime, json, os, sys
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fake_supa

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOST, PRACTICE, LIVE = 'https://v6.test', 'https://pjbezfxxplirpbdgjrpe.supabase.co', 'eivzjbnygscguqqiiuvh'
SHOTS = os.environ.get('SHOTS', '')
MAIL = 'nate@example.test'
fails = []
def ok(c, msg, note=''):
  print(('PASS ' if c else 'FAIL ') + msg + ('' if c or not note else f'  [{note}]'))
  if not c: fails.append(msg)

class Practice:
  def __init__(self, admin=True, trial=True, applied=True, old=False):
    self.rec = fake_supa.Recorder()
    self.copy = fake_supa.Fake(self.rec, fake_supa.build_data(None), MAIL)
    self.me = self.rec.me; self.me.update(is_admin=admin)
    self.kv = next(a for a in self.rec.data['advocates'] if a['initials'] == 'KV'); self.kv['email'] = 'kevin@example.test'
    self.admin, self.applied, self.old = admin, applied, old
    self.acting, self.calls, self.posts, self.heads, self.sends = None, [], [], [], 0
    self.refuse = False
    self.blind = False   # the practice project cannot say whose seat it is just now
    self.trial = self.state('2026-03-16T19:00:00+00:00', '2026-03-16T22:00:00+00:00') if trial else None
  def state(self, clock, nxt):
    return {'trial_id': 9, 'schema': 'trial_2', 'week': 3, 'started_week': 3, 'clock': clock, 'next': nxt, 'next_day': '2026-03-17T19:00:00+00:00',
            'done': False, 'last_stop_of_week': False, 'can_move': True, 'started_by': self.me['id'], 'starter_name': self.me['full_name'], 'members': []}
  def handle(self, route):
    r = route.request; path = urlparse(r.url).path
    if r.method == 'OPTIONS': return self.copy.handle(route)
    send = lambda body, status=200: route.fulfill(status=status, headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}, body=json.dumps(body))
    prof = r.headers.get('accept-profile') or r.headers.get('content-profile') or ''
    self.calls.append((r.method, path, prof)); self.heads.append((path, prof, r.headers.get('x-trial-as')))
    body = {}
    if r.method == 'POST' and r.post_data:
      try: body = json.loads(r.post_data)
      except Exception: pass
    if path.startswith('/functions/v1/notify-send'): self.sends += 1; return send({'ok': True})
    if prof == 'trial_api':
      fn = path.rsplit('/', 1)[1]; self.posts.append((fn, body))
      if fn == 'whoami': return send({'email': MAIL, 'staff': True, 'admin': self.admin, 'name': self.me['full_name'], 'trial': self.trial})
      if fn == 'state': return send(self.trial)
      if fn == 'link_me': return send(True)
      if fn == 'start_trial': self.trial = self.state('2026-03-16T19:00:00+00:00', '2026-03-16T22:00:00+00:00'); return send({})
      if fn == 'next': self.trial = self.state('2026-03-16T22:00:00+00:00', '2026-03-17T01:00:00+00:00'); return send({'clock': self.trial['clock']})
      if fn == 'acting':
        if not self.applied: return send({'code': 'PGRST202', 'message': 'no such function'}, 404)
        if self.blind: return send({'code': '57014', 'message': 'canceling statement due to statement timeout'}, 500)
        return send({'id': self.acting and self.acting['id'], 'name': self.acting and self.acting['full_name']})
      if fn == 'act_as':
        if not body.get('p_advocate'):
          if not self.applied: return send({'code': 'P0001', 'message': 'That teammate is not in this trial.'}, 400)
          self.acting = None; return send({'id': None})
        if self.refuse: return send({'code': 'P0001', 'message': 'The practice project did not answer. Try again.'}, 400)
        self.acting = next(a for a in self.rec.data['advocates'] if a['id'] == body['p_advocate'])
        return send({'id': self.acting['id'], 'name': self.acting['full_name']})
      if fn == 'team': return send([{'name': a['full_name'], 'email': a.get('email') or f"{a['initials'].lower()}@example.test", 'in_trial': False} for a in self.rec.data['advocates'] if a['id'] != self.me['id'] and a.get('email')])
      if fn == 'my_alerts': return send([{'id': 41, 'at': self.trial['clock'], 'kind': 'draft_created', 'to_channel': False, 'subject': 's',
                                         'body': 'Draft ready <https://natehiphi.github.io/hiphi-tracker-app/#bill=HB2121|HB 2121>', 'rating': None, 'rating_words': None}])
      return send([])
    if path.startswith('/auth/v1/') or path.startswith('/rest/v1/'):
      if self.old and path.endswith('/legislator_notes') and 'promised_on' in r.url: return send({'code': '42703', 'message': 'column legislator_notes.promised_on does not exist'}, 400)
      # the practice project's pre-request check: a request to the copy that says x-trial-as is that teammate's
      if path.endswith('/rpc/claim_advocate'): return send(r.headers.get('x-trial-as') or self.me['id'])
      return self.copy.handle(route)
    send({}, 404)

def site(route):
  p = unquote(urlparse(route.request.url).path).lstrip('/') or 'index.html'
  f = os.path.join(ROOT, p)
  if not os.path.isfile(f): return route.fulfill(status=404, body='')
  ct = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png'}.get(os.path.splitext(f)[1], 'application/octet-stream')
  route.fulfill(status=200, body=open(f, 'rb').read(), headers={'content-type': ct})

def open_page(b, fake, w, h, at=''):
  ctx = b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 768, has_touch=w < 768, reduced_motion='reduce')
  live = []
  ctx.route(lambda u: LIVE in u, lambda r: (live.append(r.request.url), r.abort()))
  ctx.route(HOST + '/**', site); ctx.route(PRACTICE + '/**', fake.handle)
  ctx.add_init_script(f"try {{ localStorage.setItem('sb-pjbezfxxplirpbdgjrpe-auth-token', {json.dumps(json.dumps(fake.rec.session))}); }} catch (e) {{}}")
  pg = ctx.new_page(); errs = []
  pg.on('pageerror', lambda e: errs.append(str(e)))
  pg.goto(f'{HOST}/trial.html{at}')
  return ctx, pg, errs, live

def ready(pg):
  pg.wait_for_selector('#trialband .tr-where', timeout=25000)
  pg.wait_for_function("document.documentElement.dataset.ready === '1' && !!window.__nextup", timeout=25000)
  pg.wait_for_timeout(1200)
def shot(pg, name):
  if SHOTS: os.makedirs(SHOTS, exist_ok=True); pg.screenshot(path=os.path.join(SHOTS, name))
GEO = """() => { const r = e => e && e.getBoundingClientRect(), b = r(document.getElementById('trialband')), h = r(document.querySelector('#page header')), p = r(document.getElementById('page'));
  const btns = [...document.querySelectorAll('#trialband button')].filter(x => x.offsetParent).map(x => ({ t: x.innerText, w: r(x).width, h: r(x).height, right: r(x).right }));
  return { band: b.bottom, header: h.top, page: p.bottom, inner: innerHeight, sw: document.documentElement.scrollWidth, w: innerWidth, btns }; }"""
def layout(pg, tag):
  g = pg.evaluate(GEO)
  ok(g['header'] >= g['band'] - 1, f"{tag}: the band does not cover Next Up's header ({g['band']:.0f} / {g['header']:.0f})")
  ok(g['page'] <= g['inner'] + 1, f"{tag}: Next Up ends inside the window ({g['page']:.0f} of {g['inner']})")
  ok(g['sw'] <= g['w'], f"{tag}: no sideways scroll ({g['sw']} of {g['w']})")
  short = [x for x in g['btns'] if x['h'] < 43.5 or x['right'] > g['w'] + 1]
  ok(not short, f"{tag}: every band button is 44px and inside the window ({[x['t'] for x in g['btns']]})", short)
  return g
# Is the middle of this the thing itself, with nothing lying over it?
ON_TOP = "(s) => { const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length); if (!e) return false; const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (e === t || e.contains(t)); }"
def over_page(pg, tag):
  # What Next Up lays over the window must begin under the band: a panel's Close can be pressed, and a phone's search typed in.
  pg.click('#page header [data-do]:has-text("Team")'); pg.wait_for_selector('#leaf:not([hidden])', timeout=8000); pg.wait_for_timeout(700)
  free = pg.evaluate(ON_TOP, '#leaf [aria-label="Close"]'); shot(pg, f"{tag.replace(' ', '-')}-panel.png")
  low = pg.evaluate("() => document.querySelector('#leaf').getBoundingClientRect().bottom <= innerHeight + 1")
  if free: pg.click('#leaf [aria-label="Close"]'); pg.wait_for_timeout(700)
  ok(free and low and not pg.locator('#leaf').is_visible(), f"{tag}: a side panel's Close is free of the band and closes it")
  if pg.locator('#leaf').is_visible(): pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
  if pg.viewport_size['width'] < 1000:
    pg.locator('#find button:visible').first.click(); pg.wait_for_timeout(600)
    ok(pg.evaluate(ON_TOP, '#find input'), f'{tag}: the search box is free of the band'); shot(pg, f"{tag.replace(' ', '-')}-search.png")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
def marked(pg, tag):
  ok(pg.locator('#trialband .tr-tag').is_visible() and pg.title().startswith('TRIAL · '), f'{tag}: the band and the tab both say it is a trial ({pg.title()})')
  c = pg.evaluate("() => { const w = document.querySelector('#trialband .tr-where'), r = w.getBoundingClientRect(), t = document.querySelector('#trialband .tr-when').getBoundingClientRect(); return [t.right, r.right]; }")
  ok(c[0] <= c[1] + 1, f'{tag}: the day and time are not cut', c)
me_of = lambda pg: pg.evaluate("() => window.__nextup.M.me()")

with sync_playwright() as pw:
  b = pw.chromium.launch()
  for tag, w, h in (('laptop', 1280, 860), ('phone', 375, 812)):
    f = Practice()
    ctx, pg, errs, live = open_page(b, f, w, h)
    ready(pg)
    first = f.me['full_name'].split()[0]
    jobs = pg.evaluate("() => window.__nextup.M.mine(window.__nextup.M.me()).length")
    ok(pg.locator('#page nav a[href="#next-up"]').count() == 1 and pg.locator('#v-next-up').is_visible(), f'{tag}: the trial opens Next Up')
    ok(me_of(pg) in f.me['full_name'] or me_of(pg) == 'You', f'{tag}: as yourself to begin with ({me_of(pg)})')
    ok(pg.evaluate('new Date().toISOString()').startswith('2026-03-16T19:0'), f'{tag}: the clock is the trial day')
    ok(pg.evaluate("() => window.__nextup.M.date(window.__nextup.M.now())").startswith('Mon 16 March'), f"{tag}: Next Up's own time is Mon 16 March")
    layout(pg, tag); shot(pg, f'{tag}-you.png'); over_page(pg, tag); marked(pg, tag)
    # acting as Kevin
    pg.click('#trialband [data-tr="menu"]:visible'); pg.wait_for_selector('[data-tr="actas"]', timeout=8000)
    if tag == 'phone': ok(pg.locator('.tr-dlg [data-tr="challenges"]').is_visible() and pg.locator('#trialband .btn:visible').count() == 5, 'phone: the band keeps Next, Skip, Alerts, Suggest and More; Challenges is under More')
    ok(pg.evaluate("() => !!(document.querySelector('#tr-as').compareDocumentPosition(document.querySelector('#tr-people')) & 4)") and pg.locator('[data-tr="add"]').first.inner_text() == 'Send invite', f'{tag}: whose seat comes before the invitations, and an invitation says so')
    f.refuse = True; pg.click(f'[data-tr="actas"][data-id="{f.kv["id"]}"]'); pg.wait_for_selector('.tr-dlg .tr-err', timeout=8000)
    ok(pg.evaluate(ON_TOP, '.tr-err') and 'Try again' in pg.inner_text('.tr-err'), f'{tag}: a switch that fails says why, in the box'); f.refuse = False
    n = f.sends
    pg.click(f'[data-tr="actas"][data-id="{f.kv["id"]}"]')
    pg.wait_for_selector('#trialband .tr-as', timeout=25000); ready(pg)
    ok('Kevin' in pg.inner_text('.tr-as') and f.acting is f.kv, f'{tag}: the band says Acting as Kevin, and the practice project keeps it')
    ok(f.sends > n, f'{tag}: what was waiting is sent before the seat changes')
    his = pg.evaluate("() => window.__nextup.M.mine(window.__nextup.M.me()).map(j => j.bill + ' ' + j.kind)")
    ok('Kevin' in pg.get_attribute('#me', 'aria-label') and len(his) > 0, f"{tag}: Next Up is Kevin's, with his jobs ({len(his)}; yours had {jobs})")
    layout(pg, f'{tag} as Kevin'); shot(pg, f'{tag}-kevin.png')
    over_page(pg, f'{tag} as Kevin'); marked(pg, f'{tag} as Kevin')
    if tag == 'laptop':      # a phone on its side, a tablet, a small laptop: the band still says it is a trial, and the whole time
      for x, y in ((768, 1024), (844, 390), (1000, 800), (1024, 768), (1240, 800)):
        pg.set_viewport_size({'width': x, 'height': y}); pg.wait_for_timeout(350); marked(pg, f'{x} wide as Kevin')
      pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(350)
    pg.click('[data-tr="alerts"]'); pg.wait_for_selector('.tr-alert', timeout=8000)
    ok('marked PRACTICE · for Kevin' in pg.inner_text('.tr-dlg') and pg.get_attribute('.tr-alert a', 'href') == '#bill=HB2121', f'{tag}: Alerts says they reach you, for Kevin')
    shot(pg, f'{tag}-alerts.png')
    pg.click('.tr-alert a'); pg.wait_for_timeout(1200)
    ok(pg.evaluate("() => !document.querySelector('#v-bill').hidden || !document.querySelector('#leaf').hidden") and '2121' in pg.inner_text('body'), f'{tag}: its link opens HB 2121 in Next Up')
    # Next
    pg.evaluate("() => { location.hash = '#next-up'; }"); pg.wait_for_timeout(600)
    if pg.locator('#leaf').is_visible(): pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    pg.click('#trialband [data-tr="next"]')
    pg.wait_for_function("() => (document.querySelector('#trialband')||{}).innerText?.includes('noon')", timeout=25000); ready(pg)
    ok(pg.evaluate('new Date().toISOString()').startswith('2026-03-16T22:0'), f'{tag}: Next moves Next Up to noon')
    ok(pg.locator('.tr-as').count() == 1 and 'Kevin' in pg.get_attribute('#me', 'aria-label'), f'{tag}: still Kevin after Next')
    # a link straight from a message, old form
    pg.goto(f'{HOST}/trial.html#bill=HB2121'); pg.reload(); ready(pg)
    ok('2121' in pg.evaluate('location.hash') or '2121' in pg.inner_text('body'), f'{tag}: a Slack link (#bill=) opens the bill')
    pg.goto(f'{HOST}/trial.html#next-up'); pg.reload(); ready(pg)
    pg.click('#me'); pg.wait_for_selector('#leaf [data-do=signout]', timeout=8000)
    ok(not pg.locator('#leaf a[href^="?demo=1"]:visible').count(), f"{tag}: no way into the sample copy from inside a trial")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    keys = pg.evaluate("() => { localStorage.setItem('nextup:test', '1'); return Object.keys(localStorage).filter(k => k.includes('nextup:')); }")
    ok(keys and all(k.startswith('tr9.') for k in keys), f"{tag}: what Next Up keeps is under the trial's own names", keys)
    pg.click('#trialband [data-tr="asme"]'); pg.wait_for_function("() => !document.querySelector('.tr-as')", timeout=25000); ready(pg)
    ok(f.acting is None and first in pg.get_attribute('#me', 'aria-label'), f'{tag}: Back to me')
    copy = [x for x in f.heads[-20:] if x[1] == 'trial_2']
    ok(copy and all(not x[2] for x in copy), f'{tag}: requests are yours again')
    ok(not errs and not live and not f.rec.blocked, f'{tag}: no page errors, nothing to the live project', (errs + live + f.rec.blocked)[:3])
    ctx.close()

  # The start page: the admin picks the week and who to be.
  f = Practice(trial=False)
  ctx, pg, errs, live = open_page(b, f, 1280, 860)
  pg.wait_for_selector('#tr-who option[value="kevin@example.test"]', state='attached', timeout=20000)
  opts = pg.locator('#tr-who option').all_inner_texts()
  ok('nothing themselves unless you add them' in pg.inner_text('#tr-start'), 'start: a teammate gets nothing unless you add them')
  ok(pg.evaluate("() => document.querySelector('#tr-who').getBoundingClientRect().top < document.querySelector('.tr-weeks').getBoundingClientRect().top"), 'start: who to be comes before the week')
  ok(pg.evaluate("() => getComputedStyle(document.querySelector('#tr-out')).backgroundColor") == 'rgba(0, 0, 0, 0)', 'start: Sign out does not look like the main button')
  ok(opts[0].endswith('(you)') and pg.input_value('#tr-who') == '' and len(opts) > 3, f'start: Who do you want to be, you first and chosen ({opts[:3]})')
  shot(pg, 'start-laptop.png')
  pg.select_option('#tr-who', 'kevin@example.test'); pg.click('#tr-start button[type=submit]')
  pg.wait_for_selector('#trialband .tr-as', timeout=25000); ready(pg)
  ok('Kevin' in pg.inner_text('.tr-as') and f.acting is f.kv and 'Kevin' in pg.get_attribute('#me', 'aria-label'), 'start: the trial opens in Kevin\'s seat')
  # Back to me gives the seat back on the practice project as well: for a seat chosen on the start page, and when the page
  # could not read the seat as it opened (else the admin's own alerts would stop without a word).
  back = lambda: (pg.click('#trialband [data-tr="asme"]'), pg.wait_for_function("() => !document.querySelector('.tr-as') && document.querySelector('#trialband')", timeout=25000), ready(pg))
  back(); ok(f.acting is None and ('act_as', {'p_advocate': None}) in f.posts, 'start: Back to me gives back the seat chosen on the start page')
  pg.click('#trialband [data-tr="menu"]:visible'); pg.click(f'[data-tr="actas"][data-id="{f.kv["id"]}"]')
  pg.wait_for_selector('#trialband .tr-as', timeout=25000); ready(pg)
  # The Alerts panel says who else gets them, by whether that person was added to the trial.
  says = lambda: (pg.click('#trialband [data-tr="alerts"]'), pg.wait_for_selector('.tr-alert', timeout=8000), pg.inner_text('.tr-dlg'), pg.click('.tr-dlg [data-tr="close"]'))[2]
  ok('Kevin gets nothing.' in says(), 'alerts: Kevin is not in the trial and gets nothing')
  f.trial['members'] = [{'email': 'Kevin@example.test', 'name': f.kv['full_name']}]; pg.reload(); pg.wait_for_selector('#trialband .tr-as', timeout=25000); ready(pg)
  t = says(); ok('so Kevin gets them too' in t and 'gets nothing' not in t, 'alerts: Kevin was added to the trial and gets them too')
  f.blind = True; pg.reload(); pg.wait_for_selector('#trialband .tr-as', timeout=25000); ready(pg)
  back(); ok(f.acting is None, 'the seat could not be read: Back to me still gives it back'); f.blind = False
  ok(not errs and not live, 'start: no page errors, nothing to the live project', errs[:3]); ctx.close()

  f = Practice(admin=False, trial=False)
  ctx, pg, errs, live = open_page(b, f, 390, 844)
  pg.wait_for_selector('#tr-start', timeout=20000); pg.wait_for_timeout(600)
  ok(not pg.locator('#tr-who').count() and 'Who do you want' not in pg.inner_text('body'), 'not an admin: no choice of seat'); ctx.close()

  # Before the practice project has actas_alerts.sql: the page still opens and switches, and promises no messages.
  f = Practice(applied=False)
  ctx, pg, errs, live = open_page(b, f, 1280, 860)
  ready(pg)
  pg.click('#trialband [data-tr="menu"]:visible'); pg.click(f'[data-tr="actas"][data-id="{f.kv["id"]}"]')
  pg.wait_for_selector('#trialband .tr-as', timeout=25000); ready(pg)
  pg.click('[data-tr="alerts"]'); pg.wait_for_selector('.tr-alert', timeout=8000)
  ok('would have sent' in pg.inner_text('.tr-dlg') and 'reach you' not in pg.inner_text('.tr-dlg'), 'not applied yet: acting still works and nothing is promised')
  pg.click('.tr-dlg [data-tr="close"]'); pg.click('#trialband [data-tr="asme"]'); pg.wait_for_function("() => !document.querySelector('.tr-as')", timeout=25000)
  ok(not errs, 'not applied yet: no page errors', errs[:3]); ctx.close()

  # An older copy (no 216/217 columns) keeps the old screens and says why.
  f = Practice(old=True)
  ctx, pg, errs, live = open_page(b, f, 1280, 860)
  pg.wait_for_selector('#app .sv-page, #app main', timeout=25000)
  pg.wait_for_selector('text=opens the old screens', timeout=8000)
  ok(not pg.locator('#page').count() and not live, 'an older trial opens the old screens, with the reason'); shot(pg, 'old-copy.png'); ctx.close()
  b.close()

print(f"\n{'FAILED: ' + str(len(fails)) if fails else 'all passed'}")
sys.exit(1 if fails else 0)
