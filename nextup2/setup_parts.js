// Next Up 2, Setup: what its six pages share (R-451, CONTRACT.md). A page is a list first; a press on a row opens a panel, and only there is there something to fill in.
// Every function gives back html and escapes the words it is given. A form is ui.js's own (U.form); a switch saves the moment it is pressed, a form when its button is.
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as U from './ui.js';
const { esc, does, line } = K;

/** facts([[name, value]]): what is only read */
export const facts = l => `<dl class="u-facts">${l.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
/** rows([[name, answer, press, { need, side }]]): one row for each thing. need: what is missing, said first and with a mark; side: html of a small button beside the row */
export const rows = l => `<ul class="u-rows s2-rows">${l.map(([a, b, p, { need, side } = {}]) => `<li${side ? ' class="s2-beside"' : ''}><button type="button" ${does(...p)}><b>${esc(a)}</b><span>${need ? `<strong class="s2-need">${esc(need)}</strong>${b ? '. ' : ''}` : ''}${esc(b || '')}</span>${line('next', 24)}</button>${side || ''}</li>`).join('')}</ul>`;
/** choose([[key, words, n]]): which of the rows, above a list that is longer than one looks through. The choice stands in the address (?show=key), so it is shown(l) that says which one is on: the first when none is */
export const shown = l => (l.find(x => x[0] === APP.at.q?.show) || l[0])[0];
export const choose = l => { const now = shown(l); return `<div class="u-chips s2-choose" role="group" aria-label="Show">${l.map(([k, words, n], i) => `<button type="button" class="u-chip" aria-pressed="${k === now}" ${does('s2-show', i ? k : '')}>${esc(words)}${n == null ? '' : ` ${n}`}</button>`).join('')}</div>`; };
APP.verbs['s2-show'] = k => APP.set({ q: { ...APP.at.q, show: k } });
/** switches([{ name, say?, on, press, why? }]): a word, what it does, and On or Off. why: it cannot be changed here, and why not */
export const switches = l => `<ul class="s2-switches">${l.map(x => `<li><div><b>${esc(x.name)}</b>${x.say || x.why ? `<span>${esc([x.say, x.why].filter(Boolean).join(' '))}</span>` : ''}</div>${x.why ? `<em>${x.on ? 'On' : 'Off'}</em>` : `<button type="button" role="switch" class="p-sw" aria-checked="${!!x.on}" aria-label="${esc(x.name)}" ${does(...x.press)}><i></i><span>${x.on ? 'On' : 'Off'}</span></button>`}</li>`).join('')}</ul>`;
/** moves([[what, where it goes, html?]]): what will change, line by line, before anything does. html: a choice at the end of the line */
export const moves = l => l.length ? `<ul class="s2-moves">${l.map(([a, b, html]) => `<li><b>${esc(a)}</b>${html || `<span>${esc(b || '')}</span>`}</li>`).join('')}</ul>` : '';
/** step('setup-archive', arg => ({ title, sub?, says?, moves?: [[what, where]], html?, ask?, note?, send, save(values), then?(entry) } | null)): the panel before a step that changes much or cannot be taken back.
 *  It says first what changes and how much; the one dark button names the step. Open it with ['leaf', 'setup-archive', arg]. note says whether it can be taken back. When it is done the panel goes back to where one was. */
export const step = (id, draw) => U.panel(id, arg => { const o = draw(arg); if (!o) return { title: 'This is not here any more', html: '' };
  return { title: o.title, sub: o.sub, html: `${o.says ? `<p class="s2-says">${esc(o.says)}</p>` : ''}${moves(o.moves || [])}${o.html || ''}<div class="s2-go">${U.form(`${id}:${arg ?? ''}`, { ask: o.ask || [], note: o.note, send: o.send, save: o.save, then: o.then || (() => APP.back()) })}</div>`, after: o.after }; });
/** head('Sign-in', 'Signed in 16 March'): a heading inside a panel or a page, with its answer */
export const head = (words, say) => `<h2 class="s2-h">${esc(words)}</h2>${say ? `<p class="s2-p">${esc(say)}</p>` : ''}`;
/** does what `press` says, as a small button */
export const button = (words, press, { main = false, label } = {}) => `<button type="button" class="btn small ${main ? 'main' : 'second'}" ${does(...press)}${label ? ` aria-label="${esc(label)}"` : ''}>${esc(words)}</button>`;
/** what is still to come on this page, said plainly: until then it is done where it is done today */
export const later = say => `<div class="u-later"><b>Not in here yet</b>${esc(say)} Until then this is done in the settings of the tracker you use today.</div>`;

/** The database's own refusals are whole sentences ("Someone on the team already uses the initials KV."), but some come under a number the page does not show. saying(promise) lets them through as they are. */
export const saying = async p => { try { return await p; } catch (e) { if (/^(22023|23505|42501)$/.test(e?.code || '') && /^\p{Lu}[^_]*[.!?]$/u.test(e.message || '')) throw Object.assign(new Error(e.message), { plain: true }); throw e; } };
export const stop = message => { throw Object.assign(new Error(message), { plain: true }); };
export const few = (n, one, more = `${one}s`) => `${n || 'no'} ${n === 1 ? one : more}`;
/** what a coalition is called, here as under People: Tobacco-Free Hawaiʻi, not CTFH */
export const called = c => c?.public_name || c?.name || '';
export const cap = s => String(s).replace(/^./, c => c.toUpperCase());
