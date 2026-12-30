// Next Up 2 on the real tracker: a testimony's words (R-438; backend sql/07_letter_versions.sql, letter-text). They live in its Google Doc and are written there. Here they are read, when a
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
const entry = id => box.get(id) || box.set(id, { v: null, at: 0, drawn: 0, failed: false, flight: null, seen: null, base: null, changed: false, comments: [], stamp: '', older: false, saw: null, asked: false, anew: false, unsaid: false, due: 0 }).get(id);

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
  const e = entry(d.id); if (e.flight) return e.flight; if (e.v && e.stamp !== stamp(d)) e.older = true; e.stamp = stamp(d);      // older: read before it was sent, or approved
  return e.flight = (async () => {
    try {
      const [v, c] = await Promise.all([ask(d.id), remarks(d.id).catch(() => e.comments)]);
      if (!e.seen) e.base = await earlier(d.id, v.id).catch(() => null);
      Object.assign(e, { v, comments: c, failed: false, older: false });
    } catch (x) { console.warn('letter-text:', x?.message || x); e.failed = true; }
    e.at = Date.now(); e.flight = null; refresh('fetched');
  })();
}
const told = new Set();
function remember(id, vid) {
  const was = S.me?.prefs?.letters_read || {}; if (was[id] === vid || told.has(`${id}:${vid}`)) return; told.add(`${id}:${vid}`);
  DB.patchPrefs({ letters_read: { ...was, [id]: vid } }).catch(x => console.warn('letters_read:', x?.message || x));
}
// Its words stand on the screen already (kit.js marks the paper), in the panel only, or anywhere.
const onScreen = (id, where = '') => typeof document !== 'undefined' && [...document.querySelectorAll(`${where} [data-paper]`)].some(p => p.dataset.paper === String(id) && p.getClientRects().length);
/** For drawing a testimony: what is known now. Asks when there is nothing yet, when its status changed, or when it is come back to after a few minutes. */
export function read(d) {
  const e = entry(d.id), now = Date.now(), back = now - e.drawn > KEEP; e.drawn = now; if (!onScreen(d.id)) e.asked = e.anew = true;      // opened anew: whoever opens it reads what is there now
  if (!e.flight && (!e.at || e.stamp !== stamp(d) || back && now - e.at > KEEP)) load(d);
  if (e.v) { if (e.seen && differs(e.seen.paragraphs, e.v.paragraphs)) { e.base = e.seen; e.changed = !e.anew; e.unsaid = !e.asked; } if (!e.flight) e.asked = e.anew = false; e.seen = e.v; remember(d.id, e.v.id); }
  return e;
}
/** For a page that says a testimony is approved without drawing its words: they are read, and again after a few minutes, so that it can say when they changed since. It does not count as this person having seen them. The panel can lie over such a page with the words themselves: they are not swapped under whoever reads them there, and looked at once it is closed. */
const inPanel = id => onScreen(id, '#leaf:not([hidden])');
export function glance(d) {
  const e = entry(d.id); clearTimeout(e.due); if (e.flight || e.at && e.stamp === stamp(d) && Date.now() - e.at <= KEEP) return;
  if (inPanel(d.id)) wake(d.id); else load(d);
}
function wake(id) { const e = entry(id); clearTimeout(e.due); e.due = setTimeout(() => inPanel(id) ? wake(id) : refresh('clock'), 5e3); }
/** what has been read already, without asking */
export const peek = id => box.get(id) || null;
/** Before an approval: the words are read once more. 'unseen': this person was never shown any. 'changed': not the ones shown. 'unread': they cannot be read (the approval goes on, and says so). null: the same. */
export let checking = false;                  // a save that takes long says what it is waiting for (app.js)
export async function check(d) {
  const e = entry(d.id), was = e.seen;
  if (e.unsaid) { e.unsaid = false; return 'changed'; }      // others were put in their place while this person had them open, and nothing said so where they were reading
  if (!was && e.failed && Date.now() - e.at < 60e3) return 'unread';
  checking = true; try { await load(d); } finally { checking = false; } if (e.failed) { e.saw = was; return 'unread'; } e.saw = null;      // saw: approved without the last look, so these are the words it was given for
  if (!was) return 'unseen'; if (differs(was.paragraphs, e.v.paragraphs)) { e.asked = true; return 'changed'; }      // asked: the new ones are announced
  e.changed = false; return null;             // what changed under them has now been approved
}
/** Approved, and waiting for a second look or to be filed: is the Doc still what was approved? When it is not, "Show changes" compares with the approved copy. No copy yet of the last approval, or one kept without words: nothing is claimed. drawn: the words at hand stand on the screen under it. */
const oks = new Map(), waits = p => p.startsWith('Suggested changes are waiting');
/** Are these other words? The same Doc always gives the same text, so any difference is a change: also a picture that came or went, and a Doc that was emptied. Only the line that says suggestions are waiting does not count: a suggestion is not in the testimony yet. */
const plain = l => l.filter(p => !waits(p)).join('\n'), differs = (was, now) => plain(was) !== plain(now);
export function sinceApproval(d, drawn) {
  const e = entry(d.id), when = d.second_approved_at || d.approved_at, k = `${d.id}|${when}`; let x = oks.get(k);
  if (!x || !x.body && x.at && Date.now() - x.at > 30e3) {
    oks.set(k, x = { id: null, body: null, at: 0 });
    (async () => {
      try { const r = (got(await late(S.supa.from('letter_versions').select('id,body,taken_at').eq('draft_id', d.id).eq('step', 'approve').order('id', { ascending: false }).limit(1))) || [])[0]; if (r && Date.parse(r.taken_at) >= Date.parse(when)) Object.assign(x, { id: r.id, body: r.body }); }      // the copy is taken just after the approval: an older one is of the approval before
      catch (y) { console.warn('letter_versions:', y?.message || y); }
      x.at = Date.now(); refresh('fetched');
    })();
  }
  if (!e.v || e.older && !drawn) return false; const n = e.v.paragraphs, was = lines(x.body);
  if (e.saw && (d.second_approved_by || d.approved_by) === S.me?.id && differs(e.saw.paragraphs, n)) { e.base = e.saw; return true; }      // the copy was taken after a late change this person was never shown
  if (!x.body || x.body === UNREAD || !differs(was, n)) return false;
  e.base = { id: x.id, paragraphs: [...was.filter(p => !waits(p)), ...n.filter(waits)] }; return true;
}
/** a remark beside a paragraph (or about the whole, para null), with the words it was about. True: saved. */
export async function comment(id, para, body) {
  const v = box.get(id)?.seen, quote = para == null ? null : v?.paragraphs[para];
  const row = { draft_id: id, version_id: v?.id ?? null, paragraph: quote == null ? null : para, quote: quote == null ? null : quote.slice(0, 4000), body: body.slice(0, 2000) };
  try { got(await late(S.supa.from('letter_comments').insert(row))); } catch (x) { console.warn('letter_comments:', x?.message || x); return false; }
  const e = box.get(id); if (e) e.comments = await remarks(id).catch(() => e.comments);
  return true;
}
/** the words testimony went in with: the copy taken when it was marked filed, else when it was last approved; never an older one. The copy of the filing can come a little after it, so it is asked for a few times. state: getting, ok, none, failed */
export function filed(d) {
  const id = d.id, key = `${id}|${d.filed_at || ''}`, since = (r, t) => r && r.body && r.body !== UNREAD && !(Date.parse(r.taken_at) < Date.parse(t)) ? r : null;
  let x = past.get(key); if (x && !(x.at && Date.now() - x.at > 30e3 && (x.state === 'failed' || x.step !== 'file' && x.tries < 5))) return x;
  if (!x) past.set(key, x = { state: 'getting', paragraphs: null, step: '', at: 0, tries: 0 }); else if (x.state === 'failed') x.state = 'getting'; x.at = 0; x.tries++;
  (async () => {
    try {
      const l = got(await late(S.supa.from('letter_versions').select('id,step,body,taken_at').eq('draft_id', id).in('step', ['file', 'approve']).order('id', { ascending: false }).limit(10))) || [], last = s => l.find(y => y.step === s);
      const r = since(last('file'), d.filed_at) || since(last('approve'), d.second_approved_at || d.approved_at); x.paragraphs = r ? lines(r.body) : null; x.step = r?.step || ''; x.state = r ? 'ok' : 'none';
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
  if (d) { e.asked = true; load(d); e.failed = false; refresh('fetched'); }
});
