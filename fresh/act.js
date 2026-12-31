// The fresh design (R-451): doing something, and taking it back. Everything goes through Next Up 2's own practice actions (nextup2/act.js), which work on the sample bills in this tab and nowhere else.
import { M } from './facts.js';
import * as A from '../nextup2/act.js';
import * as say from './say.js';

const own = []; let busy = false;
/** the newest thing done here that can still be taken back: on one bill, or at all */
export const last = n => own.filter(e => M.canUndo(e) && (!n || e.bill === n)).at(-1) || null;
/** what was finished on each bill, as it was said: bill -> "SB 3025 filed" */
export const finished = () => new Map(own.filter(e => M.canUndo(e)).map(e => [e.bill, e.say]));
/** run one action. Answers { e } with what was said, or { sorry } with why nothing was changed */
export async function run(f) {
  if (busy) return {}; busy = true;
  try { const e = await M.hold(f); if (!e) return {}; if (e.back && !e.quiet) own.push(e); M.commit(e); return { e }; }
  catch (x) { M.refresh('own'); if (!x.plain) console.error(x); return { sorry: x.plain ? x.message : 'That did not work. Nothing was changed.' }; }
  finally { busy = false; }
}
export async function undo(e = last()) {
  if (busy || !e || !M.canUndo(e)) return {}; busy = true;
  try { await M.hold(e.back); M.forget(e); own.splice(own.indexOf(e), 1); M.commit(null); return { bill: e.bill }; }
  catch (x) { M.refresh('own'); if (!x.plain) console.error(x); return { sorry: x.plain ? x.message : 'That did not work. Nothing was changed.' }; }
  finally { busy = false; }
}
export const approve = j => run(() => A.finish(j.id)), filed = approve, asked = approve;
export const sendBack = (j, text) => run(() => A.askChange(j.id, null, text));
export const position = (n, p) => run(() => A.position(n, p));
export const assign = (j, who) => run(() => A.assign(j.id, who));
export const start = j => run(() => A.make(j.id));
/** the words as they are now, then on to whoever approves them. Taking it back brings it to the writer again, with the words as they left them */
export const send = (j, paras) => run(async () => { if (JSON.stringify(paras) !== JSON.stringify(M.letter(j) || [])) await A.letter(j.id, paras); return A.finish(j.id); });
