// Look 4 (R-412): the topic page (N4: Tobacco, Nicotine & Alcohol) and, with today's content, the single-issue page.
// The category route draws the look-4 hero (its drawing, "Follow all of it, and new ones") and the issues as the kit's rows, grouped by what
// each needs from people: "Needs voices this week", then the hearings and waits, and the ones with nothing moving folded last. The data, the
// follow buttons and their wiring are today's (pub/rec/issue.js default.wire finds .rc-cat and the data-fdcat / data-fdunfollowcat buttons);
// the status of each issue is worked out as rec/issue.js issueStatus does, in the kit's day-first words (dueLine). The issue route is
// today's module unchanged (not drawn in the mockups): the frame draws the plain look-4 top bar and kit.css restyles it.
import { S, esc, icon, sessionInfo, catOf, issuesIn, issueFollowed, issuePos, posInfo, hearingsOf, openActions, hiT, hearingWhen, dateLong, stopOf, plainStatus } from '../core.js';
import { issueScene, issueMark, loadMarks } from '../art.js';
import { moving, becameLaw, byUrgency, billsOfIssue, issueOrder } from '../mybills.js';
import { t } from '../i18n.js';
import { hero, heroTop, roundButton, sectionHead, deadlineState, dueLine } from './kit.js';
import base from '../rec/issue.js';
import { issuePage, rememberFold } from './issue.js';

await loadMarks();   // the issue marks (practice copy only until Nate says yes to them); rows draw none without them
const offSeason = () => sessionInfo().phase !== 'in';

// One issue's status, in Home's order: g 0 testimony due this week, 1 a hearing ahead, 2 waiting for a hearing, 3 moving otherwise, 4 nothing moving.
function statusOf(i) {
  const bills = billsOfIssue(i), now = Date.now();
  if (offSeason()) { const yr = sessionInfo().recapYear; return bills.some(becameLaw) ? { g: 0, text: `Became law in ${yr}` } : { g: bills.length ? 1 : 2, text: bills.length ? `Did not advance in ${yr}` : `No bills in ${yr}` }; }
  const live = bills.filter(moving); if (!live.length) return { g: 4, text: bills.length ? 'Did not advance this year' : 'No bills on it yet' };
  const hs = live.flatMap(hearingsOf), due = openActions(live, hs).filter(x => !x.late && x.h.testimony_deadline && Date.parse(x.h.testimony_deadline) - now < 7 * 864e5)[0];
  if (due) return { g: 0, tt: Date.parse(due.h.testimony_deadline), text: dueLine(deadlineState({ due: due.h.testimony_deadline, hearing: due.h.scheduled_at }), true) || `Testimony due ${hearingWhen(due.h.testimony_deadline)}`, amber: true };
  const h = hs.filter(x => x.status !== 'cancelled' && Date.parse(x.scheduled_at) > now).sort((x, y) => x.scheduled_at.localeCompare(y.scheduled_at))[0];
  if (h) return { g: 1, tt: Date.parse(h.scheduled_at), text: `Hearing ${hearingWhen(h.scheduled_at)}` };
  const w = live.map(stopOf).filter(st => st.phase === 'committee' && st.hearingState === 'none' && st.deadline && !st.deadline.missed).sort((x, y) => String(x.deadline.date).localeCompare(String(y.deadline.date)))[0];
  if (w) return { g: 2, tt: hiT(w.deadline.date), text: dueLine(deadlineState({ needsBy: String(w.deadline.date).slice(0, 10) })) || `Needs a hearing by ${dateLong(w.deadline.date + 'T12:00:00-10:00')}` };
  return { g: 3, text: plainStatus(byUrgency(live)[0]).short };
}
// HIPHI's side ends the line only where it is not simply "supports", as today's rows do (A-14).
function sideOf(i) {
  const bills = billsOfIssue(i), live = offSeason() ? [] : bills.filter(moving), p = issuePos(live.length ? live : bills, i);
  return p && !/support/.test(p) ? posInfo({ hiphi_position: p })?.text || '' : '';
}
export const issuesMoving = key => offSeason() ? 0 : issuesIn(key).filter(i => statusOf(i).g < 4).length;   // Find's best match says the same number
const rowOf = ({ i, st }, quietRow) => {
  const side = sideOf(i), on = issueFollowed(i);
  return `<a class="l4-row" href="#/issue/${esc(i.slug)}"><span class="l4-mark">${issueMark(i, { size: 44 })}</span><span class="l4-row-text"><span class="l4-row-t">${esc(i.name)}</span>
    ${quietRow && st.text === 'Did not advance this year' ? '' : `<span class="l4-row-s${st.amber ? ' amber' : ''}">${esc(st.text)}</span>`}${on ? `<span class="l4-row-s l4t-on">${icon('check', { size: 16 })}${esc(t('Following'))}</span>` : ''}${side ? `<span class="l4-row-s l4t-side">${esc(side)}</span>` : ''}</span><span class="l4-chev">${icon('chevron-right', { size: 20 })}</span></a>`;
};
const section = (title, xs) => xs.length ? `<section class="l4-section l4t-sec">${sectionHead(title)}<div class="l4-list">${xs.map(x => rowOf(x)).join('')}</div></section>` : '';

function topic(r) {
  const c = catOf(r.key); if (!c) return null;
  const all = issueOrder(issuesIn(c.key)).map((i, n) => ({ i, n, st: statusOf(i) })).sort((x, y) => x.st.g - y.st.g || (x.st.tt ?? Infinity) - (y.st.tt ?? Infinity) || x.n - y.n);
  const whole = S.catFollows.has(c.key), live = all.filter(x => x.st.g < 4), quiet = all.filter(x => x.st.g === 4);
  const at = g => live.filter(x => x.st.g === g);
  const moved = offSeason() ? 0 : live.length;
  const names = quiet.length > 3 ? t('{a}, {b} and {n} more', { a: quiet[0].i.name, b: quiet[1].i.name, n: quiet.length - 2 }) : quiet.map(x => x.i.name).join(', ');
  const scene = issueScene(c.key);
  const follow = whole
    ? `<p class="l4t-following" id="rc-catok" tabindex="-1">${icon('circle-check', { size: 20 })}<span>${esc(t('You follow all of it'))}</span><button type="button" class="l4t-stop" data-fdunfollowcat="${esc(c.key)}" aria-label="${esc(t('Stop following all of {name}', { name: c.name }))}">${esc(t('Stop'))}</button></p>`
    : `<button type="button" class="l4t-follow" data-fdcat="${esc(c.key)}" aria-label="${esc(t('Follow all of {name}, and new issues in it', { name: c.name }))}">${esc(t('Follow all of it, and new ones'))}</button>`;
  const body = `<h1 class="l4-h1 l4t-h1">${esc(c.name)}</h1>${c.description ? `<p class="l4-lede l4t-lede">${esc(c.description)}</p>` : ''}${moved ? `<span class="l4-kicker">${esc(moved === 1 ? t('1 issue moving') : t('{n} issues moving', { n: moved }))}</span>` : ''}${follow}${scene ? `<div class="l4t-scene" aria-hidden="true">${scene}</div>` : ''}`;
  const groups = offSeason() ? section(t('Issues'), all)
    : `${section(t('Needs voices this week'), at(0))}${section(t('Hearing scheduled'), at(1))}${section(t('Waiting for a hearing'), at(2))}${section(t('Still moving'), at(3))}`;
  const fold = quiet.length ? `<details class="l4t-fold" data-l4t-fold="${esc(c.key)}"${(S.l4tFold?.[c.key] ?? !live.length) ? ' open' : ''}><summary><span class="l4-row-text"><span class="l4-row-t">${esc(t('Nothing moving this year'))}</span><span class="l4-row-s">${esc(names)}</span></span><span class="l4-chev">${icon('chevron-down', { size: 20 })}</span></summary><div class="l4-list">${quiet.map(x => rowOf(x, true)).join('')}</div></details>` : '';
  const empty = all.length ? '' : `<p class="l4t-empty">${esc(t('Nothing in {name} yet. Follow it, and new issues come to you as HIPHI takes them up.', { name: c.name }))}</p>`;
  return `<div class="rc-cat l4t">${hero({ top: heroTop({ back: { href: '#/find', label: t('Back to Find') }, right: roundButton('search', t('Search'), { href: '#/find?focus=1' }) }), body })}<div class="l4t-main">${groups}${empty}${fold}</div></div>`;
}

export default {
  ...base,
  ownTop: r => r?.name === 'category' ? !!catOf(r.key) : r?.name === 'issue' && !!S.issueBySlug.get(r.slug),
  render(r) {
    if (r.name === 'category') return topic(r) || base.render(r);
    const html = base.render(r);   // today's page decides what is shown; look 4 draws it again with the kit (pub/l4/issue.js)
    return issuePage(html, r, S.issueBySlug.get(r.slug)) || html;
  },
  wire(r) {
    base.wire(r);
    // The topic's fold of quiet issues stays as the person left it for the visit, so Back to the topic finds it open again.
    document.querySelectorAll('[data-l4t-fold]').forEach(d => d.addEventListener('toggle', () => { (S.l4tFold ??= {})[d.dataset.l4tFold] = d.open; }));
    document.querySelectorAll('[data-l4i-fold]').forEach(d => d.addEventListener('toggle', () => rememberFold(d.dataset.l4iFold, d.open)));
  },
};
