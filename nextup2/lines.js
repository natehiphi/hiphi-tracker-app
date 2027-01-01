// Next Up 2: a thing's page (R-451, CONTRACT.md): its name, one sentence, its facts, the job if there is one, then lines that already say their answer. A bill, an issue, a hearing,
// a coalition, a person and Setup are built alike. On a laptop the open line stands beside the others; on a phone each is a page and a step of its own.
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as L from './links.js';
const { esc, does, line } = K, $ = (s, r) => (r || document).querySelector(s);
/** the line that is open: the address's, else `first`, else the first that carries a mark, else the first. On a phone only the address opens one */
const openOf = o => o.lines.find(x => x.key === APP.at.line) || (APP.phone.matches ? null : o.lines.find(x => x.key === o.first) || o.lines.find(x => x.mark?.()) || o.lines[0]);
const row = (x, on) => { const m = x.mark?.(); return `<li><button type="button" class="ln-row${on ? ' on' : ''}" ${on && !APP.phone.matches ? 'aria-current="true" ' : ''}${does('ln-open', x.key)}><b>${esc(x.name)}</b><span>${m ? typeof m === 'string' ? `<i class="ln-mark">${esc(m)}</i><span class="sr"> to look at. </span>` : '<i class="ln-mark"><span class="sr">New. </span></i>' : ''}${esc(x.say() || '')}</span>${line('next', 24)}</button></li>`; };
/** the way back, in words: for a page that is not built of lines too */
export const back = () => { const w = APP.backName(); return w ? `<button type="button" class="ln-back" ${does('pageback')}>${line('back', 24, 3)}<span>${esc(w)}</span></button>` : ''; };

/** page(el, { kind, a, name, num?, html, facts?: [html], job?: html, under?: html, lines: [{ key, name, say(), mark?(), draw(), after?(el) }], first?, way?: html })
 *  what: what it is, in one line right under the name. html: the sentence under that. way: what stands beside the way back, "3 of 19, Previous, Next" */
export function page(el, o) {
  const at = document.activeElement, held = at?.tagName === 'H2' && el.contains(at) && !!at.closest('.ln-open');      // opened with the keyboard: what is read a moment later draws the page again, and its heading keeps the focus
  const small = APP.phone.matches, x = openOf(o), alone = small && x, lineHtml = x ? `<section class="ln-open" aria-label="${esc(x.name)}"><h${alone ? '1 class="d"' : '2'}>${esc(x.name)}</h${alone ? 1 : 2}><div class="ln-in">${x.draw()}</div></section>` : '';
  if (alone) el.innerHTML = `<div class="ln-page ln-alone" data-kind="${esc(o.kind)}"><div class="ln-way">${back()}</div>${lineHtml}</div>`;
  else el.innerHTML = `<div class="ln-page" data-kind="${esc(o.kind)}"><div class="ln-way">${back()}${o.way || ''}</div>
    <div class="ln-head"><div><h1 class="d">${esc(o.name)}${o.num ? ` <span class="num">${esc(o.num)}</span>` : ''}</h1>${o.what ? `<p class="ln-what">${o.what}</p>` : ''}${o.html ? `<p class="ln-say">${o.html}</p>` : ''}${o.facts?.length ? `<div class="ln-facts">${o.facts.join('')}</div>` : ''}</div>${o.job ? `<div class="ln-do">${o.job}</div>` : ''}</div>
    ${o.under ? `<div class="ln-under">${o.under}</div>` : ''}${o.lines.length ? `<div class="ln-two"><ul class="ln-list">${o.lines.map(y => row(y, y === x)).join('')}</ul>${small ? '' : lineHtml}</div>` : ''}</div>`;
  const s = $('.ln-open', el); if (s) x.after?.(s); if (held) onHead($('.ln-open h2', el));
}
const onHead = h => { if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } return h; };
// On a laptop another line takes the place of the one that is open: no step, nothing scrolls. On a phone it is a page to come back from.
// Opened with the keyboard, the page goes on at the heading of what has opened: it is read aloud, and the next Tab is inside it.
APP.verbs['ln-open'] = (key, b, el, ev) => { if (APP.phone.matches) return APP.to(L.write({ ...APP.at, line: key })); APP.set({ line: key }); const h = ev && !ev.detail && $('main>.view:not([hidden]) .ln-open h2'); if (h) onHead(h).scrollIntoView({ block: 'nearest' }); };
