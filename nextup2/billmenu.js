// What can be changed about a bill (R-451): the buttons under its name. "We support it", "Patti leads", Follow, and under More whatever is needed a few times a session.
// Every one is a menu of a few lines with what it is now, or opens one small panel. Each change is saved at once and has its Undo.
import * as M from './m.js';
import * as A from './act.js';
import * as F from './fetched.js';
import * as L from './links.js';
import { S, DB, STAGES, STAGE_LABEL } from '../staff6/data.js';
import { riskOf } from '../staff6/model.js';
import { saveStore } from './keep.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import * as U from './ui.js';

const { esc, does, line } = K, plain = m => { throw Object.assign(new Error(m), { plain: true }); }, few = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const OURS = { 2: 'We strongly support it', 1.5: 'We support it, with changes', 1: 'We support it', 0: 'We are neutral, with comments', '-1': 'We oppose it', '-2': 'We strongly oppose it', m: 'We only monitor it', null: 'No position yet' };
const { camps, campName } = L, inCamp = b => S.billCampaigns?.[b.raw.id] || [], muted = b => !!S.mutes?.has(b.raw.id);

/** the coalitions it is with, by the name the team says */
export const coalitions = n => { const l = inCamp(M.bill(n)); return camps().filter(c => l.includes(c.id)).map(campName); };
/** the buttons under the name: [html] */
export function facts(n) {
  const b = M.bill(n), live = b.stage !== 'stopped', own = M.isLead(b), fol = M.follows(b), small = APP.phone.matches, said = w => `<span class="billmenu-said">${esc(w)}</span>`;
  const pos = small && b.position !== null ? M.POSITION[b.position] : OURS[b.position], lead = b.leads.length ? M.leadSays(b) : 'Nobody leads';
  return [
    live ? U.menu(`billmenu-position:${n}`, pos, () => [2, 1, -1, -2, 0, 'm'].map(v => ({ say: `${M.POSITION[v]}${v === 'm' ? ', no testimony' : v === 0 ? ', with comments' : ''}`, now: b.position === v ? 'Now' : '', press: ['position', n, v] }))) : said(pos),
    !live || !M.mayLead(b) ? said(lead) : U.menu(`billmenu-lead:${n}`, lead, () => [
      !own && M.offersLead(b) && { say: b.leads.length && M.can.leads ? `Lead it with ${M.list(b.leads)}` : 'Lead it', press: ['lead', n] },
      { say: b.leads.length ? 'Change the lead' : 'Choose a lead', press: ['leaf', 'billmenu-lead', n] },
      own && { say: 'Step down as lead', press: ['unlead', n], away: true }]),
    ...(small || own || !live ? [] : [`<button type="button" class="btn second small billmenu-follow" aria-pressed="${fol}" ${does('follow', n)}>${fol ? `Following${line('tick', 20, 3.2)}` : 'Follow'}</button>`]),
    U.menu(`billmenu-more:${n}`, 'This bill', () => more(n)),
  ];
}
// Why it cannot be muted or taken off our list, and when it can (round 2: each line sent to the other, and neither said a day).
const muteSay = n => { const h = M.hearingsOf(n)[0]; return muted(M.bill(n)) ? '' : h ? ` You can mute it for yourself once its hearing ${M.dayOf(h.at) > 1 ? `on ${M.date(h.at)}` : M.day(h.at)} is over.` : ' You can mute it for yourself.'; };
const sentOn = n => (S.drafts?.[M.bill(n).raw.id] || []).some(d => !/^(draft|cancelled|filed)$/.test(d.status));
const staySay = n => { const b = M.bill(n), admins = (S.advocates || []).filter(a => a.is_admin && a.active !== false && a.id !== M.meId()).map(a => M.nameOfId(a.id)); return {
  'Testimony on its way': sentOn(n) ? `Our testimony on ${n} has been sent on, so it stays on our list.${muteSay(n)}` : `Testimony on ${n} is being written. ${K.mayNone(n) ? 'Say first, under Testimony, that we send none this time' : `${b.leads.length ? M.any(b.leads) : 'Whoever leads it'} can say, under Testimony, that we send none this time`}. Then it can go.`,
  'Testimony went in': `Our testimony on ${n} went in. It stays on our list, so that the record is complete.${muteSay(n)}`,
  'On the public page': `${n} is on the public page, so it stays on our list. ${M.admin() || !admins.length ? 'It has to come off that page first, and that is not done here.' : `Ask ${M.any(admins)} to take it off that page first.`}${muteSay(n)}` }[M.keeps(n)]; };
// Seven lines at the most. On a phone Follow is here, and "Correct the stage" stands beside where the bill is, in History and facts.
function more(n) {
  const b = M.bill(n), live = b.stage !== 'stopped', h = M.hearingsOf(n)[0], c = inCamp(b).length, i = b.issues, small = APP.phone.matches;
  return [
    small && live && !M.isLead(b) && { say: M.follows(b) ? 'Stop following' : 'Follow', now: M.follows(b) ? 'You follow it' : '', press: ['follow', n] },
    { say: 'Short name', now: M.nameHeld(b) ? 'Waits for a yes' : b.named ? 'Change' : 'Set', press: ['leaf', 'billmenu-name', n] },
    { say: 'Issue', now: i.length > 1 ? String(i.length) : i.length ? cut(i[0].name) : 'None', press: ['leaf', 'billmenu-issue', n] },
    camps().length && { say: 'Coalitions', now: c ? String(c) : 'None', press: ['leaf', 'coalition', n] },
    live && { say: muted(b) ? 'Unmute' : 'Mute', now: muted(b) ? 'It is muted' : h ? `After the hearing ${M.day(h.at)}` : '', press: ['mute', n] },
    { say: 'Copy link', press: ['billmenu-link', n] },
    !small && { say: 'Correct the stage', now: b.raw.stage_override ? 'Set by hand' : '', admin: true, press: ['leaf', 'billmenu-stage', n] },
    { say: 'Stop tracking', now: M.keeps(n), away: true, press: M.keeps(n) ? ['billmenu-stays', n] : b.leads.some(p => p !== M.me()) ? ['leaf', 'billmenu-stop', n] : ['untrack', n] },
  ].filter(Boolean);
}
const cut = s => s.length > 22 ? `${s.slice(0, 21).replace(/\s\S*$/, '')}…` : s;

// ---------- the small panels ----------
const place = (id, draw) => U.panel(id, n => { const b = M.bill(n); return b ? { sub: `${b.name}, ${n}`, ...draw(b, n) } : null; }), shut = () => APP.close();
// The one place where the lead of a bill is chosen: from the bill, from Big Picture, from a hearing, from a coalition. For a bill nobody leads it says what the lead does first, and by when.
const firstStep = n => { const t = M.askDay(n), d = t == null ? -1 : M.dayOf(t); return d < 0 ? 'Whoever leads it asks for its hearings and has its testimony written.' : `Whoever leads it asks for a hearing. The last day to ask is ${d === 0 ? `today, ${M.time(t)}` : d === 1 ? 'tomorrow' : M.date(t)}.`; };
place('billmenu-lead', (b, n) => ({ title: b.leads.length ? M.leadSays(b) : 'Choose a lead', html: `${b.leads.length ? '' : `<p class="p-first">${esc(firstStep(n)).replace(/(\w{3}) (\d+) (\w+)\.$/, '$1&nbsp;$2&nbsp;$3.')}</p>`}${K.choices(n, false, b.leads.length ? true : 'bare')}` }));      // the title has asked it already
place('billmenu-name', (b, n) => { const held = M.nameHeld(b);
  return { title: 'Short name', html: `${held ? `<p class="u-note">“${esc(held)}”</p>${K.waitSay('bill', b.raw.id)}` : ''}${U.form(`name:${n}`, { ask: [{ key: 'name', label: 'What we call it', kind: 'text', value: held || (b.named ? b.name : ''), shared: true, note: `Without one it is called “${M.titled(b.raw)}”.` }], send: 'Save', then: shut,
    save: async v => { const t = v.name.trim(); if (t.length > 80) plain(`That is ${t.length} letters long. 80 is the most.`); if (t === (b.named ? b.name : '')) return null; const e = await A.rename(n, t); return e && !t && !e.held ? Object.assign(e, { say: `${n} has no short name now` }) : e; } })}`,
    after: () => { setTimeout(() => { const i = document.querySelector('#leaf .u-form input'); if (i && document.activeElement?.id === 'leaf-title') { i.focus({ preventScroll: true }); i.select(); } }, 60); } }; });

// ---------- issues ----------
/** a second issue, or off one that is not the first. The first one is moved with act.js moveIssue, which knows what else an issue brings along */
export async function also(n, id, on) {
  const b = M.bill(n), iss = (S.issues || []).find(x => x.id === id), lead = b.leadIds.length, pts = !!b.raw.talking_points?.length; await DB.setBillIssue(b.raw.id, id, on); saveStore();
  const got = on && !lead && (S.assignments[b.raw.id] || [])[0], words = on && !pts && !!b.raw.talking_points?.length;
  return { bill: n, on: `bi:${b.raw.id}:${id}`, say: [`${n} is ${on ? 'also on' : 'off'} “${iss?.name || 'that issue'}”`, got ? `${got === M.meId() ? 'You lead' : `${M.nameOfId(got)} leads`} it, since nobody did` : '', words ? 'It got the issue’s talking points' : ''].filter(Boolean).join('. '),
    back: async () => { await DB.setBillIssue(b.raw.id, id, !on); if (words) await DB.updateBill(b.raw.id, { talking_points: null, talking_points_edited_at: null }); if (got) await A.unlead(n, M.nameOfId(got)); saveStore(); } };
}
place('billmenu-issue', (b, n) => { const on = b.issues, rest = K.issueList().filter(x => !on.some(i => i.id === x.id));
  return { title: on.length > 1 ? 'Its issues' : 'Its issue', html: `${on.length ? `<ul class="billpage-rows">${on.map(i => `<li class="billmenu-row"><button type="button" class="billpage-link1" ${does('page', 'issue', i.slug || M.slug(i.name))}>${esc(i.name)}</button><button type="button" class="p-quiet" ${does('billmenu-off', n, i.id)}>Take it off</button></li>`).join('')}</ul>` : '<p>It is on no issue yet.</p>'}
    ${rest.length ? U.form(`issue:${n}`, { ask: [{ key: 'to', label: on.length ? 'Another issue' : 'Which issue?', kind: 'one', must: true, options: rest.map(x => [x.id, x.name]) }, ...(on.length ? [{ key: 'how', label: `And “${on[0].name}”?`, kind: 'one', value: 'move', options: [['move', 'Take it off that one'], ['also', 'Keep it on both']] }] : [])],
      send: on.length ? 'Save' : 'Put it there', save: v => v.how === 'also' ? also(n, v.to, true) : A.moveIssue(n, v.to), then: shut }) : ''}
    <button type="button" class="p-quiet" ${does('leaf', 'issue-new', n)}>New issue</button>` }; });

// ---------- coalitions ----------
/** put a bill into a coalition, or take it out. data.js changes the page's copy before it asks, so that is put back when it is refused */
export async function camp(n, id) {
  const b = M.bill(n), c = camps().find(x => x.id === id), had = inCamp(b).slice(), on = !had.includes(id), set = async v => { const was = inCamp(b).slice(); try { await DB.toggleCampaign(b.raw.id, id, v); } catch (x) { S.billCampaigns[b.raw.id] = was; throw x; } saveStore(); };
  await set(on); return { bill: n, on: `bc:${b.raw.id}:${id}`, say: `${n} is ${on ? 'with' : 'no longer with'} ${campName(c)}`, back: () => set(!on) };
}
place('coalition', (b, n) => { const on = inCamp(b);
  return { title: 'Coalitions', html: `<p>Which ones is this bill for?</p><ul class="billpage-rows">${camps().map(c => `<li><button type="button" class="billmenu-tick" role="checkbox" aria-checked="${on.includes(c.id)}" ${does('billmenu-camp', n, c.id)}><i>${on.includes(c.id) ? line('tick', 20, 3.4) : ''}</i><b>${esc(campName(c))}</b></button></li>`).join('')}</ul>${camps().length ? '' : '<p class="u-note">No coalition is set up yet.</p>'}` }; });

// ---------- mute ----------
async function mute(n) {
  const b = M.bill(n), on = !muted(b), set = async v => { await DB.mute(b.raw.id, v); saveStore(); }; await set(on);
  return { bill: n, on: `mu:${b.raw.id}`, say: on ? `${n} is muted for you until it gets a hearing` : `${n} is not muted any more`, back: () => set(!on) };
}
place('billmenu-mute', (b, n) => { let r = null; try { r = riskOf(b.raw); } catch { /* it has no deadline */ } const d = r?.deadline?.days, form = U.form(`mute:${n}`, { ask: [], note: 'It leaves your lists and sends you no alerts until it gets a hearing. Everybody else still has it.', send: 'Mute it anyway', save: () => mute(n), then: shut });
  return { title: 'Mute it?', html: `<p><b>It has no hearing yet, and ${d == null ? 'its deadline is near' : d ? `${few(d, 'day')} are left` : 'today is the last day'}.</b></p>${form}` }; });

// ---------- the stage, by hand ----------
const stageOf = v => v ? STAGE_LABEL[v] || v : '';
async function setStage(n, v) {
  const b = M.bill(n), was = b.raw.stage_override || null, now = v || null; if (!M.admin()) plain('Only an admin can correct the stage.'); if (was === now) return null; const stands = v => v ? `is set by hand to “${stageOf(v)}”` : 'follows the Capitol’s record';
  const set = async (x, base, say) => { const r = await DB.saveBillFields(b.raw.id, { stage_override: x }, { stage_override: base }); saveStore(); F.forgetAll(`log:${b.raw.id}`); if (r.conflicts.length) plain(say(r.conflicts[0].theirs)); };
  await set(now, was, v => `Somebody has changed the stage since you opened this. ${n} ${stands(v)} now. Nothing of yours was saved.`); return { bill: n, on: `st:${b.raw.id}`, say: now ? `${n} stands at “${stageOf(now)}” now, set by hand` : `${n} follows the Capitol’s record again`, back: () => set(was, now, v => `Somebody has changed the stage since. ${n} ${stands(v)} now. It was not taken back.`) };
}
place('billmenu-stage', (b, n) => !M.admin() ? { title: 'Only for admins', html: '' } : { title: 'Correct the stage', html: `<p>The Capitol’s record says <b>“${esc(stageOf(b.raw.stage) || 'nothing')}”</b>.${b.raw.stage_override ? ` It is set by hand to <b>“${esc(stageOf(b.raw.stage_override))}”</b>.` : ''}</p>${U.form(`stage:${n}`, {
  ask: [{ key: 'to', label: 'Where the bill really is', kind: 'one', value: b.raw.stage_override || '', options: [['', 'Automatic (what the Capitol says)'], ...STAGES] }], note: 'For everybody, until you set it back to Automatic. The Capitol’s own record is not changed.', send: 'Save', save: v => setStage(n, v.to), then: shut })}` });

// ---------- off our list ----------
place('billmenu-stop', (b, n) => { const l = b.leads.filter(p => p !== M.me()); return { title: 'Stop tracking it?', html: U.form(`stop:${n}`, { ask: [], note: `${l.length ? `${M.list(l)} ${l.length > 1 ? 'lead' : 'leads'} it. ` : ''}It leaves everybody’s list. You can undo it.`, send: 'Stop tracking it', save: () => A.untrack(n), then: () => { APP.close(true); APP.go('bills'); } }) }; });

// ---------- its address ----------
const address = n => location.href.split('#')[0] + L.write({ v: 'bill', a: n });
place('billmenu-copy', (b, n) => ({ title: 'Copy the link', html: `<label class="u-label" for="billmenu-url">Its address. It opens for anybody on the team.</label><input id="billmenu-url" class="billmenu-url" readonly value="${esc(address(n))}">`, after: el => { const i = el.querySelector('#billmenu-url'); setTimeout(() => { i.focus(); i.select(); }, 60); } }));

Object.assign(APP.verbs, {
  mute: n => { const b = M.bill(n), h = M.hearingsOf(n)[0]; if (muted(b)) return APP.change(() => mute(n), { stay: true });
    if (h) return APP.trouble({ plain: true, message: `${n} has a hearing in ${M.stopName(h.by)} ${M.dayOf(h.at) > 1 ? `on ${M.date(h.at)}` : M.day(h.at)}. It can be muted once that hearing is over.` });
    let r = null; try { r = riskOf(b.raw); } catch { /* it has no deadline */ } return r ? APP.leaf('billmenu-mute', n) : APP.change(() => mute(n), { stay: true }); },
  // A line that is missing says nothing: it stands there with its reason, as Mute does.
  'billmenu-stays': n => APP.trouble({ plain: true, message: staySay(n) || `${n} can go now. Press it again.` }),
  'billmenu-camp': (n, id) => APP.change(() => camp(n, id), { stay: true }),
  'billmenu-off': (n, id) => { const b = M.bill(n); return APP.change(() => b.issues[0]?.id === id && b.issues.length === 1 ? A.moveIssue(n, null) : also(n, id, false), { stay: true }); },
  'billmenu-link': async n => { try { await navigator.clipboard.writeText(address(n)); APP.tell(`The link to ${n} is copied`); } catch { APP.leaf('billmenu-copy', n); } },
});
['mute', 'billmenu-camp', 'billmenu-off'].forEach(APP.saves);
