// Next Up 2, Setup: the session (R-451). Today: what is loaded. To come: the checklist, the days, loading the bills, the committee map.
import * as M from './m.js';
import * as S2 from './setup_parts.js';
const n = () => M.bills().length;
export const line = { key: 'session', name: 'Session', say: () => `${M.state().year}, ${n()} bills loaded`, draw: () => S2.facts([['Session', String(M.state().year)], ['Bills loaded', String(n())], ['Bills we work on', String(M.bills().filter(b => b.position != null && b.position !== 'm').length)], ['Next date', (g => g ? `${g.name}, ${M.date(g.t)}` : 'None is known yet')(M.gates()[0])], ['Issues', String(M.issueNames().length)]])
  + S2.later('The checklist “ready for session”, the session’s days, loading its bills, how often they come in, and the committee map.') };
