// Next Up 2: who gets in while it is being tried out (R-451). On the real tracker only Nate: the account whose initials are NT, and only while it is an admin's.
// This is asked before anything of the tracker is read: for anybody else no bill is loaded and nothing is saved, not even the link between a new sign-in and its teammate
// (claim_advocate, which Next Up does at the first sign-in). The practice copy opens for everybody. It decides who sees this page, not who may read what: that is the database's own to say.
// The tests that play somebody else on the stand-in database are served an open gate (tests/fake_supa.py, install). tests/nextup2_gate.py is the one that tries this file.
import { S, DEMO } from '../staff6/data.js';
/** mayOpen() -> true for whoever may use Next Up 2. Throws when it cannot be read: then the page says that the tracker did not answer, not that somebody may not come in. */
export async function mayOpen() {
  if (DEMO) return true;
  const { data, error } = await S.supa.from('advocates').select('id,initials,is_admin,is_active,email,auth_user_id'); if (error) throw error;
  const user = S.session?.user || {}, l = data || [], mail = String(user.email || '').toLowerCase();
  const me = l.find(a => a.auth_user_id && a.auth_user_id === user.id) || l.find(a => mail && String(a.email || '').toLowerCase() === mail);      // as claim_advocate finds the teammate
  return !!me && me.is_active !== false && me.initials === 'NT' && me.is_admin === true;
}
