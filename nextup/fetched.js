// Next Up: what is fetched only when somebody asks for it: a bill's history, all its hearings, a bill that is not on our list, notes on a legislator. Each question answers at
// once with what is known (null: on its way), and draws the page again when the answer is in.
import { S, DB, DEMO, SESSION_YEAR, capitolUrl } from '../staff6/data.js';
import * as M from './m.js';
const box = new Map();
/** ask(key, fn): the answer, or null while it is on its way, or undefined when it could not be read */
export function ask(key, fn) {
  const x = box.get(key); if (x) return x.v; const y = { v: null }; box.set(key, y);
  Promise.resolve().then(fn).then(v => { y.v = v ?? undefined; }, e => { console.warn(key, e?.message || e); y.v = undefined; setTimeout(() => box.delete(key), 30e3); }).then(() => M.refresh('fetched')); return null;
}
export const forgetAll = part => [...box.keys()].forEach(k => { if (!part || k.startsWith(part)) box.delete(k); });
/** the bill's history: [when, who, what], newest first */
export const history = b => { const l = ask(`log:${b.id}`, () => DB.timeline(b.id)); return l && l.map(e => ({ at: M.toT(e.occurred_at), who: e.advocate_id ? M.nameOfId(e.advocate_id) : '', text: String(e.title || '').replace(/\s*&\s*/g, ' and ') })); };
/** a bill the team does not follow, by its number: its row from the Capitol, or undefined when there is none */
export const outside = n => { const m = String(n).match(/^([A-Z]+) (\d+)(?: of (\d+))?$/); return m ? ask(`bill:${n}`, async () => { const r = await DB.untrackedBill(m[1] + m[2], m[3] ? +m[3] : undefined); return r || undefined; }) : undefined; };
/** the practice copy looks through titles and summaries, as the live search does: by number first, then by every word */
export const searchPractice = q => { const words = String(q).toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter(w => w.length > 1), num = words.join(''); if (!num) return []; const at = b => b.bill_number.toLowerCase() === num ? 0 : b.bill_number.toLowerCase().includes(num) ? 1 : 2;
  return (S.snapshot?.index || []).filter(b => at(b) < 2 || words.every(w => `${b.title || ''} ${b.description || ''}`.toLowerCase().includes(w))).sort((x, y) => at(x) - at(y)).slice(0, 40); };
/** the live search among bills that are not ours, this session's only: from January last year's have the same numbers. The words are matched as staff6/data.js searchUntracked matches them. */
export async function searchLive(q) {
  const words = String(q).toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter(w => w.length > 1), num = words.join(''); if (!num) return [];
  const from = () => S.supa.from('bills').select('id,bill_number,session_year,title,description,stage,last_action,last_action_date').eq('tracked', false).eq('session_year', +SESSION_YEAR), exact = /^[a-z]{1,3}\d{1,4}$/.test(num);
  const [a, b] = await Promise.all([exact ? from().eq('bill_number', num.toUpperCase()) : { data: [] }, from().or(`bill_number.ilike.*${num}*${words.length ? `,and(${words.map(w => `or(title.ilike.*${w}*,description.ilike.*${w}*)`).join(',')})` : ''}`).order('last_action_date', { ascending: false, nullsFirst: false }).limit(15)]);
  if (a.error || b.error) throw a.error || b.error; const seen = new Set((a.data || []).map(r => r.id)); return [...(a.data || []), ...(b.data || []).filter(r => !seen.has(r.id))].filter(r => +r.session_year === +SESSION_YEAR);
}
/** which session it is of, and whether it still moves: numbers alone say neither. The practice copy knows only the year. */
export const yearSay = r => `${r.session_year || SESSION_YEAR}${!r.stage ? '' : /^(dead|vetoed)$/.test(r.stage) ? ', stopped' : /^(enacted|law)$/.test(r.stage) ? ', it is law' : ', alive'}`;
/** every talk with one legislator, and every talk about one bill: read once each, then part of M's notes */
export const legTalks = id => ask(`leg:${id}`, async () => { const row = (S.legislators || []).find(l => String(l.id) === String(id)); return row ? DB.legNotes(row.id) : []; });
export const billTalks = b => ask(`talks:${b.id}`, async () => { const l = await DB.conversations({ billId: b.id }).catch(() => []); const rows = Array.isArray(l) ? l : []; rows.forEach(r => { if (r && r.id && r.legislator_id && !DEMO) { S.chairAsks = S.chairAsks || []; if (!S.chairAsks.some(x => x.id === r.id)) S.chairAsks.push(r); } }); return rows; });
export const readUrl = raw => { const u = capitolUrl(raw); return /^https:/.test(u) ? u : ''; };
