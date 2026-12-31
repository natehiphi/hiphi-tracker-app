// Next Up 2, Setup: issues and coalitions (R-451). Today: how many there are, and the way to them. To come: joining two, what belongs together, owners, search words, Slack channels.
import * as M from './m.js';
import * as S2 from './setup_parts.js';
import { S } from '../staff6/data.js';
const i = () => M.issueNames().length, c = () => (S.campaigns || []).length, few = (n, w) => `${n || 'no'} ${w}${n === 1 ? '' : 's'}`;
export const line = { key: 'records', name: 'Issues and coalitions', say: () => `${few(i(), 'issue')}, ${few(c(), 'coalition')}`, draw: () => S2.rows([['Issues', few(i(), 'issue'), ['go', 'bills/issues']], ['Coalitions', few(c(), 'coalition'), ['go', 'coalitions']]])
  + S2.later('Joining two issues that are one, saying which belong together, and each coalition’s owner, the words that find its bills and its Slack channel.') };
