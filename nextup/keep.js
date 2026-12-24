// Next Up: what is kept outside the database.
//   mine   this person's own small things on this device: what they set aside today, which email was opened, words typed and not sent yet
//   store  the practice copy's own store, for what the database cannot hold yet (can.js): a letter's words, who began a job, a day a chair named.
//          It lives beside the practice copy's other changes, in this tab, and is empty on the real tracker.
import { S, DEMO, savePractice } from '../staff6/data.js';
const K = 'nextup_practice', read = (s, k) => { try { return JSON.parse(s.getItem(k) || 'null'); } catch { return null; } }, write = (s, k, v) => { try { s.setItem(k, JSON.stringify(v)); } catch { /* a full or blocked store: kept for this visit only */ } };
const EMPTY = { words: {}, read: {}, note: {}, begun: {}, given: {}, early: {}, promised: {}, nudged: {}, alerts: {}, wrote: {}, stands: {}, sorted: {}, added: {}, removed: {}, queue: {}, plans: {} };
export const store = Object.assign(JSON.parse(JSON.stringify(EMPTY)), DEMO ? read(sessionStorage, K) : null);
// A bill put on the list in practice is kept whole, as it is now: the snapshot does not have it.
export const saveStore = () => { if (!DEMO) return; Object.keys(store.added).forEach(id => { const b = (S.bills || []).find(x => x.id === id); if (b) store.added[id] = b; }); write(sessionStorage, K, store); savePractice(); };
const box = () => DEMO ? sessionStorage : localStorage, key = () => `nextup:${S.me?.id || 'nobody'}`;
let who = null, own = null;
export const mine = () => { if (who !== key()) { who = key(); own = Object.assign({ put: [], day: '', mailed: {}, typed: {} }, read(box(), who)); } return own; };
/** signing out on purpose: no words of this person's stay on the computer, only the ids of what they took over for a teammate. (A sign-in that ran out keeps it: the same person comes back to it.) */
export const unsent = () => Object.values(mine().typed || {}).some(v => String(v || '').trim()), forgetMine = () => { const cover = mine().cover; try { box().removeItem(key()); } catch { /* nothing was kept */ } if (cover && Object.keys(cover).length) write(box(), key(), { cover }); who = own = null; };
export const saveMine = () => write(box(), key(), mine());
// Words typed and not sent: kept through a reload and a lost sign-in, and let go once they are sent.
export const typed = (k, v) => { const t = mine().typed; if (v === undefined) return t[k] || ''; if (v) t[k] = v; else delete t[k]; saveMine(); return v; };
// My Plan (R-443): one row a pick, shaped like the table it will have (plan_picks). A pick that is taken out keeps its row and its number, with the time in removed_at.
//   read()             the ideas, the goals, the one thing done every time, and every row of the person who is here
//   save(row, change)  writes only what changed, and gives back the row as it now stands. A row that is not there yet is made: the same idea in the same month is one row,
//                      whichever device made it
// Today only the practice copy has plans. The real tracker's are these two calls against the database (staff6/data.js), once Nate has said yes to the tables.
const one = (a, b) => a.id === b.id || !!a.idea_id && a.idea_id === b.idea_id && a.month === b.month;
let missed = 0; const sample = () => import(missed ? `./plan-sample.js?again=${missed}` : './plan-sample.js').catch(e => { missed++; throw e; });      // a browser remembers a file it could not get, so Try again asks by another address
export const plans = {
  read: async () => ({ ...(await sample()).PLAN, rows: (store.plans[S.me.id] || []).map(r => ({ ...r })) }),
  save: async (row, change) => { const l = store.plans[S.me.id] ||= [], at = new Date().toISOString(); let r = l.find(x => one(x, row)); if (!r) l.push(r = { ...row, created_at: at }); Object.assign(r, change, { updated_at: at }); saveStore(); return { ...r }; },
};
