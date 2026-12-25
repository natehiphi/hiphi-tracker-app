// My Plan (R-443): the people a coordinator signs up at a talk or a table, the third choice beside List and Calendar. The practice copy only: plan-dates.js imports this file, and plan.js fetches
// that one for the practice copy alone, so the real tracker asks for none of it.
// One row a person: { id, name, phone: '+1808…' or '', email, zip, met, signed_on, ok_call, ok_text, welcomed_on, invited_on, invited_to, came_on, note, removed_at, created_at }. The days are
// Hawaiʻi's calendar as plain words ('YYYY-MM-DD' or ''). One phone number or email is one row, always: a second sign-up is put on the card that is there.
// Nothing here counts, totals or warns: it is a list of people to be good to, not a report card. Names and numbers are shown on this screen only; a message says a first name at most.
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as M from './m.js';
import * as time from './time.js';
import { signups, typed, mine, saveMine } from './keep.js';
const { esc, does } = K;
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('signups.css', import.meta.url).href }));

// ---------- what is known ----------
// page: what plan-dates.js tells us. show(), titles(month): what is picked in that month and in the open one, coming(from): the person's own dated actions from that day on
let page = null, rows = [], coming = [], err = null, many = {}, dup = null, gen = 0, savedAt = 0;      // err: what is wrong in the form, { field, text }. many: the same for each row of the sheet. gen: goes up at each save, so that an emptied form is written anew
export const setup = x => { page = x; };
const today = () => time.ymd(time.now());
export const load = async () => { rows = await signups.read(today()); coming = await page.coming(today()); };
export const settle = () => { err = dup = null; many = {}; };

// ---------- words ----------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** "Sat, April 11" */
const day = d => { if (!d) return ''; const [y, m, n] = d.split('-').map(Number); return `${DAYS[new Date(Date.UTC(y, m - 1, n)).getUTCDay()]}, ${MONTHS[m - 1]} ${n}`; };
const first = r => String(r.name).trim().split(/\s+/)[0], both = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
/** ten digits, however they were typed, with or without the 1 in front. '' for nothing typed, null for something that is not a number */
const phoneOf = s => { if (!String(s).trim()) return ''; let d = String(s).replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? `+1${d}` : null; };
const shownPhone = p => p ? p.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3') : '';

// ---------- which form ----------
// One is open at a time: a new person ('one' with no id), a card being corrected ('one' with its id), the paper sheet ('many'), or "To what?" ('invite'). Which one, and what is typed in it,
// are kept through a redraw and a reload, until it is saved or cancelled.
const form = () => mine().signForm || null, setForm = f => { if (f) mine().signForm = f; else delete mine().signForm; settle(); saveMine(); };
const key = f => f.kind === 'many' ? 'signup:many' : f.kind === 'invite' ? `signup:invite:${f.id}` : `signup:${f.id || 'new'}`;
const kept = f => { try { return JSON.parse(typed(key(f)) || 'null'); } catch { return null; } };
const keepAs = (f, v) => typed(key(f), JSON.stringify(v));
const STEPS = [['welcomed_on', 'Welcomed'], ['invited_on', 'Invited'], ['came_on', 'Came']];
const blankRow = () => ({ name: '', phone: '', zip: '', call: false, text: false }), sheetRows = n => Array.from({ length: n }, blankRow);
// where you met: what is picked for the month it is, whichever month the page has open, then for the open one
const titles = () => [...new Set(page.titles(`${today().slice(0, 7)}-01`))];
/** the "where you met" choice and its own words, for what is kept on a card */
const metAs = met => !met ? { met: titles().length ? '' : '*', other: '' } : titles().includes(met) ? { met, other: '' } : { met: '*', other: met };
const metOf = v => (v.met === '*' ? v.other : v.met).trim().slice(0, 120);
const draft = f => {
  if (f.kind === 'many') return { ...metAs(''), rows: sheetRows(5), ...kept(f) };
  if (f.kind === 'invite') return { to: coming.length ? '0' : '*', other: '', ...kept(f) };
  const r = f.id && rows.find(x => x.id === f.id);
  return { name: '', phone: '', email: '', zip: '', call: false, text: false, note: '', welcomed_on: '', invited_on: '', invited_to: '', came_on: '', ...metAs(''),
    ...r ? { name: r.name, phone: shownPhone(r.phone), email: r.email, zip: r.zip, call: r.ok_call, text: r.ok_text, note: r.note, welcomed_on: r.welcomed_on, invited_on: r.invited_on, invited_to: r.invited_to, came_on: r.came_on, ...metAs(r.met) } : {}, ...kept(f) };
};

// ---------- the forms ----------
const bad = k => err?.field === k ? ` aria-invalid="true" aria-describedby="pls-err"` : '', wrong = k => err?.field === k ? `<p class="pld-err" id="pls-err" role="alert">${esc(err.text)}</p>` : '';
const input = (k, type, label, v, more = '', cls = `pls-${k}`) => `<div class="pld-f ${cls}"><label for="pls-${k}">${label}</label><input id="pls-${k}" type="${type}" value="${esc(v)}" ${more} data-plan="sign" data-k="${k}" data-draft="pls:${k}"${bad(k)}>${wrong(k)}</div>`;
const tick = (k, label, v, i) => `<label class="pls-tick"><input type="checkbox" data-plan="sign" data-k="${k}"${i === undefined ? '' : ` data-i="${i}"`} data-draft="pls:${k}:${i ?? ''}"${v ? ' checked' : ''}><span>${label}</span></label>`;
const select = (k, label, v, options, cls = '') => `<div class="pld-f ${cls}"><label for="pls-${k}">${label}</label><select id="pls-${k}" data-plan="sign" data-k="${k}" data-draft="pls:${k}"${bad(k)}>${options.map(([o, t]) => `<option value="${esc(o)}"${o === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>${wrong(k)}</div>`;
/** the box for words of their own, under a choice that has "Something else" */
const own = (label, v, shown, cls = '') => `<div class="pld-f pls-else ${cls}"${shown ? '' : ' hidden'}><label for="pls-other">${label}</label><input id="pls-other" type="text" maxlength="120" autocomplete="off" enterkeyhint="done" value="${esc(v)}" data-plan="sign" data-k="other" data-draft="pls:other"${bad('other')}>${wrong('other')}</div>`;
const metFields = v => { const l = titles(); if (v.met && v.met !== '*' && !l.includes(v.met)) l.push(v.met);
  if (!l.length) return own('Where you met', v.other, true);
  return `${select('met', 'Where you met', v.met, [['', 'Choose (optional)'], ...l.map(t => [t, t]), ['*', 'Somewhere else']])}${own('Where was it?', v.other, v.met === '*')}`; };
const quiet = '<p class="pls-quiet">Practice copy: use made-up names. Adults only, 18 and over.</p>';
const open = (label, cls = '') => `<div class="pld-form pls-form ${cls}" data-gen="${gen}" role="group" aria-label="${esc(label)}">`;
const saveCancel = `<div class="pld-acts"><button type="button" class="btn main small" ${does('signsave')}>Save</button><button type="button" class="link" ${does('signcancel')}>Cancel</button></div>`;
function oneForm(f) {
  const v = draft(f), r = f.id && rows.find(x => x.id === f.id), d = dup && rows.find(x => x.id === dup);
  const days = !r ? '' : STEPS.filter(([k]) => r[k]).map(([k, t]) => `<div class="pld-f pls-day"><label for="pls-${k}">${t}</label><div><input id="pls-${k}" type="date" value="${esc(v[k])}" data-plan="sign" data-k="${k}" data-draft="pls:${k}"><button type="button" class="link" ${does('signclear', k)} aria-label="${esc(`Clear the day: ${t.toLowerCase()}`)}">Clear</button></div></div>`).join('') + (r.invited_on ? input('invited_to', 'text', 'Invited to', v.invited_to, 'maxlength="200" autocomplete="off" enterkeyhint="done"', 'pls-wide') : '');
  return `${open(r ? `Change ${r.name}` : 'Add a sign-up')}${input('name', 'text', 'Name', v.name, 'maxlength="80" autocomplete="off" autocapitalize="words" enterkeyhint="done"', 'pls-wide')}${input('phone', 'tel', 'Phone', v.phone, 'inputmode="tel" maxlength="30" autocomplete="off" enterkeyhint="done"')}${input('zip', 'text', 'ZIP', v.zip, 'inputmode="numeric" maxlength="10" autocomplete="off" enterkeyhint="done"')}${input('email', 'email', 'Email <span>(optional)</span>', v.email, 'inputmode="email" maxlength="120" autocomplete="off" autocapitalize="off" enterkeyhint="done"', 'pls-email')}${metFields(v)}<fieldset class="pls-yes pls-wide"><legend>They said yes to</legend>${tick('call', 'Calls', v.call)}${tick('text', 'Texts', v.text)}</fieldset>${r ? input('note', 'text', 'Note <span>(optional)</span>', v.note, 'maxlength="200" autocomplete="off" enterkeyhint="done"', 'pls-wide') : ''}${days}${quiet}${d ? `<div class="pls-dup pls-wide" role="alert"><b>You already have ${esc(first(d))}. Update that card?</b><div class="pld-acts"><button type="button" class="btn main small" ${does('signupdate')}>Update</button><button type="button" class="link" ${does('signback')}>Go back</button></div></div></div>` : `<div class="pld-acts"><button type="button" class="btn main small" ${does('signsave')}>Save</button>${r ? '' : `<button type="button" class="btn second small" ${does('signsave', 'more')}>Save and add another</button>`}<button type="button" class="link" ${does('signcancel')}>Cancel</button>${r ? `<button type="button" class="link pld-remove" ${does('signremove')}>Remove</button>` : ''}</div></div>`}`;
}
function manyForm(f) {
  const v = draft(f), cell = (i, k, type, label, val, more) => `<div class="pld-f pls-c-${k}"><label for="pls-${k}-${i}">${label}</label><input id="pls-${k}-${i}" type="${type}" value="${esc(val)}" ${more} autocomplete="off" data-plan="sign" data-k="${k}" data-i="${i}" data-draft="pls:${k}:${i}"${many[i]?.field === k ? ` aria-invalid="true" aria-describedby="pls-err-${i}"` : ''}></div>`;
  return `${open('Add several', 'pls-many')}${metFields(v)}${v.rows.map((r, i) => `<div class="pls-row" role="group" aria-label="Person ${i + 1}">${cell(i, 'name', 'text', 'Name', r.name, 'maxlength="80" autocapitalize="words"')}${cell(i, 'phone', 'tel', 'Phone', r.phone, 'inputmode="tel" maxlength="30"')}${cell(i, 'zip', 'text', 'ZIP', r.zip, 'inputmode="numeric" maxlength="10"')}${tick('call', 'Calls', r.call, i)}${tick('text', 'Texts', r.text, i)}${many[i] ? `<p class="pld-err" id="pls-err-${i}" role="alert">${esc(many[i].text)}</p>` : ''}</div>`).join('')}<div class="pls-wide"><button type="button" class="link" ${does('signrows')}>Add more rows</button></div>${err ? `<p class="pld-err pls-wide" role="alert">${esc(err.text)}</p>` : ''}${quiet}${saveCancel}</div>`;
}
/** what a dated action is called when somebody was invited to it */
const asked = d => `${d.title}, ${day(d.on)}`;
function inviteForm(f, r) {
  const v = draft(f);
  return `${open(`Invite ${r.name}`, 'pls-invite')}${select('to', 'To what?', v.to, [...coming.map((d, i) => [String(i), asked(d)]), ['*', 'Something else']], 'pls-wide')}${own('What is it?', v.other, v.to === '*', 'pls-wide')}${saveCancel}</div>`;
}

// ---------- the list ----------
// Each person stands under what comes next for them.
const GROUPS = [['new', 'Welcome these first', 'welcomed_on', 'I welcomed them'], ['next', 'Invite next', 'invited_on', 'I invited them'], ['see', 'See if they came', 'came_on', 'They came'], ['came', 'Came']];
const groupOf = r => r.came_on ? 'came' : r.invited_on ? 'see' : r.welcomed_on ? 'next' : 'new';
const live = () => rows.filter(r => !r.removed_at).sort((a, b) => b.signed_on.localeCompare(a.signed_on) || String(b.created_at).localeCompare(String(a.created_at)));
/** a card. A form that is about this person opens under their name, which turns dark, as the open date does in the calendar */
function card(r, [, , field, step]) {
  const f = form(), editing = f?.kind === 'one' && f.id === r.id, asking = f?.kind === 'invite' && f.id === r.id;
  const reach = [r.ok_call && r.phone ? `<a class="btn second small" href="tel:${r.phone}" aria-label="${esc(`Call ${r.name}`)}">Call</a>` : '', r.ok_text && r.phone ? `<a class="btn second small" href="sms:${r.phone}" aria-label="${esc(`Text ${r.name}`)}">Text</a>` : ''].join('');
  return `<li class="pls-p"><button type="button" class="pls-name${editing || asking ? ' at' : ''}" ${does('signopen', r.id)} aria-expanded="${editing}" aria-label="${esc(`Change: ${r.name}`)}">${esc(r.name)}</button><span class="pls-met">${esc([r.met, day(r.signed_on)].filter(Boolean).join(', '))}</span>${r.invited_to && !r.came_on ? `<span class="pls-met">Invited to ${esc(r.invited_to)}</span>` : ''}${editing ? oneForm(f) : `<div class="pls-acts">${step && !asking ? `<button type="button" class="btn main small" ${does('signstep', r.id, field)} aria-label="${esc(`${step}: ${r.name}`)}">${step}</button>` : ''}${reach}${!r.ok_call && !r.ok_text ? '<span class="pls-no">No calls or texts</span>' : ''}</div>`}${asking ? inviteForm(f, r) : ''}</li>`;
}
export function screen(must) {
  const f = form(), l = live(), adding = f?.kind === 'one' && !f.id, sheet = f?.kind === 'many';
  const groups = GROUPS.map(g => { const here = l.filter(r => groupOf(r) === g[0]); return here.length ? `<section class="pls-g" aria-label="${g[1]}"><h2>${g[1]}</h2><ul>${here.map(r => card(r, g)).join('')}</ul></section>` : ''; }).join('');
  return `<h1 class="d" tabindex="-1">Your sign-ups</h1><p class="pl-lead">Everyone you have met, in any month.</p><div class="pl-list pld-cal pls"><div class="pls-top"><button type="button" class="btn main" ${does('signadd')} aria-expanded="${adding}">Add a sign-up</button><button type="button" class="btn second" ${does('signmany')} aria-expanded="${sheet}">Add several</button></div>${adding ? oneForm(f) : sheet ? manyForm(f) : ''}${groups || '<p class="pld-none">Nobody yet. Add the first person you meet.</p>'}${must}</div>`;
}

// ---------- saving ----------
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
const save = async (r, change) => { Object.assign(r, change); try { await signups.save({ ...r }, change); } catch (x) { APP.trouble(x); } };
const sameEmail = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
/** who has this number or this email already: somebody on the list before somebody removed, the number before the email */
const match = (phone, email, but) => { const l = rows.filter(r => r.id !== but).sort((a, b) => !!a.removed_at - !!b.removed_at); return l.find(r => phone && r.phone === phone) || l.find(r => sameEmail(r.email, email)); };
const fresh = () => ({ signed_on: today(), welcomed_on: '', invited_on: '', invited_to: '', came_on: '', note: '', removed_at: null });
const person = v => ({ name: v.name.trim().slice(0, 80), phone: phoneOf(v.phone) || '', email: (v.email || '').trim().slice(0, 120), zip: v.zip.trim().slice(0, 10), met: v.met, ok_call: !!v.call, ok_text: !!v.text });
const make = p => { const r = { id: uuid(), created_at: new Date().toISOString() }; rows.push(r); save(r, { ...fresh(), ...p }); return r; };
/** a second sign-up, put on the card that is there. What is new is added and nothing that was there is emptied: a yes is only taken back on the card itself. keep: the card's own name stays. A card
 *  that was removed starts again, on the same row. A number or email that is on a third card is left where it is. */
function merge(r, p, keep) {
  const free = (k, v) => v && !rows.some(x => x !== r && (k === 'phone' ? x.phone === v : sameEmail(x.email, v))), phone = free('phone', p.phone) ? p.phone : '', email = free('email', p.email) ? p.email : '';
  if (r.removed_at) save(r, { ...fresh(), ...p, phone: phone || r.phone, email: email || r.email });
  else save(r, { name: keep ? r.name : p.name, phone: phone || r.phone, email: email || r.email, zip: p.zip || r.zip, met: p.met || r.met, ok_call: r.ok_call || p.ok_call, ok_text: r.ok_text || p.ok_text });
  return r;
}
const wrongWith = v => {
  if (!v.name.trim()) return { field: 'name', text: 'Add their name.' };
  if (phoneOf(v.phone) === null) return { field: 'phone', text: 'A phone number needs ten digits.' };
  const email = (v.email || '').trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { field: 'email', text: 'Check the email address.' };
  if (!phoneOf(v.phone) && !email) return { field: 'phone', text: 'Add a phone number or an email.' };
  return null;
};

// ---------- what a press does ----------
const find = s => [...document.querySelectorAll(`#v-plan ${s}`)].find(x => x.getClientRects().length), sel = (verb, a) => `[data-do="${verb}"]${a ? `[data-a="${a}"]` : ''}`;
const focus = (...list) => { const el = list.map(find).find(Boolean) || find('h1'); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); } };
/** a form that has just opened: in sight, and the keyboard in the box that is wanted */
const enter = s => { const el = find('.pls-form'); if (!el) return; const whom = el.closest('.pls-p') || el, box = el.closest('.pl-list'); whom.scrollIntoView({ block: el !== whom || whom.offsetHeight > (box?.clientHeight || innerHeight) ? 'start' : 'nearest' }); el.querySelector(s)?.focus({ preventScroll: true }); };
const show = () => page.show();
/** what stands in the form now, as it is kept */
function read(f) {
  const v = draft(f), el = find('.pls-form'); if (!el) return v;
  el.querySelectorAll('[data-k]').forEach(x => { const at = x.dataset.i === undefined ? v : v.rows[x.dataset.i]; if (at) at[x.dataset.k] = x.type === 'checkbox' ? x.checked : x.value; });
  return v;
}
function fail(f, v, e) { keepAs(f, v); err = e; dup = null; show(); const x = find(`#pls-${e.field}`); x?.focus(); x?.scrollIntoView({ block: 'nearest' }); }
/** the form is done with: what was typed is let go */
const done = f => { typed(key(f), ''); setForm(null); gen++; savedAt = performance.now(); };
/** one person, new or corrected. more: stay for the next one. update: they said yes to putting it on the card that is there */
function saveOne(f, more, update) {
  const v = read(f), r = f.id && rows.find(x => x.id === f.id);
  // the second press of a double press on "Save and add another" lands on an empty form: it asks for nothing
  if (more && !v.name.trim() && !v.phone.trim() && !v.email.trim() && performance.now() - savedAt < 800) return;
  const e = wrongWith(v); if (e) return fail(f, v, e);
  const p = person({ ...v, met: metOf(v) }), other = match(p.phone, p.email, f.id);
  let who = r, say;
  if (r) {
    const same = other && p.phone && other.phone === p.phone ? 'phone' : 'email';
    if (other && !other.removed_at) return fail(f, v, { field: same, text: `${first(other)} already has this ${same === 'phone' ? 'phone number' : 'email'}.` });
    if (other) save(other, { ...same === 'phone' ? { phone: '' } : {}, ...sameEmail(other.email, p.email) ? { email: '' } : {} });      // a removed card gives it up
    const days = Object.fromEntries(STEPS.filter(([k]) => r[k]).map(([k]) => [k, v[k] || '']));
    save(r, { ...p, ...days, note: v.note.trim().slice(0, 200), invited_to: days.invited_on === '' ? '' : v.invited_to.trim().slice(0, 200) }); say = `Saved: ${first(r)}`;
  } else if (other && !other.removed_at) {
    if (!update) { keepAs(f, v); err = null; dup = other.id; show(); focus(sel('signupdate')); return; }
    who = merge(other, p, false); say = `Updated ${first(who)}`;
  } else { who = other ? merge(other, p, false) : make(p); say = `Saved: ${first(who)}`; }
  done(f);
  if (more) { const next = { kind: 'one', id: null }; keepAs(next, { met: v.met, other: v.other }); setForm(next); show(); enter('#pls-name'); }
  else { show(); focus(sel('signopen', who.id)); }
  APP.tell(say);
}
/** the paper sheet: every complete row goes in, a half-typed one stays with its words and says what it needs, an empty one is nothing. What went in leaves the sheet, so no row is saved twice */
function saveMany(f) {
  const v = read(f), left = [], errs = {}, merged = new Set(); let went = 0;
  for (const row of v.rows) {
    if (!row.name.trim() && !row.phone.trim() && !row.zip.trim() && !row.call && !row.text) continue;
    const e = !row.name.trim() ? { field: 'name', text: 'Add their name.' } : !row.phone.trim() ? { field: 'phone', text: 'Add a phone number.' } : phoneOf(row.phone) === null ? { field: 'phone', text: 'A phone number needs ten digits.' } : null;
    if (e) { errs[left.length] = e; left.push(row); continue; }
    const p = person({ ...row, met: metOf(v) }), other = match(p.phone, '');
    if (other) { if (!other.removed_at) merged.add(first(other)); merge(other, p, true); } else make(p);
    went++;
  }
  if (!went && !left.length) { keepAs(f, v); err = { text: 'Type a name and a phone number first.' }; many = {}; show(); return focus('#pls-name-0'); }
  const same = merged.size ? ` ${both([...merged])} ${merged.size > 1 ? 'were' : 'was'} already on your list${merged.size > 1 ? ': still one card each' : ': still one card'}.` : '';
  if (!left.length) { done(f); show(); focus(sel('signmany')); return APP.tell(`Saved to your sign-ups.${same}`); }
  keepAs(f, { met: v.met, other: v.other, rows: [...left, ...sheetRows(Math.max(0, 5 - left.length))] }); gen++; err = null; many = errs; show();
  const i = Object.keys(errs)[0]; focus(`#pls-${errs[i].field}-${i}`);
  if (went) APP.tell(`Saved the finished rows.${same}`);
}
/** a change that can be taken back, with the page's usual message */
function undoable(r, change, say, after) {
  const was = Object.fromEntries(Object.keys(change).map(k => [k, r[k]])); save(r, change);
  const e = M.commit({ kind: 'plan', say, on: `signup:${r.id}`, back: async () => { await save(r, was); setTimeout(() => focus(sel('signopen', r.id)), 30); } });
  APP.undoLine(e); APP.say(APP.phone.matches ? say : `${say}. To undo, press ${/Mac/.test(navigator.platform) ? 'Command' : 'Control'} Z`); show(); after();
}
/** a step taken: words half typed on this card about the steps are older than the step, and are let go */
function step(r, change, say) {
  const f = { kind: 'one', id: r.id }, v = kept(f); if (v) { [...STEPS.map(s => s[0]), 'invited_to'].forEach(k => delete v[k]); keepAs(f, v); }
  undoable(r, change, say, () => focus(sel('signopen', r.id)));
}
const again = ev => ev?.detail > 1;      // the second press of a double press belongs to the first, whatever has come to stand there
Object.assign(APP.verbs, {
  signadd: () => { setForm({ kind: 'one', id: null }); show(); enter('#pls-name'); },
  signmany: () => { setForm({ kind: 'many' }); show(); enter('#pls-name-0'); },
  signopen: (id, b, el, ev) => { const f = form(); if (again(ev)) return; if (f?.kind === 'one' && f.id === id) return APP.verbs.signcancel(); setForm({ kind: 'one', id }); show(); enter('#pls-name'); },
  signsave: (more, b, el, ev) => {
    const f = form(); if (!f || again(ev) || !find('.pls-form')) return;
    if (f.kind === 'many') return saveMany(f);
    if (f.kind === 'one') return saveOne(f, !!more, false);
    const r = rows.find(x => x.id === f.id), v = read(f), d = coming[v.to], to = v.to === '*' || !d ? v.other.trim().slice(0, 120) : asked(d);
    if (!to) return fail(f, { ...v, to: '*' }, { field: 'other', text: 'Say what you invited them to.' });
    done(f); step(r, { invited_on: today(), invited_to: to }, `Invited ${first(r)}`);
  },
  signupdate: (a, b, el, ev) => { const f = form(); if (f && !again(ev)) saveOne(f, false, true); },
  signback: () => { dup = null; show(); find('#pls-name')?.focus(); },
  signcancel: () => { const f = form(); if (!f) return; typed(key(f), ''); setForm(null); gen++; show(); focus(f.kind === 'many' ? sel('signmany') : !f.id ? sel('signadd') : sel('signopen', f.id)); },
  signrows: () => { const f = form(); if (f?.kind !== 'many') return; const v = read(f), n = v.rows.length; v.rows.push(...sheetRows(5)); keepAs(f, v); show(); focus(`#pls-name-${n}`); },
  signclear: k => { const f = form(), x = find(`#pls-${k}`); if (!f || !x) return; x.value = ''; keepAs(f, read(f)); x.focus(); },
  signstep: async (id, field, el, ev) => {
    const r = rows.find(x => x.id === id); if (!r || again(ev)) return;
    if (field !== 'invited_on') return step(r, { [field]: today() }, `${field === 'came_on' ? 'Marked that they came:' : 'Welcomed'} ${first(r)}`);
    try { coming = await page.coming(today()); } catch (x) { return APP.trouble(x); }
    setForm({ kind: 'invite', id }); show(); enter('#pls-to');
  },
  signremove: () => { const f = form(), r = f?.id && rows.find(x => x.id === f.id); if (!r) return; done(f); undoable(r, { removed_at: new Date().toISOString() }, `Removed ${first(r)}`, () => focus(sel('signadd'))); },
});
const keep = ev => {
  const x = ev.target; if (x.dataset?.plan !== 'sign') return; const f = form(); if (!f) return;
  if (x.dataset.k === 'met' || x.dataset.k === 'to') { const o = find('.pls-else'); if (o) o.hidden = x.value !== '*'; }
  keepAs(f, read(f));
};
document.addEventListener('input', keep); document.addEventListener('change', keep);
document.addEventListener('keydown', ev => {
  const x = ev.target; if (ev.isComposing || !x.closest?.('.pls-form') || x.closest('.pls-many')) return;      // Escape does not throw away a whole sheet of rows
  if (ev.key === 'Escape') { ev.preventDefault(); APP.verbs.signcancel(); }
  else if (ev.key === 'Enter' && x.dataset?.plan === 'sign' && x.tagName === 'INPUT') { ev.preventDefault(); APP.verbs.signsave(); }
});
