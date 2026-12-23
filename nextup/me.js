// Next Up: what stands behind your own name: alerts, help, and the quiet way to what is still in Staff v6.
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { DB, S } from '../staff6/data.js';
import { six } from './links.js';
import { unsent, forgetMine } from './keep.js';
const { esc, does, line } = K, place = K.place;
// Opened in Staff v6 (R-438 decision 8). Each says what is there, in the words of somebody looking for it.
const REST = [['tasks', 'To-do lists', 'today'], ['hearings', 'Who is going to a hearing', 'week'], ['outreach', 'Coalitions and supporters', 'outreach'], ['bills', 'What the public sees', 'bills'], ['setup', 'Setting up the session', 'setup'], ['alerts', 'Every alert there is', 'me']];
const old = (words, at, cls) => `<a class="${cls || 'p-line'}" href="${esc(six(at, '', M.DEMO))}" target="_blank" rel="noopener">${words}<span class="sr">, opens in Staff v6, in a new tab</span>${line('out', 24)}</a>`;
K.old = old;
place('me', () => {
  const who = S.me?.full_name || M.me(), people = !M.DEMO ? '' : `<h2 class="p-h">See it as somebody else</h2><div class="names">${M.people().map(p => `<a class="man${p === M.me() ? ' self' : ''}" href="?demo=1&amp;as=${encodeURIComponent(M.personOf(p)?.initials || p)}#next-up"${p === M.me() ? ' aria-current="true"' : ''}><b>${esc(p)}</b><span>${K.jobsOf(p)}</span></a>`).join('')}</div>`;
  const alerts = K.alerts ? K.alerts() : '';
  return { title: esc(M.DEMO ? M.me() : who), tone: 'yours', sub: M.DEMO ? 'This is the practice copy: last session’s bills on a Monday in March. Nothing is sent, and nobody else sees what you do.' : '', html: `<div class="p-top"></div>${alerts}${people}
    <div class="p-folds">${APP.places.help ? `<div class="p-fold"><button type="button" class="p-line" ${does('leaf', 'help')}>Help with Capitol words and dates${line('next', 24)}</button></div>` : ''}${M.DEMO ? `<div class="p-fold"><button type="button" class="p-line" ${does('startover')}>Start the practice day again${line('next', 24)}</button></div>` : `<div class="p-fold"><a class="p-line" href="?demo=1#next-up" target="_blank" rel="noopener">Try things in the practice copy<span class="sr">, in a new tab</span>${line('out', 24)}</a></div><div class="p-fold"><button type="button" class="p-line" ${does('signout')}>${sure && unsent() ? 'Sign out and lose the words you have not sent' : 'Sign out'}${line('next', 24)}</button></div>`}</div>
    <h2 class="p-h">Still in Staff v6</h2><div class="p-folds p-six">${REST.map(([, words, at]) => `<div class="p-fold">${old(words, at)}</div>`).join('')}</div>` };
});
// Somebody else may use this computer next, so what was typed here goes too. If there are words nobody has sent, the button says so first.
let sure = false;
APP.verbs.signout = () => { const l = unsent(); if (l && !sure) { sure = true; return APP.redraw(); } forgetMine(); DB.logout(); };
APP.verbs.startover = () => { try { Object.keys(sessionStorage).filter(k => /^(nextup|hiphi)/.test(k)).forEach(k => sessionStorage.removeItem(k)); } catch { /* a blocked store starts fresh anyway */ } S.practiceCleared = true; APP.fresh = true; location.reload(); };
