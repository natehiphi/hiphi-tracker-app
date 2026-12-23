// Next Up: what is kept outside the database.
//   mine   this person's own small things on this device: what they set aside today, which email was opened, words typed and not sent yet
//   store  the practice copy's own store, for what the database cannot hold yet (can.js): a letter's words, who began a job, a day a chair named.
//          It lives beside the practice copy's other changes, in this tab, and is empty on the real tracker.
import { S, DEMO, savePractice } from '../staff6/data.js';
const K = 'nextup_practice', read = (s, k) => { try { return JSON.parse(s.getItem(k) || 'null'); } catch { return null; } }, write = (s, k, v) => { try { s.setItem(k, JSON.stringify(v)); } catch { /* a full or blocked store: kept for this visit only */ } };
const EMPTY = { words: {}, read: {}, note: {}, begun: {}, given: {}, early: {}, promised: {}, nudged: {}, alerts: {}, wrote: {}, stands: {}, sorted: {}, added: {}, removed: {}, queue: {} };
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
