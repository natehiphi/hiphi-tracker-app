// Next Up 2, Setup: the team's accounts (R-451). Today: who there is and what they may do. To come: adding and changing them, sign-in links, whom Slack reaches, leaving.
import * as M from './m.js';
import * as S2 from './setup_parts.js';
const may = a => [a?.is_admin && 'admin', a?.can_approve && 'approves testimony', a?.is_reviewer && 'second approval'].filter(Boolean).join(', ') || 'no extra rights';
export const line = { key: 'team', name: 'Team accounts', say: () => { const l = M.people(), a = l.filter(p => M.personOf(p)?.is_admin).length; return `${l.length} people, ${a} ${a === 1 ? 'admin' : 'admins'}`; }, draw: () => S2.rows(M.people().map(p => [p, may(M.personOf(p)), ['page', 'teammate', p]]))
  + S2.later('Adding a person, changing a name or what somebody may do, a new sign-in link, whom Slack reaches, and handing everything over when somebody leaves.') };
