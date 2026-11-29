// Look 4 (R-418, round 2): Issues, the tab that opens #/bills, today's "My issues" page (pub/rec/mybills.js).
// No mockup exists for it, so this adds no design: today's page is built first, exactly as today (the same rows in Home's words and order, the
// lists, the week's calendar line, the Edit and Stop following controls, the empty state's buttons, "Try again"), and then laid out in look 4's
// parts, as pub/l4/people.js does for the lawmakers: the deep-ocean hero with the heading and Edit, the rows as the kit's rows with HIPHI's
// issue mark in front of each (the issue's own, or the bill's first issue for a bill followed on its own), the lists as folded sections,
// the two quiet links at the end. Nothing is retyped: every word, class that mybills.js wire() and rec/kit.js wireKit() look for, and
// every data- attribute is today's, moved and not rebuilt, so Edit, Stop following, Undo, New list and Send to a friend work as they do.
// The one orange button is the empty state's own main action ("Pick what you care about"), and only there.
import { S, esc, icon, app } from '../core.js';
import { issueMark, loadMarks } from '../art.js';
import { issuesOf } from '../core.js';
import { myRows } from '../calm/home.js';
import { hero, heroTop } from './kit.js';
import base from '../rec/mybills.js';

let marksOk = false;
// today's row classes, in the kit's names (rec/kit.js wireKit looks at .rc-fold, [data-rc-showall] and li[hidden] only)
const ROWS = [[/\brc-row\b/g, 'l4-row'], [/\brc-lead\b/g, 'l4-mark'], [/\brc-rtext\b/g, 'l4-row-text'], [/\brc-rname\b/g, 'l4-row-t'],
  [/\brc-rstat warn\b/g, 'l4-row-s amber'], [/\brc-rstat\b/g, 'l4-row-s'], [/\brc-rpart\b/g, 'l4-row-s'], [/ rc-box\b/g, ''], [/\brc-chev\b/g, 'l4-chev']];
const rows = html => ROWS.reduce((h, [re, to]) => h.replace(re, to), html);

function page(r) {
  if (!marksOk) { marksOk = true; loadMarks().then(() => app.render()); }
  const today = base.render(r), tpl = document.createElement('template'); tpl.innerHTML = today;
  const root = tpl.content.querySelector('.rc-mine'); if (!root) return today;
  const h1 = root.querySelector('.rc-h1'), edit = root.querySelector('[data-rc-edit]'), send = root.querySelector('[data-rc-mine]');
  const heading = h1?.textContent || '';
  if (edit) { edit.className = 'l4m-edit'; edit.querySelector('.ic')?.remove(); }
  if (send) send.className = 'l4-quiet l4m-send';
  root.querySelector('.rc-mhead')?.remove();
  // each followed row gets its mark: the same order myRows() gives the page (rec/mybills.js draws them from it)
  const mine = myRows();
  root.querySelectorAll('ul.rc-mrows > li').forEach((li, n) => {
    const a = li.querySelector('a.rc-row'), x = mine[n]; if (!a) return;
    // a row's own issue (between sessions the rows carry no object, only the address), or a followed bill's first issue
    const slug = /^#\/issue\/([^/?]+)/.exec(a.getAttribute('href') || '')?.[1];
    const iss = (slug && S.issueBySlug.get(slug)) || x?.i || (x?.b ? issuesOf(x.b)[0] : null);
    a.insertAdjacentHTML('afterbegin', `<span class="l4-mark">${iss ? issueMark(iss, { size: 44 }) : ''}</span>`);
  });
  root.querySelectorAll('.rc-ebtns .btn.primary').forEach(b => { b.className = 'l4-main'; });
  root.querySelectorAll('.rc-ebtns .btn.text').forEach(b => { b.className = 'l4-quiet'; });
  const top = heroTop({ greeting: '', right: edit ? edit.outerHTML : '' });
  edit?.remove();
  const body = `<h1 class="l4-h1 l4m-h1">${esc(heading)}</h1>`;
  root.querySelector('.rc-eart')?.classList.add('l4m-art');
  const inner = rows(root.innerHTML);
  return `<div class="${root.className} l4m" data-mbroot>${hero({ top, body })}<div class="l4m-main">${send ? inner.replace('<div class="rc-links">', `<div class="l4m-sendw">${send.outerHTML}</div><div class="rc-links">`) : inner}</div></div>`;
}

export default {
  ...base,
  ownTop: () => true,
  render: page,
  wire(r) { base.wire(r); },
};
