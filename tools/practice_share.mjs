// The practice weeks' shared record (R-440), for agents who play the team together: what one person sends is what the next one finds.
// It serves this folder and keeps the records, on this computer only (127.0.0.1). No database, nothing sent anywhere. The published site has no such thing.
//   node tools/practice_share.mjs [port] [folder for the records]
//   POST /practice/NAME/new {"week":"2026-02-09","stop":0}     begins a record. A name that is taken is refused.
//   POST /practice/NAME/stop {"stop":1}                        everybody's page moves on
//   GET  /practice/NAME?since=N                                the record, from step N on
// A record is one file, a line for each thing somebody did: who, when on the practice clock, at which stop, and what changed. The same step sent twice (the page never got the answer) is kept once.
// Why something was refused or cut off is a line in NAME.log, beside the record.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const PORT = +(process.argv[2] || 8860), ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), DIR = path.resolve(process.argv[3] || path.join(os.tmpdir(), 'practice-records')); fs.mkdirSync(DIR, { recursive: true });
const TYPE = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2' }, file = n => path.join(DIR, `${n}.jsonl`), recs = new Map();
const load = n => { if (recs.has(n)) return recs.get(n); if (!fs.existsSync(file(n))) return null; const r = { steps: [] }; fs.readFileSync(file(n), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).forEach(l => l.changes ? r.steps.push(l) : Object.assign(r, l)); recs.set(n, r); return r; };
const note = (n, row) => fs.appendFileSync(file(n), JSON.stringify(row) + '\n'), why = (n, line) => fs.appendFileSync(path.join(DIR, `${n}.log`), `${new Date().toISOString()} ${line}\n`), body = q => new Promise((ok, no) => { let s = ''; q.setEncoding('utf8'); q.on('data', d => { s += d; if (s.length > 2e7) q.destroy(new Error('too big')); }); q.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { no(e); } }); q.on('error', no); });
const srv = http.createServer(async (q, a) => {
  const u = new URL(q.url, 'http://x'), give = (code, x) => { if (m && code >= 400) why(m[1], `${q.method} ${u.pathname} ${code} ${x.error}`); a.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); a.end(JSON.stringify(x)); }, m = /^\/practice\/([\w-]{1,40})(?:\/(new|stop))?$/.exec(u.pathname);
  try {
    if (m) { const [, n, what] = m; let r = load(n);
      if (q.method === 'POST' && what === 'new') { const b = await body(q); if (r) return give(409, { error: 'taken' }); if (!/^2026-\d\d-\d\d$/.test(b.week)) return give(400, { error: 'week' }); r = { week: b.week, stop: +b.stop || 0, since: Date.now(), steps: [] }; recs.set(n, r); note(n, { week: r.week, stop: r.stop, since: r.since }); return give(200, { ok: 1 }); }
      if (!r) return give(404, { error: 'no such record' });
      if (q.method === 'POST') { const b = await body(q); if (what === 'stop') { if (!Number.isInteger(b.stop) || b.stop <= r.stop) return give(400, { error: 'a record only moves on' }); Object.assign(r, { stop: b.stop, since: Date.now() }); note(n, { stop: r.stop, since: r.since }); return give(200, { ok: 1 }); }
        if (b.stop > r.stop || !Array.isArray(b.changes)) return give(400, { error: 'step' }); const had = b.id && r.steps.find(s => s.id === b.id); if (had) return give(200, { n: had.n });
        const s = { n: r.steps.length + 1, id: b.id, stop: b.stop, who: b.who, at: b.at, from: b.from, changes: b.changes }; r.steps.push(s); note(n, s); return give(200, { n: s.n }); }
      return give(200, { week: r.week, stop: r.stop, since: r.since, steps: r.steps.filter(s => s.n > +(u.searchParams.get('since') || 0)) }); }
    const f = path.normalize(path.join(ROOT, decodeURIComponent(u.pathname))); if (!f.startsWith(ROOT + path.sep) || /(^|\/)\.git/.test(u.pathname) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { a.writeHead(404); return a.end('not here'); }
    a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(a);
  } catch (e) { give(500, { error: String(e.message || e) }); }
});
srv.listen({ port: PORT, host: '127.0.0.1', backlog: 256 }, () => console.log(`http://127.0.0.1:${PORT}/nextup-weeks.html?shared=NAME&as=KR   records in ${DIR}`));
