// The small drawn pieces every screen shares. Each returns a string of HTML.
import * as M from './m.js';
import { can } from './can.js';
import { making, nudgedBy } from './act.js';
import * as W from './words.js';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nb = s => `<span class="nb">${s}</span>`;
const at = (h, r) => { const a = h / 12 * 2 * Math.PI; return `${(50 + r * Math.sin(a)).toFixed(2)} ${(50 - r * Math.cos(a)).toFixed(2)}`; };
// A clock only on what is due today. The dark slice runs from now to the deadline.
// told: print the hour it is now and the hour it is due at the two edges of the slice (for a clock 170 px or more: smaller, they are smaller than the grey words beside it).
function clock(end, size, told) {
  const NOW = M.now(); if (end <= NOW) end = NOW + .01;
  const both = end - NOW >= 1;                                                       // under an hour the two would lie on top of each other: only the one it is due
  const say = (h, w) => { const a = h / 12 * 2 * Math.PI, min = Math.round(h * 60), m = min % 60, r = m ? 38.5 : 40.5; return `<text x="${(50 + r * Math.sin(a)).toFixed(2)}" y="${(53.4 - r * Math.cos(a)).toFixed(2)}" text-anchor="middle" style="fill:var(--ink);font:${w} ${m ? 8.2 : 9.5}px Commissioner,sans-serif">${(Math.floor(min / 60) % 12) || 12}${m ? ':' + String(m).padStart(2, '0') : ''}</text>`; }, near = i => told && (both ? [NOW, end] : [end]).some(h => Math.abs(((i - h) % 12 + 18) % 12 - 6) < .8), R = told ? 26.5 : 43;
  let t = ''; for (let i = 0; i < 12; i++) if (!near(i)) t += `M${at(i, 43)}L${at(i, i % 3 ? 40 : 36)}`;
  return `<svg${size ? ` width="${size}" height="${size}"` : ''} viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="#fff"/><path d="${t}" style="stroke:var(--ink)" stroke-width="2.5" stroke-linecap="round"/><path d="M50 50L${at(NOW, R)}A${R} ${R} 0 ${end - NOW > 6 ? 1 : 0} 1 ${at(end, R)}Z" style="fill:var(--ink);stroke:var(--ink)" stroke-width="3" stroke-linejoin="round"/>${told ? (both ? say(NOW, 500) : '') + say(end, 800) : ''}</svg>`;
}
const P = { say: 'M9 10.500h14a1.500 1.500 0 0 1 1.500 1.500v7.500a1.500 1.500 0 0 1-1.500 1.500h-7l-4 3.500v-3.500H9A1.500 1.500 0 0 1 7.500 19.500V12A1.500 1.500 0 0 1 9 10.500z', link: 'M14 18l4-4M15.500 11.500l1.800-1.800a3.600 3.600 0 0 1 5 5l-1.800 1.800M16.500 20.500l-1.800 1.800a3.600 3.600 0 0 1-5-5l1.800-1.800', up: 'M9.5 18.5 16 12l6.500 6.500', top: 'M10 9h12M10 19.500l6-6 6 6M16 13.500V24', tick: 'm10 16.6 4.2 4.2L22.4 12', out: 'M11.5 20.5 20.5 11.5M13 11.5h7.5V19', back: 'M18.5 9.5 12 16l6.5 6.5', close: 'M10.5 10.5l11 11M21.5 10.5l-11 11', pen: 'M9 23.200l1.100-4.900 9.700-9.700a1.900 1.900 0 0 1 2.700 0l1.100 1.100a1.900 1.900 0 0 1 0 2.700l-9.700 9.700zM17.600 10.800l3.800 3.800', next: 'M13.5 9.5 20 16l-6.5 6.5', down: 'M9.5 13.5 16 20l6.5-6.5', plus: 'M16 9v14M9 16h14', mail: 'M8 11h16v11H8zM8 11.5l8 6 8-6', phone: 'M12 8.5h2.4l1.2 4-1.8 1.4a9 9 0 0 0 4.3 4.3l1.4-1.8 4 1.2V20c0 1.6-1.3 2.6-2.8 2.4C14.600 21.600 10.400 17.400 9.600 11.300 9.400 9.800 10.400 8.500 12 8.500z', bell: 'M9.500 21h13l-1.800-2.800v-4a4.700 4.700 0 0 0-9.400 0v4zM14.500 24.200a1.700 1.700 0 0 0 3 0', play: 'M12.5 9.5v13l10-6.500z', sheets: 'M13 12.500h9a1.500 1.500 0 0 1 1.500 1.500v9a1.500 1.500 0 0 1-1.500 1.500h-9a1.500 1.500 0 0 1-1.500-1.500v-9a1.500 1.500 0 0 1 1.500-1.500zM19.500 9.500V9A1.500 1.500 0 0 0 18 7.500H9A1.500 1.500 0 0 0 7.500 9v9A1.500 1.500 0 0 0 9 19.500' };
const line = (name, size, w) => `<svg class="i" width="${size || 32}" height="${size || 32}" viewBox="0 0 32 32" aria-hidden="true"><path d="${P[name]}" fill="none" stroke="currentColor" stroke-width="${w || 2.8}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const disc = (name, fill, stroke, size) => `<svg class="i" width="${size || 32}" height="${size || 32}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16" style="fill:var(${fill})"/><path d="${P[name]}" fill="none" style="stroke:var(${stroke})" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const tick = size => disc('tick', '--on-leaf', '--leaf', size), tickOn = size => disc('tick', '--leaf', '--on-leaf', size), out = size => disc('out', '--sea', '--on-sea', size);
// data-do and its arguments, safely quoted: KIT.do('leaf', 'bill', 'SB 11')
const does = (verb, a, b) => `data-do="${esc(verb)}"${a != null ? ` data-a="${esc(a)}"` : ''}${b != null ? ` data-b="${esc(b)}"` : ''}`;
// Two bills can share a name, and then the number is what tells them apart: it stands in bold, with the chamber it came from. short: in a list, where every number is set the same way (R-450).
const num = (n, short) => M.twinName(n) && !short ? `<b class="nb k-num">${esc(n)}</b> <span class="nb k-from">${/^H/.test(n) ? 'House' : 'Senate'} bill</span>` : `<span class="nb">${esc(n)}</span>`;
const named = n => { const b = M.bill(n); return `${esc(b.name).replace(/e-cigarettes?/gi, x => `<span class="nb">${x}</span>`)}, <b class="num">${esc(n)}</b>`; };     // "e-cigarette" is never broken at its hyphen

const askerOf = c => c.by === M.me() ? 'You' : c.by;
// Approved, and changed since: said wherever it is said who approved it, so nobody's approval stands over words they did not read. On the real tracker only once the words are here (words.js).
// Who approved it last is the one the copy was taken from. While somebody still has to look, that is the first of the two.
const okBy = j => (j.kind !== 'second' && j.seen) || j.approved, passed = j => /^(second|file|late|check)$/.test(j.kind) && !!j.d;
// drawn: its words stand right under it, and are not read again while somebody reads them. Any other page that says it has them read here.
function changedSince(j, drawn) { if (!passed(j)) return false; if (M.DEMO) return M.stale(j); if (!W.on()) return false; if (!drawn && web(j.doc)) W.glance(j.d); return !!W.peek(j.d.id)?.v && W.sinceApproval(j.d, drawn); }
const sinceSays = j => `Changed since ${!okBy(j) ? 'it was' : okBy(j) === M.me() ? 'you' : okBy(j)} approved it.`;
// Where a letter stands, said on the band across its top.
function band(j, drawn) {
  // Our position changed after the words were written: that is said before anything else.
  // On the real tracker nobody can say here that the words are right again, so it is something to check.
  if (j.wrote !== undefined && (!can.words || !M.DEMO)) return { tone: 'turned', text: `Started when our position was “${M.POSITION[j.wrote]}”. It is now “${M.POSITION[M.bill(j.bill).position]}”. Check that the testimony says so.` };
  if (j.wrote !== undefined) return { tone: 'turned', text: `Written for “${M.POSITION[j.wrote]}”. Our position is now “${M.POSITION[M.bill(j.bill).position]}”.` };
  if (j.kind === 'write' && j.nodoc) return { tone: 'quiet', text: 'Not started yet.' }; if (j.kind === 'write' && j.ready) return { tone: 'quiet', text: `${M.has(j) ? 'Started for you. ' : M.who(j) ? `Started for ${M.who(j)}. ` : 'Started. '}Not approved yet.` };
  if (j.kind === 'fix') return { tone: 'mate', text: j.comment?.by ? `${askerOf(j.comment)} asked for a change.` : 'It was sent back for a change.' };
  if (j.kind === 'approve' && M.has(j)) return { tone: 'quiet', text: `${j.by === M.me() ? 'You' : j.by} ${j.fixed ? 'sent it again' : 'wrote it'}. Waiting for you.` };
  if (j.kind === 'approve') return j.fixed ? { tone: 'mate', text: `${j.by === M.me() ? 'You' : j.by} sent it again. Waiting for ${M.has(j) ? 'you' : M.who(j)}.` } : { tone: 'mate', text: `${j.by === M.me() ? 'You' : j.by} wrote it. Waiting for ${M.has(j) ? 'you' : M.who(j)}.` };
  if (changedSince(j, drawn)) return { tone: 'turned', text: `${sinceSays(j)}${j.kind === 'second' ? ' It needs a second approval.' : ''}` };
  if (j.kind === 'second') return { tone: 'leaf', text: `${j.approved || 'The approver'} approved it. It needs a second approval.` };
  if (j.kind === 'write') return { tone: 'quiet', text: 'Not approved yet.' };
  // "Did it go in?" on testimony somebody else had to file: when it was approved and who had it, or nobody can find out (R-440).
  if (j.hadIt) { const who = M.list(j.hadIt.map(x => x === M.meId() ? 'you' : M.nameOfId(x))), at = j.d?.approved_at; return { tone: 'quiet', text: `${okBy(j) ? `${okBy(j) === M.me() ? 'You' : okBy(j)} approved it${at ? ` ${M.when(M.toT(at))}` : ''}. ` : ''}It was with ${who} to file.` }; }
  return okBy(j) ? { tone: 'leaf', text: `${okBy(j) === M.me() ? 'You' : okBy(j)} approved it.` } : { tone: 'quiet', text: 'Not approved yet.' };
}
// The letter, to read. A comment sits right under the paragraph it is about.
// When it came back changed, one press shows what: words taken out are struck through, new ones underlined, with who, when and what was asked.
// A paragraph that was rewritten, with hardly a word kept, is read as the old one and then the new one: in small pieces around one shared "the" nobody can follow it.
const count = l => l.join(' ').split(/\s+/).filter(Boolean).length, side = (p, k) => p.filter(x => x[0] === '=' || x[0] === k).map(x => x[1]);
const plainly = p => p.some(x => x[0] === '-') && p.some(x => x[0] === '+') && count(p.filter(x => x[0] === '=').map(x => x[1])) < Math.max(count(side(p, '-')), count(side(p, '+'))) / 4 ? [['-', side(p, '-').join('').trim()], ['=', ' '], ['+', side(p, '+').join('').trim()]] : p;
const shown = new Set(), pieces = p => plainly(p).map(([k, t]) => k === '=' ? esc(t) : k === '-' ? `<del><span class="sr">taken out: </span>${esc(t)}</del>` : `<ins><span class="sr">new: </span>${esc(t)}</ins>`).join('');
const CAPITOL = 'https://www.capitol.hawaii.gov/', web = u => /^https:\/\/\S+$/i.test(String(u || '')) ? String(u) : '';
/** On the real tracker a letter's words are in its Google Doc: here are the facts it needs, what was asked, and one large way in. */
function docs(j, state, again) {
  const b = band(j, true), c = j.comment || j.asked, url = web(j.doc), facts = M.head(j.bill, j);
  return `<div class="paper k-doc"><div class="band ${b.tone}">${b.tone === 'leaf' ? tickOn(24) : ''}<span>${esc(b.text)}</span></div>${state ? `<div class="band quiet k-state" role="status"><span>${state}</span>${again ? retry(again, 'Try again') : ''}</div>` : ''}<div class="words" tabindex="0" role="region" aria-label="The testimony’s facts">${c ? `<div class="comment"><b>${esc(c.by || 'Asked for')}</b> ${esc(c.text)}</div>` : ''}<dl class="k-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p class="k-about">${esc(M.bill(j.bill).about)}</p></div>${url ? `<a class="hear k-open" href="${esc(url)}" target="_blank" rel="noopener" ${begins(j)}><span><b>${/write|fix/.test(j.kind) ? 'Write it in Google Docs' : 'Read the testimony in Google Docs'}</b><span class="sr">, opens in a new tab</span></span>${out(28)}</a>` : `<p class="hear k-none"><span>${j.nodoc ? 'Its Google Doc is made when you press the button.' : 'It has no Google Doc yet.'}</span></p>`}</div>`;
}
// Whoever is writing it signs it, also when somebody else led the bill as it was begun.
export const signs = j => { const who = /^(write|fix)$/.test(j.kind) && M.has(j) ? M.me() : j.by; return who ? `${who}, HIPHI` : 'HIPHI'; };
// ---------- the words from the Doc, on the real tracker (words.js). Everything from the Doc goes through esc: none of it is ever read as HTML ----------
const retry = (id, say) => `<button type="button" class="k-diff" data-words-again="${esc(id)}"><b>${say}</b></button>`;
const said = (c, i) => `<div class="comment"><b>${esc(c.advocate_id === M.meId() ? 'You' : M.nameOfId(c.advocate_id))}</b> ${esc(c.body)}${i ? `<br><span>This paragraph has changed since. It was about: “${esc(c.quote)}”</span>` : ''}</div>`;
function live(j) {
  const url = web(j.doc); if (!j.d || !url) return docs(j);
  const e = W.read(j.d); if (!e.v) return e.flight ? docs(j, 'Getting the words') : docs(j, 'The words could not be read just now.', j.d.id);
  const t = e.v.paragraphs, after = changedSince(j, true), d = M.changes(j), on = d && shown.has(j.id), whole = t.join(' ').trim();
  // What the band says. A position that changed comes first, whatever else did. What changed since this person looked is for whoever is reading it to approve; whoever is fixing it keeps what was asked of them.
  const sent = Date.parse(j.d.submitted_at || 0), last = j.kind === 'fix' && e.comments.filter(c => Date.parse(c.created_at) >= sent).pop(), since = after ? sinceSays(j) : '';
  const where = last && last.paragraph != null ? (t[last.paragraph] !== last.quote && t.includes(last.quote) ? t.indexOf(last.quote) : last.paragraph) + 1 : 0;
  const b = j.wrote !== undefined ? band(j, true) : since ? { tone: 'turned', text: since }
    : /^(approve|second)$/.test(j.kind) && d ? (e.changed ? { tone: 'turned', text: `The words changed while you had this. These are the new ones.` } : { tone: '', text: `${d.n} ${d.n === 1 ? 'paragraph' : 'paragraphs'} changed since you last looked` })
    : last ? { tone: 'mate', text: `${last.advocate_id === M.meId() ? 'You' : M.nameOfId(last.advocate_id)} asked for a change${where ? ` to paragraph ${where}` : ''}.` } : band(j, true);
  const warn = !whole ? 'The Doc looks empty. Nothing is written in it yet.' : whole.length < 200 || /\{\{|\[insert/i.test(whole) ? 'The Doc looks unwritten. Check it before it goes any further.' : whole.includes(W.UNREAD) ? 'Part of the Doc cannot be shown here. Open the Doc to read all of it.' : '';
  // Remarks: of the last time it was sent back while it is being fixed; of the times before while it is read, and then only beside the changes.
  const fixing = j.d.status === 'draft', note = j.comment, mine = note?.mine ? note : null;
  const rows = (mine ? [] : e.comments).filter(c => fixing ? Date.parse(c.created_at) >= sent : on);
  const top = note && !mine && !rows.some(c => c.paragraph != null && c.body === note.text) ? note : null, at = new Map(), about = new Set();
  rows.forEach(c => { if (top && c.paragraph == null && c.body === top.text) return; let i = c.paragraph, moved = false; if (i != null && t[i] !== c.quote) { const n = t.indexOf(c.quote); moved = n < 0; i = n < 0 ? Math.min(i, t.length - 1) : n; } if (i != null && i < 0) i = null; if (fixing && i != null && !moved) about.add(i); at.set(i, (at.get(i) || '') + said(c, moved)); });
  const own = c => `<div class="comment${c.mine ? ' mine' : ''}">${c.by ? `<b>${esc(c.by)}${c.mine ? '' : ' asked for a change:'}</b> ` : ''}${esc(c.text)}</div>`, under = i => (at.get(i) || '') + (mine && mine.para === i ? own(mine) : '');
  const paras = on ? d.rows.map(r => `<p class="${r.p ? 'k-new' : 'k-same'}">${r.p ? pieces(r.p) : esc(r.t)}</p>${r.i == null ? '' : under(r.i)}`).join('') : t.map((p, i) => `<p${mine && mine.para === i || about.has(i) ? ' class="marked"' : ''}>${esc(p)}</p>${under(i)}`).join('');
  const when = M.toT(e.at), stood = `From the Google Doc, ${M.dayOf(when) ? M.when(when) : M.time(when)}`;
  const toggle = d ? `<button type="button" class="k-diff" aria-pressed="${!!on}" ${does('changes', j.id)}>${on ? 'Hide changes' : '<b>Show changes</b>'}</button>` : '';
  const asof = `<div class="band quiet k-asof"><span role="status">${e.flight ? 'Getting the latest' : e.failed ? `${stood}. The latest could not be read.` : stood}</span>${e.flight ? '' : retry(j.d.id, 'Get the latest')}${warn ? '' : `<a class="k-diff" style="margin-left:var(--s3)" href="${esc(url)}" target="_blank" rel="noopener" ${begins(j)}><b>Google Docs</b><span class="sr">, opens the testimony in a new tab</span></a>`}</div>`;
  return `<div class="paper" data-paper="${esc(j.d.id)}"><div class="band ${b.tone}">${b.tone === 'leaf' ? tickOn(24) : ''}<span>${esc(b.text)}</span>${toggle}</div>${since && j.wrote !== undefined ? `<div class="band turned k-warn"><span>${esc(since)}</span></div>` : ''}${warn ? `<div class="band turned k-warn" role="alert"><span>${warn}</span></div>` : ''}<div class="words" tabindex="0" role="region" aria-label="${on ? 'The testimony, with what changed' : 'The testimony'}">${top ? own(top) : ''}${under(null)}${paras}</div>${asof}${warn ? `<a class="hear k-open" href="${esc(url)}" target="_blank" rel="noopener" ${begins(j)}><span><b>Open it in Google Docs</b><span class="sr">, opens in a new tab</span></span>${out(28)}</a>` : ''}</div>`;
}
function letter(j) {
  if (!can.words || j.nodoc) return docs(j);
  if (!M.DEMO) return live(j);
  const text = M.letter(j) || [], bill = M.bill(j.bill), d = M.changes(j), b = d && j.wrote === undefined ? { tone: '', text: `${d.by} changed ${d.n} ${d.n === 1 ? 'paragraph' : 'paragraphs'}` } : band(j), kinds = new Set(d ? d.paras.flatMap(p => p ? p.map(x => x[0]) : []) : []), did = !kinds.has('-') ? 'added words' : !kinds.has('+') ? 'took words out' : 'changed it', on = d && shown.has(j.id), c = on ? null : j.comment, asked = on && d.ask;
  const toggle = d ? `<button type="button" class="k-diff" aria-pressed="${!!on}" ${does('changes', j.id)}>${on ? 'Hide changes' : '<b>Show changes</b>'}</button>` : '';
  const note = i => asked && asked.para === i ? `<div class="comment"><b>${esc(asked.by === M.me() ? 'You' : asked.by)}, ${M.dayOf(asked.at) === 0 ? 'today' : M.date(asked.at).split(' ')[0]}</b> ${esc(asked.text)}</div>` : '';
  if (on) return `<div class="paper"><div class="band k-changed"><span>${esc(d.by)} ${did} ${M.dayOf(d.at) === 0 ? 'today' : M.date(d.at).split(' ')[0]}, <span class="nb">${M.time(d.at)}</span></span>${toggle}</div><div class="words" tabindex="0" role="region" aria-label="The testimony, with what changed"><p class="to">${esc(j.bill)}, ${esc(M.POSITION[bill.position]).toLowerCase()}</p>${asked && asked.para == null ? note(null) : ''}${d.paras.map((p, i) => `<p${p ? ' class="k-new"' : ''}>${p ? pieces(p) : esc(text[i])}</p>${note(i)}`).join('')}<p class="from">${esc(signs(j))}</p></div></div>`;
  return `<div class="paper"><div class="band ${b.tone}">${b.tone === 'leaf' ? tickOn(24) : ''}<span>${esc(b.text)}</span>${toggle}</div><div class="words" tabindex="0" role="region" aria-label="The testimony"><p class="to">${esc(j.bill)}, ${esc(M.POSITION[j.wrote === undefined ? bill.position : j.wrote]).toLowerCase()}</p>${c && c.para == null ? `<div class="comment${c.mine ? ' mine' : ''}">${c.by ? `<b>${esc(c.by)}${c.mine ? '' : ' asked for a change:'}</b> ` : ''}${esc(c.text)}</div>` : ''}${text.map((p, i) => `<p${c && c.para === i ? ' class="marked"' : ''}>${esc(p)}</p>${c && c.para === i ? `<div class="comment${c.mine ? ' mine' : ''}">${c.by ? `<b>${esc(c.by)}${c.mine ? '' : ' asked for a change:'}</b> ` : ''}${esc(c.text)}</div>` : ''}`).join('')}<p class="from">${esc(signs(j))}</p></div></div>`;
}
// A person is always the same tile: the name, and under it how much they have. attrs is what a press does.
const few = (n, one) => `${n || 'No'} ${one}${n === 1 ? '' : 's'}`, jobsOf = p => (n => n ? few(n, 'job') : 'Nothing due now')(M.jobCount(p));
const person = (p, attrs, sub, on, you) => `<button type="button" class="man${p === M.me() ? ' self' : ''}" ${attrs}${on == null ? '' : ` aria-pressed="${on}"`}><b>${you && p === M.me() ? 'You' : esc(p)}</b><span>${sub || jobsOf(p)}</span></button>`;
// Names to choose from, in place. verb is run with (a, name); sub says what stands under a name.
const people = (verb, a, skip, sub, on) => `<div class="names" role="group" aria-label="Choose a person">${M.people().filter(p => p !== skip).map(p => person(p, does(verb, a, p), sub && sub(p), on && on(p), true)).join('')}</div>`;

// HIPHI's position, to choose from. Read from most for to most against, so the two strong ones are never side by side. verb is run with (bill, position).
const positions = (verb, n, one) => `<div class="stand${one ? ' one' : ''}" role="group" aria-label="Our position">${[2, 1, -1, -2, 0, 'm'].map(p => `<button type="button" aria-pressed="${M.bill(n).position === p}" ${does(verb, n, p)}${p === 'm' ? ' class="mon"' : ''}>${M.POSITION[p]}${p === 'm' ? '<span>, no testimony</span>' : ''}</button>`).join('')}</div>`;
// The main button of a job. An email opens in Gmail, in a tab of its own, already written; everything else is a button.
const link = (href, words, attrs, size, sr) => `<a class="btn main" href="${esc(href)}" target="_blank" rel="noopener" ${attrs || ''}>${words}<span class="sr">${sr || ', opens in a new tab'}</span>${out(size || 32)}</a>`;
/** a link to the testimony's Google Doc: to write or fix it is to begin it (app.js, opened). To read it before filing is not */
const begins = j => /^(write|fix)$/.test(j.kind) ? does('opened', j.id) : '';
function main(j, size, leg) {
  const k = M.kind(j); if (j.kind === 'no') return `<button type="button" class="btn main" ${does('tellno', j.bill)}>${esc(k.main)}${line('next', size || 32)}</button>`;
  if (M.asking(j)) {
    const r = M.reach(j), l = M.chairsTo(j.b, leg), first = r.phone[0];
    if (r.email.length) return link(M.gmail(j, null, leg), r.email.length > 1 ? 'Email both chairs' : esc(k.main), does('mailed', j.id, leg), size, M.tooLong(j, leg) ? ', copies the message and opens your email' : ', opens your email');
    if (first) return `<a class="btn main" href="tel:${esc(first.phone.replace(/[^\d+]/g, ''))}" ${does('mailed', j.id)}>Call ${esc(first.name)}${line('phone', size || 32)}</a>`;
    return `<p class="k-none">${l.length ? 'The tracker has no phone or email for this chair yet.' : 'The Legislature has not named this chair yet, so there is nobody to ask.'}</p>`;
  }
  if (j.nodoc) return making(j) ? `<p class="btn second k-making" role="status">Being made. A few minutes${line('sheets')}</p>` : `<button type="button" class="btn main" ${does('main', j.id)}>${esc(k.main)}${line('pen', size || 32)}</button>`;
  if (!M.DEMO && k.out === 'letter') return web(j.doc) ? link(web(j.doc), esc(k.main), does('opened', j.id), size, ', opens its Google Doc') : '<p class="k-none">Its Google Doc is being made. It takes a few minutes.</p>';
  // The PDF, our answers and the confirmation link stand in one panel, the same one from every page. It opens the Capitol's site.
  if (k.out === 'capitol') return `<button type="button" class="btn main" ${does('leaf', 'filing', j.id)}>${esc(k.main)}${line('next', size || 28)}</button>`;
  return `<button type="button" class="btn main" ${does('main', j.id)}>${esc(k.main)}${k.out ? out(size || 32) : tick(size || 32)}</button>`;
}
// Written for a side we have left: the letter itself comes first, and what sends it on steps down.
const reread = (j, size) => M.DEMO ? `<button type="button" class="btn main" ${does('leaf', 'outside', 'doc:' + j.id)}>Open the testimony${out(size || 32)}</button>` : web(j.doc) ? link(web(j.doc), 'Open the testimony', begins(j), size, ', opens its Google Doc') : '';
// Other bills of mine before the same chair: one press puts each in this email.
const also = (j, most) => { const l = M.alsoAsk(j), on = M.withIt(j); if (!l.length || M.reach(j).email.length < 1) return ''; const show = l.slice(0, most || l.length), rest = l.length - show.length;
  return `<div class="k-also" role="group" aria-label="Other bills to ask about in the same email"><p>Also before ${M.chairsTo(j.b).length > 1 ? 'these chairs' : 'this chair'}</p>${show.map(x => `<button type="button" aria-pressed="${on.includes(x)}" ${does('also', j.id, x.id)}><span>${esc(x.b.name)}, ${num(x.bill, 1)}</span>${line(on.includes(x) ? 'tick' : 'plus', 24, 3)}</button>`).join('')}${rest > 0 ? `<button type="button" ${does('leaf', 'outside', j.id)}><span>${rest} more</span>${line('next', 24)}</button>` : ''}</div>`; };
// Back from Gmail: only the person knows whether it was sent.
// A card that names one bill, and an email that asks about more: said before it is opened.
const withIt = j => { const l = M.asking(j) && M.reach(j).email.length ? M.withIt(j).slice(1) : []; return l.length ? `<p class="k-with">The same email asks about ${l.length > 3 ? `${l.length} more of your bills` : M.list(l.map(x => x.bill)).replace(/([HS]B) (\d+)/g, '$1\u00a0$2')}</p>` : ''; };
const sent = (j, cls, leg) => `<div class="choose k-sent ${cls || ''}"><b>${M.reach(j).email.length ? 'Did you send it?' : 'Did you ask?'}</b><button type="button" class="btn main" ${does('finish', j.id)}>${esc(M.kind(j).second)}${line('tick')}</button><div class="soft">${M.reach(j).email.length ? `<a href="${esc(M.gmail(j, null, leg))}" target="_blank" rel="noopener" ${does('mailed', j.id, leg)}>Open it again</a>` : ''}<button type="button" ${does('unsent', j.id)}>Not yet</button></div></div>`;
// "No testimony this time": why, in a few words that may be left empty. Shared by the open job and the bill's page. Only whoever leads the bill decides it (Nate, 24 Dec): nobody else is offered it, and act.js refuses it.
const noT = { open: null, why: '' }, mayNone = n => { const b = M.bill(n); return !!b && M.isLead(b); };
const noForm = (n, row) => `<div class="choose nx-none"><label for="nx-why"><b>Why none this time?</b></label><input id="nx-why" class="nx-why" maxlength="200" placeholder="A few words, or leave it empty" value="${esc(noT.why)}"><button type="button" class="btn main" ${does('nt-save', n, row)}>No testimony this time${line('tick')}</button><div class="soft"><button type="button" ${does('nt-cancel', n, row)}>Cancel</button></div></div>`;
/** after a nudge: how it went, as far as it is known */
const nudged = who => { const h = nudgedBy(who); return h ? `${who} was sent a message` : 'Your message is on the bill'; };
/** practice only: the same page as somebody else, in the same practice week and on the same shared record */
const asWho = p => { const rec = new URLSearchParams(location.search).get('shared'); return `?${rec ? `shared=${encodeURIComponent(rec)}` : 'demo=1'}&amp;as=${encodeURIComponent(M.personOf(p)?.initials || p)}#next-up`; };
/** "Late" is said of what the page Team says it of: past the Capitol's deadline, or a time of ours that was missed. In one place, so that the open job, its folded card and its card in Week agree (R-451) */
const isLate = j => M.isLate(j);
/** the dark button means yours: a job of a teammate that you may do too has the same buttons, outlined (R-450, B12) */
const quiet = (j, html) => M.has(j) ? html : html.replaceAll('btn main', 'btn second');
/** for a page with the button to file it and no words beside it */
const sinceLine = j => changedSince(j) ? sinceSays(j) : '';
/** who asked for the change: the testimony's own row does not say it, the remark kept beside its paragraph does */
const asker = j => { const c = j.comment; if (!c || c.by || c.mine || M.DEMO || !can.words || !j.d || j.nodoc) return c?.by || ''; const x = (W.read(j.d).comments || []).filter(r => r.body === c.text).pop(); return x ? x.advocate_id === M.meId() ? 'You' : M.nameOfId(x.advocate_id) : ''; };
const mail = s => esc(s).replace('@', '<wbr>@');      // an address breaks before its @, never inside a word
export const KIT = { mail, isLate, quiet, sinceLine, asker, passed, okBy, asWho, signs, noT, mayNone, noForm, withIt, reread, nudged, also, few, docs, web, CAPITOL, num, shown, positions, main, sent, esc, nb, clock, line, disc, tick, tickOn, out, does, named, band, letter, people, person, jobsOf };
export default KIT;
