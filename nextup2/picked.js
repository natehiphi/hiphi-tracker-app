// Next Up 2: one thing for several bills at once (R-451, SHAPE.md "Picking several"): a lead, our position, asked the chair, follow, a coalition. The boxes and the dark bar are list.js; here is what
// its buttons do. Anyone on the team may, as in v4 and v6 (R-106). Each bill is saved with the call its own page uses, so what is refused for one is refused here too, and one Undo takes all of it back.
// The bills stay picked after a save: often the next thing is for the same ones.
import { S } from '../staff6/data.js';
import * as M from './m.js';
import * as A from './act.js';
import * as AWAY from './awayui.js';
import * as U from './ui.js';
import * as D from './data2.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { mine, saveMine } from './keep.js';
import { LIST } from './list.js';

const { esc, does, line } = K, few = n => `${n} ${n === 1 ? 'bill' : 'bills'}`, these = n => n === 1 ? 'this bill' : `these ${n} bills`, clean = o => Object.keys(o).forEach(k => delete o[k]);
const ids = () => LIST.picked('bills'), bills = () => ids().map(M.bill).filter(Boolean), chosen = {};      // chosen: what is pressed in the open panel, not saved yet
/** how many of them have each thing: "You lead 2, nobody leads 1" */
const tally = (l, f) => { const m = new Map(); l.forEach(x => { const k = f(x); m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]); };
const away = l => { const seen = new Set(LIST.rows('bills').map(b => b.number)), n = l.filter(b => !seen.has(b.number)).length; return n ? ` ${n === 1 ? 'One of them is' : `${n} of them are`} not in the list you see.` : ''; };
const button = (say, off) => `<button type="button" class="btn main" ${does('picked-save')}${off ? ' disabled' : ''}>${esc(say)}${line('next', 28)}</button>`;
const save = async fn => { const e = await APP.change(fn, { stay: true }); if (e) { clean(chosen); APP.close(true); } else if (APP.leafOpen) APP.redraw(); };

// ---------- a lead ----------
// Whoever is chosen takes the place of the one who leads now, or leads with them. A bill that several lead keeps them all: nobody is taken off without being named.
const leadsNow = l => tally(l, b => !b.leads.length ? 'nobody' : b.leads.length > 1 ? 'several' : M.isLead(b) ? 'you' : b.leads[0]).map(([p, n]) => `${p === 'you' ? 'You lead' : p === 'nobody' ? 'Nobody leads' : p === 'several' ? 'Several people lead' : `${p} leads`} ${n}`);
const leaves = async n => { const got = [], b = M.bill(n), l = b.leads.slice(); try { for (const p of l) got.push(await A.unlead(n, p)); } catch (x) { for (const e of got.reverse()) await e.back?.().catch(() => {}); throw x; } return got.length ? { ...got.at(-1), back: async () => { for (const e of got.slice().reverse()) await e.back(); } } : null; };
// What an admin leads only whoever covers for them may take over (act.js mayLead): those stay as they are, and it is said.
const newLead = (b, p) => !M.mayLead(b) ? false : p === '' ? b.leads.length > 0 : !(M.isLead(b, p) && (chosen.with || b.leads.length === 1));
const lead = {
  draw() {
    const l = bills(), p = chosen.who, some = p != null && l.some(b => b.leads.length === 1 && b.leads[0] !== p), n = p == null ? 0 : l.filter(b => newLead(b, p)).length, fixed = l.filter(b => !M.mayLead(b)), both = p && l.some(b => b.leads.length > 1 && !M.isLead(b, p));
    const who = p === M.me() ? 'You lead' : p === '' ? 'Nobody leads' : `${p} leads`;
    return { title: `Who leads ${these(l.length)}?`, sub: `${leadsNow(l).map((x, i) => i ? x.replace(/^(You|Nobody|Several)/, w => w.toLowerCase()) : x).join(', ')} now.${away(l)}`,
      html: `${K.people('picked-who', '', null, q => AWAY.tileSay(q, true) || K.few(M.working().filter(b => M.isLead(b, q)).length, 'bill'), q => q === p)}<button type="button" class="p-quiet picked-none" aria-pressed="${p === ''}" ${does('picked-who', '', '')}>Take the lead off</button>${some && p ? `<div class="p-new"><div><p class="p-ask">Where somebody leads already</p><div class="stand" role="group" aria-label="Where somebody leads already"><button type="button" aria-pressed="${!chosen.with}" ${does('picked-with', '')}>${esc(p === M.me() ? 'You take over' : `${p} takes over`)}</button><button type="button" aria-pressed="${!!chosen.with}" ${does('picked-with', '1')}>They lead it together</button></div></div></div>` : ''}${both ? '<p class="u-note">Where several lead already, they all stay.</p>' : ''}${fixed.length ? `<p class="u-note">${esc(`${M.list(fixed.slice(0, 3).map(b => b.number))}${fixed.length > 3 ? ` and ${fixed.length - 3} more` : ''} ${fixed.length === 1 ? 'stays' : 'stay'} with ${M.list([...new Set(fixed.flatMap(b => b.leads))])}. Only ${M.list(M.covers(), 'or')} can take over what an admin leads.`)}</p>` : ''}`,
      foot: p == null ? button('Choose who leads', true) : n ? button(`${who} ${few(n)}`) : button(p === '' ? 'Nobody leads them now' : `${who} all of them already`, true) };
  },
  save() { const p = chosen.who, l = bills().filter(b => newLead(b, p)).map(b => b.number), who = p === M.me() ? 'You lead' : p === '' ? 'Nobody leads' : `${p} leads`;
    return U.many(n => `${who} ${few(n)}${p ? '' : ' now'}`, l, n => { const b = M.bill(n); return p === '' ? leaves(n) : A.lead(n, p, !chosen.with && b.leads.length === 1 && !M.isLead(b, p) || undefined); }); },
};

// ---------- our position ----------
const POS = [2, 1, 1.5, -1, -2, 0, 'm', null], says = p => p == null ? 'No position yet' : `${M.POSITION[p]}${p === 'm' ? ', no testimony' : ''}`;
const position = {
  draw() {
    const l = bills(), on = 'pos' in chosen, p = chosen.pos, n = on ? l.filter(b => b.position !== p).length : 0;
    return { title: `Our position on ${these(l.length)}`, sub: `Now: ${tally(l, b => M.POSITION[b.position]).map(([w, n]) => `${w} ${n}`).join(', ')}.${away(l)}`,
      html: `<div class="stand" role="group" aria-label="Our position">${POS.filter(x => x !== 1.5 || l.some(b => b.position === 1.5)).map(x => `<button type="button" aria-pressed="${on && p === x}" ${does('picked-pos', String(x))}>${esc(says(x))}</button>`).join('')}</div>`,
      foot: !on ? button('Choose our position', true) : n ? button(`${p == null ? 'Take the position off' : M.POSITION[p]}${p == null ? ' ' : ': '}${few(n)}`) : button('They have it already', true) };
  },
  save() { const p = chosen.pos; let held = 0; return U.many(n => `${p == null ? 'No position now on' : `“${M.POSITION[p]}” on`} ${few(n)}${held ? `. ${held === n ? (n === 1 ? 'It waits' : 'They wait') : `${held} ${held === 1 ? 'waits' : 'wait'}`} for an admin to say yes` : ''}`, bills().filter(b => b.position !== p).map(b => b.number), async n => { const e = await A.position(n, p); if (e?.held) held++; return e; }); },
};

// ---------- a coalition ----------
const camps = () => (S.campaigns || []).filter(c => !c.archived_at), inIt = (b, c) => (S.billCampaigns?.[b.id] || []).includes(c.id), nameC = c => c.public_name || c.name;
const coalition = {
  draw() {
    const l = bills(), c = camps().find(x => x.id === chosen.camp), n = c ? l.filter(b => inIt(b, c)).length : 0, out = l.length - n;
    return { title: `Which coalition for ${these(l.length)}?`, sub: `A bill can be in several.${away(l)}`,
      html: `<div class="picked-camps" role="radiogroup" aria-label="Coalition">${camps().map(x => { const k = l.filter(b => inIt(b, x)).length; return `<button type="button" class="fi-one" role="radio" aria-checked="${x === c}" ${does('picked-camp', x.id)}><span>${esc(nameC(x))}</span><em>${!k ? '' : k === l.length ? (k === 1 ? 'It is in it' : 'All are in it') : `${k} in it`}</em></button>`; }).join('')}</div>`,
      foot: !c ? button('Choose a coalition', true) : `${out ? button(`Put ${few(out)} in ${nameC(c)}`) : ''}${n ? `<button type="button" class="btn ${out ? 'second' : 'main'}" ${does('picked-out')}>Take ${few(n)} out${out ? '' : ` of ${esc(nameC(c))}`}</button>` : ''}` };
  },
  save(on = true) { const c = camps().find(x => x.id === chosen.camp), l = bills().filter(b => inIt(b, c) !== on); return D.setCoalition(l.map(b => b.id), c.id, on, `${few(l.length)} ${l.length === 1 ? 'is' : 'are'} ${on ? 'in' : 'out of'} ${nameC(c)} now`); },
};

// ---------- asked the chair ----------
// Only the ones that are picked: an email that would ask about other bills too is not what was said here.
const askJob = n => M.jobsFor(n).find(j => M.asking(j) && !j.done);
const only = async j => { const o = mine(), was = o.also?.[j.id]; (o.also ||= {})[j.id] = Object.fromEntries(M.alsoAsk(j).map(x => [x.id, false])); try { return await A.finish(j.id); } finally { if (was) o.also[j.id] = was; else delete o.also[j.id]; saveMine(); } };
const PANELS = { lead, position, coalition };
U.panel('picked', what => PANELS[what] && LIST.now() === 'bills' && bills().length ? PANELS[what].draw() : null);
const fill = f => { f(); APP.redraw(); };
Object.assign(APP.verbs, {
  'picked-open': what => { clean(chosen); chosen.what = what; APP.leaf('picked', what); },
  'picked-who': (_, p) => fill(() => { chosen.who = p; }), 'picked-with': on => fill(() => { chosen.with = !!on; }), 'picked-pos': p => fill(() => { chosen.pos = p === 'null' ? null : p === 'm' ? 'm' : +p; }), 'picked-camp': c => fill(() => { chosen.camp = camps().find(x => String(x.id) === c)?.id; }),
  'picked-save': () => save(() => PANELS[chosen.what].save()), 'picked-out': () => save(() => coalition.save(false)),
  'picked-asked': () => {
    const l = bills(), to = l.filter(b => askJob(b.number)), rest = l.length - to.length; if (!to.length) return APP.tell(l.length === 1 ? 'It needs no hearing asked for now' : 'None of them needs a hearing asked for now');
    return APP.change(() => U.many(n => `The chair was asked about ${few(n)}${rest ? `. ${rest} ${rest === 1 ? 'needs' : 'need'} nothing asked now` : ''}`, to.map(b => b.number), n => { const j = askJob(n); return j ? only(j) : null; }), { stay: true });
  },
  // Follow is for oneself. Bills one leads are one's own already, and one that is followed cannot be followed twice.
  'picked-follow': on => { const yes = on !== 'off', l = bills().filter(b => !M.isLead(b) && M.follows(b) !== yes).map(b => b.number); if (!l.length) return APP.tell('You lead or follow all of them already'); return APP.change(() => U.many(n => yes ? `You follow ${few(n)} more. They are in Yours now` : `You no longer follow ${few(n)}`, l, n => A.follow(n, yes)), { stay: true }); },
});
['picked-save', 'picked-out', 'picked-asked', 'picked-follow'].forEach(APP.saves);
/** what the bar offers for the ones that are picked */
export const offers = keys => { const l = keys.map(M.bill).filter(Boolean), followed = l.some(b => M.follows(b)) && l.every(b => M.follows(b) || M.isLead(b));
  return [{ say: APP.phone.matches ? 'Lead' : 'Choose a lead', press: ['picked-open', 'lead'] }, { say: APP.phone.matches ? 'Position' : 'Our position', press: ['picked-open', 'position'] }, { say: followed ? 'Unfollow' : 'Follow', press: ['picked-follow', followed ? 'off' : 'on'] }, { say: 'Asked the chair', press: ['picked-asked'] }, { say: 'Coalition', press: ['picked-open', 'coalition'] }]; };
LIST.def('bills').pick = offers;

// ---------- in the list itself: More, Change in the list ----------
// A choice in a row is saved at once, with Undo. Where several lead a bill, its own page says who goes and who stays.
const select = (what, b, name, now, l) => `<span class="li-edit picked-in"><select data-a="${esc(b.number)}" data-b="${what}" aria-label="${esc(`${name}, ${b.name}`)}">${l.map(([v, w]) => `<option value="${esc(v)}"${v === now ? ' selected' : ''}>${esc(w)}</option>`).join('')}</select></span>`;
const col = k => LIST.def('bills').cols.find(c => c.key === k);
LIST.def('bills').change = 'Change the lead or our position in any row';
col('lead').edit = b => b.leads.length > 1 || !M.mayLead(b) ? '' : select('lead', b, 'Lead', b.leads[0] || '', [['', 'No lead'], ...[M.me(), ...M.people().filter(p => p !== M.me())].map(p => [p, p === M.me() ? 'You' : p])]);
col('side').edit = b => select('side', b, 'Our position', String(b.position), POS.filter(x => x !== 1.5 || b.position === 1.5).map(x => [String(x), M.POSITION[x]]));
document.addEventListener('change', async ev => {
  const x = ev.target; if (!x.matches?.('.picked-in select')) return; const n = x.dataset.a, b = M.bill(n), v = x.value;
  const e = await APP.change(() => x.dataset.b === 'lead' ? (v ? A.lead(n, v, b.leads.length === 1 || undefined) : A.unlead(n, b.leads[0])) : A.position(n, v === 'null' ? null : v === 'm' ? 'm' : +v), { stay: true, el: x }); if (!e) { const i = [...x.options].findIndex(o => o.defaultSelected); x.selectedIndex = i; }
});
