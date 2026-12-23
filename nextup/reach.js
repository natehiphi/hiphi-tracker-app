// Next Up: how a teammate is reached, and the words Staff v6 writes on a bill. No drawing, nothing saved.
import { S, DEMO } from '../staff6/data.js';
import { codesOf } from '../staff6/model.js';
import { idOf } from './build.js';

// Where one kind of alert reaches a person: what they ticked (advocates.prefs.route, 199), else the older switches (workflow, slack_dm).
// key: the tracker's own name for the kind; old: the older switch that turned it off.
const places = (a, key, old) => { const r = a?.prefs?.route?.[key]; return Array.isArray(r) ? r : (a?.prefs?.workflow || {})[old || key] === false ? [] : [a?.slack_dm !== false ? 'slack' : 'email']; };
// On Slack only if the tracker knows them there and steps go by Slack at all; otherwise which of the two it is cannot be said from here.
const unsure = a => (!!a?.slack_checked_at && !a.slack_user_id) || S.slackCfg?.workflow_dm === false;
/** how(name, 'chat') -> 'on Slack', 'by email', 'by Slack or email' when it is not sure, or '' when they have turned that alert off */
export const how = (who, key, old) => { if (DEMO) return 'on Slack'; const a = (S.advocates || []).find(x => x.id === idOf(who)), l = places(a, key, old); return l.includes('slack') ? unsure(a) ? 'by Slack or email' : 'on Slack' : l.includes('email') ? 'by email' : ''; };

// The line "Testimony not filed for the Senate Commerce hearing Mon 3/16" is how both apps know a letter was not filed, so it must be the same to the letter.
// These are staff6/steps.js's own short names (COMMITTEES) and its own wording (noFileTitle); that file draws screens, so it is not loaded here. tests/nextup_live.py compares the two.
const SHORT = { AGR: 'HAgriculture', CAA: 'HCulture and Arts', CPC: 'HConsumer Protection', ECD: 'HEconomic Development', EDN: 'HEducation', EEP: 'HEnergy and Environment', FIN: 'HFinance', HED: 'HHigher Education', HLT: 'HHealth', HSG: 'HHousing', HSH: 'HHuman Services', JHA: 'HJudiciary', LAB: 'HLabor', LMG: 'HLegislative Management', PBS: 'HPublic Safety', TOU: 'HTourism', TRN: 'HTransportation', WAL: 'HWater and Land', AEN: 'SAgriculture and Environment', CPN: 'SCommerce', EDT: 'SEconomic Development', EDU: 'SEducation', EIG: 'SEnergy', GVO: 'SGovernment Operations', HHS: 'SHealth and Human Services', HOU: 'SHousing', HWN: 'SHawaiian Affairs', JDC: 'SJudiciary', LBT: 'SLabor', PSM: 'SPublic Safety', TRS: 'STransportation', WAM: 'SWays and Means', WLA: 'SWater and Land', TCA: 'STransportation and Culture', WTL: 'SWater and Land', HRE: 'SHigher Education' };
/** committees of earlier years: 'S' + its name */
export const OLD = { TCA: 'STransportation and Culture and the Arts', WTL: 'SWater and Land', HRE: 'SHigher Education' };
const one = c => { const k = c.toUpperCase(), t = SHORT[k], row = S.committees?.[k], ch = row?.chamber || (t ? t[0] : ''), name = t ? t.slice(1) : row ? String(row.name || k).replace(/\s*&\s*/g, ' and ') : c; return `${ch === 'H' ? 'House ' : ch === 'S' ? 'Senate ' : ''}${name}`; };
export const committeeWords = code => { const l = codesOf(code).map(one); return l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`; };
export const notFiledLine = (code, at) => `Testimony not filed for the ${committeeWords(code) || code} hearing${at ? ' ' + new Date(at).toLocaleDateString('en-US', { timeZone: 'Pacific/Honolulu', weekday: 'short', month: 'numeric', day: 'numeric' }).replace(',', '') : ''}`;
