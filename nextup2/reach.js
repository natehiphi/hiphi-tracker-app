// Next Up 2: how a teammate is reached, and the words Staff v6 writes on a bill. No drawing, nothing saved.
import { S, DEMO } from '../staff6/data.js';
import { codesOf } from '../staff6/model.js';
import { idOf, active } from './build.js';
import * as M from './m.js';

// Where one kind of alert reaches a person: what they ticked (advocates.prefs.route, 199), else the older switches (workflow, slack_dm).
// key: the tracker's own name for the kind; old: the older switch that turned it off.
const places = (a, key, old) => { const r = a?.prefs?.route?.[key]; return Array.isArray(r) ? r : (a?.prefs?.workflow || {})[old || key] === false ? [] : [a?.slack_dm !== false ? 'slack' : 'email']; };
// On Slack only if the tracker knows them there and steps go by Slack at all; otherwise which of the two it is cannot be said from here.
const unsure = a => (!!a?.slack_checked_at && !a.slack_user_id) || S.slackCfg?.workflow_dm === false;
/** how(name, 'chat') -> 'on Slack', 'by email', 'by Slack or email' when it is not sure, or '' when they have turned that alert off */
export const how = (who, key, old) => { if (DEMO) return 'on Slack'; const a = (S.advocates || []).find(x => x.id === idOf(who)), l = places(a, key, old); return l.includes('slack') ? unsure(a) ? 'by Slack or email' : 'on Slack' : l.includes('email') ? 'by email' : ''; };

// Who a message on a bill reaches, by the database's own rule (queue_message_dms, migration 210; issue_people, 195): the leads, the followers, the owner, helpers
// and followers of its issues, and whoever wrote there in the last 30 days; none of these on a bill we only monitor; and always anybody named with @. Never the
// writer, never somebody whose alerts for messages are off, and whoever muted the bill only when named.
// That somebody muted a bill is their own setting: it is said that it can be so, never who, so no name of theirs leaves this function.
/** -> { gets, off (left out: alerts off), monitor, muted (somebody is left out who muted the bill and is not named), mutable (who muted it could not be read, and somebody gets it who is not named) } */
export function reach(n, typed = '') {
  const b = M.bill(n), me = M.me(), monitor = b.position === 'm', named = M.namedIn(typed);
  const writers = M.talk(n).filter(t => M.now() - t.at < 30 * 24).map(t => t.who);
  const all = [...new Set([...onBill(b, writers), ...named])].filter(p => p !== me && p !== 'Someone' && active(idOf(p)));
  const mutes = (S.mutedBy?.[b.raw.id] || []).map(M.nameOfId), off = all.filter(p => !on(p)), quiet = all.filter(p => on(p) && mutes.includes(p) && !named.includes(p)), gets = all.filter(p => on(p) && !quiet.includes(p));
  return { gets, off, monitor, muted: quiet.length > 0, mutable: !S.mutedBy && gets.some(p => !named.includes(p)) };
}
// The people on a bill who are told of a message there without being named: nobody on a bill we only monitor.
function onBill(b, writers) {
  if (b.position === 'm') return [];
  const issues = (S.billIssues || []).filter(x => x.bill_id === b.raw.id).map(x => (S.issues || []).find(i => i.id === x.issue_id)).filter(i => i && !i.archived_at);
  const theirs = issues.flatMap(i => [i.owner_id, ...(S.issueHelpers || []).filter(h => h.issue_id === i.id).map(h => h.advocate_id), ...(S.issueFollowers?.[i.id] || [])]).filter(Boolean).map(M.nameOfId);
  return [...b.leads, ...b.followers, ...theirs, ...writers];
}
// The practice copy takes everybody's alerts as on. The database reads the older switch first, then what was ticked (how).
const on = p => DEMO || (S.advocates || []).find(a => a.id === idOf(p))?.prefs?.workflow?.chat !== false && !!how(p, 'chat');
/** is this message yours to read? The same rule its writer is told (reach), so what the sender reads and what you see agree (R-440: "Goes by Slack or email to Kris", and nothing for Kris here). Named: always. */
export function forMe(t) {
  const me = M.me(); if (t.who === me) return false; if (t.to.includes(me)) return true; if (M.namedOnly(t)) return false;
  const b = M.bill(t.bill); if (!b || !on(me) || S.mutes?.has(b.raw.id) || (S.mutedBy?.[b.raw.id] || []).some(id => M.nameOfId(id) === me)) return false;
  return onBill(b, M.talk(t.bill).filter(x => x.at <= t.at && t.at - x.at < 30 * 24).map(x => x.who)).includes(me);
}
export const offWords = l => l.length ? `${M.list(l)} ${l.length > 1 ? 'have' : 'has'} alerts for messages off.` : '';
/** who is left out, and why: alerts off by name, a muted bill without one */
export const leftOut = ({ off, muted, mutable }) => [muted || mutable ? 'Somebody who muted this bill gets it only if you name them.' : '', offWords(off)].filter(Boolean).join(' ');
/** the line by a message box, before anything is sent */
export function reachWords({ gets, off, muted, monitor, mutable }) {
  const to = gets.length ? `Goes by Slack or email to ${M.list(gets)}, and anyone you name with @.${monitor ? ' We only monitor this bill, so nobody else is told.' : ''}`
    : monitor && !off.length ? 'We only monitor this bill, so nobody is told unless you name them with @.'
    : off.length || muted ? 'Nobody gets a message about this. You can name somebody else with @.'
    : 'Nobody else gets this yet. Name someone with @ and it goes to them by Slack or email.';
  return [to, leftOut({ off, muted, mutable })].filter(Boolean).join(' ');
}

// The line "Testimony not filed for the Senate Commerce hearing Mon 3/16" is how both apps know a letter was not filed, so it must be the same to the letter.
// These are staff6/steps.js's own short names (COMMITTEES) and its own wording (noFileTitle); that file draws screens, so it is not loaded here. tests/nextup2_live.py compares the two.
const SHORT = { AGR: 'HAgriculture', CAA: 'HCulture and Arts', CPC: 'HConsumer Protection', ECD: 'HEconomic Development', EDN: 'HEducation', EEP: 'HEnergy and Environment', FIN: 'HFinance', HED: 'HHigher Education', HLT: 'HHealth', HSG: 'HHousing', HSH: 'HHuman Services', JHA: 'HJudiciary', LAB: 'HLabor', LMG: 'HLegislative Management', PBS: 'HPublic Safety', TOU: 'HTourism', TRN: 'HTransportation', WAL: 'HWater and Land', AEN: 'SAgriculture and Environment', CPN: 'SCommerce', EDT: 'SEconomic Development', EDU: 'SEducation', EIG: 'SEnergy', GVO: 'SGovernment Operations', HHS: 'SHealth and Human Services', HOU: 'SHousing', HWN: 'SHawaiian Affairs', JDC: 'SJudiciary', LBT: 'SLabor', PSM: 'SPublic Safety', TRS: 'STransportation', WAM: 'SWays and Means', WLA: 'SWater and Land', TCA: 'STransportation and Culture', WTL: 'SWater and Land', HRE: 'SHigher Education' };
/** committees of earlier years: 'S' + its name */
export const OLD = { TCA: 'STransportation and Culture and the Arts', WTL: 'SWater and Land', HRE: 'SHigher Education' };
const one = c => { const k = c.toUpperCase(), t = SHORT[k], row = S.committees?.[k], ch = row?.chamber || (t ? t[0] : ''), name = t ? t.slice(1) : row ? String(row.name || k).replace(/\s*&\s*/g, ' and ') : c; return `${ch === 'H' ? 'House ' : ch === 'S' ? 'Senate ' : ''}${name}`; };
export const committeeWords = code => { const l = codesOf(code).map(one); return l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`; };
export const notFiledLine = (code, at) => `Testimony not filed for the ${committeeWords(code) || code} hearing${at ? ' ' + new Date(at).toLocaleDateString('en-US', { timeZone: 'Pacific/Honolulu', weekday: 'short', month: 'numeric', day: 'numeric' }).replace(',', '') : ''}`;
