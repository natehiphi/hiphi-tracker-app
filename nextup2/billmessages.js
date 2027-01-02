// The line Messages on a bill's page (R-451): the note that is pinned on top, what the team wrote to one another, the box to write in, and a way to write down what happened without telling anybody.
import * as M from './m.js';
import { S, DB, DEMO } from '../staff6/data.js';
import { store, saveStore } from './keep.js';
import * as F from './fetched.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as U from './ui.js';
import { ymd } from './time.js';

const { esc, does, line } = K, plain = m => { throw Object.assign(new Error(m), { plain: true }); }, who = p => p === M.me() ? 'you' : p;
const named = t => esc(t).replace(new RegExp(`@(${M.people().join('|')})\\b`, 'gi'), m => `<b>${m}</b>`), cut = (s, n) => s.length > n ? `${s.slice(0, n - 1).replace(/\s\S*$/, '')}…` : s;

// ---------- new, and read ----------
// New is what somebody else wrote to this person, by name or as one of those on the bill, after they last had the messages open: the same that counts at their name on top (round 2: the bill said 3 new, the top none). What was new stays marked for as long as the bill is open.
const seenAt = id => [store.read?.[`chat-${id}`]?.[M.meId()], S.chatSeen?.[id]].filter(Boolean).sort().pop() || '', wasNew = new Map();
// Whoever has written since has read what stood there.
const unread = n => { const b = M.bill(n); if (!b) return []; const l = M.talk(n), at = [seenAt(b.id), ...l.filter(t => t.who === M.me()).map(t => String(t.raw.created_at))].sort().pop(); return l.filter(t => t.who !== M.me() && String(t.raw.created_at) > at); }, mineNew = n => unread(n).filter(t => M.forMe(t));
/** how many are new for this person on this bill */
export const news = n => mineNew(n).length;
/** whether anything stands there that has not been on their page yet, for them or not */
export const unseen = n => unread(n).length > 0;
/** whether they were new when the bill was opened: the line stays open once they count as read */
export const opened = n => !!wasNew.get(n)?.size;
/** another bill: what was new on the one before is not new the next time */
export const forget = n => [...wasNew.keys()].forEach(k => { if (k !== n) wasNew.delete(k); });
/** the messages stand on the page now, so they are read. The database keeps up to when, for each bill */
export async function read(n) {
  const l = unread(n), b = M.bill(n); if (!l.length) return; wasNew.set(n, new Set([...(wasNew.get(n) || []), ...mineNew(n).map(t => t.id)]));
  if (DEMO) { (store.read[`chat-${b.id}`] ||= {})[M.meId()] = l.map(t => t.raw.created_at).sort().pop(); saveStore(); }
  await DB.markChatSeen(b.id).catch(e => console.warn('messages read:', e?.message || e)); M.refresh('own');
}

// ---------- the line ----------
export function say(n) { const l = M.talk(n), t = l[l.length - 1]; return t ? `${t.who === M.me() ? 'You' : t.who}: “${cut(t.text, 80)}”` : S.talkUnread ? 'Could not be read' : noteOf(n) ? 'A note is pinned' : 'Nobody has written yet'; }
export const mark = n => { const c = news(n); return c > 1 ? String(c) : c > 0; };
const FEW = 6;
export function draw(n) {
  const b = M.bill(n), l = M.talk(n), key = `talk-all:${n}`, all = K.open.has(key), show = l.length > FEW + 1 && !all ? l.slice(-FEW) : l, fresh = new Set([...(wasNew.get(n) || []), ...mineNew(n).map(t => t.id)]);
  const one = t => { const own = t.who === M.me(), k = `msg:${t.id}`, on = K.open.has(k), sure = K.open.has(`gone:${t.id}`);
    return `<li class="${own ? 'own' : ''}"><button type="button" class="billmsg-by" aria-expanded="${on}" ${does('billmessages-open', t.id)}>${fresh.has(t.id) ? '<i class="billmsg-new">New</i>' : ''}<span>${esc(M.saidBy(t))}</span><span class="sr">, reply, copy or take back</span>${DOTS}</button><p>${named(t.text)}</p>${M.became?.(t) ? `<p class="u-note">${esc(M.became(t))}</p>` : ''}${!on ? '' : sure ? `<div class="billpage-also"><p class="u-note">People may have it already, and it cannot be put back.</p><button type="button" class="p-quiet" ${does('billmessages-back', t.id)}>Take it off the bill</button><button type="button" class="p-quiet" ${does('billmessages-sure', t.id)}>Keep it</button></div>`
      : `<div class="billpage-also">${own ? '' : `<button type="button" class="p-quiet" ${does('billmessages-reply', n, t.who)}>Reply</button>`}<button type="button" class="p-quiet" ${does('copy', t.text)}><span>Copy</span> <i></i></button>${own || M.admin() ? `<button type="button" class="p-quiet" ${does(DEMO ? 'billmessages-back' : 'billmessages-sure', t.id)}>Take it back</button>` : ''}</div>`}</li>`; };
  return `<div class="billpage-part">${pinned(n, b)}${show.length < l.length || all ? `<button type="button" class="billpage-more" aria-expanded="${all}" ${does('billpage-more', key)}>${all ? 'Show fewer' : `Show all ${l.length}`}${line('down', 24)}</button>` : ''}${l.length ? `<ol class="billmsg">${show.map(one).join('')}</ol>` : ''}${S.talkUnread ? '<p class="u-note">What the team has written could not be read just now. Reload the page to try again.</p>' : b.stage === 'stopped' && !l.length ? '<p class="u-note">Nobody has written on this bill.</p>' : ''}${K.sayBox(n)}
    <button type="button" class="p-quiet" ${does('leaf', 'wrote', n)}>Write something down, without telling anybody</button></div>`;
}
const DOTS = '<svg class="billmsg-dots" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
const at = (sel, end) => queueMicrotask(() => { const f = document.querySelector(`#v-bill ${sel}`); if (!f) return; f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'nearest' }); if (end && f.setSelectionRange) f.setSelectionRange(f.value.length, f.value.length); });
Object.assign(APP.verbs, {
  'billmessages-open': id => { const k = `msg:${id}`; K.open.delete(`gone:${id}`); if (K.open.has(k)) K.open.delete(k); else { [...K.open].filter(x => x.startsWith('msg:')).forEach(x => K.open.delete(x)); K.open.add(k); } APP.draw(); },
  // The name goes in front of whatever is typed already.
  'billmessages-reply': (n, p) => { const k = `say:${n}`, v = K.drafts[k] || ''; if (!new RegExp(`@${p}\\b`, 'i').test(v)) K.drafts[k] = `@${p} ${v}`; APP.draw(); at(`[data-draft="${CSS.escape(k)}"]`, true); },
  'billmessages-sure': id => { const k = `gone:${id}`; if (K.open.has(k)) K.open.delete(k); else K.open.add(k); APP.draw(); if (K.open.has(k)) at('[data-do=billmessages-sure]'); },
  'billmessages-back': async id => { const e = await APP.verbs.untell(id); K.open.delete(`gone:${id}`); K.open.delete(`msg:${id}`); APP.draw(); return e; },
});
APP.saves('billmessages-back');

// ---------- the note that is pinned ----------
const noteOf = n => String(M.bill(n)?.raw.internal_notes || '').trim(), clash = new Map();
function pinned(n, b) {
  const t = noteOf(n); if (!t) return `<p><button type="button" class="p-quiet" ${does('leaf', 'pinned', n)}>Pin a note for the team</button></p>`;
  const h = F.history(b), e = h && h.find(x => x.text === 'Internal notes edited');
  return `<div class="billmsg-pin"><p><b>Pinned</b></p><p>${esc(t).replace(/\n/g, '<br>')}</p><p class="u-note">${e?.who ? `Last changed by ${esc(who(e.who))}, ${esc(M.dayOf(e.at) >= -1 ? M.day(e.at) : M.date(e.at))}. ` : ''}<button type="button" class="p-quiet" ${does('leaf', 'pinned', n)}>Change it</button></p></div>`;
}
/** saves only while nobody has changed it since this page showed it. When somebody has, theirs is shown and nothing is written; saving again then puts this one in its place */
async function pin(n, text) {
  const b = M.bill(n), was = noteOf(n) || null, now = text.trim() || null; if (was === now) return null;
  const put = (v, base) => DB.saveBillFields(b.id, { internal_notes: v }, { internal_notes: base }), done = () => { saveStore(); F.forgetAll(`log:${b.id}`); };
  const r = await put(now, was); if (r.conflicts.length) { clash.set(n, true); plain('Somebody changed the note a moment ago. Nothing was changed. Theirs stands above yours now: save again to put yours in its place.'); }
  clash.delete(n); done();
  return { bill: n, on: `note:${b.id}`, say: now ? `${n}: the note is pinned` : `${n}: the note is gone`, back: async () => { const x = await put(was, now); if (x.conflicts.length) plain(`${n}: somebody has changed the note since. It was not taken back.`); done(); } };
}
U.panel('pinned', n => { const b = M.bill(n), t = noteOf(n); if (!b) return null;
  return { title: 'The pinned note', sub: `${b.name}, ${n}`, html: `${clash.has(n) && t ? `<div class="billmsg-pin"><p><b>As it stands now</b></p><p>${esc(t).replace(/\n/g, '<br>')}</p></div>` : ''}${U.form(`pin:${n}`, { ask: [{ key: 'text', label: 'What everybody should know about this bill', kind: 'long', value: t }], note: 'Only the team reads it. It stands above the messages, and nobody is told.', send: 'Save', save: v => pin(n, v.text), then: () => APP.close() })}` }; });

// ---------- something that happened ----------
// A line in the bill's history. It tells nobody, and it does not mark testimony as filed: that has its own button. A talk with a legislator has its own box too, in the line Who decides next.
const KINDS = [['coalition', 'With a coalition'], ['action_alert', 'An email or post to supporters'], ['testimony', 'About testimony'], ['note', 'Something else']], LONG = 200;
const hawaii = d => `${d}T12:00:00-10:00`;
export async function happened(n, { kind, text, when }) {
  const b = M.bill(n), lines = text.trim().split('\n'), first = lines[0].trim(), title = first.length > LONG ? first.slice(0, LONG) : first, details = [first.slice(title.length), ...lines.slice(1)].join('\n').trim() || null;
  if (/^testimony not filed for/i.test(title)) plain('That the testimony did not go in is said in the line Testimony, so that nobody is asked about it again.');
  const today = ymd(M.now()); if (when && when > today) plain('That day is still to come. Choose the day it happened.'); const at = new Date(!when || when === today ? Date.now() : hawaii(when)).toISOString(), say = `${n}: written down`, done = () => { saveStore(); F.forgetAll(`log:${b.id}`); M.refresh('own'); };
  if (DEMO) { await DB.addActivity(b.id, kind, title, details); const x = (await DB.timeline(b.id)).find(t => t.title === title && t.type === kind && !t.nu2); if (x) Object.assign(x, { nu2: true, occurred_at: at }); done();
    return { bill: n, on: `log:${b.id}`, say, back: async () => { if (x) x.bill_id = null; done(); } }; }
  const { data, error } = await S.supa.from('activity_log').insert({ bill_id: b.id, advocate_id: S.me.id, type: kind, title, details, occurred_at: at }).select().single(); if (error) throw error; done();
  return { bill: n, on: `log:${data.id}`, say, back: async () => { const r = await S.supa.from('activity_log').delete().eq('id', data.id); if (r.error) throw r.error; done(); } };
}
U.panel('wrote', n => { const b = M.bill(n); if (!b) return null;
  return { title: 'Write something down', sub: `${b.name}, ${n}`, html: U.form(`wrote:${n}`, { ask: [{ key: 'kind', label: 'What was it?', kind: 'one', options: KINDS, must: true }, { key: 'text', label: 'What happened', kind: 'long', must: true }, { key: 'when', label: 'When', kind: 'date', note: 'Today, if you leave it empty.' }],
    note: 'It goes into the bill’s history and tells nobody.', send: 'Write it down', save: v => happened(n, v), then: () => APP.close() }) }; });
