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
        ok('one in four high school students' in s and 'As it stood at' in s and ', HIPHI' not in s, f'{name}: the words of the Doc, and when they were read', s[:400]); ok(len(SEND['calls']) == 1 and SEND['calls'][0] == {'draft_id': d['id']}, f'{name}: asked once, for the one on screen', SEND['calls'])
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
    t = P(p, reading(doc_url=None)); ok(not SEND['calls'] and 'As it stood' not in t.text(), 'no Doc: nothing is asked', SEND['calls']); t.done('no doc')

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
        t = P(p, reading(), off=True, w=w, h=h); s = t.paper(); ok('Read the testimony in Google Docs' in s and 'As it stood' not in s, f'off {name}: the page as today', s[:300]); t.approve(); ok(t.moves() == ['approve'] and not t.asked(), f'off {name}: nothing asked of the words', t.asked()); t.done(f'off {name}')

if __name__ == '__main__':
    with sync_playwright() as p:
        for k, f in T.items():
            if ONLY and k not in ONLY.split(','): continue
            try: f(p)
            except Exception as e: ok(False, f'{k} ran to its end', e)
    print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
