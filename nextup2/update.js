// Next Up 2: Write an update (R-451, SHAPE.md): the week in plain words, from the same counts as Big Picture, to copy into an email. For a coalition's partners it holds only what is no secret:
// our position on a bill, its hearings, what the Capitol did. For staff also where our testimony stands and what is at risk. Nothing is sent from here, and links go to the Capitol's own page of a bill.
// The two choices are remembered where Staff v6 keeps them (advocates.prefs.memo: audience, coalition).
import * as M from './m.js';
import * as C from './count.js';
import * as D from './data2.js';
import * as U from './ui.js';
import { S, DEMO, capitolUrl } from '../staff6/data.js';
import { ymd } from './time.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { camps, campName as called } from './links.js';
const { esc, does } = K, WEEK = 7 * 24, MOST = 12, few = (n, w = 'bill') => `${n} ${w}${n === 1 ? '' : 's'}`;
const OURS = { 2: 'HIPHI strongly supports it', 1.5: 'HIPHI supports it with changes', 1: 'HIPHI supports it', 0: 'HIPHI is commenting on it', '-1': 'HIPHI opposes it', '-2': 'HIPHI strongly opposes it' };
const inCamp = (b, id) => (S.billCampaigns?.[b.id] || []).includes(id);

// ---------- the words ----------
/** where our testimony for this hearing stands, for staff */
const letter = (b, h) => { const j = M.jobsFor(b.number).find(x => x.h?.scheduled_at && Math.abs(M.toT(x.h.scheduled_at) - h.at) < .02 && /^(write|fix|approve|second|file|late|check)$/.test(x.kind)); if (!j) return b.past?.some(p => p[4]) ? 'Our testimony is filed' : 'No testimony started yet';
  return { write: 'Our testimony is being written', fix: 'Our testimony is being fixed', approve: 'Our testimony waits for approval', second: 'Our testimony waits for a second approval', file: 'Our testimony is ready to file', late: 'Our testimony is late', check: 'It is not known if our testimony went in' }[j.kind]; };
/** write({ audience, coalition, who }) -> { title, intro, sections: [[heading, [{ b, text } | 'and 3 more']]] }: a bill stands once, in the first part that has something to say about it. Only the bills that must
 *  have a hearing by the next deadline are always named in full: the opening counts them, and one that moved this week still needs its hearing */
export function write({ audience, coalition, who }) {
  const partners = audience === 'partners', now = M.now(), y = M.state().year, camp = camps().find(c => c.id === coalition), said = new Set();
  const all = C.every(y, !partners && who === 'me' ? 'me' : 'all').filter(b => (!camp || inCamp(b, camp.id)) && (!partners || OURS[b.position])), live = all.filter(b => !/^(stopped|law)$/.test(b.stage)), alive = C.ours(!partners && who === 'me' ? 'me' : 'all').filter(b => live.includes(b));
  const side = b => partners && b.position !== 1 ? ` ${OURS[b.position]}.` : '', sections = [];
  // An email is read on another day than it was written: always the date, never "today" or "tomorrow".
  const at = t => `${M.date(t)}, ${M.time(t)}`;
  const put = (h, l, text, every) => { const mine = every ? l : l.filter(b => !said.has(b.number)), first1 = new Set(mine.filter(b => !said.has(b.number))); if (!mine.length) return; mine.forEach(b => said.add(b.number)); sections.push([h, [...mine.slice(0, MOST).map(b => ({ b, text: `${text(b)}${first1.has(b) ? side(b) : ''}` })), ...(mine.length > MOST ? [`and ${mine.length - MOST} more`] : [])]]); };
  const first = b => M.hearingsOf(b.number)[0], due = (b, h) => { const r = (S.hearings || []).find(x => x.bill_id === b.id && x.status !== 'cancelled' && Math.abs(M.toT(x.scheduled_at) - h.at) < .02), t = r?.testimony_deadline ? M.toT(r.testimony_deadline) : null; return t != null && t > now ? at(t) : ''; };
  put('Hearings in the next seven days', C.have(alive).filter(b => first(b) && first(b).at - now < WEEK).sort((a, b) => first(a).at - first(b).at), b => { const h = first(b), t = due(b, h); return `${at(h.at)}, ${M.stopName(h.by)}, ${M.roomSay(h)}.${partners ? t ? ` Written testimony is due ${t}.` : '' : (w => ` ${w}${t && !/filed$/.test(w) ? `, due ${t}` : ''}.`)(letter(b, h))}`; });
  if (!partners) { const risk = C.atRisk(alive); put('At risk', risk.map(x => x.b), b => { const x = risk.find(r => r.b === b); return `${x.why === 'nolead' ? 'No hearing, and nobody leads it' : x.why === 'ask' ? 'No hearing, and nobody has asked for one' : 'Its testimony is not in'}. ${x.who.length ? `With ${M.list(x.who)}.` : ''}`.trim(); }); }
  const far = C.moved(now - WEEK, all), told = new Map(); far.list.filter(e => /^(through|floorHouse|floorSenate|referred|hold|governor|law|veto)$/.test(e.kind)).forEach(e => { if (!told.has(e.b)) told.set(e.b, e); });
  put('Moved in the last seven days', [...told.keys()].filter(b => b.stage !== 'stopped'), b => { const e = told.get(b); return `${{ floorHouse: 'Passed the Senate and went to the House', floorSenate: 'Passed the House and went to the Senate' }[e.kind] || e.head}, ${M.date(e.at)}.${e.kind === 'referred' ? ` ${e.what}.` : ''}`; });
  C.byGate(alive).filter(g => g.t < Infinity).slice(0, 1).forEach(g => put(`Must have a hearing by ${M.date(g.t)}, or they stop`, g.list, b => `${b.at?.length ? `Waiting in ${M.stopName(b.at.map(c => c))}` : 'Waiting for its committee'}.`, true));
  put('Stopped in the last seven days', all.filter(b => b.stage === 'stopped' && b.over != null && now - b.over < WEEK + 24), b => `${b.why || 'It stopped'}.`);
  // What staff wrote for supporters to do stands on the bill, with the day until which it holds (R-180).
  const today = ymd(now); put('How to help', live.filter(b => b.raw.public_action && (DEMO || b.raw.public_action_until >= today)), b => b.raw.public_action.replace(/\s+/g, ' ').trim());
  const g = C.byGate(alive).find(x => x.t < Infinity), mon = (() => { let t = now; while (M.date(t).slice(0, 3) !== 'Mon') t -= 24; return M.date(t).replace(/^Mon /, ''); })(), law = C.law(all).length, gone = C.stopped(all).length, need = C.need(alive).length, n = live.length;
  // What became law is not still moving, and with nothing moving that is not said (round 1).
  const forIt = camp && partners ? ` for ${called(camp)}` : '', ends = [law && `${law} became law`, gone && `${gone} stopped`].filter(Boolean).join(' and '), have = partners ? 'HIPHI has a position on' : who === 'me' ? 'You lead or follow' : 'We work on';
  const intro = `${n ? `${have} ${few(n)}${forIt} that ${n === 1 ? 'is' : 'are'} still moving${ends ? `; ${ends} this session` : ''}.` : all.length ? `${{ 'HIPHI has a position on': 'HIPHI had a position on', 'You lead or follow': 'You led or followed', 'We work on': 'We worked on' }[have]} ${few(all.length)}${forIt} this session: ${ends}.` : `No bills with a position${forIt} yet this session.`}${g && need ? ` ${need} ${need === 1 ? 'needs' : 'need'} a hearing. The next deadline is ${M.date(g.t)}.` : ''}${partners && live.length ? ' HIPHI supports each bill below unless it says otherwise.' : ''}`;
  return { title: `${camp ? `${called(camp)}: week` : 'Week'} of ${mon}`, intro, sections, state: far.state };
}
const web = b => { const u = capitolUrl(b.raw); return /^https:/.test(u) ? u : ''; };
const text = m => [m.title, '', m.intro, ...m.sections.flatMap(([h, l]) => ['', h.toUpperCase(), ...l.map(x => typeof x === 'string' ? `• ${x}` : `• ${x.b.name}, ${x.b.number}. ${x.text}${web(x.b) ? `\n  ${web(x.b)}` : ''}`)])].join('\n');
const html = m => `<h2>${esc(m.title)}</h2><p>${esc(m.intro)}</p>${m.sections.map(([h, l]) => `<h3>${esc(h)}</h3><ul>${l.map(x => typeof x === 'string' ? `<li>${esc(x)}</li>` : `<li><b>${esc(x.b.name)}</b>, ${web(x.b) ? `<a href="${esc(web(x.b))}" target="_blank" rel="noopener">${esc(x.b.number)}</a>` : esc(x.b.number)}. ${esc(x.text)}</li>`).join('')}</ul>`).join('')}`;

// ---------- the panel ----------
// What was chosen last time; the coalition the panel was opened for comes before it. The first time: for partners, and the coalition this person leads or else helps.
let now = null, from = null;
const start = arg => { const p = D.own('memo') || {}, helps = C.helped(), led = camps().find(c => c.owner_id && c.owner_id === M.meId()) || (helps.size < camps().length ? camps().find(c => helps.has(c.id)) : null), id = arg || ('coalition' in p ? p.coalition : led?.id) || ''; return { audience: arg ? 'partners' : p.audience === 'team' ? 'team' : 'partners', coalition: camps().some(c => c.id === id) ? id : '', who: 'all' }; };
const chips = (label, verb, l, on) => `<div class="u-field"><p class="u-label" id="up-${verb}">${label}</p><div class="u-chips" role="group" aria-labelledby="up-${verb}">${l.map(([k, w]) => `<button type="button" class="u-chip" aria-pressed="${k === on}" ${does(verb, k)}>${w}</button>`).join('')}</div></div>`;
U.panel('update', arg => {
  if (!now || from !== arg) { now = start(arg); from = arg; } const m = write(now);
  return { title: 'Write an update', sub: 'Copy it into an email. Nothing is sent from here.',
    html: `<div class="update-set">${chips('For', 'update-for', [['partners', 'Partners'], ['team', 'Staff']], now.audience)}${now.audience === 'team' ? chips('Whose bills', 'update-who', [['all', 'Everyone'], ['me', 'Yours']], now.who) : ''}<div class="u-field"><label class="u-label" for="up-camp">Coalition</label><select id="up-camp" class="update-camp" data-upcamp><option value="">All of them</option>${camps().slice().sort((a, b) => called(a).localeCompare(called(b))).map(c => `<option value="${esc(c.id)}"${c.id === now.coalition ? ' selected' : ''}>${esc(called(c))}</option>`).join('')}</select></div></div>
      ${m.state === 'wait' ? '<p class="u-note" role="status">Reading what the Capitol did this week.</p>' : m.state === 'fail' ? '<p class="u-note">What the Capitol did this week could not be read, so the moves are missing.</p>' : ''}<article class="update-doc" tabindex="0" aria-label="The update">${html(m)}${m.sections.length ? '' : '<p>Nothing to tell this week.</p>'}</article>`,
    foot: `<button type="button" class="btn main" ${does('update-copy', 'rich')}>Copy for email</button><button type="button" class="btn second" ${does('update-copy', 'text')}>Copy as text</button>` };
});
const again = () => APP.redraw();
/** the choice, and the same choice in Staff v6. Not being able to remember it is no reason to stop */
async function choose(p, keep = true) { now = { ...now, ...p }; again(); if (keep) try { await D.setOwn('memo', old => ({ ...(old || {}), audience: now.audience, coalition: now.coalition }), 'Remembered'); } catch (e) { console.warn('update', e?.message || e); } }
APP.verbs['update-for'] = k => choose({ audience: k }); APP.verbs['update-who'] = k => choose({ who: k }, false);
document.addEventListener('change', ev => { if (ev.target.matches?.('[data-upcamp]')) choose({ coalition: ev.target.value }); });
APP.verbs['update-copy'] = async kind => {
  const m = write(now), t = text(m); let rich = false;
  try { if (kind === 'rich' && window.ClipboardItem && navigator.clipboard?.write) { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html(m)], { type: 'text/html' }), 'text/plain': new Blob([t], { type: 'text/plain' }) })]); rich = true; } else await navigator.clipboard.writeText(t); APP.tell(rich ? 'Copied. Paste it into an email' : 'Copied as plain text'); }
  catch { try { await navigator.clipboard.writeText(t); APP.tell('Copied as plain text'); } catch { APP.trouble({ plain: true, message: 'This browser did not let us copy. Select the words and copy them.' }); } }
};
