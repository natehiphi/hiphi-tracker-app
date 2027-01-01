// Next Up 2, Setup: issues and coalitions (R-451). A coalition: who has it, the words that find its bills, its Slack channel. An issue: our position on it, what it belongs with, joining two that are one, putting it away.
// The saves are v6's (staff6/setup.js, staff6/issuepage.js), each after the row was read again.
import * as M from './m.js';
import * as U from './ui.js';
import * as S2 from './setup_parts.js';
import { campShort } from './links.js';
import { S, DB, DEMO } from '../staff6/data.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { saveStore } from './keep.js';
import { alike } from './data2.js';
const { esc, does } = K, { few, stop, cap, called } = S2, person = id => (S.advocates || []).find(a => a.id === id) || null, has = id => { const a = person(id); return a && a.is_active !== false ? M.nameOfId(id) : ''; };
const issue = id => (S.issues || []).find(i => i.id === id) || null, coal = id => (S.campaigns || []).find(c => c.id === id) || null, byName = (a, b) => a.name.localeCompare(b.name), live = () => (S.issues || []).filter(i => !i.archived_at).sort(byName);
const billsOn = i => { const l = new Set((S.billIssues || []).filter(x => x.issue_id === i.id).map(x => x.bill_id)); return (S.bills || []).filter(b => l.has(b.id)); }, linked = i => (S.billIssues || []).filter(x => x.issue_id === i.id).length, num = b => String(b.bill_number).replace(/^([A-Z]+)0*(\d)/, '$1 $2');
const now = async (table, id, cols) => { const r = table === 'issues' ? issue(id) : coal(id); if (DEMO || !r) return r; const { data, error } = await S.supa.from(table).select(cols.join(',')).eq('id', id).maybeSingle(); if (error) throw error; if (!data) stop('That is not there any more. Reload the page.'); return data; };
const part = (r, l) => Object.fromEntries(l.map(k => [k, r[k] ?? null])), LATE = 'Somebody changed this a moment ago. You see it as it is now, and nothing was saved.';
/** One way to change a row: read again, compared with what the page showed, saved, and an Undo that leaves alone what somebody has changed since. A stamp (…_at) is compared only by whether it is there. */
const like = (a, b) => Object.keys(b).every(k => /_at$/.test(k) ? !a[k] === !b[k] : alike(a[k] ?? null, b[k] ?? null));
async function change(table, id, patch, say) {
  const r = table === 'issues' ? issue(id) : coal(id), cols = Object.keys(patch), was = part(r, cols), put = async p => { const old = part(r, cols); try { await (table === 'issues' ? DB.updateIssue(id, p) : DB.saveCampaign(id, p)); } catch (e) { Object.assign(r, old); throw e; } if (table !== 'issues' && S.triage) S.triage.rows = null; saveStore(); };
  const n = part(await now(table, id, cols), cols); if (!like(n, was)) { Object.assign(r, n); stop(LATE); } if (like(was, patch)) return null; await put(patch);
  return { on: `${table}:${id}:${cols.join()}`, say, issue: table === 'issues' ? r.name : undefined, back: async () => { const x = part(await now(table, id, cols), cols); if (!like(x, patch)) { Object.assign(r, x); stop('Somebody has changed this since. Nothing was taken back.'); } await put(was); } };
}

// Copied from staff6/issues.js (relatedOf, againstStance), so that v6's screens do not load with it: what the tracker found belongs together, and what the team said about it, which always wins.
const partner = (l, i) => l.issue_a === i.id ? l.issue_b : l.issue_b === i.id ? l.issue_a : null;
const relatedOf = i => { const found = new Set((S.issueLinks || []).map(l => partner(l, i)).filter(Boolean)), said = o => (S.issueLinkChoices || []).find(c => partner(c, i) === o.id), on = [], off = []; for (const o of live()) { if (o.id === i.id) continue; const c = said(o); if (c ? c.related : found.has(o.id)) on.push({ o }); else if (c && found.has(o.id)) off.push({ o }); } return { on, off }; };
const FOR = /^(strongly_support|support|support_amend)$/, AGAINST = /^(strongly_oppose|oppose)$/, againstStance = (i, l) => i.stance === 'support' ? l.filter(b => AGAINST.test(b.position)) : i.stance === 'oppose' ? l.filter(b => FOR.test(b.position)) : [];

// ---------- the list ----------
const kinds = () => { const l = live().length, old = (S.issues || []).length - l; return [['coalitions', 'Coalitions', (S.campaigns || []).length], ['issues', 'Issues', l], ...(old || APP.at.q?.show === 'archived' ? [['archived', 'Put away', old]] : [])]; };
const coalRow = c => { const n = (c.keywords || []).length, who = has(c.owner_id), none = !who && (c.owner_id ? 'Its owner is turned off' : 'Nobody owns it'); return [`${called(c)}${campShort(c) ? `, ${campShort(c)}` : ''}`, [who && `${who} owns it`, `${few(n, 'search word')} ${n === 1 ? 'brings' : 'bring'} in its bills`, c.slack_channel].filter(Boolean).join(', '), ['leaf', 'setup-coalition', c.id], { need: none }]; };
const issueRow = i => { const n = billsOn(i).length, odd = againstStance(i, billsOn(i)).length; return [i.name, [cap(few(n, 'bill')), has(i.owner_id) && `${has(i.owner_id)} owns it`, odd && `on ${few(odd, 'bill')} we ${i.stance === 'support' ? 'oppose, though we support' : 'support, though we oppose'} the issue`].filter(Boolean).join(', '), ['leaf', 'setup-issue', i.id]]; };
let typed = '';      // what is typed to find an issue in the list of all of them
const finder = l => l.length > 12 ? `<input type="search" class="s2-find" placeholder="Find an issue" aria-label="Find an issue" autocomplete="off" value="${esc(typed)}">` : '', plain = t => t.normalize('NFD').replace(/[\u0300-\u036f‘’ʻ']/g, '').toLowerCase();
const sift = el => { const b = el.querySelector('.s2-find'); if (!b) return; const w = plain(b.value.trim()); let n = 0; el.querySelectorAll('.s2-rows li').forEach(li => { li.hidden = !!w && !plain(li.querySelector('b').textContent).includes(w); if (!li.hidden) n++; }); el.querySelector('.s2-none').hidden = n > 0; };
document.addEventListener('input', ev => { if (!ev.target.matches?.('.s2-find')) return; typed = ev.target.value; sift(ev.target.closest('.ln-open') || document); });
export const line = { key: 'records', name: 'Issues and coalitions', say: () => { const n = (S.campaigns || []).filter(c => !has(c.owner_id)).length; return `${few(live().length, 'issue')}, ${few((S.campaigns || []).length, 'coalition')}${n ? `, ${n} that nobody owns` : ''}`; },
  draw: () => { const l = kinds(), k = S2.shown(l); if (k === 'coalitions') { const c = S.campaigns || []; return `${S2.choose(l)}${c.length ? S2.rows(c.slice().sort((a, b) => called(a).localeCompare(called(b))).map(coalRow)) : '<p class="s2-p">No coalition is set up yet.</p>'}`; }
    const i = k === 'issues' ? live() : (S.issues || []).filter(x => x.archived_at).sort(byName); return `${S2.choose(l)}${finder(i)}${S2.rows(i.map(issueRow))}<p class="s2-p s2-none"${i.length ? ' hidden' : ''}>${i.length ? 'No issue has this in its name.' : 'No issue is put away.'}</p>`; }, after: sift };

// ---------- a coalition ----------
const splitWords = t => [...new Set(t.split(',').map(x => x.trim()).filter(Boolean))];
U.panel('setup-coalition', id => { const c = coal(id); if (!c) return null; const act = (S.advocates || []).filter(a => a.is_active !== false).sort((a, b) => a.full_name.localeCompare(b.full_name)), off = c.owner_id && !has(c.owner_id) && person(c.owner_id);
  return { title: called(c), sub: has(c.owner_id) ? `${has(c.owner_id)} owns it.` : off ? `${M.nameOfId(off.id)} owns it, and is turned off.` : 'Nobody owns it.', html: U.form(`setup-coalition:${id}`, { ask: [
    { key: 'owner', label: 'Who owns it', kind: 'one', value: c.owner_id || '', options: [['', 'Nobody'], ...(off ? [[off.id, `${M.nameOfId(off.id)} (turned off)`]] : []), ...act.map(a => [a.id, M.nameOfId(a.id)])], note: 'Gets every new bill that is put under it. Bills that somebody leads already stay with them.' },
    { key: 'words', label: 'Search words that bring in its bills', kind: 'long', value: (c.keywords || []).join(', '), note: 'With commas between them. A piece of a word finds longer ones: fluorid finds fluoride and fluoridation.' },
    { key: 'channel', label: 'Channel in Slack', kind: 'text', value: c.slack_channel || '', note: 'Its hearings are posted there too. Empty: nowhere.' }], send: 'Save', then: () => APP.back(),
    save: async v => await change('campaigns', id, { owner_id: v.owner || null, slack_channel: v.channel.trim() || null, keywords: splitWords(v.words) }, `${called(c)} is saved`) || { quiet: true, on: `campaigns:${id}`, say: 'Nothing was different' } }) }; });

// ---------- an issue ----------
const SIDES = [['support', 'We support it'], ['oppose', 'We oppose it'], ['mixed', 'Some for, some against'], ['', 'No position']], against = i => { const l = againstStance(i, billsOn(i)); return !l.length ? '' : `<p class="s2-p s2-under">${esc(`${l.length === 1 ? 'One bill goes' : `${l.length} bills go`} against it:`)} ${l.slice(0, 4).map(b => `<button type="button" class="link" ${does('page', 'bill', num(b))}>${esc(num(b))}</button>`).join(', ')}${l.length > 4 ? esc(` and ${l.length - 4} more`) : ''}. Every bill keeps its own position.</p>`; };
const position = i => `${S2.head('Our position on the whole issue')}<div class="u-chips s2-choose" role="group" aria-label="Our position on the whole issue">${SIDES.map(([v, w]) => `<button type="button" class="u-chip" aria-pressed="${(i.stance || '') === v}" ${does('setup-side', i.id, v)}>${esc(w)}</button>`).join('')}</div>${against(i)}`;
const related = i => { const { on, off } = relatedOf(i), have = new Set(on.map(x => x.o.id)), rest = live().filter(x => x.id !== i.id && !have.has(x.id)), was = new Set(off.map(x => x.o.id));
  return `${S2.head('Belongs with', on.length ? '' : 'No other issue yet.')}${on.length ? `<ul class="s2-moves s2-with">${on.map(({ o }) => `<li><button type="button" class="link" ${does('leaf', 'setup-issue', o.id)}>${esc(o.name)}</button>${S2.button('Take apart', ['setup-with', i.id, `${o.id}|off`], { label: `Take ${o.name} apart from ${i.name}` })}</li>`).join('')}</ul>` : ''}
    <select class="s2-pick s2-add" data-with="${esc(i.id)}" aria-label="Another issue it belongs with"><option value="">Add an issue about the same thing</option>${rest.sort((a, b) => (b.category === i.category) - (a.category === i.category) || byName(a, b)).map(x => `<option value="${esc(x.id)}">${esc(x.name)}${was.has(x.id) ? ' (taken apart before)' : ''}</option>`).join('')}</select>`; };
U.panel('setup-issue', id => { const i = issue(id); if (!i) return null; const n = billsOn(i).length;
  if (i.archived_at) return { title: i.name, sub: `Put away ${M.when(M.toT(i.archived_at))}.`, html: `<p class="s2-p">${linked(i) ? `It still has ${few(linked(i), 'bill')}.` : 'It has no bills. If it was joined with another issue, its bills are there and stay there.'}</p><div class="s2-acts">${S2.button('Bring it back', ['setup-back', i.id], { main: true })}</div>` };
  return { title: i.name, sub: `${cap(few(n, 'bill'))}. ${has(i.owner_id) ? `${has(i.owner_id)} owns it.` : 'Nobody owns it.'}`, html: `${APP.at?.v === 'issue' ? '' : `<div class="s2-acts s2-first">${S2.button('Open the issue', ['page', 'issue', i.slug || M.slug(i.name)])}</div>`}${position(i)}${related(i)}${S2.head('Tidy up')}<div class="s2-acts">${S2.button('Join it with another', ['leaf', 'setup-join', i.id])}${S2.button('Put it away', ['leaf', 'setup-archive', i.id])}</div>` }; });
S2.step('setup-archive', id => { const i = issue(id), n = i && linked(i); return i && !i.archived_at ? { title: `Put ${i.name} away?`, says: `It leaves every list of issues.${n ? ` Its ${few(n, 'bill')} ${n === 1 ? 'stays as it is' : 'stay as they are'}, and whoever follows only the issue does not hear of ${n === 1 ? 'it' : 'them'} any more.` : ''}`, note: 'You can bring it back at any time, with its bills. If it is the same as another issue, join the two instead.', send: `Put ${i.name} away`, save: () => change('issues', id, { archived_at: new Date().toISOString() }, `${i.name} is put away`) } : null; });

// Joining two has no way back: the bills and followers move, and the issue that is left goes away. What stays behind on it is said as well.
const behind = i => [i.goal && 'its goal', i.talking_points?.length && few(i.talking_points.length, 'talking point'), (n => n && few(n, 'helper'))((S.issueHelpers || []).filter(h => h.issue_id === i.id).length)].filter(Boolean);
async function join(from, into) {
  const a = issue(from), b = issue(into), shown = linked(a); if (!DEMO) {
    const [r, l] = await Promise.all([S.supa.from('issues').select('id,name,archived_at').in('id', [from, into]), S.supa.from('bill_issues').select('bill_id').eq('issue_id', from)]); if (r.error || l.error) throw r.error || l.error;
    const gone = [a, b].find(x => { const y = (r.data || []).find(z => z.id === x.id); return !y || y.archived_at; }); if (gone) stop(`${gone.name} has been put away in the meantime. Nothing was joined.`);
    if (l.data.length !== shown) { await DB.loadIssues(); stop(`${a.name} has ${few(l.data.length, 'bill')} now, not ${shown}. Look at the list again. Nothing was joined.`); }
  }
  await S2.saying(DB.mergeIssues(from, into)); const x = issue(from); if (x && !x.archived_at) x.archived_at = new Date().toISOString(); saveStore(); return { on: `join:${from}`, say: `${a.name} is part of ${b.name} now${shown ? `, with ${few(shown, 'bill')}` : ''}` };
}
S2.step('setup-join', id => { const i = issue(id); if (!i || i.archived_at) return null; const l = billsOn(i), n = linked(i), left = behind(i), to = K.drafts[`f:setup-join:${id}:into`], b = to && issue(to), here = b ? new Set(billsOn(b).map(x => x.id)) : new Set();
  return { title: `Join ${i.name} with another issue`, says: b ? `${n ? `${cap(few(n, 'bill'))} and everybody who follows` : 'Everybody who follows'} ${i.name} ${n ? 'move' : 'moves'} to ${b.name}, and ${i.name} is put away. This cannot be taken back.` : `Choose the issue that stays. ${n ? `${cap(few(n, 'bill'))} and everybody who follows ${i.name} move` : `Everybody who follows ${i.name} moves`} there, and ${i.name} is put away. This cannot be taken back.`,
    moves: l.map(x => [`${x.nickname || M.bill(num(x))?.name || 'A bill'}, ${num(x).replace(' ', '\u00a0')}`, !b ? 'Moves' : here.has(x.id) ? 'Is there already' : `To ${b.name}`]).concat(left.length ? [[cap(M.list(left)), `Not moved: stays with ${i.name}`]] : []),      // the list stands there before the choice, so that the choice does not move under the hand
    ask: [{ key: 'into', label: 'The issue that stays', kind: 'one', must: true, value: '', options: live().filter(x => x.id !== id).sort((x, y) => (y.category === i.category) - (x.category === i.category) || byName(x, y)).map(x => [x.id, x.name]) }],
    send: v => v.into ? `Join it with ${issue(v.into)?.name}` : 'Join them', save: v => join(id, v.into), then: () => APP.close() }; });

document.addEventListener('change', ev => {
  if (ev.target.dataset?.with && ev.target.value) return void APP.verbs['setup-with'](ev.target.dataset.with, `${ev.target.value}|on`);
  if (/^setup-join:/.test(ev.target.dataset?.f || '')) APP.redraw();      // what changes is said for the issue that was chosen
});
const pairOf = (a, b) => { const [x, y] = String(a) < String(b) ? [a, b] : [b, a]; return (S.issueLinkChoices || []).find(c => c.issue_a === x && c.issue_b === y) || null; }, isWith = (i, o) => relatedOf(i).on.some(x => x.o.id === o.id);
Object.assign(APP.verbs, {
  'setup-side': (id, v) => K.stay(() => change('issues', id, { stance: v || null }, `${issue(id).name}: ${v ? low(SIDES.find(x => x[0] === v)[1]) : 'no position'} now`)),
  // One row for each pair (issue_link_choices): it is changed and never taken out, so that it holds against what the tracker itself finds.
  'setup-with': (id, to) => { const [o, w] = to.split('|'), a = issue(id), b = issue(o), on = w === 'on', set = async v => { await DB.setIssueLink(a.id, b.id, v); saveStore(); };
    return K.stay(async () => { if (isWith(a, b) === on) return null; await set(on); return { on: `with:${[id, o].sort().join()}`, issue: a.name, say: on ? `${a.name} and ${b.name} belong together` : `${a.name} and ${b.name} are apart`, back: async () => { if (!!pairOf(a.id, b.id)?.related !== on) stop('Somebody has changed this since. Nothing was taken back.'); await set(!on); } }; }); },
  'setup-back': id => K.stay(() => change('issues', id, { archived_at: null }, `${issue(id).name} is back in the list`)),
});
function low(s) { return s.replace(/^./, c => c.toLowerCase()); }
['setup-side', 'setup-with', 'setup-back'].forEach(APP.saves);
