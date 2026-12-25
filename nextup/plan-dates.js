// My Plan (R-443): dates on picks, and the month as a calendar. Coordinators asked for one.
// A date is one row: { id, pick_id, on: 'YYYY-MM-DD', from: 'HH:MM' or '', to: 'HH:MM' or '', place, removed_at, created_at }. It belongs to a pick and falls inside that pick's month.
// A date is always a choice: a pick with none is as it was, and nothing here counts, totals or warns, so that a month does not read like a list of things that are late.
// The dates of a pick that is taken out are not deleted or written to. They are just not shown, so Undo, "Bring back my picks" and picking the idea again bring them back with it.
// `on` and the times are Hawaiʻi's calendar and clock as plain words. They are never made into a moment in the browser's own time zone: the only Date here is a UTC one, to find a weekday.
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as M from './m.js';
import * as time from './time.js';
import { DEMO } from '../staff6/data.js';
import { plans, dates, typed, mine, saveMine } from './keep.js';
import { hasPlan } from './can.js';
import * as people from './signups.js';      // the third choice in the switch; fetched whenever this file is, and never without it
const { esc, does, line } = K;

/** The one switch, with DEMO at the head of plan.js, which fetches this file: the practice copy only, until the table for dates exists. It turns on for the real tracker once that does, with
 *  keep.js reading and saving it. */
export const on = DEMO;
// Its own sheet, asked for only when the switch is on, so that the real tracker gets nothing new.
if (on) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('plan-dates.css', import.meta.url).href }));

// ---------- words ----------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], STAGE = { g: ['today', 'Sign-ups'], r: ['later', 'Get ready'], e: ['far', 'Act'] };
const two = n => String(n).padStart(2, '0'), parts = d => d.split('-').map(Number), weekday = d => { const [y, m, n] = parts(d); return new Date(Date.UTC(y, m - 1, n)).getUTCDay(); };
const monthName = d => MONTHS[parts(d)[1] - 1], lengthOf = m => { const [y, n] = parts(m); return new Date(Date.UTC(y, n, 0)).getUTCDate(); };
/** "Saturday, April 11" */
const dayName = d => `${DAYS[weekday(d)]}, ${monthName(d)} ${parts(d)[2]}`, fullDay = d => `${dayName(d)}, ${parts(d)[0]}`;
const clock = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return !m && h === 12 ? 'noon' : !m && !h ? 'midnight' : `${h % 12 || 12}${m ? `:${two(m)}` : ''} ${h < 12 ? 'AM' : 'PM'}`; };
const hours = d => !d.from ? '' : d.to ? `${clock(d.from)} to ${clock(d.to)}` : clock(d.from);      // an end always has a start (the form holds to it, as the database will)
/** "Sat, April 11, 9 AM to noon, Kapolei Library": the same words on the page, in the panel, on paper, in the copied text and for an admin who reads */
export const words = d => [`${DAYS[weekday(d.on)].slice(0, 3)}, ${monthName(d.on)} ${parts(d.on)[2]}`, hours(d), d.place].filter(Boolean).join(', ');
const inOrder = (a, b) => a.on.localeCompare(b.on) || String(a.from).localeCompare(String(b.from)) || String(a.created_at).localeCompare(String(b.created_at));
/** the dates of one pick in a list of rows, soonest first. theirs.js uses it on another person's rows */
export const among = (l, pick) => !on ? [] : (l || []).filter(d => d.pick_id === pick && !d.removed_at).sort(inOrder);

// ---------- what is known ----------
let rows = [], changes = 0;
/** a number that goes up each time a date is added, changed, removed or put back, or a pick is taken out or put back (plan.js says so with touch), so that another page can tell that its copy is old */
export const stamp = () => changes, touch = () => { changes++; };
export const load = async () => { if (!on) return; rows = await dates.read(); await people.load(); };
/** A person's own dates from one day to another, both included ('YYYY-MM-DD'), for any page: it reads for itself. Only dates of picks that are still picked.
 *  Each: { id, on, from, to, place, title, stage } where stage is 'g', 'r' or 'e' (STAGES' keys in plan.js). */
export async function datesBetween(from, to) {
  if (!on || !hasPlan()) return [];
  const [{ ideas, rows: picks }, all] = await Promise.all([plans.read(), dates.read()]);
  return all.filter(d => !d.removed_at && d.on >= from && d.on <= to).sort(inOrder).flatMap(d => {
    const p = picks.find(r => r.id === d.pick_id && !r.removed_at); if (!p) return []; const i = p.idea_id && ideas.find(x => x.id === p.idea_id), stage = p.idea_id ? i?.stage : p.own_stage;
    return stage ? [{ id: d.id, on: d.on, from: d.from, to: d.to, place: d.place, title: i ? i.title : p.own_title, stage }] : [];
  });
}

// ---------- the page it is part of ----------
// plan.js says which month is open and what is picked in it: [{ id: the pick's row, title, stage }], in the order of the stages.
let page = null;
// People offers what is picked for the month it is and for the open month. somewhere(m): both, without repeats. In "To what?" the dated ones come first, and one with no date is offered by its title.
const somewhere = m => [...new Map([...page.picksIn(m), ...page.picks()].map(p => [p.id, p])).values()];
export const setup = x => { page = x; people.setup({ show: x.show, titles: m => somewhere(m).map(p => p.title), coming: from => {
  const all = page.picksIn(), l = rows.filter(d => !d.removed_at && d.on >= from).sort(inOrder).flatMap(d => { const p = all.find(p => p.id === d.pick_id); return p ? [{ title: p.title, on: d.on }] : []; }), has = new Set(l.map(d => d.title));
  return [...l, ...[...new Set(somewhere(`${from.slice(0, 7)}-01`).filter(p => !of(p.id).length).map(p => p.title))].filter(t => !has.has(t)).map(title => ({ title, on: '' }))]; } }); };
const picks = () => page.picks(), pickOf = id => picks().find(p => p.id === id), of = id => among(rows, id), ofMonth = () => picks().flatMap(p => of(p.id).map(d => ({ ...d, pick: p }))).sort(inOrder);
export const view = () => on && ['cal', 'people'].includes(mine().planView) ? mine().planView : 'list';
export const toList = () => { if (view() !== 'list') { delete mine().planView; saveMine(); } };
const opened = new Set(); let ask = null, err = null;      // opened: days that show all they have. ask: the empty day that was pressed. err: what is wrong in the form, { field, text }
/** another month, or another person */
export const settle = () => { opened.clear(); ask = err = null; people.settle(); };
/** an own idea that was worded anew is a new pick: its dates go with it */
export const carry = (from, to) => { const l = rows.filter(d => d.pick_id === from); if (l.length) touch(); l.forEach(d => { d.pick_id = to; dates.save({ ...d }, { pick_id: to }); }); return l.length; };      // how many, so that the page is drawn again

// ---------- the form ----------
// One is open at a time. Which one, and what is typed in it, are kept through a redraw and a reload, until it is saved or cancelled.
const form = () => mine().planDate || null, setForm = f => { if (f) mine().planDate = f; else delete mine().planDate; err = null; saveMine(); };
const key = f => `plandate:${f.pick}:${f.id || 'new'}`;
const draft = f => { const d = f.id ? rows.find(r => r.id === f.id) : null; let t = null; try { t = JSON.parse(typed(key(f)) || 'null'); } catch { /* not words of ours */ } return { on: '', from: '', to: '', place: '', ...d ? { on: d.on, from: d.from, to: d.to, place: d.place } : f.day ? { on: f.day } : {}, ...t }; };
/** the form to show for this pick, if one is open and still means something */
const openFor = id => { const f = form(); return f && f.pick === id && (!f.id || of(id).some(d => d.id === f.id)) ? f : null; };
const wrong = k => err?.field === k ? `<p class="pld-err" id="pld-err" role="alert">${esc(err.text)}</p>` : '';
const field = (k, type, label, v, more = '') => `<div class="pld-f pld-${k}"><label for="pld-${k}">${label}</label><input id="pld-${k}" type="${type}" value="${esc(v)}" ${more} data-plan="pld" data-field="${k}" data-box="pld:${k}"${err?.field === k ? ' aria-invalid="true" aria-describedby="pld-err"' : ''}>${wrong(k)}</div>`;
function formHtml(f, named) {
  const p = pickOf(f.pick), v = draft(f), month = page.month(), last = `${month.slice(0, 8)}${two(lengthOf(month))}`;
  return `<div class="pld-form" role="group" aria-label="${esc(`${f.id ? 'Change the date' : 'Add a date'}: ${p.title}`)}">${named ? `<b class="pld-for">${esc(p.title)}</b>` : ''}${f.fresh ? `<p class="pld-is" role="status">It’s on your calendar for ${dayName(rows.find(r => r.id === f.id).on)}. Add a time and a place if you like.</p>` : ''}${field('on', 'date', 'Date', v.on, `min="${month}" max="${last}"`)}${field('from', 'time', 'Starts <span>(optional)</span>', v.from)}${field('to', 'time', 'Ends <span>(optional)</span>', v.to)}${field('place', 'text', 'Place <span>(optional)</span>', v.place, 'maxlength="120" autocomplete="off" enterkeyhint="done"')}<div class="pld-acts"><button type="button" class="btn main small" ${does('plandatesave')}>Save</button>${f.fresh ? '' : `<button type="button" class="link" ${does('plandatecancel')}>Cancel</button>`}${f.id ? `<button type="button" class="link pld-remove" ${does('plandateremove')}>Remove</button>` : ''}</div></div>`;
}
const spoken = (d, title) => [fullDay(d.on), hours(d), d.place, title].filter(Boolean).join(', ');
const addButton = (p, f) => `<button type="button" class="pld-add link" ${does('plandate', p.id)} aria-expanded="${!!f && !f.id}" aria-label="${esc(`Add a date: ${p.title}`)}">Add a date</button>`;

// ---------- in the list: under a picked idea ----------
export function under(id) {
  if (!on || !page) return ''; const p = pickOf(id); if (!p) return ''; const f = openFor(id), l = of(id);
  return `${addButton(p, f)}${l.length ? `<ul class="pld-lines">${l.map(d => `<li><button type="button" ${does('plandate', id, d.id)} aria-expanded="${f?.id === d.id}" aria-label="${esc(`Change: ${spoken(d, p.title)}`)}">${esc(words(d))}</button></li>`).join('')}</ul>` : ''}${f ? formHtml(f) : ''}`;
}
/** in the panel: the same words, to read */
export const said = id => among(rows, id).map(d => `<span class="pld-said">${esc(words(d))}</span>`).join('');
/** the words of each date of a pick, for paper and for the copied text */
export const onDays = id => among(rows, id).map(words);
export const toggle = () => !on ? '' : `<div class="pld-switch" role="group" aria-label="Show the month as">${[['list', 'List'], ['cal', 'Calendar'], ['people', 'People']].map(([k, t]) => `<button type="button" ${does('planview', k)} aria-pressed="${view() === k}">${t}</button>`).join('')}</div>`;

// ---------- the calendar ----------
const tone = p => STAGE[p.stage][0];
const entry = (d, list) => `<button type="button" class="pld-e ${tone(d.pick)}${form()?.id === d.id ? ' at' : ''}" ${does('plandate', d.pick.id, d.id)} aria-expanded="${form()?.id === d.id}" aria-label="${esc(`Change: ${spoken(d, d.pick.title)}, ${STAGE[d.pick.stage][1]}`)}">${list ? `<b>${esc(d.pick.title)}</b>${hours(d) || d.place ? `<span>${esc([hours(d), d.place].filter(Boolean).join(', '))}</span>` : ''}` : `${hours(d) ? `<b>${esc(clock(d.from))}</b> ` : ''}<span>${esc(d.pick.title)}</span>`}</button>`;
function asking(day) {
  const l = picks();
  return `<div class="pld-ask" role="group" aria-labelledby="pld-q"><b id="pld-q" tabindex="-1">${l.length ? `What are you doing on ${dayName(day)}?` : `Nothing is picked for ${monthName(day)} yet.`}</b>${l.length ? `<div class="pld-choose">${l.map(p => `<button type="button" class="${tone(p)}" ${does('planchoose', p.id, day)}>${esc(p.title)}</button>`).join('')}</div>` : ''}<div class="pld-acts">${l.length ? '' : `<button type="button" class="btn main small" ${does('planview', 'list')}>Choose in the list</button>`}<button type="button" class="link" ${does('planaskx')}>Cancel</button></div></div>`;
}
export function calendar(must) {
  if (view() === 'people') return people.screen(must);
  const month = page.month(), name = monthName(month), phone = APP.phone.matches, all = ofMonth(), today = time.ymd(time.now()), n = lengthOf(month), lead = weekday(month), days = Array.from({ length: n }, (_, i) => `${month.slice(0, 8)}${two(i + 1)}`);
  const f = form() && pickOf(form().pick) && openFor(form().pick), fd = f && (f.id ? rows.find(r => r.id === f.id).on : f.day);
  const anyday = picks().filter(p => !of(p.id).length), inAny = f && !f.id && !f.day && anyday.some(p => p.id === f.pick);
  // where the form stands: on a phone a date that is changed opens in the list under the grid; a day's form, and that of a date just made from a pressed day, stands under its week; a pick with no date yet, beside its name
  const inList = f && f.id && phone && !f.fresh, inGrid = f && !inList && fd && days.includes(fd), loose = f && !inList && !inGrid && !inAny;
  const cell = day => {
    const l = all.filter(d => d.on === day), now = day === today, label = `${fullDay(day)}${now ? ', today' : ''}${l.length ? `. ${l.map(d => [hours(d), d.pick.title].filter(Boolean).join(' ')).join('. ')}` : ''}. Add something on this day`;
    const shown = opened.has(day) ? l : l.slice(0, 3), rest = l.length - shown.length;
    return `<div class="pld-cell${l.length ? ' has' : ''}${now ? ' today-is' : ''}${ask === day || inGrid && (!f.id || phone) && fd === day ? ' at' : ''}"><button type="button" class="pld-n" ${does('planday', day)} aria-label="${esc(label)}"><span>${parts(day)[2]}</span>${now ? '<em>Today</em>' : ''}${phone && l.length ? '<i aria-hidden="true"></i>' : ''}</button>${phone ? '' : `${shown.map(d => entry(d)).join('')}${rest ? `<button type="button" class="pld-rest" ${does('planmoreon', day)} aria-label="${esc(`${rest} more on ${dayName(day)}`)}">${rest} more</button>` : ''}`}</div>`;
  };
  let grid = DAYS.map(d => `<span class="pld-wd" aria-hidden="true">${d.slice(0, phone ? 1 : 3)}</span>`).join('') + '<span></span>'.repeat(lead), week = [];
  days.forEach((day, i) => {
    grid += cell(day); week.push(day); if ((lead + i) % 7 !== 6 && i !== n - 1) return;
    if (inGrid && week.includes(fd)) grid += `<div class="pld-wide">${formHtml(f, true)}</div>`; else if (ask && week.includes(ask)) grid += `<div class="pld-wide">${asking(ask)}</div>`; week = [];
  });
  const byDay = !phone || !all.length ? '' : `<section class="pld-days" aria-label="${name}’s dates">${days.filter(day => all.some(d => d.on === day)).map(day => `<div class="pld-dayhead"><h2 tabindex="-1" data-day="${day}">${dayName(day)}${day === today ? ', today' : ''}</h2><button type="button" class="link" ${does('planaddon', day)} aria-label="${esc(`Add something on ${dayName(day)}`)}">Add</button></div><ul>${all.filter(d => d.on === day).map(d => `<li>${entry(d, true)}${inList && f.id === d.id ? formHtml(f, true) : ''}</li>`).join('')}</ul>`).join('')}</section>`;
  const any = anyday.length ? `<section class="pld-any"><h2>Any day in ${name}</h2><ul>${anyday.map(p => `<li class="${tone(p)}"><i aria-hidden="true"></i><b>${esc(p.title)}</b>${addButton(p, f && f.pick === p.id ? f : null)}${inAny && f.pick === p.id ? formHtml(f) : ''}</li>`).join('')}</ul></section>`
    : picks().length ? '' : `<p class="pld-none">Nothing is picked for ${name} yet. <button type="button" class="link" ${does('planview', 'list')}>Choose in the list</button></p>`;
  return `<h1 class="d" tabindex="-1">${name} calendar</h1>${picks().length ? '<p class="pl-lead">Press a day to add something.</p>' : ''}<div class="pl-list pld-cal">${loose ? formHtml(f, true) : ''}<div class="pld-grid" role="group" aria-label="${name} ${parts(month)[0]}">${grid}</div>${all.length ? `<ul class="pld-key" aria-label="The colours">${Object.values(STAGE).map(([t, s]) => `<li class="${t}"><i aria-hidden="true"></i>${s}</li>`).join('')}</ul>` : ''}${byDay}${any}${must}</div>`;
}

// ---------- what a press does ----------
const find = s => [...document.querySelectorAll(`#v-plan ${s}`)].find(x => x.getClientRects().length), sel = (verb, a, b) => `[data-do="${verb}"][data-a="${a}"]${b ? `[data-b="${b}"]` : ':not([data-b])'}`;
const focus = (...list) => { const el = list.map(find).find(Boolean) || find('h1'); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); } };
/** a form that has just opened: whole in sight, and the keyboard in its first box that still needs something */
const enter = first => { const el = find('.pld-form'); if (!el) return; el.scrollIntoView({ block: 'nearest' }); el.querySelector(`#pld-${first}`)?.focus({ preventScroll: true }); };
const read = () => Object.fromEntries(['on', 'from', 'to', 'place'].map(k => [k, find(`#pld-${k}`)?.value || '']));
const fail = (k, text) => { err = { field: k, text }; page.show(); const x = find(`#pld-${k}`); x?.focus(); x?.scrollIntoView({ block: 'nearest' }); return null; };
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
const save = async (r, change) => { Object.assign(r, change); touch(); try { await dates.save({ ...r }, change); } catch (x) { APP.trouble(x); } };
/** What is typed in the open form, saved. Null when it cannot be: the form then says why. */
function put(f) {
  const v = read(), month = page.month(), bad = k => find(`#pld-${k}`)?.validity.badInput;
  if (bad('on') || !v.on || v.on.slice(0, 7) !== month.slice(0, 7)) return fail('on', `Pick a day in ${monthName(month)}.${!bad('on') && v.on.slice(0, 7) > month.slice(0, 7) ? ` For a day in ${monthName(v.on)}, add this idea to ${monthName(v.on)} first.` : ''}`);
  for (const k of ['from', 'to']) if (bad(k)) return fail(k, 'Finish the time, or leave it empty.');
  if (v.to && !v.from) return fail('from', 'Add a start time too.');
  if (v.to && v.to <= v.from) return fail('to', 'The end needs to be after the start.');
  let r = f.id && rows.find(x => x.id === f.id); if (!r) rows.push(r = { id: uuid(), pick_id: f.pick, removed_at: null, created_at: new Date().toISOString() });
  save(r, { on: v.on, from: v.from.slice(0, 5), to: v.to.slice(0, 5), place: v.place.trim().slice(0, 120) }); typed(key(f), ''); setForm(null); if (view() === 'cal') opened.add(r.on); return r;
}
/** Another day or another date is pressed while a form stands open. What was typed in it is saved first, and said, so that nothing is lost without a word; what cannot be saved stays open and
 *  says why, and false comes back. Only Cancel and Escape let it go. */
function leave() {
  const f = form(); if (!f || !find('.pld-form:not(.pls-form)')) return true; const now = read(), d = f.id && rows.find(r => r.id === f.id), was = d || { on: f.day || '', from: '', to: '', place: '' };
  if (['on', 'from', 'to', 'place'].every(k => now[k].trim() === was[k]) && !['on', 'from', 'to'].some(k => find(`#pld-${k}`)?.validity.badInput)) { typed(key(f), ''); setForm(null); return true; }
  const title = pickOf(f.pick).title, r = put(f); if (!r) return false; APP.tell(`Saved: ${title}, ${words(r)}`); return true;
}
const back = f => [f.id ? sel('plandate', f.pick, f.id) : null, f.day ? sel('planday', f.day) : null, sel('plandate', f.pick)].filter(Boolean);

if (on) Object.assign(APP.verbs, {
  planview: k => { if (k === 'list') toList(); else { mine().planView = k; saveMine(); } settle(); page.show(); [document.querySelector('#v-plan .pl'), find('.pl-list')].forEach(x => { if (x) x.scrollTop = 0; }); focus(sel('planview', k)); },
  plandate: (pick, id) => { const f = form(); ask = null; if (f && f.pick === pick && (f.id || '') === (id || '') && !f.day) { if (leave()) { page.show(); focus(...back(f)); } return; } if (!leave()) return; setForm({ pick, id: id || null }); page.show(); enter('on'); },
  // from another page: the month of this date, and the date open to be changed
  planat: async id => { try { if (!rows.some(r => r.id === id)) await load(); } catch (x) { return APP.trouble(x); } const r = rows.find(x => x.id === id && !x.removed_at); if (!r) return;
    page.at(`${r.on.slice(0, 7)}-01`); mine().planView = 'cal'; ask = null; setForm({ pick: r.pick_id, id }); APP.go('plan'); setTimeout(() => enter('on'), 60); },
  planaddon: day => { if (!leave()) return; setForm(null); ask = day; page.show(); const q = find('.pld-ask'); if (q) { q.scrollIntoView({ block: 'nearest' }); document.getElementById('pld-q').focus({ preventScroll: true }); } },
  // the idea is on the day as soon as it is chosen: people take it to be, and a time and a place may come later or not at all
  planchoose: (pick, day) => { if (!ask) return; ask = null; const r = { id: uuid(), pick_id: pick, removed_at: null, created_at: new Date().toISOString() }; rows.push(r); save(r, { on: day, from: '', to: '', place: '' }); opened.add(day); setForm({ pick, id: r.id, fresh: true }); page.show(); enter('from'); },
  planaskx: () => { const day = ask; ask = null; page.show(); focus(sel('planaddon', day), sel('planday', day)); },
  planday: day => { if (APP.phone.matches && ofMonth().some(d => d.on === day)) { ask = null; page.show(); const h = find(`[data-day="${day}"]`); if (h) { h.focus({ preventScroll: true }); h.scrollIntoView({ block: 'start', behavior: APP.calm.matches ? 'auto' : 'smooth' }); } return; }
    APP.verbs.planaddon(day); },
  planmoreon: day => { opened.add(day); const before = ofMonth().filter(d => d.on === day)[3]; page.show(); if (before) focus(sel('plandate', before.pick.id, before.id)); },
  plandatecancel: () => { const f = form(); if (!f) return; typed(key(f), ''); setForm(null); page.show(); focus(...back(f)); },
  plandatesave: () => {
    const f = form(); if (!f || !find('.pld-form')) return; const r = put(f); if (!r) return; page.show(); focus(sel('plandate', f.pick, r.id)); APP.say(`Saved: ${words(r)}`);
  },
  plandateremove: () => {
    const f = form(), r = f?.id && rows.find(x => x.id === f.id); if (!r) return; typed(key(f), ''); setForm(null); save(r, { removed_at: new Date().toISOString() });
    const e = M.commit({ kind: 'plan', say: 'That date is removed', on: `plandate:${r.id}`, back: async () => { await save(r, { removed_at: null }); setTimeout(() => focus(sel('plandate', r.pick_id, r.id)), 30); } });
    APP.undoLine(e); APP.say(APP.phone.matches ? e.say : `${e.say}. To undo, press ${/Mac/.test(navigator.platform) ? 'Command' : 'Control'} Z`); page.show(); focus(sel('plandate', f.pick), sel('planday', r.on));
  },
});
if (on) {
  const keep = ev => { if (ev.target.dataset?.plan !== 'pld') return; const f = form(); if (f) typed(key(f), JSON.stringify(read())); };
  document.addEventListener('input', keep); document.addEventListener('change', keep);
  document.addEventListener('keydown', ev => {
    if (ev.isComposing || !ev.target.closest?.('.pld-form:not(.pls-form), .pld-ask')) return;
    if (ev.key === 'Escape') { ev.preventDefault(); APP.verbs[ev.target.closest('.pld-ask') ? 'planaskx' : 'plandatecancel'](); }
    else if (ev.key === 'Enter' && ev.target.dataset?.plan === 'pld') { ev.preventDefault(); APP.verbs.plandatesave(); }
  });
}
