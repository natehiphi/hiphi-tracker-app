// staff8 · public mode's shared pieces (R-431): the mode mark every public-mode page wears, the preview card, and the small helpers the
// four pages share. Public mode is the ONE place in staff8 that changes the public site (design rule S-8); the mark says so on every page
// and always carries a plain way out, "Leave public mode". The rules and the words are the data layer's and staff7/public_data.js's.
import { S, advocate, pubPoints, isLiveBill } from '../staff6/data.js';
import { billName as nameWords, billNo } from '../staff7/steps.js';
import { BAND, LEAVE_PUBLIC, PREVIEW_HEAD, PREVIEW_TAG, NOW_LEGISLATURE, OTHER_LABELS, adminFirst } from '../staff7/public_data.js';
import { esc, ic, backBar, dayTime } from './parts.js';
import { tidy } from './issue_model.js';   // "and", never "&", and "e-cigarettes": the issue page's own words (R-431 review WALKA-9)

export const TEN = 10000;
export const enc = encodeURIComponent;
export const $ = id => document.getElementById(id);
export const txt = v => String(v ?? '').trim();
export const normNo = s => String(s ?? '').replace(/\s/g, '').toUpperCase();
export const findBill = no => (S.bills || []).find(x => normNo(x.bill_number) === normNo(no)) || null;
export const firstOf = (id, none = 'someone') => { const a = id ? advocate(id) : null; return (a?.full_name || '').split(' ')[0] || none; };
export const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
export const WORD_KEYS = ['nickname', 'public_summary', 'talking_points', 'public_action', 'public_action_until'];
/** the bill's name and number as plain words: "Disposable e-cigarette ban · HB 1523" */
export const billWords = b => `${nameWords(b)} · ${billNo(b)}`;
// R-431 review WALKA-9: an issue's or a list's name and an issue's topic read the way the rest of staff8 writes them, "and", never "&"
// (issue_model.js tidy, as the issue page does); only the preview keeps the public site's own spelling ("Food & Nutrition").
/** an issue's or a list's name as staff read it: "Food and water at school" */
export const itemName = row => tidy(row?.name || row?.title || '');
/** a topic (an issue's category key) as staff read it: "Food and Nutrition"; '' when the key is not one of the topics */
export const topicLabel = key => tidy((S.categories || []).find(c => c.key === key)?.name || '');
/** a field's name on a change: staff8 calls an issue's category its topic (public_issue.js, issue_new.js) where staff7 says "Category" */
export const fieldLabel = k => k === 'category' ? 'Topic' : OTHER_LABELS[k] || 'Other words';
/** staff8's own addresses for public mode's pages */
export const billHref = b => `#/public/bill/${enc(normNo(b.bill_number))}`;
export const changeHref = id => `#/public/change/${enc(id)}`;
export const trackerBill = b => `#/bill/${enc(normNo(b.bill_number))}`;
/** What the public site holds for a bill now, in the form's shape. */
export const publicWords = b => ({ nickname: txt(b.nickname), public_summary: txt(b.public_summary), talking_points: pubPoints(b), public_action: txt(b.public_action), public_action_until: txt(b.public_action_until) });

// A page's own redraw keeps the page's state (what was typed, an open note); any other drawing (a new address, the toast's Undo) reads
// the data again. keep.on is true only while repaint() runs.
export const keep = { on: false };
/** repaint(ctx, focusId, { scroll }): draw this page again in place, then put the focus on focusId (else the heading). */
export function repaint(ctx, focusId = 'pubH1', { scroll = false } = {}) {
  keep.on = true;
  try { ctx.refresh(); } finally { keep.on = false; }
  const el = $(focusId) || $('pubH1'); if (el) el.focus({ preventScroll: !scroll });
}

// ---- the days and times, said the way every staff8 page says them (R-431 review WALKL-2): "today 1:10 PM", "tomorrow 9:00 AM", "Sun 1:10 PM".
// staff7/public_data.js says a day by its weekday alone (its hst, line 14), so on a Monday "Mon 1:10 PM" read as next Monday; staff7's file
// stays as it is, and staff8's lines are built here with staff8's own day words (parts.js dayTime, the letter page's).
const ms = t => new Date(t).getTime();
/** dayOnly(t) -> "today", "tomorrow", "Wed", "Mon, Mar 23": the day without its time (a list row's "Hearing today") */
export const dayOnly = t => dayTime(t).replace(/,? \d{1,2}:\d{2}\s?[AP]M$/, '');
/** "Hearing Wed 1:00 PM. The public can send testimony until tomorrow 1:00 PM." Public mode says whose time this is, the public's (the
 *  Capitol's deadline): "testimony due" is the team's own earlier time on Home and the letter page, so it is never said here (R-431 review
 *  F9: the same words named two times three hours apart). Once the Capitol's deadline has passed and the hearing has not started, it says so
 *  in the public site's words (pub/bill.js "You can still send it, marked late") and the letter page's ("The Capitol's deadline"):
 *  "Hearing today 1:10 PM. The Capitol's deadline passed Sun 1:10 PM; the public can still send testimony, marked late, until the hearing starts." */
export function hearWords(hearingAt, dueAt) {
  const now = Date.now(), late = ms(dueAt) <= now && now < ms(hearingAt);
  return late ? `Hearing ${dayTime(hearingAt)}. The Capitol’s deadline passed ${dayTime(dueAt)}; the public can still send testimony, marked late, until the hearing starts.`
    : `Hearing ${dayTime(hearingAt)}. The public can send testimony until ${dayTime(dueAt)}.`;
}
const adminOr = () => adminFirst() || 'an admin';
/** staff7/public_data.js waitingLine (line 58) in staff8's day words: "Waiting on Nate to publish · sent today 9:00 AM" */
export const waitWords = pc => `Waiting on ${adminOr()} to publish · sent ${dayTime(pc.proposed_at)}`;
/** staff7's sentAt, sentThis, changedOurs and ownSaved (public_data.js lines 162, 224 to 226) in staff8's day words */
export const sentWords = t => `sent ${dayTime(t)}`;
export const sentThisWords = (who, t) => `${who} sent this ${dayTime(t)}`;
export const changedOursWords = (who, t) => `${who} changed our position ${dayTime(t)}`;
export const ownSavedWords = t => `You saved this ${dayTime(t)}`;
/** staff7's nowLine (public_data.js line 53): "Now on the public site: HIPHI's words · published today 9:40 AM by Nate" */
export function nowWords(b) {
  if (!isLiveBill(b)) return NOW_LEGISLATURE;
  const by = b.public_published_by ? firstOf(b.public_published_by, '') : '', at = b.public_published_at ? dayTime(b.public_published_at) : '';
  return `Now on the public site: HIPHI's words${by && at ? ` · published ${at} by ${by}` : ''}`;
}

// ---- the way out: "Leave public mode" goes back to the place the person entered public mode from (R-431 review STRUCT-7, WALKA-5) ----
const PUBLIC = /^#\/public(\/|\?|$)/;
let shellCtx = null;   // the frame's ctx, as the last page drawn was handed it
/** whereLeave(home) -> { h, steps }: the step in the frame's trail just before this visit's first public-mode page (steps: how far back it
 *  is), so Leave goes back to it the way Back does and that page's own Back is what it was; with none (public mode opened from an address),
 *  the page's own tracker place, `home`, which takes this page's place in the trail (steps 0). The trail is the frame's (window.__staff8),
 *  read only. */
function whereLeave(home) {
  const T = window.__staff8?.trail;
  if (T && Array.isArray(T.s) && Number.isInteger(T.i) && T.i < T.s.length) {
    let j = T.i;
    while (j >= 0 && (PUBLIC.test(String(T.s[j]?.h || '')) || T.s[j]?.dead)) j--;   // this visit's public-mode pages, and a page that could not be drawn
    if (j >= 0) return { h: T.s[j].h, steps: T.i - j };
  }
  return { h: home, steps: 0 };
}
document.addEventListener('click', e => {
  const a = e.target.closest?.('#pubLeave');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const w = whereLeave(a.dataset.home || '#/');
  e.preventDefault();
  if (w.steps > 0) history.go(-w.steps);
  else if (shellCtx) shellCtx.go(w.h, { replace: true });
  else location.replace(w.h);
});

/** shell({ ctx, leave, body, dock, cls }) -> the page: the mode strip, then Back and Close, the page's own body and its docked row.
 *  The strip is one slim line that stays pinned at the top of the screen at every scroll position, on a laptop and a phone (R-431 review
 *  STRUCT-2, CR-1): the globe, "Public mode: you are changing the public site" ("Public mode" alone where the sentence does not fit; its
 *  rest is still read out) and "Leave public mode", a link, so the page's one filled button stays the only solid one. The page's h1 names
 *  the bill or the issue, so the strip does not (CR-5). leave: the page's own tracker place, where Leave goes when public mode was opened
 *  from an address (whereLeave); never a public-mode page. */
export function shell({ ctx, leave = '#/', body = '', dock = '', cls = '' }) {
  shellCtx = ctx;
  const rest = BAND.charAt(0).toLowerCase() + BAND.slice(1);
  const mark = `<div class="pub-mode" role="note" aria-label="Public mode"><div class="pub-mode-in"><span class="pub-mode-i" aria-hidden="true">${ic('globe')}</span>`
    + `<p class="pub-mode-w"><b>Public mode</b><span class="pub-mode-r">: ${esc(rest)}</span></p>`
    + `<a class="pub-leave" href="${esc(whereLeave(leave).h)}" id="pubLeave" data-home="${esc(leave)}">${esc(LEAVE_PUBLIC)}</a></div></div>`;
  return `${mark}<div class="wrap pub-page${cls ? ' ' + cls : ''}" id="pubRoot">${backBar(ctx)}${body}`
    + (dock ? `<div class="pub-dock" id="pubDock">${dock}</div>` : '') + `</div>`;
}

// ---- the docked row's height, for the toast (the frame puts it above var(--dock-h)), and the strip's place under a bar that sticks ----
// Set on the root while a public-mode dock shows; taken away when it goes. The part that sticks is the whole dock on a laptop and the
// buttons alone on a phone (public.css); on a phone the gap above the tab bar counts too.
let stuck = null, ro = null, queued = false;
function measure() {
  queued = false;
  const root = document.documentElement, dk = document.getElementById('pubDock');
  const el = dk ? [dk, dk.querySelector('.pub-dock-b')].find(e => e && getComputedStyle(e).position === 'sticky' && getComputedStyle(e).display !== 'contents') || null : null;
  if (el !== stuck) { if (ro && stuck) ro.unobserve(stuck); stuck = el; if (el && 'ResizeObserver' in window) { ro = ro || new ResizeObserver(later); ro.observe(el); } }
  if (el) {
    const gap = el === dk ? 0 : parseFloat(getComputedStyle(root).getPropertyValue('--s2')) || 8;
    root.style.setProperty('--dock-h', `${Math.ceil(el.getBoundingClientRect().height + gap)}px`);
  } else root.style.removeProperty('--dock-h');
  // the strip pins at the top of the screen; were the app's bar ever to stick, the strip pins just under it
  const bar = document.querySelector('#bar-slot .bar'), cs = bar ? getComputedStyle(bar) : null, bh = bar ? bar.getBoundingClientRect().height : 0;
  if (document.querySelector('.pub-mode') && cs && /^(sticky|fixed)$/.test(cs.position) && bh > 0) root.style.setProperty('--pub-top', `${Math.ceil((parseFloat(cs.top) || 0) + bh)}px`);
  else root.style.removeProperty('--pub-top');
}
function later() { if (!queued) { queued = true; requestAnimationFrame(measure); } }
// the frame draws a page into <main>; a page redraws its own dock as the person types (on a phone the part that sticks is drawn anew)
new MutationObserver(later).observe(document.querySelector('main') || document.body, { childList: true, subtree: true });
addEventListener('resize', later);

/** empty({ ctx, h1, lines, links, about, leave }) -> a calm page that says one thing and offers the ways on. about: what the page is about, as
 *  plain text, under the h1 (the strip does not name it); lines: plain text; links: html. */
export const empty = ({ ctx, h1, lines = [], links = [], about = '', leave = '#/' }) => shell({ ctx, leave, cls: 'pub-empty',
  body: `<div class="pub-msg"><h1 class="page-h" id="pubH1" tabindex="-1">${esc(h1)}</h1>${about ? `<p class="pub-about">${esc(about)}</p>` : ''}${lines.filter(Boolean).map(l => `<p class="lede">${esc(l)}</p>`).join('')}`
    + (links.length ? `<p class="pub-ways">${links.join('')}</p>` : '') + `</div>` });

/** side(inner, id) -> the preview column: its heading and the card (a picture of the public page, never the real one). inner is html. */
export const side = (inner, id = 'pubCard') => `<section class="pub-side" aria-labelledby="pubPvH"><h2 class="pub-pv-h" id="pubPvH">${esc(PREVIEW_HEAD)}</h2>`
  + `<div class="pub-card" id="${esc(id)}" tabindex="0" role="region" aria-label="${esc(PREVIEW_HEAD)}">${inner}</div></section>`;
/** preview({ kicker, tag, title, pos, sum, askLabel, ask, listHead, list, none, foot }) -> the card's inside. Every argument is plain text
 *  (list: plain strings) but foot, which is html. tag: "Not on the public site yet", "After you approve"; '' leaves it out. */
export function preview({ kicker = '', tag = '', title = '', pos = '', sum = '', askLabel = '', ask = '', listHead = '', list = [], none = '', foot = '' }) {
  return `<div class="pub-pv-top"><span>${esc(kicker)}</span><span class="pub-pv-label">${esc(PREVIEW_TAG)}</span></div>`
    + (tag ? `<p class="pub-pv-tag">${ic('eye')}<span>${esc(tag)}</span></p>` : '')
    + `<h3 class="pub-pv-title">${esc(title)}</h3>`
    + (pos ? `<p class="pub-pv-pos">${esc(pos)}</p>` : '')
    + (sum ? `<p class="pub-pv-sum">${esc(sum)}</p>` : '')
    + (ask ? `<p class="pub-pv-ask"><b>${esc(askLabel)}</b> ${esc(ask)}</p>` : '')
    + (listHead ? `<div class="pub-pv-list"><h4>${esc(listHead)}</h4>${list.length ? `<ul>${list.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : `<p class="pub-pv-sum">${esc(none)}</p>`}</div>` : '')
    + foot;
}
/** goBtn(label, id, off, line) -> the page's one filled button. Off, it stays in reach of the keyboard so its line can say why (aria-disabled).
 *  line: the id of the dock's line, which says what the press does; it is read with the button, since on a phone the line sits apart from it. */
export const goBtn = (label, id, off, line = '') => `<button type="button" class="btn filled${off ? ' pub-off' : ''}" id="${esc(id)}" aria-disabled="${off ? 'true' : 'false'}"`
  + `${line ? ` aria-describedby="${esc(line)}"` : ''}><span>${esc(label)}</span></button>`;
/** dock(lineId, line, buttons, why) -> the inside of the docked row: the line that says what the press does, then the buttons (html). The
 *  line comes first in the page's order: on a laptop the CSS puts it after the buttons in the one docked row; on a phone it sits above the
 *  docked buttons and scrolls with the page, so the dock stays two rows at most (design 5; checker P1, 8 Dec). lineId: the line's id.
 *  why: true while the page's main button is off (grey). On a phone its reason must not be a page's length away from it (R-431 review F10),
 *  so the line's words show again, small, under the docked buttons, and the line at the foot steps out of sight (public.css). That copy is
 *  hidden from screen readers: they hear the line itself, which the button names with aria-describedby. */
export const dock = (lineId, line, buttons, why = false) => `<p class="pub-dock-line" id="${esc(lineId)}" aria-live="polite">${esc(line)}</p>`
  + `<div class="pub-dock-b">${buttons}${why && line ? `<p class="pub-dock-why" aria-hidden="true">${esc(line)}</p>` : ''}</div>`;
/** Every text box grows to fit its words: no inner scrollbar, nothing clipped (staff7 public.js, fault 3). */
export function grow(el) { const border = el.offsetHeight - el.clientHeight; el.style.height = 'auto'; el.style.height = (el.scrollHeight + border) + 'px'; }
export const growAll = () => document.querySelectorAll('#pubRoot textarea').forEach(grow);
/** is the address now this page's? (a timer that ends later must not draw over another page) */
export const onPage = re => re.test(location.hash || '#/');
