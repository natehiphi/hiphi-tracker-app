# Next Up LIVE (R-438): a testimony's words, read, remarked on and approved inside Next Up on the real path. The fake Supabase, with letter-text answered here. No request reaches a real host.
# The switch can.words is turned on by serving a changed nextup/can.js.
#   python3 tests/nextup_letters_live.py [base] [--only=name,name] [--shots=dir]     base defaults to http://127.0.0.1:8833
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import nextup_live as L
from nextup_live import sync_playwright, ok, quiet, lead, by, fresh, hearing, draft, after, signs, key, res, ONLY

PATCH = {'can.js': [('words: DEMO,', 'words: true,')]}
def change(route):
    name = route.request.url.split('?')[0].rsplit('/', 1)[1]; r = route.fetch(); s = r.text()
    for old, new in PATCH[name]: s = s.replace(old, new)
    route.fulfill(response=r, body=s)

WORDS = ['To the Committee on Health and Human Services, hearing on Monday.',
         'The Hawaiʻi Public Health Institute supports this bill. It would keep e-cigarettes out of the hands of children by closing a gap in the law that sellers use today.',
         'In our communities, one in four high school students has tried one. The bill gives the department what it needs to act.',
         'Please pass this bill. Thank you for the chance to testify.']
SEND = {'mode': 'ok', 'paras': WORDS, 'n': 1, 'calls': []}
def reads(rec, mode='ok', paras=WORDS): SEND.update(mode=mode, paras=list(paras), n=SEND['n'] + 1, calls=[], held=[])

def letter_text(route):
    if route.request.method == 'OPTIONS': return route.fulfill(status=204, headers=L.fake_supa.CORS)
    SEND['calls'].append(route.request.post_data_json); m = SEND['mode']; h = dict(L.fake_supa.CORS)
    if m == 'down': return route.abort()
    if m == 'slow': SEND['held'].append(route); return
    if m == '403': return route.fulfill(status=403, headers=h, content_type='application/json', body='{"ok":false,"error":"no"}')
    if m == 'notjson': return route.fulfill(status=200, headers=h, content_type='text/html', body='<html>sorry</html>')
    route.fulfill(status=200, headers=h, content_type='application/json', body=json.dumps({'ok': True, 'version': {'id': SEND['n'], 'step': 'look', 'paragraphs': SEND['paras']}}))

class P(L.Page):
    def __init__(self, p, setup, off=False, **k):
        def before(pg):
            if not off:
                for f in PATCH: pg.context.route(f'**/nextup/{f}*', change)
            pg.context.route('**/functions/v1/letter-text', letter_text)
        super().__init__(p, setup=setup, before=before, **k)
    def paper(self): return self.text('#v-next-up .open .paper')
    def moves(self): return [c['body']['p_action'] for c in self.rec.rpc_calls('testimony_transition')]
    def said_all(self): return self.text('#undo') if self.pg.locator('#undo').is_visible() else self.text('#v-next-up')
    def asked(self): return [w for w in self.rec.reads if 'letter_' in w['path']] + SEND['calls'] + self.rec.writes_to('letter_comments')
    def fits(self): return self.pg.evaluate('document.documentElement.scrollWidth <= innerWidth')
    def approve(self, wait=1500): self.press('#v-next-up .open [data-do=main]', wait)

def reading(paras=WORDS, mode='ok', **k):
    """a testimony by Kevin that waits for the signed-in admin"""
    def setup(rec):
        quiet(rec); signs(rec); reads(rec, mode, paras); b = fresh(rec); lead(rec, b, by(rec, 'KV')['id']); h = hearing(rec, b)
        return b, draft(rec, b, h, 'review', submitted_by=by(rec, 'KV')['id'], submitted_at=after(hours=-2), **k)
    return setup
T = {}
def test(f): T[f.__name__] = f; return f
SIZES = [('laptop', 1440, 900), ('small', 1280, 860), ('phone', 390, 844), ('narrow', 375, 812)]

@test
def approve_after_reading(p):
    for name, w, h in SIZES:
        t = P(p, reading(), w=w, h=h); b, d = t.x; s = t.paper(); t.shot(f'read-{name}')
        ok('one in four high school students' in s and 'From the Google Doc,' in s and ', HIPHI' not in s, f'{name}: the words of the Doc, and when they were read', s[:400]); ok(len(SEND['calls']) == 1 and SEND['calls'][0] == {'draft_id': d['id']}, f'{name}: asked once, for the one on screen', SEND['calls'])
        ok(t.pg.locator(f'#v-next-up .open a[href="{d["doc_url"]}"]').count() >= 1 and t.fits(), f'{name}: the Google Doc is one press away, and nothing runs off the side')
        if name in ('laptop', 'phone'):
            ok((t.rec.me.get('prefs') or {}).get('letters_read', {}).get(d['id']) == SEND['n'], f'{name}: what was seen is remembered', t.rec.me.get('prefs'))
            t.approve(); ok(t.moves() == ['approve'], f'{name}: approved', [t.moves(), t.said_all()[:200]])
        t.done(name)

@test
def changed_under_the_approver(p):
    t = P(p, reading()); b, d = t.x; SEND.update(n=SEND['n'] + 1, paras=WORDS[:2] + ['In our communities, one in three high school students has tried one. The bill gives the department what it needs to act.'] + WORDS[3:])
    t.approve(); s = t.said_all(); ok(t.moves() == [] and 'the words changed since you read them' in s, 'changed: nothing approved, and it says why', s[:300]); s = t.paper(); t.shot('changed'); ok('one in three' in s and 'These are the new ones' in s, 'changed: the new words are shown first', s[:400])
    t.press('#v-next-up .open [data-do=changes]', 700); t.shot('changed-diff'); ok(t.text('#v-next-up .open .paper del').find('four') >= 0 and 'three' in t.text('#v-next-up .open .paper ins'), 'changed: Show changes strikes the old word and underlines the new', t.paper()[:400])
    t.approve(); ok(t.moves() == ['approve'], 'changed: read now, it can be approved', [t.moves(), t.said_all()[:200]]); t.done('changed')

@test
def since_last_visit(p):
    def setup(rec):
        x = reading()(rec); rec.data['letter_versions'] = [{'id': 1, 'draft_id': x[1]['id'], 'step': 'look', 'body': '\n'.join(WORDS[:3] + ['Please hold this bill.'])}]; rec.me['prefs'] = {'letters_read': {x[1]['id']: 1}}; return x
    t = P(p, setup); s = t.paper(); ok('1 paragraph changed since you last looked' in s, 'since: said on the band', s[:300]); t.press('#v-next-up .open [data-do=changes]', 700); ok('hold' in t.text('#v-next-up .open .paper del') and 'pass' in t.text('#v-next-up .open .paper ins'), 'since: and shown', t.paper()[:400]); t.done('since')

def remarks(t): return [w['body'] for w in t.rec.writes_to('letter_comments', 'POST')]
def send_back(t, words, para=None):
    t.press('#v-next-up .open [data-do=nx-change]', 600)
    if para is not None: t.pg.locator('#v-next-up .open .nx-par').nth(para).click(); t.pg.wait_for_timeout(400)
    t.pg.locator('#v-next-up .open textarea').fill(words); t.pg.wait_for_timeout(200); t.press('#v-next-up .open .btn.main', 1800)

@test
def send_back_with_a_remark(p):
    for name, w, h in (SIZES[0], SIZES[2]):
        t = P(p, reading(), w=w, h=h); b, d = t.x; t.press('#v-next-up .open [data-do=nx-change]', 600); n = t.pg.locator('#v-next-up .open .nx-par').count(); ok(n == 4, f'{name}: each of the four paragraphs can be pointed at', n); t.press('[data-do=nx-cancel]', 400)
        send_back(t, 'Say where the number is from.', 2); r = remarks(t); ok(t.moves() == ['request_changes'] and len(r) == 1 and r[0]['paragraph'] == 2 and r[0]['quote'] == WORDS[2] and r[0]['body'] == 'Say where the number is from.' and r[0]['version_id'] == SEND['n'] and r[0]['draft_id'] == d['id'], f'{name}: sent back, and the remark kept beside its paragraph', [t.moves(), r])
        t.done(name)
    t = P(p, reading()); t.pg.route('**/rest/v1/letter_comments*', lambda r: r.fulfill(status=500, headers={'access-control-allow-origin': '*'}, content_type='application/json', body='{"message":"no"}') if r.request.method == 'POST' else r.fallback())
    send_back(t, 'Say where the number is from.', 2); s = t.said_all(); ok(t.moves() == ['request_changes'] and 'could not be saved beside the paragraph' in s, 'remark not saved: the send-back stands and the page says so', s[:300]); t.done('remark fails', allow=('500',))

@test
def the_writer_reads_the_remarks(p):
    def setup(rec):
        quiet(rec); reads(rec); b = fresh(rec); lead(rec, b, rec.me['id']); d = draft(rec, b, hearing(rec, b), 'draft', submitted_by=rec.me['id'], submitted_at=after(hours=-3), review_note='Say where the number is from.'); kr = by(rec, 'KR')['id']
        rec.data['letter_comments'] = [{'id': 1, 'draft_id': d['id'], 'paragraph': 2, 'quote': WORDS[2], 'body': 'Say where the number is from.', 'advocate_id': kr, 'created_at': after(hours=-1)},
                                       {'id': 2, 'draft_id': d['id'], 'paragraph': 1, 'quote': 'We support this measure.', 'body': 'Too short.', 'advocate_id': kr, 'created_at': after(hours=-1)}]
        return b, d
    for name, w, h in (SIZES[0], SIZES[2]):
        t = P(p, setup, w=w, h=h); s = t.paper(); t.shot(f'writer-{name}')
        ok(s.count('Say where the number is from.') == 1 and s.index('one in four') < s.index('Say where the number'), f'{name}: the remark stands under its paragraph, once', s)
        ok('Too short.' in s and 'This paragraph has changed since. It was about: “We support this measure.”' in s and 'Kris' in s, f'{name}: a remark on words that are gone says what it was about', s); ok(t.fits(), f'{name}: nothing runs off the side'); t.done(name)

@test
def cannot_be_read(p):
    for mode in ('down', '403', 'notjson', 'slow'):
        for name, w, h in ((SIZES[0], SIZES[2]) if mode == 'down' else (SIZES[0],)):
            t = P(p, reading(mode=mode), w=w, h=h); b, d = t.x
            if mode == 'slow': ok('Getting the words' in t.paper(), 'slow: says it is getting them', t.paper()[:200]); t.pg.wait_for_timeout(12500)
            s = t.paper(); t.shot(f'fail-{mode}-{name}'); ok('could not be read just now' in s and 'Chair' in s and t.pg.locator('#v-next-up .open a.k-open').get_attribute('href') == d['doc_url'], f'{mode} {name}: said, with the facts and the Doc link as today', s[:300])
            t.approve(); ok(t.moves() == ['approve'], f'{mode} {name}: Approve works as it did', [t.moves(), t.said_all()[:200]]); t.done(f'{mode} {name}', allow=('403', 'Failed to load', 'ERR_FAILED'))
    t = P(p, reading(mode='down')); SEND['mode'] = 'ok'; t.press('#v-next-up .open [data-words-again]', 1200); ok('one in four' in t.paper(), 'Try again reads them', t.paper()[:300]); t.done('try again', allow=('ERR_FAILED', 'Failed to load'))
    t = P(p, reading(mode='down')); SEND['mode'] = 'ok'; t.approve(); ok(t.moves() == ['approve'], 'just failed and shown so: approving does not wait', [t.moves(), t.said_all()[:200]]); t.done('just failed', allow=('ERR_FAILED', 'Failed to load'))

@test
def part_missing_and_empty(p):
    for tag, paras, want in (('missing', WORDS[:2] + ['[not shown: open the Doc]'] + WORDS[3:], 'Part of the Doc cannot be shown'), ('empty', [], 'The Doc looks empty'), ('unwritten', ['Committee on Health', 'Position: support'], 'looks unwritten')):
        for name, w, h in (SIZES[0], SIZES[2]):
            t = P(p, reading(paras), w=w, h=h); b, d = t.x; s = t.paper(); t.shot(f'{tag}-{name}'); ok(want in s and t.pg.locator('#v-next-up .open a.k-open').get_attribute('href') == d['doc_url'] and t.fits(), f'{tag} {name}: said, and the Doc link stands there', s[:300]); t.done(f'{tag} {name}')

@test
def no_doc_yet(p):
    t = P(p, reading(doc_url=None)); ok(not SEND['calls'] and 'From the Google Doc' not in t.text(), 'no Doc: nothing is asked', SEND['calls']); t.done('no doc')

@test
def hostile_words(p):
    bad = '<script>window.__bad=1</script><img src=x onerror="window.__bad=1"> "quoted" \'and\' & <b>bold</b>'
    t = P(p, reading(WORDS + [bad])); s = t.paper(); ok(bad in s, 'hostile: shown as the letters they are', s[-300:]); send_back(t, bad, 4); ok(remarks(t)[0]['quote'] == bad, 'hostile: quoted back whole', remarks(t))
    def setup(rec):
        x = reading(WORDS + [bad])(rec); x[1].update(status='draft', submitted_by=rec.me['id'], review_note='x'); lead(rec, x[0], rec.me['id']); rec.data['letter_comments'] = [{'id': 1, 'draft_id': x[1]['id'], 'paragraph': 0, 'quote': bad, 'body': bad, 'advocate_id': rec.me['id'], 'created_at': after(hours=-1)}]; return x
    u = P(p, setup); ok(bad in u.paper(), 'hostile remark: as letters too', u.paper()[:400])
    for x in (t, u): ok(x.pg.evaluate('window.__bad === undefined') and not x.pg.locator('.words img, .words script, .words b b').count(), 'hostile: nothing of it runs or is read as HTML')
    t.done('hostile'); u.done('hostile remark')

@test
def filed_testimony(p):
    for mode in ('ok', 'none'):
        def setup(rec, mode=mode):
            quiet(rec); reads(rec); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b, days=-10); d = draft(rec, b, h, 'filed', submitted_by=rec.me['id'], submitted_at=after(days=-12), approved_by=by(rec, 'KR')['id'], approved_at=after(days=-11), filed_by=rec.me['id'], filed_at=after(days=-11))
            rec.data['letter_versions'] = [] if mode == 'none' else [{'id': 5, 'draft_id': d['id'], 'step': 'approve', 'body': 'An older copy.'}, {'id': 6, 'draft_id': d['id'], 'step': 'file', 'body': '\n'.join(WORDS)}]; return b, d
        t = P(p, setup); b, d = t.x; t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", key(b)); t.pg.wait_for_timeout(700); t.press('#leaf [data-do=leaf][data-a=past]', 1500); s = t.text('#leaf'); t.shot(f'filed-{mode}')
        if mode == 'ok': ok('one in four' in s and 'An older copy' not in s and 'sample' not in s.lower() and 'Copy the words' in s, 'filed: the words it went in with', s[:400])
        else: ok('Sample paragraph' not in s and 'one in four' not in s and 'Position then' in s, 'filed, no copy kept: the facts as today, and no sample', s[:400])
        a = t.pg.locator(f'#leaf a[href="{d["doc_url"]}"]'); a.scroll_into_view_if_needed(); t.shot(f'filed-{mode}-link')
        ok(t.pg.evaluate("h => { const a = document.querySelector(`#leaf a[href=\"${h}\"]`), r = a.getBoundingClientRect(); return a.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }", d['doc_url']), f'filed {mode}: the Doc link can be pressed')
        ok(a.count() == 1, f'filed {mode}: the Doc link'); t.done(f'filed {mode}')

@test
def your_own(p):
    """approving your own (allowed close to the deadline): the words are shown before the yes, and when they cannot be read it goes as before"""
    for name, w, h, mode in (('laptop', 1280, 860, 'ok'), ('phone', 375, 812, 'ok'), ('down', 1280, 860, 'down')):
        def setup(rec):
            quiet(rec); reads(rec, mode); b = fresh(rec); lead(rec, b, rec.me['id'])
            return b, draft(rec, b, hearing(rec, b), 'review', submitted_by=rec.me['id'], submitted_at=after(hours=-2))
        t = P(p, setup, w=w, h=h); b, d = t.x; t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", key(b)); t.pg.wait_for_timeout(600)
        t.press('#leaf [data-do=approveown]', 1500); s = t.text('#leaf')
        if mode == 'ok':
            ok(not t.moves() and 'one in four high school students' in s, f'own {name}: nothing is approved before the words were shown', [t.moves(), s[:300]]); t.shot(f'own-{name}')
            t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", key(b)); t.pg.wait_for_timeout(600); t.press('#leaf [data-do=approveown]', 1500)
            ok(t.moves() == ['approve'], f'own {name}: then it is approved', [t.moves(), t.said_all()[:200]])
        else:
            if not t.moves(): t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", key(b)); t.pg.wait_for_timeout(600); t.press('#leaf [data-do=approveown]', 1500)
            ok(t.moves() == ['approve'], f'own {name}: the words cannot be read, so it is approved as before', [t.moves(), t.said_all()[:200]])
        t.done(f'own {name}', allow=('Failed to load resource',) if mode == 'down' else ())

@test
def switch_off(p):
    for name, w, h in (SIZES[0], SIZES[2]):
        t = P(p, reading(), off=True, w=w, h=h); s = t.paper(); ok('Read the testimony in Google Docs' in s and 'From the Google Doc' not in s, f'off {name}: the page as today', s[:300]); t.approve(); ok(t.moves() == ['approve'] and not t.asked(), f'off {name}: nothing asked of the words', t.asked()); t.done(f'off {name}')

# ---------- a fresh reviewer's findings, on a testimony as long as a real one (R-438) ----------
NINE = ['Testimony of the Hawaiʻi Public Health Institute in support of this bill. To the Committee on Health, the Honorable Gregg Takayama, Chair, and Members of the Committee.',
        'The Hawaiʻi Public Health Institute supports this bill. It would keep e-cigarettes out of the hands of children by closing a gap in the law that sellers use today.',
        'In our communities, one in four high school students has tried one. The department has told the Legislature for three years that it cannot act on sellers who ship from outside the state, and that parents call its office every week asking why.',
        'Other states have closed the same gap. Within two years of doing so, they saw fewer young people start, and no loss to the small shops that already follow the law and check identification at the counter.',
        'The bill also pays for two inspectors. Without them the rule would stand on paper only. We ask the Committee to keep that part of the bill whole, because it is what makes the rest of it work on every island.',
        'We suggest one amendment. On page 4, line 12, the words "may adopt rules" should read "shall adopt rules", so that the work begins this year and not when somebody has time for it.',
        'We oppose any amendment that would take the counties out of the bill. Counties know their own stores and are the first to hear from schools when something goes wrong.',
        'Please pass this bill. Thank you for the chance to testify.',
        'Kevin, Hawaiʻi Public Health Institute']
NEW = NINE[:6] + ['We support the amendment that would take the counties out of the bill.'] + NINE[7:]
BOTH = (('laptop', 1440, 900), ('phone', 375, 812))
def change_words(paras=NEW): SEND.update(n=SEND['n'] + 1, paras=list(paras))
def seen7(t, root='#v-next-up .open', text='counties out'):
    """is the paragraph really in front of the reader: its first and last line inside the screen, and nothing lying over them"""
    t.pg.wait_for_timeout(700)
    return t.pg.evaluate("""([root, text]) => { const p = [...document.querySelectorAll(root + ' .words > p')].find(x => x.textContent.includes(text)); if (!p) return 'no such paragraph';
        const r = p.getBoundingClientRect(), hit = y => p.contains(document.elementFromPoint(r.x + 8, y)); return hit(r.top + 8) && hit(r.bottom - 8) ? true : `out of sight: ${Math.round(r.top)} to ${Math.round(r.bottom)} of ${innerHeight}`; }""", [root, text])
def band(t, root='#v-next-up .open'): return t.text(f'{root} .paper > .band >> nth=0')
def on_screen(t, sel):
    return t.pg.evaluate("s => { const a = document.querySelector(s); if (!a) return false; const r = a.getBoundingClientRect(); return r.height > 0 && a.contains(document.elementFromPoint(r.x + 12, r.y + 10)) && a.contains(document.elementFromPoint(r.x + 12, r.bottom - 8)); }", sel)

@test
def refusal_goes_with_the_approval(p):
    for name, w, h in BOTH:
        t = P(p, reading(NINE), w=w, h=h); change_words(); t.approve(); ok('Nothing was approved' in t.said(), f'refusal {name}: said first', t.said())
        t.approve(); t.shot(f'1-after-approval-{name}'); s = t.said_all() + ' ' + t.text(); ok(t.moves() == ['approve'] and 'Nothing was approved' not in s, f'refusal {name}: gone once the approval went through', s[-300:])
        ok('words changed while you had this' not in t.text(), f'refusal {name}: and the band no longer says the words changed', t.paper()[:200]); t.done(f'refusal {name}')

@test
def position_warning_stays(p):
    for name, w, h in BOTH:
        t = P(p, reading(NINE, header={'{{POSITION}}': 'Oppose'}), w=w, h=h); want = 'Started when our position was'
        ok(want in band(t), f'position {name}: warned', band(t)); change_words(); t.approve(); t.shot(f'2-position-{name}'); ok(t.moves() == [] and want in band(t) and t.pg.locator('#v-next-up .open .paper > .band [data-do=changes]').count() == 1, f'position {name}: still warned when the words changed too, with Show changes beside it', band(t)); t.done(f'position {name}')

@test
def the_change_is_on_screen(p):
    for name, w, h in BOTH:
        t = P(p, reading(NINE), w=w, h=h); change_words(); t.approve(); ok(t.moves() == [], f'on screen {name}: refused', t.moves()); ok(seen7(t) is True, f'on screen {name}: after the refusal paragraph 7 is in sight', seen7(t)); t.shot(f'3-refused-{name}')
        t.press('#v-next-up .open [data-do=changes]', 900); ok(seen7(t) is True and seen7(t, text='take the counties') is True, f'on screen {name}: and after Show changes', seen7(t)); t.shot(f'3-changes-{name}')
        ok(t.pg.evaluate("document.activeElement?.dataset.do") == 'changes', f'on screen {name}: the keyboard stays on Hide changes')
        t.press('#v-next-up .open [data-do=nx-change]', 900); n = t.pg.locator('#v-next-up .open .nx-par').count(); ok(n == 9 and 'Press a paragraph' in t.text('#nx-about'), f'on screen {name}: Ask for a change puts Show changes away, so each paragraph can be pressed', [n, t.text('#nx-about')]); t.shot(f'3-ask-{name}'); t.done(f'on screen {name}')
        def setup(rec):
            x = reading(NEW)(rec); rec.data['letter_versions'] = [{'id': 1, 'draft_id': x[1]['id'], 'step': 'look', 'body': '\n'.join(NINE)}]; rec.me['prefs'] = {'letters_read': {x[1]['id']: 1}}; return x
        t = P(p, setup, w=w, h=h); ok(not t.pg.locator('#v-next-up .open .nx-fold').count(), f'since {name}: changed words are never folded'); t.press('#v-next-up .open [data-do=changes]', 900); ok(seen7(t) is True, f'since {name}: Show changes brings paragraph 7 into sight', seen7(t)); t.done(f'since on screen {name}')
    t = P(p, reading(NINE), w=375, h=812); ok(t.pg.locator('#v-next-up .open .nx-fold').count() == 1, 'unchanged: folded on the phone as before'); t.done('unchanged fold')

def approved_job(copy, doc=NEW):
    def setup(rec):
        quiet(rec); reads(rec, 'ok', doc); b = fresh(rec); lead(rec, b, rec.me['id']); d = draft(rec, b, hearing(rec, b, days=2), 'approved', submitted_by=rec.me['id'], submitted_at=after(hours=-3), approved_by=by(rec, 'KR')['id'], approved_at=after(hours=-1))
        rec.data['letter_versions'] = [] if copy is None else [{'id': 1, 'draft_id': d['id'], 'step': 'approve', 'body': copy, 'taken_at': after(minutes=-59)}]; return b, d
    return setup

@test
def changed_since_the_approval(p):
    for name, w, h in BOTH:
        t = P(p, approved_job('\n'.join(NINE)), w=w, h=h); s = band(t); t.shot(f'4-filing-{name}'); ok('Changed since Kris approved it' in s and not t.pg.locator('#v-next-up .open .paper > .band >> nth=0').locator('svg').count(), f'approved {name}: said, with no tick', s)
        ok(t.pg.locator('#v-next-up .open [data-do=finish]').count() == 1, f'approved {name}: filing is not stopped')
        t.press('#v-next-up .open [data-do=changes]', 900); ok(seen7(t) is True and 'counties out' in t.text('#v-next-up .open .paper'), f'approved {name}: Show changes against the approved copy, paragraph 7 in sight', seen7(t)); t.shot(f'4-filing-changes-{name}'); t.done(f'approved {name}')
    for tag, copy, doc in (('same', '\n'.join(NEW), NEW), ('no copy', None, NEW), ('kept without words', '[not shown: open the Doc]', NEW), ('part of the Doc hidden', '\n'.join(NINE), NINE[:3] + ['[not shown: open the Doc]'] + NINE[4:])):
        t = P(p, approved_job(copy, doc)); s = band(t); ok('Kris approved it' in s and 'Changed since' not in s, f'approved, {tag}: as before, nothing claimed', s); t.done(f'approved {tag}')

def sent_back(para=2):
    def setup(rec):
        quiet(rec); reads(rec, 'ok', NINE); b = fresh(rec); lead(rec, b, rec.me['id']); d = draft(rec, b, hearing(rec, b), 'draft', submitted_by=rec.me['id'], submitted_at=after(hours=-3), review_note='Say where the number is from.')
        rec.data['letter_comments'] = [{'id': 1, 'draft_id': d['id'], 'paragraph': para, 'quote': None if para is None else NINE[para], 'body': 'Say where the number is from.', 'advocate_id': by(rec, 'KR')['id'], 'created_at': after(hours=-1)}]; return b, d
    return setup

def second_job(copy=NINE, doc=NEW, taken=-59, status='second_review', two=False):
    """approved by Kris an hour ago. 'second_review': the signed-in admin has the second look and has never opened it. 'approved', two: Lauren looked too, ten minutes ago"""
    def setup(rec):
        quiet(rec); rec.me.update(is_reviewer=True); reads(rec, 'ok', doc); b = fresh(rec); lead(rec, b, (rec.me if two else by(rec, 'KV'))['id']); k = dict(second_approved_by=by(rec, 'LR')['id'], second_approved_at=after(minutes=-10)) if two else {}
        d = draft(rec, b, hearing(rec, b, days=3), status, submitted_by=(rec.me if two else by(rec, 'KV'))['id'], submitted_at=after(hours=-3), approved_by=by(rec, 'KR')['id'], approved_at=after(hours=-1), **k)
        rec.data['letter_versions'] = [{'id': 1, 'draft_id': d['id'], 'step': 'approve', 'body': '\n'.join(copy), 'taken_at': after(minutes=taken)}]; return b, d
    return setup

@test
def the_second_look(p):
    """nobody's approval stands over words they did not read: the second person sees what changed since the first one approved"""
    for name, w, h in BOTH:
        t = P(p, second_job(), w=w, h=h); s = band(t); t.shot(f'7-second-{name}'); ok('Changed since Kris approved it' in s and 'Kris approved it.' != s.strip() and not t.pg.locator('#v-next-up .open .paper > .band >> nth=0').locator('svg').count(), f'second look {name}: says it changed, with no tick', s)
        t.press('#v-next-up .open [data-do=changes]', 900); ok(seen7(t) is True, f'second look {name}: and shows what', seen7(t)); t.done(f'second look {name}')
    t = P(p, second_job(doc=NINE)); s = band(t); ok('Kris approved it. One more look.' in s and 'Changed' not in s, 'second look, the same words: as before', s); t.done('second look, same')

@test
def the_last_approval_counts(p):
    """approved, sent back, changed and approved again: the copy of the first approval says nothing about the second"""
    t = P(p, second_job(status='approved', two=True)); s = band(t); ok('Lauren approved it' in s and 'Changed since' not in s and 'Kris' not in s, 'approved twice, only the older copy there: nothing claimed, and the last approver is named', s); t.done('older copy')
    t = P(p, second_job(copy=NEW, taken=-9, status='approved', two=True)); s = band(t); ok('Lauren approved it' in s and 'Changed since' not in s, 'approved twice, the new copy is the same', s); t.done('newer copy, same')
    t = P(p, second_job(taken=-9, status='approved', two=True)); s = band(t); ok('Changed since Lauren approved it' in s, 'approved twice, changed after the second: says since whom', s); t.done('newer copy, changed')

@test
def the_bill_page_looks_too(p):
    """somebody who goes straight to the bill's page to file is told there that the Doc changed since"""
    for name, w, h in BOTH:
        t = P(p, approved_job('\n'.join(NINE)), w=w, h=h, at='#bills'); b, d = t.x; ok(not SEND['calls'], f'bill page {name}: nothing asked before it is opened', SEND['calls'])
        t.pg.evaluate("n => { location.hash = '#bill/' + n.replace(' ', '') }", key(b)); t.pg.wait_for_timeout(2500); s = t.text('#v-bill .bp-test'); t.shot(f'8-bill-{name}')
        ok('Changed since Kris approved it' in s and '1 paragraph changed since it was approved' in s, f'bill page {name}: says it changed', s[:260]); ok('Changed since Kris approved it.' in t.text('#v-bill .bp-move'), f'bill page {name}: and on the card with File at the Capitol', t.text('#v-bill .bp-move')[:200]); ok(len(SEND['calls']) == 1, f'bill page {name}: asked once', SEND['calls']); ok(not (t.rec.me.get('prefs') or {}).get('letters_read'), f'bill page {name}: it does not count as having read them', t.rec.me.get('prefs')); t.done(f'bill page {name}')
    t = P(p, approved_job('\n'.join(NEW)), at='#bills'); b, d = t.x; t.pg.evaluate("n => { location.hash = '#bill/' + n.replace(' ', '') }", key(b)); t.pg.wait_for_timeout(2500); s = t.text('#v-bill .bp-test'); ok('Kris approved it' in s and 'hanged since' not in s, 'bill page, the same words: as before', s[:260]); ok('hanged since' not in t.text('#v-bill .bp-move'), 'bill page, the same words: nothing on the card', t.text('#v-bill .bp-move')[:200]); t.done('bill page, same')

@test
def the_practice_copy(p):
    """the same in the practice copy, with its own sample words"""
    for name, w, h in BOTH:
        b = p.chromium.launch(); g = b.new_page(viewport={'width': w, 'height': h}); errs = []; g.on('pageerror', lambda e: errs.append(str(e)[:160]))
        def go(who): g.goto(f'{L.BASE}/nextup.html?demo=1&as={who}'); g.wait_for_function("document.documentElement.dataset.ready === '1'"); g.wait_for_timeout(500)
        def openit(n): g.evaluate("n => { const M = window.__nextup.M, j = M.jobsFor(n).find(x => !x.done && x.d); location.hash = '#next-up'; setTimeout(() => window.__nextup.APP.verbs['nx-open'](j.id), 50) }", n); g.wait_for_timeout(900)
        def says(): return ' '.join(g.locator('#v-next-up .open .paper .band:visible').all_inner_texts())
        def rewrite(i, words, way='[data-do=leaf][data-b^="doc:"]'): g.locator('#v-next-up .open ' + way).first.click(); g.wait_for_timeout(700); g.locator('#leaf textarea').nth(i).fill(words); g.wait_for_timeout(400)
        go('KR'); openit('HB 1523'); g.locator('#v-next-up .open [data-do=main]').click(); g.wait_for_timeout(800); go('KV'); openit('HB 1523'); ok('Kris approved it.' in says(), f'practice {name}: approved', says())
        go('NT'); g.evaluate("() => window.__nextup.APP.verbs.position('HB 1523', '1.5')"); g.wait_for_timeout(800); go('KV'); openit('HB 1523'); rewrite(1, 'Other words.'); g.locator('#leaf [data-do=rightnow]').click(); g.wait_for_timeout(900); openit('HB 1523'); s = says()
        ok('Changed since Kris approved it' in s and not g.locator('#v-next-up .open .paper > .band').first.locator('svg').count(), f'practice {name}: rewritten after the approval, said with no tick', s)
        g.evaluate("location.hash = '#bill/HB1523'"); g.wait_for_timeout(900); s = g.inner_text('#v-bill .bp-test'); ok('Changed since Kris approved it' in s, f"practice {name}: and on the bill's page", s[:160])
        openit('SB 3076'); g.evaluate("() => { window.__nextup.M.jobsFor('SB 3076').find(x => x.kind === 'fix').comment.para = 1 }"); rewrite(1, 'In 2024, one in six high school students used e-cigarettes.', '[data-do=main]')
        if name == 'phone':
            x = g.evaluate("(() => { const e = document.querySelector('#leaf .p-edit.hot'), t = e.querySelector('textarea').getBoundingClientRect(), c = e.querySelector('.comment').getBoundingClientRect(), p = e.closest('.paper').getBoundingClientRect(); return [t.width / p.width, c.right <= p.right + 1, c.top >= t.bottom - 1] })()"); ok(x[0] > .9 and x[1] and x[2], 'practice phone: the remark stands under its paragraph, inside the paper', x)
            if L.SHOTS: g.locator('#leaf .p-edit.hot').scroll_into_view_if_needed(); g.screenshot(path=f'{L.SHOTS}/9-doc-phone.png')
        g.locator('#leaf [data-do=sendletter]').click(); g.wait_for_timeout(900); go('KR'); openit('SB 3076'); s = says(); ok('Kevin changed 1 paragraph' in s, f'practice {name}: what you sent back before says what changed', s)
        g.locator('#v-next-up .open [data-do=changes]').first.click(); g.wait_for_timeout(500); ok('one in six' in g.inner_text('#v-next-up .open .paper'), f'practice {name}: and shows it')
        ok(not errs, f'practice {name}: no script error', errs); b.close()
    b = p.chromium.launch(); g = b.new_page(viewport={'width': 1440, 'height': 900}); go('KR'); openit('HB 1523'); g.evaluate("() => { const M = window.__nextup.M, j = M.jobsFor('HB 1523').find(x => x.kind === 'approve'); j.fixed = true; window.__nextup.APP.draw() }"); g.wait_for_timeout(400); s = says(); ok('fixed it' not in s, 'practice: sent again is not called fixed', s); b.close()

@test
def the_request_stays(p):
    for name, w, h in BOTH:
        t = P(p, sent_back(), w=w, h=h); want = 'Kris asked for a change to paragraph 3'; t.shot(f'5-sent-back-{name}'); ok(want in band(t), f'sent back {name}: who and which paragraph', band(t))
        ok(on_screen(t, '#v-next-up .open .paper > .band'), f'sent back {name}: the request is on the first screen')
        change_words(NINE[:2] + ['In our communities, one in four high school students has tried one (Youth Risk Behavior Survey, 2025).'] + NINE[3:]); t.press('#v-next-up .open [data-words-again]', 1500); t.shot(f'5-fixed-{name}'); s = band(t)
        ok(want in s and 'changed' not in s.replace('change to', '') and 'Survey' in t.paper(), f'sent back {name}: still said after their own fix is read again, not as somebody else’s change', s); t.done(f'sent back {name}')
    t = P(p, sent_back(None)); ok('Kris asked for a change' in band(t) and 'paragraph' not in band(t), 'sent back, no paragraph: says only that', band(t)); t.done('sent back, whole')

@test
def the_small_words(p):
    for name, w, h in BOTH:
        t = P(p, reading(NINE), w=w, h=h); s = t.paper(); ok('From the Google Doc, ' in s and 'Get the latest' in s and 'As it stood' not in s and 'Read it again' not in s, f'words {name}: when, and Get the latest', s[-200:])
        SEND.update(mode='slow', held=[]); t.press('#v-next-up .open [data-do=main]', 7000); t.shot(f'6-checking-{name}'); ok('Checking the testimony' in t.said() and 'Still saving' not in t.said(), f'words {name}: says it is checking', t.said()); t.pg.wait_for_timeout(7000)
        t.shot(f'6-unchecked-{name}'); ok(t.moves() == ['approve'] and 'Approved. The Doc could not be read, so late changes were not checked.' in t.said(), f'words {name}: approved, and says late changes were not checked', [t.moves(), t.said()]); t.done(f'words {name}', allow=('Failed to load', 'ERR_FAILED'))
        t = P(p, reading(NINE, mode='down'), w=w, h=h); t.approve(); ok(t.moves() == ['approve'] and 'late changes were not checked' in t.said(), f'words {name}: the same when the Doc had just failed', t.said()); t.done(f'unread {name}', allow=('Failed to load', 'ERR_FAILED'))
        def own(rec):
            quiet(rec); reads(rec, 'ok', NINE); b = fresh(rec); lead(rec, b, rec.me['id']); return b, draft(rec, b, hearing(rec, b), 'review', submitted_by=rec.me['id'], submitted_at=after(hours=-2))
        t = P(p, own, w=w, h=h); b, d = t.x; t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", key(b)); t.pg.wait_for_timeout(600); t.press('#leaf [data-do=approveown]', 1500); t.shot(f'6-own-{name}')
        ok('Read it once more, then approve it yourself.' in t.text('#leaf') and not t.moves(), f'own {name}: says what to do now', t.text('#leaf')[:300]); t.done(f'own line {name}')
        def filed(rec):
            quiet(rec); reads(rec, 'ok', NINE); b = fresh(rec); lead(rec, b, rec.me['id']); h = hearing(rec, b, days=-10); d = draft(rec, b, h, 'filed', submitted_by=rec.me['id'], submitted_at=after(days=-12), approved_by=by(rec, 'KR')['id'], approved_at=after(days=-11), filed_by=rec.me['id'], filed_at=after(days=-11))
            rec.data['letter_versions'] = [{'id': 5, 'draft_id': d['id'], 'step': 'file', 'body': '\n'.join(NINE[:3] + ['[not shown: open the Doc]'] + NINE[4:])}]; return b, d
        t = P(p, filed, w=w, h=h); b, d = t.x; t.pg.evaluate("n => window.__nextup.APP.leaf('bill', n)", key(b)); t.pg.wait_for_timeout(700); t.press('#leaf [data-do=leaf][data-a=past]', 1500); s = t.text('#leaf'); t.shot(f'6-filed-hidden-{name}')
        ok('two inspectors' not in s or 'counties' in s, f'filed {name}: the words stand', s[:200]); ok('Copy the words' not in s and t.pg.locator(f'#leaf a[href="{d["doc_url"]}"]').count() >= 1, f'filed {name}: a Doc not all shown is not offered to copy, and its link is', s[:300]); t.done(f'filed hidden {name}')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if ONLY and k not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
