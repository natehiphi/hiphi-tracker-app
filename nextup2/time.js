// Next Up 2: time, in words. A time is a number of hours since midnight today in Hawaiʻi (10.5 is this morning 10:30, 34 is tomorrow 10:00, -8 is yesterday
// afternoon), so every screen can count and compare without a time zone. Hawaiʻi has no summer time: always ten hours behind.
const HOUR = 3600e3, DAY = 24 * HOUR, OFF = 10 * HOUR;
let base = 0;
/** dawn(): today's midnight, worked out again. True when a new day has begun since the last time. */
export const dawn = () => { const b = Math.floor((Date.now() - OFF) / DAY) * DAY + OFF, moved = b !== base; base = b; return moved; };
dawn();
export const EOD = 23.99;                                                   // "by the end of that day": say the day, not a time
export const now = () => toT(Date.now());
export const toT = x => ((typeof x === 'number' ? x : new Date(x).getTime()) - base) / HOUR;
export const toMs = t => base + t * HOUR;
export const dayT = (ymd, h = EOD) => toT(`${String(ymd).slice(0, 10)}T00:00:00-10:00`) + h;
export const T = (d, h) => d * 24 + h;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTH = ['Jan', 'Feb', 'March', 'April', 'May', 'June', 'July', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
export const dayOf = t => Math.floor(t / 24);
const at = d => new Date(base - OFF + d * DAY);                             // its UTC parts are that day's Hawaiʻi date
export const time = t => { const m = Math.round((t - dayOf(t) * 24) * 60) % 1440, h = Math.floor(m / 60); if (m === 720) return 'noon'; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
export const year = t => at(dayOf(t)).getUTCFullYear();
/** "Thu 19 March"; the year only when it is not this one */
export const date = t => { const x = at(dayOf(t)), y = x.getUTCFullYear(); return `${WD[x.getUTCDay()]} ${x.getUTCDate()} ${MONTH[x.getUTCMonth()]}${y === at(0).getUTCFullYear() ? '' : ` ${y}`}`; };
export const day = t => { const d = dayOf(t); return d === 0 ? 'today' : d === 1 ? 'tomorrow' : d === -1 ? 'yesterday' : d > 1 && d < 5 ? WD[at(d).getUTCDay()] : date(t); };
export const dayOnly = t => t - dayOf(t) * 24 > 23.98;
export const when = t => dayOnly(t) ? day(t) : dayOf(t) === 0 || dayOf(t) === 1 ? `${time(t)} ${day(t)}` : `${day(t)} ${time(t)}`;      // "10:00 AM today", "Wed 9:30 AM"
export const left = t => { const m = Math.round((t - now()) * 60); if (m <= 0) return 'time is up'; if (m < 60) return `${m} ${m === 1 ? 'minute' : 'minutes'} left`; const h = Math.floor(m / 60), r = m % 60;
  return h < 24 ? `${h} hour${h > 1 ? 's' : ''}${r && h < 3 ? ` ${r} min` : ''} left` : `${dayOf(t)} day${dayOf(t) > 1 ? 's' : ''} left`; };
/** The Monday this week's page starts on, as a day: 0 on a Monday, -3 on a Thursday; at the weekend, the Monday to come. */
export const monday = () => { const d = at(0).getUTCDay(); return d === 6 ? 2 : 1 - d; };
export const weekday = t => at(dayOf(t)).getUTCDay();
export const ymd = t => at(dayOf(t)).toISOString().slice(0, 10);
export const dayMonth = t => { const x = at(dayOf(t)); return { wd: WD[x.getUTCDay()], n: x.getUTCDate(), month: MONTH[x.getUTCMonth()] }; };
// The State's holidays while the Legislature sits (HRS 8-1). The session calendar's off_days are the Legislature's recess days, on which we do work, so they say nothing here.
// R-440, 13 Feb 2026: eight of twelve people were told "by Sun 4:00 PM" and "Mon 9:30 AM" before Presidents' Day, and nothing said that the last day to do it was that Friday.
const easter = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return Date.UTC(y, Math.floor(n / 31) - 1, n % 31 + 1); };
export const holidayOf = ymd => { const [y, m, d] = ymd.split('-').map(Number), w = new Date(Date.UTC(y, m - 1, d)).getUTCDay(), third = w === 1 && d > 14 && d < 22; return m === 1 && third ? 'Martin Luther King Jr. Day' : m === 2 && third ? 'Presidents’ Day' : m === 3 && (d === 26 && w % 6 || d === 27 && w === 1 || d === 25 && w === 5) ? 'Prince Kūhiō Day' : Date.UTC(y, m - 1, d) === easter(y) - 2 * 864e5 ? 'Good Friday' : m === 5 && w === 1 && d > 24 ? 'Memorial Day' : ''; };
/** a day nobody here works: a Saturday, a Sunday or a State holiday */
export const offDay = ymd => new Date(`${ymd}T00:00:00Z`).getUTCDay() % 6 === 0 || !!holidayOf(ymd);
