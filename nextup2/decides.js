// The line "Who decides next" on a bill's page (R-451): whom to call first, the members of the committee that has it, and where each of them stands, as far as somebody has written it down.
// A press on a member opens everything about them on this bill in one panel: where they stand, a note, who of us knows them, the talks, phone and email.
import * as M from './m.js';
import { S, DB, DEMO } from '../staff6/data.js';
import { store, saveStore } from './keep.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as U from './ui.js';
import * as T from './talk.js';
import * as F from './fetched.js';
import { PAGE as P } from './page.js';

const { esc, does, line, nb } = K, cm = c => M.committee(c), who = p => p === M.me() ? 'You' : p, low = s => s.charAt(0).toLowerCase() + s.slice(1);
const over = b => b.stage === 'stopped' || b.stage === 'law' || b.position === 'm';
/** not shown for a bill that is over, or that we only monitor */
export const has = n => { const b = M.bill(n); return !!b && !over(b); };
const waitsFor = b => b.stage === 'governor' ? 'The Governor decides' : b.stage === 'final' ? 'The House and the Senate agree on one version' : b.stage === 'floor' ? `Every member of the ${b.chamber} votes` : 'No committee has it yet';

/** what a chair was asked about a hearing, and answered. The votes are another question: a chair who promised a hearing was never "not asked yet" */
const HEARS = { asked: 'Asked for', will_schedule: 'Promised', said_no: 'Said no to' }, heard = (b, id) => { const x = b.ask?.each?.[String(id)]; return x && HEARS[x.word] ? { ...x, say: `${HEARS[x.word]} ${b.heard ? 'a vote' : 'a hearing'}` } : null; };
const since = t => M.dayOf(t) >= -1 ? M.day(t) : `on ${M.date(t)}`, open = b => b.ask?.asked && !b.promised && !b.refused && !M.chairsOf(b).some(id => M.told(M.wordOf(b, id)));
const nobody = (b, d) => d.members.some(m => heard(b, m.id)) ? 'how they vote is not known yet' : 'nobody has asked them yet';

/** the line in a few words */
export function say(n) { const b = M.bill(n), d = M.deciders(n); if (!d) return waitsFor(b); const c = P.count(n); return c.none ? open(b) ? `${b.ask.by === M.me() ? 'You' : b.ask.by || 'Somebody'} asked ${since(b.ask.at)}, no answer yet` : `${d.of} members, ${nobody(b, d)}` : `${c.big} ${c.say}, ${c.rest}`.replace(', both committees together', ''); }

// ---------- the members ----------
const stood = x => `${esc(x.who === M.me() ? 'You' : x.who || 'Somebody')}, ${nb(esc(M.dayOf(x.at) >= -1 ? M.day(x.at) : M.date(x.at).replace(/^\w+ /, '')))}`;
const member = (n, m, both) => { const l = M.legislator(m.id), x = m.stance, note = rowOf(n, m.id), h = x || both ? null : heard(M.bill(n), m.id);
  return `<li><button type="button" class="billpage-go decides-one ${m.side}" ${does('leaf', 'member', `${m.id}|${n}`)}><b>${esc(l.name)}${m.role ? `<small>${m.role}</small>` : ''}</b><span>${x ? `<em>${esc(M.STANCE[x.v])}</em> ${stood(x)}` : both ? '' : h ? `<em>${h.say}</em> ${stood({ who: h.by, at: h.at })}` : 'Not asked yet'}${note?.contact_id ? `${x ? '. ' : ', '}${esc(who(M.nameOfId(note.contact_id)))} ${note.contact_id === M.meId() ? 'know' : 'knows'} them` : ''}</span>${line('next', 24)}</button></li>`; };
const rowOf = (n, leg) => { const b = M.bill(n); return (S.stances || []).find(x => x.bill_id === b.raw.id && String(x.legislator_id) === String(leg)) || null; };
export function draw(n) {
  const b = M.bill(n), d = M.deciders(n), kept = new Set(M.notesOn(n).map(t => t.id)), notes = T.talks(t => kept.has(t.id)), lost = !DEMO && F.billTalks(b) === undefined, talks = `<section class="decides-talks"><h3>Talks with legislators</h3>${lost ? T.lost(`talks:${b.id}`) : ''}${T.block(`bill:${n}`, notes, { bill: n }, lost ? '' : undefined)}</section>`;
  if (!d) return `<div class="billpage-part"><p class="billpage-lead">${esc(waitsFor(b))}.</p>${talks}</div>`;
  const c = P.count(n), f = M.callFirst(n), l = f && M.legislator(f.id), w = M.moveOf(n), ask = w.job && M.asking(w.job), asking = ask && w.tone === 'yours', word = ask ? '' : K.promised(n); let call = '';
  // While a hearing is still yours to ask for, the call to make is in the field at the top: one first step, not two.
  if (l && !asking) { const of = cm(f.code).name, v = f.stance ? f.stance.v : 0;
    call = `<div class="decides-call"><p><b>Call ${esc(l.name)} first.</b> ${f.role === 'Chair' ? `Chairs ${esc(of)}` : f.role ? `Vice chair, ${esc(of)}` : `Sits on ${esc(of)}`}, ${v ? low(M.STANCE[v]) : low(heard(b, f.id)?.say || 'Not asked yet')}.</p><div class="billpage-also">${l.phone ? APP.phone.matches ? `<a class="btn small second" href="tel:${esc(l.phone.replace(/[^\d+]/g, ''))}">Call ${esc(l.phone)}</a>` : `<span class="decides-phone">${K.copy(l.phone, `the phone number ${l.phone}`, true)}</span>` : ''}${K.talkBtn(f.id, n)}</div></div>`; }
  // Somebody who sits on both stands once: where they are chair or vice chair, else in the first. Those nobody has asked fold away once they are many, so the known ones are what you read.
  const home = new Map(), seen = new Set(); d.groups.forEach(g => g.members.forEach(m => { const x = home.get(m.id); if (!x || m.role && !x.role) home.set(m.id, { code: g.code, role: m.role }); }));
  const groups = d.groups.map(g => {
    const own = g.members.filter(m => home.get(m.id).code === g.code && !seen.has(m.id) && seen.add(m.id) && M.legislator(m.id)); if (!own.length) return '';
    const key = `more:${n}|${g.code}`, quiet = own.filter(m => !m.role && !m.stance && !rowOf(n, m.id)?.contact_id), fold = quiet.length > 3, all = K.open.has(key), rows = fold && !all ? own.filter(m => !quiet.includes(m)) : own;
    const won = d.groups.length > 1 && b.position && !c.none ? ` <span>${g.members.filter(m => m.side === 'with').length} of ${g.members.length} with us</span>` : '', also = g.members.filter(m => home.get(m.id).code !== g.code && M.legislator(m.id));
    return `<h3><button type="button" class="billpage-link1" ${does('page', 'committee', g.code)}>${esc(cm(g.code).full)}</button>${won}</h3><ul class="billpage-rows">${rows.map(m => member(n, m)).join('')}</ul>${fold ? `<button type="button" class="billpage-more" aria-expanded="${all}" ${does('billpage-more', key)}>${all ? 'Show fewer' : `${quiet.length} more, not asked yet`}${line('down', 24)}</button>` : ''}${also.length ? `<p class="u-note">${M.list(also.map(m => nb(esc(M.legislator(m.id).name))))} ${also.length === 1 ? 'sits' : 'sit'} here too.</p>` : ''}`; }).join('');
  return `<div class="billpage-part"><p class="billpage-lead">${c.none ? `${esc(c.rest)}. ${esc(nobody(b, d).replace(/^./, x => x.toUpperCase()))}.` : `<b>${esc(c.big)} ${esc(c.say)}</b>, ${esc(c.rest)}.`}${b.position < 0 && !c.none ? ' We oppose it, so a no is with us.' : ''}</p>${word}${call}${groups}${talks}</div>`;
}

// ---------- one member on this bill ----------
const LONG = 300, FIVE = [2, 1, 0, -1, -2], legId = id => (S.legislators || []).find(l => String(l.id) === String(id))?.id ?? id, plain = m => { throw Object.assign(new Error(m), { plain: true }); };
const clean = r => ({ note: (r?.note || '').trim() || null, contact_id: r?.contact_id || null }), alike = (a, b) => a.note === b.note && a.contact_id === b.contact_id;
/** the note beside a stand, and who of us knows them. The row is written whole, so it is read first: what a teammate has written meanwhile is never lost, and a save that fails leaves what was there */
export async function known(n, leg, to) {
  const b = M.bill(n), id = legId(leg), l = M.legislator(leg), next = clean(to), was = clean(rowOf(n, leg)); if (alike(was, next)) return null;
  const fresh = async () => { if (DEMO) return rowOf(n, leg); const { data, error } = await S.supa.from('legislator_stances').select('*').eq('bill_id', b.raw.id).eq('legislator_id', id).maybeSingle(); if (error) throw error; const i = S.stances.findIndex(x => x.bill_id === b.raw.id && String(x.legislator_id) === String(id)); if (data) { if (i < 0) S.stances.push(data); else S.stances[i] = data; } return data; };
  const set = async v => { const i = S.stances.findIndex(x => x.bill_id === b.raw.id && String(x.legislator_id) === String(id)), had = i < 0 ? null : { ...S.stances[i] };
    try { await DB.setStance(b.raw.id, id, v); } catch (x) { const k = S.stances.findIndex(y => y.bill_id === b.raw.id && String(y.legislator_id) === String(id)); if (had) S.stances[k] = had; else S.stances.splice(k, 1); throw x; }
    if (DEMO) store.stands[`${b.raw.id}|${leg}`] = rowOf(n, leg); saveStore(); };
  const same = async (v, end) => { const r = await fresh(); if (!alike(clean(r), v)) plain(`${r?.updated_by && r.updated_by !== M.meId() ? M.nameOfId(r.updated_by) : 'Somebody'} changed this ${end}`); };
  await same(was, 'a moment ago. Nothing was changed: look at theirs, then save yours again.'); await set(next);
  return { bill: n, leg, on: `sn:${n}|${leg}`, say: `${l.name} on ${n}: saved`, back: async () => { await same(next, 'since. It was not taken back.'); await set(was); } };
}
U.panel('member', arg => {
  const [id, n] = String(arg).split('|'), l = M.legislator(id), b = M.bill(n); if (!l || !b) return null;
  const x = M.stance(n, id), now = x ? x.v : 0, r = rowOf(n, id), seat = (M.deciders(n)?.members || []).find(m => String(m.id) === String(id)), talks = T.talks(t => String(t.leg) === String(id) && (!t.bill || t.bill === n)), form = `member:${n}|${id}`;
  const team = M.people().filter(p => p !== M.me()).map(p => [M.idOf(p), p]), gone = r?.contact_id && ![M.meId(), ...team.map(t => t[0])].includes(r.contact_id) ? [[r.contact_id, M.nameOfId(r.contact_id)]] : [];
  return { title: l.name, sub: `${seat?.role ? `${seat.role}. ` : ''}${b.name}, ${n}`, html: `
    <section class="member-part"><h3 id="member-q">Where do they stand on ${esc(n)}?</h3><div class="u-chips" role="group" aria-labelledby="member-q">${FIVE.map(v => `<button type="button" class="u-chip" aria-pressed="${v === now}" ${does('stance', `${n}|${id}`, v)}>${esc(M.STANCE[v])}</button>`).join('')}</div>
      <p class="u-note">${x ? `${stood(x)}${x.was != null && x.was !== x.v ? `. Was ${esc(low(M.STANCE[x.was]))}` : ''}.` : 'Nobody has written it down yet.'}${b.position < 0 ? ' We oppose it, so a no is with us.' : ''}</p></section>
    <section class="member-part">${U.form(form, { ask: [{ key: 'note', label: 'A note, for the team', kind: 'text', value: r?.note || '' }, { key: 'contact', label: 'Who on our team knows them?', kind: 'one', value: r?.contact_id || '', options: [['', 'Nobody yet'], [M.meId(), 'You'], ...team, ...gone] }], send: 'Save the note', save: v => { if (v.note.trim().length > LONG) plain(`The note is ${v.note.trim().length} letters long. ${LONG} is the most.`); return known(n, id, { note: v.note, contact_id: v.contact }); } })}</section>
    <section class="member-part"><h3>Phone and email</h3>${K.contact(l)}</section>
    <section class="member-part"><h3>Talks</h3>${T.block(`leg:${id}|bill:${n}`, talks, { leg: id })}</section>
    <button type="button" class="p-quiet" ${does('page', 'legislator', id)}>Open their page</button>`,
    after: el => { const i = el.querySelector(`[data-f="${CSS.escape(form)}"][data-key="note"]`); if (i) i.maxLength = LONG;
      // Where they stand is saved by its own press. This button belongs to the note and to who knows them, so it comes once one of them was touched.
      const f = el.querySelector(`[data-form="${CSS.escape(form)}"]`), said = [K.drafts[`f:${form}:note`], K.drafts[`f:${form}:contact`]].some(v => v !== undefined), show = () => { const b = f?.querySelector('.u-send'); if (b) b.hidden = false; }; if (f && !said) { f.querySelector('.u-send').hidden = true; ['input', 'change', 'click'].forEach(t => f.addEventListener(t, ev => { if (t !== 'click' || ev.target.closest('.u-chip')) show(); })); } } };
});
