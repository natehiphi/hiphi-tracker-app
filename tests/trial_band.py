# R-337 trial runs: the front door (sign in, pick a week) and the band over Staff v6 (Next, Skip a day, the week's
# report, people; part 2: Alerts with useful / not useful / wrong, and Suggest). The practice project is faked here: its sign-in is a session put in the browser's storage and its
# answers come from this file, so nothing reaches either database. What is checked against the real practice project
# lives in the backend (trial/api.sql, tested in rolled-back transactions).
#
# The page is served from this folder at https://v6.test; the Supabase library comes from its CDN as on the site.
#   python3 tests/trial_band.py            (SHOTS=<folder> keeps the screenshots)
import base64, json, os, sys, time
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOST = 'https://v6.test'
PRACTICE = 'https://pjbezfxxplirpbdgjrpe.supabase.co'
LIVE = 'eivzjbnygscguqqiiuvh'
SHOTS = os.environ.get('SHOTS', '')
fails = []
def ok(c, msg):
  print(('PASS ' if c else 'FAIL ') + msg)
  if not c: fails.append(msg)

ME = {'id': 'aaaaaaaa-0000-4000-8000-0000000000e1', 'email': 'tester@hiphi.test', 'name': 'Tess Tester'}
ADV = {'id': 'bbbbbbbb-0000-4000-8000-0000000000e1', 'full_name': ME['name'], 'initials': 'TT', 'email': ME['email'], 'is_active': True,
       'is_admin': True, 'color': '#3b8d6e', 'auth_user_id': ME['id']}

KEV = {'id': 'cccccccc-0000-4000-8000-0000000000e2', 'full_name': 'Kevin Teammate', 'initials': 'KV', 'email': 'kevin@hiphi.test', 'is_active': True,
       'is_admin': False, 'color': '#5B7FBF', 'auth_user_id': None}

def state(**k):
  s = {'trial_id': 9, 'schema': 'trial_2', 'week': 3, 'started_week': 3, 'clock': '2026-03-16T19:00:00+00:00',
       'next': '2026-03-16T22:00:00+00:00', 'next_day': '2026-03-17T19:00:00+00:00', 'done': False, 'last_stop_of_week': False,
       'can_move': True, 'starter_name': ME['name'], 'moved_by_name': ME['name'], 'members': []}
  s.update(k); return s

def jwt():
  b = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
  return f"{b({'alg': 'HS256', 'typ': 'JWT'})}.{b({'sub': ME['id'], 'email': ME['email'], 'role': 'authenticated', 'aud': 'authenticated', 'exp': int(time.time()) + 7200})}.sig"

SESSION = {'access_token': jwt(), 'refresh_token': 'test-refresh', 'token_type': 'bearer', 'expires_in': 7200,
           'expires_at': int(time.time()) + 7200, 'user': {'id': ME['id'], 'email': ME['email'], 'aud': 'authenticated', 'role': 'authenticated',
           'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-10-28T00:00:00Z'}}

class Fake:
  """The practice project's answers for one browser: who is signed in, the trial's state, and every call made."""
  def __init__(self, whoami, signed_in=True):
    self.whoami, self.signed_in, self.calls, self.profiles = whoami, signed_in, [], []
    self.heads = []
    self.fn_calls = []
    self.after_next = None
    self.posts, self.mine = [], []
    self.alerts = [
      {'id': 41, 'at': '2026-03-16T19:00:00+00:00', 'kind': 'draft_created', 'to_channel': False, 'subject': 'Testimony draft ready: HB1562',
       'body': '📝 *Testimony draft ready* — HB1562\nRelating to Youth Mental Health.\nWritten testimony due *Sun Mar 15, 1:10 PM*\n\nDraft: https://docs.google.com/document/d/abc/edit\nTracker: https://natehiphi.github.io/hiphi-tracker-app/#bill=HB1562',
       'rating': None, 'rating_words': None},
      {'id': 40, 'at': '2026-03-16T17:05:00+00:00', 'kind': 'daily_list', 'to_channel': True, 'subject': 'daily_list',
       'body': '☀️ *Upcoming hearings, next 7 days* · Mon Mar 16\n_Climate Health_\n• <https://natehiphi.github.io/hiphi-tracker-app/#bill=SB2969|SB 2969 SD1> · Support · HED 2:00 PM',
       'rating': None, 'rating_words': None}]
  def serve_site(self, route):
    p = unquote(urlparse(route.request.url).path).lstrip('/') or 'index.html'
    f = os.path.join(ROOT, p)
    if not os.path.isfile(f): return route.fulfill(status=404, body='')
    ct = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png'}.get(os.path.splitext(f)[1], 'application/octet-stream')
    route.fulfill(status=200, body=open(f, 'rb').read(), headers={'content-type': ct})
  def practice(self, route):
    r = route.request; u = urlparse(r.url); path = u.path
    if r.method == 'OPTIONS':
      return route.fulfill(status=200, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'})
    h = {'access-control-allow-origin': '*', 'content-type': 'application/json', 'content-range': '0-0/0'}
    prof = r.headers.get('accept-profile') or r.headers.get('content-profile') or ''
    self.calls.append((r.method, path, prof)); self.heads.append((path, prof, r.headers.get('x-trial-as')))
    if path.startswith('/rest/v1/rpc/') and r.method == 'POST':
      try: self.posts.append((path.rsplit('/', 1)[1], json.loads(r.post_data or '{}')))
      except Exception: pass
    if path.startswith('/auth/v1/otp'): return route.fulfill(status=200, headers=h, body='{}')
    if path.startswith('/auth/v1/'): return route.fulfill(status=200, headers=h, body=json.dumps(SESSION['user']))
    if path.startswith('/rest/v1/rpc/'):
      fn = path.rsplit('/', 1)[1]
      if fn == 'whoami': body = self.whoami
      elif fn == 'state': body = self.whoami.get('trial')
      elif fn in ('next', 'next_day'):
        if self.after_next: self.whoami['trial'] = self.after_next
        body = {'clock': self.whoami['trial']['clock'], 'drafts': 'started make'}
      elif fn == 'claim_advocate': body = ADV['id']
      elif fn == 'link_me': body = True
      elif fn == 'act_as': body = {'id': KEV['id'], 'name': KEV['full_name'], 'initials': 'KV', 'schema': 'trial_2'}
      elif fn == 'team': body = [{'name': 'Kai Teammate', 'email': 'kai@hiphi.test', 'in_trial': False}]
      elif fn == 'add_member': body = ['kai@hiphi.test']
      elif fn == 'week_report': body = [{'bill_number': 'HB1880', 'nickname': 'Flavor ban', 'found': True, 'position_now': 'strongly_support', 'position_then': 'strongly_support'},
                                        {'bill_number': 'SB3245', 'nickname': None, 'found': False, 'position_now': None, 'position_then': 'support'}]
      elif fn == 'my_inbox': body = []
      elif fn == 'my_alerts': body = self.alerts
      elif fn == 'my_suggestions': body = self.mine
      elif fn == 'suggest':
        a = self.posts[-1][1]
        if a.get('kind') == 'suggest': self.mine.insert(0, {'kind': 'suggest', 'words': a.get('words'), 'status': 'new', 'reply': None})
        for al in self.alerts:
          if al['id'] == a.get('notification_id'): al['rating'] = a['kind']; al['rating_words'] = a.get('words')
        body = len(self.posts)
      else: body = None if fn in ('end_trial',) else []
      return route.fulfill(status=200, headers=h, body=json.dumps(body))
    if path.startswith('/rest/v1/advocates'): return route.fulfill(status=200, headers=h, body=json.dumps([ADV, KEV]))
    if path.startswith('/rest/v1/'):
      single = 'vnd.pgrst.object' in (r.headers.get('accept') or '')
      return route.fulfill(status=200, headers=h, body='null' if single else '[]')
    if path.startswith('/functions/v1/'):
      self.fn_calls.append((path, r.headers.get('authorization') or ''))   # R-372: the trial page wakes the practice sender
      return route.fulfill(status=404, headers=h, body='{}')
    route.fulfill(status=404, headers=h, body='{}')

def open_page(b, fake, w=1440, h=900, hash_='?app=v6'):   # the old screens; Next Up in a trial is tests/trial_nextup.py
  mobile = w < 768
  ctx = b.new_context(viewport={'width': w, 'height': h}, is_mobile=mobile, has_touch=mobile, reduced_motion='reduce')
  live = []
  ctx.route(lambda u: LIVE in u, lambda r: (live.append(r.request.url), r.abort()))
  ctx.route(HOST + '/**', fake.serve_site)
  ctx.route(PRACTICE + '/**', fake.practice)
  if fake.signed_in:
    ctx.add_init_script(f"try {{ localStorage.setItem('sb-pjbezfxxplirpbdgjrpe-auth-token', {json.dumps(json.dumps(SESSION))}); }} catch (e) {{}}")
  pg = ctx.new_page()
  errs = []
  pg.on('pageerror', lambda e: errs.append(str(e)))
  pg.goto(f'{HOST}/trial.html{hash_}')
  return ctx, pg, errs, live

def shot(pg, name):
  if SHOTS: os.makedirs(SHOTS, exist_ok=True); pg.screenshot(path=os.path.join(SHOTS, name))

with sync_playwright() as pw:
  b = pw.chromium.launch()

  # 1. Not signed in: the front door asks for an email and sends a link from the practice project.
  f = Fake({}, signed_in=False)
  ctx, pg, errs, live = open_page(b, f, 390, 844)
  pg.wait_for_selector('#tr-email', timeout=15000)
  ok('Practice a week of session' in pg.inner_text('h1'), 'signed out: the front door says what a trial is')
  pg.fill('#tr-email', ME['email']); pg.click('#tr-signin button')
  pg.wait_for_selector('text=Check your email', timeout=8000)
  ok(any(p.startswith('/auth/v1/otp') for _, p, _ in f.calls), 'Email me a sign-in link asks the practice project for one')
  shot(pg, 'door-phone.png'); ctx.close()

  # 2. Signed in with an email that is not on the team.
  f = Fake({'email': 'someone@else.test', 'staff': False, 'admin': False, 'name': None, 'trial': None})
  ctx, pg, errs, live = open_page(b, f, 390, 844)
  pg.wait_for_selector('text=Trials are for the HIPHI team', timeout=15000)
  ok(pg.is_visible('#tr-out'), 'not on the team: told so, with Sign out'); ctx.close()

  # 3. Staff, no trial yet: pick a week, hearing week first.
  f = Fake({'email': ME['email'], 'staff': True, 'admin': False, 'name': ME['name'], 'trial': None})
  ctx, pg, errs, live = open_page(b, f, 1280, 800)
  pg.wait_for_selector('#tr-start', timeout=15000)
  weeks = pg.locator('.tr-week').all_inner_texts()
  ok(len(weeks) == 4 and 'Hearing week' in weeks[2], f'the start page offers the four weeks ({len(weeks)})')
  ok(pg.is_checked('.tr-week input[value="3"]'), 'hearing week is picked to begin with')
  shot(pg, 'start-laptop.png'); ctx.close()

  # 4. In a trial, the starter, on a laptop: Staff v6 runs inside the trial's copy, under the band.
  f = Fake({'email': ME['email'], 'staff': True, 'admin': True, 'name': ME['name'], 'trial': state()})
  f.after_next = state(clock='2026-03-16T22:00:00+00:00', next='2026-03-17T01:00:00+00:00')
  ctx, pg, errs, live = open_page(b, f, 1280, 800)
  pg.wait_for_selector('#trialband [data-tr="next"]', timeout=15000)
  pg.wait_for_selector('#app .sv-page, #app main', timeout=20000)
  pg.wait_for_timeout(1500)
  band = pg.inner_text('#trialband')
  ok('trial run' in band.lower() and 'Mon, Mar 16, 9:00 AM' in band, f'the band says the trial day and time ({band[:60]!r})')
  ok(pg.inner_text('[data-tr="next"]') == 'Next: noon', 'Next names the next stop: noon')
  ok(pg.is_visible('[data-tr="skip"]') and 'Tue' in pg.inner_text('[data-tr="skip"]'), 'Skip to Tue is there')
  now = pg.evaluate('new Date().toISOString()')
  ok(now.startswith('2026-03-16T19:0'), f"the app's clock is the trial's ({now})")
  reads = [(p, prof) for m, p, prof in f.calls if p.startswith('/rest/v1/') and '/rpc/' not in p]
  ok(reads and all(prof == 'trial_2' for _, prof in reads), f'every table read goes to the trial copy ({len(reads)} reads)')
  rpcs = [(p, prof) for m, p, prof in f.calls if '/rpc/' in p]
  app_rpcs = [(p, prof) for p, prof in rpcs if p.rsplit('/', 1)[1] in ('claim_advocate', 'my_inbox')]
  ok(app_rpcs and all(prof == 'trial_2' for _, prof in app_rpcs), "the app's own functions run in the trial copy")
  ok(all(prof == 'trial_api' for p, prof in rpcs if p.rsplit('/', 1)[1] in ('whoami', 'state')), 'the trial functions run in trial_api')
  ok(not live, f'nothing reaches the live project ({live[:2]})')
  ok(not errs, f'no page errors ({errs[:2]})')
  geo = pg.evaluate("""() => { const b = document.getElementById('trialband').getBoundingClientRect(), h = document.querySelector('.sv-hdr');
    scrollTo(0, 600); const b2 = document.getElementById('trialband').getBoundingClientRect(), h2 = h && h.getBoundingClientRect(); scrollTo(0, 0);
    const btn = document.querySelector('[data-tr="next"]').getBoundingClientRect();
    return { bh: b.height, top2: b2.top, htop: h2 ? h2.top : null, btn: btn.height }; }""")
  ok(geo['top2'] == 0, 'laptop: the band stays at the top as the page scrolls')
  ok(geo['htop'] is None or abs(geo['htop'] - geo['bh']) < 2, f"laptop: Staff v6's header sits under the band, not behind it ({geo})")
  ok(geo['btn'] >= 44, f"the band's buttons are 44px ({geo['btn']})")
  shot(pg, 'band-laptop.png')
  pg.click('[data-tr="next"]')
  pg.wait_for_function("() => (document.querySelector('#trialband') || {}).innerText?.includes('Mar 16, noon')", timeout=15000)
  ok(any(p.endswith('/rpc/next') for _, p, _ in f.calls), 'Next moves the trial')
  ok('Mon, Mar 16, noon' in pg.inner_text('#trialband'), 'after Next the band says noon')
  # People: the starter adds a teammate by name, and their sign-in link is sent.
  pg.click('[data-tr="menu"]'); pg.wait_for_selector('[data-tr="add"]', timeout=8000)
  pg.click('[data-tr="add"]'); pg.wait_for_selector('text=Added · sign-in link sent', timeout=8000)
  ok(any(p.endswith('/rpc/add_member') for _, p, _ in f.calls), 'Add puts the teammate in the trial')
  shot(pg, 'people-laptop.png'); ctx.close()

  # 5. The week's last stop: the button opens the week's report first.
  f = Fake({'email': ME['email'], 'staff': True, 'admin': False, 'name': ME['name'], 'trial': state(clock='2026-03-21T04:00:00+00:00', next='2026-04-13T19:00:00+00:00', next_day='2026-04-13T19:00:00+00:00', last_stop_of_week=True)})
  ctx, pg, errs, live = open_page(b, f, 390, 844)
  pg.wait_for_selector('[data-tr="report"]', timeout=15000)
  ok(not pg.is_visible('[data-tr="skip"]'), 'at 6 PM there is no Skip (Next already goes to the next day)')
  pg.click('[data-tr="report"]'); pg.wait_for_selector('.tr-rep li', timeout=8000)
  rep = pg.inner_text('dialog.tr-dlg')
  ok('1 of 2' in rep and 'Missed' in rep and 'Go on to the End of session week' in rep, "the week's report shows found and missed, then the next week")
  shot(pg, 'report-phone.png'); ctx.close()

  # 6. A teammate: no Next; when the starter moves the clock the band says so, with Catch up.
  f = Fake({'email': ME['email'], 'staff': True, 'admin': False, 'name': ME['name'], 'trial': state(can_move=False, starter_name='Nate Hix')})
  ctx, pg, errs, live = open_page(b, f, 1280, 800)
  pg.wait_for_selector('#trialband .tr-where', timeout=15000)
  ok(not pg.is_visible('[data-tr="next"]') and 'Nate moves the clock' in pg.inner_text('#trialband'), 'a teammate sees who moves the clock, and no Next')
  f.whoami['trial'] = state(can_move=False, starter_name='Nate Hix', moved_by_name='Nate Hix', clock='2026-03-16T22:00:00+00:00')
  pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
  pg.wait_for_selector('[data-tr="catchup"]', timeout=8000)
  ok('Nate moved to noon' in pg.inner_text('#trialband') and 'moves the clock' not in pg.inner_text('#trialband'), 'the band says the starter moved it, with Catch up')
  shot(pg, 'member-laptop.png'); ctx.close()
  # ... and on a phone, where the week's name is dropped, "moves the clock" stays.
  f = Fake({'email': ME['email'], 'staff': True, 'admin': False, 'name': ME['name'], 'trial': state(can_move=False, starter_name='Nate Hix')})
  ctx, pg, errs, live = open_page(b, f, 390, 844)
  pg.wait_for_selector('#trialband .tr-where', timeout=15000)
  ok(pg.is_visible('.tr-who') and 'Nate moves the clock' in pg.inner_text('#trialband'), 'phone: a teammate still sees who moves the clock')
  shot(pg, 'member-phone.png'); ctx.close()

  # 7. Part 2: Alerts and Suggest on the band, on a phone and on the narrowest laptop.
  for w, h, tag in ((390, 844, 'phone'), (768, 1024, 'tablet')):
    f = Fake({'email': ME['email'], 'staff': True, 'admin': False, 'name': ME['name'], 'trial': state()})
    ctx, pg, errs, live = open_page(b, f, w, h)
    pg.wait_for_selector('#trialband [data-tr="alerts"] .tr-new', timeout=15000)
    ok('2 new' in pg.inner_text('[data-tr="alerts"]'), f'{tag}: the band says 2 new alerts')
    over = pg.evaluate("() => { const b = document.getElementById('trialband'), r = b.getBoundingClientRect(); return [...b.querySelectorAll('button')].filter(x => { const q = x.getBoundingClientRect(); return q.right > innerWidth + 1 || q.top < r.top - 1 || q.bottom > r.bottom + 1; }).length + (document.documentElement.scrollWidth > innerWidth ? 100 : 0); }")
    ok(over == 0, f'{tag}: every band button fits inside the band ({over})')
    pg.wait_for_timeout(800)
    shot(pg, f'band-alerts-{tag}.png')
    pg.click('[data-tr="alerts"]'); pg.wait_for_selector('.tr-alert', timeout=8000)
    ok(pg.locator('.tr-alert').count() == 2 and pg.locator('.tr-alert.new').count() == 2, f'{tag}: both alerts are listed as new')
    ok('Testimony draft ready' in pg.inner_text('.tr-alert >> nth=0') and 'Team channel' in pg.inner_text('.tr-alert >> nth=1'), f'{tag}: each says what it is and who it went to')
    ok(pg.get_attribute('.tr-alert >> nth=1 >> a', 'href') == '#bill=SB2969', f'{tag}: a tracker link opens the bill inside the trial')
    ok(pg.get_attribute('.tr-alert >> nth=0 >> a[target=_blank]', 'href').startswith('https://docs.google.com/'), f'{tag}: the Doc link opens in a new tab')
    ok(not pg.is_visible('[data-tr="alerts"] .tr-new'), f'{tag}: opening Alerts clears the count')
    pg.click('.tr-alert >> nth=0 >> [data-k="useful"]')
    pg.wait_for_selector('.tr-alert >> nth=0 >> [data-k="useful"][aria-pressed="true"]', timeout=8000)
    pg.click('.tr-alert >> nth=0 >> [data-k="wrong"]')
    pg.wait_for_selector('.tr-alert >> nth=0 >> textarea', timeout=8000)
    pg.fill('.tr-alert >> nth=0 >> textarea', 'The due time is before the hearing was noticed')
    pg.click('.tr-alert >> nth=0 >> .tr-why button'); pg.wait_for_selector('text=Saved', timeout=8000)
    sug = [a for fn, a in f.posts if fn == 'suggest']
    ok(len(sug) == 3 and sug[0]['kind'] == 'useful' and sug[1]['kind'] == 'wrong' and sug[2].get('words', '').startswith('The due time') and all(a.get('notification_id') == 41 for a in sug),
       f'{tag}: Useful, then Wrong with words, are saved for that alert ({[a["kind"] for a in sug]})')
    ok(pg.get_attribute('.tr-alert >> nth=0 >> [data-k="useful"]', 'aria-pressed') == 'false', f'{tag}: one rating shows at a time')
    rb = pg.evaluate("() => document.querySelector('.tr-rate .btn').getBoundingClientRect().height")
    ok(rb >= 44, f'{tag}: the rating buttons are 44px ({rb})')
    shot(pg, f'alerts-{tag}.png')
    pg.click('dialog.tr-dlg [data-tr="close"]')
    pg.click('[data-tr="suggest"]'); pg.wait_for_selector('#tr-words', timeout=8000)
    ok(pg.evaluate("document.activeElement.id") == 'tr-words', f'{tag}: Suggest puts the cursor in the box')
    pg.click('#tr-sug [type=submit]')
    pg.wait_for_timeout(300)
    ok(not any(fn == 'suggest' and a.get('kind') == 'suggest' for fn, a in f.posts), f'{tag}: an empty suggestion is not sent')
    pg.fill('#tr-words', 'Put the room number first on the hearings list')
    pg.click('#tr-sug [type=submit]'); pg.wait_for_selector('text=Sent. Thank you', timeout=8000)
    pg.wait_for_selector('.tr-sugrow', timeout=8000)
    s1 = [a for fn, a in f.posts if fn == 'suggest' and a.get('kind') == 'suggest']
    ok(len(s1) == 1 and s1[0]['page'], f'{tag}: the suggestion is saved with the page it was made on ({s1[:1]})')
    ok('Waiting for Nate' in pg.inner_text('#tr-mine'), f'{tag}: it is listed under What you have suggested, waiting for Nate')
    ok(not errs and not live, f'{tag}: no page errors, nothing to the live project ({errs[:2]})')
    sends = [c for c in f.fn_calls if c[0] == '/functions/v1/notify-send']
    ok(sends and all(a.startswith('Bearer ') for _, a in sends), f'{tag}: the trial page wakes the practice sender, signed in ({len(sends)} calls)')
    shot(pg, f'suggest-{tag}.png'); ctx.close()

  # 8. Act as a teammate (Nate 7 Nov): an admin switches to Kevin in the People menu; requests to the trial's copy carry
  # x-trial-as (the practice project's pre-request check makes them Kevin's), trial_api calls (Next, alerts) do not; the
  # band says so with Back to me; the alerts are Kevin's; Back to me ends it. A non-admin is never offered it.
  for tag, w, h in (('laptop', 1440, 900), ('phone', 390, 844)):
    f = Fake({'email': ME['email'], 'staff': True, 'admin': True, 'name': ME['name'], 'trial': state()})
    ctx, pg, errs, live = open_page(b, f, w, h)
    pg.wait_for_selector('#trialband [data-tr="menu"]', timeout=20000)
    ok(any(p.endswith('/rpc/link_me') for _, p, _ in f.calls), f'{tag}: opening a trial links you to your record in its copy')
    pg.click('[data-tr="menu"]'); pg.wait_for_selector('[data-tr="actas"]', timeout=8000)
    names = pg.inner_text('#tr-as')
    ok('Kevin Teammate' in names and ME['name'] not in names, f'{tag}: Act as lists teammates, not you ({names!r})')
    shot(pg, f'actas-menu-{tag}.png')
    n0 = len(f.heads)
    pg.click('[data-tr="actas"]')
    pg.wait_for_selector('.tr-as', timeout=20000)
    ok('Acting as Kevin Teammate' in pg.inner_text('#trialband'), f'{tag}: the band says Acting as Kevin, with Back to me')
    ok(('act_as', {'p_advocate': KEV['id']}) in f.posts, f'{tag}: Act as asks the practice project to set Kevin up')
    pg.wait_for_timeout(2500)
    copy = [x for x in f.heads[n0:] if x[1] == 'trial_2' and x[0].startswith('/rest/v1/') and '/rpc/link_me' not in x[0]]
    api_ = [x for x in f.heads[n0:] if x[1] == 'trial_api']
    ok(copy and all(x[2] == KEV['id'] for x in copy), f'{tag}: every request to the trial copy carries x-trial-as Kevin ({len(copy)} requests)')
    ok(api_ and all(not x[2] for x in api_), f'{tag}: trial_api requests (Next, alerts) stay yours ({len(api_)} requests)')
    pg.click('[data-tr="alerts"]'); pg.wait_for_selector('.tr-alerts', timeout=8000)
    ok('Kevin’s alerts' in pg.inner_text('.tr-dlg h2'), f'{tag}: Alerts are headed Kevin’s')
    ok(any(fn == 'my_alerts' and a.get('p_as') == KEV['id'] for fn, a in f.posts), f'{tag}: the alerts asked for are Kevin’s')
    shot(pg, f'actas-band-{tag}.png')
    pg.click('.tr-dlg [data-tr="close"]')
    # R-391: Challenges, for the person acted as: Kevin's own rows first; a tick is kept and counted when reopened.
    pg.click('#trialband [data-tr="challenges"]'); pg.wait_for_selector('.tr-chlist', timeout=8000)
    txt = pg.inner_text('.tr-dlg')
    ok('Challenges for Kevin' in txt and 'counties and tobacco sales' in txt and 'Seizure of untaxed tobacco products' in txt and 'Higher liquor taxes' in txt,
       f'{tag}: Challenges are Kevin’s, with his bills to find, his bill to take back and his issue to follow')
    ok(not any(w in txt.lower() for w in ('owner', 'writer')), f'{tag}: Challenges say Leader, never owner or writer')
    ok(not pg.is_visible('.tr-chans p'), f'{tag}: the answers stay hidden until Show me')
    n_all = pg.eval_on_selector_all('[data-trch]', 'e => e.length')
    pg.click('label[for="trc-t1"]'); pg.wait_for_timeout(200)
    shot(pg, f'challenges-{tag}.png')
    pg.click('.tr-dlg [data-tr="close"]'); pg.click('#trialband [data-tr="challenges"]'); pg.wait_for_selector('.tr-chlist', timeout=8000)
    ok(pg.is_checked('#trc-t1') and f'1 of {n_all} done' in pg.inner_text('#tr-chcount'), f'{tag}: a tick is kept and counted ({n_all} challenges)')
    pg.click('.tr-dlg [data-tr="close"]')
    n = len(f.heads)
    pg.click('#trialband [data-tr="asme"]'); pg.wait_for_selector('#trialband [data-tr="menu"]', timeout=20000); pg.wait_for_timeout(2500)
    later = [x for x in f.heads[n:] if x[1] == 'trial_2']
    ok(not pg.query_selector('.tr-as') and later and all(not x[2] for x in later), f'{tag}: Back to me: no band label, requests are yours again')
    ok(not errs and not live, f'{tag}: no page errors, nothing to the live project ({errs[:2]})'); ctx.close()

  f = Fake({'email': ME['email'], 'staff': True, 'admin': False, 'name': ME['name'], 'trial': state()})
  ctx, pg, errs, live = open_page(b, f, 1280, 800)
  pg.wait_for_selector('#trialband [data-tr="menu"]', timeout=20000)
  pg.click('[data-tr="menu"]'); pg.wait_for_selector('#tr-people', timeout=8000); pg.wait_for_timeout(500)
  ok(not pg.query_selector('#tr-as'), 'not an admin: no Act as'); ctx.close()

  b.close()

print(f"\n{'FAILED: ' + str(len(fails)) if fails else 'all passed'}")
sys.exit(1 if fails else 0)
