// staff8 · Lawmakers (R-431 LAWMAKERS): one lawmaker's Notes (the card, then the Log) and the Log a talk form, for lawmaker_page.js.
// Nate's picks, kept (R-398 piece 14, 23 Nov, work/R-398.md and docs/requests/R-398-14-build.md): Notes sit under Our bills ("Under Our
// bills"); the card holds Follow up (your own first), Good to know ("A list of pinned lines", each with its writer, until someone removes
// it), Cares about, Our contact and Where they stand; the Log is one line in time of talks (with their kind), asks for a hearing and
// testimony sent (not stance changes), "The last 3" first, then Show all with a filter that counts; a talk has an optional one-tap kind
// (Call, Meeting, Email, In passing; "Yes, one tap"); whose notes: "The whole team's, always", the writer's name on each.
// The staff-entered extras: the staffer, the contact, cares about and the follow-up date are migration 206 (legislator_team_info, legislator_notes.
// follow_up_on): live they show once that table answers (extras(), live.js) and stay hidden while it is not there. Good to know and a talk's kind
// have no table or column anywhere, so they are practice-copy only (smalls()), as staff7/leg_notes.js:15 has it.
// Log a talk saves through DB.addLegNote exactly as staff7/leg_talk.js:39-47 does; on the practice copy it sits in memory, with Undo.
import { S, DEMO } from '../staff6/data.js';
import { legInfoReady } from './live.js';
import * as m from '../staff6/model.js';
import { esc, ic, btn, billName, billText, dayTime } from './parts.js';
import { dateWords } from '../staff7/words.js';
import * as D from '../staff7/leg_data.js';
import { enc, firstName } from './lawmaker_parts.js';

const HST = { timeZone: 'Pacific/Honolulu' };
/** extras() -> true where the staff-entered extras show: the practice copy, or live once migration 206's table has answered (live.js) */
export const extras = () => DEMO || legInfoReady();
/** smalls() -> true where Good to know lines and a talk's kind show: the practice copy only, live they have nowhere to be saved */
export const smalls = () => DEMO;
/** today() -> "2026-03-16" in Honolulu (staff7/leg_talk.js:10) */
export const today = () => new Date().toLocaleDateString('en-CA', HST);
// date words, copied from staff7/leg_notes.js:17-23 (private there)
const dayMs = iso => new Date(iso + 'T12:00:00-10:00').getTime();
const shift = n => { const d = new Date(dayMs(today())); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA', HST); };
const longDay = iso => new Date(dayMs(iso)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: HST.timeZone });
const ago = iso => { const n = Math.round((dayMs(today()) - dayMs(iso)) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago'; };
const dayOf = n => n.met_on ? String(n.met_on).slice(0, 10) : new Date(n.created_at).toLocaleDateString('en-CA', HST);
const mineId = id => id === S.me?.id;
const whoName = id => mineId(id) ? 'You' : firstName(D.advName(id));
const billHref = b => '#/bill/' + enc(m.billRef(b));
const bn = b => billName(b, { href: billHref(b) });

// ===== PRACTICE SAMPLE, in memory only: copied from staff7/leg_notes.js:25-47 (Gregg Takayama, id 130) and staff7/legislator.js:15 (X),
// so a lawmaker's page in staff8 reads as it does in staff7 for the same practice person. Asks, testimony and stances are NOT here: they come
// from the practice data. =====
const SAMPLE_ID = 130;
const mates = () => (S.advocates || []).filter(a => a.id !== S.me?.id && a.is_active !== false);
const sampleBill = no => { try { const o = D.ourBills(D.legOf(SAMPLE_ID), S.me); return o.all.find(b => D.billLabel(b).no === no) || null; } catch { return null; } };
function sampleTalks(l) {
  if (!DEMO || l.id !== SAMPLE_ID) return [];
  const t1 = mates()[0]?.id, t2 = mates()[1]?.id || t1, a = sampleBill('SB 3202'), c = sampleBill('SB 3025'), me = S.me?.id;
  const mk = (n, who, kind, bill, body, fu) => ({ id: 'sample-' + n, who, kind, bill, body, day: shift(-n), at: dayMs(shift(-n)), fu: fu || '' });
  return [
    mk(2, me, 'call', a, 'Said he will schedule SB 3202 if Finance signals there is room for the tax credit. Asked how many students it would cover.', shift(4)),
    mk(14, t1, 'meeting', c, 'Met with him and his committee clerk. He supports the idea and wants the Department of Health’s view on the cost before the hearing.'),
    mk(16, t2, 'passing', null, 'Saw him at the Pearl City town hall. He asked how the clinics bill is doing.', shift(9)),
    mk(19, me, 'email', c, 'Sent the one-page summary he asked for. His office confirmed they have it.'),
    mk(21, t1, 'call', null, 'Introduced herself as the new contact for rural clinics.'),
  ];
}
/** N.pins: the Good to know lines per lawmaker id, [{ id, text, who (advocate id), day }] (practice memory) */
export const N = { pins: {} };
export function pinsOf(l) {
  if (!N.pins[l.id]) N.pins[l.id] = DEMO && l.id === SAMPLE_ID ? [
    { id: 'p1', text: 'Prefers a call to his office over email. Mornings before the floor session are best.', who: S.me?.id, day: shift(-11) },
    { id: 'p2', text: 'Asks for numbers from his own district before he takes a side.', who: mates()[0]?.id, day: shift(-7) }] : [];
  return N.pins[l.id];
}
/** X: their staffer for health, our contact person and what they care about, per lawmaker id (practice memory; staff7/legislator.js:15) */
export const X = { staff: { 130: { name: 'Alana Perreira', phone: '808-586-6341', email: 'aperreira@capitol.example' } }, contact: {}, cares: { 130: { tags: ['Tobacco and e-cigarettes', 'Keiki health', 'Rural clinics'], text: 'Has said public health funding belongs in the base budget, not one-time money.' } } };
// ===== end of the practice sample =====

/** TALK: what is typed into Log a talk, per lawmaker id, kept for the tab (S-11: words typed before leaving are still there) */
export const TALK = {};
const KINDS = { call: ['Call', 'phone'], meeting: ['Meeting', 'users'], email: ['Email', 'mail'], passing: ['In passing', 'footprints'] };
const KIND_OPTS = [['call', 'Call'], ['meeting', 'Meeting'], ['email', 'Email'], ['passing', 'In passing']];

// the talks, the follow-ups, the Log (staff7/leg_notes.js:51-54, 109-114, 126-132; private there)
const talksOf = l => [...D.notesOf(l).filter(n => !m.isAskNote(n)).map(n => ({ id: n.id, who: n.advocate_id, kind: smalls() ? n.kind || '' : '', bill: S.bills.find(b => b.id === n.bill_id) || null, body: n.body, day: dayOf(n), at: new Date(n.created_at).getTime(), fu: extras() && n.follow_up_on ? String(n.follow_up_on).slice(0, 10) : '' })), ...sampleTalks(l)];
// a follow-up clears by itself when its writer has logged a later talk with this lawmaker (S-10: no tick box)
const followUps = (l, talks) => talks.filter(t => t.fu && !talks.some(u => u.who === t.who && (u.day > t.day || (u.day === t.day && u.at > t.at))))
  .sort((a, b) => (mineId(b.who) - mineId(a.who)) || a.fu.localeCompare(b.fu));
function logEntries(l, talks) {
  const out = talks.map(t => ({ g: 'talks', day: t.day, at: t.at, t }));
  for (const a of D.asksOf(l)) out.push({ g: 'asks', day: dayOf(a.first), at: new Date(a.first.created_at).getTime(), b: a.b, ans: D.answerWords(a.last.answer) });
  for (const { b, d } of D.testimonyOf(l)) out.push({ g: 'testimony', day: new Date(d.filed_at).toLocaleDateString('en-CA', HST), at: new Date(d.filed_at).getTime(), b, to: D.plain(String(d.committee || '').split(/[/ ]+/).filter(Boolean).map(D.cname).join(' with ')) });
  return out.sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at);
}
// the closed Log: the newest 3; when none of them is a talk and a talk exists, the newest 2, a line for the gap, then the newest talk
function pickRows(entries, open, lf = 'all') {
  const shown = entries.filter(e => lf === 'all' || e.g === lf);
  if (open) return shown;
  const top = shown.slice(0, 3), ti = shown.findIndex(e => e.g === 'talks');
  if (top.some(e => e.g === 'talks') || ti < 0) return top;
  return [shown[0], shown[1], { gap: ti - 2 }, shown[ti]];
}
/** latestTalk(l, bills) -> the newest talk with them about one of these bills, as the Log has it ({ who, day, at, bill, ... }), or null.
 *  R-431 re-score L4: the ask's page says it in one line, so whoever holds the ask sees the chair was already called (act_ask.js talkLine).
 *  A talk saved with no bill is not counted: it is not known to be about the ask. */
export function latestTalk(l, bills = []) {
  const on = new Set(bills.filter(Boolean).map(b => String(b.id)));
  return talksOf(l).filter(t => t.bill && on.has(String(t.bill.id))).sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at)[0] || null;
}
/** talkWhen(t) -> when a talk was, to follow its sentence: "today 9:00 AM" (a talk saved today, for today), "yesterday", "on Fri, Mar 13" */
export function talkWhen(t) {
  const d = t.day, t0 = today();
  if (d === t0) return new Date(t.at).toLocaleDateString('en-CA', HST) === t0 ? dayTime(t.at) : 'today';
  return d === shift(-1) ? 'yesterday' : `on ${new Date(dayMs(d)).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: HST.timeZone })}`;
}
/** contactOf(l) -> the teammate who keeps in touch with them (practice: chosen here, else the viewer when they are among "Mine") */
export const contactOf = l => X.contact[l.id] ?? D.contactName(l, S.me);
/** logCount(l) -> how many entries the Log holds (the tests compare it with staff7's "Log · N") */
export const logCount = l => logEntries(l, talksOf(l)).length;

// ------------------------------------------------------------------ the card
const R = (k, v, act = '') => `<div class="law-nr"><p class="law-nk">${esc(k)}</p><div class="law-nv">${v}${act ? `<p class="law-na">${act}</p>` : ''}</div></div>`;
const Q = (label, act, extra = '') => btn({ label, kind: 'link', act, attrs: extra });
function formBtns(save = 'Save') {
  return `<div class="law-fb"><button class="btn quiet" type="submit">${esc(save)}</button>${btn({ label: 'Cancel', kind: 'link', act: 'law-form-x' })}</div>`;
}
function standRow(l) {
  const known = D.ourBills(l, S.me).all.filter(b => D.stanceValue(l, b) !== 'unknown');
  const set = Q('Set it on a bill', 'law-goto');
  if (!known.length) return R('Where they stand', `<p>Not known on any bill yet.</p>`, set);
  const list = known.slice(0, 4).map(b => `<li><b>${esc(D.stanceOf(l, b))}</b> on ${bn(b)}</li>`).join('');
  return R('Where they stand', `<ul class="law-stands">${list}${known.length > 4 ? `<li>and ${known.length - 4} more</li>` : ''}</ul>`, set);
}
function cardHTML(l, P, talks, nLog) {
  const stand = standRow(l);
  if (!extras()) return `<div class="law-nc">${stand}</div>`;
  const fus = followUps(l, talks), pins = pinsOf(l), cares = X.cares[l.id] || { tags: [], text: '' }, c = contactOf(l), f = P.form;
  const hasCares = cares.tags.length || cares.text, sur = D.surnameOf(l);
  if (!fus.length && !pins.length && !hasCares && !c && !nLog && !['contact', 'cares', 'line'].includes(f)) {
    return `<div class="law-nc"><div class="law-nr law-n1"><div class="law-nv"><p>Nothing is on file for ${esc(sur)} yet.</p><p class="law-na">${Q('Choose a contact', 'law-contact')}${Q('Add what they care about', 'law-cares')}${smalls() ? Q('Add a line', 'law-line') : ''}</p></div></div>${stand}</div>`;
  }
  const rows = [];
  if (fus.length) {
    const t0 = today();
    rows.push(R('Follow up', fus.map(t => `<p class="law-fu">${esc(whoName(t.who))} · Follow up${t.bill ? ' on ' + bn(t.bill) : ''} ${t.fu < t0 ? 'was due' : 'by'} <span class="nw">${esc(dateWords(t.fu))}</span>${mineId(t.who) ? ` · ${Q('Log a talk', 'law-talk', 'aria-label="Log your next talk with them"')}` : ''}</p>`).join('')));
  }
  const adding = f === 'line';
  const lines = pins.length ? `<ul class="law-pins">${pins.map(p => `<li><span>${esc(D.eCig(p.text))}</span> <span class="law-meta">${esc(whoName(p.who))} · ${esc(longDay(p.day))} · ${Q('Remove', 'law-pin-x', `data-id="${esc(p.id)}" aria-label="Remove the line: ${esc(D.eCig(p.text).slice(0, 40))}"`)}</span></li>`).join('')}</ul>` : `<p class="law-mut">Nothing pinned yet.</p>`;
  const lineForm = `<form class="law-form" data-form="line"><label for="lawLine">Add a line</label><textarea id="lawLine" rows="2" maxlength="200" aria-describedby="lawLineH"></textarea><p class="law-hint" id="lawLineH">Others on staff can read this. Write only what helps the next talk.</p>${formBtns()}</form>`;
  if (smalls()) rows.push(R('Good to know', adding ? lines + lineForm : lines, adding ? '' : Q('Add a line', 'law-line')));
  const caresForm = `<form class="law-form" data-form="cares"><label for="lawCareT">Topics <span class="law-opt">separate them with commas</span></label><input id="lawCareT" type="text" value="${esc(cares.tags.join(', '))}"><label for="lawCareN">In their words</label><textarea id="lawCareN" rows="3">${esc(cares.text)}</textarea>${formBtns()}</form>`;
  const caresView = hasCares ? `${cares.tags.length ? `<ul class="law-tags">${cares.tags.map(t => `<li>${esc(D.eCig(t))}</li>`).join('')}</ul>` : ''}${cares.text ? `<p class="law-words">${esc(D.eCig(cares.text))}</p>` : ''}` : `<p class="law-mut">Nothing written yet.</p>`;
  rows.push(R('Cares about', f === 'cares' ? caresForm : caresView, f === 'cares' ? '' : Q(hasCares ? 'Change it' : 'Add it', 'law-cares', 'aria-label="Change what they care about"')));
  const words = !c ? 'No one keeps in touch yet.' : c === S.me?.full_name || c === firstName(S.me?.full_name) ? 'You keep in touch.' : `${esc(firstName(c))} keeps in touch.`;
  const team = (S.advocates || []).filter(a => a.is_active !== false);
  const contactForm = `<form class="law-form" data-form="contact"><label for="lawCt">Our contact person</label><select id="lawCt"><option value="">No one yet</option>${team.map(a => `<option value="${esc(a.full_name)}"${a.full_name === c ? ' selected' : ''}>${esc(a.full_name)}</option>`).join('')}</select>${formBtns()}</form>`;
  rows.push(R('Our contact', f === 'contact' ? contactForm : `<p>${words}</p>`, f === 'contact' ? '' : Q(c ? 'Change' : 'Choose', 'law-contact', 'aria-label="Change our contact person"')));
  rows.push(stand);
  return `<div class="law-nc">${rows.join('')}</div>`;
}

// ------------------------------------------------------------------ the Log
function entryHTML(e) {
  const when = `<div class="law-ed"><b>${esc(longDay(e.day))}</b><span>${esc(ago(e.day))}</span></div>`;
  if (e.g !== 'talks') {
    const txt = e.g === 'asks' ? `Asked for a hearing · ${bn(e.b)} · ${esc(e.ans)}` : `Testimony sent · ${bn(e.b)}${e.to ? ' · to ' + esc(e.to) : ''}`;
    return `<li class="law-e law-e-sm" data-g="${e.g}">${when}<span class="law-ei">${ic(e.g === 'asks' ? 'gavel' : 'scroll-text')}</span><div class="law-ec"><p>${txt}</p></div></li>`;
  }
  const t = e.t, [word, icon] = KINDS[t.kind] || ['Talk', 'message-square'];   // a talk saved without a kind is a Talk: the button's and the filter's word (WALKF-6)
  return `<li class="law-e" data-g="talks">${when}<span class="law-ei">${ic(icon)}</span><div class="law-ec"><p class="law-eh"><b>${esc(word)}</b> · ${esc(whoName(t.who))}${t.bill ? ' · About ' + bn(t.bill) : ''}</p><p class="law-eb">${esc(D.eCig(t.body))}</p></div></li>`;
}
const FILTERS = [['all', 'All'], ['talks', 'Talks'], ['asks', 'Asks'], ['testimony', 'Testimony']];
function logHTML(P, entries) {
  const n = entries.length;
  if (!n) return `<div class="law-lh"><h3>Log</h3></div><p class="law-mut">Nothing logged yet.</p>`;
  const open = P.all, lf = open ? P.lf || 'all' : 'all', list = pickRows(entries, open, lf), cn = k => k === 'all' ? n : entries.filter(e => e.g === k).length;
  const filt = open ? `<div class="law-seg law-lf" role="group" aria-label="Show in the log">${FILTERS.map(([k, w]) => `<button type="button" data-lf="${k}" aria-pressed="${lf === k}">${w} <span class="count">${cn(k)}</span></button>`).join('')}</div>` : '';
  return `<div class="law-lh"><h3>Log <span class="count">${n}</span></h3>${filt}</div>`
    + (list.length ? `<ul class="law-tl">${list.map(e => e.gap ? `<li class="law-gap">${Q(`Show ${e.gap} more asks and testimony`, 'law-all', 'aria-expanded="false"')}</li>` : entryHTML(e)).join('')}</ul>` : `<p class="law-mut">Nothing of that kind yet.</p>`)
    + (n > 3 ? `<p class="law-more">${Q(open ? 'Show the last 3' : `Show all ${n}`, 'law-all', `aria-expanded="${open}"`)}</p>` : '');
}

/** notesHTML(l, P) -> the Notes section (an h2, the card, the Log). P: the page's state (form, all, lf). */
export function notesHTML(l, P) {
  const talks = talksOf(l), entries = logEntries(l, talks);
  return `<section class="law-sec law-notes" aria-labelledby="lawNotesH"><h2 class="law-h2" id="lawNotesH" tabindex="-1">Notes</h2>${cardHTML(l, P, talks, entries.length)}${logHTML(P, entries)}</section>`;
}

// ------------------------------------------------------------------ Log a talk (staff7/leg_talk.js, in staff8's look)
/** talkFormHTML(l, draft) -> the form that opens in place under the lawmaker's name */
// R-431 WALKF-2: the bills come in three groups, each by name: the ones now with them (as the page shows them, passed in), the person's own,
// then the team's other bills. With exactly one bill now with them, the form starts on it; a choice already made ("No bill" too) is kept.
// R-431 re-score L4: `from` is the bill (or bills) of the place the person came from (lawmaker_page.js cameFrom: an ask or other step, the
// chair's reply, a letter, a bill page). When exactly one of them is among the bills here, the form starts on it, ahead of the one bill now
// with them: called from SB 11's ask, the talk is about SB 11 without a press (staff7's form starts on "No bill", staff7/leg_talk.js:20).
export function talkFormHTML(l, d = {}, { now = [], from = [] } = {}) {
  d = d || {};
  const date = d.date || today(), byName = (a, b) => billText(a).localeCompare(billText(b), 'en', { numeric: true });
  const nowIds = new Set(now.map(b => String(b.id))), others = D.ourBills(l, S.me).all.filter(b => !nowIds.has(String(b.id)));
  const groups = [['Now with them', [...now].sort(byName)], ['Your bills with them', others.filter(b => D.isYours(b, S.me)).sort(byName)], ['The team’s other bills with them', others.filter(b => !D.isYours(b, S.me)).sort(byName)]];
  const here = new Set(groups.flatMap(g => g[1]).map(b => String(b.id))), came = [...new Set((from || []).filter(b => b && here.has(String(b.id))).map(b => String(b.id)))];
  const pick = String(d.bill !== undefined ? d.bill : came.length === 1 ? came[0] : now.length === 1 ? now[0].id : '');
  const opts = groups.filter(g => g[1].length).map(([w, bs]) => `<optgroup label="${esc(w)}">${bs.map(b => `<option value="${esc(b.id)}"${pick && pick === String(b.id) ? ' selected' : ''}>${esc(billText(b))}</option>`).join('')}</optgroup>`).join('');
  const kinds = smalls() ? `<div class="law-f"><p class="law-fl" id="lawKindL">Kind <span class="law-opt">optional</span></p><div class="law-seg law-kind" role="group" aria-labelledby="lawKindL">${KIND_OPTS.map(([k, w]) => `<button type="button" data-kind="${k}" aria-pressed="${d.kind === k}">${w}</button>`).join('')}</div></div>` : '';
  const fu = extras() ? `<div class="law-f"><label for="lawTalkFu">Follow up by <span class="law-opt">optional</span></label><div class="law-fr"><input type="date" id="lawTalkFu" value="${esc(d.fu || '')}" min="${esc(today())}" aria-describedby="lawTalkFuH"><span class="law-opt" id="lawTalkFuW">${d.fu ? esc(dateWords(d.fu)) : ''}</span></div><p class="law-hint" id="lawTalkFuH">It shows at the top of their notes until you log your next talk with them.</p></div>` : '';
  return `<form class="law-talk" id="lawTalk" data-form="talk" novalidate aria-labelledby="lawTalkH"><h2 class="law-fh" id="lawTalkH">Log a talk with ${esc(l.name)}</h2>${kinds}`
    + `<div class="law-f"><label for="lawTalkBody">What was said</label><textarea id="lawTalkBody" rows="4" aria-describedby="lawTalkHint">${esc(d.body || '')}</textarea><p class="law-hint" id="lawTalkHint">Write only what was said and their public role. Others on staff can read notes.</p></div>`
    + `<div class="law-f"><label for="lawTalkBill">About a bill <span class="law-opt">optional</span></label><select id="lawTalkBill"><option value="">No bill</option>${opts}</select></div>`
    + `<div class="law-f2"><div class="law-f"><label for="lawTalkDate">When</label><div class="law-fr"><input type="date" id="lawTalkDate" value="${esc(date)}" max="${esc(today())}"><span class="law-opt" id="lawTalkWhen">${esc(dateWords(date))}</span></div></div>${fu}</div>`
    + `<p class="law-err" id="lawTalkErr" role="alert" hidden></p>`
    + `<div class="acts"><button class="btn filled" type="submit" id="lawTalkSave"><span>Save the talk</span></button>${btn({ label: 'Cancel', kind: 'quiet', act: 'law-talk-x' })}</div></form>`;
}
/** readTalk(form) -> what the form holds now */
export const readTalk = f => ({ body: f.querySelector('#lawTalkBody')?.value || '', bill: f.querySelector('#lawTalkBill')?.value || '', date: f.querySelector('#lawTalkDate')?.value || '',
  fu: f.querySelector('#lawTalkFu')?.value || '', kind: f.querySelector('[data-kind][aria-pressed="true"]')?.dataset.kind || '' });
/** keepTalk(l, form): the words and choices are kept for the tab, and the dates are said in words beside their fields */
export function keepTalk(l, f) {
  const d = readTalk(f), w = f.querySelector('#lawTalkWhen'), fw = f.querySelector('#lawTalkFuW');
  if (w) w.textContent = d.date ? dateWords(d.date) : ''; if (fw) fw.textContent = d.fu ? dateWords(d.fu) : '';
  TALK[l.id] = d;
}
/** saveTalk(l, d, DB) -> the saved row and how to take it back (practice): staff7/leg_talk.js:39-47, the same call with the same fields */
export async function saveTalk(l, d, DB) {
  const row = await DB.addLegNote(l.id, d.bill || null, d.body.trim(), { metOn: d.date || null });
  if (DEMO) {   // practice: the row sits in memory; a day other than today is dated that day, so the Log puts it where it belongs
    if (d.date && d.date !== today()) row.created_at = new Date(d.date + 'T12:00:00-10:00').toISOString();
    if (d.fu) row.follow_up_on = d.fu;
    if (d.kind) row.kind = d.kind;
  }
  // live (R-432): the follow-up date is migration 206's column on the note; it goes on right after the note is saved. If that step fails the talk
  // stands (saving it again would write it twice), so the caller says the date did not save.
  let fuFailed = false;
  if (!DEMO && d.fu) { try { await DB.updateLegNote(row.id, { follow_up_on: d.fu }); } catch { fuFailed = true; } }
  delete TALK[l.id];
  const undo = () => { S.demoNotes = (S.demoNotes || []).filter(n => n.id !== row.id); for (const k of Object.keys(S.legNotes || {})) S.legNotes[k] = S.legNotes[k].filter(n => n.id !== row.id); };
  return { row, undo, fuFailed };
}
