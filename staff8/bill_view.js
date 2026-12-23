// staff8/bill_view.js · owner: the Bill page builder (R-430 spec section 8). The bill page's parts, each an HTML string: the head, "Where it
// stands" (its two lines, the track and the Next box), Hearings, Our testimony, Team notes, What the public sees, Latest from the Legislature
// and the folded facts. Every fact is read through staff6's and staff7's own helpers (imported, never copied), so the bill reads here the way
// it reads on every other page. Nothing here writes: the page's writes (a team note, the position and the lead, the bill's issues, Track) are
// bill.js's. R-431: the form for the position and the lead and the issue chips are drawn here, in staff8 itself (staff7's bill_edit.js and
// bill_issues.js say what they hold and who may use them); the public part opens staff8's own public mode.
import { S, capitolUrl, isLiveBill, heldFor, waitingPosition, advocate, POSITIONS, publicPositionPending, barMet } from '../staff6/data.js';
import { hearingAhead, isDecision, roomName, titleCaseTitle, sponsorName, draftHearing, companionsOf, billByNum, billRef, billKey, liveAsk, POS_GROUP } from '../staff6/model.js';
import { whoseStep } from '../staff6/steps.js';
import { billExtras, memoryExtras, known, followersOf } from '../staff7/bill_data.js';
import { capitolItems, voteWords } from '../staff7/bill_history.js';
import { billTextUrl } from '../staff7/bill_more.js';
import { draftFor, leadIds, http, monD, dateY, ymdH, codesKey } from '../staff7/bill_words.js';
import { floorVotes } from '../staff7/bill_floor.js';
import { placeOf, lineOf } from '../staff7/place.js';
import { dateWords } from '../staff7/words.js';
import { VERB, billNo, billName as nameWords, first, issueOf, noClock } from '../staff7/steps.js';
import { isNoLead } from '../staff7/team_data.js';
import { nowLine, publicPositionLine, MONITOR_LINE, positionSaveNote, positionStillSays, missingLine, waitingState, PUBLISH_CHANGE, SEE_IT, WRITE_THEM, WAITING_FOR_YOU, OPEN_IT } from '../staff7/public_data.js';
import { waitWords } from './public_parts.js';   // public mode's day words for a waiting change (one wording on every page)
import { rankIssues } from '../staff7/bill_issues.js';
import { matchWords, norm } from '../staff7/find.js';
import { eCig } from '../staff7/issues.js';
import { esc, ic, btn, pill, posPill, posWords, stateOf, stateMark, mark, toneOf, shownStep, stepAt, nowOf, nowWords, stepWhen, heldOf, isOffered, heldMark, leftSpan, dayTime, avatar, section, kv, quiet } from './parts.js';
import { and, cmteFull, cmteRow, atWords, stands, track, cmteNow } from './bill_track.js';
import { legHref } from './lawmaker_parts.js';
import { phoneHref } from '../staff7/leg_data.js';
import { on } from './switches.js';
import { approves } from './letter_stages.js';
import { openSteps, stayHTML } from './team_kit.js';   // R-431 last pass (X8): what a lead change leaves where it was, in Team's own words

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
// R-431 last pass (F1): a letter approved (or sent for approval) before HIPHI's position changed is held. The page asks the ONE rule in
// parts.js (CONTRACT.md: heldOf, isOffered, heldMark, stepWhen; staff7/do_check.js holdFor under it), never a copy of its own: the chip, the
// line under the position, Our testimony, the Next box and the save toast all say what Home, the letter page and Calendar say.
/** heldOn(b, me) -> the bill's held letters, each as parts.js heldOf answers for it ({ checker, who, line, hold }); [] when none is held. */
export const heldOn = (b, me) => (S.drafts?.[b.id] || []).map(d => heldOf({ bill: b, draft: d }, { me })).filter(Boolean);

/** ui: what the person opened on the page (the "Show all" lists) and typed (the note), kept across the frame's redraws for the visit. */
export const ui = { open: new Set(), typed: new Map(), edit: null, iss: null, tracked: new Map(), stay: null };   // edit: the open position-and-lead form { id, pos, lead, err, busy }; iss: the open issue chips { id, q }; tracked: bills tracked from this page in this visit; stay: what the last lead change here left where it was ({ id, words }, noteStay)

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
  // A bill nobody leads says so even when its issue's lead stands in for it in lists (staff7/bill_words.js leadIds): this page offers
  // Take it and Give to… for it by Team's rule (staff7/team_data.js isNoLead), so its head must not also say "Nate leads it" (R-431 fix
  // round: the two practice bills with no lead, staff8/practice.js, showed both). The issue's lead is named, as Give to… offers them first.
  if (isNoLead(b)) {
    const o = issueRow(b)?.owner_id, by = o != null ? advocate(o) : null, who = by && by.is_active !== false ? (o === ctx.me?.id ? 'you lead' : `${first(by)} leads`) : '';
    return `<span class="bh-tag">${ic('user')}<span>${esc(who ? `No lead yet · ${who} its issue` : 'No lead yet')}</span></span>`;
  }
  const ids = leadIds(b, issueRow(b));
  if (!ids.length) return '';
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
  const on = b.tracked !== false, noLead = isNoLead(b), onIssue = onIssues(b).length > 0;
  // the page's own controls (R-431): the form and the chips open in place, under the head. With no lead, the lead is taken or given on Team (staff7's bill page: Take it, Give to…)
  const acts = !on ? '' : [
    mayEdit(b, ctx.me) ? btn({ label: noLead ? 'Change position' : 'Change position or lead', kind: 'quiet', id: 'b8EditGo', attrs: `aria-expanded="${ui.edit?.id === b.id}" aria-controls="b8Edit"` }) : '',
    btn({ label: onIssue ? 'Change its issues' : 'Put it on an issue', kind: 'quiet', id: 'b8IssGo', attrs: `aria-expanded="${ui.iss?.id === b.id}" aria-controls="b8Iss"` }),
    noLead ? btn({ label: 'Take it', kind: 'quiet', id: 'b8Take', href: ctx.place(`#/team/bill/${enc(b.id)}`) }) + btn({ label: 'Give to…', kind: 'quiet', id: 'b8Give', href: ctx.place(`#/team/give/${enc(b.id)}`) }) : '',
  ].join('');
  const noIssue = on && !onIssue ? `<span class="bh-tag" id="b8NoIssue">${ic('circle-dashed')}<span>On no issue yet</span></span>` : '';
  return `<header class="bill-head"><div class="bh-text"><h1 class="page-h">${h1}</h1>${lede}${official}<div class="bh-tags">${tags}${noIssue}</div>${stayLine(b)}${holdLine(b, ctx)}${posAfterHTML(b, ctx)}</div>${acts ? `<div class="bh-acts">${acts}</div>` : ''}</header>`;
}
// R-431 last pass (X8): a lead changed on this page says, in one line under the lead, which open steps stay where they were, as Team's done
// page says it (team_kit.js openSteps and stayHTML, its words taken as they are): "Kris still has Resubmit testimony on HB 1562, late, still
// accepted until today 1:10 PM. James has it too." A lead change moves the bill, not the steps people hold on it (staff7's rule). Worked
// out once, right after the change (openSteps asks every person's steps); shown for this visit of the page (bill.js drops it on leaving).
/** noteStay(b, leadId, me): keep what the lead change just made on b leaves with someone other than the new lead (ui.stay). */
export function noteStay(b, leadId, me) {
  const html = stayHTML(openSteps([b.id]).filter(e => isOffered(e.s)), leadId ? advocate(leadId) : null, me);   // a held File step stays with nobody (isOffered)
  const tp = document.createElement('template'); tp.innerHTML = html || '';
  const words = [...tp.content.querySelectorAll('li')].map(li => (li.querySelector('span') || li).textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
  ui.stay = words.length ? { id: b.id, words } : null;
}
const stayLine = b => (ui.stay && ui.stay.id === b.id ? `<p class="b8-stay" id="b8Stay" role="status">${ic('list-checks')}<span>${esc(nbt(ui.stay.words.join(' ')))}</span></p>` : '');

// ---------------------------------------------------------------------------------- R-431: the position and the lead, changed here
/** mayEdit(b, me): who may change the position or the lead (Nate, staff7/bill_edit.js mayEdit): the bill's assigned lead, the owner of
 *  the bill's issue, or an admin. Not a follower or a helper. */
export const mayEdit = (b, me) => { const i = issueRow(b); return !!me && ((S.assignments?.[b.id] || []).includes(me.id) || (!!i && i.owner_id === me.id) || !!me.is_admin); };
/** realLeads(b): the bill's REAL assignment, never the issue owner who stands in for it on the page (the form edits this one). */
export const realLeads = b => [...(S.assignments?.[b.id] || [])];
const onIssues = b => (S.billIssues || []).filter(x => x.bill_id === b.id).map(x => x.issue_id);
// the picker's order (staff7): support first, then Monitor and Comments, then Oppose; clearing is allowed ("No position yet")
const POS_ORDER = ['strongly_support', 'support', 'support_amend', 'monitor', 'neutral', 'oppose', 'strongly_oppose'];
const posRank = v => { const i = POS_ORDER.indexOf(v); return i < 0 ? POS_ORDER.length : i; };
export const POS_OPTS = [...POSITIONS.filter(p => p[0]).sort((x, y) => posRank(x[0]) - posRank(y[0])), ['', 'No position yet']];
export const posLabel = v => (POS_OPTS.find(o => o[0] === v) || [])[1] || 'No position yet';
/** pubDiff(b, pos): the team's position would differ from the public site's while the bill's words are public (the form says so before saving). */
export const pubDiff = (b, pos) => isLiveBill(b) && (pos || null) !== (b.public_position ?? null);
export const editDirty = b => { const e = ui.edit; return !!e && e.id === b.id && (e.pos !== (b.position || '') || e.lead !== (realLeads(b)[0] || '')); };
// "The public site still says Support · Waiting on Nate to publish · See it" (staff7 bill_edit.js posAfterHTML, R-398 part 3), its links into staff8's public mode
function posAfterHTML(b, ctx) {
  if (b.tracked === false || !publicPositionPending(b)) return '';
  const no = billRef(b), a = (h, t) => `<a href="${esc(ctx.place(h))}">${esc(t)}</a>`, miss = missingLine(b);
  const rest = ctx.me?.is_admin ? a(`#/public/change/${enc('position-' + no)}`, PUBLISH_CHANGE)
    : (barMet(b) || !miss) ? `${esc(waitingState())} · ${a(`#/public/${enc(no)}`, SEE_IT)}` : `${esc(miss.replace(/^Needs /, 'needs '))} · ${a(`#/public/${enc(no)}`, WRITE_THEM)}`;
  return `<p class="b8-posafter" id="b8PosAfter">${ic('globe')}<span>${esc(positionStillSays(posLabel(b.public_position || '')))} · ${rest}</span></p>`;
}
/** holdLine(b, ctx): one line under the position while a letter is held, "1 approved letter says Support. Filing is held until James checks
 *  it." (staff7's amber strip, do_check.js holdStrip, in staff8's word for it: letter); its second sentence is parts.js heldOf's line, the
 *  one every page uses. '' when nothing is held. */
export function holdLine(b, ctx) {
  const hs = heldOn(b, ctx.me); if (!hs.length) return '';
  const n = hs.length, allA = hs.every(x => !x.hold.waiting), allW = hs.every(x => x.hold.waiting);
  const noun = allA ? (n === 1 ? 'approved letter' : 'approved letters') : allW ? (n === 1 ? 'letter waiting for approval' : 'letters waiting for approval') : (n === 1 ? 'letter' : 'letters');
  const says = [...new Set(hs.map(x => posLabel(x.hold.from || '')))].join(' or ');
  return `<p class="b8-hold" id="b8Hold" role="note">${ic('triangle-alert')}<span>${esc(`${n} ${noun} ${n === 1 ? 'says' : 'say'} ${says}. ${hs[0].line}`)}</span></p>`;
}
/** editHTML(b, ctx): the open form ('' while closed): open, pick, Save (R-430 CHK-1: three steps at most). */
export function editHTML(b, ctx) {
  const e = ui.edit; if (!e || e.id !== b.id) return '';
  const me = ctx.me, issue = issueRow(b), owner = issue && issue.owner_id ? (S.advocates || []).find(a => a.id === issue.owner_id && a.is_active !== false) : null;
  const people = (S.advocates || []).filter(a => a.is_active !== false || a.id === e.lead).slice().sort((x, y) => (y.id === me?.id) - (x.id === me?.id) || first(x).localeCompare(first(y), 'en'));
  const radios = POS_OPTS.map(([v, l]) => `<label class="b8-opt"><input type="radio" name="b8pos" id="b8p-${v || 'none'}" value="${esc(v)}"${e.pos === v ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('');
  // the empty choice: nobody assigned, so the issue's owner stands in as the page's lead. It says so and comes last, so it is never taken
  // for the person of the same name (R-431 WALKL-4: "Kris, who leads the issue" sat just above "Kris (you)")
  const none = owner ? `No one (${owner.id === me?.id ? 'you lead' : `${first(owner)} leads`} its issue)` : 'No one';
  const sel = `${people.map(a => `<option value="${esc(a.id)}"${e.lead === a.id ? ' selected' : ''}>${esc(a.id === me?.id ? `${first(a)} (you)` : first(a))}</option>`).join('')}<option value=""${e.lead === '' ? ' selected' : ''}>${esc(none)}</option>`;
  const err = e.err === 'held' ? 'We could not save the lead. The position still waits for an admin’s yes.' : e.err ? (typeof e.err === 'string' && e.err.length > 4 ? e.err : 'We could not save that. Try again.') : '';
  return `<form class="box b8-edit" id="b8Edit" novalidate aria-labelledby="b8EditH"${e.busy ? ' data-hold' : ''}><h2 class="sec-h" id="b8EditH">Change position or lead</h2>`
    + `<fieldset class="b8-ef"><legend class="b8-fl">Position</legend><div class="b8-seg">${radios}</div></fieldset>`
    + `<div class="b8-ef"><label class="b8-fl" for="b8Lead">Lead</label><select id="b8Lead">${sel}</select></div>`
    + `<p class="b8-hint" id="b8PosSave"${pubDiff(b, e.pos) ? '' : ' hidden'}>${esc(positionSaveNote(posLabel(b.public_position || '')))}</p>`
    + `<div class="b8-eact">${btn({ label: 'Save', kind: 'filled', id: 'b8Save', disabled: !editDirty(b) || e.busy }).replace('type="button"', 'type="submit"')}${btn({ label: 'Cancel', kind: 'quiet', id: 'b8Cancel' })}`
    + `${b.is_public ? '' : '<span class="b8-hint">The public site shows HIPHI’s position once its words are published.</span>'}</div>`
    + `<p class="b8-err" id="b8EditErr" role="alert"${err ? '' : ' hidden'}>${esc(err)}</p></form>`;
}

// ---------------------------------------------------------------------------------- R-431: the bill's issues, changed here
// staff7's "Issues for <bill>" (bill_issues.js, R-398 piece 9 gap C): a field to search the issues and the issues as chips; a picked one
// shows a check; every pick saves at once; a bill may be on more than one. Without a search: the picked ones, then those that share words
// with the bill, then the person's own, then A to Z (staff7's one helper, rankIssues), ten in all.
const ISS_LIMIT = 10;
export function issueChips(b) {
  const q = ui.iss?.q || '', picked = new Set(onIssues(b)), ws = matchWords(q), searching = !!q.trim();
  let all = (S.issues || []).filter(i => !i.archived_at);
  if (searching) all = ws.length ? all.filter(i => { const h = ' ' + norm(eCig(i.name)); return ws.every(alts => alts.some(a => h.includes(' ' + a))); }) : [];
  all = rankIssues(b, all, picked);
  const shown = all.slice(0, ISS_LIMIT);
  return (shown.length ? `<ul class="b8-chips" aria-label="Issues">${shown.map(i => `<li><button type="button" class="b8-chip" id="b8c-${esc(i.id)}" data-issue="${esc(i.id)}" aria-pressed="${picked.has(i.id)}">${ic(picked.has(i.id) ? 'check' : 'plus')}<span>${esc(and(eCig(i.name)))}</span></button></li>`).join('')}</ul>`
    : '<p class="b8-hint">No issue matches that. Try other words.</p>')
    + (all.length > ISS_LIMIT ? `<p class="b8-hint" id="b8IssMore">Showing ${ISS_LIMIT} of ${all.length} ${searching ? 'issues that match' : 'issues'}. Search to find ${searching ? 'it' : 'another'}.</p>` : '');
}
export function issuesHTML(b) {
  const s = ui.iss; if (!s || s.id !== b.id) return '';
  return `<section class="box b8-iss" id="b8Iss" aria-labelledby="b8IssH"><h2 class="sec-h" id="b8IssH">Issues for ${esc(billNo(b))}</h2>`
    + `<p class="b8-hint" id="b8IssHint">Pick an issue. Each pick saves at once, and a bill can be on more than one.</p>`
    + `<p class="b8-ef"><label class="b8-fl" for="b8IssIn">Search the issues</label><input type="search" id="b8IssIn" autocomplete="off" spellcheck="false" placeholder="Issue name or words" value="${esc(s.q || '')}"></p>`
    + `<div id="b8IssChips">${issueChips(b)}</div><div class="b8-eact">${btn({ label: 'Close the issues', kind: 'quiet', id: 'b8IssDone', icon: 'check' })}</div></section>`;
}

// ---------------------------------------------------------------------------------- R-431: just tracked from this page
/** trackedHTML(b, ctx): "HIPHI now tracks HB 100. You lead it." (staff7/do_place.js trackedSheet) while its position and issue are not both
 *  set. The step itself is the Next box's (Set position and issue); when the person's steps do not hold it, the button is here. */
export function trackedHTML(b, ctx) {
  if (!ui.tracked.has(b.id)) return '';
  const set = !!b.position && onIssues(b).length > 0, leads = realLeads(b).includes(ctx.me?.id);
  const inNext = nextSteps(b, ctx).length > 0;
  const go = set || inNext ? '' : `<p class="b8-eact">${btn({ label: 'Set its position and issue', kind: 'filled', id: 'b8Place', href: `#/do/${enc('pl-' + billKey(b.bill_number))}` })}</p>`;
  return `<section class="box b8-tracked" id="b8Tracked" tabindex="-1" role="status" aria-label="Just tracked"><p class="b8-tk">${ic('check')}<span><b>${esc(`HIPHI now tracks ${billNo(b)}.${leads ? ' You lead it.' : ''}`)}</b> ${set ? 'Its position and issue are set.' : 'Its position and issue are not set yet.'}</span></p>${go}</section>`;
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
// R-431 last pass (F1): the steps the Next box offers are parts.js isOffered's, as every list of someone's steps is: a File step for a held
// letter is offered to nobody (staff7/calendar.js:202); whoever checks it has Check your testimony instead
export const nextSteps = (b, ctx) => stepsOn(b, ctx).filter(isOffered);
const LETTER = new Set(['write', 'resubmit', 'approve', 'second', 'file', 'missed', 'stale', 'check']);
/** dueLeft(at) -> "Due today 4:00 PM · 6 hr 59 min left": parts.js stepWhen's due and the time left, as Home's cards and rows say it
 *  (leftExact: exact under 12 hours, never rounded up; R-430 fix round 2, P3). The time left is a leftSpan: the frame's minute says it
 *  again while a field on the page has the focus. Returns html. */
export const dueLeft = at => `${esc(nbt(cap(stepWhen(at))))} · ${leftSpan(at)} left`;
// R-431 last pass (X3): the Next box's time is the ONE rule's (parts.js), in the words the step's own page, Home and Calendar use, never a
// calm count of the time to spare when the team's own time has gone: "Resubmit now · The Capitol’s deadline is today 2:00 PM, in 4 hr 59
// min" (nowOf: the step's own due box says just this, nowWords and the Capitol's deadline), "Late, still accepted until today 1:10 PM",
// "Past due since today 9:00 AM" (stepWhen), "Due today 4:00 PM · 6 hr 59 min left" (dueLeft). Returns html.
function dueHTML(s) {
  if (nowOf(s)) { const due = ms(s.due); return `${esc(nbt(`${nowWords(s)} · The Capitol’s deadline is ${dayTime(due)}, in `))}${leftSpan(due)}`; }
  const w = stepWhen(s), at = stepAt(s);
  if (!w) return esc(s.kind && noClock(s) ? 'No due date' : 'When you can');   // parts.js clock's words for a step with no time
  return /^due /.test(w) && at != null && at > Date.now() ? dueLeft(at) : esc(nbt(cap(w)));
}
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
  if (d && heldOf({ bill: b, draft: d })) return `Our letter for the hearing ${atWords(h.scheduled_at)} is ${stepWhen({ bill: b, draft: d }, { me: ctx.me })}.`;   // held (parts.js stepWhen: "held until James checks it"), never "ready for you to file"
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
  const mine = nextSteps(b, ctx);
  if (!mine.length) {
    const o = othersLine(b, ctx);
    return `<div class="bnext none">${ic('circle-check')}<div class="bn-m"><p class="bn-t">Nothing to do on it now.</p>${o ? `<p class="bn-d">${esc(nbt(o))}</p>` : ''}</div></div>`;
  }
  // R-431 F2: parts.js shownStep gives a step the time every staff8 page shows it with: Check your testimony's is the filing deadline it holds
  // up (its own page's time; staff7's step keeps the start of the day), so this says "Due today 10:00 AM · 59 min left", never "Past due"
  const s = shownStep(mine[0]), tone = toneOf(s), what = whatWords(s, b), note = String(s.sentBack || '').trim();
  const go = btn({ label: s.verb || VERB[s.kind] || 'Open it', kind: ui.edit?.id === b.id ? 'quiet' : tone === 'hot' ? 'hot' : 'filled', href: `#/do/${enc(s.id)}`, id: 'b8Next' });
  const also = mine.slice(1).map(x => `<a href="#/do/${enc(x.id)}">${esc(x.verb || VERB[x.kind] || 'Open it')}</a>`);
  return `<div class="bnext ${tone}"><div class="bn-m"><p class="kick">Next for you</p><p class="bn-t">${dueHTML(s)}</p>`
    + `${what ? `<p class="bn-d">${esc(nbt(what))}</p>` : ''}${note ? `<p class="bn-d bn-note">Sent back: “${esc(eCig(note))}”</p>` : ''}`
    + `${also.length ? `<p class="bn-d">Also yours on this bill: ${also.join(', ')}</p>` : ''}</div><div class="bn-a">${go}</div></div>`;
}
// R-431 re-score P5: a bill we take a side on (any support or oppose; not Monitor or Comments), with a hearing ahead and no public ask up
// (staff6 model.js liveAsk) nor one written and waiting for an admin's yes: the hearing line carries one quiet link to the ask, at the
// address Home's Suggested uses (today.js, staff7's "Write the public ask": #/public/bill/<no>?ask=1), so on a phone it is one tap from
// the hearing, not a scroll to What the public sees. Public mode has nothing to change on a bill the team does not track: no link there.
// Words waiting for an admin's yes hide it too when they hold an ask already, or are a teammate's: public mode shows a teammate's waiting
// words read-only until an admin decides them (public_bill.js), so the link would open a page where nothing can be written.
const SIDES = new Set(['strongly_support', 'support', 'support_amend', 'strongly_oppose', 'oppose']);
export function askDoor(b) {
  if (!b || b.tracked === false || !SIDES.has(b.position) || !hearingAhead(b) || liveAsk(b)) return '';
  const pc = heldFor('bill', b.id); if (pc && (String(pc.fields?.public_action || '').trim() || pc.proposed_by !== S.me?.id)) return '';
  return `<p class="bw-ask">${btn({ label: 'Write the public ask', kind: 'link', href: `#/public/bill/${enc(billRef(b))}?ask=1` })}</p>`;
}
// hearing-chair (R-434, task T16): who chairs the committee that has the bill now, with the office phone; the name opens the lawmaker's page (their
// email, room and our talks with them). Always with the committee's code ("TRN chair"): the line above names the committees that come after. The hearing's page says the same (calendar_pages.js).
// On a phone it comes after the Next box, so it never pushes the step that is due further down (P-1).
// log-talk (R-434, task T15): people who had just spoken with a chair looked for where to write it down beside the chair's name, and found the
// form only on the chair's own page. The link opens it there with this bill chosen; a quiet link, so the line stays light (B-1).
function chairLine(b) {
  if (!on('hearing-chair')) return '';
  const codes = cmteNow(b), cs = codes.flatMap(code => (S.committeeMembers || []).filter(m => m.committee === code && m.role === 'chair').map(m => ({ code, l: (S.legislators || []).find(l => l.id === m.legislator_id) }))).filter(x => x.l);
  if (!cs.length) return '';
  const one = ({ code, l }) => `<span class="bw-ch"><span class="bw-chn"><span class="bw-chl">${esc(code)} chair</span> <a href="${esc(legHref(l))}">${esc(l.name)}</a></span>${l.phone ? ` <a class="bw-tel" href="${esc(phoneHref(l))}" aria-label="Call ${esc(l.name)} at ${esc(l.phone)}">${ic('phone')}<span class="bw-no">${esc(l.phone)}</span></a>` : ''}${on('log-talk') ? btn({ label: 'Log a talk', kind: 'link', href: `${legHref(l)}?talk=1`, icon: 'notebook-pen', attrs: `aria-label="Log a talk with ${esc(l.name)}" data-talk` }) : ''}</span>`;
  return `<p class="bw-chair">${cs.map(one).join('')}</p>`;
}
export function whereHTML(b, ctx) {
  const s = stands(b), also = s.also ? `<p class="bw-l2">Its companion <a href="#/bill/${esc(billRef(s.also))}">${esc(nameWords(s.also))} · ${esc(billNo(s.also))}</a> is still moving.</p>` : '';
  return `<section class="box bill-where" aria-labelledby="b8WhereH">${boxTop('b8WhereH', 'Where it stands', s.mark ? mark(s.mark, s.markWords || '') : '')}`
    + `<p class="bw-l1">${esc(s.l1)}</p>${s.mark === 'hearing' ? askDoor(b) : ''}${s.l2 ? `<p class="bw-l2">${esc(s.l2)}</p>` : ''}${ctx.phone ? '' : chairLine(b)}${also}${trackHTML(track(b))}${nextHTML(b, ctx)}${ctx.phone ? chairLine(b) : ''}</section>`;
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
    const st = letter ? stateOf(d, b, h) : null, held = !!st && !!d && !!heldOf({ bill: b, draft: d });   // R-431 F1: a held letter is never "Ready to file" (parts.js heldOf, heldMark)
    const sub = off ? `${cap(STATUS[h.status] || 'Cancelled')}, no new date yet` : [cap(dayTime(h.scheduled_at)), roomName(h.room), isDecision(h) ? 'Decision making' : ''].filter(Boolean).join(' · ');
    const inner = `<span class="row-i">${ic('calendar')}</span><span class="row-m"><span class="row-t">${esc(cmteRow(h.committee, b))}</span><span class="row-s">${esc(sub)}</span></span>`;
    const main = onCal(h) ? `<a class="row b8-hl" href="#/calendar/hearing/${enc(h.id)}">${inner}</a>` : `<div class="row b8-hl">${inner}</div>`;
    const right = st ? `<a class="b8-hs" href="#/letter/${enc(b.id)}/${enc(h.id)}"><span class="vh">Our letter: </span>${held ? heldMark(true) : stateMark(st.key, { small: true })}</a>`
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
// Letters to borrow from (switch earlier-letters, R-434): a writer reuses what HIPHI already filed, so under this bill's own letters stand the
// filed ones on its companions (same session) and then on other bills of its issues, newest first in each, any that argue the other side last. A bill is read from S.bills, or live
// from S.draftBills (DB.loadDraftHearings, bill.js): only one in S.bills has a page to link to. A letter whose bill is in neither is left out,
// and one Google Doc is listed once, never one that is this bill's own.
function earlierHTML(b) {
  if (!writesLetters(b)) return '';
  const comps = new Set(companionsOf(b)), issues = new Set((S.billIssues || []).filter(x => x.bill_id === b.id).map(x => x.issue_id));
  const sib = new Set((S.billIssues || []).filter(x => issues.has(x.issue_id)).map(x => String(x.bill_id)));
  const when = d => String(d.filed_at || d.updated_at || d.created_at || '');
  // another side from ours (the other one, only comments, or none any more): listed after the letters that argue our way, and said in words, so
  // nobody borrows the wrong argument (ui-critic, run 5: a neutral letter led the list on a bill we oppose, with no word)
  const mine = POS_GROUP[b.position], verb = { support: 'supports', oppose: 'opposes', neutral: 'only commented on' }, against = c => 'position' in c && POS_GROUP[c.position] !== mine;
  const found = Object.entries(S.drafts || {}).filter(([id]) => id !== String(b.id)).flatMap(([id, ds]) => {
    const page = (S.bills || []).find(x => String(x.id) === id), c = page || S.draftBills?.[id];
    if (!c) return [];
    const comp = c.session_year === b.session_year && comps.has(c.bill_number);
    return comp || sib.has(id) ? ds.filter(d => d.status === 'filed' && http(d.doc_url)).map(d => ({ d, c, page, comp })) : [];
  }).sort((p, q) => against(p.c) - against(q.c) || q.comp - p.comp || when(q.d).localeCompare(when(p.d)));
  const seen = new Set((S.drafts?.[b.id] || []).map(d => d.doc_url)), rows = found.filter(r => !seen.has(r.d.doc_url) && seen.add(r.d.doc_url));
  if (!rows.length) return '';
  const items = rows.map(({ d, c, page, comp }) => {
    const name = `${esc(nameWords(c))} · ${esc(billNo(c))}`, cm = cmteRow(d.committee || draftHearing(d)?.committee, c) || 'A committee';
    const line = [comp ? 'Companion bill' : '', cm, `Filed${d.filed_at ? ` ${monD(d.filed_at)}` : ''}`].filter(Boolean).join(' · ');
    // a bill read on its own (S.draftBills) comes without its position: say it is not known here rather than let silence mean "same side"
    const say = against(c) ? (verb[POS_GROUP[c.position]] ? `HIPHI ${verb[POS_GROUP[c.position]]} that bill and ${verb[mine]} this one.` : 'HIPHI takes no side on that bill now.') : 'position' in c ? '' : 'Check which side HIPHI took on that bill.';
    const warn = say ? `<p class="b8-t b8-tn b8-side">${esc(say)}</p>` : '';
    return `<div class="b8-lm"><p class="b8-t">${page ? `<a href="#/bill/${esc(billRef(c))}">${name}</a>` : name}</p><p class="b8-s">${esc(line)}</p>${warn}<p class="b8-s">${ext(d.doc_url, 'Open the letter')}</p></div>`;
  });
  const n = rows.filter(r => r.comp).length, from = !n ? 'other bills in the same issue' : n < rows.length ? 'the companion and other bills in the same issue' : n > 1 && new Set(rows.map(r => r.c.id)).size > 1 ? 'the companion bills' : 'the companion bill';
  return `<div id="b8Earlier"><h3 class="kick b8-k">Letters to borrow from</h3><p class="b8-s">Filed on ${from}.</p>${list(b, 'earlier', items, 2, 'letters to borrow from', 'b8-lets')}</div>`;
}
export function testimonyHTML(b, ctx) {
  const ds = (S.drafts?.[b.id] || []).filter(d => d.status !== 'cancelled').map(d => ({ d, h: draftHearing(d) || null }));
  const when = x => String(x.h?.scheduled_at || x.d.filed_at || x.d.updated_at || x.d.created_at || '');
  ds.sort((p, q) => when(q).localeCompare(when(p)));
  const items = ds.map(({ d, h }) => {
    const st = stateOf(d, b, h || undefined), cm = cmteRow(d.committee || h?.committee, b) || 'A committee', hd = heldOf({ bill: b, draft: d }, { me: ctx.me });   // R-431 F1: held (parts.js heldOf)
    const name = h ? `<a href="#/letter/${enc(b.id)}/${enc(h.id)}">${esc(cm)}</a>` : esc(cm);
    const line = [h ? `${h.status === 'cancelled' ? 'Hearing cancelled' : 'Hearing'} ${day(h.scheduled_at)}` : '', hd ? hd.line.replace(/\.$/, '') : holderWords(d, b, h, st, ctx)].filter(Boolean).join(' · ');
    const markH = hd ? heldMark(true) : st ? stateMark(st.key, { small: true }) : stateMark('', { small: true, label: 'Hearing cancelled' });
    return `<div class="b8-lm"><p class="b8-t">${name}</p>${line ? `<p class="b8-s">${esc(line)}</p>` : ''}${http(d.doc_url) ? `<p class="b8-s">${ext(d.doc_url, 'Open the letter')}</p>` : ''}</div><div class="b8-lr">${markH}</div>`;
  });
  const empty = writesLetters(b) ? 'No testimony yet.' : b.position === 'monitor' ? 'We monitor this bill, so no testimony is planned.' : 'No testimony yet. The bill has no position.';
  return `<section class="box bill-test" aria-labelledby="b8TestH">${boxTop('b8TestH', 'Our testimony')}${items.length ? list(b, 'test', items, 4, 'letters', 'b8-lets') : quiet(empty, { icon: 'file-text' })}${on('earlier-letters') ? earlierHTML(b) : ''}</section>`;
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

// ---------------------------------------------------------------------------------- What the public sees (read only here; changed in staff8's public mode)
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
  // an admin sees someone else's change as waiting for them, with the way straight to it (staff7 bill_more.js publicHTML, its fix 7;
  // R-431 WALKA-6); anyone else sees the wait
  const decide = !!pc && !!ctx.me?.is_admin && pc.proposed_by !== ctx.me.id;
  // staff7's waitingLine in staff8's day words (public_parts.js waitWords), as public mode says the same change: "sent today 9:00 AM", never
  // "sent Mon 9:00 AM" on the bill page beside "sent today 9:00 AM" in Public words (R-431 re-score, last reader)
  if (pc && !decide) facts.push(waitWords(pc));
  const factsH = facts.map(f => `<li>${esc(f)}</li>`).join('')
    + (decide ? `<li id="b8PubWait">${esc(WAITING_FOR_YOU)} · <a href="${esc(ctx.place(`#/public/change/${enc(pc.id)}`))}">${esc(OPEN_IT)}</a></li>` : '');
  // R-431: staff8's own public mode (#/public/bill/<no>). The link shows to everyone on a bill the team tracks, as staff7's door does (bill_more.js
  // publicHTML, `b.tracked !== false`): a non-admin's change there waits for an admin's yes (staff6 data.js), and public mode has nothing to change
  // on a bill the team does not track, so that bill gets no link (the R-431 check, B4).
  const go = b.tracked === false ? '' : btn({ label: 'Change it in public mode', kind: 'link', href: ctx.place(`#/public/${enc(billRef(b))}`) });
  return `<section class="box bill-pub" aria-labelledby="b8PubH">${boxTop('b8PubH', 'What the public sees')}<p class="b8-now">${ic(live ? 'globe' : 'eye')}<span>${esc(nowLine(b))}</span></p>${card}`
    + `${factsH ? `<ul class="b8-facts">${factsH}</ul>` : ''}${go ? `<p class="b8-go">${go}</p>` : ''}</section>`;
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
