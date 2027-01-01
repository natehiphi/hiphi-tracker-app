// Next Up 2: what is fetched only when somebody asks for it: a bill's history, all its hearings, a bill that is not on our list, notes on a legislator. Each question answers at
// once with what is known (null: on its way), and draws the page again when the answer is in.
import { S, DB, DEMO, SESSION_YEAR, capitolUrl } from '../staff6/data.js';
import * as M from './m.js';
import { ymd } from './time.js';
import { codesOf } from '../staff6/model.js';
const box = new Map();
// A question that gets no answer at all in this time counts as not read: the page says so, and asks again when it is opened later. Without it a page waited for ever, without a word (R-451).
const LONGEST = 20e3; export const inTime = p => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('no answer in 20 seconds')), LONGEST); })]).finally(() => clearTimeout(t)); };
/** ask(key, fn): the answer, or null while it is on its way, or undefined when it could not be read */
export function ask(key, fn) {
  const x = box.get(key); if (x) return x.v; const y = { v: null }; box.set(key, y);
  inTime(Promise.resolve().then(fn)).then(v => { y.v = v ?? undefined; }, e => { console.warn(key, e?.message || e); y.v = undefined; setTimeout(() => box.delete(key), 30e3); }).then(() => M.refresh('fetched')); return null;
}
export const forgetAll = part => [...box.keys()].forEach(k => { if (!part || k.startsWith(part)) box.delete(k); });
/** the bill's history: [when, who, what], newest first */
export const history = b => { const l = ask(`log:${b.id}`, () => DB.timeline(b.id)); return l && l.map(e => ({ at: M.toT(e.occurred_at), who: e.advocate_id ? M.nameOfId(e.advocate_id) : '', text: String(e.title || '').replace(/\s*&\s*/g, ' and ') })); };
// The two ways the Capitol writes that a decision was put off, with the committee and the day.
const PUT = /committees?(?:\(s\))? on\s+([A-Z][A-Z/, ]*?)\s+(?:has |have )?(?:recommend(?:\(s\)|s)?[^.]*?that the measure be deferred|deferred (?:the measure|decision[- ]?making))\s+until\s+(\d\d)-(\d\d)-(\d\d)/i;
/** whether the bill's history says that this hearing's committee put its decision off to this hearing's day (R-440). Nothing is guessed: the line must name both. Read only where it can be so: a hearing for decision, or a committee that has sat on the bill before */
export function putOff(n, h) {
  const b = M.bill(n); if (!b || !(h.decision || M.pastHearings(n).some(p => !p.cancelled && p.by.some(c => h.by.includes(c))))) return false;
  return (history(b) || []).some(e => { const m = PUT.exec(e.text); return !!m && `20${m[4]}-${m[2]}-${m[3]}` === ymd(h.at) && codesOf(m[1].trim()).some(c => h.by.includes(c)); });
}
/** what is said of it, wherever the hearing stands */
export const PUT_OFF = 'The decision was put off to this day';
/** a bill the team does not follow, by its number: its row from the Capitol, or undefined when there is none */
export const outside = n => { const m = String(n).match(/^([A-Z]+) (\d+)(?: of (\d+))?$/); return m ? ask(`bill:${n}`, async () => { const r = await DB.untrackedBill(m[1] + m[2], m[3] ? +m[3] : undefined); return r || undefined; }) : undefined; };
/** what is typed, cut into the words that bills which are not ours are asked for by; find.js looks at the answers with the same ones */
export const wordsIn = q => String(q).toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter(w => w.length > 1);
/** the practice copy looks through titles and summaries, as the live search does: by number first, then by every word */
export const searchPractice = q => { const words = wordsIn(q), num = words.join(''); if (!num) return []; const at = b => b.bill_number.toLowerCase() === num ? 0 : b.bill_number.toLowerCase().includes(num) ? 1 : 2;
  return (S.snapshot?.index || []).filter(b => at(b) < 2 || words.every(w => `${b.title || ''} ${b.description || ''}`.toLowerCase().includes(w))).sort((x, y) => at(x) - at(y)).slice(0, 40); };
/** the live search among bills that are not ours, this session's only: from January last year's have the same numbers. The words are matched as staff6/data.js searchUntracked matches them. */
export async function searchLive(q) {
  const words = wordsIn(q), num = words.join(''); if (!num) return [];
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
