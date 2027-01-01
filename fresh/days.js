// The fresh design (R-451): the days somebody names in Find. dayOf() looks ahead, as the road does; back() looks the other way, for what has been done ("filed today", "approved last week"). Hours count from midnight
// today in Hawaiʻi, as everywhere.
import { M } from './facts.js';
import * as say from './say.js';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], MON = `(${MONTHS.join('|')})[a-z]*`;
const DATE = new RegExp(`\\b(by |until |before )?(?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]* )?(?:(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MON}|${MON} (\\d{1,2})(?:st|nd|rd|th)?|(\\d{1,2})\\/(\\d{1,2}))\\b`), WEEKDAY = new RegExp(`\\b(by |until |before |next |this |on )?(${DAYS.join('|')}|tues?|wed|thurs?|fri)s?\\b`);
/** the day or days somebody names: { a, z, name, past, rest }, counted from today; rest: the question without them. past: it has gone, and the road looks ahead */
function whole(s) {
  const at = n => M.now() + n * 24, full = n => M.date(at(n)), wd = DAYS.findIndex(d => full(0).toLowerCase().startsWith(d.slice(0, 3))), out = (a, z, name, m) => ({ a, z, name, rest: s.replace(m, ' ') }); let m;
  if ((m = DATE.exec(s))) { const d = +(m[2] || m[5] || m[7]), mon = m[6] ? +m[6] - 1 : MONTHS.indexOf(m[3] || m[4]); for (let n = -75; n < 200; n++) { const [, x, y] = full(n).split(' '); if (+x === d && MONTHS.indexOf(y.slice(0, 3).toLowerCase()) === mon) return { ...out(m[1] ? 0 : n, n, `${m[1] ? 'by ' : ''}${full(n)}`, m[0]), date: true, past: n < 0 }; } return { ...out(0, 0, '', m[0]), not: m[0].trim() }; }
  if ((m = /\b(?:in )?(january|february|march|april|june|july|august|september|october|november|december)\b|\bin (may)\b/.exec(s))) { const mon = MONTHS.indexOf((m[1] || m[2]).slice(0, 3)), l = []; for (let n = -75; n < 200; n++) if (MONTHS.indexOf(full(n).split(' ')[2].slice(0, 3).toLowerCase()) === mon) l.push(n); const name = say.up(m[1] || m[2]); return !l.length || l.at(-1) < 0 ? { ...out(-1, -1, name, m[0]), past: true } : out(Math.max(0, l[0]), l.at(-1), l[0] < 0 ? `the rest of ${name}` : name, m[0]); }
  if ((m = /\b(yesterday|last week|last month|last (?:mon|tues|wednes|thurs|fri)day)\b/.exec(s))) return { ...out(-1, -1, m[0], m[0]), past: true };
  if ((m = /\b(today)\b/.exec(s))) return out(0, 0, 'today', m[0]); if ((m = /\btomorrow\b/.exec(s))) return out(1, 1, 'tomorrow', m[0]);
  if ((m = /\bthis week\b/.exec(s))) return out(0, (7 - wd) % 7, 'this week', m[0]); if ((m = /\bnext week\b/.exec(s))) { const a = (8 - wd) % 7 || 7; return out(a, a + 6, 'next week', m[0]); }
  if ((m = /\b(this|next) month\b/.exec(s))) { const mon = n => full(n).split(' ')[2], l = []; let now = mon(0), k = 0; if (m[1] === 'next') { while (mon(k) === now) k++; now = mon(k); } while (mon(k) === now) l.push(k++); return out(l[0], l.at(-1), m[1] === 'this' ? `the rest of ${now}` : now, m[0]); }
  if ((m = WEEKDAY.exec(s))) { const i = DAYS.findIndex(d => d.startsWith(m[2].slice(0, 3))); let n = (i - wd + 7) % 7; if (/next/.test(m[1] || '')) { const mon = (8 - wd) % 7 || 7; n = mon + (i + 6) % 7; } const by = /by|until|before/.test(m[1] || ''); return out(by ? 0 : n, n, `${by ? 'by ' : ''}${n ? full(n) : 'today'}`, m[0]); }
  return null;
}
// a part of a day: "tomorrow morning". Without a day beside it only "this morning" and "tonight" name one
const PART = /\b(?:(this|in the) )?(morning|afternoon|evening|night)\b|\btonight\b/, HOURS = { morning: [0, 12], afternoon: [12, 17], evening: [17, 24], night: [17, 24] };
/** the day or days, and the part of a day where one is named. has(t): whether this hour is in it */
export function dayOf(s) {
  const m = PART.exec(s), k = m && (m[2] || 'evening'), on = (d, h) => ({ ...d, has: t => t != null && M.dayOf(t) >= d.a && M.dayOf(t) <= d.z && (!h || t % 24 >= h[0] && t % 24 < h[1]) });
  const p = m && whole(s.replace(m[0], m[1] === 'this' || !m[2] ? ' today ' : ' ')); if (p && !p.not && !p.past && p.a === p.z) return on({ ...p, part: k, name: p.a === 0 ? /^(morning|afternoon)$/.test(k) ? `this ${k}` : 'tonight' : p.a === 1 ? `tomorrow ${k}` : `${p.name} in the ${k}` }, HOURS[k]);
  const d = whole(s); return d && !d.not ? on(d) : d;
}

const ago = n => M.date(M.now() + n * 24), AGO = new RegExp(`\\b(?:(since|after) )?(?:(last|on|this) )?(${DAYS.join('|')})\\b`);
/** the same for what has been: { a, z, name, rest }, never later than today. A weekday is the last one that was; "since Friday" runs until today */
export function back(s) {
  const out = (a, z, name, m) => ({ a, z, name, rest: s.replace(m, ' '), has: t => t != null && M.dayOf(t) >= a && M.dayOf(t) <= z }), wd = DAYS.findIndex(d => ago(0).toLowerCase().startsWith(d.slice(0, 3))), mon = (wd + 6) % 7, of = n => ago(n).split(' ')[2]; let m;
  if ((m = /\b(?:since )?yesterday\b/.exec(s))) return out(-1, /since/.test(m[0]) ? 0 : -1, m[0], m[0]); if ((m = /\b(?:today|this morning|so far today)\b/.exec(s))) return out(0, 0, 'today', m[0]);
  if ((m = /\b(this|last|since last) week\b/.exec(s))) return m[1] === 'this' ? out(-mon, 0, 'this week', m[0]) : out(-mon - 7, m[1] === 'last' ? -mon - 1 : 0, m[0], m[0]); if ((m = /\b(?:lately|recently|(?:in )?the last (?:7|seven) days)\b/.exec(s))) return out(-7, 0, 'in the last seven days', m[0]);
  if ((m = /\b(this|last) month\b/.exec(s))) { let k = 0; while (of(k) === of(0)) k--; if (m[1] === 'this') return out(k + 1, 0, 'this month', m[0]); let j = k; while (of(j) === of(k)) j--; return out(j + 1, k, 'last month', m[0]); }
  const d = whole(s), from = /\b(?:since|after)\b/; if (d?.date && !d.not) { const on = from.test(s); return d.z > 0 ? null : { ...out(d.z, on ? 0 : d.z, `${on ? 'since' : 'on'} ${ago(d.z)}`, ''), rest: d.rest.replace(from, ' ') }; }
  if ((m = /\b(?:in )?(january|february|march|april)\b/.exec(s))) { const l = []; for (let n = -130; n <= 0; n++) if (MONTHS.indexOf(of(n).slice(0, 3).toLowerCase()) === MONTHS.indexOf(m[1].slice(0, 3))) l.push(n); return l.length ? out(l[0], l.at(-1), `in ${say.up(m[1])}`, m[0]) : null; }
  if ((m = AGO.exec(s))) { const i = DAYS.indexOf(m[3]), n = -((wd - i + 7) % 7 || 7); return out(n, m[1] ? 0 : n, `${m[1] ? 'since' : 'on'} ${ago(n)}`, m[0]); }
  return null;
}
