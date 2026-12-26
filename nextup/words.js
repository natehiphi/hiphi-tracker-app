// Next Up on the real tracker: a testimony's words (R-438; backend sql/07_letter_versions.sql, letter-text). They live in its Google Doc and are written there. Here they are read, when a
// testimony is drawn on screen, or a bill's page says that it is approved (glance), and never before, kept for this visit, and compared with what this person saw last (advocates.prefs.letters_read). Remarks sit beside a paragraph
// (letter_comments). The practice copy has its own sample words (m.js, keep.js) and asks for nothing here.
import { S, DB, DEMO, SUPABASE_URL, SUPABASE_KEY } from '../staff6/data.js';
import { can } from './can.js';
import { refresh } from './m.js';

export const on = () => can.words && !DEMO;
export const UNREAD = '[not shown: open the Doc]';
const KEEP = 3 * 60e3, WAIT = 12e3, box = new Map(), past = new Map();
const late = q => AbortSignal.timeout ? q.abortSignal(AbortSignal.timeout(WAIT)) : q, got = r => { if (r.error) throw r.error; return r.data; };
const text = v => v.paragraphs.join('\n'), lines = body => body ? String(body).split('\n') : [], stamp = d => [d.status, d.review_note || '', d.submitted_at || ''].join('|');
// seen: the words last drawn for this person. base: what "Show changes" compares with.
const entry = id => box.get(id) || box.set(id, { v: null, at: 0, drawn: 0, failed: false, flight: null, seen: null, base: null, changed: false, comments: [], stamp: '' }).get(id);

async function ask(id) {
  const { data } = await S.supa.auth.getSession();
  const r = await fetch(`${SUPABASE_URL}/functions/v1/letter-text`, { method: 'POST', signal: AbortSignal.timeout(WAIT), headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY, authorization: `Bearer ${data.session?.access_token}` }, body: JSON.stringify({ draft_id: id }) });
  const a = await r.json(), v = a?.version;
  if (!r.ok || !a.ok || !Array.isArray(v?.paragraphs)) throw new Error(a?.error || `letter-text ${r.status}`);
  return { id: v.id, paragraphs: v.paragraphs.map(String) };
}
const remarks = async id => got(await late(S.supa.from('letter_comments').select('id,paragraph,quote,body,advocate_id,created_at').eq('draft_id', id).order('id'))) || [];
/** the copy this person saw on an earlier visit, to show what has changed since. One that was kept without words is no use. */
async function earlier(id, vid) {
  const last = S.me?.prefs?.letters_read?.[id]; if (!last || last === vid) return null;
  const r = got(await late(S.supa.from('letter_versions').select('id,body').eq('id', last).maybeSingle()));
  return r && r.body !== UNREAD ? { id: r.id, paragraphs: lines(r.body) } : null;
}
function load(d) {
  const e = entry(d.id); if (e.flight) return e.flight; e.stamp = stamp(d);
  return e.flight = (async () => {
    try {
      const [v, c] = await Promise.all([ask(d.id), remarks(d.id).catch(() => e.comments)]);
      if (!e.seen) e.base = await earlier(d.id, v.id).catch(() => null);
      Object.assign(e, { v, comments: c, failed: false });
    } catch (x) { console.warn('letter-text:', x?.message || x); e.failed = true; }
    e.at = Date.now(); e.flight = null; refresh('fetched');
  })();
}
const told = new Set();
function remember(id, vid) {
  const was = S.me?.prefs?.letters_read || {}; if (was[id] === vid || told.has(`${id}:${vid}`)) return; told.add(`${id}:${vid}`);
  DB.patchPrefs({ letters_read: { ...was, [id]: vid } }).catch(x => console.warn('letters_read:', x?.message || x));
}
/** For drawing a testimony: what is known now. Asks when there is nothing yet, when its status changed, or when it is come back to after a few minutes. */
export function read(d) {
  const e = entry(d.id), now = Date.now(), back = now - e.drawn > KEEP; e.drawn = now;
  if (!e.flight && (!e.at || e.stamp !== stamp(d) || back && now - e.at > KEEP)) load(d);
  if (e.v) { if (e.seen && text(e.seen) !== text(e.v)) { e.base = e.seen; e.changed = true; } e.seen = e.v; remember(d.id, e.v.id); }
  return e;
}
/** For a page that says a testimony is approved without drawing its words: they are read once, so that it can say when they changed since. It does not count as this person having seen them. */
export const glance = d => { const e = entry(d.id); if (!e.at && !e.flight) load(d); };
/** what has been read already, without asking */
export const peek = id => box.get(id) || null;
/** Before an approval: the words are read once more. 'unseen': this person was never shown any. 'changed': not the ones shown. 'unread': they cannot be read (the approval goes on, and says so). null: the same. */
export let checking = false;                  // a save that takes long says what it is waiting for (app.js)
export async function check(d) {
  const e = entry(d.id), was = e.seen;
  if (!was && e.failed && Date.now() - e.at < 60e3) return 'unread';
  checking = true; try { await load(d); } finally { checking = false; } if (e.failed) return 'unread';
  if (!was) return 'unseen'; if (text(was) !== text(e.v)) return 'changed';
  e.changed = false; return null;             // what changed under them has now been approved
}
/** Approved, and waiting for a second look or to be filed: is the Doc still what was approved? When it is not, "Show changes" compares with the approved copy. No copy yet of the last approval, one kept without words, or a part that cannot be shown: nothing is claimed. */
const oks = new Map();
export function sinceApproval(d) {
  const e = entry(d.id), when = d.second_approved_at || d.approved_at, k = `${d.id}|${when}`; let x = oks.get(k);
  if (!x || !x.body && x.at && Date.now() - x.at > 30e3) {
    oks.set(k, x = { id: null, body: null, at: 0 });
    (async () => {
      try { const r = (got(await late(S.supa.from('letter_versions').select('id,body,taken_at').eq('draft_id', d.id).eq('step', 'approve').order('id', { ascending: false }).limit(1))) || [])[0]; if (r && Date.parse(r.taken_at) >= Date.parse(when)) Object.assign(x, { id: r.id, body: r.body }); }      // the copy is taken just after the approval: an older one is of the approval before
      catch (y) { console.warn('letter_versions:', y?.message || y); }
      x.at = Date.now(); refresh('fetched');
    })();
  }
  if (!x.body || !e.v || x.body.includes(UNREAD) || text(e.v).includes(UNREAD) || x.body === text(e.v)) return false;
  e.base = { id: x.id, paragraphs: lines(x.body) }; return true;
}
/** a remark beside a paragraph (or about the whole, para null), with the words it was about. True: saved. */
export async function comment(id, para, body) {
  const v = box.get(id)?.seen, quote = para == null ? null : v?.paragraphs[para];
  const row = { draft_id: id, version_id: v?.id ?? null, paragraph: quote == null ? null : para, quote: quote == null ? null : quote.slice(0, 4000), body: body.slice(0, 2000) };
  try { got(await late(S.supa.from('letter_comments').insert(row))); } catch (x) { console.warn('letter_comments:', x?.message || x); return false; }
  const e = box.get(id); if (e) e.comments = await remarks(id).catch(() => e.comments);
  return true;
}
/** the words testimony went in with: the copy taken when it was marked filed, else when it was approved. state: getting, ok, none, failed */
export function filed(id) {
  let x = past.get(id); if (x && !(x.state === 'failed' && Date.now() - x.at > 30e3)) return x;
  past.set(id, x = { state: 'getting', paragraphs: null, step: '', at: 0 });
  (async () => {
    try {
      const l = (got(await late(S.supa.from('letter_versions').select('id,step,body').eq('draft_id', id).in('step', ['file', 'approve']).order('id', { ascending: false }).limit(10))) || []).filter(r => r.body && r.body !== UNREAD);
      const r = l.find(y => y.step === 'file') || l[0]; x.paragraphs = r ? lines(r.body) : null; x.step = r?.step || ''; x.state = r ? 'ok' : 'none';
    } catch (e) { console.warn('letter_versions:', e?.message || e); x.state = 'failed'; }
    x.at = Date.now(); refresh('fetched');
  })();
  return x;
}
/** Two copies side by side, paragraph by paragraph: [{ p: pieces or null when the same, t: the words now, i: its place now, or null when it was taken out }] */
export function compare(was, now, inWords) {
  const n = was.length, m = now.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0)), out = []; let del = [], ins = [];
  for (let i = n - 1; i >= 0; i--) for (let k = m - 1; k >= 0; k--) L[i][k] = was[i] === now[k] ? L[i + 1][k + 1] + 1 : Math.max(L[i + 1][k], L[i][k + 1]);
  const flush = () => { for (let q = 0; q < Math.max(del.length, ins.length); q++) { const a = q < del.length ? was[del[q]] : null, k = q < ins.length ? ins[q] : null; out.push({ p: a == null ? [['+', now[k]]] : k == null ? [['-', a]] : inWords(a, now[k]), t: k == null ? '' : now[k], i: k }); } del = []; ins = []; };
  let i = 0, k = 0; while (i < n || k < m) { if (i < n && k < m && was[i] === now[k]) { flush(); out.push({ p: null, t: now[k], i: k }); i++; k++; } else if (k < m && (i >= n || L[i][k + 1] > L[i + 1][k])) ins.push(k++); else del.push(i++); }
  flush(); return out;
}
// "Get the latest" and "Try again", wherever the words stand.
if (typeof document !== 'undefined') document.addEventListener('click', ev => {
  const id = ev.target.closest?.('[data-words-again]')?.dataset.wordsAgain; if (!id) return; const e = entry(id), d = Object.values(S.drafts || {}).flat().find(x => String(x.id) === id);
  if (d) { load(d); e.failed = false; refresh('fetched'); }
});
