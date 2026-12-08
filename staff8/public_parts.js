// staff8 · public mode's shared pieces (R-431): the mode mark every public-mode page wears, the preview card, and the small helpers the
// four pages share. Public mode is the ONE place in staff8 that changes the public site (design rule S-8); the mark says so on every page
// and always carries a plain way out, "Leave public mode". The rules and the words are the data layer's and staff7/public_data.js's.
import { S, advocate, pubPoints } from '../staff6/data.js';
import { billName as nameWords, billNo } from '../staff7/steps.js';
import { BAND, LEAVE_PUBLIC, LEAVE_SHORT, PREVIEW_HEAD, PREVIEW_TAG } from '../staff7/public_data.js';
import { esc, ic, backBar } from './parts.js';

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

/** leaveTo(ctx, home) -> where "Leave public mode" goes: back to the tracker page the person came from (design 3.2, "back to the exact
 *  place the person came from"), never a public-mode page. With nothing before it the frame's Back names More, which is only its guess, so
 *  then the page's own tracker place, `home`, is used (the bill's page, the issue's page; More for the list). */
export function leaveTo(ctx, home = '#/') {
  let h = ''; try { h = String(ctx?.backHref?.() || ''); } catch { h = ''; }
  return h && !/^#\/public(\/|\?|$)/.test(h) && !/^#\/more(\?|$)/.test(h) ? h : home;
}
/** shell({ ctx, about, leave, body, dock, cls }) -> the page: Back and Close, the mode mark, the page's own body, and its docked row.
 *  about: what is being changed, as plain text. leave: the page's own tracker place, where "Leave public mode" goes when the person did
 *  not come from a tracker page (leaveTo); never a public-mode page. */
export function shell({ ctx, about = '', leave = '#/', body = '', dock = '', cls = '' }) {
  const mark = `<div class="pub-mode" role="note"><span class="pub-mode-i" aria-hidden="true">${ic('globe')}</span>`
    + `<p class="pub-mode-w"><span class="pub-mode-k">Public mode</span><b>${esc(BAND)}</b>${about ? `<span class="pub-mode-a">${esc(about)}</span>` : ''}</p>`
    // on a phone the band is one line and the button says "Leave" (design 5); its name is always the whole "Leave public mode"
    + `<a class="btn quiet" href="${esc(leaveTo(ctx, leave))}" id="pubLeave" aria-label="${esc(LEAVE_PUBLIC)}"><span class="pub-long">${esc(LEAVE_PUBLIC)}</span><span class="pub-short">${esc(LEAVE_SHORT)}</span></a></div>`;
  return `<div class="wrap pub-page${cls ? ' ' + cls : ''}" id="pubRoot">${backBar(ctx)}${mark}${body}`
    + (dock ? `<div class="pub-dock" id="pubDock">${dock}</div>` : '') + `</div>`;
}
/** empty({ ctx, h1, lines, links, about, leave }) -> a calm page that says one thing and offers the ways on. lines: plain text; links: html. */
export const empty = ({ ctx, h1, lines = [], links = [], about = '', leave = '#/' }) => shell({ ctx, about, leave, cls: 'pub-empty',
  body: `<div class="pub-msg"><h1 class="page-h" id="pubH1" tabindex="-1">${esc(h1)}</h1>${lines.filter(Boolean).map(l => `<p class="lede">${esc(l)}</p>`).join('')}`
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
/** dock(line, buttons) -> the inside of the docked row: the line that says what the press does, then the buttons (html). The line comes
 *  first in the page's order: on a laptop the CSS puts it after the buttons in the one docked row; on a phone it sits above the docked
 *  buttons and scrolls with the page, so the dock stays two rows at most (design 5; checker P1, 8 Dec). lineId: the line's id. */
export const dock = (lineId, line, buttons) => `<p class="pub-dock-line" id="${esc(lineId)}" aria-live="polite">${esc(line)}</p><div class="pub-dock-b">${buttons}</div>`;
/** Every text box grows to fit its words: no inner scrollbar, nothing clipped (staff7 public.js, fault 3). */
export function grow(el) { const border = el.offsetHeight - el.clientHeight; el.style.height = 'auto'; el.style.height = (el.scrollHeight + border) + 'px'; }
export const growAll = () => document.querySelectorAll('#pubRoot textarea').forEach(grow);
/** is the address now this page's? (a timer that ends later must not draw over another page) */
export const onPage = re => re.test(location.hash || '#/');
