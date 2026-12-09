// staff8/letter_stages.js · Testimony (R-430 spec section 6): what each stage of a letter's page shows. Nothing here writes: letter.js
// answers the buttons (data-act). Every stage is drawn two ways: for the person who holds the step (one filled button), and for everyone
// else (where it stands, in one line). A done stage looked back at is read-only.
import { S, advocate, owners, POSITIONS } from '../staff6/data.js';
import { roomName, codesOf, billRoute } from '../staff6/model.js';
import { handTime } from '../staff6/steps.js';
import { cmteWords, first } from '../staff7/steps.js';
import { draftFor, http } from '../staff7/bill_words.js';
import { formAnswers, goingIds, goingNames, pdfUrl } from '../staff7/do_file.js';
import { holdFor, checkId } from '../staff7/do_check.js';
import { esc, btn, ic, dayTime, stateMark, stateOf, person, section, kv, billText, quiet, nowOf, toneOf, posWords, approvesOf } from './parts.js';
import { noLetterWords } from './calendar_model.js';   // the bill page's own words for a bill with no testimony planned

export const STAGES = ['The notice', 'Write', 'Approval', 'File', 'Filed'];
const DOCS = 'https://docs.google.com/';
const HST = { timeZone: 'Pacific/Honolulu' };
export const cap = s => String(s).replace(/^./, c => c.toUpperCase());
/** "and", never "&", in a committee's name (spec section 1) */
export const cmte = code => cmteWords(code).replace(/\s*&\s*/g, ' and ');
export const nameOf = (id, me) => (id && me && id === me.id ? 'you' : first(advocate(id)));
export const noOnly = b => billText(b).split(' · ').pop();
export const nameOnly = b => billText(b).replace(/ · [^·]*$/, '');
/** letterHref(bill, hearing) -> the address of a hearing's letter page */
export const letterHref = (b, h) => `#/letter/${encodeURIComponent(b.id)}/${encodeURIComponent(h.id)}`;
const at = t => dayTime(t).replace(/,? (\d{1,2}:\d{2})/, ' at $1');   // "today at 8:47 AM", "Wed at 2:00 PM"
const longDay = t => new Date(t).toLocaleString('en-US', { ...HST, weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const h2 = text => `<h2 class="lt-h" id="ltH">${esc(text)}</h2>`;
const sub = html => (html ? `<p class="lt-sub">${html}</p>` : '');
const err = '<p class="lt-err" id="ltErr" role="alert" hidden></p>';
// the stage's action: its one filled button and its one line, in a foot that stays in view (letter.css .lt-foot), as staff7's does
const foot = (acts, line = '') => `<div class="lt-foot">${acts}${line ? `<p class="lt-fnote">${line}</p>` : ''}${err}</div>`;
/** approves(m) -> who approves this letter, said one way before and after it is sent: "Nate approves it (Jaylen or Jess can stand in)".
 *  The words are the rule's (parts.js approvesOf: staff7's approverLine, the stand-ins named after the deadline too), so this page and
 *  Team never decide who approves, nor say it two ways. */
export const approves = m => approvesOf({ draft: m.d, hearing: m.h }, { me: m.me }).words;

// ---- where it stands, for everyone who does not hold the step: "With Kris or Nate for approval · needed by today 11:00 AM" ----
export function standsWords(m) {
  const { st, bs } = m, w = bs?.whose || { words: 'someone' }, c = m.clockOf, you = !!w.you, N = cap(w.words);
  if (m.heldAtFile && m.hold) return m.hold.line;   // held (parts.js heldOf): never "<name> files it" (R-431 F1)
  if (bs?.nobody) return 'No owner yet';
  const late = c?.late && c.until != null ? `late, still accepted until ${dayTime(c.until)}` : '';
  // the team's own time gone (nowOf): "needed now", "due now", as the due box beside it says "Approve now" (R-431 F7)
  const t = c?.at != null ? dayTime(c.at) : '', now = nowOf(c), tail = (word, alt) => (late ? ` · ${late}` : now ? ` · ${word === 'by' ? 'due' : word.replace(/ by$/, '')} now` : t ? ` · ${word} ${t}` : alt || '');
  switch (st.base) {
    case 'not-started': return `${N} ${you ? 'have' : 'has'} not started it${tail('send for approval by')}`;
    case 'writing': return `${N} ${you ? 'are' : 'is'} writing${tail('due')}`;
    case 'sent-back': return `Sent back to ${w.words}${tail('due')}`;
    case 'approval': return `${approves(m)}${tail('needed by')}`;
    case 'second': return `With ${w.words} for a second look${tail('needed by')}`;
    case 'ready': return `${N} ${you ? 'file' : 'files'} it${tail('by')}`;
    case 'missed': return `${N} ${you ? 'are' : 'is'} asked whether it was filed`;
    default: return '';
  }
}
// a letter that is not planned (m.planned false: a bill we only monitor, or with no position, with no letter sent) is nobody's: the bill
// page's own words, in the bill page's quiet line, instead of whose it is and a time (R-431 fix round, WALKL-1)
const stands = m => (m.planned === false ? quiet(noLetterWords(m.b), { icon: 'file-text' }) : `<p class="lt-stands">${stateMark(m.heldAtFile && m.hold ? 'held' : m.st.key, { label: standsWords(m) })}</p>`);
// a bill nobody leads: Team's Give to for this one bill (#/team/give/<bill id>, R-431), in this app
const giveHref = b => `#/team/give/${encodeURIComponent(b.id)}`;
const noOwner = m => (m.bs?.nobody && m.planned !== false ? `<p class="lt-fnote">Nobody leads ${esc(noOnly(m.b))} yet. <a href="${esc(giveHref(m.b))}">Give it to someone</a></p>` : '');

// ---- why the step is this person's ----
function why(m) {
  const { step: s, b, d, me } = m; if (!s || !m.held) return '';
  const no = noOnly(b), W = m.writer ? first(m.writer) : 'The writer';
  if (s.kind === 'approve') return d?.submitted_by === me.id ? 'An admin may approve a letter he or she sent.' : me.is_admin || me.can_approve ? 'It is yours to approve.' : 'As a reviewer you can stand in for the approvers close to the deadline.';
  if (s.kind === 'second') return 'A first letter on a bill gets a second look; you are a reviewer.';
  // taken back: it is with me because I took it back, not because I sent it (R-431 re-score P6). The time when this tab saw it (letter.js
  // mem.took); else the letter itself says so (a letter I sent that is back in writing with no note to change it: Take it back after a
  // reload, or Undo on the send's toast), with no time
  const tookBack = m.took != null || (s.kind === 'write' && d?.submitted_by === me.id && d?.status === 'draft' && !m.st?.sentBack);
  if (tookBack && ['write', 'resubmit'].includes(s.kind)) return `You took it back${m.took != null ? ` ${dayTime(m.took)}` : ''}.${s.kind === 'write' ? ' Change it, then send it for approval again.' : ''}`;
  if (s.orphan) return `Nobody leads ${no} yet, so it came to you.`;
  if (owners(b).some(a => a.id === me.id)) return `It came to you because you lead ${no}.`;
  if (d?.submitted_by === me.id) return 'It came to you because you sent this letter for approval.';
  return `It came to you because you help on ${no}.`;
}

// ---- the letter itself: one row that opens its Google Doc ----
function startedFrom(d) {
  if (!d.from_draft_id) return 'Started from HIPHI’s template';
  const src = Object.values(S.drafts || {}).flat().find(x => x.id === d.from_draft_id);
  return src ? `Started from HIPHI’s ${cmte(src.committee)} testimony` : 'Started from HIPHI’s earlier testimony';
}
const docOK = d => !!d && String(d.doc_url || '').startsWith(DOCS);
function docRow(m, { words = '' } = {}) {
  const { d, h } = m, name = `Testimony to ${cmte(h.committee)}`;
  const line = !d ? 'The letter is not made yet.' : !docOK(d) ? 'The letter’s link is missing.' : words || `${startedFrom(d)} · a Google Doc`;
  return `<div class="lt-doc">${ic('file-text')}<div class="lt-doc-m"><b>${esc(name)}</b><span>${esc(line)}</span></div>${docOK(d) ? btn({ label: 'Open the letter', kind: 'quiet', act: 'open-doc', newTab: true }) : ''}</div>`;
}
// a held letter argues the old position (its note says which), so it is never said to argue the new one
const posLine = m => `<p class="lt-pos">HIPHI’s position on ${esc(noOnly(m.b))} is <b>${esc(posName(m.b))}</b>.${m.hold ? '' : ' The letter argues that.'}</p>`;
const posName = b => (POSITIONS.find(p => p[0] === b.position) || [])[1] || 'not set yet';
function points(m) {
  const tp = (m.b.talking_points || []).filter(Boolean); if (!tp.length) return '';
  return section('Talking points', `<ul class="lt-tp">${tp.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`, { count: tp.length, fold: true, level: 3 });
}
const note = (title, html, tone = 'gold') => `<div class="lt-note ${tone}">${ic(tone === 'gold' ? 'corner-up-left' : tone === 'hold' ? 'triangle-alert' : 'check')}<div><b>${esc(title)}</b>${html}</div></div>`;
const backNote = m => (m.st.sentBack && m.d?.review_note ? note('Sent back with a note', `<p>${esc(m.d.review_note)}</p>`) : '');
const staleNote = m => (m.st.stale ? `<div class="lt-note hold">${ic('triangle-alert')}<div><b>The bill has changed since this letter was written</b><p>${m.b.current_version ? `It is now ${esc(m.b.current_version)}. ` : ''}Check that the letter still fits before it goes further.</p></div></div>` : '');
/** approvedLines(draft, me) -> ["Nate approved it Sun 11:00 PM.", "Jess gave it the second look today 3:00 AM."]: who approved a letter and
 *  when, and only when there was one, who gave it the second look and when. The letter page and Check your testimony both say it with
 *  this, so one approval has one time (R-431 F4). */
export function approvedLines(d, me) {
  if (!d) return [];
  const out = [];
  if (d.approved_by) out.push(`${cap(nameOf(d.approved_by, me))} approved it${d.approved_at ? ` ${dayTime(d.approved_at)}` : ''}.`);
  if (d.second_approved_by) out.push(`${cap(nameOf(d.second_approved_by, me))} gave it the second look${d.second_approved_at ? ` ${dayTime(d.second_approved_at)}` : ''}.`);
  return out;
}
const wroteLine = (m) => { const d = m.d, w = m.writer; return w && d?.submitted_at ? `${cap(nameOf(w.id, m.me))} wrote it and sent it for approval ${dayTime(d.submitted_at)}.` : ''; };

// ---- 1 The notice ----
function notice(m, o) {
  const { b, h, me } = m, code = codesOf(h.committee).join('/'), room = roomName(h.room), due = m.due, now = Date.now();
  const mineToStart = !o.looking && m.held && m.st.base === 'not-started';
  const others = (S.hearings || []).filter(x => x.committee === h.committee && x.scheduled_at === h.scheduled_at && x.bill_id !== b.id && x.status !== 'cancelled')
    .map(x => ({ x, ob: (S.bills || []).find(y => y.id === x.bill_id) })).filter(r => r.ob && r.ob.tracked !== false);
  const also = others.length ? `<ul class="lt-also">${others.slice(0, 6).map(({ x, ob }) => {
    const st = ob.position && ob.position !== 'monitor' ? stateOf(draftFor(x, ob), ob, x) : null;
    return `<li><a href="${esc(letterHref(ob, x))}">${esc(nameOnly(ob))}</a> <span class="bn-no">· ${esc(noOnly(ob))}</span>${st ? ` ${stateMark(st.key, { small: true })}` : ''}</li>`; }).join('')}${others.length > 6 ? `<li class="mut">and ${others.length - 6} more</li>` : ''}</ul>` : 'No other bill we track.';
  const times = due != null && !m.past && m.planned !== false ? [['Send for approval by', handTime(due, 12)], ['Approval by', handTime(due, 4)], ['File by', handTime(due, 2)]]
    .map(([l, t]) => `<span class="lt-time${t <= now ? ' gone' : ''}">${esc(l)} <b>${esc(dayTime(t))}</b></span>`).join('') : '';
  const lead = owners(b).filter(a => a.is_active !== false);
  const whose = m.planned === false ? '' : m.held && m.step && ['write', 'resubmit', 'file', 'missed'].includes(m.step.kind) ? `Yours. ${esc(why(m))}`
    : lead.length ? `${lead.map(a => person(a, { small: true })).join(' ')} <span>${lead.some(a => a.id === me.id) ? `You lead ${esc(noOnly(b))}, so you write its testimony.` : `${esc(lead.map(first).join(' and '))} ${lead.length > 1 ? 'lead' : 'leads'} ${esc(noOnly(b))} and ${lead.length > 1 ? 'write' : 'writes'} its testimony.`}</span>`
    : `No owner yet. <a href="${esc(giveHref(b))}">Give it to someone</a>`;
  const rows = [
    ['Committee', `<b>${esc(cmte(h.committee))}</b> (${esc(code)})`],
    ['Hearing', `${esc(longDay(h.scheduled_at))}${room ? `, ${esc(room)}` : ''}`],
    ['The Capitol’s deadline', due != null ? `<b>${esc(cap(dayTime(due)))}</b>${h.testimony_deadline ? '' : ' · a day before the hearing'}${!m.past && due <= now ? ' · late testimony is still accepted until the hearing starts' : ''}` : ''],
    ['Our own times', times ? `<span class="lt-times">${times}</span>` : ''],
    ['Notice', `${h.notice_posted_at ? `Posted ${esc(dayTime(h.notice_posted_at))}` : 'From the Legislature’s calendar'}${http(h.notice_url) ? ` · <a href="${esc(h.notice_url)}" target="_blank" rel="noopener">Read the hearing notice${ic('external-link', 'out')}</a>` : ''}`],
    ['Also on this agenda', also],
    ['Whose it is', whose],
  ];
  let end = '';
  if (mineToStart) end = foot(`<div class="acts">${btn({ label: 'Start writing', kind: 'filled', act: 'start', icon: 'pen-line' })}</div>`, 'Makes the letter’s Google Doc from HIPHI’s template. You write it there.');
  else if (!o.looking && (m.st.base === 'not-started' || m.planned === false)) end = stands(m) + noOwner(m, o.ctx);
  return `${h2('A hearing was set.')}${sub('Everything below came from the Legislature. Nothing to type.')}<div class="lt-card">${kv(rows)}</div>${end}`;
}

// ---- 2 Write ----
function write(m, o) {
  const { d, me } = m;
  if (o.looking) return `${h2('Written.')}${sub(esc(wroteLine(m)))}${docRow(m)}${points(m)}`;
  if (!m.held) {
    const justBack = o.mem.did?.key === m.key && o.mem.did.kind === 'back';
    return `${h2(justBack ? `Sent back to ${m.writer ? first(m.writer) : 'the writer'}.` : m.st.sentBack ? 'Sent back to be changed.' : 'Being written.')}${stands(m)}${noOwner(m, o.ctx)}${staleNote(m)}${backNote(m)}${docRow(m)}${points(m)}`;
  }
  const rs = m.st.sentBack, ok = docOK(d);
  const fnote = !ok ? 'The letter’s link is missing, so it cannot be sent yet.' : `${approves(m)}.`;
  return `${h2(rs ? 'Change it, then resubmit.' : 'Write it in the Google Doc.')}${sub(esc(why(m)))}${staleNote(m)}${backNote(m)}
    ${docRow(m)}${posLine(m)}${points(m)}
    ${foot(`<div class="acts">${btn({ label: rs ? 'Resubmit' : 'Send for approval', kind: 'filled', act: 'send', icon: 'send', disabled: !ok })}</div>`, esc(fnote))}`;
}

// ---- 3 Approval ----
// ---- a held letter (R-431 F1, X1, X6): HIPHI's position changed after it was approved (or sent for approval), so it is not filed until it is
// checked (parts.js heldOf, staff7/do_check.js holdFor). Every viewer reads the same File stage: heldOf's one line naming who checks it ("Filing
// is held until James checks it.") as its heading, and what changed; never "ready to file" or "<name> files it". Only the holder of the step Check your testimony (staff7's
// checkSteps: whoever checks it) gets its button.
function holdNote(m) {
  const x = m.hold?.hold; if (!x) return '';
  return note(`HIPHI’s position changed after this letter was ${x.waiting ? 'sent for approval' : 'approved'}`, `<p>${esc(`${x.waiting ? 'Sent for approval' : 'Approved'} when HIPHI’s position was ${posWords(x.from)}. It is now ${posWords(x.to)}.`)}</p>`, 'hold');
}
function heldPane(m, o) {
  const { b, h, d, me } = m, ck = checkId(b, h), mine = !!o.ctx?.steps?.().some(s => s.kind === 'check' && s.id === ck);
  return `${h2(m.hold?.line || 'Filing is held.')}${sub(esc(approvedLines(d, me).join(' ')))}${holdNote(m)}${docRow(m, { words: 'The approved letter · a Google Doc' })}`   // heldOf's line is the heading: said once
    + (mine ? foot(`<div class="acts">${btn({ label: 'Check your testimony', kind: 'filled', href: '#/do/' + encodeURIComponent(ck) })}</div>`) : '');
}

function approval(m, o) {
  const { d, me } = m, W = m.writer ? first(m.writer) : 'The writer', second = m.st.base === 'second';
  if (o.looking) return `${h2('Approved.')}${sub(esc(approvedLines(d, me).join(' ')))}${docRow(m)}`;
  const sent = d?.submitted_at ? `${cap(nameOf(m.writer?.id, me))} wrote ${m.writer?.id === me.id ? 'it' : 'this'} and sent it for approval ${dayTime(d.submitted_at)}.` : '';
  const facts = [sent, second ? approvedLines(d, me)[0] || '' : ''].filter(Boolean).join(' ');
  if (m.held && m.step.kind !== 'stale' ? ['approve', 'second'].includes(m.step.kind) : m.held) {
    return `${h2(second ? 'Give it a second look.' : 'Read it, then approve it or send it back.')}${sub(esc([facts, why(m)].filter(Boolean).join(' ')))}${staleNote(m)}${holdNote(m)}
      ${docRow(m, { words: 'Read it in its Google Doc, then come back here.' })}${posLine(m)}${points(m)}
      <div class="lt-back" id="ltBack" hidden><label for="ltNote">What should change?</label><textarea id="ltNote" rows="4" aria-describedby="ltNoteErr" aria-required="true" placeholder="Say what to change. A note is required to send it back."></textarea>
        <p class="lt-err" id="ltNoteErr" hidden>${ic('circle-alert')}<span>Write what should change, so ${esc(W)} knows.</span></p></div>
      ${foot(`<div class="acts" id="ltActsA">${btn({ label: 'Approve', kind: 'filled', act: 'approve', icon: 'check' })}${btn({ label: 'Send back', kind: 'quiet', act: 'back-open' })}</div>
      <div class="acts" id="ltActsB" hidden>${btn({ label: 'Send back with this note', kind: 'filled', act: 'back-send' })}${btn({ label: 'Cancel', kind: 'quiet', act: 'back-cancel' })}</div>`, esc(second ? `${W} files it once it has its second look.` : `${W} files it once it is approved.`))}`;
  }
  const iWrote = d?.submitted_by === me.id, iApproved = d?.approved_by === me.id;
  const head = iApproved && second ? 'Approved. A second look comes next.' : iWrote ? 'Waiting for approval.' : second ? 'Waiting for a second look.' : 'Waiting for approval.';
  const take = iWrote && d.status === 'review' ? `<div class="acts">${btn({ label: 'Take it back', kind: 'quiet', act: 'take-back', icon: 'undo-2' })}</div><p class="lt-fnote">You can change it and send it again. The approver is not told.</p>${err}` : '';
  return `${h2(head)}${stands(m)}${sub(esc(facts))}${staleNote(m)}${holdNote(m)}${docRow(m)}${take}`;
}

// ---- 4 File ----
function chooser(m) {
  const ids = goingIds(m.h), meGo = ids.includes(m.me.id), v = meGo ? (m.how === 'zoom' ? 'zoom' : 'person') : 'written';
  const opt = (k, label) => `<button type="button" role="radio" aria-checked="${v === k}" data-act="how" data-how="${k}">${esc(label)}</button>`;
  const others = ids.filter(i => i !== m.me.id);
  return `<div class="lt-seg" role="radiogroup" aria-label="How you will testify">${opt('written', 'Written only')}${opt('person', 'In person')}${opt('zoom', 'On Zoom')}</div>`
    + (others.length ? `<p class="lt-fnote">${esc(goingNames(others))} ${others.length > 1 ? 'are' : 'is'} going to the hearing.</p>` : '');
}
function file(m, o) {
  const { d, b, h, me } = m, W = m.writer ? first(m.writer) : 'The writer';
  if (m.st.base === 'missed') return missed(m, o);
  if (o.looking) return `${h2('Filed on the Capitol’s site.')}${sub(esc(d?.filed_by ? `${cap(nameOf(d.filed_by, me))} filed it${d.filed_at ? ` ${at(d.filed_at)}` : ''}.` : 'It is on record as filed.'))}${docRow(m)}`;
  if (m.heldAtFile) return heldPane(m, o);   // before whose step it is: held is the same for every viewer (R-431 X1)
  const approved = approvedLines(d, me).join(' ');
  if (!m.held) {
    const mineApproval = d?.approved_by === me.id || d?.second_approved_by === me.id, filer = m.bs?.whose?.words || W;
    return `${h2(mineApproval ? `Approved. It goes to ${filer === 'you' ? 'you' : filer} to file.` : 'Approved and ready to file.')}${stands(m)}${noOwner(m, o.ctx)}${sub(esc(approved))}${staleNote(m)}${docRow(m, { words: 'The approved letter · a Google Doc' })}`;
  }
  if (holdFor(b, d)) return heldPane(m, o);   // the data changed under the page: still never offered to file
  const ans = formAnswers({ bill: b, hearing: h, draft: d }), pos = String(ans[0]?.value || '').replace(/^Choose: /, ''), copies = ans.filter(a => a.copy);
  const code = codesOf(h.committee).join('/');
  const rows = [
    ['Save the letter as a PDF', 'From the approved Google Doc. The Capitol’s form takes a file.', `${pdfUrl(d?.doc_url) || docOK(d) ? btn({ label: 'Download the PDF', kind: 'quiet', act: 'pdf', icon: 'download' }) : ''}${docOK(d) ? btn({ label: 'Open the letter', kind: 'link', act: 'open-doc' }) : ''}`],
    ['Open the Capitol’s testimony page', `Sign in with your own Capitol account, press Submit Testimony and pick the ${esc(code)} hearing.`, btn({ label: 'Open capitol.hawaii.gov', kind: 'quiet', act: 'capitol', newTab: true })],   // the one exit to the Capitol (spec 6.4): only here, never again in the foot
    ['Choose the position and how you will testify', `On their form the position is <b>${esc(pos)}</b>. And how you will testify:`, chooser({ ...m, how: o.mem.how[h.id] })
      + `<dl class="lt-copy">${copies.map(a => `<div><dt>${esc(a.label)}</dt><dd><span>${esc(a.value)}</span>${btn({ label: 'Copy', kind: 'link', act: 'copy', attrs: `data-copy="${esc(a.value)}" aria-label="Copy ${esc(a.label.toLowerCase())}: ${esc(a.value)}"` })}</dd></div>`).join('')}</dl>`],
  ];
  // spec 6.4 (R-431 fix round, WALKL-5, replacing R-430 fix round 2's L1 trade): the Capitol's page is opened once, from row 2, and the
  // foot holds one button, "I filed it", always the filled one; coral only when the deadline is within hours
  const fill = toneOf(m.clockOf) === 'hot' ? 'hot' : 'filled';   // within hours, or the team's own time gone (R-431 F7); amber late stays green
  return `${h2('File it on the Capitol’s site.')}${sub(`Testimony goes in on capitol.hawaii.gov, not here. Three steps, then come back and say it went.${approved ? ` ${esc(approved)}` : ''}`)}${staleNote(m)}
    <ol class="lt-steps">${rows.map(([t, s, a], i) => `<li${i === 2 ? ' class="wide"' : ''}><b aria-hidden="true">${i + 1}</b><div class="lt-step-m"><h3>${esc(t)}</h3><p>${s}</p></div><div class="lt-step-a">${a}</div></li>`).join('')}</ol>
    ${foot(`<div class="acts lt-file-acts">${btn({ label: 'I filed it', kind: fill, act: 'file', icon: 'check', big: true })}</div>`,
      'Press it once the letter is in on the Capitol’s site. It is recorded on the bill for the team, with Undo for 10 seconds.')}`;
}
function missed(m, o) {
  const { d, me } = m, ok = d?.status === 'approved', said = !!d && !!S.v6NoFile?.has(String(d.id));
  const started = `The hearing started ${dayTime(m.h.scheduled_at)}.`;
  if (said) return `${h2('Not filed.')}${sub(esc(`${started} It is recorded that this letter was not filed. The bill’s timeline says so.`))}${d ? docRow(m) : ''}<div class="acts">${btn({ label: 'Open the bill', kind: 'quiet', href: billRoute(m.b) })}</div>`;
  if (!(m.held && m.step?.kind === 'missed')) return `${h2('The hearing started with nothing filed.')}${stands(m)}${sub(esc(`${started} ${d ? approvedLines(d, me).join(' ') : 'Nothing says a letter was made for it.'}`))}${d ? docRow(m) : ''}`;
  const lead = !d ? 'Nothing says a letter was made for this hearing.' : ok ? 'The letter was approved. Nothing says it was filed.' : 'The letter was never approved, so it cannot be marked filed here.';
  return `${h2('Did we file?')}${sub(esc(`${started} ${lead} ${approvedLines(d, me).join(' ')}`))}${d ? docRow(m) : ''}
    ${d ? foot(`<div class="acts">${ok ? btn({ label: 'Yes, filed', kind: 'filled', act: 'yes-filed', icon: 'check' }) : ''}${btn({ label: 'No, it was not filed', kind: ok ? 'quiet' : 'filled', act: 'not-filed' })}</div>`,
      'It is noted on the bill for the team, and nobody is blamed. No cannot be changed afterwards.') : `<div class="acts">${btn({ label: 'Open the bill', kind: 'quiet', href: billRoute(m.b) })}</div>${err}`}`;
}

// ---- 5 Filed ----
function filed(m, o) {
  const { d, h, b, me } = m, t = d?.filed_at ? new Date(d.filed_at).getTime() : null, start = new Date(h.scheduled_at).getTime(), room = roomName(h.room);
  const who = d?.filed_by ? `Filed by ${nameOf(d.filed_by, me)}${t ? `, ${at(t)}` : ''}.` : `It is on record as filed${t ? `, ${at(t)}` : ''}.`;
  const lateWords = t == null ? '' : t >= start ? `It was recorded after the hearing started (${dayTime(start)}).` : m.due != null && t > m.due ? `It went in after the Capitol’s deadline (${dayTime(m.due)}), as late testimony.` : '';
  const mineLetter = d && [d.filed_by, d.submitted_by].includes(me.id);
  const next = m.past ? `The hearing was ${dayTime(start)}.` : `${mineLetter ? `${noOnly(b)} is off your list until the hearing` : 'Nothing more is needed on this letter before the hearing'}, ${dayTime(start)}${room ? ` in ${room}` : ''}.`;
  return `<div class="lt-filed"><div class="lt-tick" aria-hidden="true">${ic('check')}</div>${h2('Filed.')}<p class="lt-sub">${esc(who)} ${esc(next)}</p>${lateWords ? `<p class="lt-stands">${stateMark('late', { label: lateWords })}</p>` : ''}
    <p class="lt-sub">${esc(approvedLines(d, me).join(' '))}</p>
    <div class="acts">${btn({ label: 'Open the bill', kind: 'quiet', href: billRoute(b) })}${docOK(d) ? btn({ label: 'Open the letter', kind: 'link', act: 'open-doc' }) : ''}${http(d?.filed_url) ? `<a class="btn link" href="${esc(d.filed_url)}" target="_blank" rel="noopener"><span>See it on the Capitol’s site</span>${ic('external-link', 'out')}</a>` : ''}</div></div>`;
}

const PANES = [notice, write, approval, file, filed];
/** stageHtml(m, view, { ctx, mem, looking }) -> the open stage's html. looking: a done stage looked back at (read-only). */
export function stageHtml(m, view, o) {
  const back = o.looking ? `<p class="lt-looking">${ic('history')}<span>Looking back at a finished stage.</span> ${btn({ label: `Back to ${STAGES[m.st.stage]}`, kind: 'link', act: 'look-now' })}</p>` : '';
  return back + PANES[view](m, o);
}
