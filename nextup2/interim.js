// Next Up 2: the pages that stand in until their builder's own are there (R-451). Each shows what today's Next Up already has, or says plainly that it is not in here yet.
// A file that calls APP.page for the same address takes its place: this file is read after all of them and only fills what is still empty.
import * as M from './m.js';
import * as L from './links.js';
import * as U from './ui.js';

import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { S } from '../staff6/data.js';
import { back } from './lines.js';
import { keys } from './keys.js';

const { esc, does, line } = K, few = (n, w) => `${n || 'No'} ${w}${n === 1 ? '' : 's'}`;
const add = (key, def) => { if (!APP.views[key]) APP.page(key, def); };
const h1 = s => `<h1 class="d">${esc(s)}</h1>`, sub = s => `<p class="u-sub">${s}</p>`, way = () => { const b = back(); return b ? `<div class="ln-way">${b}</div>` : ''; };
/** rows([[name, answer, press, new?]]): lines that open something */
const rows = l => `<ul class="u-rows">${l.map(([a, b, p, on]) => `<li${on ? ' class="u-new"' : ''}><button type="button" ${does(...p)}><b>${esc(a)}${on ? '<span class="sr">, not read</span>' : ''}</b>${b ? `<span>${esc(b)}</span>` : '<i></i>'}${line('next', 24)}</button></li>`).join('')}</ul>`;
// A panel of today's as a page. Its `after` belongs to the drawing of the panel, so it is kept until the page is drawn.
const was = (key, def, id, arg, opt) => { let p = null; add(key, { ...def, draw: (el, at) => { p = U.asPage(id, arg?.(at), opt?.(at)); return `${way()}${opt?.(at)?.before || ''}${p.html}`; }, after: el => { try { p?.after?.(el); } catch (e) { console.warn(key, e?.message || e); } } }); };

// ---------- Next Up ----------
was('next-up/all', { of: 'next-up', name: () => 'All with you' }, 'person', () => M.me(), () => { const n = M.jobCount(M.me()), d = M.nextUp().filter(j => M.isToday(j)).length; return { title: n ? `All ${n} with you` : 'Nothing is with you', sub: n ? `${d || 'None'} due today` : 'You have nothing to do for now.' }; });

// ---------- Big Picture: until its own page is there, the team's day ----------
was('picture', { of: 'picture', name: () => 'Big Picture' }, 'team', null, () => ({ title: 'Big Picture', before: '' }));
was('picture/team', { of: 'picture', name: () => 'The team’s day' }, 'team', null, () => ({ title: 'The team’s day' }));
was('picture/yours', { of: 'picture', name: () => 'Your bills' }, 'person', () => M.me(), () => ({ title: 'What is with you' }));

// ---------- Bills ----------
add('bills/issues', { of: 'bills', name: () => 'Issues', top: 'Issues', draw: () => {
  const l = M.issueNames().map(n => [n, M.billsOn(n)]), live = l.filter(([, b]) => b.length), rest = l.filter(([, b]) => !b.length), row = ([n, b]) => [n, b.length ? `${few(b.length, 'bill')}. ${M.issueStands(b, { over: M.ended() }).short}` : 'No bill this session', ['page', 'issue', M.slug(n)]];
  return `${h1('Issues')}${sub(live.length ? `${few(live.length, 'issue')} ${live.length === 1 ? 'has' : 'have'} a bill this session.` : 'No issue has a bill yet.')}${rows(live.concat(rest).map(row))}`;
} });
add('bills/new', { of: 'bills', name: () => 'New to sort', top: 'New to sort', n: () => APP.toSort || 0, draw: () => {
  const n = APP.toSort || 0; return `${h1('New to sort')}${sub(n ? `${n} new ${n === 1 ? 'bill waits' : 'bills wait'} for a yes or no: do we work on it, watch it, or leave it?` : 'No new bill waits.')}${n || APP.sortMany ? `<p class="u-foot" style="margin-top:var(--s5)"><button type="button" class="btn main" ${does('leaf', 'sort')}>Sort them${line('next', 28)}</button></p>` : U.empty('New bills come in every night during session.', 'See all our bills', ['go', 'bills'])}`;
} });

// ---------- People ----------
const does2 = a => [a?.is_admin && 'admin', a?.can_approve && 'approves testimony', a?.is_reviewer && 'gives the second approval'].filter(Boolean).join(', ');
add('team', { of: 'people', name: () => 'Team', top: 'Team', draw: () => { const l = M.people(); return `${h1('Team')}${sub(`${l.length} of us. Press a name for what they have now.`)}${rows(l.map(p => [p === M.me() ? `${p} (you)` : p, [few(M.jobCount(p), 'job'), does2(M.personOf(p))].filter(Boolean).join(', '), ['page', 'teammate', p]]))}`; } });
was('teammate', { of: 'people', name: a => a }, 'person', at => at.a);
was('committee', { of: 'people', name: a => M.committee(a)?.full || M.committee(a)?.name || a }, 'committee', at => at.a);
const ours = c => M.bills().filter(b => (S.billCampaigns?.[b.id] || []).includes(c.id)), nameC = a => L.coalitionOf(a)?.name || 'Coalition';
add('coalitions', { of: 'people', name: () => 'Coalitions', top: 'Coalitions', draw: () => { const l = S.campaigns || []; return `${h1('Coalitions')}${sub(l.length ? `${few(l.length, 'coalition')} we work with.` : 'No coalition is set up yet.')}${rows(l.map(c => [c.name, few(ours(c).length, 'bill'), ['page', 'coalition', c.slug || M.slug(c.name)]]))}`; } });
add('coalition', { of: 'people', name: nameC, draw: (el, at) => { const c = L.coalitionOf(at.a), l = ours(c); return `${way()}${h1(c.name)}${sub(`${few(l.length, 'bill')} of ours ${l.length === 1 ? 'belongs' : 'belong'} to it.`)}${l.length ? rows(l.map(b => [`${b.name}, ${b.number}`, M.answer(b.number).where, ['page', 'bill', b.number]])) : ''}`; } });
// Their names, addresses and notes are personal data: nothing of them is read before their page is built.
add('supporters', { of: 'people', name: () => 'Supporters', top: 'Supporters', draw: () => `${h1('Supporters')}${sub('The list of supporters is not in here yet.')}<div class="u-later"><b>What comes here</b>The people who signed up or whom you met, with a filter, a talk to write down and what to follow up. Until then it stays in the tracker you use today.</div>` });

// ---------- your name ----------
add('me/messages', { of: '', name: () => 'Messages', draw: () => {
  const un = new Set(M.unread().map(t => t.n)), all = M.state().messages.filter(t => t.who !== M.me() && M.forMe(t)).sort((a, b) => b.at - a.at), last = new Map(); all.forEach(t => { if (!last.has(t.bill)) last.set(t.bill, t); });
  const l = [...last.values()], n = M.unread().length, cut = s => s.length > 130 ? `${s.slice(0, 129).replace(/\s\S*$/, '')}…` : s, body = t => cut(String(t.text ?? t.raw?.body ?? ''));
  return `${way()}${h1('Messages')}${sub(n ? `${n} ${n === 1 ? 'message' : 'messages'} you have not read.` : 'You have read everything.')}${l.length ? rows(l.map(t => [`${t.who}, ${M.nameOf(t.bill)}`, `${M.when(t.at)}. ${body(t)}`, un.has(t.n) ? ['word', t.bill] : ['leaf', 'told', t.bill], un.has(t.n)])) : U.empty('Nobody has written to you.', 'See your bills', ['go', 'bills'])}`;
} });
add('me/alerts', { of: '', name: () => 'Alerts', draw: () => `${way()}${h1('Alerts')}<div class="u-was leaf-body">${K.alerts?.() || '<p>Alerts could not be loaded. Reload the page to try again.</p>'}</div>` });
let helped = null;
add('me/help', { of: '', name: () => 'Help', draw: () => { helped = U.asPage('help', undefined, { title: 'Help' }); return `${way()}${helped.html}<h2 id="keys">Keys</h2><dl class="u-facts">${keys().map(k => `<div><dt><b>${esc(k.k)}</b></dt><dd>${esc(k.words)}</dd></div>`).join('')}</dl>`; }, after: el => { try { helped?.after?.(el); } catch (e) { console.warn('help', e?.message || e); } } });

// ---------- Find, on a phone a page of its own: the box is on top of it, and what can be reached without typing stands under it ----------
add('find', { of: 'people', name: () => 'Find', draw: () => {
  const p = k => [APP.views[k].top, '', ['go', k]], l = APP.lately().slice(0, 5), more = APP.under.filter(x => x.may()).map(x => [x.name, x.say?.() || '', ['leaf', x.id]]);
  return `<h1 class="sr">Find</h1><h2>People</h2>${rows(['legislators', 'committees', 'team', 'coalitions', 'supporters'].map(k => [{ legislators: 'Legislators', committees: 'Committees' }[k] || p(k)[0], '', ['go', k]]))}${l.length ? `<h2>Opened lately</h2>${rows(l.map(x => [x.name, '', ['to', x.hash]]))}` : ''}<h2>More to do</h2>${rows([['Other possible action items', '', ['leaf', 'other']], ['Ahead', 'Hearings and dates to come', ['go', 'ahead']], ...more])}<h2>Help</h2>${rows([['How do I…', 'And the keys', ['go', 'me/help']], ['Capitol words and dates', '', ['leaf', 'help', 'words']]])}`;
} });
