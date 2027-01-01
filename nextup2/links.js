// Next Up 2: every address there is (R-451, SHAPE.md). read() makes { v, a, line, q } of one, write() the address of that, and modern() turns an older form into one of ours:
// the database writes those into Slack and email, so they are answered for good. The sign-in and invite links are never touched: signin.js reads those.
//   v     the page: 'week', 'bills/issues', 'bill'          a     which one: 'HB 1523', an issue's slug, a hearing's id
//   line  the line that is open on it: 'testimony'           q     what stands behind the question mark, all strings: { hearing: 'need' }
import * as M from './m.js';
import { S } from '../staff6/data.js';

/** the places, in the order in which their words stand on top of a page */
export const PLACES = ['next-up', 'next-up/all', 'picture', 'picture/yours', 'picture/team', 'week', 'ahead', 'bills', 'bills/issues', 'bills/testimony', 'bills/new',
  'legislators', 'committees', 'team', 'coalitions', 'supporters', 'find', 'me', 'me/messages', 'me/alerts', 'me/help', 'setup', 'plan'];
/** the lines of a thing, in their order, with the name each has in the window's title */
export const LINES = {
  bill: { testimony: 'Testimony', points: 'Talking points', messages: 'Messages', decides: 'Who decides next', todo: 'To do', facts: 'History and facts' },
  issue: { bills: 'Bills', testimony: 'Testimony', points: 'Talking points', messages: 'Messages', decides: 'Who decides next', goal: 'Goal and history' },
  hearing: { bills: 'Bills', points: 'Talking points', decides: 'Who decides next' },
  coalition: { hearings: 'Hearings', bills: 'Bills', team: 'People', update: 'The update' },
  legislator: { talks: 'Talks', bills: 'Bills', about: 'About' },
  supporter: { talks: 'Notes', follow: 'To follow up', facts: 'About them', agreed: 'What they agreed to', history: 'History' },
  setup: { session: 'Session', team: 'Team accounts', yes: 'Waiting for your yes', records: 'Issues and coalitions', connect: 'Alerts and connections', data: 'Personal data' },
};
const THINGS = ['bill', 'issue', 'hearing', 'legislator', 'committee', 'coalition', 'supporter', 'teammate'], bare = name => String(name || '').replace(/^\S+ /, '');
const tidy = h => { try { return decodeURIComponent(h); } catch { return h; } }, slugOf = c => c.slug || M.slug(c.name);
/** the coalitions there are, and their names in one place: the full one, which a newcomer understands and which stands everywhere, and the short one the team uses, where it is one: HEAL.
 *  "Climate Health" and its like only say the full one in other words, so they stand nowhere. */
export const camps = () => (S.campaigns || []).filter(c => !c.archived_at), campSlug = slugOf, campName = c => c?.public_name || c?.name || '', campShort = c => /^[A-Z]{2,6}$/.test(c?.name || '') && c.name !== campName(c) ? c.name : '';
/** the coalition an address names, as the database has it */
export const coalitionOf = x => (S.campaigns || []).find(c => slugOf(c) === String(x).toLowerCase() || M.slug(c.name) === M.slug(x) || c.id === x) || null;

// Which one is meant: the name it goes by here, or null when there is none of that name.
const which = {
  // Numbers begin again every session, so a bill of an earlier one has its year in front: bill/2026/HB10.
  bill: x => { const q = x.match(/^(?:(20\d\d)[/-])?([A-Za-z]{2,3})[\s_-]*0*(\d+)$/); return q ? `${q[2].toUpperCase()} ${q[3]}${q[1] && +q[1] !== M.state().year ? ` of ${q[1]}` : ''}` : null; },
  issue: x => M.issue(x)?.slug || null,
  hearing: x => x,      // one that is gone, or never was, is told by the hearing's own page
  legislator: x => (M.legislator(x) || M.legs().find(l => M.slug(bare(l.name)) === M.slug(x) || M.slug(l.last) === M.slug(x)))?.id ?? null,
  committee: x => M.committees().find(c => c.code.toLowerCase() === x.toLowerCase())?.code || null,
  coalition: x => { const c = coalitionOf(x); return c ? slugOf(c) : null; },
  supporter: x => x,
  teammate: x => M.people().find(p => [M.personOf(p)?.initials, p].some(k => String(k || '').toLowerCase() === x.toLowerCase())) || null,
};
// ...and how it is written in an address.
const written = {
  bill: a => { const m = String(a).match(/^(\S+) (\d+)(?: of (\d+))?$/); return m ? `${m[3] ? `${m[3]}/` : ''}${m[1]}${m[2]}` : a; },
  legislator: a => M.legislator(a) ? M.slug(bare(M.legislator(a).name)) : a, teammate: a => String(M.personOf(a)?.initials || a).toLowerCase(),
};

/** clean(q): only what says something, as strings */
export const clean = q => Object.fromEntries(Object.entries(q || {}).filter(([, v]) => v != null && v !== '' && v !== false).map(([k, v]) => [k, String(v)]));
/** read(hash) -> { v, a, line, q }, or null when nothing here has that address */
export function read(hash) {
  const [path, ask = ''] = String(modern(hash) || hash || '').replace(/^#\/?/, '').split(/\?(.*)/s), q = clean(Object.fromEntries(new URLSearchParams(ask))), at = (v, a = null, line = null) => ({ v, a, line, q });
  const h = tidy(path).replace(/\/+$/, ''), low = h.toLowerCase(); if (!h) return at('next-up');
  if (PLACES.includes(low)) return at(low); if (low === 'people') return at('legislators');
  const place = PLACES.find(p => p.includes('/') && p.replace('/', '-') === low); if (place) return at(place);      // a link to the page around an artifact carries letters, digits and hyphens only
  const s = low.match(/^setup[/-](.+)$/); if (s) return LINES.setup[s[1]] ? at('setup', null, s[1]) : null;
  const m = h.match(/^([a-z]+)[/-](.+)$/i), v = m && m[1].toLowerCase(); if (!m || !THINGS.includes(v)) return null;
  // The last word behind a slash may be a line of the page.
  const cut = m[2].lastIndexOf('/'), word = cut > 0 ? m[2].slice(cut + 1).toLowerCase() : '', line = LINES[v]?.[word] ? word : null, a = which[v](line ? m[2].slice(0, cut) : m[2]);
  return a == null ? null : at(v, a, line);
}
/** write({ v, a, line, q }) -> the address, with its # */
export function write({ v, a, line, q }) {
  const tail = Object.entries(clean(q)).map(([k, x]) => `${encodeURIComponent(k)}=${encodeURIComponent(x).replace(/%2C/g, ',')}`).join('&');
  return `#${[v, a == null ? '' : (written[v] || String)(a), line].filter(Boolean).join('/')}${tail ? `?${tail}` : ''}`;
}

const AUTH = /^#(?:access_token|refresh_token|provider_token|token_hash|type|error|error_code|error_description|expires_in|expires_at|token_type|sb)=?|^#\/link\//i;
/** modern(hash) -> the address here for an old form, or '' when it is one of ours already (or a sign-in link): leave it alone */
export function modern(hash) {
  const raw = String(hash || ''); if (!raw || raw === '#' || AUTH.test(raw)) return ''; const h = tidy(raw); let m;
  if ((m = /^#bill=([A-Za-z]+)\s*(\d+)/.exec(h))) return `#bill/${m[1].toUpperCase()}${m[2]}`;
  if (/^#calendar=/.test(h)) return '#week'; if (/^#[^/?]+=/.test(h)) return '#next-up'; if (!/^#\//.test(h)) return '';
  const seg = h.replace(/^#\//, '').split('?')[0].split('/').filter(Boolean), rest = seg.slice(1).join('/');
  switch (seg[0]) {
    case 'bill': case 'bill-issues': return rest ? `#bill/${rest}` : '#bills';
    case 'issue': return rest ? `#issue/${rest}` : '#bills/issues';
    case 'legislator': case 'lawmaker': return rest ? `#legislator/${rest}` : '#legislators';
    case 'legislators': case 'lawmakers': return '#legislators';
    case 'committee': return rest ? `#committee/${rest}` : '#committees'; case 'committees': return '#committees';
    case 'hearing': return rest ? `#hearing/${rest}` : '#week'; case 'hearings': case 'calendar': return '#week';
    case 'bills': return '#bills'; case 'issues': return '#bills/issues'; case 'testimony': return '#bills/testimony';
    default: return '#next-up';
  }
}
