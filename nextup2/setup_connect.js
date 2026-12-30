// Next Up 2, Setup: alerts and connections (R-451). Today: what is connected. To come: where alerts go, their words, and a test for each connection.
import * as M from './m.js';
import * as S2 from './setup_parts.js';
import { S } from '../staff6/data.js';
// Only whether something is set, never what: a webhook or a calendar's address is a key.
const set = v => M.DEMO ? 'Nothing is connected in the practice copy' : v && Object.values(v).some(Boolean) ? 'Set up' : 'Not set up';
export const line = { key: 'connect', name: 'Alerts and connections', say: () => M.DEMO ? 'Not in the practice copy' : `Slack ${set(S.slackCfg) === 'Set up' ? 'is' : 'is not'} set up, the calendar ${set(S.calCfg) === 'Set up' ? 'is' : 'is not'}`, draw: () => S2.facts([['Slack', set(S.slackCfg)], ['Google Calendar', set(S.calCfg)]])
  + S2.later('Where hearing alerts are posted, the daily list, the words of a message, the switches for Slack and email, and Slack, the calendar and YouTube, each with a test.') };
