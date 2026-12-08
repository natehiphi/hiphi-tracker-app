// staff8 · Team's small shared pieces (R-431): the names, the message box, the list of people to pick from, and the calm "not here" page.
// Nothing here writes. The words are staff7's (team_data.js messageBoxHTML, team.js giveSheet); only the look is staff8's.
import { leadsLiveOn } from '../staff6/data.js';
import { pn, leadsWords } from '../staff7/team_data.js';
import { backBar, btn, esc, ic, avatar, tabs } from './parts.js';

export const enc = encodeURIComponent;
export { pn };
// Live, the database merges a change made again by the same person within 10 seconds into the first: the toast's Undo ends before that window does (staff7/team.js undoMs)
export const undoMs = () => (leadsLiveOn() ? 8000 : 10000);
export const billHref = b => `#/bill/${enc(String(b.bill_number).replace(/\s/g, ''))}`;
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** teamTabs(view) -> the two ways to look at the team: 'one' | 'many' */
export const teamTabs = view => tabs([{ label: 'One at a time', href: '#/team', on: view === 'one' }, { label: 'Many at once', href: '#/team/many', on: view === 'many' }], { label: 'How to look at the team' });
/** groupHead(id, label, n) -> a list's group label in the one style the Issues page uses (staff8/issue_list.js and issues.css: .iss-gh and
 *  .iss-n; R-431 review CR-7): the small-capital kicker at 700, then the count after " · " ("LATE OR DUE WITHIN A DAY · 6"). data-n holds the number. */
export const groupHead = (id, label, n) => `<h2 class="kick team-gh" id="${esc(id)}">${esc(label)} <span class="team-n" data-n="${n}">· ${n}</span></h2>`;
/** setLabel(button, words): parts.js btn() keeps its words in a span */
export const setLabel = (el, words) => { if (!el) return; const s = el.querySelector('span'); if (s) s.textContent = words; else el.textContent = words; };

/** msgBox(msgs) -> the words each person is sent ([{ who, text }], team_data.js leadMessages / putBackMessages), and whether anything is sent */
export const msgBox = msgs => (msgs && msgs.length
  ? `<section class="team-msgs" aria-label="What each person is told">${msgs.map(m => `<div class="team-msg"><p class="team-msg-to">In Slack, to ${esc(pn(m.who))}</p><p>${esc(m.text)}</p></div>`).join('')}`
    + `<p class="team-fnote">${leadsLiveOn() ? 'Slack sends this within about five minutes, to a teammate who has Slack messages on.' : 'On the practice copy nothing is sent.'}</p></section>`
  : '');

/** pickList(list, pick, { flag, labelledby, label }) -> the people to choose from, one of them chosen. flag(a) -> quiet words under a name ('' for none). */
export function pickList(list, pick, { flag = () => '', labelledby = '', label = '' } = {}) {
  const rows = list.map(a => {
    const on = a.id === pick, f = flag(a);
    return `<li><button class="team-who${on ? ' on' : ''}" type="button" role="radio" aria-checked="${on}" data-id="${esc(a.id)}" data-name="${esc(pn(a))}">${avatar(a, { small: true })}`
      + `<span class="team-who-n"><b>${esc(pn(a))}</b><span class="team-who-l">${esc(leadsWords(a))}</span>${f ? `<span class="team-flag">${ic('flag')}<span>${esc(f)}</span></span>` : ''}</span>`
      + `<span class="team-who-t">${ic('check')}</span></button></li>`;
  }).join('');
  return `<ul class="team-pick" role="radiogroup"${labelledby ? ` aria-labelledby="${esc(labelledby)}"` : ` aria-label="${esc(label)}"`}>${rows}</ul>`;
}
/** bindPick(root, onPick): a click chooses one person; onPick(id, name) */
export function bindPick(root, onPick) {
  const all = [...root.querySelectorAll('.team-who')];
  all.forEach(g => g.addEventListener('click', () => {
    all.forEach(o => { const act = o === g; o.classList.toggle('on', act); o.setAttribute('aria-checked', String(act)); });
    onPick(g.dataset.id, g.dataset.name);
  }));
}

/** gonePage(ctx, h1, sub, { title, home }) -> a calm page for something that is not there any more; Back skips it (the frame reads `gone`) */
export const gonePage = (ctx, h1, sub = '', { title = 'Not found', home = false } = {}) => ({
  title, gone: true,
  html: `<div class="wrap reading team">${backBar(ctx)}<div class="msg"><h1>${esc(h1)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}`
    + `<p class="msg-acts">${home ? btn({ label: 'Go to Home', kind: 'quiet', href: '#/', icon: 'house' }) : btn({ label: 'Open Team', kind: 'quiet', href: '#/team', icon: 'users' })}</p></div></div>`,
});
