// Next Up 2: "I am away until" on the real tracker (R-440): the table team_away (migration 224 in the backend repo). away.js decides whose work goes to whom and awayui.js has the words;
// this file reads the table into the same shape the practice copy keeps in its own store (store.away), and saves each press as one write.
// One row each time somebody says that a person is away. The newest row of a person that was not taken back is what holds. "Change" is a new row that carries the start of the one before it,
// "I am back" fills ended_at, and Undo fills taken_back_at. The database lets nobody change anything else, and removes nothing.
import { S, allRows } from '../staff6/data.js';
import { store, mine, saveMine } from './keep.js';
import * as time from './time.js';

const COLS = 'id,advocate_id,since,until,takes,set_by,set_at,ended_at,taken_back_at', DAY = 864e5;
const table = () => S.supa.from('team_away');
// An answer that does not come in 15 seconds counts as lost: the page then looks up what was saved.
const soon = q => AbortSignal.timeout ? q.abortSignal(AbortSignal.timeout(15000)) : q, got = r => { if (r.error) throw r.status === 401 ? Object.assign(r.error, { status: 401 }) : r.error; return r.data; };
// Nobody is away longer than about three weeks at a time, and each "Change" is a new row: what was said four months ago answers nothing any more.
const recent = q => q.is('taken_back_at', null).gte('set_at', new Date(Date.now() - 120 * DAY).toISOString()).order('set_at').order('id');
let rows = [], turn = 0;      // rows: oldest first, none taken back. turn: counts this page's own reads and writes of one person, so that an older answer does not write over them

const starts = until => Date.parse(`${until}T00:00:00-10:00`), today = () => time.ymd(time.now()), holds = r => !!r && !r.ended_at && today() < r.until;
/** one person's rows as the record away.js reads: the newest, with the earlier ones in `before`, each with the time it ended */
function record(l) {
  const out = [];
  l.forEach((r, i) => {
    const next = l[i + 1], was = out[i - 1], begins = starts(r.until), since = Date.parse(r.since), stop = [r.ended_at, next?.set_at].filter(Boolean).map(t => Date.parse(t)).sort((a, b) => a - b)[0];
    // Replaced or ended before the day they were to be back: then that is when it ended. Later than that day, the day ended it.
    const over = stop && stop < begins ? stop : 0;
    // Who chose the name. A change of the day only leaves it with whoever chose it first.
    const same = was && !l[i - 1].ended_at && l[i - 1].since === r.since && was.to === (r.takes || '');
    out.push({ id: r.id, since, from: since, until: r.until, to: r.takes || '', by: same ? was.by : r.set_by || '', said: r.set_by || '', over, ended: r.ended_at ? Date.parse(r.ended_at) : over });
  });
  const last = out.pop(); return { ...last, before: out };
}
function shape() {
  const by = new Map(), read = mine().away || {}; rows.forEach(r => by.get(r.advocate_id)?.push(r) || by.set(r.advocate_id, [r]));
  store.away = Object.fromEntries([...by].map(([p, l]) => { const r = record(l); return [p, { ...r, saw: read[r.id] ? { [S.me.id]: true } : {}, seen: !!read[`${r.id}:back`] }]; }));
}
/** read(): everybody's, with a whole load and once a minute. -> whether anything is new. It throws when it could not be read, and what was read before stands */
export async function read() {
  const t = turn, l = got(await allRows(o => soon(recent(table().select(COLS, o))))); if (t !== turn) return false;      // something was saved meanwhile: this answer may not have it
  const news = JSON.stringify(l) !== JSON.stringify(rows); rows = l; shape(); return news;
}
/** one person's, read again just before a change: the page may have been open for a while */
async function again(p) { const l = got(await soon(recent(table().select(COLS).eq('advocate_id', p)))); turn++; rows = rows.filter(r => r.advocate_id !== p).concat(l); shape(); return l; }
const put = r => { turn++; rows = r.taken_back_at ? rows.filter(x => x.id !== r.id) : rows.some(x => x.id === r.id) ? rows.map(x => x.id === r.id ? r : x) : [...rows, r]; shape(); };
/** somebody else was first: nothing was changed, and awayui.js says so. last: how it stands now, or nothing */
const moved = last => Object.assign(new Error('changed meanwhile'), { away: { by: last?.set_by || '', on: holds(last), until: last?.until } });
// 'now' is the database's own clock: a computer whose clock is wrong would write a return before the leaving.
const mark = async (r, change, only) => { const l = got(await soon(only(table().update(change).eq('id', r.id).is('taken_back_at', null)).select(COLS))); turn++; if (l[0]) put(l[0]); return l[0] || null; };

/** They are away. shown: the row the page showed when the form was opened ('' for nobody away). -> how to take it back, or null when nothing would change */
export async function say(p, until, to, shown) {
  const last = (await again(p)).at(-1), on = holds(last); if ((on ? last.id : '') !== (shown || '')) throw moved(last);
  if (on && last.until === until && (last.takes || '') === (to || '')) return null;
  const r = got(await soon(table().insert({ id: crypto.randomUUID(), advocate_id: p, until, takes: to || null, set_by: S.me.id, ...(on ? { since: last.since } : {}) }).select(COLS)).single()); put(r);
  return async () => {
    const l = await again(p), x = l.at(-1); if (!l.some(y => y.id === r.id)) return;      // taken back already, by a press whose answer was lost
    if (x.id !== r.id || x.ended_at || !await mark(r, { taken_back_at: 'now' }, q => q.is('ended_at', null))) throw moved((await again(p)).at(-1));
  };
}
/** They are back. -> how to take it back */
export async function back(p) {
  const last = (await again(p)).at(-1); if (!holds(last)) throw moved(last);
  const r = await mark(last, { ended_at: 'now' }, q => q.is('ended_at', null)); if (!r) throw moved((await again(p)).at(-1));
  return async () => {
    const x = (await again(p)).at(-1); if (x?.id === r.id && !x.ended_at) return;
    if (x?.id !== r.id || !await mark(r, { ended_at: null }, q => q.eq('ended_at', r.ended_at))) throw moved((await again(p)).at(-1));
  };
}
/** the notice of an absence, or of a return, was read. Kept on this device: the table has no place for it */
export function told(p, home) {
  const r = store.away[p]; if (!r) return; const o = mine(), ids = new Set(Object.values(store.away).map(x => x.id)); o.away = Object.fromEntries(Object.entries(o.away || {}).filter(([k]) => ids.has(k.split(':')[0]))); o.away[home ? `${r.id}:back` : r.id] = true; saveMine(); shape();
}
