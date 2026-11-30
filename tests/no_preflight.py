# R-420: the public page's reads through supabase-js carry custom headers, so the browser sends a preflight (OPTIONS) first.
# pub/kernel.js plainRead moves the key to the address for a not-signed-in GET/HEAD to /rest/v1/ and leaves everything else
# as it was. Part 1 checks the rule case by case and what the real client hands to fetch (.single(), .maybeSingle(), a head
# count); part 2 runs one real read (production data, reads only) and counts the preflights Chrome sends for it.
#   python3 tests/no_preflight.py [base]     base defaults to http://127.0.0.1:9460/track.html?demo=1
import sys, json
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:9460/track.html?demo=1'
LIVE = BASE.split('?')[0]
res = []
def ok(c, m): res.append(bool(c)); print('PASS' if c else 'FAIL', m)
def ready(pg):
    pg.wait_for_function("() => !!document.querySelector('main') && !document.querySelector('.skelpage')", timeout=60000); pg.wait_for_timeout(500)
def context(br):
    ctx = br.new_context(viewport={'width': 1280, 'height': 900})
    ctx.add_init_script("window.__hiphiCountTests = true;")
    ctx.add_init_script("Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });")
    return ctx
UNIT = """async () => {
  const k = await import('./pub/kernel.js'); const U = k.SUPABASE_URL, K = k.SUPABASE_KEY, R = U + '/rest/v1/';
  const real = window.fetch, seen = [];
  window.fetch = (i, n) => { seen.push({ i, n }); return Promise.resolve(new Response('[]')); };
  const run = async (i, n) => { seen.length = 0; await k.plainRead(i, n); const s = seen[0];
    return { i: typeof s.i === 'string' ? s.i : String(s.i), same: s.i === i, sameInit: s.n === n, h: s.n && s.n.headers ? Object.fromEntries(new Headers(s.n.headers)) : {}, sig: s.n && s.n.signal, method: s.n && s.n.method }; };
  const anon = (x = {}) => ({ apikey: K, authorization: 'Bearer ' + K, 'x-client-info': 'supabase-js-web/2.117.2', 'accept-profile': 'public', ...x });
  const out = {}, q = R + 'public_issues?select=*&order=sort_order.asc';
  try {
    out.a = await run(q, { method: 'GET', headers: anon() });
    const h = anon(); delete h.authorization; out.b = await run(q, { headers: h });
    out.c = await run(R + 'public_issues', { headers: anon() });
    out.d = await run(q, { headers: anon({ accept: 'application/vnd.pgrst.object+json' }) });
    out.e1 = await run(q, { headers: anon({ prefer: 'count=exact' }) });
    out.e2 = await run(q, { method: 'HEAD', headers: anon({ prefer: 'count=exact' }) });
    out.f = await run(q, { method: 'HEAD', headers: anon() });
    out.g = await run(R + 'rpc/x', { method: 'POST', headers: anon(), body: '{}' });
    out.h = await run(q, { headers: anon({ authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.x.y' }) });
    out.i = await run(q, { headers: anon({ 'accept-profile': 'other' }) });
    out.j1 = await run(U + '/auth/v1/settings', { headers: anon() });
    out.j2 = await run(U + '/functions/v1/geo-lookup', { headers: anon() });
    out.j3 = await run('https://example.com/rest/v1/x', { headers: anon() });
    const req = new Request(q, { headers: anon() }); out.k = await run(req, undefined);
    out.l = await run(q, { headers: anon({ range: 'bytes=0-9' }) });
    out.m = await run(q, { headers: anon({ accept: 'a(b' }) });
    out.n = await run(q, { headers: anon({ apikey: 'other' }) });
    const mine = new Headers(anon()), ac = new AbortController();
    out.o = await run(q, { headers: mine, signal: ac.signal }); out.o.mineIntact = mine.get('apikey') === K && mine.has('x-client-info'); out.o.sigSame = out.o.sig === ac.signal;
  } finally { window.fetch = real; }
  out.K = K; return out;
}"""
CLIENT = """async () => {
  const k = await import('./pub/kernel.js'); const c = await k.supa(); const real = window.fetch, seen = [];
  window.fetch = (i, n) => { seen.push({ url: String(i), method: (n && n.method) || 'GET', headers: Object.fromEntries(new Headers(n && n.headers)) }); return Promise.resolve(new Response('[]', { headers: { 'content-type': 'application/json', 'content-range': '*/0' } })); };
  const out = {};
  try {
    await c.from('public_issues').select('slug').limit(1).single(); out.single = seen.pop();
    await c.from('public_issues').select('slug').limit(1).maybeSingle(); out.maybeSingle = seen.pop();
    await c.from('public_issues').select('*', { count: 'exact', head: true }); out.headCount = seen.pop();
    await c.from('public_issues').select('slug').limit(1); out.plain = seen.pop();
  } finally { window.fetch = real; }
  return out;
}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    ctx = context(br); pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE + '#/'); ready(pg)
    o = pg.evaluate(UNIT); K = o['K']; q = 'https://eivzjbnygscguqqiiuvh.supabase.co/rest/v1/public_issues?select=*&order=sort_order.asc'
    gone = lambda r: not any(x in r['h'] for x in ('apikey', 'authorization', 'x-client-info', 'accept-profile'))
    ok(o['a']['i'] == q + '&apikey=' + K and gone(o['a']) and o['a']['h'] == {}, 'a. anon GET: key appended to the address byte for byte, four headers gone')
    ok(o['b']['i'] == q + '&apikey=' + K and gone(o['b']), 'b. no authorization header: plain')
    ok(o['c']['i'] == 'https://eivzjbnygscguqqiiuvh.supabase.co/rest/v1/public_issues?apikey=' + K, 'c. no ? in the address: gets ?apikey=')
    ok(o['d']['i'].endswith('&apikey=' + K) and o['d']['h'] == {'accept': 'application/vnd.pgrst.object+json'}, 'd. object accept: plain, accept kept')
    ok(o['e1']['same'] and o['e1']['sameInit'] and o['e1']['h'].get('prefer') == 'count=exact' and o['e1']['h'].get('apikey') == K, 'e. GET with prefer: untouched')
    ok(o['e2']['same'] and o['e2']['sameInit'], 'e. HEAD with prefer: untouched')
    ok(o['f']['i'].endswith('&apikey=' + K) and gone(o['f']) and o['f']['method'] == 'HEAD', 'f. HEAD without prefer: plain')
    ok(o['g']['same'] and o['g']['sameInit'], 'g. POST rpc with a body: untouched')
    ok(o['h']['same'] and o['h']['sameInit'], 'h. signed-in token: untouched')
    ok(o['i']['same'] and o['i']['sameInit'], 'i. accept-profile other: untouched')
    ok(all(o[x]['same'] and o[x]['sameInit'] for x in ('j1', 'j2', 'j3')), 'j. auth, functions and another host: untouched')
    ok(o['k']['same'], 'k. a Request object: untouched')
    ok(o['l']['same'] and o['l']['sameInit'], 'l. range header: untouched')
    ok(o['m']['same'] and o['m']['sameInit'], 'm. accept with a bracket: untouched')
    ok(o['n']['same'] and o['n']['sameInit'], 'n. a different apikey: untouched')
    ok(o['o']['mineIntact'] and o['o']['sigSame'] and o['o']['i'].endswith('&apikey=' + K), 'o. the caller\'s Headers are not changed; signal reaches fetch')
    ok(not errs, f'no page errors ({errs})')
    ctx.close()
    # what the real client hands to fetch
    ctx = context(br); pg = ctx.new_page(); pg.goto(LIVE + '#/'); ready(pg)
    c = pg.evaluate(CLIENT)
    for name in ('single', 'maybeSingle', 'headCount', 'plain'): print('  client', name, json.dumps(c[name]))
    ok(c['single']['url'].endswith('&apikey=' + K) and set(c['single']['headers']) <= {'accept'}, '.single() comes out plain')
    ok(c['maybeSingle']['url'].endswith('&apikey=' + K) and set(c['maybeSingle']['headers']) <= {'accept'}, '.maybeSingle() comes out plain')
    ok('apikey=' not in c['headCount']['url'] and c['headCount']['headers'].get('apikey') == K and 'prefer' in c['headCount']['headers'], 'a head count is left untouched (still carries its headers)')
    ok(c['plain']['url'].endswith('&apikey=' + K) and c['plain']['headers'] == {}, 'an ordinary select comes out with no headers')
    ctx.close()
    # part 2, live
    ctx = context(br); pg = ctx.new_page(); cdp = ctx.new_cdp_session(pg); pre = []; reqs = []
    cdp.send('Network.enable')
    cdp.on('Network.requestWillBeSent', lambda e: (pre.append(e['request']['url']) if e.get('type') == 'Preflight' else None, reqs.append(e['request']['url']) if e.get('type') != 'Preflight' else None))
    pg.goto(LIVE + '#/'); ready(pg); pg.wait_for_timeout(2500)
    pre.clear(); reqs.clear()
    r = pg.evaluate("async () => { const c = await (await import('./pub/kernel.js')).supa(); const r = await c.from('public_issues').select('slug').limit(1); return { n: (r.data || []).length, err: r.error ? String(r.error.message || r.error) : null }; }")
    pg.wait_for_timeout(1000)
    mine = [u for u in reqs if '/rest/v1/public_issues' in u and 'select=slug' in u]
    ok(r['err'] is None and r['n'] == 1, f'live read returns a row, no error ({r})')
    ok(len(mine) == 1 and 'apikey=' in mine[0], 'the read carries apikey= in its address')
    ok(not [u for u in pre if 'select=slug' in u], f'no preflight sent for it (preflights seen meanwhile: {len(pre)})')
    ctx.close(); br.close()
print(f'{sum(res)}/{len(res)} passed'); sys.exit(0 if all(res) else 1)
