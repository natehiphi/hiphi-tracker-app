// staff8/sort.js · owner: the Bills builder (R-431 BILLS). #/sort, #/sort/<NUMBER>, ?show=all: Sort new bills, in staff8's look.
// staff7/sort.js rebuilt on its own data side (staff7/sort_data.js: who sorts, the queue, the groups, what the four fields start on, the
// decisions of this visit, and the calls: DB.triageTrackTeam, triageSkip and their undos; the practice copy keeps it all in memory).
// What Nate decided is kept (docs/requests/R-398-sort-design.md, 16 Nov; R-409 picks 5 and 9):
//   · who sorts: an admin sees every new bill; a coalition's owner or helper sees the bills that match their coalition's words;
//   · one bill at a time: the picked bill with what it does, then four labelled fields (Position, Issue, Coalition, Lead; on a phone the
//     fields come first, R-431 RV1), all prefilled
//     and changeable, and three ways to decide: Track (one press), Not for us (for everyone), Skip for now (saves nothing);
//   · after a decision the next bill opens, the count drops, and a toast offers Undo for 10 seconds; "Just sorted" keeps this visit's
//     decisions with an Undo each; admins also see what was set aside as Not for us this week, and by whom (R-409 pick 9, practice memory);
//   · tracking never puts a bill on the public site by itself; a bill nobody owns gets "No lead yet", not the sorter (R-409 pick 5);
//   · R-434 sort-watch (switches.js): a fourth way, Only watch it (watch below): Monitor, and no issue needed;
//   · keys, when shortcuts are on: T track, W only watch (sort-watch), N not for us, S skip, U undo the latest, the arrow keys move in the list;
//   · "No issue fits?" makes a new issue, and the draft is picked for the bill (R-398 piece 10; staff7's panel is staff8's own New issue
//     page here, and the pick is made on the way back: takeNew below).
// Only the look is staff8's: one page under one h1, the bill to decide in a card beside (on a phone: above) the list of what is left; on a
// phone that list shows the next few until "Show all", so "Just sorted" stays within reach. R-431 fix round: the three ways to decide are
// docked at the card's foot, so they are in view on arrival on a laptop and on a phone (WALKA-3, CR-2); the count sits on the h1's line
// with the switch beside it, each tab carries its own count and the card says "1 of 788 matching", one count story (WALKA-4, STRUCT-6,
// CR-8); the keys are named once in a quiet line; the issues the bill's words match come first in the Issue field (WALKA-7).
// State lives in sort_data.js (U, Q), never in the page, so a redraw loses nothing. A decision is not a place to go back to: the address
// changes in place (no new step in Back's trail).
import { S, DEMO, capitolUrl, advocate } from '../staff6/data.js';
import { setAsideLive } from './live.js';
import { billRef, sponsorName } from '../staff6/model.js';
import { keysOn } from '../staff6/ui.js';
import * as D from '../staff7/sort_data.js';
import { dayWords } from '../staff7/ask_data.js';
import { billName as nameWords, billNo, first } from '../staff7/steps.js';
import { cmteLabel, codesOf } from '../staff7/bill_words.js';
import { billTextUrl } from '../staff7/bill_more.js';
import { eCig } from '../staff7/issues.js';
import { adminFirst } from '../staff7/public_data.js';
import { wordsOf } from '../staff6/suggest_issue.js';
import { esc, ic, btn, tabs, kv, backBar, posWords } from './parts.js';
import { on } from './switches.js';

const enc = encodeURIComponent, $ = id => document.getElementById(id);
const n = (k, one, many) => `${k.toLocaleString('en-US')} ${k === 1 ? one : many}`;
const onSort = () => /^#\/sort(\/|\?|$)/.test(location.hash);
const POS_PAST = { strongly_support: 'strongly supported', support: 'supported', support_amend: 'supported with amendments', strongly_oppose: 'strongly opposed', oppose: 'opposed', neutral: 'commented on', monitor: 'monitored' };
let cur = null;   // what is on the screen now: { me, mode, list, m (the open bill), ctx }, for the keys and the buttons

export const hashFor = (no, mode) => `#/sort${no ? '/' + enc(no) : ''}${mode === 'all' ? '?show=all' : ''}`;
const and = s => String(s ?? '').replace(/\s*&\s*/g, ' and ');   // our words say "and"

// ---------------------------------------------------------------------------------- the list of what is left
function rowHTML(m, on, mode, more = false) {
  const r = m.r, no = D.spaced(m.no), full = D.lineOne(r);
  // line 2: the number, then the Capitol's title (left out when line 1 already is the title); in a followed row, who follows it
  const l2 = m.group === 'followed' && m.followers ? `${esc(no)} · ${m.followers} ${m.followers === 1 ? 'person follows it' : 'people follow it'}` : r.description && String(r.description).trim() ? `${esc(no)} · ${esc(D.capTitle(r.title))}` : esc(no);
  const l3 = [];
  if (m.comp.length) l3.push(`Companion ${esc(m.comp.map(D.spaced).join(', '))}`);
  if (m.also.length) l3.push(`Also matches ${esc(and(m.also.map(D.cname).join(' and ')))}’s words`);
  return `<li${more ? ' data-more' : ''}><a class="sort-row${m.group === 'weak' ? ' weak' : ''}" href="${hashFor(m.no, mode)}"${on ? ' aria-current="true"' : ''} data-no="${esc(m.no)}"><span class="sort-r1">${esc(full)}</span>`
    + `<span class="sort-r2">${l2}</span>${l3.length ? `<span class="sort-r2">${l3.join(' · ')}</span>` : ''}</a></li>`;
}
function justSorted(open) {
  const ds = D.U.decisions; if (!ds.length) return '';
  const rows = ds.map(d => `<li><span class="sort-jt"><b>${esc(D.spaced(d.no))}</b> ${esc(and(d.text))}</span>${btn({ label: 'Undo', kind: 'link', attrs: `data-undo="${esc(d.id)}" aria-label="${esc(`Undo ${D.spaced(d.no)}: ${d.text}`)}"` })}</li>`).join('');
  return `<section class="sort-just" aria-label="Just sorted"><button class="sort-fold" type="button" id="sortJustBtn" aria-expanded="${open}" aria-controls="sortJust"><span>Just sorted · ${ds.length}</span>${ic('chevron-down')}</button><ul class="sort-jl" id="sortJust"${open ? '' : ' hidden'}>${rows}</ul></section>`;
}
const shortTitle = r => String(r.nickname || '').trim() || D.capTitle(r.title);
// R-409 pick 9: for admins, what was set aside as Not for us this week and by whom (memory on the practice copy, see sort_data.js setAside; bill_triage live, see live.js)
function setAsideHTML(me) {
  if (!D.isAdmin(me)) return '';
  // live (R-432): bill_triage keeps who set a bill aside and when, so the list is read from it (live.js); the practice copy keeps its own in memory
  const wk = Date.now() - 7 * 864e5, rs = (DEMO ? D.setAside : setAsideLive(D.setAside, () => D.hooks7.draw?.())).filter(x => x.at >= wk); if (!rs.length) return '';
  const rows = rs.map(x => { const by = x.by ? advocate(x.by) : null; return `<li><span class="sort-jt"><b>${esc(D.spaced(x.no))}</b> Not for us<span class="sort-r2">${esc(`${shortTitle(x.r)} · ${by ? first(by) : 'Someone'} · ${dayWords(x.at)}`)}</span></span></li>`; }).join('');
  return `<section class="sort-just" aria-labelledby="sortAsideH"><h3 class="sort-gh" id="sortAsideH">Set aside this week · ${rs.length}</h3><ul class="sort-jl" id="sortAside">${rows}</ul></section>`;
}
function emptyWords(me, mode) {
  const admin = D.isAdmin(me), done = D.U.decisions.length, other = admin ? D.otherN(0) : 0;
  if (done) return { h: `All sorted. You decided ${n(done, 'bill', 'bills')}.`, sub: admin && mode === 'matching' && other ? `New bills arrive each night. ${n(other, 'other new bill is', 'other new bills are')} under All new bills.` : 'New bills arrive each night.' };
  if (admin && mode === 'matching' && other) return { h: 'Nothing matches a coalition’s words.', sub: `${n(other, 'other new bill is', 'other new bills are')} under All new bills.` };
  if (!admin) return { h: 'Nothing matches your coalition’s words.', sub: 'New bills arrive each night.' };
  return { h: 'All sorted.', sub: 'New bills arrive each night.' };
}
function emptyActions(me, mode) {
  const other = D.isAdmin(me) && mode === 'matching' && D.otherN(0) > 0;
  return `<p class="sort-acts">${other ? btn({ label: 'Show all new bills', kind: 'quiet', id: 'sortShowAll', href: hashFor('', 'all') }) : ''}${btn({ label: 'Search every bill', kind: 'quiet', icon: 'search', id: 'sortSearch', href: '#/search' })}</p>`;
}
// On a phone the list sits under the bill, and a coalition's list can run to hundreds of rows: it shows the next few (and the open one)
// until "Show all" is pressed, so "Just sorted" and its Undo stay within reach. sort.css folds the rest under 900px only: a laptop's rail
// scrolls by itself and shows every row. The choice is kept for the visit.
const PHONE_ROWS = 6;
let allOpen = false;
const allLabel = k => (allOpen ? 'Show fewer' : `Show all ${k.toLocaleString('en-US')} ${k === 1 ? 'bill' : 'bills'}`);
function listHTML(me, mode, list, open) {
  const rows = list.rows; let k = 0, hid = 0;
  let h = `<h2 class="sort-lh" id="sortListH">${rows.length ? 'Still to sort' : 'Nothing left to sort'}</h2>`;
  for (const g of list.groups) {
    const id = `sortG-${g.k.replace(/[^a-z0-9]/gi, '_')}`;
    const lis = g.rows.map(m => { const on = !!open && m.id === open.id, more = k++ >= PHONE_ROWS && !on; if (more) hid++; return { more, html: rowHTML(m, on, mode, more) }; });
    h += `<section aria-labelledby="${esc(id)}"${lis.every(x => x.more) ? ' data-more' : ''}><h3 class="sort-gh" id="${esc(id)}">${esc(and(g.label))} · ${g.rows.length}</h3><ul class="sort-rows">${lis.map(x => x.html).join('')}</ul></section>`;
  }
  if (hid) h += `<p class="sort-all">${btn({ label: allLabel(rows.length), kind: 'quiet', id: 'sortAll', attrs: `aria-expanded="${allOpen}" aria-controls="sortListBox"` })}</p>`;
  return h + justSorted(D.U.justOpen || !rows.length) + setAsideHTML(me);
}

// ---------------------------------------------------------------------------------- the bill to decide
const ext = (href, t) => `<a class="sort-out" target="_blank" rel="noopener" href="${esc(href)}">${esc(t)}${ic('external-link')}</a>`;
// the Capitol's words, with the real word matches marked (a word counts only when it starts a word)
function mark(text, terms) {
  if (!terms.length) return esc(text);
  let out = '', i = 0; for (const x of text.matchAll(D.wordRe(terms, 'giu'))) { out += esc(text.slice(i, x.index)) + `<mark>${esc(x[0])}</mark>`; i = x.index + x[0].length; }
  return out + esc(text.slice(i));
}
const bare = s => String(s || '').replace(/\s/g, '');
const tracked = no => (S.bills || []).find(b => bare(b.bill_number) === no && b.tracked !== false) || null;
const billLink = (b, text) => `<a href="#/bill/${esc(billRef(b))}">${esc(text)}</a>`;
function sponsors(r) {
  const names = [];
  for (const s of r.sponsors || []) {
    const nm = String(s?.n ?? s?.name ?? s ?? '').trim(); if (!nm) continue;
    if (/^[A-Z]\.$/.test(nm) && names.length) names[names.length - 1] = `${nm} ${names[names.length - 1]}`; else names.push(nm);   // "LEE", "M." is one person: M. Lee
  }
  const all = names.map(sponsorName); if (!all.length) return '';
  return esc(all.length > 8 ? `${all.slice(0, 8).join(', ')} and ${all.length - 8} more` : all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}` : all[0]);
}
function factsHTML(m, list, mode) {
  const r = { ...m.r, ...D.extra(m.r) }, rows = [];   // extra: in real data, the introducers and committees read for this one bill
  rows.push(['What it does', `<span class="sort-does">${mark(r.description ? D.tidy(r.description) : D.capTitle(r.title) + '.', m.terms)}</span>`]);
  const l = r.lookalike;
  if (l && l.bill_number) {
    const t = tracked(bare(l.bill_number)), ln = D.spaced(l.bill_number), nm = t && String(t.id) === String(l.id) ? billLink(t, ln) : esc(ln);
    const c = l.coalition ? (S.campaigns || []).find(x => x.name === l.coalition) : null;
    rows.push(['Last session', `Looks like ${nm}${l.session_year ? ` (${esc(l.session_year)})` : ''}, which we ${esc(POS_PAST[l.position] || 'tracked')}${c || l.coalition ? `, under ${esc(and(D.cname(c) === 'No coalition' ? l.coalition : D.cname(c)))}` : ''}`]);
  }
  if (m.comp.length) {
    const here = new Set(list.rows.map(x => x.no)), idx = S.snapshot?.index || [];
    rows.push(['Companion bills', m.comp.map(c => { const t = D.spaced(c), tr = tracked(c);
      return here.has(c) ? `<a href="${hashFor(c, mode)}" data-no="${esc(c)}">${esc(t)}</a>` : tr ? billLink(tr, t) : idx.some(x => bare(x.bill_number) === c) ? `<a href="#/bill/${enc(c)}">${esc(t)}</a>` : esc(t); }).join(', ')]);
  }
  rows.push(['Introduced by', sponsors(r)]);
  const refs = (r.referrals || []).map(String).filter(Boolean);
  if (refs.length) rows.push(['Referred to', refs.map(x => codesOf(x).map(c => `${esc(and(cmteLabel(c, r)))} (${esc(c)})`).join(' with ')).join(', ')]);
  const sim = r.similar && r.similar.id ? (S.bills || []).find(b => b.id === r.similar.id && b.tracked !== false) : null;
  if (sim) rows.push(['Similar bill we track', `${billLink(sim, eCig(nameWords(sim)))} · ${esc(billNo(sim))} · ${esc(posWords(sim.position || ''))}`]);
  if (r.followers) rows.push(['Followed by', `${esc(n(r.followers, 'person', 'people'))} on the public site`]);
  return kv(rows);
}
// The issues the bill's words match (R-431 WALKA-7), so a sorter rarely scrolls the ninety: the words are the suggestion's own
// (staff6/suggest_issue.js wordsOf: short and common words left out); an issue matches when it shares two words or more with the bill's
// title and description, a word in the issue's name counting three times one in its description; five at most, the suggestion left out.
const matchMemo = new WeakMap();
function matchesOf(m, sg) {
  if (!matchMemo.has(m.r)) {
    const bw = new Set(wordsOf(`${m.r.title || ''} ${m.r.description || ''}`));
    matchMemo.set(m.r, D.liveIssues().map(i => { const nm = new Set(wordsOf(i.name)); let k = 0, s = 0; for (const w of new Set([...nm, ...wordsOf(i.description)])) if (bw.has(w)) { k++; s += nm.has(w) ? 3 : 1; } return { i, k, s }; })
      .filter(x => x.k >= 2).sort((a, b) => b.s - a.s || eCig(a.i.name).localeCompare(eCig(b.i.name), 'en')).map(x => x.i));
  }
  const live = new Set(D.liveIssues());
  return matchMemo.get(m.r).filter(i => i !== sg && live.has(i)).slice(0, 5);
}
// the Issue field's choices: Suggested (or the placeholder), No issue yet, Matches this bill, Same topic (the suggestion's topic), All issues
// (each issue listed once)
function issueOpts(f, m) {
  const sg = f.sg, L = D.liveIssues().slice().sort((a, b) => eCig(a.name).localeCompare(eCig(b.name), 'en')), match = matchesOf(m, sg);
  const near = sg ? L.filter(i => i !== sg && i.category === sg.category && !match.includes(i)) : [], rest = L.filter(i => i !== sg && !near.includes(i) && !match.includes(i));
  const o = i => `<option value="${esc(i.id)}"${f.issueId === i.id ? ' selected' : ''}>${esc(and(eCig(i.name)))}${i.published_at ? '' : ' (draft)'}</option>`;   // a draft says so wherever it is listed (R-398 piece 10)
  // R-409: "No issue yet" sits straight after the first entry, above the long All issues list
  return (sg ? `<optgroup label="Suggested">${o(sg)}</optgroup>` : `<option value=""${f.issueId === '' ? ' selected' : ''} disabled>Choose an issue</option>`)
    + `<option value="none"${f.issueId === 'none' ? ' selected' : ''}>No issue yet</option>`
    + (match.length ? `<optgroup label="Matches this bill">${match.map(o).join('')}</optgroup>` : '')
    + (near.length ? `<optgroup label="Same topic">${near.map(o).join('')}</optgroup>` : '') + `<optgroup label="All issues">${rest.map(o).join('')}</optgroup>`;
}
// R-434 sort-watch: what the new button does is said here, in view above the dock on arrival (under the form the dock covered it), and with a
// side picked it says that side is not saved, so Support is never dropped without a word
const posHint = pos => on('sort-watch') ? (pos === 'monitor' ? 'No stance yet. “Only watch it” needs no issue.' : '“Only watch it” saves Monitor instead.') : pos === 'monitor' ? 'Watching, no stance yet.' : '';
const trackNote = (f, me) => f.canTrack ? (f.issue && !f.issue.published_at ? `${eCig(f.issue.name)} is a draft: only the team sees it until ${me?.is_admin ? 'you publish' : (adminFirst() || 'an admin') + ' publishes'} it.` : 'Only the team sees it. It is not on the public site until someone publishes it.') : 'Choose an issue, or No issue yet, to track it.';
const field = (id, lab, opts, after = '') => `<div class="sort-f"><label for="${id}">${lab}</label><select id="${id}">${opts}</select>${after}</div>`;
function decideHTML(m, me) {
  const f = D.fieldsOf(m, me);
  const pos = D.POS_OPTS.map(([v, l]) => `<option value="${esc(v)}"${f.pos === v ? ' selected' : ''}>${esc(and(l))}</option>`).join('');
  const camps = (S.campaigns || []).map(c => `<option value="${esc(c.id)}"${f.campId === c.id ? ' selected' : ''}>${esc(and(D.cname(c)))}</option>`).join('') + `<option value=""${f.campId === '' ? ' selected' : ''}>No coalition</option>`;
  const lead = `<option value=""${f.leadId ? '' : ' selected'}>No lead yet</option>` + D.people(me).map(p => `<option value="${esc(p.id)}"${f.leadId === p.id ? ' selected' : ''}>${esc(p.label)}</option>`).join('');
  const other = m.also.length ? `${on('sort-watch') ? 'Not for us: off' : 'Off'} everyone’s list, including ${and(m.also.map(D.cname).join(' and '))}’s.` : '';
  return `<div class="sort-decide" id="sortDecide"><div class="sort-fields">`
    + field('sortPos', 'Position', pos, `<p class="sort-hint" id="sortPosHint">${esc(posHint(f.pos))}</p>`)
    + field('sortIss', 'Issue', issueOpts(f, m), `<p class="sort-hint"><a id="sortNewIssue" href="#/issues/new">No issue fits? Make a new issue</a></p>`)
    + field('sortCamp', 'Coalition', camps)
    + field('sortLead', 'Lead', lead, `<p class="sort-hint" id="sortLeadWhy"${f.why ? '' : ' hidden'}>${esc(f.why ? and(f.why) + '.' : '')}</p>`)
    + `</div><p class="sort-hint" id="sortTrackNote">${esc(and(trackNote(f, me)))}</p><p class="sort-hint" id="sortNotNote"${other ? '' : ' hidden'}>${esc(other)}</p></div>`;
}
// the ways to decide (three; four with sort-watch), docked at the card's foot (sticky, as public mode docks its buttons), so they are in view on arrival on a
// laptop and on a phone; the keys are named once, in a quiet line a phone leaves out (the buttons keep aria-keyshortcuts)
function dockHTML(m, me) {
  const f = D.fieldsOf(m, me);
  return `<div class="sort-dock" id="sortDock">`
    + `<button class="btn filled" type="button" id="sortTrack" aria-keyshortcuts="T" aria-describedby="sortTrackNote"${f.canTrack ? '' : ' disabled'}>${ic('bookmark')}<span>Track</span></button>`
    + (on('sort-watch') ? `<button class="btn quiet" type="button" id="sortWatch" aria-keyshortcuts="W" aria-describedby="sortPosHint"><span>Only watch it</span></button>` : '')
    + `<button class="btn quiet" type="button" id="sortNot" aria-keyshortcuts="N"><span>Not for us</span></button>`
    + `<button class="btn link" type="button" id="sortSkip" aria-keyshortcuts="S"><span>Skip for now</span></button>`
    + `${keysOn() ? `<p class="sort-keys">Keys: T, ${on('sort-watch') ? 'W, ' : ''}N, S</p>` : ''}</div>`;
}
// "1 of 788 matching" (the Matching words list) or "1 of 5,398" (All new bills): the same number its tab and the h1's line say.
// On a phone the fields come before the facts (R-431 RV1): the dock is docked at the screen's foot on arrival, where it covered the
// Position and Issue boxes (Track waits for an issue, so the box it waits for has to be in view); the facts read on under them. The
// order is the page's own, so the focus order and the reading order stay the order seen; the frame draws it again at the other width.
function billHTML(m, me, list, mode, total, phone = false) {
  const r = m.r, no = D.spaced(m.no), at = list.rows.findIndex(x => x.id === m.id) + 1;
  return `<article class="sort-card" id="sortCard" aria-labelledby="sortBillH"><p class="sort-kick"><span class="sort-no">${esc(no)}</span><span class="sort-of">${at.toLocaleString('en-US')} of ${esc(total)}${mode === 'all' ? '' : ' matching'}</span></p>`
    + `<h2 class="sort-bh" id="sortBillH" tabindex="-1">${esc(D.capTitle(r.title))}</h2>`
    + `<p class="sort-links">${ext(capitolUrl(r), 'The Capitol’s page')}${ext(billTextUrl(r), 'Read the bill')}</p>`
    + `${phone ? decideHTML(m, me) + factsHTML(m, list, mode) : factsHTML(m, list, mode) + decideHTML(m, me)}${dockHTML(m, me)}</article>`;
}
function emptyHTML(me, mode) {
  const w = emptyWords(me, mode);
  return `<article class="sort-card sort-done" id="sortCard"><p class="sort-tile">${ic('check')}</p><h2 class="sort-bh" id="sortBillH" tabindex="-1">${esc(w.h)}</h2><p class="sort-sub">${esc(w.sub)}</p>${emptyActions(me, mode)}</article>`;
}

// ---------------------------------------------------------------------------------- the page
// the head: the h1 with the count on its line, and beside it (an admin's) the switch between the two lists, each with its own count
const shell = (ctx, sub, body, side = '') => `<div class="wrap sort8">${backBar(ctx)}<header class="sort-head"><div class="sort-top"><h1 class="page-h">Sort new bills</h1>${sub}</div>${side}</header>${body}</div>`;
const fmt = k => (typeof k === 'number' ? k.toLocaleString('en-US') : k);
const matchN = c => (c ? (c.capped ? '400+' : c.n.toLocaleString('en-US')) : null);   // the Matching words count as countText says it
export function page(route, ctx) {
  const me = ctx.me;
  if (!D.sorts(me)) {
    cur = null;
    return { title: 'Sort new bills', name: 'Sort new bills', html: shell(ctx, '<p class="lede">New bills are sorted by the admins and by the people who own or help a coalition.</p>',
      `<p class="sort-acts">${btn({ label: 'See the bills we track', kind: 'quiet', href: '#/bills' })}</p>`) };
  }
  const mode = route.q.get('show') === 'all' && D.isAdmin(me) ? 'all' : 'matching', want = bare(route.parts[0] || '').toUpperCase();
  if (!D.hooks7.draw) D.hooks7.draw = () => { if (onSort()) ctx.refresh(); };   // a refill, or one bill's introducers, landed: draw again
  D.ensure(me, mode);
  const c = D.countOf(me), tot = D.totalAll();
  const modeTabs = D.isAdmin(me) ? tabs([{ label: 'Matching words', count: matchN(c), href: hashFor('', 'matching'), on: mode === 'matching' }, { label: 'All new bills', count: tot != null ? fmt(tot) : null, href: hashFor('', 'all'), on: mode === 'all' }], { label: 'Which new bills' }) : '';
  if (!D.ready(me, mode)) {
    cur = null; const bad = D.failed(me, mode);
    if (!bad) waitReady(me, mode, ctx);
    return { title: 'Sort new bills', name: 'Sort new bills', html: shell(ctx, bad ? '<p class="lede" role="alert">We could not load the new bills. Nothing was changed.</p>' : '<p class="lede" id="sortSum" role="status">Loading the new bills…</p>',
      bad ? `<p class="sort-acts">${btn({ label: 'Try again', kind: 'quiet', icon: 'rotate-ccw', id: 'sortRetry' })}</p>` : ''),
      bind: root => root.querySelector('#sortRetry')?.addEventListener('click', () => { D.retry(me, mode); ctx.refresh(); }) };
  }
  const list = D.listFor(me, mode), rows = list.rows;
  if (list.capped && rows.length < D.LOW) D.refill(me, mode);   // the server's list stopped at 400 and the rows are running low: read the next ones
  if (!rows.length && D.more(me, mode)) {
    cur = null;
    return { title: 'Sort new bills', name: 'Sort new bills', html: shell(ctx, '<p class="lede" id="sortSum" role="status">Loading more new bills…</p>', `<div class="sort-cols"><div class="sort-list">${justSorted(true)}</div></div>`, modeTabs), bind: root => bindSort(root, ctx) };
  }
  takeNew(me, rows);   // back from making a new issue for a bill: the new draft is picked for that bill, which opens (unless the address names another)
  const found = rows.find(x => x.no === want), m = found || (want ? rows[0] : rows.find(x => x.id === D.U.sel) || rows[0]) || null;
  if (want && !found && onSort()) history.replaceState(history.state, '', hashFor(m ? m.no : '', mode));   // an unknown or already sorted number: the first bill opens and the address says so
  if (m) D.U.sel = m.id;
  cur = { me, mode, list, m, ctx };
  // one count story: the h1's line says the open list's count, its tab says the same, and the card says "1 of" it
  const total = mode === 'all' ? fmt(tot != null ? tot : rows.length) : (matchN(c) || fmt(rows.length));
  const sum = mode === 'all' ? `${total} to sort` : (c ? D.countText(c) : `${fmt(rows.length)} to sort`);
  const note = mode === 'all' ? `<p class="sort-note">Bills that match words come first. <a id="sortSearchLink" href="#/search">Search every bill</a></p>` : '';
  const html = shell(ctx, `<p class="sort-sum" id="sortSum" role="status">${esc(sum)}</p>`,
    `<div class="sort-cols"><div class="sort-pane">${m ? billHTML(m, me, list, mode, total, !!ctx.phone) : emptyHTML(me, mode)}</div><nav class="sort-list${allOpen ? ' all' : ''}" id="sortListBox" aria-labelledby="sortListH">${listHTML(me, mode, list, m)}</nav></div>`, modeTabs + note);
  return { title: m ? `Sort new bills · ${D.spaced(m.no)}` : 'Sort new bills', name: 'Sort new bills', html, bind: root => bindSort(root, ctx) };
}
// R-398 piece 10 (door two): "No issue fits?" opens staff8's own New issue page. staff7 opened that form as a panel over this page and
// picked the saved draft for the bill; here the form is a page of its own, so the pick is made when the person comes back: a draft they made
// since following the link is picked for that bill (nothing is saved until Track), and the sort is as it was (the open bill, the list's place
// and every other pick live in sort_data.js's U).
let newFor = null, picked = null;   // newFor: { id, no, by, had } while the person is away making an issue; picked: what to say once back
function takeNew(me, rows) {
  const w = newFor; newFor = null;
  if (!w || !me || w.by !== me.id || !rows.some(x => x.id === w.id)) return;
  const i = D.liveIssues().filter(x => !w.had.has(String(x.id)) && (x.created_by === me.id || x.owner_id === me.id)).pop();
  if (!i) return;
  (D.U.pick[w.id] ||= {}).issue = i.id; D.U.sel = w.id; picked = { no: w.no, name: eCig(i.name) };
}

// the queue is read after the first draw: draw again when it lands (the frame's minute does not redraw a page that says it is loading)
let wait = 0;
function waitReady(me, mode, ctx) {
  if (wait) return;
  const start = Date.now();
  wait = setInterval(() => {
    const done = D.ready(me, mode) || D.failed(me, mode);
    if (!done && onSort() && Date.now() - start < 30000) return;
    clearInterval(wait); wait = 0;
    if (onSort()) ctx.refresh();
  }, 100);
}

// ---------------------------------------------------------------------------------- deciding
// open a bill (or none) without a new step in Back's trail, drawn again in place; the next bill's heading takes the focus
function show(no, ctx, { focus = true } = {}) {
  const h = hashFor(no, cur?.mode || 'matching');
  if (onSort() && location.hash !== h) history.replaceState(history.state, '', h);
  ctx.refresh();
  if (!focus) return;
  const hd = $('sortBillH'); if (hd) { hd.focus({ preventScroll: true }); if (ctx.phone || matchMedia('(max-width: 899px)').matches) $('sortCard')?.scrollIntoView({ block: 'start' }); }
}
const after = (rows, id) => { const i = rows.findIndex(x => x.id === id), rest = rows.filter(x => x.id !== id); return rest[i] || rest[i - 1] || null; };
function lock(on) { document.querySelectorAll('#sortDecide select, #sortDock .btn').forEach(e => { if (on) { e.dataset.was = e.disabled ? '1' : ''; e.disabled = true; } else if (e.dataset.was !== undefined) { e.disabled = e.dataset.was === '1'; delete e.dataset.was; } }); }
// R-434 sort-watch: "Only watch it" is Track with Monitor, and with No issue yet when none is picked; the coalition and the lead are what their
// fields say. With "No lead yet" the live database makes the person who pressed the lead (migration 203: coalesce(p_lead, v_me)), so live it is
// sent and said that way until that is changed; the practice copy keeps nobody. The earlier picks are put back once the call ends, saved or not,
// so a failure or an Undo finds the fields as they were.
async function watch(m, me) {
  const had = D.U.pick[m.id], f = D.fieldsOf(m, me), lead = f.leadId || (DEMO ? '' : me.id);
  D.U.pick[m.id] = { ...had, pos: 'monitor', issue: f.issue ? f.issue.id : 'none', camp: f.campId, lead };
  let d;
  try { d = await D.track(m, me); } finally { if (had) D.U.pick[m.id] = had; else delete D.U.pick[m.id]; }
  // a bill that already had a position keeps it (the database's rule), so then Track's own words stay: they name it
  const kept = (S.bills || []).find(b => b.id === m.id)?.position;
  if (kept && kept !== 'monitor') return d;
  const w = `${f.issue ? 'on ' + eCig(f.issue.name) : 'no issue yet'}, ${!lead ? 'no lead yet' : lead === me.id ? 'you lead' : `${D.leadName(me, lead)} leads`}`;
  d.text = `Only watching: ${w}`; d.toast = `${D.spaced(m.no)}: only watching, ${w}. Not on the public site.`;
  return d;
}
async function decide(kind) {
  const c = cur; if (!c || !c.m || D.U.busy || !onSort()) return;
  const { me, m, list, ctx } = c;
  if (kind === 'track' && !D.fieldsOf(m, me).canTrack) return;
  D.U.busy = true; lock(true);
  const next = after(list.rows, m.id);
  try {
    const d = kind === 'track' ? await D.track(m, me) : kind === 'watch' ? await watch(m, me) : await D.notForUs(m, me);
    D.U.busy = false;
    show(next ? next.no : '', ctx);
    ctx.toast(and(d.toast), { undo: () => undoOne(d, ctx), ms: 10000 });
  } catch (e) {
    lock(false);
    ctx.toast(D.plainError(e, `${D.spaced(m.no)} was not ${kind === 'track' ? 'tracked' : kind === 'watch' ? 'saved' : 'set aside'}.`), { ms: 8000 });
  } finally { D.U.busy = false; }
}
async function undoOne(d, ctx) {
  if (D.U.busy) return;
  D.U.busy = true;
  try {
    const r = await D.undo(d);
    D.U.busy = false;
    if (!r.gone) D.U.sel = d.id;
    if (onSort()) show(r.gone ? '' : d.no, ctx);
    ctx.toast(r.said, { ms: 6000 });
  } catch (e) { ctx.toast(D.plainError(e, `${D.spaced(d.no)} was not put back.`), { ms: 10000 }); }
  finally { D.U.busy = false; }
}
function skipIt() {
  const c = cur; if (!c || !c.m || D.U.busy) return;
  const rows = c.list.rows, i = rows.findIndex(x => x.id === c.m.id), next = rows[i + 1] || rows.find(x => x.id !== c.m.id) || null;
  D.skip(c.m.id); if (next) D.U.sel = next.id; show(next ? next.no : c.m.no, c.ctx);
}
function move(step) {
  const c = cur; if (!c || !c.m) return; const rows = c.list.rows, i = rows.findIndex(x => x.id === c.m.id), t = rows[i + step]; if (!t) return;
  D.U.sel = t.id; show(t.no, c.ctx, { focus: false });
  document.querySelector('.sort-row[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
}

// the four fields change in place (nothing is drawn again, so the focus stays)
function patch() {
  const c = cur; if (!c || !c.m) return; const f = D.fieldsOf(c.m, c.me);
  const set = (id, fn) => { const e = $(id); if (e) fn(e); };
  set('sortLead', e => { if (e.value !== f.leadId) e.value = f.leadId; });
  set('sortLeadWhy', e => { e.textContent = f.why ? and(f.why) + '.' : ''; e.hidden = !f.why; });
  set('sortPosHint', e => { e.textContent = posHint(f.pos); });
  set('sortTrack', e => { if (!D.U.busy) e.disabled = !f.canTrack; });
  set('sortTrackNote', e => { e.textContent = and(trackNote(f, c.me)); });
}
function bindSort(root, ctx) {
  const el = root.querySelector('.sort8'); if (!el) return;
  if (picked) { const p = picked; picked = null; ctx.toast(`${and(p.name)} is picked for ${D.spaced(p.no)}.`, { ms: 6000 }); }
  const list = el.querySelector('.sort-list');
  if (list) {
    list.scrollTop = D.U.wlY; list.addEventListener('scroll', () => { D.U.wlY = list.scrollTop; }, { passive: true });
  }
  el.addEventListener('click', e => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const tab = e.target.closest('.sort-head .tabs a[href]');
    // Matching words / All new bills: the same page with the other list, so it takes this page's place in Back's trail (the frame's
    // go with replace): Back still names where the person came from, never "Back to Sort new bills" (R-431 fix round check)
    if (tab) { e.preventDefault(); ctx.go(tab.getAttribute('href'), { replace: true }); return; }
    if (e.target.closest('#sortNewIssue')) { if (cur?.m) newFor = { id: cur.m.id, no: cur.m.no, by: cur.me.id, had: new Set((S.issues || []).map(i => String(i.id))) }; return; }   // the link goes on to #/issues/new
    const all = e.target.closest('#sortAll');
    if (all) {   // a phone's "Show all" / "Show fewer": the rows are drawn already; only the list's class changes, and the button stays in view
      allOpen = !allOpen; list?.classList.toggle('all', allOpen); all.setAttribute('aria-expanded', String(allOpen));
      const s = all.querySelector('span'); if (s) s.textContent = allLabel(cur?.list?.rows.length || 0);
      if (!allOpen) all.scrollIntoView({ block: 'nearest' });
      return;
    }
    const row = e.target.closest('a[data-no]');
    if (row && cur) { e.preventDefault(); const m = cur.list.rows.find(x => x.no === row.dataset.no); if (m) D.U.sel = m.id; show(row.dataset.no, ctx); return; }   // another bill of the list: in place, not a new step in Back's trail
    const u = e.target.closest('button[data-undo]');
    if (u) { const d = D.U.decisions.find(x => String(x.id) === u.dataset.undo); if (d) undoOne(d, ctx); return; }
    const js = e.target.closest('#sortJustBtn');
    if (js) { D.U.justOpen = js.getAttribute('aria-expanded') !== 'true'; js.setAttribute('aria-expanded', String(D.U.justOpen)); const l = $('sortJust'); if (l) l.hidden = !D.U.justOpen; return; }
    if (e.target.closest('#sortTrack')) decide('track');
    else if (e.target.closest('#sortWatch')) decide('watch');
    else if (e.target.closest('#sortNot')) decide('skip');
    else if (e.target.closest('#sortSkip')) skipIt();
  });
  const c = cur; if (!c || !c.m) return;
  const id = c.m.id, put = (k, v) => { (D.U.pick[id] ||= {})[k] = v; patch(); };
  el.querySelector('#sortPos')?.addEventListener('change', e => put('pos', e.target.value));
  el.querySelector('#sortIss')?.addEventListener('change', e => put('issue', e.target.value));
  el.querySelector('#sortCamp')?.addEventListener('change', e => put('camp', e.target.value));
  el.querySelector('#sortLead')?.addEventListener('change', e => put('lead', e.target.value));
}

// Keys: T track, W only watch (sort-watch), N not for us, S skip for now, U undo the latest, the arrow keys move in the list. Only from the page itself (never in a
// field), and only when shortcuts are on in My settings.
document.addEventListener('keydown', e => {
  if (!cur || !onSort() || !document.querySelector('.sort8 #sortCard') || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || !keysOn()) return;
  const t = e.target; if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === 't') { e.preventDefault(); decide('track'); }
  else if (k === 'w' && on('sort-watch')) { e.preventDefault(); decide('watch'); }
  else if (k === 'n') { e.preventDefault(); decide('skip'); }
  else if (k === 's') { e.preventDefault(); skipIt(); }
  else if (k === 'u') { const d = D.U.decisions[0]; if (d && cur.ctx) { e.preventDefault(); undoOne(d, cur.ctx); } }
  else if (k === 'ArrowDown' && !e.shiftKey) { e.preventDefault(); move(1); }
  else if (k === 'ArrowUp' && !e.shiftKey) { e.preventDefault(); move(-1); }
});
