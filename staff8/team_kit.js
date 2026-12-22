// staff8 · Team's small shared pieces (R-431): the names, the message box, the list of people to pick from, and the calm "not here" page.
// Nothing here writes. The words are staff7's (team_data.js messageBoxHTML, team.js giveSheet); only the look is staff8's.
import { S, advocate, leadsLiveOn } from '../staff6/data.js';
import { t6Fresh } from '../staff6/today.js';
import { stepsFor, homeRows, laterRows, billName as billWords, billNo } from '../staff7/steps.js';
import { pn, leadsWords, people, leadMessages } from '../staff7/team_data.js';
import { billRef } from '../staff6/model.js';
import { backBar, btn, esc, ic, avatar, tabs, stepWhen, isOffered } from './parts.js';

export const enc = encodeURIComponent;
export { pn };
// Live, the database merges a change made again by the same person within 10 seconds into the first: the toast's Undo ends before that window does (staff7/team.js undoMs)
export const undoMs = () => (leadsLiveOn() ? 8000 : 10000);
export const billHref = b => `#/bill/${enc(billRef(b))}`;
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** teamTabs(view) -> the two ways to look at the team: 'one' | 'many' */
export const teamTabs = view => tabs([{ label: 'One at a time', href: '#/team', on: view === 'one' }, { label: 'Many at once', href: '#/team/many', on: view === 'many' }], { label: 'How to look at the team' });
/** groupHead(id, label, n) -> a list's group label in the one style the Issues page uses (staff8/issue_list.js and issues.css: .iss-gh and
 *  .iss-n; R-431 review CR-7): the small-capital kicker at 700, then the count after " · " ("LATE OR DUE WITHIN A DAY · 6"). data-n holds the number. */
export const groupHead = (id, label, n) => `<h2 class="kick team-gh" id="${esc(id)}">${esc(label)} <span class="team-n" data-n="${n}">· ${n}</span></h2>`;
/** setLabel(button, words): parts.js btn() keeps its words in a span */
export const setLabel = (el, words) => { if (!el) return; const s = el.querySelector('span'); if (s) s.textContent = words; else el.textContent = words; };

/** msgBox(msgs) -> the words each person is sent ([{ who, text }], team_data.js leadMessages / putBackMessages), and whether anything is sent */
export const msgBox = msgs => (msgs && msgs.length
  ? `<section class="team-msgs" aria-label="What each person is told">${msgs.map(m => `<div class="team-msg"><p class="team-msg-to">In Slack, to ${esc(pn(m.who))}</p><p>${esc(m.text)}</p></div>`).join('')}`
    + `<p class="team-fnote">${leadsLiveOn() ? 'Slack sends this within about five minutes, to a teammate who has Slack messages on.' : 'On the practice copy nothing is sent.'}</p></section>`
  : '');

/** pickList(list, pick, { flag, labelledby, label }) -> the people to choose from, one of them chosen. flag(a) -> quiet words under a name ('' for none). */
export function pickList(list, pick, { flag = () => '', labelledby = '', label = '' } = {}) {
  const rows = list.map(a => {
    const on = a.id === pick, f = flag(a);
    return `<li><button class="team-who${on ? ' on' : ''}" type="button" role="radio" aria-checked="${on}" data-id="${esc(a.id)}" data-name="${esc(pn(a))}">${avatar(a, { small: true })}`
      + `<span class="team-who-n"><b>${esc(pn(a))}</b><span class="team-who-l">${esc(leadsWords(a))}</span>${f ? `<span class="team-flag">${ic('flag')}<span>${esc(f)}</span></span>` : ''}</span>`
      + `<span class="team-who-t">${ic('check')}</span></button></li>`;
  }).join('');
  return `<ul class="team-pick" role="radiogroup"${labelledby ? ` aria-labelledby="${esc(labelledby)}"` : ` aria-label="${esc(label)}"`}>${rows}</ul>`;
}
/** bindPick(root, onPick): a click chooses one person; onPick(id, name) */
export function bindPick(root, onPick) {
  const all = [...root.querySelectorAll('.team-who')];
  all.forEach(g => g.addEventListener('click', () => {
    all.forEach(o => { const act = o === g; o.classList.toggle('on', act); o.setAttribute('aria-checked', String(act)); });
    onPick(g.dataset.id, g.dataset.name);
  }));
}

/** gonePage(ctx, h1, sub, { title, home }) -> a calm page for something that is not there any more; Back skips it (the frame reads `gone`) */
export const gonePage = (ctx, h1, sub = '', { title = 'Not found', home = false } = {}) => ({
  title, gone: true,
  html: `<div class="wrap reading team">${backBar(ctx)}<div class="msg"><h1>${esc(h1)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}`
    + `<p class="msg-acts">${home ? btn({ label: 'Go to Home', kind: 'quiet', href: '#/', icon: 'house' }) : btn({ label: 'Open Team', kind: 'quiet', href: '#/team', icon: 'users' })}</p></div></div>`,
});

// ---------------------------------------------------------------------------------- what a lead change leaves where it was (R-431 final fix F3)
// A lead change moves the bill, not the steps people hold on it: the writer keeps the letter, as in staff7 (moving steps with the lead is Nate's
// call). So the done page says which open steps stay with someone else, and the new lead's message names the bill's real next open step, from
// the steps model (staff7/steps.js stepsFor, the model every Home reads), never a stage the bill may not be at. Every time in these words is
// parts.js stepWhen, the one phrase Home, the bill page and the step pages say (R-431 last pass, X7).
/** openSteps(billIds, { orphans }) -> every open step on these bills, as the steps model has it now, each once: [{ s, holders, bills }].
 *  bills: which of these bills the step is on (an ask to one committee can name several). A File step whose letter is held is left out
 *  (parts.js isOffered: nobody files it until it is checked; its checker has Check your testimony, which is listed). A step nobody holds
 *  (stepsFor's orphan, which only reaches the issue lead or the admins) is left out too, unless orphans is true: then it is listed with no
 *  holders. Work it out right after the change and keep it: it asks every person's steps, as Team's late list does. */
export function openSteps(billIds, { orphans = false } = {}) {
  const ids = new Set(billIds), by = new Map();
  for (const a of people()) for (const s of stepsFor(a)) {
    if ((s.orphan && !orphans) || !isOffered(s)) continue;
    const on = (s.members ? s.members.map(m => m.bill) : [s.bill]).filter(b => b && ids.has(b.id));
    if (!on.length) continue;
    const e = by.get(s.id) || by.set(s.id, { s, holders: [], bills: on }).get(s.id);
    if (!s.orphan && !e.holders.some(x => x.id === a.id)) e.holders.push(a);
  }
  t6Fresh();   // stepsFor leaves the current app's list worked out for the last person; the next reader asks for it again (team_data.js lateSteps)
  return [...by.values()];
}
const joinWith = (list, last) => (list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} ${last} ${list[list.length - 1]}`);
const nosOf = bills => joinWith(bills.map(billNo), 'and');
const verbIn = v => (/\?$/.test(v) ? `“${v}”` : v);   // "Did we file?" inside a sentence
/** whenWords(step) -> parts.js stepWhen(step): "late, still accepted until today 1:10 PM", "due now: the Capitol’s deadline is today 2:00 PM",
 *  "due today 10:00 AM", "past due since today 9:00 AM", or '' for a step with no time. Kept for any caller; it is the rule's phrase, never its own. */
export const whenWords = s => stepWhen(s);
/** nextOpen(after, billId) -> the bill's next open step in Home's order (staff7/steps.js homeRows, then laterRows) among openSteps' entries
 *  ({ s, holders, bills }), or null when none is open. */
export function nextOpen(after, billId) {
  const on = (after || []).filter(e => e.bills.some(x => x.id === billId)), steps = on.map(e => e.s), nx = homeRows(steps)[0] || laterRows(steps)[0];
  return nx ? on.find(e => e.s === nx) || null : null;
}
/** nextWords(entry, { me }) -> "Resubmit testimony, late, still accepted until today 1:10 PM": the step and its time (stepWhen), for "Next:". */
export const nextWords = (e, { me } = {}) => { const when = e ? stepWhen(e.s, me === undefined ? {} : { me }) : ''; return e ? `${verbIn(e.s.verb)}${when ? `, ${when}` : ''}` : ''; };
/** stayLines(after, to, me) -> the open steps on the changed bills that stay with someone other than the new lead, one plain sentence each
 *  ("Kris still has Resubmit testimony on HB 1562, late, still accepted until today 1:10 PM. James has it too."), as [{ text, askKey, nos }]:
 *  the words stayHTML shows, for a toast or a line elsewhere (the bill page's own lead change). The steps model gives the new lead a letter's
 *  steps as well while its writer keeps them, so such a line ends "James has it too." askKey: an ask to a chair, which can be given too
 *  (staff7/do_reply.js giveStep, Team's #/give/<ask key>). [] when every open step is with the new lead alone, or none is open. */
export function stayLines(after, to, me) {
  return (after || []).filter(e => e.holders.some(a => a.id !== to?.id)).map(e => {
    const others = e.holders.filter(a => a.id !== to?.id), mine = others.some(a => a.id === me?.id);
    const names = [...(mine ? ['you'] : []), ...others.filter(a => a.id !== me?.id).map(pn)], who = joinWith(names, 'and').replace(/^./, c => c.toUpperCase());
    const too = e.holders.some(a => a.id === to?.id) ? ` ${to.id === me?.id ? 'You have' : `${pn(to)} has`} it too.` : '', when = stepWhen(e.s, { me }), nos = nosOf(e.bills);
    return { text: `${who} still ${mine || names.length > 1 ? 'have' : 'has'} ${verbIn(e.s.verb)} on ${nos}${when ? `, ${when}` : ''}.${too}`, askKey: e.s.askKey || '', nos };
  });
}
/** stayHTML(after, to, me) -> stayLines as the done page's box, "Open steps that stay where they are", with "Give this ask to…" beside an ask.
 *  '' when there is no line. */
export function stayHTML(after, to, me) {
  const rows = stayLines(after, to, me);
  if (!rows.length) return '';
  const li = rows.map(r => `<li><span>${esc(r.text)}</span>${r.askKey ? ` ${btn({ label: 'Give this ask to…', kind: 'link', href: `#/give/${enc(r.askKey)}`, attrs: `aria-label="Give the ask on ${esc(r.nos)} to someone"` })}` : ''}</li>`).join('');
  return `<section class="team-stay" aria-labelledby="teamStayH"><h2 class="kick team-gh" id="teamStayH">Open steps that stay where they are</h2><ul>${li}</ul></section>`;
}
/** giveMessages(recs, after) -> staff7's leadMessages (team_data.js:171), with one change (R-431 final fix F3): staff7 tells the new lead of one
 *  bill "Next: Write testimony, due …" from the bill's stage (team_data.js billFacts), even when no such step is open. Here "Next:" is the bill's
 *  next open step in the steps model (nextOpen), its time in stepWhen's words as the new lead reads them, and who else has it ("Kris has it
 *  too": the writer keeps a letter's steps); with no open step "Next:" is left out. Every other word is staff7's. */
export function giveMessages(recs, after) {
  const out = leadMessages(recs);
  if (recs.length !== 1 || !out.length) return out;
  const by = advocate(recs[0].by), to = advocate(recs[0].to), b = (S.bills || []).find(x => x.id === recs[0].bill_id);
  if (!by || !to || !b || by.id === to.id || out[0].who?.id !== to.id) return out;   // a take tells no new lead; staff7 puts the new lead's first
  const e = nextOpen(after, b.id), others = e ? e.holders.filter(a => a.id !== to.id) : [], too = e && others.length < e.holders.length ? ' too' : '';
  const next = e ? ` Next: ${nextWords(e, { me: to })}.${others.length ? ` ${joinWith(others.map(pn), 'and')} ${others.length > 1 ? 'have' : 'has'} it${too}.` : ''}` : '';
  out[0] = { who: to, text: `${pn(by)} gave you ${billWords(b)} ${billNo(b)}.${next}` };   // "X HB 1562": team_data.js ref (line 169), private there
  return out;
}
