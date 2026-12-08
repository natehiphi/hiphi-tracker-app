// staff8/issue_session.js · owner: the Issues builder (R-430 spec section 8). The session page, opened from the list's first row: staff7's
// session sheet in staff8's look. For the issues on the list (mine, a teammate's or everyone's): the answer first (how many bills are at risk,
// how many hearings in the next 7 days), the session's deadlines on one track, the next deadline and the bills it touches, the other bills at
// risk, the next 7 days of hearings by day (each with our letter's state, opening the hearing), and what moved in the last 7 days. Reads only.
import { esc, btn, mark, stateMark, stateOf, avatar, row } from './parts.js';
import { advocate } from '../staff6/data.js';
import { roomName } from '../staff6/model.js';
import { daysTo } from '../staff7/words.js';
import { draftFor, leadIds } from '../staff7/bill_words.js';
import * as billsPage from './bills.js';   // read through a namespace: a renamed export there falls back to this page's own words
import { first, cmteWords } from '../staff7/steps.js';
import { weekOf, issueOfBill, billRow, n, tidy, dateWords, whenWords, clockOf, ymdOf, billHref, billName, billNo, isAmberRisk, movedWords, byNum } from './issue_model.js';

/** what the page keeps for this tab: the lists opened in full ("<view>|moved", "<view>|touch") */
export const sui = { open: new Set() };
const SHOW = 5;
const enc = encodeURIComponent;
const viewKey = v => v.code || 'mine';
const cap = s => String(s).replace(/^./, c => c.toUpperCase());

// one bill as a row of the list beside it: our name and its number, one line, and on Everyone's or a teammate's page the lead's initials
function billLi(b, sub, { view, set, href = '', hide = false }) {
  const issue = issueOfBill(set, b), id = leadIds(b, issue)[0], lead = id ? advocate(id) : null;
  const show = view.kind !== 'mine' && lead && !(view.kind === 'person' && lead.id === view.person.id);
  const right = show ? `${avatar(lead, { small: true })}<span class="vh">Led by ${esc(first(lead))}</span>` : '';
  return `<li${hide ? ' class="iss-x" hidden' : ''}>${row({ href: href || billHref(b), title: billName(b), no: billNo(b), sub, right })}</li>`;
}
// a bill's next date in the Bills page's own words (bills.js nextOf), so Bills, the issue page and this page never say it two ways; this
// page's own words (issue_model.js billRow) only if that is not there
const nextSub = (b, set, me, dl) => {
  const r = typeof billsPage.nextOf === 'function' ? billsPage.nextOf(b) : billRow(b, issueOfBill(set, b), me, dl).next;
  return `${r.kind ? mark(r.kind, r.words) : `<span>${esc(r.words)}</span>`}${r.rest ? ` <span class="iss-rest">· ${esc(r.rest)}</span>` : ''}`;
};
// five rows, and a button that shows the rest in place
function listOf(key, items, li) {
  const open = sui.open.has(key), more = items.length - SHOW;
  return `<ul class="iss-rows" id="sl-${esc(key.replace(/[^a-z]/gi, ''))}">${items.map((x, i) => li(x, i >= SHOW && !open)).join('')}</ul>`
    + (more > 0 && !open ? `<p class="iss-more">${btn({ label: `Show ${more} more`, kind: 'link', attrs: `data-more="${esc(key)}"` })}</p>` : '');
}

// the session's deadlines on one track: passed ones filled, the next one marked, the ones none of these bills waits on quiet
function trackHTML(ses) {
  const rows = ses.rows || []; if (rows.length < 2) return '';
  const today = ymdOf(Date.now()), next = rows.findIndex(r => r.date >= today);
  return `<ol class="iss-track" aria-label="The session’s deadlines">${rows.map((r, k) => {
    const done = r.date < today, now = k === next, off = !done && !(ses.touch.get(r.key) || []).length;
    const cls = [done ? 'done' : now ? 'now' : '', off ? 'off' : ''].filter(Boolean).join(' ');
    return `<li${cls ? ` class="${cls}"` : ''}${now ? ' aria-current="step"' : ''}><b>${esc(r.label)}</b><span>${esc(dateWords(r.date))}</span>${done ? '<span class="vh">, passed</span>' : now ? '<span class="vh">, the next one</span>' : ''}</li>`;
  }).join('')}</ol>`;
}

/** sessionHTML({ view, m, ctx, h1 }) -> the session page (inside the pane's .wrap). m: issue_model.js listModel; h1: its answer is the page's h1
 *  (else an h2 beside the list's h1). */
export function sessionHTML({ view, m, ctx, h1 = true }) {
  const H = h1 ? 'h1' : 'h2', me = ctx.me, ses = m.ses, set = m.set, nx = ses.next, wk = weekOf(ses), mate = view.kind === 'person' ? view.person : null, vk = viewKey(view);
  const whose = view.kind === 'mine' ? 'your bills' : view.kind === 'all' ? 'everyone’s bills' : `${first(mate)}’s bills`;
  const opt = { view, set };
  const hn = wk.hearings.length, rn = wk.risk.length;
  const answer = `${rn ? `${n(rn, 'bill', 'bills')} at risk` : 'Nothing at risk'} · ${hn ? n(hn, 'hearing', 'hearings') : 'no hearings'} in the next 7 days`;
  const sub = wk.total ? `${wk.alive} of ${n(wk.total, 'bill', 'bills')}${view.kind === 'mine' ? ' on your issues' : mate ? ` on ${first(mate)}’s issues` : ''} still alive.` : 'No bills on these issues yet.';
  let h = `<header class="iss-top"><p class="kick">${esc(view.kind === 'mine' ? 'The session' : `The session · ${cap(whose)}`)}</p><${H} class="iss-h" id="issPaneH">${esc(answer)}</${H}><p class="iss-desc">${esc(sub)}</p></header>`;
  h += trackHTML(ses);

  // the next deadline and the bills it touches, at risk first
  const touched = nx ? nx.touched.slice().sort((p, q) => (isAmberRisk(q) - isAmberRisk(p)) || byNum(p, q)) : [];
  if (nx) {
    h += `<section class="iss-sec" aria-labelledby="sNextH"><h2 class="iss-sec-h" id="sNextH">Next deadline: ${esc(nx.row.label)}</h2><p class="iss-when">${esc(whenWords(nx.row.date))}</p><p class="iss-says">${esc(nx.row.says)}</p>`
      + (touched.length ? listOf(`${vk}|touch`, touched, (b, hide) => billLi(b, nextSub(b, set, me, nx.row), { ...opt, hide })) : `<p class="quietline">It touches none of ${esc(whose)}.</p>`) + '</section>';
  } else h += `<section class="iss-sec"><p class="quietline">The session has ended.</p></section>`;

  // the other bills at risk
  const inTouch = new Set(touched.map(b => b.id)), also = wk.risk.filter(b => !inTouch.has(b.id));
  if (also.length) h += `<section class="iss-sec" aria-labelledby="sAlsoH"><h2 class="iss-sec-h" id="sAlsoH">Also at risk</h2><ul class="iss-rows">${also.map(b => billLi(b, nextSub(b, set, me, nx?.row || null), opt)).join('')}</ul></section>`;

  // the hearings of the next 7 days, under their days; each row opens the hearing, with our letter's state
  h += `<section class="iss-sec" aria-labelledby="sHearH"><h2 class="iss-sec-h" id="sHearH">Next 7 days</h2>`;
  if (!hn) h += `<p class="quietline">No hearings for ${esc(whose)} in the next 7 days.</p>`;
  else {
    const days = [];
    for (const x of wk.hearings) { const d = ymdOf(x.h.scheduled_at), g = days[days.length - 1]; if (g && g.d === d) g.rows.push(x); else days.push({ d, rows: [x] }); }
    h += days.map(g => {
      const k = daysTo(g.d), label = k === 0 ? `Today · ${dateWords(g.d)}` : k === 1 ? `Tomorrow · ${dateWords(g.d)}` : dateWords(g.d);
      return `<h3 class="kick iss-day">${esc(label)}</h3><ul class="iss-rows">${g.rows.map(({ h: hr, b }) => {
        const st = stateOf(draftFor(hr, b) || null, b, hr) || stateOf(null, b, hr), room = roomName(hr.room);
        const where = `<b class="iss-time">${esc(clockOf(hr.scheduled_at))}</b> · ${esc(tidy(cmteWords(hr.committee)))}${room ? ` · ${esc(tidy(room))}` : ''}`;
        return billLi(b, `${where}${st ? ` <span class="iss-st"><span aria-hidden="true">· </span>${stateMark(st.key, { small: true })}</span>` : ''}`, { ...opt, href: `#/hearing/${enc(hr.id)}` });
      }).join('')}</ul>`;
    }).join('');
  }
  h += '</section>';

  // what moved in the last 7 days: five rows and a button for the rest
  if (wk.moved.length) h += `<section class="iss-sec" aria-labelledby="sMovedH"><h2 class="iss-sec-h" id="sMovedH">Moved in the last 7 days</h2>`
    + listOf(`${vk}|moved`, wk.moved, (b, hide) => billLi(b, `<span>${esc(movedWords(b))}</span> <span class="iss-rest">· ${esc(dateWords(String(b.last_action_date).slice(0, 10)))}</span>`, { ...opt, hide })) + '</section>';
  return h;
}

/** bindSession(root): "Show N more" opens the rest of its list in place, and stays open for the tab */
export function bindSession(root) {
  root.querySelectorAll('[data-more]').forEach(bt => bt.addEventListener('click', () => {
    const key = bt.dataset.more, list = bt.closest('.iss-more')?.previousElementSibling;
    sui.open.add(key);
    const first = list?.querySelector('li.iss-x[hidden]');
    list?.querySelectorAll('li.iss-x').forEach(li => { li.hidden = false; });
    bt.closest('.iss-more')?.remove();
    first?.querySelector('a')?.focus();
  }));
}
