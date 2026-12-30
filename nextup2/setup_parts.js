// Next Up 2, Setup: what its six pages share (R-451).
import { KIT as K } from './kit.js';
const { esc, does, line } = K;
export const facts = l => `<dl class="u-facts">${l.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
export const rows = l => `<ul class="u-rows">${l.map(([a, b, p]) => `<li><button type="button" ${does(...p)}><b>${esc(a)}</b><span>${esc(b || '')}</span>${line('next', 24)}</button></li>`).join('')}</ul>`;
/** what is still to come on this page, said plainly: until then it is done where it is done today */
export const later = say => `<div class="u-later"><b>Not in here yet</b>${esc(say)} Until then this is done in the settings of the tracker you use today.</div>`;
