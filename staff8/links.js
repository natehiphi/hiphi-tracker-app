// staff8 · old link forms (R-432). The database writes these into Slack and email, always to the folder address, which opens staff8 with the
// hash and query kept. Each one opens the matching staff8 page, and the address is replaced (never pushed) so Back does not return to the old form.
// Never touched here: the sign-in and recovery links Supabase and the team page write (#access_token=..., #type=recovery, #error_description=...,
// #/link/<token>): supabase-js and signin.js read those first, and a translation would spend or lose them.

const AUTH = /^#(?:access_token|refresh_token|provider_token|token_hash|type|error|error_code|error_description|expires_in|expires_at|token_type|sb)=?|^#\/link\//i;

// first pieces of the old app's own addresses that staff8 has no page of that name for: they open Home rather than "not found"
const OLD_HOME = new Set(['today', 'myissues', 'review', 'inbox', 'triage', 'memo', 'asks', 'supporters', 'person', 'lists', 'list', 'emails', 'composer',
  'devui', 'coalition', 'pgroups', 'testimony', 'people', 'tools', 'approvals', 'partners', 'tasks', 'outreach', 'setup', 'legislators', 'legislator']);

const tidy = h => { try { return decodeURIComponent(h); } catch { return h; } };

/** modern(hash) -> the staff8 address for an old form, or '' when the hash is already staff8's (or is a sign-in link): leave it alone. */
export function modern(hash = location.hash) {
  const raw = String(hash || '');
  if (!raw || raw === '#' || AUTH.test(raw)) return '';
  const h = tidy(raw);
  let m;
  if ((m = /^#bill=([A-Za-z]+)\s*(\d+)/.exec(h))) return `#/bill/${m[1].toUpperCase()}${m[2]}`;   // "HB 123" and "HB123" are one bill
  if (/^#emails\b/.test(h)) return '#/';                       // testimony waiting for review: its steps are on Home (Approve testimony, Second look)
  if (/^#calendar=/.test(h)) return '#/calendar';
  if (/^#[^/?]+=/.test(h)) return '#/';                        // any other old "#word=value" form
  const [path] = h.replace(/^#\/?/, '').split('?'), seg = path.split('/').filter(Boolean);
  switch (seg[0]) {
    case 'outreach': return seg[1] === 'issues' ? '#/issues' : '#/';
    case 'setup': return seg[1] === 'team' ? '#/team' : '#/';
    case 'hearings': return '#/calendar';
    case 'review': case 'approvals': case 'partners': return '#/';   // approvals are steps on Home (and #/team/changes, #/public for admins)
    default: return seg[0] && OLD_HOME.has(seg[0]) ? '#/' : '';
  }
}

/** replaceOld(): if the address is an old form, replace it (no Back entry) and return true. */
export function replaceOld() {
  const to = modern();
  if (!to || to === location.hash) return false;
  try { history.replaceState(history.state, '', location.pathname + location.search + to); } catch { return false; }
  return true;
}

/** sixOf(hash7) -> staff6.html's address for a staff7 place, for the live fallback (staff7 is practice-only; staff6 is the live old app
 *  until 15 Feb 2027). Bills and issues open as themselves; the rest open staff6's Today, which is the nearest honest place. */
export function sixOf(hash7 = '#/') {
  const p = String(hash7 || '#/').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
  switch (p[0]) {
    case 'bill': case 'issue': case 'help': case 'team': return `staff6.html#/${p.join('/')}`;
    case 'bill-issues': return `staff6.html#/bill/${p.slice(1).join('/')}`;
    case 'hearing': case 'calendar': return 'staff6.html#/hearings';
    case 'bills': return 'staff6.html#/bills';
    case 'search': return 'staff6.html#/search';
    default: return 'staff6.html#/';
  }
}
