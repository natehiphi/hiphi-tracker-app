// Next Up 2, Setup: personal data (R-451). Forgetting a person who asks for it, and how long things are kept. The database does both (forget_person, retention_*, migration 159); the periods are fixed there and
// only shown here. "Turn off a shared list" of v6 is for the public page and is not here (R-449).
import * as M from './m.js';
import * as U from './ui.js';
import * as S2 from './setup_parts.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { ask, forgetAll } from './fetched.js';
import { S, DB, DEMO } from '../staff6/data.js';
import { clean } from './supporters.js';
const { esc, does } = K, { stop, few, cap, button } = S2, count = (...x) => cap(few(...x));
const small = (say, ...press) => button(say, press), acts = (...l) => `<div class="s2-acts">${l.join('')}</div>`, note = t => `<p class="s2-under">${esc(t)}</p>`;

// The database answers a refusal with the row it is about, and the frame writes what it is told to the console: only the words and the code go on (supporters.js).
const saying = async p => { try { return await S2.saying(p); } catch (e) { throw clean(e); } };

// ---------- forget a person ----------
// Whose address it is stands nowhere but in this page's memory: in no draft, in no address, in no line of the log. It is let go as soon as they are forgotten, or the page is closed.
let who = { email: '', phone: '' }, found = null, done = '';
const digits = p => String(p || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''), whom = () => [who.email, who.phone].filter(Boolean).join(' and ');
const TEAM = 'That is somebody of the team. Turn their account off under Team accounts instead.', WHY = { nothing: 'Write their email, their mobile number, or both.', phone: 'That is not a mobile number we can use. It has 10 digits, like (808) 555-0123.', email: 'That does not look like an email address.', team: TEAM };
/** what we can see of them here: supporters' records. Accounts, numbers and kept emails nobody may read, so the database counts those as it goes */
async function look() {
  const email = who.email.toLowerCase(), tel = digits(who.phone); if (!email && !tel) stop(WHY.nothing); if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) stop(WHY.email); if (tel && !/^[2-9]\d{2}[2-9]\d{6}$/.test(tel) || who.phone && !tel) stop(WHY.phone);
  if (email && (S.advocates || []).some(a => String(a.email || '').toLowerCase() === email)) stop(TEAM);
  if (!DEMO) { S.peopleLoaded = false; await saying(DB.loadPeople()); if (!S.peopleLoaded) stop('The list of supporters is still being read. Try again in a moment.'); }
  const l = (S.people || []).filter(p => email && String(p.email || '').toLowerCase() === email || tel && digits(p.phone) === tel), ids = new Set(l.map(p => p.id));
  // The database empties a record by its email: one that only has this number stays, unless their account has it too.
  found = { l, byPhone: l.filter(p => String(p.email || '').toLowerCase() !== email).length, tasks: (S.followups || []).filter(f => ids.has(f.person_id)).length }; return { quiet: true, on: 'forget-look' };
}
const field = (k, name, type, hint) => `<div class="u-field"><label class="u-label" for="data-${k}">${name}</label><input type="${type}" id="data-${k}" data-forget="${k}" value="${esc(who[k])}" autocomplete="off" autocapitalize="off" spellcheck="false"${hint ? ` placeholder="${hint}"` : ''}></div>`;
U.panel('setup-forget', () => done ? { title: 'They are forgotten', html: `<p>${esc(done)}</p>${note('Now write back to them and say so. We promise an answer within 10 business days.')}${acts(small('Forget somebody else', 'data-another'))}` }
  : { title: 'Forget a person', sub: 'For somebody who asks us to delete what we have about them.', html: `<div class="u-form">${field('email', 'Their email', 'email')}${field('phone', 'Their mobile number', 'tel')}${note('One of the two is enough.')}<button type="button" class="btn main u-send" ${does('data-look')}><span>See what goes</span>${K.line('next', 28)}</button></div>`,
    after: el => { el.querySelectorAll('[data-forget]').forEach(i => { i.oninput = () => { who[i.dataset.forget] = i.value.trim(); }; i.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); APP.verbs['data-look'](); } }; }); } });
APP.verbs['data-look'] = async () => { if (await APP.change(look, { stay: true })) APP.leaf('setup-forget-yes'); };
APP.verbs['data-another'] = () => { done = ''; APP.redraw(); };
const said = r => { const t = r.trail || {}, mails = (t.emails_unsent || 0) + (t.emails_sent_erased || 0), l = [r.accounts_deleted ? `${few(r.accounts_deleted, 'account')} deleted` : '', r.numbers_stopped ? `${few(r.numbers_stopped, 'number')} stopped` : '', r.supporter_records ? `${few(r.supporter_records, 'supporter record')} emptied` : '', mails ? `${few(mails, 'email')} erased` : '', t.opens_clicks_erased ? `${few(t.opens_clicks_erased, 'record of an opened email', 'records of opened emails')} erased` : ''].filter(Boolean); return l.length ? M.list(l) : 'We had nothing about them'; };
async function forget() {
  const r = await saying(DB.forgetPerson(who.email, who.phone)); if (!r?.ok) stop(WHY[r?.why] || 'It could not be done. Nothing was removed.');
  const say = said(r), ids = new Set((found?.l || []).filter(p => String(p.email || '').toLowerCase() === who.email.toLowerCase()).map(p => p.id)); if (!DEMO) { S.peopleLoaded = false; S.people = (S.people || []).filter(p => !ids.has(p.id)); S.followups = (S.followups || []).filter(f => !ids.has(f.person_id)); }
  done = `${cap(say)}.${DEMO ? ' This is the practice copy: these numbers are made up, and nothing was changed.' : ''}`; who = { email: '', phone: '' }; found = null; return { on: 'forget', say: 'They are forgotten', back: null };
}
S2.step('setup-forget-yes', () => { if (!found) return null; const n = found.l.length, names = found.l.map(p => p.name).filter(Boolean);
  return { title: `Forget ${names.length === 1 ? names[0] : 'this person'}?`, sub: whom(), says: n ? `${n === 1 ? 'We have one record' : `We have ${n} records`} of them as a supporter${names.length ? `: ${M.list(names)}` : ''}.` : 'They are not among our supporters. An account, a number or emails of theirs may still be there.',
    moves: [['Their supporter record', 'Emptied. Only “do not contact” stays, so that no list brings them back'], ['Follow-ups and notes', found.tasks ? `${count(found.tasks, 'open follow-up')} and every note deleted` : 'Deleted, if there are any'], ['Their account and lists', 'Deleted, with all that is saved in it'], ['Texts', 'Their number gets none any more'], ['Emails we sent them', 'Erased, and which ones they opened']],
    html: found.byPhone && !who.email ? note('A supporter record is found by its email. With the number alone it may stay: ask them for their email too.') : '', note: 'There is no Undo. How many accounts, numbers and emails it was is said afterwards: nobody can look at them before.', send: `Forget ${names.length === 1 ? names[0] : whom()}`, save: forget }; });

// ---------- how long things are kept ----------
const kept = () => ask('setup:kept', () => DB.retentionStatus()), kinds = r => r.kinds || [], sum = (r, k) => kinds(r).reduce((n, x) => n + (+x[k] || 0), 0);
// The database's own names for two of them are for whoever built it (159).
const LABEL = { unconfirmed_numbers: 'Phone numbers never confirmed', stopped_numbers: 'Phone numbers that asked us to stop' }, label = x => LABEL[x.kind] || String(x.label).replace(/'/g, '’');
/** what the clean-up would take in its next night: numbers nobody confirmed wait until texts really go out (159) */
const tonight = r => kinds(r).filter(x => +x.due > 0 && (x.kind !== 'unconfirmed_numbers' || r.texts_live)), when = x => `${x.period}${+x.due ? `. ${few(+x.due, 'record is', 'records are')} past it` : ''}${+x.soon ? `${+x.due ? ', ' : '. '}${x.soon} more within 30 days` : ''}`;
const keepSay = r => `The nightly clean-up is ${r.on ? 'on' : 'off'}`, again = e => { forgetAll('setup:kept'); return e; };
U.panel('setup-keep', () => { const r = kept(); if (r === null) return { title: 'How long things are kept', html: note('Reading it.') }; if (!r) return { title: 'How long things are kept', html: note('It could not be read just now. Close this and try again in a moment.') };
  return { title: 'How long things are kept', sub: `${keepSay(r)}. ${r.on ? 'Each night it deletes what is past its time.' : 'What is past its time is counted, and stays.'}`, html: `${S2.facts(kinds(r).map(x => [label(x), when(x)]))}${note(`${r.last_run ? `Last counted ${M.when(M.toT(r.last_run))}. ` : ''}The times are fixed and cannot be changed here.${r.texts_live ? '' : ' Phone numbers nobody confirmed stay until we really send texts.'}`)}${acts(small('Count again', 'data-count'), r.on ? small('Turn the clean-up off', 'data-clean') : small('Turn the clean-up on', 'leaf', 'setup-clean'))}` }; });
const cleanUp = async (on, say) => { await saying(DB.retentionSet(on)); return again({ on: 'retention', say, back: async () => { await DB.retentionSet(!on); again(); } }); };
APP.saves('data-clean'); APP.verbs['data-clean'] = async () => { if (await APP.change(() => cleanUp(false, 'The nightly clean-up is off'), { stay: true })) APP.redraw(); };
APP.verbs['data-count'] = async () => { if (await APP.change(async () => { await saying(DB.retentionCount()); return again({ on: 'count', say: 'Counted again. Nothing was deleted', back: null }); }, { stay: true })) APP.redraw(); };
S2.step('setup-clean', () => { const r = kept(); if (!r) return null; const l = tonight(r), n = l.reduce((t, x) => t + +x.due, 0);
  return { title: 'Turn the clean-up on?', says: n ? `${count(n, 'record')} would be deleted tonight.` : `Nothing would be deleted tonight.${sum(r, 'due') ? ' Phone numbers nobody confirmed stay until we really send texts.' : ''}`, moves: l.map(x => [label(x), few(+x.due, 'record')]), note: 'From then on, each night deletes what is past its time. What is deleted does not come back; the clean-up itself can be turned off again.', send: n ? `Turn it on: ${few(n, 'record')} deleted tonight` : 'Turn it on', save: () => cleanUp(true, 'The nightly clean-up is on') }; });

export const line = { key: 'data', name: 'Personal data', say: () => { const r = kept(); return r ? keepSay(r) : 'Forget a person, and how long things are kept'; },
  draw: () => { const r = kept(), n = r ? sum(r, 'due') : 0; return `<p class="u-sub">Forgetting a person who asks for it is done here.</p>${S2.rows([['Forget a person', 'Their record, account, texts and emails', ['leaf', 'setup-forget']], ['How long things are kept', r ? `${keepSay(r)}${n ? `. ${few(n, 'record is', 'records are')} past their time` : ''}` : r === null ? 'Reading it' : 'Could not be read just now', ['leaf', 'setup-keep']]])}`; } };
