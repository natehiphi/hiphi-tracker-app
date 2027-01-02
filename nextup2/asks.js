// Next Up 2: what comes after a chair was asked (R-451): no answer after some days, a no and what is still possible, two weeks' rest, no more pushing, and thanks once the hearing is posted.
// Three working days without an answer, two when the last day to ask is that near; a message left begins the days again. Nothing of it is stored: it is worked out from the day of the ask.
import * as M from './m.js';
import * as D from './data2.js';
import { S, DB } from '../staff6/data.js';
import { chairAskMail, chairAskOf } from '../staff6/model.js';
import * as time from './time.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
const { esc, does, line, out } = K, ME = () => S.me?.id, DAY = 864e5;

// ---------- a person's own answer to something the app suggests: done, not this one, or later (prefs.sugg, shared with Staff v6) ----------
const all = () => D.own('sugg') || {};
/** suggGone('sg:thx:...'): answered for good, or put off less than two weeks ago */
// Two weeks, unless the last day to ask comes sooner: then three working days, and never past that day. The key keeps the two weeks Staff v6 counts, so only its beginning is set back (round 1: a bill was to come back on the day it stopped).
const TWO = 14 * DAY, restOf = b => { const now = Date.now(), last = M.askDay(b.number) ?? b.gate?.t, t = ms => M.toT(new Date(ms).toISOString()); if (last == null || last === Infinity || t(now + TWO) < last) return { ms: now + TWO, t: t(now + TWO), two: true }; let ms = now, k = 0; while (k < 3) { ms += DAY; if (time.weekday(t(ms)) % 6 && !time.holidayOf(time.ymd(t(ms)))) k++; } while (ms > now + DAY && M.dayOf(t(ms)) >= M.dayOf(last)) ms -= DAY; return { ms, t: t(ms) }; };
/** the day an ask comes back when it is put off now */
export const restDay = b => restOf(b).t;
export const suggGone = k => { const s = all()[k]; return !!s && (s.state !== 'later' || Date.now() - s.at < 14 * DAY); };
/** saved fresh over what is there now, only this one key; for APP.change */
export const sugg = (k, state, say, at) => D.setOwn('sugg', (o = {}) => ({ ...o, [k]: { state, at: at ?? Date.now() } }), say);
APP.verbs.sugg = (k, state) => APP.change(() => state === 'week' ? sugg(k, 'later', 'Back in one week', Date.now() - 7 * DAY) : sugg(k, state, state === 'done' ? 'Done, and gone from your suggestions' : state === 'later' ? 'Back in two weeks' : 'You will not see this one again'), { stay: true });

// ---------- mail: the address and the subject. The words are the person's own ----------
export const write = (to, about) => APP.phone.matches ? `mailto:${to.join(',')}?subject=${encodeURIComponent(about)}` : `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to.join(','))}&su=${encodeURIComponent(about)}`;
// The approved email once more, its subject beginning "Following up:" so that the office sees it is not a new request (staff6/model.js, chairAskMail).
const again = (b, l, vote) => { const own = M.askAgain(b, true); if (own?.href) return own.href; const m = chairAskMail(b.code, [b.raw], { dl: b.gate ? { label: b.gate.name, date: time.ymd(b.gate.t) } : null, heardAt: vote && b.heard ? time.ymd(b.heard.at) : null, followUp: true, ...(l.length === 1 ? { to: { who: l[0].name, email: l[0].email, legId: l[0].id } } : {}) }); if (!m) return write(mails(l), `Following up: ${bare(b)}`); const q = new URLSearchParams(m.href.split('?')[1]); return APP.phone.matches ? m.href : `${write([m.m.email], q.get('subject'))}&body=${encodeURIComponent(q.get('body'))}`; };
const mails = l => l.map(x => x.email).filter(Boolean), bare = b => b.raw.bill_number, link = (href, words, cls = 'main') => `<a class="btn ${cls}" href="${esc(href)}" target="_blank" rel="noopener">${esc(words)}${out(28)}<span class="sr">, opens your email</span></a>`;

// ---------- two weeks' rest for an ask, or no more pushing ----------
// v6 names the day of the deadline in this key (staff6/push.js), so the two apps know each other's.
const laterKey = b => `sg:chair:${b.raw.id}:${b.gate ? time.ymd(b.gate.t) : ''}`;
/** when an ask that was put off comes back, as a day; null when it is not put off */
export const askRests = b => { const s = all()[laterKey(b)]; return s && s.state === 'later' && Date.now() - s.at < 14 * DAY ? s.at + 14 * DAY : null; };
export const isMuted = b => !!S.mutes?.has(b.raw.id);
const linesOf = id => { const l = M.lineOfJob(id); return l.length ? l : [M.job(id)].filter(Boolean); };
APP.verbs['ask-later'] = id => { const l = linesOf(id), b = l[0].b, r = restOf(b), t = r.t; APP.change(async () => { const now = r.ms - TWO, e = await D.setOwn('sugg', (o = {}) => ({ ...o, ...Object.fromEntries(l.map(j => [laterKey(j.b), { state: 'later', at: now }])) }), `${b.number} comes back ${M.date(t)}`); return e && { ...e, notNow: true, job: id, bill: b.number }; }, { moment: 'notnow', job: id }); };
APP.verbs['ask-mute'] = n => { const b = M.bill(n); APP.change(async () => { await DB.mute(b.raw.id, true); return { on: `mute:${b.raw.id}`, bill: n, say: `${n}: no more asks and alerts for you, until it has a hearing`, back: () => DB.mute(b.raw.id, false) }; }, { stay: true }); };

// ---------- no answer, and after a no (issues-34) ----------
const codeOf = (b, id) => b.at.find(c => String(M.committee(c)?.chairId) === String(id)) || b.at[0], who = l => M.list(l.map(x => { const r = (S.legislators || []).find(y => String(y.id) === String(x.id)), last = String(r?.sort_name || '').split(',')[0]; return last ? `${x.name.split(' ')[0]} ${last}` : x.name; })), key = (b, what) => `nu:${what}:${b.raw.id}:${b.code || b.at[0]}`;
const twinAhead = b => (b.twins || []).map(x => x.bill && M.bill(typeof x.bill === 'string' ? x.bill : x.bill.number)).find(t => t && t.stage !== 'stopped' && M.hearingsOf(t.number).length);
const quiet = (id, n, extra = '') => `<div class="soft"><button type="button" class="nx-else" ${does('sugg-rest', id, n)}>Ask me again ${esc(M.date(restDay(M.bill(n))))}</button>${extra}</div>`;
APP.verbs['sugg-rest'] = (k, n) => { const r = restOf(M.bill(n)); APP.change(() => sugg(k, 'later', `Back on ${M.date(r.t)}`, r.ms - TWO), { stay: true }); };
const worked = from => { let n = 0; for (let d = M.dayOf(from) + 1; d <= 0; d++) { const t = time.T(d, 12); if (time.weekday(t) % 6 && !time.holidayOf(time.ymd(t))) n++; } return n; };
// Who to reach, beside it: the phone is often the quicker way after a silence.
const reach = (l, does2 = 'chairs') => `<div class="sheet"><div class="paper">${l.map(x => `<button type="button" class="band sea to-chair" ${does('leaf', 'legislator', x.id)}><span><b>${esc(x.name)}</b>${esc(does2)}${does2 === 'chairs' && x.chairs ? ` ${esc(M.committee(x.chairs)?.full || '')}` : ''}</span>${line('next', 24)}</button><div class="reach">${x.phone ? `<a href="tel:${esc(x.phone.replace(/[^\d+]/g, ''))}">${line('phone', 28, 2.4)}${esc(x.phone)}</a>` : ''}${x.email ? `<span>${line('mail', 28, 2.4)}${K.mail(x.email)}</span>` : ''}</div>`).join('')}</div></div>`;
export function followUps() {
  return M.unanswered().filter(x => !isMuted(x.bill)).map(x => {
    const b = x.bill, n = b.number, thing = x.vote ? 'vote' : 'hearing', chairs = M.chairsOf(b).map(M.legislator).filter(Boolean), stops = `${n} stops on ${M.date(x.stops)} unless it gets a ${thing}`;
    if (x.done === 'refused') {
      const id = key(b, 'no'); if (suggGone(id)) return null; const no = chairs.filter(l => M.wordOf(b, l.id) === 'said_no'), vice = [...new Set(no.map(l => M.committee(codeOf(b, l.id))?.vice))].map(v => v && M.legislator(v)).filter(v => v && v.email && !no.includes(v)), twin = twinAhead(b); if (!no.length) return null;
      const one = vice.length ? link(write(mails(vice), `Request for a ${thing} on ${bare(b)}`), `Email ${who(vice)}`) : '', two = twin ? `<button type="button" class="btn ${one ? 'second' : 'main'}" ${does('leaf', 'bill', twin.number)}>${esc(twin.number)} has a hearing${line('next', 28)}</button>` : ''; if (!one && !two) return null;
      return { id: `no:${n}`, title: `${who(no)} said no`, bill: n, page: x.stops, big: vice.length ? 'Ask the vice chair' : 'The same bill is still moving', paper: vice.length ? reach(vice, 'is vice chair') : '', say: stops, at: 'After a no', until: null, acts: `<div class="acts">${one}${two}</div><div class="soft"><button type="button" class="nx-else" ${does('sugg', id, 'never')}>Leave it</button><button type="button" class="nx-else" ${does('ask-mute', n)}>Stop pushing this bill</button></div>` };
    }
    const id = key(b, 'wait'), t = M.askDay(n), word = chairAskOf(b.raw, b.code)?.rows.filter(r => !/^(will_schedule|said_no)$/.test(r.answer || '')).at(-1), at = word ? M.toT(word.created_at) : b.ask.at, days = worked(at); if (days < (t != null && M.dayOf(t) <= 2 ? 2 : 3) || suggGone(id)) return null;
    const left = chairs.filter(l => !M.told(M.wordOf(b, l.id))), to = mails(left);
    return { id: `wait:${n}`, title: `No answer from ${who(left) || 'the chair'}`, bill: n, page: x.stops, big: `${word?.answer === 'left_message' ? 'Message left' : 'Asked'} ${M.dayOf(at) >= -1 ? M.day(at) : M.date(at)}`, paper: reach(left), say: stops, at: `Asked ${M.dayOf(at) >= -1 ? M.day(at) : M.date(at)}`, until: null,
      acts: `<div class="acts">${to.length ? link(again(b, left.filter(l => l.email), x.vote), to.length > 1 ? 'Email them again' : 'Email again') : ''}<button type="button" class="btn second" ${does('answer', n)}>Write down the answer</button></div>${quiet(id, n, `<button type="button" class="nx-else" ${does('ask-left', n)}>I left a message</button>`)}` };
  }).filter(Boolean);
}
// The same row Staff v6 writes: one for each chair who has not answered, and the days begin again.
APP.verbs['ask-left'] = n => APP.change(async () => {
  const b = M.bill(n), left = M.chairsOf(b).map(M.legislator).filter(l => l && !M.told(M.wordOf(b, l.id))), made = [];
  const undo = async () => { for (const r of made) await DB.delLegNote(r.id, r.legislator_id); if (!M.DEMO) S.chairAsks = (S.chairAsks || []).filter(r => !made.includes(r)); };
  try { const code = b.code; for (const l of left) { const leg = (S.legislators || []).find(x => String(x.id) === String(l.id))?.id ?? l.id, r = await DB.addLegNote(leg, b.raw.id, `Left a message for ${l.name} about ${b.heard ? 'a vote' : 'a hearing'} on ${bare(b)} (${code}).`, { answer: 'left_message', committee: code }); if (!M.DEMO) (S.chairAsks ||= []).push(r); made.push(r); } } catch (e) { await undo().catch(() => {}); throw e; }
  return { on: `a:${b.raw.id}`, bill: n, say: `${n}: you left a message`, back: undo };
}, { stay: true });
['sugg', 'sugg-rest', 'ask-later', 'ask-mute', 'ask-left'].forEach(v => APP.saves(v));

// ---------- thanks to the chair, once the hearing we asked for is posted (issues-35) ----------
/** [{ b, h, chairs, key, href }]: one for each bill; gone once it is marked done, or the hearing is over */
export const thanks = () => M.bills().filter(b => b.position !== 'm' && (M.isLead(b) || (S.chairAsks || []).concat(M.DEMO ? S.demoNotes || [] : []).some(r => r.bill_id === b.raw.id && r.advocate_id === ME() && r.answer === 'asked'))).map(b => {
  const h = M.hearingsOf(b.number)[0]; if (!h) return null; const rows = (S.chairAsks || []).concat(M.DEMO ? S.demoNotes || [] : []).filter(r => r.bill_id === b.raw.id && /^(asked|left_message|will_schedule)$/.test(r.answer || '') && M.toT(r.created_at) < h.at); if (!rows.length) return null;
  const chairs = [...new Set(h.by.map(c => M.committee(c)?.chairId).filter(Boolean))].map(M.legislator).filter(l => l && rows.some(r => String(r.legislator_id) === String(l.id))), k = `sg:thx:${b.raw.id}:${h.rows[0].id}`, to = mails(chairs); if (!to.length || suggGone(k)) return null;
  return { b, h, chairs, key: k, href: write(to, `Mahalo for scheduling ${bare(b)}`) };
}).filter(Boolean);
