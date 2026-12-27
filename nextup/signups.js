// My Plan (R-443): the people a coordinator signs up at a talk or a table, the third choice beside List and Calendar. Only where can.signups is on, the practice copy alone:
// plan-dates.js asks the switch before it fetches this file, so the real tracker asks for none of it.
// One row a person: { id, name, phone: '+1808…' or '', email, zip, met, signed_on, ok_call, ok_text, ok_email, welcomed_on, invited_on, invited_id, invited_day, knows_off, invited_to, told_on, told_was, missed_on, missed_id, missed_to, missed_early, no_on, no_was, came_on, came_was, came_before, invited_was, cleared, note, removed_at, created_at }. The days are
// Hawaiʻi's calendar as plain words ('YYYY-MM-DD' or ''). The same name with the same number or email is one row; two people may share a number.
// An invitation is tied to its event: invited_id is the date's id in the calendar, '' for something in the coordinator's own words. What the card says of an event is read from the calendar, never from what was written
// down once. invited_day: the day this person last heard, '' when they heard of it only after it was over. knows_off: the last they have heard is that it is off. invited_to: their own words, or the event as this person last heard it. told_on: the day "They know now" was pressed, and told_was: what they had heard before, { invited_day, knows_off, invited_to }, so that a wrong press can be taken back in the form. no_on and no_was are the same for "Not this time", came_was for "They came" (the days are invited_on and came_on), and invited_was for an invitation that took the place of another one or of a no.
// cleared: what a Clear in the form took away, so that it can be put back there (Put it back, below).
// came_before: what they came to before they were invited again (Nate, 27 December), the oldest first, each { id } and what the card kept of it. It is written there once, in words, and not read from the calendar again: they were there, whatever becomes of the event. Only a day that is put right afterwards is put right there too (dated, below).
// Everything else on the row is about the newest invitation, so that all of it goes for somebody who came before as for anybody. Matched by its words and its day, as it was at
// first, an event that was moved, worded anew or taken off lost its people in six different ways (25 December). What a card says of an invitation, which buttons it has, where it stands and what the front page asks is all read from one answer (stand, below).
// Nothing here counts, totals or warns: it is a list of people to be good to, not a report card. Names and numbers are shown on this screen only; a message says a first name at most.
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as M from './m.js';
import * as time from './time.js';
import { signups, typed, mine, saveMine } from './keep.js';
import { S, DEMO } from '../staff6/data.js';
const { esc, does } = K;
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('signups.css', import.meta.url).href }));

// ---------- what is known ----------
// page: what plan-dates.js tells us. show(), titles(month): what is picked in that month and in the open one, coming(from): the person's own dated actions from that day on, then what is picked and has no date, with an empty `on` and `id`. event(id): any date there ever was, { id, on, from, title, live, gone }, where live says that it is on the calendar now, and gone when it was taken off its day. events(): all of them
let page = null, rows = [], err = null, many = {}, dup = null, told = '', gen = 0, savedAt = 0;      // err: what is wrong in the form, { field, text }. many: the same for each row of the sheet. dup: the cards that have the same number or email, to ask about, { ids, more, by }. told: what became of a sheet. gen: goes up at each save, so that an emptied form is written anew
export const setup = x => { page = x; };
const today = () => time.ymd(time.now()), coming = () => page.coming(today());
let known = '';      // whose rows these are
export const load = async () => { rows = await signups.read(today()); known = S.me?.id || ''; };
const tidy = () => { err = dup = null; many = {}; told = ''; seeGone = false; };
export const settle = () => { tidy(); stayed = []; }; addEventListener('hashchange', () => { stayed = []; });

// ---------- words ----------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** "Sat, April 11" */
const day = d => { if (!d) return ''; const [y, m, n] = d.split('-').map(Number); return `${DAYS[new Date(Date.UTC(y, m - 1, n)).getUTCDay()]}, ${MONTHS[m - 1]} ${n}`; };
// a message names people by their first name, and by the whole one when somebody else on the list has the same first name
const short = r => String(r.name).trim().split(/\s+/)[0], first = r => rows.some(x => x !== r && !x.removed_at && plain(short(x)) === plain(short(r))) ? String(r.name).trim() : short(r), both = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
/** ten digits, however they were typed, with or without the 1 in front. Seven are a Hawaiʻi number, as people write them here: all of Hawaiʻi is 808. '' for nothing typed, null for what is not a number */
const phoneOf = s => { if (!String(s).trim()) return ''; let d = String(s).replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); if (d.length === 7) d = `808${d}`; return d.length === 10 ? `+1${d}` : null; };
const shownPhone = p => p ? p.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3') : '';

// ---------- which form ----------
// One is open at a time: a new person ('one' with no id), a card being corrected ('one' with its id), the paper sheet ('many'), or "To what?" ('invite'). Which one, and what is typed in it,
// are kept through a redraw and a reload, until it is saved or cancelled.
const form = () => mine().signForm || null, setForm = f => { if (f) mine().signForm = f; else delete mine().signForm; tidy(); saveMine(); };
const key = f => f.kind === 'many' ? 'signup:many' : f.kind === 'invite' ? `signup:invite:${f.id}` : `signup:${f.id || 'new'}`;
const kept = f => { try { return JSON.parse(typed(key(f)) || 'null'); } catch { return null; } };
/** Of a card only what was changed by hand is kept, and the rest is read from the card as it is by then. The whole form was kept once anything was typed: the event it named meanwhile went elsewhere, and saving a note
 *  put the person back on the old one (25 December) */
const changed = (f, v) => { const b = base(f), c = Object.fromEntries(Object.entries(v).filter(([k, x]) => (k === 'tied' ? idNow(x) : x) !== b[k])); if (!('tied' in c)) delete c.day, delete c.at; if ('other' in c && 'met' in v) c.met = v.met; return c; };      // their own words for a place go with the answer that says so: which one stands there by itself depends on what is picked
const keepAs = (f, v) => { const c = f.kind === 'one' && f.id ? changed(f, v) : v; typed(key(f), Object.keys(c).length ? JSON.stringify(c) : ''); };
const STEPS = [['welcomed_on', 'Welcomed'], ['invited_on', 'Invited'], ['came_on', 'Came']];
/** the days that stand in a card's form, each with a Clear. "They know now" is one of them: pressed for the wrong person, and the message with Undo gone, nothing ever asked again, and somebody who was not told would have come on the wrong day (two testers, 26 December) */
const linesOf = r => [...r.welcomed_on ? [STEPS[0]] : [], ...earlier(r).map(b => [wasKey(b), cameTo(b)]), ...r.missed_on && !r.came_on ? [['no_on', `${saidNo(r) ? 'Not this time' : 'Didn’t come'}${r.missed_to ? `: ${r.missed_to}` : ''}`]] : [], ...r.invited_on ? [STEPS[1]] : [], ...r.told_on && !r.came_on ? [['told_on', 'Told of the change']] : [], ...r.came_on ? [STEPS[2]] : []];
/** what they came to before this invitation, and what the card and the form say of each */
const earlier = r => r.came_before || [], wasKey = b => `was_${b.id}`, cameTo = b => b.invited_to ? `Came to ${b.invited_to}` : `Came on ${day(b.came_on)}`;
const blankRow = () => ({ name: '', phone: '', zip: '', email: '', call: false, text: false, mail: false }), sheetRows = n => Array.from({ length: n }, blankRow);
// where you met: what is picked for the month it is, whichever month the page has open, then for the open one
const titles = () => [...new Set(page.titles(`${today().slice(0, 7)}-01`))];
/** the "where you met" choice and its own words, for what is kept on a card */
const metAs = met => met ? { met, other: '' } : { met: titles().length ? '' : '*', other: '' };      // a place that is no longer in the plan stays one of the answers (metFields)
const metOf = v => (v.met === '*' || !v.met && !titles().length ? v.other : v.met).trim().slice(0, 120);
/** "Somewhere else" chosen, and the box left empty. With nothing picked there is only the box, and it may stay empty: where you met is never a must */
const noPlace = v => v.met === '*' && !v.other.trim() && titles().length ? { field: 'other', text: 'Say where you met, or choose another answer.' } : null;
/** the event that stood in "To what?" when the form was opened, and the day it had then: when several people are asked to one event nobody touches that choice, and it is what they heard. Not among the typed words, which
 *  signing out asks about */
const begun = f => { const o = mine().signBegun?.[f.id]; return o && coming().some(d => d.id === idNow(o.to)) ? o : null; };
const letGo = f => { typed(key(f), ''); if (mine().signBegun) delete mine().signBegun[f.id]; saveMine(); };
const draft = f => ({ ...base(f), ...kept(f) });
/** the card a form is about, with what is put back in the form and not saved yet */
const cardOf = f => { const r = f.id && rows.find(x => x.id === f.id), back = r && kept(f)?.back; return back?.length ? { ...r, ...withBack(r, back) } : r; };
/** a form before anything is typed in it */
const base = f => {
  if (f.kind === 'many') return { ...metAs(''), rows: sheetRows(5) };
  const r = cardOf(f);
  if (f.kind === 'invite') return { to: firstFor(r), other: '', ...begun(f) };
  return { name: '', phone: '', email: '', zip: '', call: false, text: false, mail: false, note: '', welcomed_on: '', invited_on: '', invited_to: '', told_on: '', came_on: '', ...metAs(''),
    ...r ? { name: r.name, phone: shownPhone(r.phone), email: r.email, zip: r.zip, call: r.ok_call, text: r.ok_text, mail: r.ok_email, note: r.note, welcomed_on: r.welcomed_on, invited_on: r.invited_on, invited_to: r.invited_to, told_on: r.told_on || '', tied: idNow(r.invited_id), came_on: r.came_on, no_on: r.missed_on && !r.came_on ? r.no_on || r.missed_on : '', ...Object.fromEntries(earlier(r).map(b => [wasKey(b), b.came_on])), ...metAs(r.met) } : {} };
};

// ---------- the forms ----------
const bad = k => err?.field === k ? ` aria-invalid="true" aria-describedby="pls-err"` : '', wrong = k => err?.field === k ? `<p class="pld-err" id="pls-err" role="alert">${esc(err.text)}</p>` : '';
const input = (k, type, label, v, more = '', cls = `pls-${k}`) => `<div class="pld-f ${cls}"><label for="pls-${k}">${label}</label><input id="pls-${k}" type="${type}" value="${esc(v)}" ${more} data-plan="sign" data-k="${k}" data-box="pls:${k}"${bad(k)}>${wrong(k)}</div>`;
const tick = (k, label, v, i) => `<label class="pls-tick"><input type="checkbox" data-plan="sign" data-k="${k}"${i === undefined ? '' : ` data-i="${i}"`} data-box="pls:${k}:${i ?? ''}"${v ? ' checked' : ''}><span>${label}</span></label>`;
const select = (k, label, v, options, cls = '') => `<div class="pld-f ${cls}"><label for="pls-${k}">${label}</label><select id="pls-${k}" data-plan="sign" data-k="${k}" data-box="pls:${k}"${bad(k)}>${options.map(([o, t]) => `<option value="${esc(o)}"${o === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>${wrong(k)}</div>`;
/** the box for words of their own, under a choice that has "Something else" */
const own = (label, v, shown, cls = '') => `<div class="pld-f pls-else ${cls}"${shown ? '' : ' hidden'}><label for="pls-other">${label}</label><input id="pls-other" type="text" maxlength="120" autocomplete="off" enterkeyhint="done" value="${esc(v)}" data-plan="sign" data-k="other" data-box="pls:other"${bad('other')}>${wrong('other')}</div>`;
const metFields = v => { const l = titles(); if (v.met && v.met !== '*' && !l.includes(v.met)) l.push(v.met);
  if (!l.length) return own('Where you met', v.other, true);
  return `${select('met', 'Where you met', v.met, [['', 'Choose (optional)'], ...l.map(t => [t, t]), ['*', 'Somewhere else']])}${own('Where was it?', v.other, v.met === '*')}`; };
/** after "Save and add another": the place of the one before, for whoever signs up several people at one event. Gone once a place is given */
const sameAs = (f, v) => f.last && !metOf(v) ? `<button type="button" class="link pls-again pls-wide" ${does('signsame')}>Same place as the last person: ${esc(f.last)}</button>` : '';
const quiet = '<p class="pls-quiet">Practice copy: use made-up names. Adults only, 18 and over.</p>';
const open = (label, cls = '') => `<div class="pld-form pls-form ${cls}" data-gen="${gen}" role="group" aria-label="${esc(label)}">`;
const saveCancel = `<div class="pld-acts"><button type="button" class="btn main small" ${does('signsave')}>Save</button><button type="button" class="link" ${does('signcancel')}>Cancel</button></div>`;
function oneForm(f) {
  const v = draft(f), r = cardOf(f), d = dup && dup.ids.map(id => rows.find(x => x.id === id)).filter(Boolean);
  const days = !r ? '' : linesOf(r).map(([k, t]) => `<div class="pld-f pls-day${/^(was_|no_)/.test(k) ? ' pls-wide' : ''}"><label for="pls-${k}">${esc(t)}</label><div><input id="pls-${k}" type="date" value="${esc(v[k])}" data-plan="sign" data-k="${k}" data-box="pls:${k}"><button type="button" class="link" ${does('signclear', k)} aria-label="${esc(`Clear the day: ${t[0].toLowerCase()}${t.slice(1)}`)}">Clear</button></div></div>`).join('') + (r.invited_on && !r.came_on && eventOf(r) ? select('tied', 'Invited to', idNow(v.tied), events(v.tied, idNow(v.tied) === idNow(r.invited_id) ? r.invited_day : v.day), 'pls-wide') : r.invited_on ? input('invited_to', 'text', 'Invited to', v.invited_to, `maxlength="200" autocomplete="off" enterkeyhint="${r ? 'done' : 'next'}"`, 'pls-wide') : '') + (r.cleared || []).filter(c => backAs(r, c)).reverse().map(c => `<p class="pls-quiet pls-back"><span>Cleared: ${esc(wasSaid(c))}.</span> <button type="button" class="link" ${does('signput', c.id)} aria-label="${esc(`Put it back: ${wasSaid(c)}`)}">Put it back</button></p>`).join('');
  return `${open(r ? `Change ${r.name}` : 'Add a sign-up')}${input('name', 'text', 'Name', v.name, `maxlength="80" autocomplete="off" autocapitalize="words" enterkeyhint="${r ? 'done' : 'next'}"`, 'pls-wide')}${input('phone', 'tel', 'Phone', v.phone, `inputmode="tel" maxlength="30" autocomplete="off" enterkeyhint="${r ? 'done' : 'next'}"`)}${input('zip', 'text', 'ZIP', v.zip, `inputmode="numeric" maxlength="10" autocomplete="off" enterkeyhint="${r ? 'done' : 'next'}"`)}${input('email', 'email', 'Email <span>(optional)</span>', v.email, `inputmode="email" maxlength="120" autocomplete="off" autocapitalize="off" enterkeyhint="${r ? 'done' : 'next'}"`, 'pls-email')}${metFields(v)}${sameAs(f, v)}<fieldset class="pls-yes pls-wide"><legend>They said yes to</legend>${tick('call', 'Calls', v.call)}${tick('text', 'Texts', v.text)}${tick('mail', 'Emails', v.mail)}</fieldset>${r ? input('note', 'text', 'Note <span>(optional)</span>', v.note, `maxlength="200" autocomplete="off" enterkeyhint="${r ? 'done' : 'next'}"`, 'pls-wide') : ''}${days}${quiet}${d ? `<div class="pls-dup pls-wide" role="alert"><b>This ${dup.by} is on your list already. Is this the same person?</b><div class="pls-same">${d.map(x => `<button type="button" class="btn second small" ${does('signupdate', x.id)}>Yes, update ${esc(x.name)}</button>`).join('')}<button type="button" class="btn second small" ${does('signupdate', 'new')}>No, add ${esc(v.name.trim())}</button></div><div class="pld-acts"><button type="button" class="link" ${does('signback')}>Go back</button></div></div></div>` : `<div class="pld-acts"><button type="button" class="btn main small" ${does('signsave')}>Save</button>${r ? '' : `<button type="button" class="btn second small" ${does('signsave', 'more')}>Save and add another</button>`}<button type="button" class="link" ${does('signcancel')}>Cancel</button>${r ? `<button type="button" class="link pld-remove" ${does('signremove')}>Remove</button>` : ''}</div></div>`}`;
}
function manyForm(f) {
  const v = draft(f), cell = (i, k, type, label, val, more) => `<div class="pld-f pls-c-${k}"><label for="pls-${k}-${i}">${label}</label><input id="pls-${k}-${i}" type="${type}" value="${esc(val)}" ${more} autocomplete="off" data-plan="sign" data-k="${k}" data-i="${i}" data-box="pls:${k}:${i}"${many[i]?.field === k ? ` aria-invalid="true" aria-describedby="pls-err-${i}"` : ''}></div>`;
  const wrong = (i, ...k) => many[i] && k.includes(many[i].field) ? `<p class="pld-err" id="pls-err-${i}" role="alert">${esc(many[i].text)}</p>` : '';
  return `${open('Add several', 'pls-many')}${metFields(v)}${v.rows.map((r, i) => `<div class="pls-row" role="group" aria-label="Person ${i + 1}">${cell(i, 'name', 'text', 'Name', r.name, 'maxlength="80" autocapitalize="words"')}${wrong(i, 'name')}${cell(i, 'phone', 'tel', 'Phone', r.phone, 'inputmode="tel" maxlength="30"')}${cell(i, 'zip', 'text', 'ZIP', r.zip, 'inputmode="numeric" maxlength="10"')}${wrong(i, 'phone')}${cell(i, 'email', 'email', 'Email', r.email || '', 'inputmode="email" maxlength="120" autocapitalize="off"')}${wrong(i, 'email')}<div class="pls-ticks">${tick('call', 'Yes to calls', r.call, i)}${tick('text', 'Yes to texts', r.text, i)}${tick('mail', 'Yes to emails', r.mail, i)}</div></div>`).join('')}<div class="pls-wide"><button type="button" class="link" ${does('signrows')}>Add more rows</button></div>${err && !err.field ? `<p class="pld-err pls-wide" role="alert">${esc(err.text)}</p>` : ''}${quiet}${saveCancel}</div>`;
}
/** what an action is called when somebody is invited to it: with its day, when it has one */
const asked = d => d.on ? `${d.title}, ${day(d.on)}` : d.title;
/** what stands in "To what?" at first: what the last person was just invited to. Nothing else is ever chosen for them, not even the only dated action: it was taken for the answer, and saved (25 December) */
let lastTo = '';
const firstTo = () => { const l = coming(), last = idNow(lastTo); return !l.length ? '*' : last && l.some(d => d.id === last) ? last : ''; };
/** the same for one person: never what they came to already */
const wentTo = (r, id) => !!id && [...r.came_on ? [r] : [], ...earlier(r)].some(x => x.invited_id && idNow(x.invited_id) === idNow(id)), firstFor = r => { const to = firstTo(); return wentTo(r, to) ? '' : to; };
// The event of an invitation. A date that goes to another month is a new one there, so where each went is remembered: a form that was open meanwhile, and Undo, may still name the old one
const idNow = id => { const w = mine().signMoved || {}; while (w[id]) id = w[id]; return id || ''; };
const eventAt = id => { const at = idNow(id); return at && page.event(at) || null; }, eventOf = r => r.invited_id ? eventAt(r.invited_id) : null;
/** what a card keeps of an event: which one, and the day this person heard */
const tiedTo = (e, day = e.on) => ({ invited_id: e.id, invited_day: day || e.on, knows_off: false, invited_to: asked({ ...e, on: day || e.on }), ...NOT_TOLD });
/** the events to choose from, and the chosen one even if it is over or off by now: one that is off by the day they had heard */
const events = (id, heard) => { const l = coming().filter(d => d.id), e = eventAt(id); return [...l, ...e && !l.some(d => d.id === e.id) ? [e] : []].map(d => [d.id, asked(d.live === false && heard ? { ...d, on: heard } : d)]); };
// ---------- how a person and the event they were invited to stand today ----------
/** The one answer that a card, its buttons, its heading and the front page go by. Until 26 December each worked it out for itself, and somebody invited to an event that was called off stood there as if it were still on.
 *  heard: the day they last heard. off, on: what is true now. Then what follows from the two, and from whether it is still in time:
 *  tell: they still have to hear that it is off, that it is on again, that it has a new day after it was off, or that it has moved. It stands there until the coordinator says that they know, and no longer than it helps: until
 *        the later of the two days, for they may still wait for the old one. Whoever was told that it is off waits for nothing: they can hear of it until the day it is on.
 *  ended: they do not expect it any more: they know that it is off, or it is off and the day they had heard is past. They are asked to something else next.
 *  ask: it is over, and the page asks whether they came: not of an event that did not take place, nor of somebody who was told that it would not, nor while they still have to hear. Whoever has only moved with the
 *       event is asked, told or not: "They know now" is easily forgotten, and they would never be written down.
 *  came: "They came" is there from the day itself on, also while they still have to hear: a date that is put right afterwards was the day it took place, and whoever was there was there.
 *  no: "Not this time" makes sense
 *  late: they were not marked as told of the last change, and it is too late to say it. Their card goes on saying so, or it reads word for word like that of somebody who was told, and they may have stood before a closed door (26 December) */
const stand = r => {
  const e = eventOf(r), t = today();
  if (!e) { const on = dayIn(r), over = !!r.invited_to && (on ? on < t : time.ymd(time.now() - 7 * 24) >= r.invited_on); return { e, heard: on, on, off: false, tell: '', ended: false, ask: over, came: on <= t, no: true, late: false }; }      // words of their own are on no calendar: they are over after their day, or after a week when they have none
  const off = !e.live, on = off ? '' : e.on, heard = r.invited_day || dayIn(r), knows = !!r.knows_off;
  const tell = off ? !knows && r.invited_day >= t ? 'off' : '' : knows ? on < t ? '' : on === heard ? 'on' : 'new' : on !== r.invited_day && (on >= t || r.invited_day >= t) ? 'moved' : '';
  return { e, heard, on, off, tell, ended: off ? !tell : knows, ask: !off && !knows && on < t && !tell, came: !off && on <= t, no: off ? !!tell : !knows || on <= t,
    late: !tell && (off ? !knows && !!r.invited_day : knows || !r.invited_day && !!r.told_on && on >= r.told_on) };      // no invited_day: they heard when it was over, and it has a later day since
};
const news = r => r.invited_on && !r.came_on ? stand(r).tell : '';
const NEWS = { off: () => 'It is off your calendar.', on: () => 'It is on your calendar again.', new: s => `It has a new day: ${day(s.on)}.`, moved: () => 'The day has changed.' };
/** What the card says of it: the day it has now, and which one they were told when that is another. That stays when the reminder has gone: once both days were over the card read as if they had been told (26 December). Of one that they know is off, the day they had heard. Whoever came keeps what they came to */
const invited = r => {
  if (r.came_on) return `Came to ${r.invited_to}`; const s = stand(r); if (!s.e) return `Invited to ${r.invited_to}`; const heard = asked({ ...s.e, on: s.heard }), late = s.late ? ` ${first(r)} was not marked as told.` : '';
  if (s.off || r.knows_off) return `Invited to ${heard}${s.ended ? ', which was called off.' : ''}${s.on && s.on < today() ? ` It took place after all${s.on === s.heard ? '' : `, on ${day(s.on)}`}.` : ''}${late}`;
  return `Invited to ${asked(s.e)}${r.invited_day && r.invited_day !== s.on ? `. ${first(r)} was told ${day(r.invited_day)}.` : late && `.${late}`}`;
};
/** who is invited to an event and has not come: somebody who was taken off the list too, since they may be brought back */
const invitedTo = id => rows.filter(r => r.invited_id && !r.came_on && idNow(r.invited_id) === idNow(id));
const tell = (l, what) => { const on = l.filter(r => !r.removed_at), off = on.filter(r => stand(r).tell === 'on'), rest = on.filter(r => !off.includes(r)), say = (l, one, more) => l.length ? `${few(l)} ${l.length > 1 ? more : one}` : '';      // off: it is on the very day they had heard, and they know only that it is off
  const t = [say(rest, `was invited to ${what}`, `were invited to ${what}`), say(off, 'thinks it is off', 'think it is off')].filter(Boolean).join(', and '); return t && `${t}: let them know`; };
/** An event has gone to another day of its month, from the day it had: what to tell the coordinator, or '' */
export const moved = (id, from) => { tie(); if (eventAt(id)) dated(id, from, eventAt(id).on); return tell(invitedTo(id).filter(news), 'the old day'); };
// ---------- the day of an event they came to is put right ----------
// "Came to …" stays word for word whatever becomes of the event, but not a day that was wrong: an event was over, people were marked as there, and then the coordinator saw that it had been the Friday and not the Saturday. The calendar
// was put right, and the cards went on saying Saturday, for good once somebody was invited again (a tester, 27 December). A new day is either the old one put right, or another
// occasion. One that was over already when the old one was given up can only be the old one put right. Any later one is another occasion, also once it has passed, and whoever was there the first time stays on the first day.
/** each time that somebody came, the oldest first, then what was cleared of it and may be put back, and the day of the event in its words */
const stood = r => [...earlier(r), ...r.came_on ? [r] : []], visits = r => [...stood(r), ...(r.cleared || []).flatMap(c => [c.was, c.left || {}]).flatMap(w => [...w.came_before || [], w]).filter(w => w.came_on)], heldOn = v => dayIn({ invited_on: v.came_on, invited_to: v.invited_to || '' });
/** the same visit on another day: its day and its words change together */
const onDay = (v, to) => { const on = heldOn(v); return { came_on: to, invited_to: on ? `${v.invited_to.slice(0, -day(on).length)}${day(to)}` : v.invited_to || '' }; };
/** to that event, or to one of its name that was taken off, and written down again on the same day */
const visitTo = (v, id) => { if (!v.invited_id) return false; const e = eventAt(v.invited_id), at = eventAt(id); return idNow(v.invited_id) === idNow(id) || !!e && !!at && !e.live && e.title === at.title; };
const wasThere = (r, id, on) => visits(r).some(v => heldOn(v) === on && visitTo(v, id));
/** whoever of these came to the event on that day came on the other one. right: each time this was done, for an Undo of something older, which puts back how a card stood before it */
let right = [], turned = {};
const putRight = (l, id, from, to) => { if (from === to) return; const is = v => v.came_on && heldOn(v) === from && visitTo(v, id), all = x => ({ ...x, ...is(x) ? onDay(x, to) : {}, ...x.came_before ? { came_before: x.came_before.map(all) } : {}, ...x.cleared ? { cleared: x.cleared.map(c => ({ ...c, was: all(c.was), ...c.left ? { left: all(c.left) } : {} })) } : {} });
  l.filter(r => wasThere(r, id, from)).forEach(r => { const n = all(r); save(r, Object.fromEntries(['came_on', 'invited_to', 'came_before', 'cleared'].filter(k => n[k] !== undefined && JSON.stringify(n[k]) !== JSON.stringify(r[k])).map(k => [k, n[k]]))); }); };
/** An event has another day. old: which one it was before, if it is another date now. by: the day on which the old one went. signOver: the days it has been on before it was given a later one, { on, by }. Of those that the new day can
 *  put right it is the last one that somebody came to. turned: what goWith did, for goBack */
const dated = (id, from, to, by = today(), old = id) => {
  const over = mine().signOver ||= {}, had = over[old], l = [...had || [], ...from <= by ? [{ on: from, by }] : []], o = l.filter(o => to <= o.by).reverse().find(o => rows.some(r => wasThere(r, id, o.on))), who = o ? rows.filter(r => wasThere(r, id, o.on)).map(r => r.id) : [];
  delete over[old]; const later = [...over[id] || [], ...l.filter(o => to > o.by)]; if (later.length) over[id] = later; saveMine();
  if (o) { putRight(rows, id, o.on, to); right.push([id, o.on, to]); } if (id !== old) (turned[id] ||= []).push({ old, had, from, on: o?.on, to, who });
};
/** and Undo of it: those are on their day again, and whoever was marked since is on the day the event has again */
const undate = id => { const l = turned[id] || [], over = mine().signOver ||= {}; delete turned[id]; delete over[id]; l.reverse().forEach(({ old, had, from, on, to, who }) => { const went = r => who.includes(r.id), put = (l, day) => { putRight(l, id, to, day); right.push([id, to, day]); };
  if (from <= today()) put(rows.filter(r => !went(r)), from); if (on) put(rows.filter(went), on); if (had) over[old] = had; }); saveMine(); };
const refused = id => rows.filter(r => r.missed_id && idNow(r.missed_id) === idNow(id));      // who said no to it
/** The event is another date from now on, and its people go with it: it went to another month (follow), or it was off and has a new day (renew). joined: how a card stood before, for Undo */
let joined = {};
const goWith = (from, to) => { const l = invitedTo(from), no = refused(from), w = mine().signMoved ||= {}; w[from] = to; delete w[to]; saveMine(); l.forEach(r => { joined[r.id] = { ...r, from, to }; save(r, { invited_id: to }); }); no.forEach(r => { joined[`no ${r.id}`] = { ...r, from, to }; save(r, { missed_id: to }); }); return l; };
export const follow = (from, to, was, on) => { const l = goWith(from, to); dated(to, was, on, today(), from); return tell(eventAt(to) ? l.filter(news) : l, 'the old day'); };
/** A new day is written down for an idea that has none in this plan: it is what was called off there, on another day, and whoever was invited to that has to hear of it (26 December: the page went on as if they were invited to
 *  the day that was off). Not when the idea still has another day, and not from one plan to another, unless the page itself puts it into the next month (from: the month it was written in) */
export const renew = (id, from) => { tie(); const e = page.event(id); if (!e) return '';
  for (const m of new Set([e.on.slice(0, 7), (from || e.on).slice(0, 7)])) { const here = page.events().filter(d => d.id !== id && d.title === e.title && d.on.slice(0, 7) === m); if (!here.some(d => d.live)) here.filter(d => idNow(d.id) === d.id).forEach(d => { goWith(d.id, id); dated(id, d.on, e.on, d.gone ? time.ymd(time.toT(d.gone)) : today(), d.id); }); }
  return tell(invitedTo(id).filter(news), 'the old day'); };
/** Undo of either, or a date that could not be saved after all: everybody is with the event they were with before, as they were, unless something was marked on their card since. to: where the event itself goes home to; one that only
 *  came to the day somebody was waiting for takes its own people along, and not that somebody */
export const goBack = (from, to) => { undate(from); const w = mine().signMoved ||= {}, l = invitedTo(from), no = refused(from), home = (j, r, ...same) => j && j.to === from && same.every(k => j[k] === r[k]) ? j.from : to || from; Object.keys(w).forEach(k => { if (w[k] === from) delete w[k]; }); if (to) w[from] = to; saveMine();
  const put = (r, k, at) => { if (r[k] !== at) save(r, { [k]: at }); }; l.forEach(r => put(r, 'invited_id', home(joined[r.id], r, 'invited_on', 'invited_day', 'knows_off'))); no.forEach(r => put(r, 'missed_id', home(joined[`no ${r.id}`], r, 'missed_on'))); };
/** Events have been taken off their day, one or all of an idea or a month: who was invited, and still waits for it */
export const offDay = (ids, what = 'it') => { tie(); return tell([...new Set(ids.flatMap(invitedTo))].filter(news), what); };
/** An event that was taken off and is written down again, on the day it had or on the day this person heard, is the same event to them */
const alive = (e, heard) => { if (!e || e.live) return e; const l = page.events().filter(d => d.live && d.title === e.title), on = day => day && l.find(d => d.on === day); return on(heard) || on(e.on) || e; };
/** Keeps the cards with their events. One from before 25 December has no invited_id at all, only the words, and for an hour that day `heard`: what the person last heard. '' is something in the coordinator's own words, and
 *  stays that, even if it reads like an event. It is asked each time before the cards are drawn or read, and not only when a date is saved: a date that comes from another month is not on the calendar until its idea is, a moment
 *  later, and the card said that the event was off. True when a card changed: a form that is open on it has to be drawn again */
export const tie = () => rows.filter(r => r.invited_on && !r.came_on).filter(r => {
  if (r.invited_id === undefined) { const l = page.events().filter(d => asked(d) === r.invited_to), d = l.find(d => d.live) || l[0]; if (d) save(r, tiedTo(d, r.heard && dayIn({ ...r, invited_to: r.heard }))); return d; }
  const e = eventOf(r), d = alive(e, r.invited_day); if (d !== e) { joined[r.id] = { ...r, from: e.id, to: d.id }; save(r, { invited_id: d.id }); } return d !== e;
}).length > 0;
/** somebody was signed up on that day or since, there or at a place that is not said. null: not known yet */
export const since = (on, title) => known !== S.me?.id ? null : live().some(r => r.signed_on >= on && (!r.met || r.met === title));
function inviteForm(f, r) {
  const v = draft(f), at = idNow(v.to), l = [...events(at, v.day), ...coming().filter(d => !d.id).map(d => [d.title, d.title])]; if (at && at !== '*' && !l.some(([k]) => k === at)) l.push([at, at]);      // one chosen before stays, even if it is off by now
  return `${open(`Invite ${r.name}`, 'pls-invite')}${select('to', 'To what?', at, [...firstFor(r) ? [] : [['', 'Choose']], ...l, ['*', 'Something else']], 'pls-wide')}${own('What is it?', v.other, v.to === '*', 'pls-wide')}<p class="pls-quiet">Nothing is sent. This is your own note of what you asked them to.</p>${saveCancel}</div>`;
}

// ---------- the list ----------
// Each person stands under what comes next for them. Whoever came can be invited again, and is not pushed: they stand under Came until then, and again when it came to nothing, and the front page does not name them.
const GROUPS = [['new', 'Welcome these first', 'welcomed_on', 'I welcomed them'], ['next', 'Invite next', 'invited_on', 'I invited them'], ['see', 'See if they came', 'came_on', 'They came'], ['came', 'Came', 'invited_on', 'Invite again']];
const groupOf = r => r.came_on ? 'came' : r.invited_on && !stand(r).ended ? 'see' : earlier(r).length ? 'came' : r.invited_on || r.welcomed_on ? 'next' : 'new';
const inOrder = (a, b) => b.signed_on.localeCompare(a.signed_on) || String(b.created_at).localeCompare(String(a.created_at)), live = () => rows.filter(r => !r.removed_at).sort(inOrder);
/** Nothing slides under the finger: whoever has moved on to another heading leaves their place behind, as high as their card was, with a word and no button, until People is opened anew or another page was open. Going down the list
 *  quickly, every second press was lost: the next card slid up under the finger, and its button took no press for a moment, so that nobody is marked by the second half of a double press (two testers, 26 December).
 *  A card that stays under its heading, but says less now, keeps its height too.
 *  Each: { id, at: the heading, word, h: how high, 0 for as high as it is } */
let stayed = []; const nameOf = g => GROUPS.find(x => x[0] === g)[1], high = x => x?.h ? ` style="min-height:${x.h}px"` : '';
const place = (r, x) => `<li class="pls-did" tabindex="-1" data-id="${esc(r.id)}" data-at="${x.at}"${high(x)}><b>${esc(r.name)}</b><span>${esc(x.word)}${r.removed_at ? '' : ` Now under ${nameOf(groupOf(r))}.`}</span></li>`;
// Undo is there for a moment only. Whoever was removed by mistake comes back from here, with everything their card had: where they met, the days of each step, the yeses
let seeGone = false;
const gone = () => { const l = rows.filter(r => r.removed_at).sort((a, b) => String(b.removed_at).localeCompare(String(a.removed_at))); return !l.length ? '' : `<section class="pls-g pls-gone" aria-label="Removed"><button type="button" class="link" ${does('signgone')} aria-expanded="${seeGone}">${seeGone ? 'Hide who you removed' : 'See who you removed'}</button>${seeGone ? `<ul>${l.map(r => `<li class="pls-p"><b>${esc(r.name)}</b><span class="pls-met">${esc(r.met ? `${r.met}, added ${day(r.signed_on)}` : `Added ${day(r.signed_on)}`)}</span><div class="pls-acts"><button type="button" class="btn second small" ${does('signreturn', r.id)} aria-label="${esc(`Bring back: ${r.name}`)}">Bring back</button></div></li>`).join('')}</ul>` : ''}</section>`; };
/** For the front page: who is waiting for this coordinator, { title, html, also }, or null for nobody. also: all of it in words, for when another question comes first (plan-dates.js, over). later: only whom to invite next, which comes after everything else. First names only, as in a message */
let asking = false;
/** the day in "Planning evening, Thu, April 16", in the year its weekday says: an event that was put right may lie before the day they were invited on, or in the next year; '' where the words have none */
const dayIn = r => { const m = /, [A-Z][a-z]{2}, ([A-Z][a-z]+) (\d{1,2})$/.exec(r.invited_to), i = m ? MONTHS.indexOf(m[1]) : -1; if (i < 0) return ''; const on = y => `${y}-${String(i + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`, y = +r.invited_on.slice(0, 4); return [y, y + 1, y - 1].map(on).find(d => r.invited_to.endsWith(`, ${day(d)}`)) || (on(y) < r.invited_on ? on(y + 1) : on(y)); };
/** someone the coordinator may call, text or email. Whoever said yes to nothing is on the list, but the front page does not ask for them day after day: they can only be met in person */
const reachable = r => !!(r.phone && (r.ok_call || r.ok_text) || r.email && r.ok_email);
const few = l => { const n = l.map(first); return n.length > 3 ? `${n.slice(0, 2).join(', ')} and ${n.length - 2} more` : both(n); };
/** who waits, in the order of the front page: first an aloha, then who has to hear that a day has changed, then whether they came, then the next thing to ask them to. who: the first of them */
function waiting() { const of = (k, ok) => live().filter(r => groupOf(r) === k && ok(r)), hello = of('new', reachable), see = of('see', r => stand(r).ask), next = of('next', reachable), tell = live().filter(news), met = of('new', r => !reachable(r)), now = hello[0] || tell[0] || see[0]; return { hello, see, next, met, tell, who: now || next[0], later: !now }; }
export const waits = (later, more = '') => {      // more: what is on today. alsoMet: whoever said yes to nothing is a sentence, after the ones who can be reached
  if (known !== S.me?.id) { if (!asking) { asking = true; load().then(() => { if (APP.view === 'next-up') APP.redraw(); }, e => console.warn('people waiting:', e?.message || e)).finally(() => { asking = false; }); } return null; }
  tie(); const { hello, see, next, met, tell, who, later: rest } = waiting(), n = hello.length, t = tell.length, far = tell.filter(r => !reachable(r)), alsoMet = `${far.length ? ` Tell ${esc(few(far))} in person.` : ''}${met.length ? ` Say aloha to ${esc(few(met))} in person.` : ''}`, end = more ? ` ${esc(more)}` : ''; if (!who || rest !== !!later) return null;
  if (rest) return { title: 'Who will you invite next?', html: `<p class="nx-try"><button type="button" class="btn main" ${does('signgo')}>See your people</button><span>${esc(first(next[0]))} ${next.length > 1 ? 'and others are' : 'is'} ready to be asked to something.${alsoMet}</span></p>` };
  const came = see.length ? ` And did ${esc(few(see))} come?` : '';
  if (!n && t) return { title: `Let ${few(tell)} know`, also: `Let ${esc(few(tell))} know what has changed.${came}${alsoMet}`, html: `<p class="nx-try"><button type="button" class="btn main" ${does('signgo')}>See your people</button><span>What you invited ${t > 1 ? 'them' : esc(first(tell[0]))} to has changed.${came}${alsoMet}${end}</span></p>` };
  const unheard = n && t ? ` And let ${esc(few(tell))} know what has changed.` : '';
  return { title: n ? `Say aloha to ${few(hello)}` : `Did ${few(see)} come?`, also: `${n ? `Say aloha to ${esc(few(hello))}.` : `Did ${esc(few(see))} come?`}${unheard}${n ? came : ''}${alsoMet}`, html: `<p class="nx-try"><button type="button" class="btn main" ${does('signgo')}>${n ? 'See your people' : 'Write it down'}</button><span>${n ? `${n > 1 ? 'They' : esc(first(hello[0]))} signed up with you and ${n > 1 ? 'have' : 'has'} not been welcomed yet.${unheard}${came}` : 'You invited them. Whoever came is ready for a next step.'}${alsoMet}${end}</span></p>` };
};
/** What became of the last thing they were asked to. "Not this time" pressed before the day is a no beforehand: nobody can have stayed away from what is still to come, and the card said "didn’t come" of it (25 December).
 *  Those words stay when the day has passed. Of words with no day it is not known, unless they are old enough to be over */
const missedDay = r => dayIn({ invited_on: r.missed_on, invited_to: r.missed_to || '' }), saidNo = r => !!r.missed_on && (r.missed_early || missedDay(r) > today());
/** asked to the very thing they had said no to: they changed their mind */
const minded = (r, now) => saidNo(r) && r.missed_to === now.invited_to ? { ...now, ...NOT_MISSED } : now;
// Whatever was said, somebody may have come after all: they said no and came, or nobody knew better that evening. So from the event's own day on that can be said, and the card then has the day it really took
// place; until 25 December a wrong "not this time" stayed for good. It goes by the event (missed_id), wherever that has gone since: one that is off has nothing to come to. Their own words go by the day in them
const missedAt = r => { const e = r.missed_id && alive(eventAt(r.missed_id), missedDay(r)); return e ? { on: e.live ? e.on : '', e } : { on: missedDay(r) || today() }; };
const missed = r => { if (!r.missed_on || r.came_on) return ''; const { on, e } = missedAt(r);      // another day than the one they had said no to, or were not there on: "They did come" stood behind a day that never was, and three testers stopped at it
  return `<span class="pls-met">Invited${r.missed_to ? ` to ${esc(r.missed_to)}` : ''}${saidNo(r) ? ': not this time' : ', didn’t come'}${r.invited_on || !on || on > today() ? '' : `.${e && on !== missedDay(r) ? on < today() ? ` It took place on ${day(on)}.` : ' It is on today.' : ''} <button type="button" class="link" ${does('signdid', r.id)} aria-label="${esc(`They did come: ${r.name}`)}">They did come</button>`}</span>`; };
/** a card. A form that is about this person opens under their name, which turns dark, as the open date does in the calendar */
function card(r, [at, , field, step], left) {
  const f = form(), editing = f?.kind === 'one' && f.id === r.id, asking = f?.kind === 'invite' && f.id === r.id, s = r.invited_on && !r.came_on ? stand(r) : null, press = (k, t, main) => `<button type="button" class="btn ${main ? 'main' : 'second'} small" ${does('signstep', r.id, k)} aria-label="${esc(`${t}: ${r.name}`)}">${t}</button>`;
  const reach = [r.ok_call && r.phone ? `<a class="btn second small" href="tel:${r.phone}" aria-label="${esc(`Call ${r.name}`)}">Call</a>` : '', r.ok_text && r.phone ? `<a class="btn second small" href="sms:${r.phone}" aria-label="${esc(`Text ${r.name}`)}">Text</a>` : '', r.ok_email && r.email ? `<a class="btn second small" href="mailto:${esc(encodeURIComponent(r.email).replace(/%40/, '@'))}" aria-label="${esc(`Email ${r.name}`)}">Email</a>` : ''].join('');
  return `<li class="pls-p"${high(left)}><button type="button" class="pls-name${editing || asking ? ' at' : ''}" ${does('signopen', r.id)} aria-expanded="${editing}" aria-label="${esc(`Change: ${r.name}`)}">${esc(r.name)}</button><span class="pls-met">${esc(r.met ? `${r.met}, added ${day(r.signed_on)}` : `Added ${day(r.signed_on)}`)}</span>${earlier(r).map(b => `<span class="pls-met">${esc(cameTo(b))}</span>`).join('')}${r.invited_to ? `<span class="pls-met">${esc(invited(r))}</span>` : ''}${s?.tell ? `<span class="pls-met pls-news">${NEWS[s.tell](s)} Let ${esc(first(r))} know${reachable(r) ? '' : ' in person'}. <button type="button" class="link" ${does('signheard', r.id)} aria-label="${esc(`They know now: ${r.name}`)}">They know now</button></span>` : ''}${missed(r)}${editing ? oneForm(f) : `<div class="pls-acts">${reach}${step && !asking && (field !== 'came_on' || s.came) ? press(field, step, at !== 'came') : ''}${field === 'invited_on' && !asking && s?.came ? press('came_on', 'They came') : ''}${s?.no && !asking ? `<button type="button" class="btn second small" ${does('signnot', r.id)} aria-label="${esc(`Not this time: ${r.name}`)}">Not this time</button>` : ''}</div>${reach ? '' : `<p class="pls-no">${r.ok_call || r.ok_text || r.ok_email ? 'Add a phone number or an email to reach them.' : `They have not said yes to calls, texts or emails.${field === 'welcomed_on' ? ' Say aloha in person.' : ''}`}</p>`}`}${asking ? inviteForm(f, r) : ''}</li>`;
}
// what the database's rule for reading a card says (R-443-signups.sql in the backend repo)
const WHO = `<p class="pls-quiet pls-who">${DEMO ? 'When this is real, only' : 'Only'} you and the admins can see these people. No other coordinator can.</p>`;
export function screen(must) {
  tie();
  const f = form(), adding = f?.kind === 'one' && !f.id, sheet = f?.kind === 'many';
  const groups = GROUPS.map(g => { const left = r => stayed.find(x => x.id === r.id && x.at === g[0]), here = r => !r.removed_at && groupOf(r) === g[0], l = rows.filter(r => here(r) || left(r)).sort(inOrder); return l.length ? `<section class="pls-g" aria-label="${g[1]}"><h2>${g[1]}</h2><ul>${l.map(r => here(r) ? card(r, g, left(r)) : place(r, left(r))).join('')}</ul></section>` : ''; }).join('');
  return `<h1 class="d" tabindex="-1">People you signed up</h1><div class="pl-list pld-cal pls"><div class="pls-top"><button type="button" class="btn main" ${does('signadd')} aria-expanded="${adding}">Add a sign-up</button><button type="button" class="btn second" ${does('signmany')} aria-expanded="${sheet}">Add several</button></div>${WHO}${told ? `<p class="pls-told" role="status" tabindex="-1">${esc(told)}</p>` : ''}${adding ? oneForm(f) : sheet ? manyForm(f) : ''}${groups || '<p class="pld-none">Nobody yet. Add the first person you meet.</p>'}${gone()}${must}</div>`;
}

// ---------- saving ----------
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
const save = async (r, change) => { Object.assign(r, change); try { await signups.save({ ...r }, change); } catch (x) { APP.trouble(x); } };
const sameEmail = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
// A number or an email is not a person: a couple, a parent and a grown child, a kupuna and whoever helps them may write the same one. So the same name with the same number is one card; another
// name is another person, or is asked about. Nobody is ever dropped, or put on somebody else's card, without a word.
const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f\u02bb\u2018\u2019'`.,-]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
const sameName = (a, b) => plain(a) === plain(b);
/** the cards with this number or this email, the same name first */
const withReach = (p, but) => rows.filter(r => r.id !== but && (p.phone && r.phone === p.phone || sameEmail(r.email, p.email))).sort((a, b) => sameName(b.name, p.name) - sameName(a.name, p.name));
const NOT_TOLD = { told_on: '', told_was: null }, NOT_INVITED = { invited_on: '', invited_id: '', invited_day: '', knows_off: false, invited_to: '', invited_was: null, ...NOT_TOLD };
const NOT_MISSED = { missed_on: '', missed_id: '', missed_to: '', missed_early: false, no_on: '', no_was: null };
/** all that the steps after Welcomed say on a card: the newest invitation, and what became of it */
const STEP = { ...NOT_INVITED, ...NOT_MISSED, came_on: '', came_was: null }, part = (r, o) => Object.fromEntries(Object.keys(o).map(k => [k, r[k] ?? o[k]]));
/** the same as it stands before a step, for the Clear of that step. What stood before that one again goes along, and nothing older */
const stands = r => { const o = only(r, STEP); ['invited_was', 'no_was', 'came_was'].filter(k => o[k]).forEach(k => { o[k] = { ...o[k], invited_was: null, no_was: null, came_was: null }; }); return o; };
const only = (r, o) => Object.fromEntries(Object.keys(o).filter(k => r[k] !== undefined).map(k => [k, r[k]]));
const fresh = () => ({ signed_on: today(), welcomed_on: '', ...NOT_INVITED, ...NOT_MISSED, came_on: '', came_was: null, came_before: [], cleared: [], note: '', removed_at: null });
const person = v => ({ name: v.name.trim().slice(0, 80), phone: phoneOf(v.phone) || '', email: (v.email || '').trim().slice(0, 120), zip: v.zip.trim().slice(0, 10), met: v.met, ok_call: !!v.call, ok_text: !!v.text, ok_email: !!v.mail });
const make = p => { const r = { id: uuid(), created_at: new Date().toISOString() }; rows.push(r); save(r, { ...fresh(), ...p }); return r; };
/** the same person again, put on the card that is there. What is new is added and nothing that was there is emptied: a yes is only taken back on the card itself, and the card keeps its name, unless
 *  the new one is the same with more to it. A card that was removed starts again, on the same row; what they came to before can be put back in the form. */
const together = (r, p) => { const phone = p.phone || r.phone, email = p.email || r.email; return r.removed_at ? { ...fresh(), ...p, phone, email, cleared: [...r.cleared || [], ...stood(r).map((v, i, l) => ({ id: v === r ? uuid() : v.id, k: 'came_on', was: part(v, STEP), after: l.slice(0, i).map(x => x.id) }))].filter(c => c.k === 'came_on').slice(-MOST) }
  : { name: plain(p.name) !== plain(r.name) && plain(p.name).startsWith(plain(r.name)) ? p.name : r.name, phone, email, zip: p.zip || r.zip, met: r.met || p.met, ok_call: r.ok_call || p.ok_call, ok_text: r.ok_text || p.ok_text, ok_email: r.ok_email || p.ok_email }; };
const merge = (r, p) => { save(r, together(r, p)); return r; };
const wrongWith = v => {
  if (!v.name.trim()) return { field: 'name', text: 'Add their name.' };
  if (phoneOf(v.phone) === null) return { field: 'phone', text: 'A phone number needs ten digits, or seven for an 808 number.' };
  const email = (v.email || '').trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { field: 'email', text: 'Check the email address.' };
  if (!phoneOf(v.phone) && !email) return { field: 'phone', text: 'Add a phone number or an email.' };
  return null;
};

// ---------- Put it back ----------
// A Clear was for good: somebody who came was invited again, the wrong Clear was pressed and saved, and that they had been there was lost (a tester, 27 December). So the card keeps what a Clear took away, and its form says so in a quiet
// line with "Put it back". That works as Clear does: the line stands in the form again, and Save keeps it. On the card itself nothing is said of it.
// cleared: the oldest first, each { id, k: which line it was, was: what the card said there, left: what the Clear left, after: the visits before it }. A visit to an earlier event has no left. Whatever nobody has changed since comes back as it was. Else a visit goes among
// the earlier ones, and an invitation or a no to where it would stand if it had not been cleared; what has no place any more is not offered. A step that is pressed on the card is the newer word on the invitation, and only visits are kept through it
const MOST = 8, sameEvent = (a, b) => { const x = eventAt(a), y = eventAt(b); return !!a && !!b && (idNow(a) === idNow(b) || !!x && !!y && x.title === y.title && x.on === y.on); }, alike = (k, a, b) => /_id$/.test(k) && a && b ? sameEvent(a, b) : JSON.stringify(a?.length === 0 ? '' : a || '') === JSON.stringify(b?.length === 0 ? '' : b || '');
const wasSaid = ({ k, was: w }) => k === 'came_on' ? cameTo(w) : k === 'welcomed_on' ? `Welcomed, ${day(w.welcomed_on)}` : k === 'told_on' ? `Told of the change, ${day(w.told_on)}` : k === 'no_on' ? `${saidNo(w) ? 'Not this time' : 'Didn’t come'}${w.missed_to ? `: ${w.missed_to}` : ''}` : w.came_on || !w.invited_to ? `Invited, ${day(w.invited_on)}` : `Invited to ${w.invited_to}`;
/** what changes on the card when this is put back, or null when it has no place there */
function backAs(r, c) {
  const w = c.was, rest = { cleared: r.cleared.filter(x => x.id !== c.id) }, [id, to] = c.k === 'no_on' ? [w.missed_id, w.missed_to] : [w.invited_id, w.invited_to], about = (i, t) => id ? sameEvent(i, id) : !i && t === to, inv = r.invited_on && !r.came_on, away = r.came_on ? { came_before: [...earlier(r), { id: c.id, ...only(r, STEP) }], ...STEP } : {};
  if (c.k === 'came_on' && stood(r).some(v => v.came_on === w.came_on && (v.invited_to || '') === (w.invited_to || ''))) return null;
  if (c.left && Object.keys(c.left).every(k => /_was$/.test(k) || alike(k, r[k], c.left[k]))) return { ...w, ...rest };
  if (c.k === 'came_on') {
    // the last thing on the card: it takes the place of what was said of that same event since. An earlier visit stood beside that, and does so again
    const no = c.left && r.missed_on && !r.came_on && about(r.missed_id, r.missed_to); if (!r.came_on && (inv ? c.left && about(r.invited_id, r.invited_to) : !r.missed_on || no)) return { ...part(w, STEP), ...rest };
    // right after the visit it came after. Where that one is gone, or is what the card is about by now, by its day
    const l = [...earlier(r)], b = c.after || [], from = l.reduce((n, v, i) => b.includes(v.id) ? i + 1 : n, 0), lost = b.length && l[from - 1]?.id !== b[b.length - 1]; if (lost && r.came_on && r.came_on <= w.came_on) return { ...away, ...part(w, STEP), ...rest };
    const i = lost ? l.findIndex((v, i) => i >= from && v.came_on > w.came_on) : from; l.splice(i < 0 ? l.length : i, 0, { id: c.id, ...only(w, STEP) }); return { came_before: l, ...no ? NOT_MISSED : {}, ...rest };
  }
  if (c.k === 'invited_on') return w.came_on || inv || r.came_on && about(r.invited_id, r.invited_to) ? null : { ...away, ...part(w, NOT_INVITED), ...rest };
  if (c.k === 'no_on') return r.missed_on && !r.came_on || r.came_on && about(r.invited_id, r.invited_to) ? null : { ...away, ...inv && about(r.invited_id, r.invited_to) ? NOT_INVITED : {}, ...part(w, NOT_MISSED), ...rest };
  return null;
}
const withBack = (r, ids) => ids.reduce((o, id) => { const x = { ...r, ...o }, c = (x.cleared || []).find(c => c.id === id); return { ...o, ...c && backAs(x, c) }; }, {});
/** what a Save has cleared, for the card to keep. gone: the lines that were cleared. left: the card after it. l: its earlier visits after it, before the last of them became what the card is about again */
function putAway(r, gone, left, l) {
  const was = part(r, STEP), pop = l.length !== (left.came_before || []).length, k = gone.includes('came_on') ? ['came_on'] : ['no_on', 'invited_on'].filter(k => gone.includes(k)), o = { was: { ...was, ...pop ? { came_before: l } : {} }, left: { ...part(left, STEP), ...pop ? { came_before: left.came_before } : {} } };
  const now = [...gone.includes('welcomed_on') ? [{ k: 'welcomed_on', was: { welcomed_on: r.welcomed_on }, left: { welcomed_on: '' } }] : [], ...earlier(r).map(({ id, ...b }, i, l) => ({ id, k: 'came_on', was: b, after: l.slice(0, i).map(x => x.id) })).filter(c => gone.includes(wasKey(c))), ...(k.length ? k : gone.filter(k => k === 'told_on')).map(k => ({ k, ...o, ...k === 'came_on' ? { after: earlier(r).map(b => b.id) } : {} }))].map(c => ({ id: uuid(), ...c }));
  return [...(r.cleared || []).filter(c => !now.some(n => n.k === c.k && wasSaid(n) === wasSaid(c))), ...now].slice(-MOST);
}

// ---------- what a press does ----------
const find = s => [...document.querySelectorAll(`#v-plan ${s}`)].find(x => x.getClientRects().length), sel = (verb, a) => `[data-do="${verb}"]${a ? `[data-a="${a}"]` : ''}`;
const focus = (...list) => { const el = list.map(find).find(Boolean) || find('h1'); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); } };
/** a form that has just opened: in sight, and the keyboard in the box that is wanted */
const enter = s => { const el = find('.pls-form'); if (!el) return; const whom = el.closest('.pls-p') || el, box = el.closest('.pl-list'); whom.scrollIntoView({ block: el !== whom || whom.offsetHeight > (box?.clientHeight || innerHeight) ? 'start' : 'nearest' }); el.querySelector(s)?.focus({ preventScroll: true }); };
const show = () => page.show();
/** what stands in the form now, as it is kept */
function read(f) {
  const v = draft(f), el = find('.pls-form'), k = f.kind === 'invite' ? 'to' : 'tied', was = idNow(v[k]); if (!el) return v;
  el.querySelectorAll('[data-k]').forEach(x => { const at = x.dataset.i === undefined ? v : v.rows[x.dataset.i]; if (at) at[x.dataset.k] = x.type === 'checkbox' ? x.checked : x.value; });
  if (f.kind === 'invite') v.at ||= today(); if (f.kind !== 'many' && idNow(v[k]) !== was) { v.day = eventAt(v[k])?.on || ''; v.at = today(); }      // the day it was on when it was chosen: that is what the person heard, whatever becomes of it before this is saved
  return v;
}
function fail(f, v, e) { APP.verbs.hush(); keepAs(f, v); err = e; dup = null; show(); const x = find(`#pls-${e.field}`); x?.focus(); atEnd(); x?.scrollIntoView({ block: 'nearest' }); }
/** the caret after what is typed in the box that is wrong: that is where the missing digits go, and it stood in front of them */
function atEnd() { const x = document.activeElement; try { x.setSelectionRange(x.value.length, x.value.length); } catch { if (x?.type === 'email') { const v = x.value; x.value = ''; x.value = v; } } }      // an email box takes no caret, but it goes to the end of what is written into it
/** the form is done with: what was typed is let go */
const done = f => { letGo(f); setForm(null); gen++; savedAt = performance.now(); };
/** an empty form for the next one, met at the same place */
// Nothing is filled in for the next person, the place included: it was read as an answer that nobody had given (25 December). It is one press away.
const stayFor = v => setForm({ kind: 'one', id: null, ...metOf(v) ? { last: metOf(v) } : {} });
/** one person, new or corrected. more: stay for the next one. as: the answer to "Is this the same person?", a card's id, or 'new' for somebody else */
function saveOne(f, more, as) {
  const v = read(f), card = f.id && rows.find(x => x.id === f.id), r = cardOf(f);      // r: the card with what is put back in the form
  // the second press of a double press on "Save and add another" lands on an empty form: it asks for nothing
  if (more && !v.name.trim() && !v.phone.trim() && !v.email.trim() && performance.now() - savedAt < 800) return;
  const e = wrongWith(v) || noPlace(v); if (e) return fail(f, v, e);
  const p = person({ ...v, met: metOf(v) }), others = withReach(p, f.id), here = others.filter(x => !x.removed_at);
  if (r) {
    const had = base(f), lines = linesOf(r).map(([k]) => k), gone = lines.filter(k => had[k] && !v[k]), days = Object.fromEntries(lines.filter(k => !k.startsWith('was_') && (v[k] || '') !== had[k]).map(k => [k, v[k] || ''])), on = k => k in days ? days[k] : r[k];
    const to = v.invited_to.trim().slice(0, 200), is = !r.came_on && eventOf(r), e = is && idNow(v.tied) !== is.id && alive(eventAt(v.tied), v.day);      // another event is chosen on the card, or their own words are changed
    // the day they came and the words of it change together, whichever of the two is changed: it is still that event
    const went = r.came_on && on('came_on') && (on('came_on') !== r.came_on ? on('came_on') : to !== r.invited_to && heldOn({ ...r, invited_to: to })), so = went ? onDay(r, went) : null, same = to === r.invited_to || to === so?.invited_to;
    // whoever came keeps what they came to, also without the day they were invited. A step that is cleared leaves the card as it was before that step
    const change = { ...p, ...days, note: v.note.trim().slice(0, 200), ...!on('invited_on') ? on('came_on') ? { came_was: null } : { ...NOT_INVITED, came_was: null, ...r.came_on ? {} : r.invited_was } : e ? minded(r, tiedTo(e, v.day)) : !is && !same ? minded(r, { ...NOT_INVITED, invited_was: r.invited_was || null, invited_on: days.invited_on || r.invited_on, invited_to: to }) : days.told_on === '' ? { ...r.told_was, ...NOT_TOLD } : days.came_on === '' ? { ...r.came_was, ...days, came_was: null } : {}, ...so && (same ? so : { came_on: so.came_on }) };
    // "Not this time" was a mistake: they are invited as they were, to where the event is by now, unless they have been invited to something else since
    if (days.no_on === '') Object.assign(change, NOT_MISSED, r.invited_on ? {} : r.no_was ? { ...r.no_was, invited_id: r.missed_id } : { invited_on: r.missed_on, ...eventAt(r.missed_id) ? tiedTo(eventAt(r.missed_id), missedDay(r)) : { invited_to: r.missed_to } });
    // each earlier "Came" goes by its own Clear and by nothing else. With the new invitation taken back, the last of them is what the card is about again, as before "Invite again"
    const l = earlier(r).filter(b => v[wasKey(b)]).map(b => v[wasKey(b)] === b.came_on ? b : { ...b, ...onDay(b, v[wasKey(b)]) }); if (earlier(r).length) { const before = [...l], now = { ...r, ...change }; if (before.length && !now.invited_on && !now.came_on && !now.missed_on) { const { id, ...last } = before.pop(); Object.assign(change, last); } change.came_before = before; }
    if (days.came_on === '') change.came_was = null; if (gone.length) change.cleared = putAway(r, gone, { ...r, ...change }, l);
    const all = { ...r !== card && withBack(card, kept(f).back), ...change }, real = Object.fromEntries(Object.entries(all).filter(([k, x]) => !alike('', x, card[k]))), then = () => focus(sel('signopen', card.id));
    const say = () => `Saved: ${first(card)}${here.length ? `. ${both(here.map(first))} ${here.length > 1 ? 'have' : 'has'} the same ${p.phone && here[0].phone === p.phone ? 'number' : 'email'}` : ''}`;
    // Undo, as after any other step: a number typed over, or a Clear that was not meant, was gone for good (a tester, 27 December)
    done(f); if (Object.keys(real).length) return undoable(card, real, say, then); show(); then(); return APP.tell(say());
  } else if (here.length && !as) { APP.verbs.hush(); keepAs(f, v);      // the message about the one before would lie over the question on a phone
    err = null; dup = { ids: here.map(x => x.id), more, by: p.phone && here.some(x => x.phone === p.phone) ? 'number' : 'email' }; show(); focus(sel('signupdate')); find('.pls-dup')?.scrollIntoView({ block: 'nearest' }); return; }
  else {
    const same = as ? here.find(x => x.id === as) : others.find(x => x.removed_at && sameName(x.name, p.name));      // a removed card of the same person comes back
    if (as && same) { done(f); if (more) stayFor(v); return undoable(same, together(same, p), `Updated ${first(same)}`, () => more ? enter('#pls-name') : focus(sel('signopen', same.id))); }
    const who = same || make(p), say = () => `Saved: ${first(who)}`; done(f);
    // staying for the next one: the word stands above the form. The usual message lay over both Save buttons on a phone while the next name was typed
    if (!more) return undoable(who, same ? together(same, p) : {}, say, () => focus(sel('signopen', who.id)), same ? {} : { removed_at: new Date().toISOString() });
    if (same) merge(same, p); stayFor(v); told = say(); show(); enter('#pls-name'); APP.verbs.hush(); APP.say(told);
  }
}
/** the paper sheet: every complete row goes in, a half-typed one stays with its words and says what it needs, an empty one is nothing. What went in leaves the sheet, so no row is saved twice.
 *  Then the page says what became of everybody: how many are added, and by name whoever was there already or shares a number. */
function saveMany(f) {
  const v = read(f), left = [], errs = {}, was = [], share = []; let added = 0;
  const place = v.rows.some(r => [r.name, r.phone, r.zip, r.email].some(x => x?.trim())) && noPlace(v); if (place) { many = {}; told = ''; return fail(f, v, place); }      // before anybody is saved: the place is everybody's
  for (const row of v.rows) {
    if (![row.name, row.phone, row.zip, row.email].some(x => x?.trim()) && !row.call && !row.text && !row.mail) continue;
    const e = wrongWith(row); if (e) e.need = e.field === 'name' ? 'a name' : e.field === 'email' ? 'a whole email address' : row.phone.trim() ? 'a whole phone number' : 'a phone number or an email';
    if (e) { errs[left.length] = e; left.push(row); continue; }
    const p = person({ ...row, met: metOf(v) }), others = withReach(p), same = others.find(x => !x.removed_at && sameName(x.name, p.name)), here = others.filter(x => !x.removed_at);
    if (same) { was.push(merge(same, p).name); continue; }
    const back = others.find(x => x.removed_at && sameName(x.name, p.name)); if (back) merge(back, p); else make(p); added++;
    if (here.length) share.push(`${p.name} has the same ${p.phone && here.some(x => x.phone === p.phone) ? 'number' : 'email'} as ${both(here.map(x => x.name))}. ${here.length > 1 ? 'All' : 'Both'} are on your list.`);
  }
  if (!added && !was.length && !left.length) { keepAs(f, v); err = { text: 'Type a name and a phone number first.' }; many = {}; told = ''; show(); return focus('#pls-name-0'); }
  const need = left.map((x, i) => `${x.name.trim() || x.phone.trim() || x.email?.trim() || 'One row'} still needs ${errs[i].need}.`);
  const say = [...need.length > 3 ? [`${need.length} rows still need something.`] : need, added ? added === 1 ? '1 person is added.' : `${added} people are added.` : '', was.length ? `${both([...new Set(was)])} ${was.length > 1 ? 'were on your list already, so those cards are' : 'was on your list already, so that card is'} updated.` : '', ...share].filter(Boolean).join(' ');
  if (!left.length) done(f); else { keepAs(f, { met: v.met, other: v.other, rows: [...left, ...sheetRows(Math.max(0, 5 - left.length))] }); gen++; err = null; many = errs; }
  // to the box that is wrong, as in the form for one person: from the message, the next digit was a shortcut and opened another page (25 December). What was said is read out too
  told = say; show(); const at = left.length ? Object.keys(errs).find(i => errs[i]?.field) : undefined; if (at === undefined) return focus('.pls-told'); focus(`#pls-${errs[at].field}-${at}`); atEnd(); APP.say(say);
}
/** a change that can be taken back, with the page's usual message. words: what it says, once it is done. more: what an Undo changes besides */
function undoable(r, change, words, after, more = {}) {
  const was = { ...Object.fromEntries(Object.keys(change).map(k => [k, r[k]])), ...more }, n = right.length; if (Object.keys(change).length) save(r, change); const say = typeof words === 'function' ? words() : words;
  const e = M.commit({ kind: 'plan', say, on: `signup:${r.id}`, back: async () => { const x = rows.find(x => x.id === r.id) || r; await save(x, was); right.slice(n).forEach(a => putRight([x], ...a)); tie(); setTimeout(() => focus(sel('signopen', r.id)), 30); } });
  APP.undoLine(e); APP.say(APP.phone.matches ? say : `${say}. To undo, press ${/Mac/.test(navigator.platform) ? 'Command' : 'Control'} Z`); show(); after();
}
/** a step taken: words half typed on this card about the steps are older than the step, and are let go */
function step(r, change, say, word) {
  const f = { kind: 'one', id: r.id }, v = kept(f); if (v) { [...STEPS.map(s => s[0]), 'told_on', 'no_on', 'invited_to', 'tied', 'day', 'at', 'back', ...Object.keys(v).filter(k => k.startsWith('was_'))].forEach(k => delete v[k]); keepAs(f, v); }
  // the newer word on the invitation: what was cleared of an older one is not put back over it
  if (r.cleared?.length) change = { ...change, cleared: r.cleared.filter(c => c.k === 'came_on' || c.k === 'welcomed_on' && !change.welcomed_on) };
  onward(r, change, say, word);
}
/** The same for whatever takes a person to another heading, or off the list: their place stays (stayed), and stays where it is on the screen while the page grows above it. word: what is said there */
function onward(r, change, say, word) {
  const li = find(sel('signopen', r.id))?.closest('.pls-p'), at = groupOf(r), y = li?.getBoundingClientRect().top; if (li) stayed = [...stayed.filter(x => x.id !== r.id || x.at !== at), { id: r.id, at, word, h: li.querySelector('.pls-form') ? 0 : li.offsetHeight }];
  undoable(r, change, say, () => { const el = find(`.pls-did[data-id="${r.id}"][data-at="${at}"]`); if (el) el.focus({ preventScroll: true }); else focus(sel('signopen', r.id));
    const now = el || find(sel('signopen', r.id))?.closest('.pls-p'); if (now && li) [find('.pl-list'), document.querySelector('#v-plan .pl')].forEach(box => { const by = now.getBoundingClientRect().top - y; if (box && by) box.scrollTop += by; }); });
}
const again = ev => ev?.detail > 1;      // the second press of a double press belongs to the first, whatever has come to stand there
/** People, from another page: what is to be done there waits until it is drawn */
const arrive = then => { mine().planView = 'people'; saveMine(); if (APP.view === 'plan') show(); else APP.go('plan'); let n = 0; const go = () => { if (!then() && n++ < 40 && APP.view === 'plan') setTimeout(go, 100); }; setTimeout(go, 60); };
Object.assign(APP.verbs, {
  signadd: () => { setForm({ kind: 'one', id: null }); show(); enter('#pls-name'); const x = document.activeElement; if (x?.id === 'pls-name' && x.value) x.select(); },      // words kept from before are replaced by what is typed next, not doubled
  signmany: () => { const f = { kind: 'many' }, free = draft(f).rows.findIndex(r => !r.name.trim() && !r.phone.trim()); setForm(f); show(); enter(`#pls-name-${Math.max(0, free)}`); },      // a sheet that was begun goes on at its first empty row
  signopen: (id, b, el, ev) => { const f = form(); if (again(ev)) return; if (f?.kind === 'one' && f.id === id) return APP.verbs.signcancel(); setForm({ kind: 'one', id }); show(); enter('#pls-name'); },
  signsave: (more, b, el, ev) => {
    const f = form(); if (!f || again(ev) || !find('.pls-form')) return;
    if (f.kind === 'many') return saveMany(f);
    if (f.kind === 'one') return saveOne(f, !!more);
    const r = rows.find(x => x.id === f.id), v = read(f), e = v.to === '*' ? null : alive(eventAt(v.to), v.day), to = (v.to === '*' ? v.other : v.to).trim().slice(0, 200);
    if (!to) return fail(f, v, { field: v.to === '*' ? 'other' : 'to', text: v.to === '*' ? 'Say what you invited them to.' : 'Choose what you invited them to.' });
    const now = { ...NOT_INVITED, invited_on: today(), ...e ? tiedTo(e, v.day) : { invited_to: to } }; lastTo = e?.id || ''; done(f);
    // whoever came is invited again: what they came to is put away as it stands, and the card goes on from the new one
    step(r, r.came_on ? { ...now, ...NOT_MISSED, came_on: '', came_was: null, came_before: [...earlier(r), { id: uuid(), ...only(r, STEP) }] } : { ...minded(r, now), invited_was: r.invited_on || r.missed_on && minded(r, now) !== now ? stands(r) : null }, `Invited ${first(r)}`, 'Invited.');
  },
  signupdate: (as, b, el, ev) => { const f = form(); if (f && dup && !again(ev)) saveOne(f, dup.more, as); },
  signsame: () => { const f = form(); if (!f?.last || !find('.pls-form')) return; keepAs(f, { ...read(f), ...metAs(f.last) }); show(); focus(titles().length ? '#pls-met' : '#pls-other'); },
  signback: () => { dup = null; show(); find('#pls-name')?.focus(); },
  signcancel: () => { const f = form(); if (!f) return; letGo(f); setForm(null); gen++; show(); focus(f.kind === 'many' ? sel('signmany') : !f.id ? sel('signadd') : sel('signopen', f.id)); },
  signrows: () => { const f = form(); if (f?.kind !== 'many') return; const v = read(f), n = v.rows.length; v.rows.push(...sheetRows(5)); keepAs(f, v); show(); focus(`#pls-name-${n}`); },
  /** a line that was cleared stands in the form again, and is kept with Save, as a Clear is */
  signput: id => { const f = form(), c = f && (cardOf(f)?.cleared || []).find(c => c.id === id); if (!c || !find('.pls-form')) return; keepAs(f, { ...read(f), back: [...kept(f)?.back || [], id] }); show(); focus(`#pls-${c.k}`, `#pls-was_${id}`, sel('signsave')); },
  signclear: k => { const f = form(), x = find(`#pls-${k}`); if (!f || !x) return; x.value = ''; keepAs(f, read(f)); x.focus(); },
  signstep: (id, field, el, ev) => {
    const r = rows.find(x => x.id === id); if (!r || again(ev)) return;
    if (field !== 'invited_on') return step(r, field === 'came_on' ? { came_on: stand(r).on && stand(r).on < today() ? stand(r).on : today(), came_was: stands(r), ...eventOf(r) && tiedTo(eventOf(r)) } : { [field]: today() }, `${field === 'came_on' ? 'Marked that they came:' : 'Welcomed'} ${first(r)}`, field === 'came_on' ? 'They came.' : 'Welcomed.');
    // Left without Save or Cancel and pressed again the same day, it is the same invitation, with the day they heard. On a later day it is a new one: they hear the day the event has now
    const f = { kind: 'invite', id }; if (wentTo(r, draft(f).to)) letGo(f); const e = eventAt(firstFor(r)), was = kept(f), old = mine().signBegun ||= {}; if (old[id] && old[id].at !== today()) delete old[id]; if (was && was.at !== today()) keepAs(f, { ...was, day: eventAt(was.to)?.on || '', at: today() });
    setForm(f); if (e && !begun(f) && !was) { old[id] = { to: e.id, day: e.on, at: today() }; saveMine(); } show(); enter('#pls-to');
  },
  // most people who are invited do not come the first time: no fuss, they are asked again. The last one they were asked to stays on the card, in words, so that they are asked to something else
  signnot: (id, b, el, ev) => { const r = rows.find(x => x.id === id); if (!r || again(ev)) return; const { e, ask, on, heard: known } = stand(r), heard = known || e?.on, waited = !e || on === r.invited_day && !r.knows_off;      // waited: they were expected on the day they had heard of. An event that went elsewhere since, or was off as far as they had heard, or that they heard of when it was over, nobody stayed away from
    const early = !heard ? !ask : !waited || heard > today() ? true : heard < today() ? false : !e?.from || +e.from.slice(0, 2) + e.from.slice(3, 5) / 60 > time.now() % 24;      // on the morning itself they call off: nobody stays away before it has begun, and with no time written nobody knows
    step(r, { ...NOT_INVITED, missed_on: r.invited_on, missed_id: e ? e.id : '', missed_to: e ? asked({ ...e, on: heard }) : r.invited_to, missed_early: early, no_on: today(), no_was: (({ came_on, came_was, no_was, ...o }) => o)(stands(r)) }, `${first(r)} is back under ${nameOf(earlier(r).length ? 'came' : 'next')}`, 'Not this time.'); },
  signheard: (id, b, el, ev) => { const r = rows.find(x => x.id === id); if (!r || again(ev) || !news(r)) return; const { invited_day, knows_off, invited_to } = r; step(r, { ...eventOf(r).live ? { ...tiedTo(eventOf(r)), ...eventOf(r).on < today() ? { invited_day: '' } : {} } : { knows_off: true }, told_on: today(), told_was: { invited_day, knows_off: !!knows_off, invited_to } }, `Marked that they know: ${first(r)}`, 'They know.'); },
  // pressed by mistake, and seen the next day: Undo is long gone. Two of the third three wrote the whole event again, as "Something else" (25 December)
  signdid: (id, b, el, ev) => { const r = rows.find(x => x.id === id); if (!r?.missed_on || again(ev)) return; const { on, e } = missedAt(r); if (!on || on > today()) return; step(r, { ...NOT_INVITED, invited_on: r.missed_on, ...e ? tiedTo(e) : { invited_to: r.missed_to }, ...NOT_MISSED, came_on: on, came_was: stands(r) }, `Marked that they came: ${first(r)}`, 'They came.'); },
  // from the front page, or from an event that is over: the sheet for several people, met there
  // A sheet that was begun at another place keeps its place, or those people would be filed under this one; and it says so. An empty one is for this one
  signwrite: t => { const f = { kind: 'many' }, v = draft(f), at = metOf(v), begun = v.rows.some(r => r.name.trim() || r.phone.trim() || (r.email || '').trim()); setForm(f); if (!begun || !at) keepAs(f, { ...v, met: t, other: '' }); else if (at !== t) told = `You began this list at another place: ${at}. Save it, then add the people from ${t}.`;
    arrive(() => { if (!find('.pls-many')) return false; if (told) focus('.pls-told'); else enter('#pls-name-0'); return true; }); },
  // from the front page to the very people it named: with My Plan not read yet, they are there a moment later
  signgo: () => {
    const { who } = waiting(), head = who && GROUPS.find(g => g[0] === groupOf(who))[1]; if (!head) return arrive(() => true);
    arrive(() => { const p = news(who) ? find(sel('signopen', who.id))?.closest('.pls-p') : find(`.pls-g[aria-label="${head}"] .pls-p`); if (!p) return false; const top = find('h1'), box = p.closest('.pl-list'); top.scrollIntoView({ block: 'start' }); if (box) box.scrollTop = 0; p.querySelector('.pls-name').focus({ preventScroll: true }); p.scrollIntoView({ block: 'nearest' }); return true; });      // Add a sign-up stays in sight above them, where there is room: two people looked for it everywhere
  },
  signgone: () => { seeGone = !seeGone; show(); focus(sel('signgone')); },
  signreturn: (id, b, el, ev) => { const r = rows.find(x => x.id === id); if (!r?.removed_at || again(ev)) return; save(r, { removed_at: null }); show(); focus(sel('signopen', id)); APP.tell(`${first(r)} is back on your list`); },
  signremove: () => { const f = form(), r = f?.id && rows.find(x => x.id === f.id); if (!r) return; done(f); onward(r, { removed_at: new Date().toISOString() }, `Removed ${first(r)}`, 'Removed.'); },
});
/** the keyboard's Next, in the form for a new person: to the next box, and after the last one to the yeses. It never saves, because the yeses come last */
function next(x) { const l = [...find('.pls-form').querySelectorAll('input, select')].filter(e => e.getClientRects().length); l[l.indexOf(x) + 1]?.focus(); }
const keep = ev => {
  const x = ev.target; if (x.dataset?.plan !== 'sign') return; const f = form(); if (!f) return;
  if (x.dataset.k === 'met' || x.dataset.k === 'to') { const o = x.closest('.pls-form')?.querySelector('.pls-else'); if (o) o.hidden = x.value !== '*'; }      // not find(): that sees only what is on the screen, and the box is hidden until now
  keepAs(f, read(f));
};
document.addEventListener('input', keep); document.addEventListener('change', keep);
document.addEventListener('keydown', ev => {
  const x = ev.target; if (ev.isComposing || !x.closest?.('.pls-form') || x.closest('.pls-many')) return;      // Escape does not throw away a whole sheet of rows
  if (ev.key === 'Escape') { ev.preventDefault(); APP.verbs.signcancel(); }
  else if (ev.key === 'Enter' && x.dataset?.plan === 'sign' && x.tagName === 'INPUT') { ev.preventDefault(); const f = form(); if (f?.kind === 'one' && !f.id) next(x); else APP.verbs.signsave(); }
});
