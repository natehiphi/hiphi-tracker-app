#!/usr/bin/env node
// The public page's session comes from the newest calendar (R-012). The deadlines table keeps past sessions, so with 2026 and
// 2027 both loaded the page must follow 2027: on break before 20 Jan 2027, in session from that day, over after 7 May 2027.
// kernel.js needs a browser to import, so this runs its own thirdWed, hiT and sessionInfo lines.
// Run: node tests/session_year_test.mjs
import fs from 'fs';
const src = fs.readFileSync(new URL('../pub/kernel.js', import.meta.url), 'utf8');
const cut = src.slice(src.indexOf('export const thirdWed'), src.indexOf('export function myActions')).replace(/export /g, '');
const make = new Function('S', 'DEMO', 'location', 'Date', `${cut}; return sessionInfo;`);
const at = (iso, deadlines) => { class D extends Date { constructor(...a) { a.length ? super(...a) : super(iso); } static now() { return new Date(iso).getTime(); } }
  return make({ deadlines }, false, { search: '' }, D)(); };
const y26 = { key: 'sine_die', deadline_date: '2026-05-08' }, y27 = { key: 'sine_die', deadline_date: '2027-05-07' };
const cases = [
  ['only 2026 loaded, December', '2026-12-21T12:00:00-10:00', [y26], { phase: 'after', yr: 2026, recapYear: 2026, nextOpen: '2027-01-20' }],
  ['both loaded, December', '2026-12-21T12:00:00-10:00', [y26, y27], { phase: 'before', yr: 2027, recapYear: 2026, nextOpen: '2027-01-20' }],
  ['both loaded, opening day', '2027-01-20T13:00:00-10:00', [y26, y27], { phase: 'in', yr: 2027, nextOpen: null }],
  ['both loaded, March', '2027-03-11T09:00:00-10:00', [y26, y27], { phase: 'in', yr: 2027 }],
  ['both loaded, June', '2027-06-01T09:00:00-10:00', [y26, y27], { phase: 'after', yr: 2027, recapYear: 2027, nextOpen: '2028-01-19' }],
];
let bad = 0;
for (const [name, iso, dl, want] of cases) { const got = at(iso, dl);
  const miss = Object.entries(want).filter(([k, v]) => got[k] !== v); if (miss.length) bad++;
  console.log(`${miss.length ? 'FAIL' : 'ok  '} ${name}${miss.map(([k, v]) => ` ${k}: ${got[k]}, not ${v}`).join('')}`); }
process.exit(bad ? 1 : 0);
