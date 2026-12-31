// Next Up 2: the pages that stand in until their builder's own are there (R-451). Each shows what Next Up already has, or says plainly that it is not in here yet.
// A file that calls APP.page for the same address takes its place: this file is read after all of them and only fills what is still empty.
import * as M from './m.js';
import * as L from './links.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { S } from '../staff6/data.js';
import { back } from './lines.js';

const { esc, does, line } = K, few = (n, w) => `${n || 'No'} ${w}${n === 1 ? '' : 's'}`;
const add = (key, def) => { if (!APP.views[key]) APP.page(key, def); };
const h1 = s => `<h1 class="d">${esc(s)}</h1>`, sub = s => `<p class="u-sub">${s}</p>`, way = () => { const b = back(); return b ? `<div class="ln-way">${b}</div>` : ''; };
/** rows([[name, answer, press, new?]]): lines that open something */
const rows = l => `<ul class="u-rows">${l.map(([a, b, p, on]) => `<li${on ? ' class="u-new"' : ''}><button type="button" ${does(...p)}><b>${esc(a)}${on ? '<span class="sr">, not read</span>' : ''}</b>${b ? `<span>${esc(b)}</span>` : '<i></i>'}${line('next', 24)}</button></li>`).join('')}</ul>`;
// ---------- People ----------
const ours = c => M.bills().filter(b => (S.billCampaigns?.[b.id] || []).includes(c.id)), called = c => c.public_name || c.name, nameC = a => { const c = L.coalitionOf(a); return c ? called(c) : 'Coalition'; };      // its full name, as Write an update has it: "CTFH" says nothing to somebody new
add('coalitions', { of: 'people', name: () => 'Coalitions', top: 'Coalitions', draw: () => { const l = S.campaigns || []; return `${h1('Coalitions')}${sub(l.length ? `${few(l.length, 'coalition')} we work with.` : 'No coalition is set up yet.')}${rows(l.map(c => [called(c), few(ours(c).length, 'bill'), ['page', 'coalition', c.slug || M.slug(c.name)]]))}`; } });
add('coalition', { of: 'people', name: nameC, draw: (el, at) => { const c = L.coalitionOf(at.a), l = ours(c); return `${way()}${h1(called(c))}${sub(`${few(l.length, 'bill')} of ours ${l.length === 1 ? 'belongs' : 'belong'} to it.`)}${l.length ? rows(l.map(b => [`${b.name}, ${b.number}`, M.answer(b.number).where, ['page', 'bill', b.number]])) : ''}`; } });
// Their names, addresses and notes are personal data: nothing of them is read before their page is built.
// No word in the row on top and none in Find until there is something to see: whoever has the address reads where they are.
add('supporters', { of: 'people', name: () => 'Supporters', draw: () => `${h1('Supporters')}${sub('The list of supporters is not in here yet.')}<div class="u-later"><b>What comes here</b>The people who signed up or whom you met, with a filter, a talk to write down and what to follow up. Until then it stays in the tracker you use today.</div>` });
