// My Plan (R-443): dates on picks, and the month as a calendar. Coordinators asked for one.
// A date is one row: { id, pick_id, on: 'YYYY-MM-DD', from: 'HH:MM' or '', to: 'HH:MM' or '', place, removed_at, created_at }. It belongs to a pick and falls inside that pick's month.
// A date is always a choice: a pick with none is as it was, and nothing here counts, totals or warns, so that a month does not read like a list of things that are late.
// The dates of a pick that is taken out are not deleted or written to. They are just not shown, so Undo, "Bring back my picks" and picking the idea again bring them back with it.
// `on` and the times are Hawaiʻi's calendar and clock as plain words. They are never made into a moment in the browser's own time zone: the only Date here is a UTC one, to find a weekday.
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as M from './m.js';
import * as time from './time.js';
import { plans, dates, typed, mine, saveMine, waiting } from './keep.js';
import { can, hasPlan } from './can.js';
import { S } from '../staff6/data.js';
const { esc, does, line } = K;
// The third choice in the switch, the people they sign up. Fetched only where can.signups is on, so that the real tracker asks for nothing of it; every use below asks the switch first.
const people = can.signups ? await import('./signups.js') : null;

/** The one switch is can.planDates, which plan.js asks before it fetches this file: on the real tracker too since 25 Dec 2026 (plan_dates, migration 223). Only for somebody who has a plan: nobody else's page asks for a date. */
export const on = can.planDates;
// Its own sheet, asked for only when the switch is on.
if (on) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('plan-dates.css', import.meta.url).href }));

// ---------- words ----------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], STAGE = { g: ['today', 'Sign-ups'], r: ['later', 'Get ready'], e: ['far', 'Act'] };
const two = n => String(n).padStart(2, '0'), parts = d => d.split('-').map(Number), weekday = d => { const [y, m, n] = parts(d); return new Date(Date.UTC(y, m - 1, n)).getUTCDay(); };
const months = k => { const [y, m] = parts(todayIs()), n = y * 12 + m - 1 + k; return `${Math.floor(n / 12)}-${two(n % 12 + 1)}-01`; };      // this month, or k months from it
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
// What is not saved yet is kept on this device by the date's id until it is (keep.js, waiting): row, as the person wants it; parts, which of it to send; was, as it was saved before; at, when they did it; idea, the one it is on. So a
// reload, a closed page or a lost connection loses nothing, and the same id is sent again, so nothing is there twice. It goes again when the plan is read and when the connection is back. late: those that did not go through.
// move: a date on its way to another month, { off: the old date it takes the place of, out: old dates that stay out, from: the month it was written in }. It is not on the page before it is saved (arrived, below).
const turn = new Map(), sent = new Map(), late = new Set(); let tick = 0, whose = '', known = false, unread = false;      // turn: a date's save on its way. sent: when a date was last sent or answered, so that a reading that began before that does not undo it. known, unread: the last reading went well, or it did not
const wanted = l => { const all = waiting.all(), away = new Set(all.filter(o => o.move).map(o => o.row.id)), w = all.filter(o => !o.move); return l.filter(d => !away.has(d.id)).map(d => { const o = w.find(x => x.row.id === d.id); return o ? { ...d, ...Object.fromEntries(o.parts.map(k => [k, o.row[k]])) } : d; }).concat(w.filter(o => !l.some(d => d.id === o.row.id)).map(o => ({ ...o.row }))); };
// Changed somewhere else after it was changed here (two minutes, since the clocks differ): that one stands. And after two months nobody waits for it: its pick never came.
const old = (o, d) => Date.now() - o.at > 6e1 * 864e5 || d && Date.parse(d.updated_at) > o.at + 12e4;
export const load = async () => {
  if (!on) return; if (whose !== S.me.id) { whose = S.me.id; rows = []; known = unread = false; late.clear(); }
  const from = tick, me = whose, ours = r => turn.has(r.id) || (sent.get(r.id) || 0) > from; let l = null; if (can.signups) await people.load();
  try { l = await dates.read(); } catch (x) { console.warn('plan dates:', x?.message || x); } if (me !== S.me.id) return; known = !!l; unread = !l;      // the rest of the plan does not wait for them, and what was here stays
  if (l) waiting.all().forEach(o => { if (!turn.has(o.row.id) && old(o, l.find(d => d.id === o.row.id))) waiting.drop(o.row.id); });
  l = wanted(l || rows); rows = l.map(r => { const k = rows.find(x => x.id === r.id); return k ? ours(k) ? k : Object.assign(k, r) : r; }).concat(rows.filter(k => ours(k) && !l.some(r => r.id === k.id)));      // the same row stays the same object, for Undo
};
/** A person's own dates from one day to another, both included ('YYYY-MM-DD'), for any page: it reads for itself. Only dates of picks that are still picked.
 *  Each: { id, on, from, to, place, title, stage } where stage is 'g', 'r' or 'e' (STAGES' keys in plan.js). */
export async function datesBetween(from, to) {
  if (!on || !hasPlan()) return [];
  const [{ ideas, rows: picks }, all] = await Promise.all([plans.read(), dates.read()]);
  return wanted(all).filter(d => !d.removed_at && d.on >= from && d.on <= to).sort(inOrder).flatMap(d => {
    const p = picks.find(r => r.id === d.pick_id && !r.removed_at); if (!p) return []; const i = p.idea_id && ideas.find(x => x.id === p.idea_id), stage = p.idea_id ? i?.stage : p.own_stage;
    return stage ? [{ id: d.id, on: d.on, from: d.from, to: d.to, place: d.place, title: i ? i.title : p.own_title, stage }] : [];
  });
}

// ---------- the page it is part of ----------
// plan.js says which month is open and what is picked in it: [{ id: the pick's row, title, stage }], in the order of the stages.
let page = null;
// People offers what is picked for the month it is and for the open month. somewhere(m): both, without repeats. In "To what?" the dated ones come first, and one with no date is offered by its title.
const somewhere = m => [...new Map([...page.picksIn(m), ...page.picks()].map(p => [p.id, p])).values()];
/** a date as signups.js knows it: live says that it is on the calendar now */
const asEvent = d => { const title = d?.on && page.titleOf(d.pick_id); return title ? { id: d.id, on: d.on, from: d.from || '', title, live: !d.removed_at && page.isIn(d.pick_id), gone: d.removed_at || '' } : null; };
export const setup = x => { page = x; if (can.signups) people.setup({ show: x.show, titles: m => somewhere(m).map(p => p.title), event: id => asEvent(rows.find(d => d.id === id)), events: () => rows.map(asEvent).filter(Boolean), coming: from => {
  const all = page.picksIn(), l = rows.filter(d => !d.removed_at && d.on >= from).sort(inOrder).flatMap(d => { const p = all.find(p => p.id === d.pick_id); return p ? [{ id: d.id, title: p.title, on: d.on }] : []; }), has = new Set(l.map(d => d.title));
  return [...l, ...[...new Set(somewhere(`${from.slice(0, 7)}-01`).filter(p => !of(p.id).length).map(p => p.title))].filter(t => !has.has(t)).map(title => ({ id: '', title, on: '' }))]; } }); };
const picks = () => page.picks(), pickOf = id => picks().find(p => p.id === id), of = id => among(rows, id), ofMonth = () => picks().flatMap(p => of(p.id).map(d => ({ ...d, pick: p }))).sort(inOrder);
export const view = () => on && ['cal', can.signups && 'people'].includes(mine().planView) ? mine().planView : 'list';
export const toList = () => { if (view() !== 'list') { delete mine().planView; saveMine(); } };
const opened = new Set(); let ask = null, err = null, bring = '', writing = false, moving = null, sentBy = '', followed = '', moved = null;      // opened: days that show all they have. ask: the empty day that was pressed. err: what is wrong in the form, { field, text }. bring: a pressed day, while an idea for it is looked for in the list. writing: the pressed day asks for their own words. moving: the date that is on its way to another month. sentBy: the form it was sent from. followed: what is said of the people invited to it. moved: the last one that arrived from here, { id, e: its entry for Undo, more: what is to be added to it }
/** another month, or another person */
export const settle = () => { opened.clear(); ask = err = null; bring = ''; writing = false; if (can.signups) people.settle(); };
/** For the front page, in this order: who signed up at what is just over, who waits for an aloha or to be asked how it was, what is on today, a month with nothing in it (plan.js says it), whom to invite next */
export const front = (admin, empty) => { const t = admin ? null : todays(), w = people?.waits(false, t?.line) || null; return admin ? w || people?.waits(true) || null : over(w, t) || w || t || empty || people?.waits(true) || null; };
/** Something of theirs that was to bring new sign-ups is over, yesterday or the day before, and nobody they met there is written down: names are forgotten fast. All of the third three came back that
 *  morning to a page that did not know of it (25 December). What is on today is said with whatever comes before it */
function over(w, t) {
  if (!people) return null; const now = todayIs(), from = time.ymd(time.now() - 48), d = page.picksIn().filter(p => p.stage === 'g').flatMap(p => of(p.id).filter(d => d.on < now && d.on >= from).map(d => ({ ...d, title: p.title }))).sort(inOrder).pop();
  if (!d || people.since(d.on, d.title) !== false) return null; const y = d.on === time.ymd(time.now() - 24);
  return { title: `Who signed up ${y ? 'yesterday' : `on ${DAYS[weekday(d.on)]}`}?`, html: `<p class="nx-try"><button type="button" class="btn main" ${does('signwrite', d.title)}>Write them down</button><span>${esc(d.title)}.${w ? ` Also: ${w.also}` : ''}${t ? ` ${esc(t.line)}` : ''}</span></p>` };
}
function todays() {
  const now = todayIs(), [d, ...rest] = page.picksIn().flatMap(p => of(p.id).filter(d => d.on === now).map(d => ({ ...d, title: p.title }))).sort(inOrder); if (!d) return null;
  return { title: `Today: ${d.title}`, line: `Today: ${[d.title, hours(d)].filter(Boolean).join(', ')}.`, html: `<p class="nx-try"><button type="button" class="btn main" ${does('plantoday')}>See your calendar</button><span>${esc([hours(d) || 'Any time', d.place].filter(Boolean).join(', ').replace(/^n/, 'N'))}.${rest.length ? ` Also today: ${esc(rest.map(x => x.title).join(', '))}.` : ''}</span></p>` };
}
/** in place of the list's own line, while an idea is looked for: which day it is for. A day that was pressed is never typed again */
export const lead = () => !bring ? '' : `<p class="pl-lead pld-bring" role="status">For <b>${dayName(bring)}</b>: tap an idea, or add your own. <button type="button" class="link" ${does('planbringx')}>Back to the calendar</button></p>`;
/** plan.js says which pick was pressed or added. True when it was for a pressed day: it is on that day now, and the calendar is open there. One that is picked already is put on the day, and not taken out */
export const chosen = pick => { const day = bring; if (!day || !pickOf(pick) || page.offline()) return false; bring = ''; mine().planView = 'cal'; saveMine(); onDay(pick, day); return true; };
/** ideas have been taken out of a plan, and their events with them: who was invited to one, in words, or '' */
export const outWith = (picks, what) => people?.offDay(rows.filter(d => picks.includes(d.pick_id) && !d.removed_at).map(d => d.id), what) || '';
/** another device had made this pick first, and it is saved under that one's id: what was begun here goes on under it */
export const renamed = (from, to) => { rows.forEach(d => { if (d.pick_id === from) d.pick_id = to; }); waiting.all().forEach(o => { if (o.row.pick_id === from) waiting.set(o.row.id, { ...o, row: { ...o.row, pick_id: to } }); }); const f = form(), [a, b] = [from, to].map(pick => key({ pick })), t = typed(a); if (t) { typed(b, t); typed(a, ''); } if (f?.pick === from) setForm({ ...f, pick: to }); };
/** an own idea that was worded anew is a new pick: its dates go with it */
export const carry = (from, to, quiet) => { if (!known) { (mine().planCarry ||= []).push([from, to]); saveMine(); } const l = rows.filter(d => d.pick_id === from); if (l.length) Promise.all(l.map(d => save(d, { pick_id: to }))).catch(x => { if (!quiet) tell(x); }); return l.length; };      // how many, so that the page is drawn again

// ---------- the form ----------
// One is open at a time. Which one, and what is typed in it, are kept through a redraw and a reload, until it is saved or cancelled.
// Left open with nothing typed in it, it is closed the next day: two people came back a week later to a form in the middle of their month (25 December)
const todayIs = () => time.ymd(time.now()), form = () => { const f = mine().planDate; return f && (f.at === todayIs() || typed(key(f))) ? f : null; }, setForm = f => { if (f) mine().planDate = { ...f, at: todayIs() }; else delete mine().planDate; err = null; saveMine(); };
const key = f => `plandate:${f.pick}:${f.id || 'new'}`;
/** The hours and the place an idea had when its day was taken off, if it has no day now: written down for a new day, or for the same one again, it is the same event, and two of two testers lost both without a word (26 December).
 *  Not those of an event that went to another month: that one is on the calendar there, as it was */
const had = pick => { if (of(pick).length) return null; const d = rows.filter(d => d.pick_id === pick && d.removed_at && d.on).sort((a, b) => Date.parse(b.removed_at) - Date.parse(a.removed_at))[0], t = page.titleOf(pick);
  return !d || !d.from && !d.place || rows.some(x => !x.removed_at && page.titleOf(x.pick_id) === t && ['from', 'to', 'place'].every(k => x[k] === d[k])) ? null : { from: d.from, to: d.to, place: d.place }; };
const hadWhat = d => d.from && d.place ? 'time and place' : d.from ? 'time' : 'place';
/** a form before anything is typed in it */
const base = f => { const d = f.id ? rows.find(r => r.id === f.id) : null; return { on: '', from: '', to: '', place: '', ...d ? { on: d.on, from: d.from, to: d.to, place: d.place } : { ...had(f.pick), ...f.day ? { on: f.day } : {} } }; };
const draft = f => { let t = null; try { t = JSON.parse(typed(key(f)) || 'null'); } catch { /* not words of ours */ } return { ...base(f), ...t }; };
/** the form to show for this pick, if one is open and still means something */
const openFor = id => { const f = form(); return f && f.pick === id && (!f.id || of(id).some(d => d.id === f.id)) ? f : null; };
// While a date is on its way to another month its form is as it was sent: what is typed or saved in between would be taken off with the old day
const sending = f => !!moving && sentBy === key(f), wrong = k => err?.field === k ? `<p class="pld-err" id="pld-err" role="alert">${esc(err.text)}</p>${err.to ? `<button type="button" class="btn second small pld-into" ${does('plandateinto')}>${moving ? `Saving it in ${monthName(err.to)}…` : `Put it in ${monthName(err.to)}`}</button>` : ''}` : '';
const field = (k, type, label, v, more = '') => `<div class="pld-f pld-${k}"><label for="pld-${k}">${label}</label><input id="pld-${k}" type="${type}" value="${esc(v)}" ${more} data-plan="pld" data-field="${k}" data-box="pld:${k}"${err?.field === k ? ' aria-invalid="true" aria-describedby="pld-err"' : ''}>${wrong(k)}</div>`;
function formHtml(f, named) {
  const p = pickOf(f.pick), v = draft(f), h = !f.id && had(f.pick), month = page.month(), far = months(11), last = `${far.slice(0, 8)}${two(lengthOf(far))}`;      // a new date starts in the open month; one that is there may go to any month from now on
  return `<div class="pld-form"${sending(f) ? ' inert' : ''} role="group" aria-label="${esc(`${f.id ? 'Change the date' : 'Add a date'}: ${p.title}`)}">${named ? `<b class="pld-for">${esc(p.title)}</b>` : ''}${f.fresh ? `<p class="pld-is" role="status">It’s on your calendar for ${dayName(rows.find(r => r.id === f.id).on)}${f.had ? `, with the ${f.had} it had before` : ''}. ${f.had ? f.had === 'time and place' ? 'Change them here if they are different.' : 'Change it here if it is different.' : 'Add a time and a place if you like.'}${late.has(f.id) ? ' <em class="pld-late">Not saved yet</em>' : ''}</p>` : h ? `<p class="pld-is">The ${hadWhat(h)} it had before ${h.from && h.place ? 'are' : 'is'} filled in.</p>` : ''}${field('on', 'date', 'Date', v.on, `min="${v.on && month > months(0) ? months(0) : month}" max="${last}"`)}${field('from', 'time', 'Starts <span>(optional)</span>', v.from)}${field('to', 'time', 'Ends <span>(optional)</span>', v.to)}${field('place', 'text', 'Place <span>(optional)</span>', v.place, 'maxlength="120" autocomplete="off" enterkeyhint="done"')}<div class="pld-acts"><button type="button" class="btn main small" ${does('plandatesave')}>Save</button>${f.fresh ? '' : `<button type="button" class="link" ${does('plandatecancel')}>Cancel</button>`}${f.id ? `<button type="button" class="link pld-remove" ${does('plandateremove')}>Take off this day</button>` : ''}</div>${people && f.id && rows.find(r => r.id === f.id).on < todayIs() ? `<button type="button" class="btn second small pld-who" ${does('signwrite', p.title)}>Write down who signed up</button>` : ''}</div>`;
}
const spoken = (d, title) => [fullDay(d.on), hours(d), d.place, title, late.has(d.id) && 'not saved yet'].filter(Boolean).join(', '), notYet = d => late.has(d.id) ? '<em class="pld-late">Not saved yet</em>' : '';
const addButton = (p, f) => `<button type="button" class="pld-add link" ${does('plandate', p.id)} aria-expanded="${!!f && !f.id}" aria-label="${esc(`${of(p.id).length ? 'Add another date' : 'Add a date'}: ${p.title}`)}">${of(p.id).length ? 'Add another date' : 'Add a date'}</button>`;

// ---------- in the list: under a picked idea ----------
export function under(id) {
  if (!on || !page) return ''; const p = pickOf(id); if (!p) return ''; const f = openFor(id), l = of(id);
  return `${addButton(p, f)}${l.length ? `<ul class="pld-lines">${l.map(d => `<li><button type="button" ${does('plandate', id, d.id)} aria-expanded="${f?.id === d.id}" aria-label="${esc(`Change: ${spoken(d, p.title)}`)}">${esc(words(d))}</button>${notYet(d)}</li>`).join('')}</ul>` : ''}${f ? formHtml(f) : ''}`;
}
/** in the panel: the same words, to read */
export const said = id => among(rows, id).map(d => `<span class="pld-said">${esc(words(d))}</span>`).join('');
/** the words of each date of a pick, for paper and for the copied text */
export const onDays = id => among(rows, id).map(words);
export const toggle = () => !on ? '' : `<div class="pld-switch" role="group" aria-label="Show the month as">${[['list', 'List'], ['cal', 'Calendar'], ...can.signups ? [['people', 'People']] : []].map(([k, t]) => `<button type="button" ${does('planview', k)} aria-pressed="${view() === k}">${t}</button>`).join('')}</div>${unread ? `<p class="pld-unread" role="status">Your dates could not be read just now. <button type="button" class="link" ${does('planagain')}>Try again</button></p>` : ''}`;

// ---------- the calendar ----------
const tone = p => STAGE[p.stage][0];
const entry = (d, list) => `<button type="button" class="pld-e ${tone(d.pick)}${form()?.id === d.id ? ' at' : ''}" ${does('plandate', d.pick.id, d.id)} aria-expanded="${form()?.id === d.id}" aria-label="${esc(`Change: ${spoken(d, d.pick.title)}, ${STAGE[d.pick.stage][1]}`)}">${list ? `<b>${esc(d.pick.title)}</b>${notYet(d)}${hours(d) || d.place ? `<span>${esc([hours(d), d.place].filter(Boolean).join(', '))}</span>` : ''}` : `${hours(d) ? `<b>${esc(clock(d.from))}</b> ` : ''}<span>${esc(d.pick.title)}</span>`}</button>`;
const OWN = 'plandate:own';      // what is typed in the box of a pressed day
function asking(day) {
  const l = picks(), go = (text, c) => `<button type="button" class="${c}" ${does('planbring', day)}>${text}</button>`;
  // The stage is asked and never assumed: written in the list, somebody's own event went under the stage that happened to be open (three of five people, 25 December). One press says what it is for, and adds it
  if (writing) return `<div class="pld-ask" role="group" aria-labelledby="pld-q"><b id="pld-q" tabindex="-1">What are you doing on ${dayName(day)}?</b><input id="pld-own" type="text" maxlength="90" autocomplete="off" enterkeyhint="done" aria-label="My own idea" placeholder="My own idea" value="${esc(typed(OWN))}" data-plan="pldown" data-box="pld:own" data-keep="${OWN}">${page.full(typed(OWN))}<span id="pld-why">What is it for?</span><div class="pld-choose" role="group" aria-labelledby="pld-why">${page.stages.map(([k, name]) => `<button type="button" class="${STAGE[k][0]}" ${does('planownday', k, day)}>${name}</button>`).join('')}</div><div class="pld-acts"><button type="button" class="link" ${does('planwrite', day)}>Back</button></div></div>`;
  return `<div class="pld-ask" role="group" aria-labelledby="pld-q"><b id="pld-q" tabindex="-1">What are you doing on ${dayName(day)}?</b>${l.length ? `<div class="pld-choose">${l.map(p => `<button type="button" class="${tone(p)}" ${does('planchoose', p.id, day)}>${esc(p.title)}</button>`).join('')}</div>` : ''}<div class="pld-acts">${l.length ? go('Another idea', 'link') : go('Choose an idea', 'btn main small')}<button type="button" class="link" ${does('planwrite', day)}>Write my own</button><button type="button" class="link" ${does('planaskx')}>Cancel</button></div></div>`;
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
  return `<h1 class="d" tabindex="-1">${name} calendar</h1><p class="pl-lead">Press a day to add something.</p><div class="pl-list pld-cal">${loose ? formHtml(f, true) : ''}<div class="pld-grid" role="group" aria-label="${name} ${parts(month)[0]}">${grid}</div>${all.length ? `<ul class="pld-key" aria-label="The colours">${Object.values(STAGE).map(([t, s]) => `<li class="${t}"><i aria-hidden="true"></i>${s}</li>`).join('')}</ul>` : ''}${byDay}${any}${must}</div>`;
}

// ---------- what a press does ----------
const find = s => [...document.querySelectorAll(`#v-plan ${s}`)].find(x => x.getClientRects().length), sel = (verb, a, b) => `[data-do="${verb}"][data-a="${a}"]${b ? `[data-b="${b}"]` : ':not([data-b])'}`;
const focus = (...list) => { const el = list.map(find).find(Boolean) || find('h1'); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); } };
/** a form that has just opened: whole in sight, and the keyboard in its first box that still needs something */
const enter = first => { const el = find('.pld-form'); if (!el) return; el.scrollIntoView({ block: 'nearest' }); el.querySelector(`#pld-${first}`)?.focus({ preventScroll: true }); };
const read = () => Object.fromEntries(['on', 'from', 'to', 'place'].map(k => [k, find(`#pld-${k}`)?.value || '']));
const fail = (k, text, to) => { err = { field: k, text, to }; page.show(); const x = find(`#pld-${k}`); x?.focus(); x?.scrollIntoView({ block: 'nearest' }); return null; };
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
/** Changes a date: on the page at once, and in what waits to be saved. The promise says whether it is saved */
function save(r, change, move) {
  const o = waiting.get(r.id), was = o ? o.was : rows.includes(r) && r.on ? { ...r } : null; Object.assign(r, change);
  waiting.set(r.id, { row: { ...r }, parts: [...new Set([...o?.parts || [], ...Object.keys(change)])], was, at: Date.now(), idea: page.idea(r.pick_id) || o?.idea, move: change.removed_at ? undefined : move || o?.move }); touch(); if (change.on) people?.tie(); return send(r.id);
}
// Refusals that sending again would not change: it may not be written, or it breaks a rule of the table. Not when the sign-in ran out (401), and not when its pick is not there yet (23503).
const refused = x => /^(42501|23514|22|PGRST116)/.test(x?.code || '') && x.status !== 401;
const once = n => !n || n.trim() === '1';      // no number, or one time: with its only day gone nothing of it is left in that month
/** A date that goes to another month is saved there first, and not shown before. The answer that it is there takes the old day off, and that is kept on this device before anything else can happen. So wherever a
 *  save is lost or the page is closed, the event stands on one day: the old one until the new one is known to be saved. moving: the one the open form sends. Otherwise the page was closed on the way, and what
 *  was asked for is finished when it is back, and said */
function arrived(o) {
  const here = moving?.id === o.row.id, at = () => new Date().toISOString(), { off, out = [] } = o.move, w = off && rows.find(d => d.id === off), name = monthName(o.row.on), title = page.titleOf(o.row.pick_id), say = []; let left = false;
  // what went wrong after the move is added to what was said of it, so that whom to tell and Undo stay in sight
  const add = (what, more) => { const m = moved; if (m?.id !== o.row.id) return APP.tell(`${what}. ${more}`); if (!m.e) return m.more.push(more); if (!M.canUndo(m.e)) return; m.e.say += `. ${more}`; APP.undoLine(m.e); APP.say(m.e.say); };
  if (!rows.some(d => d.id === o.row.id)) rows.push(here ? moving : { ...o.row });
  const again = x => refused(x) || x?.status === 401 ? tell(x) : add(`${title} is in your ${name} plan`, 'Its old day could not be taken off yet: the page tries again by itself'); rows.filter(d => out.includes(d.id) && !d.removed_at).forEach(d => save(d, { removed_at: at() }).catch(tell));
  if (w && !w.removed_at) {      // its idea goes along when nothing else keeps it there: no other day, and no number that says there is more to come. Either way that is said
    save(w, { removed_at: at() }).catch(again); const last = !of(w.pick_id).length; left = last && once(page.numberOf(w.pick_id)); if (left) page.put(w.pick_id, false).catch(x => x?.status === 401 ? tell(x) : add(`${title} is in your ${name} plan`, `It may still be in your ${monthName(w.on)} list: take it out there if you like`));
    say.push(people?.follow(w.id, o.row.id, w.on, o.row.on) || '', left ? `The idea is no longer in your ${monthName(w.on)} plan` : page.numberOf(w.pick_id) ? `Your ${monthName(w.on)} plan still says ${page.timesOf(w.pick_id)}` : '');
  } else if (!w) say.push(people?.renew(o.row.id, o.move.from) || '');
  const told = followed = say.filter(Boolean).join('. '); if (!here) APP.tell(`${w ? `Moved to your ${name} plan` : `In your ${name} plan too`}: ${words(o.row)}${told && `. ${told}`}`);
}
/** One save at a time for a date, and after its pick's own, since a date cannot be saved before the pick it is on. What was changed meanwhile goes right after */
function send(id) {
  if (turn.has(id)) return turn.get(id); const me = S.me.id, mark = () => sent.set(id, ++tick);
  const p = (async () => {
    for (let o; me === S.me.id && (o = waiting.get(id));) {
      const as = JSON.stringify(o), same = () => JSON.stringify(waiting.get(id)) === as; mark();
      try { const pick = await page.saved(o.row.pick_id, o.idea, `${o.row.on.slice(0, 7)}-01`); if (me !== S.me.id) return; if (pick !== o.row.pick_id) { renamed(o.row.pick_id, pick); continue; } await dates.save(o.row, Object.fromEntries(o.parts.map(k => [k, o.row[k]]))); }
      catch (x) {
        if (me !== S.me.id) return; if (!refused(x)) { late.add(id); throw x; } if (!same()) continue;      // changed since: the newer one is asked for
        waiting.drop(id); late.delete(id); const r = rows.find(d => d.id === id); if (r && o.was) { const on = r.on; Object.assign(r, o.was); if (on !== r.on) people?.moved(id, on); } else { rows = rows.filter(d => d !== r); people?.goBack(id); } throw x;
      }
      if (me !== S.me.id) return; const w = waiting.get(id); if (same()) { if (o.move) arrived(o); waiting.drop(id); } else if (w) waiting.set(id, { ...w, was: o.row });
    }
    if (late.delete(id)) page.calm();      // the page was drawn while it was "Not saved yet": without this it went on saying so on a slow phone, though it was saved (26 December)
  })().finally(() => { turn.delete(id); mark(); touch(); });
  turn.set(id, p); return p;
}
/** what waits goes again, quietly: the page has said already that it was not saved. One that is refused now leaves the plan, so that is said */
export const retry = () => { if (known && people?.tie()) page.show();
  const moved = known && mine().planCarry; if (moved) { delete mine().planCarry; saveMine(); moved.forEach(([a, b]) => carry(a, b, true)); }      // ideas that were worded anew while the dates were not here
  const l = waiting.all(); if (l.length) Promise.allSettled(l.map(o => send(o.row.id))).then(a => { const no = a.find(x => refused(x.reason)); if (no) tell(no.reason); else page.calm(); });
};
addEventListener('online', () => { if (on && waiting.all().length) load().then(retry); });      // read first: it may have been changed somewhere else since
const tell = x => { page.show(); APP.trouble(x); };
// Once another date is saved, the step back before it is gone, at the foot of the page and for the keyboard: it belonged to how things stood then. "Take off this day", a new day, and Undo: the event stood on both days (26 December)
let steps = []; const newer = () => { const at = document.querySelector('#undo:not([hidden]) [data-do=undo]')?.dataset.a; steps.forEach(e => { if (at === String(e.n)) APP.verbs.hush(); M.forget(e); }); steps = []; };
/** What is typed in the open form, saved: { r, saved }, where saved is the promise that it reached the database. Null when it cannot be: the form then says why. */
function put(f) {
  const v = read(), month = page.month(), bad = k => find(`#pld-${k}`)?.validity.badInput, there = v.on && !bad('on') ? `${v.on.slice(0, 7)}-01` : '';
  if (!there || there !== month && !f.into) return there >= months(0) && there <= months(11) ? fail('on', `This is your ${monthName(month)} plan. Pick a day in ${monthName(month)}, or:`, there) : fail('on', there && parts(there)[0] !== parts(month)[0] ? `That day is in ${parts(there)[0]}. Pick a day in ${monthName(month)} ${parts(month)[0]}.` : `Pick a day in ${monthName(month)}.`);
  for (const k of ['from', 'to']) if (bad(k)) return fail(k, 'Finish the time, or leave it empty.');
  if (v.to && !v.from) return fail('from', 'Add a start time too.');
  if (v.to && v.to <= v.from) return fail('to', 'The end needs to be after the start.');
  if (f.into) return { v }; const next = { on: v.on, from: v.from.slice(0, 5), to: v.to.slice(0, 5), place: v.place.trim().slice(0, 120) };
  let r = f.id && rows.find(x => x.id === f.id); const before = r && r.on; if (!r || Object.keys(next).some(k => r[k] !== next[k])) newer(); if (!r) rows.push(r = { id: uuid(), pick_id: f.pick, removed_at: null, created_at: new Date().toISOString() });
  const saved = save(r, next), told = (!before ? people?.renew(r.id) : before !== v.on ? people?.moved(r.id, before) : '') || '';      // whoever was invited is invited to the new day
  typed(key(f), ''); setForm(null); if (view() === 'cal') opened.add(r.on); return { r, saved, told };
}
/** What is said once a date is saved: seen, when somebody has to be told of it, and else for the ear only. But a line that asked to tell people of the change before this one, and stands there still, is not so any more:
 *  the new one takes its place */
let asks = '';
const saidSaved = (x, what, seen) => { const say = `Saved: ${what}${x.told ? `. ${x.told}` : ''}`, u = document.querySelector('#undo'), old = asks && u && !u.hidden && u.textContent.includes(asks); asks = x.told; seen || x.told || old ? APP.tell(say) : APP.say(say); };
/** Another day or another date is pressed while a form stands open. What was typed in it is saved first, and said, so that nothing is lost without a word; what cannot be saved stays open and
 *  says why, and false comes back. Only Cancel and Escape let it go. */
function leave() {
  const f = form(); if (!f || !find('.pld-form:not(.pls-form)')) return true; const now = read(), was = base(f);
  if (['on', 'from', 'to', 'place'].every(k => now[k].trim() === was[k]) && !['on', 'from', 'to'].some(k => find(`#pld-${k}`)?.validity.badInput)) { typed(key(f), ''); setForm(null); return true; }
  if (page.offline()) return false; const title = pickOf(f.pick).title, x = put(f); if (!x) return false; x.saved.then(() => saidSaved(x, `${title}, ${words(x.r)}`, true), tell); return true;
}
// the idea is on the day as soon as it is chosen: people take it to be, and a time and a place may come later or not at all
const onDay = (pick, day) => { ask = null; writing = false; const o = had(pick), r = { id: uuid(), pick_id: pick, removed_at: null, created_at: new Date().toISOString() }; rows.push(r); newer(); const saved = save(r, { on: day, from: '', to: '', place: '', ...o }), told = people?.renew(r.id); saved.then(() => { if (told) APP.tell(`Saved: ${words(r)}. ${told}`); }, tell); opened.add(day); setForm({ pick, id: r.id, fresh: true, ...o ? { had: hadWhat(o) } : {} }); page.show(); enter('from'); return r; };
const back = f => [f.id ? sel('plandate', f.pick, f.id) : null, f.day ? sel('planday', f.day) : null, sel('plandate', f.pick)].filter(Boolean);

if (on) Object.assign(APP.verbs, {
  planview: k => { if (k === 'list') toList(); else { mine().planView = k; saveMine(); } settle(); page.show(); [document.querySelector('#v-plan .pl'), find('.pl-list')].forEach(x => { if (x) x.scrollTop = 0; }); focus(sel('planview', k)); },
  plandate: (pick, id) => { const f = form(); ask = null; if (f && f.pick === pick && (f.id || '') === (id || '') && !f.day) { if (leave()) { page.show(); focus(...back(f)); } return; } if (!leave()) return; setForm({ pick, id: id || null }); page.show(); enter('on'); },
  // from another page: the month of this date, and the date open to be changed
  planat: async id => { try { if (!rows.some(r => r.id === id)) await load(); } catch (x) { return APP.trouble(x); } const r = rows.find(x => x.id === id && !x.removed_at); if (!r) return;
    page.at(`${r.on.slice(0, 7)}-01`); mine().planView = 'cal'; ask = null; setForm({ pick: r.pick_id, id }); APP.go('plan'); setTimeout(() => enter('on'), 60); },
  plantoday: () => { const now = todayIs(); page.at(`${now.slice(0, 7)}-01`); mine().planView = 'cal'; ask = null; saveMine(); APP.go('plan'); setTimeout(() => focus(`[data-day="${now}"]`, sel('planday', now)), 60); },
  planaddon: day => { if (!leave()) return; setForm(null); ask = day; writing = false; page.show(); const q = find('.pld-ask'); if (q) { q.scrollIntoView({ block: 'nearest' }); document.getElementById('pld-q').focus({ preventScroll: true }); } },
  planchoose: (pick, day) => { if (ask && !page.offline()) onDay(pick, day); },
  planbring: day => { ask = null; bring = day; toList(); page.choose(); },
  planwrite: day => { ask = day; writing = !writing; page.show(); if (writing) { const f = find('#pld-own'); f?.focus({ preventScroll: true }); if (f?.value) f.select(); f?.closest('.pld-ask').scrollIntoView({ block: 'nearest' }); } else focus(sel('planwrite', day)); },
  // one press: the idea is in the plan, under that stage, and on that day. If it could not be saved, the words are in the box again
  planownday: (stage, day) => { const f = find('#pld-own'), t = f?.value.trim(); if (!t) return f?.focus(); if (page.offline()) return; typed(OWN, ''); let d = null;
    const id = page.addOwn(stage, t, () => { if (d) { waiting.drop(d.id); rows = rows.filter(r => r !== d); people?.goBack(d.id); if (form()?.id === d.id) setForm(null); } if (!typed(OWN)) typed(OWN, t); if (page.month() === `${day.slice(0, 7)}-01`) { ask = day; writing = true; } }); d = onDay(id, day); },
  planbringx: () => { const day = bring; bring = ''; mine().planView = 'cal'; saveMine(); page.show(); focus(sel('planday', day)); },
  planaskx: () => { const day = ask; ask = null; writing = false; page.show(); focus(sel('planaddon', day), sel('planday', day)); },
  planday: day => { if (APP.phone.matches && ofMonth().some(d => d.on === day)) { ask = null; page.show(); const h = find(`[data-day="${day}"]`); if (h) { h.focus({ preventScroll: true }); h.scrollIntoView({ block: 'start', behavior: APP.calm.matches ? 'auto' : 'smooth' }); } return; }
    APP.verbs.planaddon(day); },
  planmoreon: day => { opened.add(day); const before = ofMonth().filter(d => d.on === day)[3]; page.show(); if (before) focus(sel('plandate', before.pick.id, before.id)); },
  plandatecancel: () => { const f = form(); if (!f || sending(f)) return; typed(key(f), ''); setForm(null); page.show(); focus(...back(f)); },
  plandatesave: () => { if (moving && form() && sending(form())) return;
    const f = form(); if (!f || !find('.pld-form') || page.offline()) return; const x = put(f); if (!x) return; page.show(); focus(sel('plandate', f.pick, x.r.id)); x.saved.then(() => saidSaved(x, words(x.r)), tell);
  },
  // An event that goes to another month. Two of the third three typed its name, its times and its place again (25 December). A date belongs to its month's pick, so it is a new one there, and the old
  // one is taken off when that is saved (arrived): with one save lost in the middle the event was in neither month. A new date leaves this month as it is
  plandateinto: async () => {
    const f = form(); if (!f || moving || !find('.pld-form') || page.offline()) return; const x = put({ ...f, into: true }); if (!x) return; const v = x.v, month = page.month(), to = `${v.on.slice(0, 7)}-01`, title = pickOf(f.pick).title, was = f.id && rows.find(d => d.id === f.id);
    const goes = !!was && !of(f.pick).some(d => d !== was) && once(page.numberOf(f.pick)), r = moving = { id: uuid(), pick_id: '', removed_at: null, created_at: new Date().toISOString() }, name = monthName(v.on); let there = null, old = [], n = ''; sentBy = key(f); moved = { id: r.id, e: null, more: [] }; page.show(); APP.say(`Saving it in ${name}`);
    try {
      there = page.into(f.pick, to, goes ? page.numberOf(f.pick) : ''); await there.saved; r.pick_id = there.row.id; n = page.numberOf(r.pick_id); if (there.made) old = of(r.pick_id);      // it had been taken out there, with dates of its own: those stay out
      await save(r, { on: v.on, from: v.from.slice(0, 5), to: v.to.slice(0, 5), place: v.place.trim().slice(0, 120) }, { off: was ? was.id : '', out: old.map(d => d.id), from: month });
    } catch (e) {      // an answer that is lost may have been a yes: the new one is then taken off there too, when the connection is back, or the event would be in both months.
      // A page that is closed is told as well that its save failed, in its last moment. It does not come past this pause: the move is still waiting then, and is finished when the page is back
      await new Promise(go => setTimeout(go, 400));
      if (r.pick_id && !refused(e)) save(r, { removed_at: new Date().toISOString() }).catch(() => {}); else waiting.drop(r.id); late.delete(r.id);
      if (r.pick_id && there.made) page.put(r.pick_id, false, there.amount).catch(() => {}); moving = null; tell(e); return focus('.pld-into', '#pld-on');
    } finally { moving = null; }
    const told = followed, left = was && !page.picksIn(month).some(p => p.id === f.pick), mineStill = form() && form().pick === f.pick && form().id === f.id;
    typed(key(f), ''); if (mineStill) setForm(null); const go = m => { page.at(m); mine().planView = 'cal'; saveMine(); }, look = d => { opened.add(d.on); page.show(); const box = find('.pl-list'); if (box) box.scrollTop = 0; focus(sel('plandate', d.pick_id, d.id), sel('planday', d.on)); };
    // back: the idea first, then both days in one breath, for the same reason. What was added there since stays, and its idea with it
    newer(); const e = M.commit({ kind: 'plan', say: `${was ? `Moved to your ${name} plan` : `In your ${name} plan too`}: ${[words(r), told, ...moved.more].filter(Boolean).join('. ')}`, on: `plandate:${r.id}`, back: async () => {
      if (left) await page.put(f.pick, true); const stays = !there.made || of(r.pick_id).some(d => d.id !== r.id) || page.numberOf(r.pick_id) !== n; await Promise.all([was && save(was, { removed_at: null }), save(r, { removed_at: new Date().toISOString() }), ...stays ? [] : old.map(d => save(d, { removed_at: null }))]); if (!stays) await page.put(r.pick_id, false, there.amount); people?.goBack(r.id, was?.id); e.say = `the move to your ${name} plan`;      // "Undone: …" is said of it, and not all that was true before
      if (APP.view === 'plan') { go(month); if (was) look(was); else page.show(); } } });
    steps.push(moved.e = e); if (APP.view === 'plan' && mineStill) { go(to); look(r); } APP.undoLine(e); APP.say(APP.phone.matches ? e.say : `${e.say}. To undo, press ${/Mac/.test(navigator.platform) ? 'Command' : 'Control'} Z`);
  },
  plandateremove: () => { if (moving && form() && sending(form())) return;
    const f = form(), r = f?.id && rows.find(x => x.id === f.id); if (!r || page.offline()) return; typed(key(f), ''); setForm(null); newer(); save(r, { removed_at: new Date().toISOString() }).catch(tell); const told = people?.offDay([r.id]);
    const e = M.commit({ kind: 'plan', say: `It’s off that day, and still in your plan${told ? `. ${told}` : ''}`, on: `plandate:${r.id}`, back: async () => { await save(r, { removed_at: null }); e.say = 'taking it off that day'; setTimeout(() => focus(sel('plandate', r.pick_id, r.id)), 30); } });
    steps.push(e); APP.undoLine(e); APP.say(APP.phone.matches ? e.say : `${e.say}. To undo, press ${/Mac/.test(navigator.platform) ? 'Command' : 'Control'} Z`); page.show(); focus(sel('plandate', f.pick), sel('planday', r.on));
  },
});
if (on) {
  const keep = ev => { if (ev.target.dataset?.plan !== 'pld') return; const f = form(); if (f) typed(key(f), JSON.stringify(read())); };
  document.addEventListener('input', keep); document.addEventListener('change', keep);
  document.addEventListener('keydown', ev => {
    if (ev.isComposing || !ev.target.closest?.('.pld-form:not(.pls-form), .pld-ask')) return;
    if (ev.key === 'Escape') { ev.preventDefault(); APP.verbs[ev.target.closest('.pld-ask') ? 'planaskx' : 'plandatecancel'](); }
    else if (ev.key === 'Enter' && ev.target.id === 'pld-own') { ev.preventDefault(); if (ev.target.value.trim()) find('.pld-ask .pld-choose button')?.focus(); }
    else if (ev.key === 'Enter' && ev.target.dataset?.plan === 'pld') { ev.preventDefault(); APP.verbs.plandatesave(); }
  });
}
