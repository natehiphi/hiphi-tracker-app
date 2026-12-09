// staff8 · Lawmakers (R-431 LAWMAKERS): the small pieces the lawmaker pages share (the list, the Directory, one lawmaker, the committees).
// The facts come from the practice data through staff7's leg_data.js (reused, never copied).
// Photos: the Capitol keeps its lawmakers' photos on its own server, and staff8's practice copy sends no request outside its own files and
// Google Fonts (R-431 brief, section 1). So a lawmaker is shown by their initials on a tint circle, as staff7's Directory showed anyone whose
// photo failed to load (staff7/leg_dir.js:219-222). The photo can come back at the live switch if the manager allows the Capitol's image host.
import { esc, ic } from './parts.js';
import { partyWord, chamberWord, phoneHref } from '../staff7/leg_data.js';

export const enc = encodeURIComponent;
/** legHref(l) -> the address of one lawmaker's page */
export const legHref = l => `#/lawmaker/${enc(l.id)}`;
/** cmteHref(code) -> the address of one committee's page */
export const cmteHref = code => `#/committee/${enc(code)}`;
export const firstName = n => String(n || '').split(' ')[0];

// the first letter of the first and the last name; a suffix ("Jr.") and a leading ʻokina are not letters of a name
const SUFFIX = /^(jr|sr|ii|iii|iv)\.?$/i;
export function initials(l) {
  const w = String(l?.name || '').split(/\s+/).filter(x => x && !SUFFIX.test(x)).map(x => x.replace(/^[^\p{L}]+/u, '')).filter(Boolean);
  if (!w.length) return '?';
  return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
}
/** lawPh(l, size) -> the initials circle (decorative: the name always sits beside it). size: '' (32px: rows and cards), 'lg' (72px: their own
 *  page). R-431 CR-11: one face (sans 700), two sizes, and a blue ground (--bsoft), never the teammates' green, so a lawmaker never looks like one of the team. */
export const lawPh = (l, size = '') => `<span class="law-ph${size ? ' ' + size : ''}" aria-hidden="true">${esc(initials(l))}</span>`;
/** whoLine(l) -> "Representative · Democrat · District 34" */
export const whoLine = l => [chamberWord(l), partyWord(l), `District ${l.district}`].filter(Boolean).join(' · ');

/** reach(l) -> html: the office phone (a phone icon and the number) and Email (a mail icon), each its own 44px target; nothing when neither
 *  is on file. Nate, 23 Nov: list both, in the quiet style, never a loud "Call" (R-398 piece 13). */
export function reach(l) {
  const tel = l.phone ? `<a class="law-reach" href="${esc(phoneHref(l))}" aria-label="Call ${esc(l.name)} at ${esc(l.phone)}">${ic('phone')}<span>${esc(l.phone)}</span></a>` : '';
  const mail = l.email ? `<a class="law-reach" href="mailto:${esc(l.email)}" aria-label="Email ${esc(l.name)}">${ic('mail')}<span>Email</span></a>` : '';
  return tel || mail ? `<div class="law-rch">${tel}${mail}</div>` : '';
}
/** reachIcons(l) -> html: a phone's Directory row's office phone and Email, as two 44px quiet buttons named for a screen reader (R-431 CR-10;
 *  the number itself is on the lawmaker's page). Nothing when neither is on file. */
export function reachIcons(l) {
  const tel = l.phone ? `<a class="law-ib" href="${esc(phoneHref(l))}" aria-label="Call ${esc(l.name)} at ${esc(l.phone)}">${ic('phone')}</a>` : '';
  const mail = l.email ? `<a class="law-ib" href="mailto:${esc(l.email)}" aria-label="Email ${esc(l.name)}">${ic('mail')}</a>` : '';
  return tel || mail ? `<div class="law-ibs">${tel}${mail}</div>` : '';
}

/** seg(items, { label, name }) -> a quiet segmented switch of buttons, drawn like parts.js tabs() but for a choice made in place:
 *  items [{ key, label, count, on, disabled }]; each button carries data-<name>="<key>" and aria-pressed. */
export const seg = (items, { label = 'Show', name = 'seg' } = {}) => `<div class="law-seg" role="group" aria-label="${esc(label)}">${items.map(t =>
  `<button type="button" data-${name}="${esc(t.key)}" aria-pressed="${t.on ? 'true' : 'false'}"${t.disabled ? ' disabled' : ''}>${esc(t.label)}${t.count != null ? ` <span class="count">${esc(t.count)}</span>` : ''}</button>`).join('')}</div>`;

/** pressed(group, key): a segmented switch shows its new choice in place (no redraw: the focus stays on the button pressed) */
export function pressed(group, name, key) {
  group?.querySelectorAll(`[data-${name}]`).forEach(b => b.setAttribute('aria-pressed', b.dataset[name] === key ? 'true' : 'false'));
}
