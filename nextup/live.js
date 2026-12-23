// Next Up: the once-a-minute look. staff6's own look (DB.pollChanges) brings letters and to-dos; this adds the other things a teammate changes while the page is open:
// who leads what, messages, what a chair was asked. Everything else (hearings, stages) comes with a whole load, after a longer time or when the window comes back.
import { S, DB, DEMO, allRows } from '../staff6/data.js';
let last = Date.now(), whole = Date.now(), at = new Date().toISOString(), going = false;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const looked = () => last;
/** look(draw, busy): reads what is new; draw() when anything is. busy() true: somebody is typing or saving, so a whole load waits. */
export async function look(draw, busy, back) {
  if (DEMO || !S.session || going || document.visibilityState !== 'visible') return; going = true;
  try {
    const age = Date.now() - whole; if ((age > 15 * 6e4 || (back && age > 5 * 6e4)) && !busy()) { await DB.loadAll(); await DB.chairAsks().catch(() => {}); whole = last = Date.now(); at = new Date().toISOString(); draw(); return; }
    const since = at, next = new Date(Date.now() - 5e3).toISOString(); let changed = await DB.pollChanges();
    const [lead, say, asks] = await Promise.all([allRows(o => S.supa.from('bill_assignments').select('bill_id,advocate_id,is_lead', o).order('bill_id').order('advocate_id')), S.supa.from('bill_messages').select('*').gt('created_at', since).order('created_at'), S.supa.from('legislator_notes').select('id,legislator_id,bill_id,advocate_id,body,answer,committee,created_at').not('answer', 'is', null).gt('created_at', since)]);
    if (!lead.error) { const m = {}; (lead.data || []).forEach(r => (m[r.bill_id] = m[r.bill_id] || []).push(r.advocate_id)); const key = o => Object.keys(o).filter(k => o[k].length).sort().map(k => [k, [...o[k]].sort()]); if (!same(key(m), key(S.assignments || {}))) { S.assignments = m; changed = true; } }
    if (!say.error) for (const r of say.data || []) { const l = S.messages[r.bill_id] = S.messages[r.bill_id] || []; if (!l.some(x => x.id === r.id)) { l.push(r); changed = true; } }
    if (!asks.error) for (const r of asks.data || []) if (!(S.chairAsks || []).some(x => x.id === r.id)) { (S.chairAsks = S.chairAsks || []).push(r); changed = true; }
    at = next; last = Date.now(); if (changed) draw(); else draw('clock');
  } catch (e) { console.warn('look:', e?.message || e); } finally { going = false; }
}
