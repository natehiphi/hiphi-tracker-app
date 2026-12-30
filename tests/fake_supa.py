"""A fake Supabase for Playwright (R-432): the staff apps' LIVE code path against local data.

    from fake_supa import install
    rec = install(context)                      # or a page; before the first goto
    page.goto('http://127.0.0.1:8874/staff6.html')      # no ?demo
    ...press something...
    rec.writes_to('bills')                      # [{'method':'PATCH','path':'/rest/v1/bills','query':{'id':'eq.…'},'body':{...}}]

Every request to https://eivzjbnygscguqqiiuvh.supabase.co is answered here; every request to any other *.supabase.co host
is aborted, so nothing reaches a real database. Rows come from demo/snapshot.json (the practice snapshot) at run time.
Writes are recorded in rec.writes AND applied to the in-memory rows, so a later read sees them.
"""
import json, os, re, uuid, base64, time, pathlib, tempfile, urllib.parse, urllib.request

PROJECT = 'eivzjbnygscguqqiiuvh'
HOST = f'https://{PROJECT}.supabase.co'
ROOT = pathlib.Path(__file__).resolve().parent.parent
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*',
        'access-control-expose-headers': 'content-range,content-type', 'access-control-max-age': '600'}

# table or view the app reads -> snapshot key (None = no rows)
TABLES = {
    'advocates': 'advocates', 'bills': 'bills', 'bill_assignments': 'assignments', 'campaigns': 'campaigns',
    'bill_campaigns': 'billCampaigns', 'hearings': 'hearings', 'activity_log': 'activity', 'hearing_outcomes': 'outcomes',
    'committees': 'committees', 'committee_slots': 'slots', 'session_deadlines': 'deadlines',
    'session_calendar': 'calendar', 'public_lists': 'lists', 'public_list_bills': 'listBills',
    'legislators': 'legislators', 'committee_members': 'committeeMembers', 'committee_counterparts': 'counterparts',
    'people': 'people', 'people_segments': 'segments', 'people_followups': 'followups', 'categories': 'categories',
    'issues': 'issues', 'issue_categories': 'issueCategories', 'bill_issues': 'billIssues', 'issue_links': 'issueLinks',
    'testimony_drafts': 'drafts',
}
# read with no rows in the snapshot (answered []): bill_pulse bill_todos bill_follows hearing_attendance bill_messages
# bill_message_reads public_action_counts follower_counts legislator_stances action_alerts bill_mutes issue_helpers
# issue_link_choices staff_issue_follows sync_runs public_changes partner_issue_words
def _transition(body, rec):
    """testimony_transition(p_draft, p_action, p_note, p_url): moves the draft as the database would (the app's own rules decide which action)."""
    d = next((x for x in rec.data.get('testimony_drafts', []) if x['id'] == body.get('p_draft')), None)
    if d is None: return None
    a, now, me = body.get('p_action'), time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), rec.me['id']
    if a == 'submit': d.update(status='review', submitted_by=me, submitted_at=now, review_note=None)
    elif a == 'withdraw': d.update(status='draft')
    elif a == 'request_changes': d.update(status='draft', review_note=body.get('p_note'))
    elif a == 'approve': d.update(status='approved', approved_by=me, approved_at=now)
    elif a == 'file': d.update(status='filed', filed_by=me, filed_at=now, filed_url=body.get('p_url'))
    d['updated_at'] = now
    return dict(d)


class Refused(Exception):
    """what a function of the database answers when it raises: PostgREST sends 400 with these words"""
    def __init__(self, message, code='P0001'): super().__init__(message); self.answer = {'code': code, 'message': message, 'details': None, 'hint': None}


def _now(rec):
    """the database's clock. rec.shift (seconds): set by a test whose page runs on another day"""
    t = time.time() + getattr(rec, 'shift', 0); return time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime(t)) + '.%06dZ' % (t % 1 * 1e6)


def _holder(body, rec):
    """set_letter_holder(p_draft, p_to, p_expect), as migration 214 does it"""
    d = next((x for x in rec.data.get('testimony_drafts', []) if x['id'] == body.get('p_draft')), None); to, team = body.get('p_to'), {a['id']: a for a in rec.data['advocates'] if a.get('is_active') is not False}
    if to is not None and to not in team: raise Refused('That person is not on the team.')
    if d is None: raise Refused('That testimony was not found.')
    had = d.get('held_by')
    if had == to: return dict(d)
    if had in team and had != rec.me['id'] and had != body.get('p_expect'): raise Refused(f"{team[had]['full_name'].split()[0]} has this testimony (since {d.get('held_at')}).")
    d.update(held_by=to, held_at=_now(rec) if to else None); return dict(d)


AWAY_KEYS = ('id', 'advocate_id', 'since', 'until', 'takes', 'set_by')      # migration 224: what the app may send when somebody is away; only ended_at and taken_back_at may change after


NOTE_KEYS = ('body', 'met_on', 'answer', 'committee', 'talked_with', 'promised_on', 'legislator_id')      # migration 216: a change to one of these marks the note as changed


RPC = {'claim_advocate': 'ME', 'set_letter_holder': _holder, 'my_inbox': [], 'list_follow_counts': [], 'partner_queue': [], 'testimony_transition': _transition,
       'triage_followed': [], 'triage_queue': [], 'triage_counts': {'year': 2026, 'introduced': 0, 'tracked': 0, 'undecided': 0, 'suggested': 0}}
# a test may set RPC[name] to a value or to a function (body, rec) -> answer, and put it back after.
# embeds: select=alias:table(...) or table!inner(...) -> (table, local foreign key)
EMBED_FK = {'bills': 'bill_id', 'people': 'person_id', 'person': 'person_id', 'advocates': 'advocate_id', 'hearings': 'hearing_id'}


def _b64(o):
    return base64.urlsafe_b64encode(json.dumps(o).encode()).rstrip(b'=').decode()


def _jwt(sub, email, exp):
    return '.'.join([_b64({'alg': 'HS256', 'typ': 'JWT'}),
                     _b64({'sub': sub, 'email': email, 'role': 'authenticated', 'aud': 'authenticated', 'exp': exp}), 'fakesignature'])


class Recorder:
    def __init__(self):
        self.writes, self.reads, self.rpcs, self.functions, self.unknown, self.blocked = [], [], [], [], [], []
        self.data, self.me, self.session = {}, None, None

    def writes_to(self, table, method=None):
        return [w for w in self.writes if w['path'] == f'/rest/v1/{table}' and (method is None or w['method'] == method)]

    def rpc_calls(self, fn):
        return [r for r in self.rpcs if r['path'] == f'/rest/v1/rpc/{fn}']


def build_data(snapshot_path=None):
    snap = json.load(open(snapshot_path or ROOT / 'demo' / 'snapshot.json'))
    data = {}
    for t, k in TABLES.items():
        rows = [dict(r) for r in (snap.get(k) or [])]
        if t == 'activity_log':
            for i, r in enumerate(rows): r.setdefault('id', i + 1)
        if t == 'issue_links':
            for r in rows: r['related'] = True
        if t == 'people_followups':
            for r in rows: r.setdefault('done_at', None)
        if t == 'legislators':
            for r in rows: r.setdefault('active', True)
        if t == 'advocates':
            for r in rows: r.setdefault('alerts_for', 'follow')                       # 215
        if t == 'testimony_drafts':
            for r in rows: r.setdefault('held_by', None); r.setdefault('held_at', None)      # 214
        data[t] = rows
    data['app_settings'] = [{'key': 'email', 'value': {'enabled': False}}]
    return data


def _cast(v):
    if v in ('true', 'false'): return v == 'true'
    if v == 'null': return None
    return v


def _cmp(a, b):
    try:
        return (float(a) > float(b)) - (float(a) < float(b))
    except (TypeError, ValueError):
        a, b = str(a), str(b); return (a > b) - (a < b)


def _test(val, expr):
    """One PostgREST condition 'op.value' against a cell value."""
    neg = False
    if expr.startswith('not.'): neg, expr = True, expr[4:]
    op, _, v = expr.partition('.')
    if op == 'eq': r = (val == _cast(v)) if isinstance(val, bool) or val is None else str(val) == v
    elif op == 'neq': r = str(val) != v
    elif op == 'is': r = (val is None) if v == 'null' else (val is _cast(v))
    elif op == 'in':
        items = [x.strip('"') for x in re.findall(r'"[^"]*"|[^,()]+', v)]
        r = str(val) in items
    elif op in ('gt', 'gte', 'lt', 'lte'):
        if val is None: r = False
        else:
            c = _cmp(val, v); r = {'gt': c > 0, 'gte': c >= 0, 'lt': c < 0, 'lte': c <= 0}[op]
    elif op in ('like', 'ilike'):
        r = re.fullmatch(re.escape(v).replace('\\*', '.*').replace('%', '.*'), str(val), re.I if op == 'ilike' else 0) is not None
    elif op in ('cs', 'ov'): r = True
    else: r = True
    return (not r) if neg else r


def _get(row, key):
    cur = row
    for p in key.split('.'):
        cur = cur.get(p) if isinstance(cur, dict) else None
    return cur


def _split_top(s):
    out, depth, cur = [], 0, ''
    for ch in s:
        if ch == '(' : depth += 1
        if ch == ')': depth -= 1
        if ch == ',' and depth == 0: out.append(cur); cur = ''
        else: cur += ch
    return out + ([cur] if cur else [])


def _or_ok(row, expr):
    expr = expr.strip()
    if expr.startswith('(') and expr.endswith(')'): expr = expr[1:-1]
    for part in _split_top(expr):
        if part.startswith('and('):
            if all(_or_ok(row, p) for p in _split_top(part[4:-1])): return True
        else:
            col, _, rest = part.partition('.')
            if _test(row.get(col), rest): return True
    return False


class Fake:
    def __init__(self, rec, data, me_email):
        self.rec, self.me_email = rec, me_email
        rec.data = data
        adv = data['advocates']
        me = next((a for a in adv if a.get('email') == me_email), None) or next((a for a in adv if a.get('is_admin')), adv[0])
        me['email'] = me_email                      # the app matches S.me by id (claim_advocate) or by this email
        rec.me = me
        exp = int(time.time()) + 10 * 365 * 86400
        self.user = {'id': me['id'], 'aud': 'authenticated', 'role': 'authenticated', 'email': me_email,
                     'app_metadata': {'provider': 'email'}, 'user_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}
        rec.session = {'access_token': _jwt(me['id'], me_email, exp), 'refresh_token': 'fake-refresh-token', 'token_type': 'bearer',
                       'expires_in': 10 * 365 * 86400, 'expires_at': exp, 'user': self.user}

    def embed(self, rows, select):
        for m in re.finditer(r'(?:(\w+):)?(\w+)(?:!\w+)?\(([^)]*)\)', select or ''):
            alias, table, cols = m.group(1) or m.group(2), m.group(2), m.group(3)
            fk = EMBED_FK.get(alias) or EMBED_FK.get(table)
            src = {r.get('id'): r for r in self.rec.data.get(table, [])}
            keep = None if cols.strip() in ('', '*') else [c.strip() for c in cols.split(',')]
            for r in rows:
                t = src.get(r.get(fk)) if fk else None
                r[alias] = ({k: t.get(k) for k in keep} if keep and t else t) if t else None
        return rows

    def query(self, table, q, single=False):
        rows = [dict(r) for r in self.rec.data.get(table, [])]
        sel = (q.get('select') or ['*'])[-1]
        if '(' in sel: rows = self.embed(rows, sel)
        for key, vals in q.items():
            if key in ('select', 'order', 'limit', 'offset', 'columns', 'on_conflict'): continue
            for v in vals:
                if key == 'or': rows = [r for r in rows if _or_ok(r, v)]
                elif key == 'and': rows = [r for r in rows if _or_ok(r, v)]
                else:
                    if '.' in key and _get(rows[0], key) is None if rows else False: pass
                    rows = [r for r in rows if _test(_get(r, key), v)]
        for o in reversed([x for x in (q.get('order') or [''])[-1].split(',') if x]):
            col, *mods = o.split('.')
            nullsfirst = 'nullsfirst' in mods
            def k(r, col=col): v = _get(r, col); return (v is None) != nullsfirst, '' if v is None else v
            try: rows.sort(key=k, reverse='desc' in mods)
            except TypeError: rows.sort(key=lambda r: str(_get(r, col)), reverse='desc' in mods)
        total = len(rows)
        off, lim = int((q.get('offset') or ['0'])[-1]), (q.get('limit') or [None])[-1]
        rows = rows[off:off + int(lim)] if lim is not None else rows[off:]
        if sel.strip() != '*' and 'select' in q:
            cols = [c.strip() for c in _split_top(sel)]
            plain = [c.split(':')[-1] for c in cols if '(' not in c]
            embeds = [re.match(r'(?:(\w+):)?(\w+)', c).group(1) or re.match(r'(?:(\w+):)?(\w+)', c).group(2) for c in cols if '(' in c]
            if '*' not in plain and plain:
                rows = [{k: r.get(k) for k in plain + embeds if k in r} for r in rows]
        return rows, total, off

    def handle(self, route):
        req = route.request
        u = urllib.parse.urlparse(req.url)
        path, method = u.path, req.method
        if method == 'OPTIONS':
            return route.fulfill(status=204, headers=CORS)
        q = urllib.parse.parse_qs(u.query, keep_blank_values=True)
        body = None
        if req.post_data:
            try: body = json.loads(req.post_data)
            except ValueError: body = req.post_data
        entry = {'method': method, 'path': path, 'query': {k: (v[0] if len(v) == 1 else v) for k, v in q.items()}, 'body': body}
        hdrs = {k.lower(): v for k, v in req.headers.items()}
        prefer, accept = hdrs.get('prefer', ''), hdrs.get('accept', '')

        def send(status, payload=None, extra=None):
            h = dict(CORS); h.update(extra or {})
            if payload is None: return route.fulfill(status=status, headers=h)
            h['content-type'] = 'application/json'
            return route.fulfill(status=status, headers=h, body=json.dumps(payload))

        if path == '/auth/v1/user': return send(200, self.user)
        if path == '/auth/v1/token': return send(200, self.rec.session)
        if path == '/auth/v1/logout': self.rec.logouts = getattr(self.rec, 'logouts', 0) + 1; return send(204)
        if path.startswith('/auth/v1/'): self.rec.unknown.append(entry); return send(404, {'message': 'fake_supa: unknown auth route'})
        if path.startswith('/functions/v1/'):
            self.rec.functions.append(entry); return send(200, {})   # edge functions: recorded, never run
        m = re.fullmatch(r'/rest/v1/rpc/(\w+)', path)
        if m and method in ('POST', 'GET'):
            self.rec.rpcs.append(entry)
            out = RPC.get(m.group(1))
            if out == 'ME': out = self.rec.me['id']
            elif callable(out):
                try: out = out(body or {}, self.rec)
                except Refused as e: return send(400, e.answer)
            return send(200, out)
        m = re.fullmatch(r'/rest/v1/(\w+)', path)
        if not m: self.rec.unknown.append(entry); return send(404, {'message': 'fake_supa: unknown route'})
        table = m.group(1)
        store = self.rec.data.setdefault(table, [])
        single = 'vnd.pgrst.object' in accept
        if method in ('GET', 'HEAD'):
            self.rec.reads.append(entry)
            rows, total, off = self.query(table, q)
            cr = {'content-range': f'{off}-{off + len(rows) - 1 if rows else 0}/{total}' if rows else f'*/{total}'}
            if method == 'HEAD': return send(200, None, cr)
            if single:
                if len(rows) != 1: return send(406, {'code': 'PGRST116', 'message': 'JSON object requested, multiple (or no) rows returned'})
                return send(200, rows[0], cr)
            return send(200, rows, cr)
        if method in ('POST', 'PATCH', 'DELETE'):
            self.rec.writes.append(entry)
            if table == 'legislator_notes' and any(x.get('promised_on') and x.get('answer', 'will_schedule') != 'will_schedule' for x in (body if isinstance(body, list) else [body or {}])): return send(400, {'code': '23514', 'message': 'promised_on needs a promise'})      # 217
            if table == 'team_away':      # 224: every row under the name of whoever says it, nothing else sent or changed, nothing removed. 'now' is the database's clock
                if method == 'DELETE' or set(body) - set(AWAY_KEYS if method == 'POST' else ('ended_at', 'taken_back_at')): return send(403, {'code': '42501', 'message': 'permission denied for table team_away'})
                if method == 'POST' and body.get('set_by') != self.rec.me['id']: return send(403, {'code': '42501', 'message': 'new row violates row-level security policy for table "team_away"'})
                if method == 'POST' and body.get('takes') == body.get('advocate_id'): return send(400, {'code': '23514', 'message': 'new row for relation "team_away" violates check constraint "team_away_not_self"'})
                body = {k: _now(self.rec) if v == 'now' else v for k, v in body.items()}
                if method == 'POST': body = {'since': _now(self.rec), 'takes': None, 'set_at': _now(self.rec), 'ended_at': None, 'taken_back_at': None, **body}
            if method == 'POST':
                items = body if isinstance(body, list) else [body]
                out = []
                for it in items:
                    it = dict(it)
                    it.setdefault('id', str(uuid.uuid4())) if table not in ('bill_assignments', 'bill_campaigns') else None
                    if table == 'legislator_notes': it = {'created_at': _now(self.rec), 'edited_at': None, 'talked_with': [], 'promised_on': None, 'answer': None, 'committee': None, 'issue_id': None, **it}
                    if table == 'bill_messages': it = {'created_at': _now(self.rec), 'deleted_at': None, **it}      # who and when come back from the database, so a later read finds it
                    if table == 'letter_comments': it = {'created_at': _now(self.rec), 'advocate_id': self.rec.me['id'], **it}      # R-438 07: who and when are the database's
                    if table == 'bill_assignments' and any(r['bill_id'] == it['bill_id'] and r['advocate_id'] == it['advocate_id'] for r in store): continue      # its key is the pair
                    old = next((r for r in store if 'id' in it and r.get('id') == it['id']), None)
                    if old is not None and 'merge-duplicates' in prefer: old.update(it); out.append(dict(old))
                    else: store.append(it); out.append(dict(it))
            else:
                rows, _, _ = self.query(table, {k: v for k, v in q.items() if k != 'select'})      # select is what comes back, not what is found
                targets = [r for r in store if any(r.get('id') is not None and r.get('id') == x.get('id') for x in rows)] if rows and 'id' in rows[0] else []
                if table == 'bill_assignments': pairs = {(x['bill_id'], x['advocate_id']) for x in rows}; targets = [r for r in store if (r['bill_id'], r['advocate_id']) in pairs]
                if table == 'legislator_notes' and method == 'PATCH':      # only whoever wrote it, and it is marked as changed (216)
                    targets = [r for r in targets if r.get('advocate_id') == self.rec.me['id']]
                    for r in targets:
                        if any(k in body and body[k] != r.get(k) for k in NOTE_KEYS): r['edited_at'] = _now(self.rec)
                if method == 'PATCH':
                    for r in targets: r.update(body)
                    out = [dict(r) for r in targets]
                else:
                    out = [dict(r) for r in targets]
                    for r in targets: store.remove(r)
            if 'return=representation' not in prefer: return send(204 if method != 'POST' else 201)
            return send(201 if method == 'POST' else 200, out[0] if single and out else out)
        self.rec.unknown.append(entry)
        return send(404, {'message': 'fake_supa: unsupported method'})


# The library that signs in comes from another site, which does not always answer a GitHub machine (27 Dec 2026): the page has no bills then, and every check after it fails with words about something else.
# So the parts nextup.html names are asked for once a machine, with patience, and every page gets that copy. A version never changes, so the copy never goes stale.
CDN, KEPT, LIB, MISSING = 'https://cdn.jsdelivr.net/npm/', pathlib.Path(tempfile.gettempdir()) / 'hiphi-sign-in-library', {}, set()
def library():
    for part in re.findall(r"'((?:@supabase/)?[a-z-]+@[\d.]+)'", (ROOT / 'nextup.html').read_text(encoding='utf8')):
        url, file = f'{CDN}{part}/+esm', KEPT / re.sub(r'[^\w.@-]', '_', part)
        if url in LIB or url in MISSING: continue
        if file.exists(): LIB[url] = file.read_bytes(); continue
        for wait in (2, 5, 10, 20, 40, 0):
            try:
                body = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=15).read()
                if not body: raise Exception('it came empty')
                LIB[url] = body; KEPT.mkdir(parents=True, exist_ok=True); own = file.with_name(f'{file.name}.{os.getpid()}'); own.write_bytes(body); os.replace(own, file); break      # whole or not at all: other tests run beside this one
            except Exception as e: print(f'     the sign-in library: {part} did not come: {e}', flush=True); time.sleep(wait)
        else:
            MISSING.add(url); print(('::error::' if os.environ.get('GITHUB_ACTIONS') else '') + f'the sign-in library did not come from cdn.jsdelivr.net: {part}. What fails after this fails because of it', flush=True)
    return LIB


def install(target, data=None, me_email='nate@example.test', snapshot_path=None, gate=False):
    """target: a Playwright Page or BrowserContext (sync API). Call before the first goto. Returns a Recorder.
    Next Up 2 opens for Nate only while he tries it out (nextup2/gate.js, R-451). Its tests play the whole team, so they get an open gate; gate=True leaves the real one standing (nextup2_gate.py)."""
    rec = Recorder()
    fake = Fake(rec, data if data is not None else build_data(snapshot_path), me_email)
    # Broadest first: Playwright tries the most recently added route first, so the project route below wins for its host.
    def block(route):
        rec.blocked.append(route.request.url)
        route.abort()
    lib = library()
    target.route(re.compile('^' + re.escape(CDN)), lambda r: r.fulfill(headers={'content-type': 'application/javascript; charset=utf-8', 'access-control-allow-origin': '*'}, body=lib[r.request.url]) if r.request.url in lib else r.fallback())
    target.route(re.compile(r'^https?://[^/]*supabase\.(co|in)(/|$)'), block)
    target.route(re.compile(r'^https://' + PROJECT + r'\.supabase\.co(/|$)'), fake.handle)
    if not gate: target.route('**/nextup2/gate.js*', lambda r: r.fulfill(content_type='text/javascript', body='export const mayOpen = async () => true;'))
    key = f'sb-{PROJECT}-auth-token'
    # A sign-out removes the key; the tab then remembers it (sessionStorage survives the reload) so the sign-in page can show.
    target.add_init_script(f"try{{ const K='{key}', rm=Storage.prototype.removeItem; Storage.prototype.removeItem=function(k){{ if(k===K) sessionStorage.setItem('fake_supa_signed_out','1'); return rm.call(this,k); }};"
                           f" if(!localStorage.getItem(K) && !sessionStorage.getItem('fake_supa_signed_out')) localStorage.setItem(K, {json.dumps(json.dumps(rec.session))}); }}catch(e){{}}")
    return rec
