# staff8 LIVE (R-432): the live code path (no ?demo) against the fake Supabase (tests/fake_supa.py), which answers locally and records every write.
# Proves the main actions send the right database writes, tonight, before two people use staff8 on the real database.
# Signed in as the snapshot's admin (Nate). Every request to a real Supabase host is aborted by the harness; any that happens fails the run.
#   python3 tests/staff8_live.py [base]     base defaults to http://127.0.0.1:8874
import sys, pathlib, json, uuid, datetime, re
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from fake_supa import install, RPC

BASE = ([a for a in sys.argv[1:] if not a.startswith('--')] or ['http://127.0.0.1:8874'])[0].rstrip('/')
res = []
def ok(c, m, note=''):
    res.append(bool(c)); print(('PASS ' if c else 'FAIL ') + m + (f'  [{note}]' if note and not c else ''), flush=True)

GO = """h => new Promise(done => { const fin = () => setTimeout(done, 700);
  if ((location.hash || '#/') === h) { window.__staff8.draw(); fin(); } else { addEventListener('hashchange', fin, { once: true }); location.hash = h; } })"""
TOAST = "() => { const t = document.querySelector('#toast'); return t && t.classList.contains('on') ? document.querySelector('#toastMsg').innerText.trim() : ''; }"

def boot(p, w=1440, h=900, mutate=None, email='nate@example.test'):
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': w, 'height': h}); pg = ctx.new_page()
    errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    rec = install(ctx, me_email=email)
    for r in rec.data['bills']: r['public_position'] = r.get('position')   # migration 204 adds the column tomorrow; the snapshot lacks it
    if mutate: mutate(rec)
    return b, ctx, pg, rec, errs

def load(pg, h='#/'):
    pg.goto(BASE + '/staff8.html' + h, wait_until='load')
    try: pg.wait_for_function("() => window.__staff8 && window.__staff8.ctx && window.__staff8.ctx.me && document.querySelector('main h1, main .msg')", timeout=20000)
    except Exception: pass
    pg.wait_for_timeout(800)

def go(pg, h): return pg.evaluate(GO, h)
def noerr(errs, tag):
    bad = [e for e in errs if 'favicon' not in e]
    ok(not bad, f'{tag}: no console error', ' | '.join(bad)[:300]); del errs[:]
def clean(rec, tag):
    ok(not rec.blocked and not rec.unknown, f'{tag}: nothing blocked, no unknown route', str(rec.blocked[:2]) + str(rec.unknown[:2]))

def pick_bill(rec, pred):
    for b in rec.data['bills']:
        if pred(b): return b


ISO = lambda dt: dt.strftime('%Y-%m-%dT%H:%M:%S.000Z')
def idx(rec, table, i): return next(r for r in rec.data[table] if r['id'] == i)

def set_lead(rec, bill_id, who):
    d = rec.data['bill_assignments']
    d[:] = [a for a in d if a['bill_id'] != bill_id] + ([{'bill_id': bill_id, 'advocate_id': who}] if who else [])

def setup_letter(rec):
    """a bill Nate leads with a hearing six days ahead (the snapshot's are Jan-Mar 2026) and a first letter in draft, with its Google Doc link"""
    d, me = rec.data, rec.me['id']
    bill = next(b for b in d['bills'] if b.get('tracked') and b.get('position') == 'support' and b['bill_number'].startswith('HB'))
    set_lead(rec, bill['id'], me)
    d['hearings'][:] = [h for h in d['hearings'] if h['bill_id'] != bill['id']]
    d['testimony_drafts'][:] = [x for x in d['testimony_drafts'] if x['bill_id'] != bill['id']]
    now, hid = datetime.datetime.utcnow(), str(uuid.uuid4())
    d['hearings'].append({'id': hid, 'bill_id': bill['id'], 'committee': 'AGR', 'scheduled_at': ISO(now + datetime.timedelta(days=6)), 'room': 'Conference Room 325',
        'description': 'x', 'status': 'scheduled', 'testimony_deadline': ISO(now + datetime.timedelta(days=5)), 'notice_url': None, 'stream_url': None,
        'stream_auto_url': None, 'notice_posted_at': ISO(now - datetime.timedelta(days=1)), 'source': 'capitol'})
    d['testimony_drafts'].append({'id': str(uuid.uuid4()), 'bill_id': bill['id'], 'committee': 'AGR', 'hearing_id': hid, 'doc_url': 'https://docs.google.com/document/d/abc/edit',
        'folder_id': None, 'status': 'draft', 'version': 1, 'first_for_bill': True, 'review_note': None, 'created_at': ISO(now - datetime.timedelta(hours=5)),
        'updated_at': ISO(now - datetime.timedelta(hours=5)), 'submitted_by': None, 'submitted_at': None, 'approved_by': None, 'approved_at': None,
        'second_approved_by': None, 'second_approved_at': None, 'filed_by': None, 'filed_at': None, 'filed_url': None})
    return bill, hid

def orphan_bills(rec, n=2):
    """tracked bills with a position and nobody leading them (Team's 'No lead yet')"""
    got = [b for b in rec.data['bills'] if b.get('tracked') and b.get('position') in ('support', 'oppose') and b['bill_number'].startswith('SB')][:n]
    for b in got: set_lead(rec, b['id'], None)
    return got

def main():
    with sync_playwright() as p:
        # ---- 1. position change, 8. note, 9. sign out
        b, ctx, pg, rec, errs = boot(p)
        bill = pick_bill(rec, lambda x: x.get('tracked') and x.get('position') not in ('support', None) and x.get('is_public') is not True) or rec.data['bills'][0]
        no = bill['bill_number']; slug = no.replace(' ', '')
        load(pg, f'#/bill/{slug}')
        ok(no.replace(' ', '') in pg.inner_text('main').replace(' ', ''), f'bill page {no} opens live', pg.inner_text('main')[:150])
        n0 = len(rec.writes)
        pg.locator('#b8EditGo').click(); pg.wait_for_timeout(200)
        pg.locator('#b8p-support').check(); pg.locator('#b8Save').click(); pg.wait_for_timeout(900)
        w = rec.writes_to('bills', 'PATCH')
        ok(len(w) == 1 and w[0]['query'].get('id') == f"eq.{bill['id']}" and w[0]['body'].get('position') == 'support',
           f'1 position: PATCH bills id={bill["id"][:8]} position=support', str(rec.writes[n0:]))
        t = pg.evaluate(TOAST)
        ok(t.startswith('Saved'), f'1 position: toast says "{t}"', t)
        ok(idx(rec, 'bills', bill['id'])['position'] == 'support', '1 position: the fake row holds support')
        noerr(errs, '1 position'); clean(rec, '1 position')
        n0 = len(rec.writes)
        pg.fill('#b8Note', 'A live note from the staff8 live test'); pg.locator('.bill-notes [data-submit]').click(); pg.wait_for_timeout(800)
        w = rec.writes_to('bill_messages', 'POST')
        ok(len(w) == 1 and w[0]['body'].get('bill_id') == bill['id'] and w[0]['body'].get('body') == 'A live note from the staff8 live test' and w[0]['body'].get('advocate_id') == rec.me['id'],
           '8 note: POST bill_messages {bill_id, advocate_id, body}', str(rec.writes[n0:]))
        ok('Note added' in pg.evaluate(TOAST) and 'A live note from the staff8 live test' in pg.inner_text('.bill-notes'), '8 note: "Note added." and the note shows')
        noerr(errs, '8 note'); clean(rec, '8 note')
        # sign out from the person menu
        pg.locator('#meBtn').click(); pg.wait_for_timeout(400)
        pg.locator('#meOut').click(); pg.wait_for_timeout(2500)
        body = pg.inner_text('body')
        ok(getattr(rec, 'logouts', 0) == 1 and pg.locator('#meBtn').count() == 0 and 'sign in' in body.lower(),
           '9 sign out: the person menu\'s Sign out calls /auth/v1/logout and the sign-in page shows', f'logouts={getattr(rec, "logouts", 0)} menu still there={pg.locator("#meBtn").count()}')
        noerr(errs, '9 sign out')
        b.close()

        # ---- 2. Team: take a bill nobody leads, give another to a teammate
        # December 2026 is after sine die: every bill without a hearing ahead counts as stopped, and a stopped bill is never "No lead yet". So the
        # two bills get a hearing ahead (the snapshot's are Jan-Mar 2026) and lose their lead.
        b, ctx, pg, rec, errs = boot(p)
        o = [x for x in rec.data['bills'] if x.get('tracked') and x.get('position') in ('support', 'oppose') and x.get('stage') not in ('dead', 'vetoed', 'enacted', 'governor')
             and x['bill_number'].startswith('SB') and not re.search(r'held|defer', x.get('last_action') or '', re.I)][:2]
        me = rec.me['id']; now = datetime.datetime.utcnow()
        for x in o:
            set_lead(rec, x['id'], None)
            rec.data['hearings'].append({'id': str(uuid.uuid4()), 'bill_id': x['id'], 'committee': 'AGR', 'scheduled_at': ISO(now + datetime.timedelta(days=9)), 'room': 'Conference Room 325', 'description': 'x',
                'status': 'scheduled', 'testimony_deadline': ISO(now + datetime.timedelta(days=8)), 'notice_url': None, 'stream_url': None, 'stream_auto_url': None, 'notice_posted_at': ISO(now), 'source': 'capitol'})
        load(pg, '#/team')
        ok('NO LEAD YET' in pg.inner_text('main').upper() and o[0]['bill_number'].replace(' ', '') in pg.inner_text('main').replace(' ', ''), '2 team: the two bills nobody leads are listed under No lead yet', pg.inner_text('main')[:200])
        go(pg, '#/team/bill/' + o[0]['id']); n0 = len(rec.writes)
        pg.click('#teamTakeIt'); pg.wait_for_timeout(1000)
        c = rec.rpc_calls('set_bill_leads')
        ok(len(c) == 1 and c[0]['body'] == {'p_bill_ids': [o[0]['id']], 'p_to': me, 'p_group': None}, '2 take it: rpc set_bill_leads {p_bill_ids:[bill], p_to:me}', str(rec.rpcs))
        h = pg.inner_text('main h1') if pg.locator('main h1').count() else ''
        ok('You lead' in pg.inner_text('main'), f'2 take it: the page says "{h}"', pg.inner_text('main')[:200])
        noerr(errs, '2 take it')
        go(pg, '#/team/give/' + o[1]['id'])
        pick = pg.evaluate("() => { const b = [...document.querySelectorAll('.team-who')].find(b => b.getAttribute('aria-checked') !== 'true') || document.querySelector('.team-who'); b.click(); return { id: b.dataset.id, name: b.dataset.name }; }")
        pg.click('#teamGive'); pg.wait_for_timeout(1000)
        c = rec.rpc_calls('set_bill_leads')
        ok(len(c) == 2 and c[1]['body'] == {'p_bill_ids': [o[1]['id']], 'p_to': pick['id'], 'p_group': None}, f'2 give: rpc set_bill_leads {{p_bill_ids:[bill], p_to:{pick["name"]}}}', str(c))
        ok(f'{pick["name"]} leads' in pg.inner_text('main'), f'2 give: the page says "{pick["name"]} leads ..."', pg.inner_text('main')[:200])
        noerr(errs, '2 give'); clean(rec, '2 team')
        b.close()

        # ---- 3. Sort new bills: Track, Not for us
        def sortq(rec):
            rows = []
            for i in range(3):
                rows.append({'id': str(uuid.uuid4()), 'bill_number': f'HB {9100 + i}', 'chamber': 'H', 'title': f'RELATING TO TEST BILL NUMBER {i}', 'description': 'A test.', 'introduced_at': None, 'companions': [], 'matches': None, 'lookalike': None})
            RPC['triage_queue'] = rows
            RPC['triage_counts'] = {'year': 2026, 'introduced': 3, 'tracked': 0, 'undecided': 3, 'suggested': 0}
            RPC['triage_track_team'] = lambda body, rec: {'bill': body['p_bill'], 'tracked': True, 'is_public': False, 'position': body.get('p_position'), 'campaign': body.get('p_campaign'), 'issue': body.get('p_issue'), 'lead': body.get('p_lead')}
            for r in rows: rec.data['bills'].append({'id': r['id'], 'bill_number': r['bill_number'], 'chamber': 'H', 'title': r['title'], 'tracked': False, 'session_year': 2026,
                'position': None, 'stage': 'introduced', 'sponsors': [], 'referrals': [], 'companions': [], 'public_position': None})   # the real bills table holds every introduced bill
            def track(body, rec):
                b = idx(rec, 'bills', body['p_bill']); b.update(tracked=True, is_public=False, position=body.get('p_position'))
                return {'bill': b['id'], 'tracked': True, 'is_public': False, 'position': body.get('p_position'), 'campaign': body.get('p_campaign'), 'issue': body.get('p_issue'), 'lead': body.get('p_lead')}
            RPC['triage_track_team'] = track
            return rows
        saved = {k: RPC.get(k) for k in ('triage_queue', 'triage_counts', 'triage_track_team')}
        try:
            b, ctx, pg, rec, errs = boot(p)
            rows = sortq(rec)
            load(pg, '#/sort')
            ok('3 to sort' in pg.inner_text('main') or 'HB 9100' in pg.inner_text('main'), '3 sort: the three new bills show', pg.inner_text('main')[:200])
            first = pg.evaluate("() => document.querySelector('#sortCard .sort-no').innerText.trim()")
            # the Issue box must be answered before Track opens (the page's own rule); pick the first real issue
            iss = pg.evaluate("() => [...document.querySelectorAll('#sortIss option')].map(o => [o.value, o.text])")
            real = [o for o in iss if o[0]]
            if real and pg.evaluate("() => document.querySelector('#sortTrack').disabled"): pg.select_option('#sortIss', real[0][0]); pg.wait_for_timeout(200)
            ok(pg.evaluate("() => !document.querySelector('#sortTrack').disabled"), f'3 track: Track is on once the fields are filled ({first}; issue {real[0][1] if real else None})', str(iss[:4]))
            pg.select_option('#sortPos', 'support'); pg.wait_for_timeout(100)
            if pg.evaluate("() => document.querySelector('#sortTrack').disabled") and real: pg.select_option('#sortIss', real[0][0])
            pg.click('#sortTrack'); pg.wait_for_timeout(1000)
            c = rec.rpc_calls('triage_track_team'); id1 = next(r['id'] for r in rows if r['bill_number'].replace(' ', '') == first.replace(' ', ''))
            ok(len(c) == 1 and c[0]['body'].get('p_bill') == id1 and c[0]['body'].get('p_position') == 'support' and 'p_lead' in c[0]['body'], f'3 track: rpc triage_track_team {{p_bill:{first}, p_position:support, p_issue, p_lead}}', str(c))
            ok(pg.evaluate(TOAST) != '' and ('Just sorted' in pg.inner_text('main') or pg.locator('#sortJustBtn').count() == 1), f'3 track: toast "{pg.evaluate(TOAST)}" and Just sorted shows', pg.inner_text('main')[:150])
            noerr(errs, '3 track')
            second = pg.evaluate("() => document.querySelector('#sortCard .sort-no').innerText.trim()")
            pg.click('#sortNot'); pg.wait_for_timeout(1000)
            c = rec.rpc_calls('triage_skip'); id2 = next(r['id'] for r in rows if r['bill_number'].replace(' ', '') == second.replace(' ', ''))
            ok(len(c) == 1 and c[0]['body'] == {'p_bill': id2}, f'3 not for us: rpc triage_skip {{p_bill:{second}}}', str(rec.rpcs[-3:]))
            ok(pg.evaluate(TOAST) != '', f'3 not for us: toast "{pg.evaluate(TOAST)}"')
            noerr(errs, '3 not for us'); clean(rec, '3 sort')
            b.close()
        finally:
            for k, v in saved.items():
                if v is None: RPC.pop(k, None)
                else: RPC[k] = v

        # ---- 4 send a letter to review, 5 take it back (letter page and Waiting page)
        b, ctx, pg, rec, errs = boot(p, mutate=lambda r: None)
        bill, hid = setup_letter(rec); draft = rec.data['testimony_drafts'][-1]
        load(pg, '#/'); go(pg, f"#/letter/{bill['id']}/{hid}")
        ok('Send for approval' in pg.inner_text('main'), '4 letter: the page offers Send for approval (a draft with its Google Doc, hearing 6 days ahead)', pg.inner_text('main')[:200])
        pg.locator('main .lt [data-act="send"]:visible').first.click(); pg.wait_for_timeout(1200)
        c = rec.rpc_calls('testimony_transition')
        ok(len(c) == 1 and c[0]['body'].get('p_draft') == draft['id'] and c[0]['body'].get('p_action') == 'submit', '4 send: rpc testimony_transition {p_draft, p_action:submit}', str(rec.rpcs))
        ok(draft['status'] == 'review' and draft['submitted_by'] == rec.me['id'], '4 send: the draft is in review, sent by Nate')
        ok('approv' in (pg.evaluate(TOAST) + pg.inner_text('main')).lower(), f'4 send: the page says it is with approvers ("{pg.evaluate(TOAST)}")', pg.inner_text('main')[:200])
        noerr(errs, '4 send'); clean(rec, '4 letter')
        b.close()
        # 5: the Waiting page, as Kevin (not an admin, so his letter waits on an approver): Take it back
        b, ctx, pg, rec, errs = boot(p, email='kevin@example.com')
        kv = next(a for a in rec.data['advocates'] if a.get('initials') == 'KV')
        ok(rec.me['id'] == kv['id'] and not rec.me.get('is_admin'), '5 waiting: signed in as Kevin, not an admin')
        bill, hid = setup_letter(rec); draft = rec.data['testimony_drafts'][-1]
        set_lead(rec, bill['id'], kv['id'])
        draft.update(status='review', submitted_by=kv['id'], submitted_at=ISO(datetime.datetime.utcnow() - datetime.timedelta(hours=2)))
        load(pg, '#/')
        wid = pg.evaluate("""async () => { const c = window.__staff8.ctx, h = await import('./staff7/home.js'), m = h.homeModel(c.me, c.steps());
            const x = m.waiting.find(x => x.kind === 'letter' && x.d && x.d.status === 'review' && x.d.submitted_by === c.me.id); return x ? x.id : null; }""")
        ok(bool(wid), '5 waiting: the sent letter is under Waiting on others', str(wid))
        if wid:
            go(pg, '#/waiting/' + wid)
            ok(pg.locator('#teamTakeBack').count() == 1, '5 waiting: the page offers Take it back', pg.inner_text('main')[:200])
            pg.click('#teamTakeBack'); pg.wait_for_timeout(1200)
            c = rec.rpc_calls('testimony_transition')
            ok(len(c) == 1 and c[0]['body'].get('p_draft') == draft['id'] and c[0]['body'].get('p_action') == 'withdraw', '5 take it back: rpc testimony_transition {p_draft, p_action:withdraw}', str(rec.rpcs))
            ok(draft['status'] == 'draft', '5 take it back: the draft is back to draft')
            ok('back' in (pg.evaluate(TOAST) + pg.inner_text('main')).lower(), f'5 take it back: words ("{pg.evaluate(TOAST)}")', pg.inner_text('main')[:200])
        noerr(errs, '5 take it back'); clean(rec, '4/5 letter')
        b.close()

        # ---- 6. log a talk on a lawmaker's page
        b, ctx, pg, rec, errs = boot(p)
        leg = rec.data['legislators'][0]
        load(pg, f"#/lawmaker/{leg['id']}")
        ok(leg['name'].split()[-1] in pg.inner_text('main'), f"6 lawmaker: {leg['name']}'s page opens", pg.inner_text('main')[:150])
        pg.click('#lawTalkBtn'); pg.wait_for_selector('#lawTalk')
        pg.fill('#lawTalkBody', 'Talked about the tobacco tax. Open to it.'); pg.click('#lawTalkSave'); pg.wait_for_timeout(1200)
        w = rec.writes_to('legislator_notes', 'POST')
        ok(len(w) == 1 and w[0]['body'].get('legislator_id') == leg['id'] and 'tobacco tax' in (w[0]['body'].get('body') or '') and w[0]['body'].get('advocate_id') == rec.me['id'], '6 talk: POST legislator_notes {legislator_id, advocate_id, body}', str(rec.writes))
        ok('tobacco tax' in pg.inner_text('#lawPane') and pg.evaluate(TOAST) != '', f'6 talk: the talk shows in the log, toast "{pg.evaluate(TOAST)}"', pg.evaluate(TOAST))
        noerr(errs, '6 talk'); clean(rec, '6 talk')
        b.close()

        # ---- 7. public words
        b, ctx, pg, rec, errs = boot(p)
        pb = pick_bill(rec, lambda x: x.get('tracked') and x.get('position') in ('support', 'oppose') and x['bill_number'].startswith('HB'))
        pb.update(nickname=None, public_summary=None, talking_points=None, is_public=False)
        load(pg, '#/public/bill/' + pb['bill_number'].replace(' ', ''))
        ok(pg.locator('#pNick').count() == 1, f"7 public: the words page for {pb['bill_number']} opens", pg.inner_text('main')[:150])
        pg.fill('#pNick', 'Cigarette tax for health'); pg.fill('#pSum', 'This bill raises the tax on cigarettes and helps pay for health programs across Hawaii.')
        for i, t in enumerate(['Higher prices keep young people from starting.', 'The money pays for quit help.', 'Other states have done this.']):
            if pg.locator(f'#pPt{i}').count() == 0: pg.click('#pubAddPt'); pg.wait_for_timeout(100)
            pg.fill(f'#pPt{i}', t)
        label = pg.inner_text('#pubGo'); pg.click('#pubGo'); pg.wait_for_timeout(11500)
        w = [x for x in rec.writes_to('bills', 'PATCH') if x['query'].get('id') == f"eq.{pb['id']}" and 'nickname' in x['body']]
        ok(len(w) == 1 and w[0]['body'].get('nickname') == 'Cigarette tax for health' and w[0]['body'].get('is_public') is True and len(w[0]['body'].get('talking_points') or []) >= 3 and w[0]['body'].get('public_summary'),
           f'7 public: "{label}" PATCHes bills {{nickname, public_summary, talking_points x3, is_public:true}}', str(rec.writes))
        ok(rec.data['bills'][[x['id'] for x in rec.data['bills']].index(pb['id'])].get('is_public') is True, '7 public: the fake row is public')
        ok(pg.evaluate(TOAST) != '' or 'public' in pg.inner_text('main').lower(), f'7 public: words "{pg.evaluate(TOAST)}"', pg.inner_text('main')[:200])
        noerr(errs, '7 public'); clean(rec, '7 public')
        b.close()

        # ---- 10. every main page, 1440 and 390
        PAGES = ['#/', '#/calendar', '#/bills', '#/issues', '#/more', '#/team', '#/sort', '#/lawmakers', '#/alerts', '#/help']
        for w_, h_ in ((1440, 900), (390, 844)):
            b, ctx, pg, rec, errs = boot(p, w_, h_)
            load(pg, '#/')
            for hh in PAGES:
                go(pg, hh); pg.wait_for_timeout(500)
                info = pg.evaluate("""() => ({ s7: [...document.querySelectorAll('a[href*="staff7.html"]')].length, prac: /practice/i.test(document.body.innerText), h1: [...document.querySelectorAll('main h1')].length })""")
                bad = [e for e in errs if 'favicon' not in e]
                ok(not bad and not info['s7'] and not info['prac'] and info['h1'] >= 1, f'10 {w_}px {hh}: no console error, no staff7 link, no "practice" word, has a heading',
                   f"errors={bad[:2]} staff7 links={info['s7']} practice={info['prac']} h1={info['h1']}"); del errs[:]
            clean(rec, f'10 {w_}px'); b.close()

try: main()
except Exception:
    import traceback; traceback.print_exc(); ok(False, 'the test itself stopped with an error (above)')
finally:
    n = sum(res); print(f'{n} of {len(res)} checks passed'); sys.exit(0 if n == len(res) and res else 1)
