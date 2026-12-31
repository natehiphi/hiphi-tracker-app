// Started and sent (R-414; Nate, 27 Nov 2026: the numbers belong in the newest app). A person comes here to see how many of the testimonies and emails that people begin on the public page they go on to send.
// The counts are the database's own (act_starts_weekly, migration 208): per week and kind, how often one was started and how often somebody said they sent it. Counts only, never who. It is read when the panel opens.
// It is looked up now and then and is nobody's work, so it stands under More and is on no first page.
import { DB, DEMO, S as db } from '../staff6/data.js';
import * as time from './time.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { can } from './can.js';
import './places.js';

const WEEKS = 12, FIRST = '2026-11-30', KINDS = [['testimony', 'Testimony', 'Testimony'], ['email', 'Emails to legislators', 'Emails']];      // each kind's name, and its short one for the table. FIRST: the first whole week in which starts were counted. A send before it had no start to stand beside
const noon = ymd => time.toT(`${ymd}T12:00:00-10:00`), thisMonday = () => -((time.weekday(0) + 6) % 7), few = n => n < 10;
let rows = null, state = 'none', readAt = 0;                                            // state: none, reading, ready, failed. After a failure it is read again only when somebody asks, or opens the panel anew

/** The practice copy's own numbers, made up: eight weeks from opening day to the practice Monday. */
const sample = () => Array.from({ length: 8 }, (_, w) => { const week = time.ymd(time.T(thisMonday() - 7 * w, 12)); return w ? [{ week, act: 'testimony', started: 7 + (w * 3) % 5, sent: 3 + w % 3 }, { week, act: 'email', started: 19 + (w * 5) % 7, sent: 12 + w % 5 }] : [{ week, act: 'email', started: 4, sent: 2 }]; }).flat();
async function read() {
  if (state === 'reading' || state === 'failed' || state === 'ready' && Date.now() - readAt < 6e4) return; const first = state !== 'ready'; if (first) state = 'reading'; readAt = Date.now();
  try { rows = DEMO ? sample() : (await DB.actStartsWeekly(WEEKS)).filter(r => String(r.week) >= FIRST); state = 'ready'; } catch (e) { console.warn('started and sent:', e?.message || e); if (first) state = 'failed'; }
  if (APP.leafId === 'starts') APP.redraw();
}
const zero = () => ({ started: 0, sent: 0 });
/** Once twelve weeks have passed since counting began, older weeks are not here any more, and the panel says so: it is never "nothing yet" after a session that was counted */
const full = () => !DEMO && time.ymd(time.T(thisMonday() - 7 * (WEEKS - 1), 12)) > FIRST;
/** every week from the first one that has a number (or all twelve) to this one, newest first; a week in which nothing happened is there too, with 0 */
function byWeek() {
  const at = new Map(); for (const r of rows) { const k = String(r.week).slice(0, 10), w = at.get(k) || { testimony: zero(), email: zero() }; if (w[r.act]) { w[r.act].started += r.started || 0; w[r.act].sent += r.sent || 0; } at.set(k, w); }
  const from = [...at.keys()].sort()[0], out = []; for (let d = thisMonday(), i = 0; from && i < WEEKS; d -= 7, i++) { const k = time.ymd(time.T(d, 12)); if (k < from && !full()) break; out.push([k, at.get(k) || { testimony: zero(), email: zero() }]); } return out;
}
const weekOf = k => { const t = noon(k), d = time.dayMonth(t); return time.dayOf(t) === thisMonday() ? 'This week' : `${d.n} ${d.month}${time.year(t) === time.year(0) ? '' : ` ${time.year(t)}`}`; };
// A share is said only when it can mean something, and in the words of what is known: they say so. Otherwise it says why there is none.
const share = x => !x.started && !x.sent ? '' : x.sent > x.started ? 'Some were started before these weeks' : few(x.started) ? 'Too few to give a share' : `${Math.round(100 * x.sent / x.started)}% say they sent it`;
const total = (l, k) => l.reduce((t, [, w]) => ({ started: t.started + w[k].started, sent: t.sent + w[k].sent }), zero());
const block = (name, x) => `<section class="st-one"><h2>${name}</h2><dl class="ps-pair"><div><dt>Started</dt><dd>${x.started}</dd></div><div class="ps-new"><dt>Sent</dt><dd>${x.sent}</dd></div></dl>${share(x) ? `<p>${share(x)}</p>` : ''}</section>`;
const table = l => `<h2 class="p-h" id="st-h">Week by week</h2><table class="st-weeks" aria-labelledby="st-h"><colgroup><col></colgroup><colgroup span="2"></colgroup><colgroup span="2"></colgroup><thead><tr><th scope="col" rowspan="2">Week of</th>${KINDS.map(([, , n]) => `<th scope="colgroup" colspan="2"><span>${n}</span></th>`).join('')}</tr><tr>${KINDS.map(() => '<th scope="col">Started</th><th scope="col">Sent</th>').join('')}</tr></thead>
  <tbody>${l.map(([k, w]) => `<tr><th scope="row">${weekOf(k)}</th>${KINDS.map(([a]) => `<td>${w[a].started}</td><td>${w[a].sent}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="p-none">Something started one week can be sent the next, so a week can show more sent than started.</p>`;
const HOW = 'A start counts when somebody opens the testimony helper on the public page, or an email about a bill to a committee chair or their own legislator. It counts as sent when they say they sent it. Some people send it and never tell us, so the real number may be higher.';     // 'email' and 'email_start' in pub/helper.js, bill.js and people.js. The step-by-step email to one's own legislators is another kind (act 'legislators') and has no start

K.place('starts', () => {
  queueMicrotask(read); const l = state === 'ready' ? byWeek() : [];
  return { title: 'Started and sent', tone: 'none', sub: l.length ? `Testimony and emails that people started on the public page ${full() ? `in the last ${WEEKS} weeks` : l.length > 1 ? `since the week of ${weekOf(l[l.length - 1][0])}` : 'this week'}, and how many they say they sent.${DEMO ? ' These are sample numbers.' : ''}` : 'Testimony and emails that people start on the public page, and how many they say they sent.',
    html: state === 'failed' ? `<p>The numbers could not be read.</p><button type="button" class="btn main" ${K.does('startsagain')}>Try again</button>` : state !== 'ready' ? '<p class="p-none pl-wait" role="status">Getting the numbers</p>'
      : l.length ? `<div class="st-two">${KINDS.map(([a, n]) => block(n, total(l, a))).join('')}</div><p class="p-none st-how">${HOW}</p>${table(l)}` : `<h2 class="p-h">${full() ? `Nothing counted in the last ${WEEKS} weeks` : 'Nothing counted yet'}</h2><p>${HOW}</p>` };
});
APP.verbs.startsagain = () => { state = 'none'; APP.redraw(); };
new MutationObserver(() => { if (state === 'failed' && document.querySelector('#leaf').hidden) state = 'none'; }).observe(document.querySelector('#leaf'), { attributes: true, attributeFilter: ['hidden'] });
APP.under.push({ id: 'starts', at: 'started', on: () => can.starts, name: 'Started and sent', may: () => can.starts && !!db.me && !window.HIPHI_WEEK, say: () => 'The public’s testimony and emails', words: 'numbers counts how many public page people testimony emails chair started begun sent share' });
