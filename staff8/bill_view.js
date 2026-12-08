// staff8/bill_view.js · owner: the Bill page builder (R-430 spec section 8). The bill page's parts, each an HTML string: the head, "Where it
// stands" (its two lines, the track and the Next box), Hearings, Our testimony, Team notes, What the public sees, Latest from the Legislature
// and the folded facts. Every fact is read through staff6's and staff7's own helpers (imported, never copied), so the bill reads here the way
// it reads on every other page. Nothing here writes: the one write on this page (a team note) is bill.js's.
import { S, capitolUrl, isLiveBill, heldFor, waitingPosition, advocate } from '../staff6/data.js';
import { hearingAhead, isDecision, roomName, titleCaseTitle, sponsorName, draftHearing, companionsOf, billByNum, billRef, billKey } from '../staff6/model.js';
import { whoseStep } from '../staff6/steps.js';
import { billExtras, memoryExtras, known, followersOf } from '../staff7/bill_data.js';
import { capitolItems, voteWords } from '../staff7/bill_history.js';
import { billTextUrl } from '../staff7/bill_more.js';
import { draftFor, leadIds, http, monD, dateY, ymdH, codesKey } from '../staff7/bill_words.js';
import { floorVotes } from '../staff7/bill_floor.js';
import { placeOf, lineOf } from '../staff7/place.js';
import { dateWords } from '../staff7/words.js';
import { VERB, billNo, billName as nameWords, first, issueOf } from '../staff7/steps.js';
import { isNoLead } from '../staff7/team_data.js';
import { nowLine, waitingLine, publicPositionLine, MONITOR_LINE } from '../staff7/public_data.js';
import { eCig } from '../staff7/issues.js';
import { esc, ic, btn, pill, posPill, stateOf, stateMark, mark, toneOf, dayTime, leftExact, avatar, section, kv, quiet } from './parts.js';
import { and, cmteFull, cmteRow, atWords, stands, track } from './bill_track.js';
import { approves } from './letter_stages.js';

const enc = encodeURIComponent;
const cap = s => String(s || '').replace(/^./, c => c.toUpperCase());
const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`;
const ms = t => new Date(t).getTime();
const day = t => dateY(ymdH(t));                     // "Thu, Mar 12" ("…, 2025" for a day outside the session's year)
const nbt = s => String(s).replace(/ ([AP]M)\b/g, '\u00a0$1');   // "10:00 AM" stays on one line
const dcell = t => { const w = monD(t), m = /^(.+), (\d{4})$/.exec(w); return `<span class="b8-d">${esc(m ? m[1] : w)}${m ? `<span class="b8-y">${m[2]}</span>` : ''}</span>`; };   // the date column: "Mar 5", or "Dec 8" over "2025"
const keep = html => html.replace(/(^|\s)([^\s<>]+-[^\s<>]+)/g, '$1<span class="nw">$2</span>');   // html: "e-cigarette" is not broken at its hyphen
const ext = (href, label) => `<a class="b8-out" href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}${ic('external-link')}</a>`;   // an inline link that leaves the app
const who = (id, ctx) => (ctx.me && id === ctx.me.id ? 'you' : first(advocate(id)));
// a bill we write letters on: any position but Monitor (and none yet)
export const writesLetters = b => !!b.position && b.position !== 'monitor';

/** ui: what the person opened on the page (the "Show all" lists) and typed (the note), kept across the frame's redraws for the visit. */
export const ui = { open: new Set(), typed: new Map() };

// A list drawn in full with the rows after `lim` hidden and one control for it (bill.js toggles it in place, nothing else moves).
// key names the list for the person's open/closed choice; what says which list a screen reader hears ("notes").
function list(b, key, items, lim, what, cls) {
  const k = `${b.id}|${key}`, open = ui.open.has(k), id = `b8-${key}`, all = `Show all ${items.length}`;
  const lis = items.map((h, i) => `<li${i >= lim ? ` data-more${open ? '' : ' hidden'}` : ''}>${h}</li>`).join('');
  const ctl = items.length > lim ? `<p class="b8-more">${btn({ label: open ? 'Show fewer' : all, kind: 'link', attrs: `data-toggle="${esc(k)}" aria-controls="${id}" aria-expanded="${open}" data-all="${esc(all)}" data-what="${esc(what)}" aria-label="${esc(open ? `Show fewer ${what}` : `${all} ${what}`)}"` })}</p>` : '';
  return `<ul class="b8-log ${cls || ''}" id="${id}">${lis}</ul>${ctl}`;
}
const boxTop = (id, title, aside = '') => `<div class="bx-top"><h2 class="sec-h" id="${id}">${esc(title)}</h2>${aside}</div>`;
const skeleton = (n, label) => `<ul class="b8-log b8-skel" aria-busy="true"><li class="vh">${esc(label)}</li>${Array.from({ length: n }, () => '<li aria-hidden="true"><span></span><span></span></li>').join('')}</ul>`;

// ---------------------------------------------------------------------------------- the head
const issueRow = b => { const id = issueOf(b).id; return id == null ? null : (S.issues || []).find(i => i.id === id) || null; };
function leadTag(b, ctx) {
  const ids = leadIds(b, issueRow(b));
  if (!ids.length) return isNoLead(b) ? `<span class="bh-tag">${ic('user')}<span>No lead yet</span></span>` : '';
  const me = ctx.me?.id, names = ids.map(id => (id === me ? 'You' : first(advocate(id)))), you = ids.includes(me);
  const words = names.length === 1 ? `${names[0]} ${you ? 'lead' : 'leads'} it` : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} lead it`;
  return `<span class="bh-tag bh-lead">${ids.slice(0, 2).map(id => avatar(id, { small: true })).join('')}<span>${esc(words)}</span></span>`;
}
export function headHTML(b, ctx) {
  const nick = String(b.nickname || '').trim(), no = billNo(b), name = nameWords(b);
  const h1 = nick ? `${keep(esc(name))} <span class="bh-no">· ${esc(no)}</span>` : esc(no);
  const lede = !nick && name && name !== no ? `<p class="bh-lede">${esc(name)}</p>` : '';   // no nickname yet: the plain description, under the number
  const title = String(b.title || '').trim(), official = title ? `<p class="bh-title">Official title: ${esc(titleCaseTitle(title))}</p>` : '';   // the Legislature's own words
  const f = followersOf(b);
  const tags = [posPill(b), b.priority === 1 ? pill('Top priority', 'plain') : '', leadTag(b, ctx),
    typeof f === 'number' && f > 0 ? `<span class="bh-tag">${ic('users')}<span>${esc(f === 1 ? '1 person follows it' : `${f.toLocaleString('en-US')} people follow it`)}</span></span>` : '',
    b.tracked === false ? `<span class="bh-tag">${ic('circle-dashed')}<span>Not tracked</span></span>` : ''].filter(Boolean).join('');
  const change = btn({ label: 'Change position or lead', kind: 'quiet', href: ctx.staff7(`#/bill/${billRef(b)}`), attrs: 'title="Opens this bill in staff7"' });
  return `<header class="bill-head"><div class="bh-text"><h1 class="page-h">${h1}</h1>${lede}${official}<div class="bh-tags">${tags}</div></div><div class="bh-acts">${change}</div></header>`;
}

// ---------------------------------------------------------------------------------- Where it stands: the two lines, the track, the Next box
const SAID = { done: 'passed', now: 'now', todo: 'to come', x: 'where it stopped' };
function trackHTML(t) {
  if (!t.length) return '';
  const at = t.findIndex(x => x.s === 'now' || x.s === 'x'), cur = t[at];
  const capt = cur ? `${cur.s === 'x' ? 'Stopped at' : 'Now'}: ${cur.label}${cur.s === 'now' && cur.sub && cur.sub !== 'Now' ? `, ${cur.sub.replace(/^./, c => c.toLowerCase())}` : ''} · stop ${at + 1} of ${t.length}` : '';
  const li = x => `<li class="tk ${x.s}"${x.title ? ` title="${esc(x.title)}"` : ''}><span class="tk-l"${x.title ? ' aria-hidden="true"' : ''}>${esc(x.label)}</span>${x.title ? `<span class="vh">${esc(x.title)}</span>` : ''}${x.sub ? `<span class="tk-s">${esc(x.sub)}</span>` : ''}<span class="vh">, ${SAID[x.s]}</span></li>`;
  return `<ol class="btrack" aria-label="The bill’s road, ${t.length} stops">${t.map(li).join('')}</ol>${capt ? `<p class="tk-cap" aria-hidden="true">${esc(capt)}</p>` : ''}`;
}

/** stepsOn(b, ctx) -> my open steps on this bill (an ask that covers several bills counts for each of them), in the order Home has them. */
export const stepsOn = (b, ctx) => ctx.steps().filter(s => s.bill?.id === b.id || (s.bills || []).some(x => x.bill?.id === b.id) || (s.members || []).some(x => x.bill?.id === b.id));
const LETTER = new Set(['write', 'resubmit', 'approve', 'second', 'file', 'missed', 'stale', 'check']);
function dueWords(s, tone) {
  const at = s.at != null ? ms(s.at) : null;
  if (tone === 'amber') { const u = s.until ?? s.at; return u != null ? `Late, still accepted until ${dayTime(u)}` : 'Late, still accepted'; }
  if (at == null) return 'When you can';
  if (at <= Date.now()) return `Past due · it was due ${dayTime(at)}`;
  return dueLeft(at);
}
/** dueLeft(at) -> "Due today 4:00 PM · 6 hr 59 min left": a step's time and the time left as Home's cards and rows say it (parts.js
 *  leftExact: exact under 12 hours and never rounded up), so this page, the issue page and Home never disagree (R-430 fix round 2, P3). */
export const dueLeft = at => `Due ${dayTime(at)} · ${leftExact(at)} left`;
// who approves a letter, named as its letter page names them (letter_stages.js approves: "Nate approves it (Jaylen or Jess can stand
// in)"), the same people in the same order: "Nate’s approval (Jaylen or Jess can stand in)", "approval from you or Kris (…)". '' if
// approves() ever says it another way, and the caller keeps its own words.
function approval(d, h, ctx) {
  const m = /^(.+?) approves? it(?: \((.+)\))?$/.exec(approves({ d, h, me: ctx.me }));
  if (!m) return '';
  const main = m[1].replace(/^(You|An admin)\b/, w => w.toLowerCase()), one = !/,| or /.test(main);   // approves() capitalises its first word
  return `${one ? `${main === 'you' ? 'your' : `${main}’s`} approval` : `approval from ${main}`}${m[2] ? ` (${m[2]})` : ''}`;
}
function whatWords(s, b) {
  const out = [];
  if (LETTER.has(s.kind) && s.hearing) {
    const h = s.hearing;
    out.push(h.status === 'cancelled' ? 'The hearing was cancelled, with no new date yet.'
      : `For the ${cmteFull(h.committee, b)} ${isDecision(h) ? 'vote' : 'hearing'} ${atWords(h.scheduled_at)}${roomName(h.room) ? ` in ${roomName(h.room)}` : ''}.`);
  } else if (s.kind === 'ask' && s.ask) {
    const a = s.ask, dl = a.st?.deadline && !a.st.deadline.missed ? a.st.deadline : null, many = (s.bills || []).length;
    out.push(`Ask ${cmteFull(a.code, b)} to ${a.decide ? 'vote on it' : 'hear it'}${dl ? ` by ${dateWords(dl.date)}` : ''}.${many > 1 ? ` One ask covers ${many} bills.` : ''}`);
  }
  return out.join(' ');
}
// No step of mine on it: who holds the letter for its next hearing, in one quiet sentence ('' when nobody needs naming)
function othersLine(b, ctx) {
  const h = hearingAhead(b); if (!h) return '';
  const d = draftFor(h, b) || null; if (!d && !writesLetters(b)) return '';
  const w = whoseStep(d, b, { viewer: ctx.me, h }), when = atWords(h.scheduled_at), words = w.words;
  if (!w.key || w.you) return '';
  if (w.key === 'filed') return `Our letter for the hearing ${when} is filed.`;
  if (w.key === 'write') return w.nobody ? `No one has the letter for the hearing ${when} yet.` : `${cap(words)} ${w.ids.length > 1 ? 'have' : 'has'} the letter for the hearing ${when}.`;
  if (w.key === 'approve') return `The letter for the hearing ${when} waits for ${approval(d, h, ctx) || `approval from ${words}`}.`;
  if (w.key === 'second') return `The letter for the hearing ${when} waits for a second look from ${words}.`;
  if (w.key === 'file') return `The letter for the hearing ${when} is ready for ${words} to file.`;
  return '';
}
function nextHTML(b, ctx) {
  const mine = stepsOn(b, ctx);
  if (!mine.length) {
    const o = othersLine(b, ctx);
    return `<div class="bnext none">${ic('circle-check')}<div class="bn-m"><p class="bn-t">Nothing to do on it now.</p>${o ? `<p class="bn-d">${esc(nbt(o))}</p>` : ''}</div></div>`;
  }
  const s = mine[0], tone = toneOf(s), what = whatWords(s, b), note = String(s.sentBack || '').trim();
  const go = btn({ label: s.verb || VERB[s.kind] || 'Open it', kind: tone === 'hot' ? 'hot' : 'filled', href: `#/do/${enc(s.id)}`, id: 'b8Next' });
  const also = mine.slice(1).map(x => `<a href="#/do/${enc(x.id)}">${esc(x.verb || VERB[x.kind] || 'Open it')}</a>`);
  return `<div class="bnext ${tone}"><div class="bn-m"><p class="kick">Next for you</p><p class="bn-t">${esc(nbt(dueWords(s, tone)))}</p>`
    + `${what ? `<p class="bn-d">${esc(nbt(what))}</p>` : ''}${note ? `<p class="bn-d bn-note">Sent back: “${esc(eCig(note))}”</p>` : ''}`
    + `${also.length ? `<p class="bn-d">Also yours on this bill: ${also.join(', ')}</p>` : ''}</div><div class="bn-a">${go}</div></div>`;
}
export function whereHTML(b, ctx) {
  const s = stands(b), also = s.also ? `<p class="bw-l2">Its companion <a href="#/bill/${esc(billRef(s.also))}">${esc(nameWords(s.also))} · ${esc(billNo(s.also))}</a> is still moving.</p>` : '';
  return `<section class="box bill-where" aria-labelledby="b8WhereH">${boxTop('b8WhereH', 'Where it stands', s.mark ? mark(s.mark, s.markWords || '') : '')}`
    + `<p class="bw-l1">${esc(s.l1)}</p>${s.l2 ? `<p class="bw-l2">${esc(s.l2)}</p>` : ''}${also}${trackHTML(track(b))}${nextHTML(b, ctx)}</section>`;
}

// ---------------------------------------------------------------------------------- Hearings: coming (with our letter's state), then past (with outcomes)
const OUTCOME = { passed: 'Passed, no changes', passed_amended: 'Passed with changes', deferred: 'Deferred', held: 'Held' };   // staff7's words for a result
const STATUS = { cancelled: 'Cancelled', moved: 'Moved', deferred: 'Deferred' };
export function hearingsHTML(b) {
  const kn = known(b), now = Date.now(), fut = h => ms(h.scheduled_at) > now, ahead = h => h.status === 'scheduled' && fut(h);
  // a cancelled or moved row for a committee with a hearing ahead the same day was replaced by it: not a hearing of its own
  const replaced = h => h.status !== 'scheduled' && kn.hearings.some(o => o !== h && ahead(o) && codesKey(o.committee) === codesKey(h.committee) && ymdH(o.scheduled_at) === ymdH(h.scheduled_at));
  const asc = (p, q) => String(p.scheduled_at).localeCompare(String(q.scheduled_at));
  const coming = kn.hearings.filter(h => fut(h) && !replaced(h)).sort(asc);
  // R-430 S8: a coming hearing has two ways in: the row opens the hearing page (the notice, Watch it live, "I'm going"), and our letter's
  // state at its right opens the letter page. A hearing the calendar does not hold (only in the Legislature's record) is not a link.
  const onCal = h => (S.hearings || []).some(x => String(x.id) === String(h.id));
  const comingRows = coming.map(h => {
    const off = h.status !== 'scheduled', d = draftFor(h, b) || null, letter = !off && (d || writesLetters(b));
    const st = letter ? stateOf(d, b, h) : null;
    const sub = off ? `${cap(STATUS[h.status] || 'Cancelled')}, no new date yet` : [cap(dayTime(h.scheduled_at)), roomName(h.room), isDecision(h) ? 'Decision making' : ''].filter(Boolean).join(' · ');
    const inner = `<span class="row-i">${ic('calendar')}</span><span class="row-m"><span class="row-t">${esc(cmteRow(h.committee, b))}</span><span class="row-s">${esc(sub)}</span></span>`;
    const main = onCal(h) ? `<a class="row b8-hl" href="#/calendar/hearing/${enc(h.id)}">${inner}</a>` : `<div class="row b8-hl">${inner}</div>`;
    const right = st ? `<a class="b8-hs" href="#/letter/${enc(b.id)}/${enc(h.id)}"><span class="vh">Our letter: </span>${stateMark(st.key, { small: true })}</a>`
      : off ? '' : `<span class="b8-hs b8-quiet">No letter</span>`;
    return `<div class="b8-hrow">${main}${right}</div>`;
  });
  // past: one result recorded against a hearing and the vote a few days later are one row, dated by the first (as staff7's bill page reads them)
  const past = kn.hearings.filter(h => !fut(h) && !replaced(h)).sort(asc), groups = [], by = new Map();
  for (const h of past) {
    const o = kn.outcomes[h.id], k = o && h.status === 'scheduled' ? `${codesKey(h.committee)}|${o.reported_at}|${o.outcome}` : h.id;
    if (by.has(k)) continue;
    const g = { h, o: h.status === 'scheduled' ? o : null }; by.set(k, g); groups.push(g);
  }
  const pastRows = groups.map(({ h, o }) => {
    const st = STATUS[h.status] || (h.status !== 'scheduled' ? cap(String(h.status).replace(/_/g, ' ')) : '');
    const did = st || (o && OUTCOME[o.outcome] ? OUTCOME[o.outcome] + (o.reported_at && ymdH(o.reported_at) !== ymdH(h.scheduled_at) && /^passed/.test(o.outcome) ? ` on ${monD(o.reported_at)}` : '') : 'No result recorded');
    const vote = !st && o && !String(h.committee || '').includes('/') ? voteWords(o.report) : '';   // a joint hearing's sentence holds more than one committee's vote: no count
    return { t: h.scheduled_at, html: `${dcell(h.scheduled_at)}<div><p class="b8-t">${esc(cmteRow(h.committee, b))}</p><p class="b8-s">${esc([did, vote].filter(Boolean).join(' · '))}</p></div>` };
  });
  const floors = floorVotes(kn.tl).map(f => ({ t: f.t, html: `${dcell(f.t)}<div><p class="b8-t">${esc(f.chamber)} floor vote</p><p class="b8-s">${esc(['Passed', f.counts].filter(Boolean).join(' · '))}</p></div>` }));
  const pastAll = [...pastRows, ...floors].sort((p, q) => String(q.t).localeCompare(String(p.t))).map(r => r.html);
  const rowsH = comingRows.length ? `<div class="b8-rows">${comingRows.join('')}</div>` : quiet('No hearing is scheduled.', { icon: 'calendar' });
  const body = !pastAll.length ? (comingRows.length ? rowsH : quiet('No hearing has been scheduled.', { icon: 'calendar' }))
    : `<h3 class="kick b8-k">Coming</h3>${rowsH}<h3 class="kick b8-k">Past</h3>${list(b, 'past', pastAll, 3, 'past hearings and votes')}`;
  return `<section class="box bill-hear" aria-labelledby="b8HearH">${boxTop('b8HearH', 'Hearings')}${body}</section>`;
}

// ---------------------------------------------------------------------------------- Our testimony: each letter, its committee, state, date and Doc
// "Open the letter" is the Google Doc's one name in staff8 (as on the letter page; R-430 WALKH-4); the committee opens the letter page.
function holderWords(d, b, h, st, ctx) {
  if (st?.base === 'filed' || d.status === 'filed') return `Filed${d.filed_at ? ` ${monD(d.filed_at)}` : ''}${d.filed_by ? ` by ${who(d.filed_by, ctx)}` : ''}`;
  const w = whoseStep(d, b, { viewer: ctx.me, h: h || null });
  if (w.role === 'write') return w.nobody ? 'No one has it yet' : st?.sentBack ? `Sent back to ${w.words}` : `With ${w.words}`;
  if (w.role === 'approve') return `Waiting for ${approval(d, h, ctx) || `approval from ${w.words}`}`;
  if (w.role === 'second') return `Waiting for a second look from ${w.words}`;
  if (w.role === 'file') return `Ready for ${w.words} to file`;
  if (w.role === 'close') return 'Not filed';
  return '';
}
export function testimonyHTML(b, ctx) {
  const ds = (S.drafts?.[b.id] || []).filter(d => d.status !== 'cancelled').map(d => ({ d, h: draftHearing(d) || null }));
  const when = x => String(x.h?.scheduled_at || x.d.filed_at || x.d.updated_at || x.d.created_at || '');
  ds.sort((p, q) => when(q).localeCompare(when(p)));
  const items = ds.map(({ d, h }) => {
    const st = stateOf(d, b, h || undefined), cm = cmteRow(d.committee || h?.committee, b) || 'A committee';
    const name = h ? `<a href="#/letter/${enc(b.id)}/${enc(h.id)}">${esc(cm)}</a>` : esc(cm);
    const line = [h ? `${h.status === 'cancelled' ? 'Hearing cancelled' : 'Hearing'} ${day(h.scheduled_at)}` : '', holderWords(d, b, h, st, ctx)].filter(Boolean).join(' · ');
    const markH = st ? stateMark(st.key, { small: true }) : stateMark('', { small: true, label: 'Hearing cancelled' });
    return `<div class="b8-lm"><p class="b8-t">${name}</p>${line ? `<p class="b8-s">${esc(line)}</p>` : ''}${http(d.doc_url) ? `<p class="b8-s">${ext(d.doc_url, 'Open the letter')}</p>` : ''}</div><div class="b8-lr">${markH}</div>`;
  });
  const empty = writesLetters(b) ? 'No testimony yet.' : b.position === 'monitor' ? 'We monitor this bill, so no testimony is planned.' : 'No testimony yet. The bill has no position.';
  return `<section class="box bill-test" aria-labelledby="b8TestH">${boxTop('b8TestH', 'Our testimony')}${items.length ? list(b, 'test', items, 4, 'letters', 'b8-lets') : quiet(empty, { icon: 'file-text' })}</section>`;
}

// ---------------------------------------------------------------------------------- Team notes: read, and add one (practice memory, the way staff7 does)
export function notesHTML(b) {
  const x = billExtras(b), typed = ui.typed.get(b.id) || '';
  const form = `<form class="b8-add" data-note><label class="vh" for="b8Note">Add a note for the team</label><input type="text" id="b8Note" name="note" maxlength="2000" autocomplete="off" placeholder="Add a note" value="${esc(typed)}">`
    + `<button class="btn quiet" type="submit" data-submit${typed.trim() ? '' : ' disabled'}><span>Add note</span></button></form>`;   // parts.js btn() is always type="button"; this one sends the form
  let body;
  if (x === 'loading') body = skeleton(3, 'Loading the team’s notes');
  else {
    const y = x === 'failed' ? memoryExtras(b) : x;   // the notes need only memory, so they show even when the Legislature's record could not load
    const msgs = y.messages.slice().sort((p, q) => String(q.created_at).localeCompare(String(p.created_at)));
    const text = t => esc(eCig(t)).replace(/\n/g, '<br>');
    const pin = y.pinned ? `<div class="b8-pin"><p class="kick">Pinned</p><p>${text(y.pinned)}</p></div>` : '';
    const items = msgs.map(m => `<div><p class="b8-nb">${text(m.body)}</p><p class="b8-s">${esc(first(advocate(m.advocate_id)))} · ${esc(monD(m.created_at))}</p></div>`);
    body = `${pin}${items.length ? list(b, 'notes', items, 3, 'notes', 'b8-notes') : pin ? '' : quiet('No notes yet.', { icon: 'message-square' })}`;
  }
  return `<section class="box bill-notes" aria-labelledby="b8NotesH">${boxTop('b8NotesH', 'Team notes', '<span class="bx-note">Only the team sees these</span>')}${body}${form}</section>`;
}

// ---------------------------------------------------------------------------------- What the public sees (read only; changed in staff7's public mode)
export function publicHTML(b, ctx) {
  const live = isLiveBill(b), pts = (Array.isArray(b.talking_points) ? b.talking_points : []).map(p => String(p?.text ?? p ?? '').trim()).filter(Boolean).length;
  const nick = String(b.nickname || '').trim(), offTitle = titleCaseTitle(String(b.title || '').trim()), sum = String(b.public_summary || '').trim();
  const card = live
    ? `<div class="b8-pub"><p class="b8-s">${esc(billNo(b))}</p><p class="b8-pn">${keep(esc(nick ? nameWords(b) : offTitle || billNo(b)))}</p>${sum && sum !== nick ? `<p>${esc(sum)}</p>` : ''}</div>`
    : `<div class="b8-pub off"><p class="b8-pn">${esc(billNo(b))}</p>${b.title ? `<p>${esc(titleCaseTitle(String(b.title).trim()))}</p>` : ''}</div>`;   // the public page shows the number and the Legislature's title
  const facts = [];
  if (live) {
    facts.push(publicPositionLine(b));
    facts.push(pts ? plural(pts, 'talking point', 'talking points') : 'No talking points');
    const until = b.public_action_until ? ` (until ${dateWords(String(b.public_action_until).slice(0, 10))})` : '';
    facts.push(String(b.public_action || '').trim() ? `The ask: “${String(b.public_action).trim()}”${until}` : 'No ask is up for this bill.');
  } else if (b.position === 'monitor') facts.push(MONITOR_LINE);
  else if (String(b.public_summary || '').trim() || pts) facts.push(`Our words are written (${[b.public_summary ? 'a summary' : '', pts ? plural(pts, 'talking point', 'talking points') : ''].filter(Boolean).join(' and ')}) but not on the public site.`);
  const pc = heldFor('bill', b.id) || waitingPosition(b.id);
  if (pc) facts.push(waitingLine(pc));
  const go = btn({ label: 'Change it in staff7’s public mode', kind: 'link', href: ctx.staff7(`#/public/${enc(billKey(b.bill_number))}`) });
  return `<section class="box bill-pub" aria-labelledby="b8PubH">${boxTop('b8PubH', 'What the public sees')}<p class="b8-now">${ic(live ? 'globe' : 'eye')}<span>${esc(nowLine(b))}</span></p>${card}`
    + `${facts.length ? `<ul class="b8-facts">${facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}<p class="b8-go">${go}</p></section>`;
}

// ---------------------------------------------------------------------------------- Latest from the Legislature: newest 5, then Show all
export function legHTML(b) {
  const x = billExtras(b), src = `<span class="bx-note">${ext(capitolUrl(b), 'The Capitol’s page')}</span>`;
  let body;
  if (x === 'loading') body = skeleton(5, 'Loading the Legislature’s record');
  else if (x === 'failed') body = `<div class="b8-fail">${quiet('We could not load the Legislature’s record.', { icon: 'triangle-alert' })}${btn({ label: 'Try again', kind: 'quiet', icon: 'rotate-ccw', attrs: 'data-retry' })}</div>`;
  else {
    const items = capitolItems(x, b).map(i => `${dcell(i.t)}<p class="b8-t b8-tn">${esc(and(eCig(i.text)))}${i.ch ? ` <span class="b8-quiet">· ${esc(i.ch)}</span>` : ''}</p>`);
    body = items.length ? list(b, 'leg', items, 5, 'lines from the Legislature') : quiet('Nothing from the Legislature yet.', { icon: 'landmark' });
  }
  return `<section class="box bill-leg span2" aria-labelledby="b8LegH">${boxTop('b8LegH', 'Latest from the Legislature', src)}${body}</section>`;
}

// ---------------------------------------------------------------------------------- the folded facts: what it does, companions, sponsors, referrals
function sponsorsHTML(b) {
  const names = [];
  for (const s of b.sponsors || []) {
    const n = String(s?.n ?? s ?? '').trim(); if (!n) continue;
    if (/^[A-Z]\.$/.test(n) && names.length) names[names.length - 1] = `${n} ${names[names.length - 1]}`; else names.push(n);   // "LEE", "M." is one person: M. Lee
  }
  if (!names.length) return '';
  const all = names.map(sponsorName), lim = 6, k = `${b.id}|sp`, open = ui.open.has(k), rest = all.length - lim;
  const title = /^S/i.test(billKey(b.bill_number)) ? (all.length === 1 ? 'Senator' : 'Senators') : (all.length === 1 ? 'Representative' : 'Representatives');
  if (rest <= 0) return esc(`${title} ${all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}` : all[0]}`);
  return `<span id="b8-sp">${esc(`${title} ${all.slice(0, lim).join(', ')}`)}<span data-more${open ? '' : ' hidden'}>${esc(`, ${all.slice(lim).join(', ')}`)}</span><span data-less${open ? ' hidden' : ''}>${esc(` and ${rest} more`)}</span></span> `
    + btn({ label: open ? 'Show fewer' : `Show all ${all.length}`, kind: 'link', attrs: `data-toggle="${esc(k)}" aria-controls="b8-sp" aria-expanded="${open}" data-all="Show all ${all.length}" data-what="sponsors" aria-label="${esc(open ? 'Show fewer sponsors' : `Show all ${all.length} sponsors`)}"` });
}
function referralsHTML(b) {
  const refs = (Array.isArray(b.referrals) ? b.referrals : []).map(String).filter(r => r.trim());
  if (!refs.length) return '';
  const os = Math.min(b.origin_stops || refs.length, refs.length), parts = [refs.slice(0, os), refs.slice(os)].filter(p => p.length);
  return parts.map(p => `<p>${esc(p.map(r => cmteRow(r, b)).join(', then '))}</p>`).join('');
}
function companionsHTML(b) {
  return [...new Set(companionsOf(b))].map(nm => {
    const c = billByNum(nm, b.session_year);
    if (c && c.tracked !== false) return `<p><a href="#/bill/${esc(billRef(c))}">${esc(nameWords(c))} · ${esc(billNo(c))}</a> <span class="b8-quiet">· ${esc(lineOf(placeOf(c)))}</span></p>`;
    return `<p>${esc(nm.replace(/^([A-Z]+)(\d)/, '$1 $2'))} <span class="b8-quiet">· not tracked</span></p>`;
  }).join('');
}
export function factsHTML(b) {
  const issues = (S.billIssues || []).filter(x => x.bill_id === b.id).map(x => (S.issues || []).find(i => i.id === x.issue_id)).filter(Boolean);
  const ver = String(b.current_version || '').trim();
  const rows = [
    ['What it does', b.description ? `<p class="b8-desc">${esc(String(b.description).trim())}</p>` : ''],   // the Legislature's own words
    ['Companion bills', companionsHTML(b)],
    ['Introduced by', sponsorsHTML(b)],
    ['Committees', referralsHTML(b)],
    ['Version', ver ? `${esc(ver.replace(/^(HD|SD|CD|FD)(\d+)$/, '$1 $2'))} · ${ext(billTextUrl(b), 'Read the text')}` : ''],
    ['Issues', issues.map(i => `<a href="#/issue/${enc(i.id)}">${esc(and(i.name))}</a>`).join(', ')],
    ['Source', ext(capitolUrl(b), 'The bill on the Capitol’s site')],
  ];
  return section('More about this bill', kv(rows), { fold: true, id: 'b8Facts' });
}
