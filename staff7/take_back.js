// R-413 B4: "Take it back" on the waiting page of testimony I sent. PRACTICE COPY ONLY: nothing live changes until Nate says yes.
// The real database's `withdraw` has no time limit (checked 28 Nov), so this is the same take-back the 10-second Undo runs
// (undoSend), pressed later. Only for a first approval still waiting (status review); a second look keeps the first approval on the draft.
import { S, DEMO } from '../staff6/data.js';
import { stepsFor } from './steps.js';
import { esc, btn, toast } from './parts.js';
import { undoSend } from './do_write.js';

// '' unless the practice copy, a testimony of mine waiting on its first approval
export function takeBackHTML(w, me) {
  if (!DEMO || !w || w.kind !== 'letter' || !w.d || !w.b || w.d.status !== 'review') return '';
  if (!me || !w.d.submitted_by || w.d.submitted_by !== me.id) return '';
  return `<p class="lead mid">${btn('Take it back', { kind: 'quiet', id: 'takeBack', attrs: `data-bill="${esc(w.b.id)}" data-draft="${esc(w.d.id)}" data-hearing="${esc(w.h?.id || '')}"` })}</p>`
    + '<p class="hint">You can change it and send it again. The approver is not told.</p>';
}

export function bindTakeBack() {
  const b = document.getElementById('takeBack'); if (!b || !DEMO) return;
  let busy = false;
  b.addEventListener('click', async () => {
    if (busy) return; busy = true; b.disabled = true;
    const billId = b.dataset.bill, draftId = b.dataset.draft, hearingId = b.dataset.hearing;
    const d = (S.drafts[billId] || []).find(x => String(x.id) === draftId);
    try { await undoSend({ billId: d ? d.bill_id ?? billId : billId, draftId: d ? d.id : draftId, noteWas: d?.review_note || null }); }
    catch (e) { busy = false; b.disabled = false; toast((e && e.message) || 'It could not be taken back.'); return; }
    toast('Taken back.');
    // the step that is mine again; Home if it cannot be found
    let to = '#/';
    try { const st = stepsFor(S.me).find(s => String(s.bill?.id) === String(billId) && String(s.hearing?.id ?? '') === hearingId); if (st) to = '#/do/' + encodeURIComponent(st.id); } catch { /* Home */ }
    location.hash = to;
  });
}
