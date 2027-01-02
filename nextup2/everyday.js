// Next Up 2: everyday words (R-451, FINDINGS 6). People type lunch and the bill says school meals. This is the one list of such words, for Find and for the lists alike, and the place where a plain
// question ("food bills that need a hearing", "late", "who is going", "since Friday") is turned into the list that answers it. Pure functions: nothing is drawn or saved here, so any file may ask.
//   split(q)            the words that count, "food stamps" as one                 fits(text, words)   every word, or one that means the same, begins a word of the text
//   finds(b, q)         does this bill have what was typed? The lists' own box of words asks this too, so that Find and Bills never say two numbers for one word
//   also(words, text)   which other words did the finding: "school meals"           mark(text, words)   the text as html, the words that matched marked
//   question(q)         { q, topic, that, ... } or null: what a plain question asks for; find.js counts it and says so
import * as M from './m.js';
import * as T from './time.js';
const { plain } = M, esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Words that mean the same, as we would say them ourselves: any of them finds the others. "vape" is what people type; plain() reads it as e-cigarette, and that is what we write.
const SAME = [['e-cigarettes', 'electronic smoking devices'], ['keiki', 'kids', 'children', 'youth', 'minors'], ['lunch', 'school meals', 'meals', 'breakfast'], ['soda', 'sugary drinks', 'sugary beverages', 'sugar-sweetened', 'sweetened beverages'],
  ['cannabis', 'marijuana', 'pakalolo'], ['kupuna', 'elderly', 'seniors', 'older adults'], ['SNAP', 'food stamps', 'EBT'], ['drunk driving', 'DUI', 'impaired driving', 'under the influence'], ['alcohol', 'liquor', 'beer', 'booze'],
  ['pedestrians', 'crosswalks', 'jaywalking', 'walking'], ['dentists', 'dental', 'oral health', 'teeth', 'hygienists'], ['smoking', 'tobacco'], ['birth control', 'contraception', 'contraceptives'], ['bus', 'transit', 'public transportation'],
  ['bikes', 'bicycles', 'cycling'], ['babies', 'infants', 'newborns'], ['doctors', 'physicians'], ['vaccines', 'shots', 'immunizations'], ['guns', 'firearms'], ['gambling', 'betting'], ['periods', 'menstrual'], ['groceries', 'grocery']];
const stem = w => { const p = plain(w); return /(ss|us)$/.test(p) || p.length < 5 ? p : p.replace(/s$/, ''); }, GROUPS = SAME.map(l => l.map(say => ({ say, k: stem(say) }))), PHRASES = GROUPS.flat().filter(x => x.k.includes(' ')).map(x => x.k);
const kinOf = new Map();
/** the words that mean the same as this one: [{ say, k }]. Four letters are enough to begin one: "suga" */
export const kin = w => { let l = kinOf.get(w); if (!l) { const is = k => w === k || w === `${k}s` || w === `${k}es` || w.length > 3 && k.startsWith(w); if (kinOf.size > 500) kinOf.clear(); kinOf.set(w, l = GROUPS.filter(g => g.some(x => is(x.k))).flatMap(g => g.filter(x => !is(x.k)))); } return l; };

export const SMALL = /^(the|a|an|for|of|to|is|in|bill|bills|on|with|and|my|from)$/;
/** the words of what was typed, in plain letters, the small ones left out */
export const split = q => { let s = ` ${plain(q)} `; const whole = PHRASES.filter(p => { const r = new RegExp(`\\s${p}(?:s|es)?(?=\\s)`), on = r.test(s); if (on) s = s.replace(r, ' '); return on; }); return s.split(/[\s/]+/).filter(w => w && !SMALL.test(w) && /[\p{L}\p{N}]/u.test(w)).concat(whole); };
// A word is found from its start, never inside another ("ways" is not in "pathways"); a number also after the letters of a bill, "756" in "hb756".
const looks = new Map();
export const starts = (t, w) => { let x = looks.get(w); if (!x) { const whole = w.endsWith('$') ? '(?![a-z0-9])' : '', k = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); if (looks.size > 500) looks.clear(); looks.set(w, x = new RegExp(`${/^\d/.test(k) ? '(^|\\D)' : '(^|[^a-z0-9])'}${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}${whole}`)); } return x.test(t); };
/** what was typed with one of each, for a second look when nothing was found: "masks" finds the bill that says mask (round 2). Marked $ as a whole word, or "cars" would find every care. '' when nothing in it is a plural */
export const single = q => { let some = false; const out = q.trim().split(/\s+/).map(w => { const p = plain(w), one = !/^\p{L}{4,}$/u.test(p) || !/s$/.test(p) || /(ss|us|is)$/.test(p) ? '' : /ies$/.test(p) ? `${p.slice(0, -3)}y` : /(x|ch|sh|ss|z)es$/.test(p) ? p.slice(0, -2) : p.slice(0, -1); if (!one) return w; some = true; return `${one}$`; }); return some ? out.join(' ') : ''; };
export const fits = (text, words) => words.every(w => starts(text, w) || kin(w).some(x => starts(text, x.k)));
/** the words that did the finding in place of what was typed, as we say them */
export const also = (words, texts) => { const l = []; words.forEach(w => { if (texts.some(t => starts(t, w))) return; kin(w).forEach(x => { if (!l.includes(x.say) && texts.some(t => starts(t, x.k))) l.push(x.say); }); }); return l.filter(a => !l.some(b => b !== a && plain(b).includes(stem(a)))).slice(0, 2); };

// 734 bills are read into one line of plain words each, once: the rows are new objects after every change, so an old line cannot be read by mistake.
const lines = new WeakMap();
/** head: number and name. all: also its issues, who leads it and where it is. far: what the Capitol says it is about */
export const lineOf = b => { let x = lines.get(b); if (!x) lines.set(b, x = { head: plain(`${b.number} ${b.name}`), far: plain(`${b.number} ${b.name} ${b.about || ''} ${b.raw.description || ''} ${b.raw.title || ''}`), all: plain(`${b.number} ${b.name} ${b.short} ${b.issues.map(i => i.name).join(' ')} ${b.leads.join(' ') || 'no lead'} ${M.place(b)} ${b.at.join(' ')}`) }); return x; };
export const finds = (b, q) => { const w = Array.isArray(q) ? q : split(q), x = lineOf(b); return !w.length || fits(x.all, w) || fits(x.far, w); };

// ---------- the words that matched, marked ----------
// The text is compared in plain letters ("Hawaii" finds Hawaiʻi), so each plain letter remembers where it stood.
const fold = s => { let out = '', at = []; [...String(s)].reduce((i, c) => { const p = c.toLowerCase().normalize('NFD').replace(/[\u0300-\u036fʻ‘’'.]/g, ''); for (const x of p) { out += x; at.push(i); } return i + c.length; }, 0); at.push(String(s).length); return { out, at }; };
const wide = w => { const n = /^([hs]c?[br])(\d+)$/.exec(w); return n ? `${n[1]}\\s*${n[2]}` : w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/^e-cigarette/, 'e-?cigarette'); };
export function mark(text, words) {
  const { out, at } = fold(text), hits = []; words.flatMap(w => { const own = [...out.matchAll(new RegExp(`(^|[^a-z0-9])(${wide(w)}[a-z0-9-]*)`, 'g'))]; return own.length ? own : kin(w).flatMap(x => [...out.matchAll(new RegExp(`(^|[^a-z0-9])(${wide(x.k)}[a-z0-9-]*)`, 'g'))]); })
    .forEach(m => { const from = m.index + m[1].length; hits.push([at[from], at[from + m[2].length - 1] + 1]); });
  let end = 0, html = ''; hits.sort((a, b) => a[0] - b[0] || b[1] - a[1]).forEach(([a, b]) => { if (a < end) return; html += `${esc(String(text).slice(end, a))}<mark>${esc(String(text).slice(a, b))}</mark>`; end = b; }); return html + esc(String(text).slice(end));
}

/** a street address, or the beginning of one: a number, then a word ("1250 Punchbowl"), also after a direction ("1130 N Nimitz"). It is personal, so it never goes into the address of a page */
export const isAddress = v => /^\d[\d-]*[a-z]?\s+(?:[nsew]\.?\s+)?['‘’]?\p{L}{2,}/iu.test(v), halfAddress = v => /^\d{3,}[\d-]*$|^\d[\d-]*[a-z]?(?:\s+['‘’]?\p{L}\.?)+$/iu.test(v);

// ---------- plain questions ----------
// [what is typed, the filters it means (bills.js), how it is said after "Bills that ..."]
const PARTS = [
  [/\b(?:still )?(?:needs?|needing|without|no|(?:has|have) (?:no|not got)|lacks?|missing|awaiting|waiting for) (?:(?:a|an|any|its|their|another) )?hearings?\b|\b(?:not|never) (?:yet )?(?:been )?heard\b/, { hearing: 'need' }, 'need a hearing'],
  [/\bhearings? (?:this|next) week\b|\b(?:this|next) weeks? hearings?\b/, { hearing: 'week' }, 'have a hearing within seven days'],
  [/\b(?:has|have|having|with|got|gets?|that have) (?:(?:a|an|their) )?hearings?\b/, { hearing: 'have' }, 'have a hearing'],
  [/\b(?:at risk|in danger|in trouble)\b/, { risk: '1' }, 'are at risk'], [/\b(?:testimony )?(?:is |are |thats? )?(?:late|overdue)(?: testimony)?\b/, { risk: 'late' }, 'have late testimony'],
  [/\b(?:nobody|no ?one) (?:leads|has|is leading)\b|\b(?:no|without a?|need a) lead\b|\bunassigned\b/, { lead: 'nobody' }, 'have no lead'],
  [/\bwe (?:strongly )?support\b|\bsupported\b|^ supports? $/, { side: 'strongly_support,support,support_amend' }, 'we support'], [/\bwe (?:strongly )?oppose\b|\bopposed\b|^ oppos(?:es?|ing) $/, { side: 'oppose,strongly_oppose' }, 'we oppose'], [/\bwe (?:only )?(?:monitor|watch)\b|\bmonitored\b/, { side: 'monitor' }, 'we monitor'],
  [/\b(?:stopped|dead|died|failed)\b/, { stage: 'stopped' }, 'stopped'], [/\b(?:became law|(?:is|are|now) law|signed)\b/, { stage: 'law' }, 'are law'], [/\b(?:with|at|to) the governor\b|\bgovernors? desk\b/, { stage: 'governor' }, 'are with the Governor'],
  [/\b(?:to approve|needs? approval|waiting for approval|waits? for (?:an )?approval)\b/, { testimony: 'approve' }, 'wait for approval'], [/\b(?:testimony )?(?:to file|not filed|unfiled)\b/, { testimony: 'file' }, 'have testimony to file'], [/\b(?:testimony )?(?:to write|not written)\b/, { testimony: 'write' }, 'have testimony to write'],
  [/\b(?:amended|with changes|were changed|new version)\b/, { only: 'changed' }, 'changed'], [/\bin the house\b/, { chamber: 'House' }, 'are in the House'], [/\bin the senate\b/, { chamber: 'Senate' }, 'are in the Senate']];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], MON = `(${MONTHS.join('|')})[a-z]*`, DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const byDay = new RegExp(`\\b(?:(?:that )?(?:stops?|dies?|die|must|hearings?|needs? a hearing) )?by (?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]* )?(?:(\\d{1,2}) ${MON}|${MON} (\\d{1,2}))\\b`);
// What only holds a question together, and is not what it is about.
const FILLER = /^(what|whats|which|who|whos|whose|how|many|much|do|does|did|is|are|was|were|the|a|an|of|on|in|for|to|that|thats|those|still|have|has|our|ours|us|we|i|me|my|mine|all|any|bills?|show|list|find|see|give|and|with|right|now|today|currently|there|yet|it|them|they|be|been|by|lead|leads|led|leading|hearings?|testimony|everyones?|everybodys?|team|please|get|got|week|this|next|soon)$/;
/** the day "since Friday" means, as an address: '' for the last working day, which is what Big Picture opens with */
const sinceDay = day => { const today = T.weekday(M.now()), back = day === 'yesterday' ? 1 : (today - DAYS.indexOf(day) + 7) % 7 || 7; let last = 1; while (T.offDay(T.ymd(-last * 24))) last++; return back === last ? '' : T.ymd(-back * 24); };
/** question(q) -> { to, title } where a page answers; { q, topic, that } where a list does; or null. loose: only the word "hearing" made a question of it, so without an answer it was none */
export function question(q) {
  let s = ` ${plain(q).replace(/[?!,]/g, ' ').replace(/\s+/g, ' ')} `, m;
  if ((m = s.match(new RegExp(`\\bsince (?:last )?(${DAYS.join('|')}|yesterday)\\b`)))) { const d = sinceDay(m[1]), say = m[1][0].toUpperCase() + m[1].slice(1); return { to: `#picture?since=${d || 'day'}`, title: `What moved since ${m[1] === 'yesterday' ? m[1] : say}` }; }
  if (/\bsince last week\b|\blast 7 days\b|\bpast week\b/.test(s)) return { to: '#picture?since=week', title: 'What moved in the last seven days' }; if (/\bsince (?:my last visit|i was here|last time)\b/.test(s)) return { to: '#picture?since=visit', title: 'What moved since your last visit' };
  if (/\bwhat(?:s| is)? (?:happened|moved|changed|new|going on)\b/.test(s)) return { to: '#picture?since=day', title: 'What moved lately' };
  if (/\bwho(?:s| is| else is)? (?:going|goes|attending)\b|\b(?:nobody|no ?one)(?: is|s)? going\b|\bam i going\b/.test(s)) return { going: true, to: '#week', title: 'Who is going to which hearing' };
  if (/\bmost (?:to do|work|jobs|tasks|on (?:the|their|his|her) plate)\b|\bbusiest\b|\btoo much\b|\bwho(?:s| is)? (?:busy|swamped)\b/.test(s)) return { to: '#picture?who=all', title: 'Who has the most to do', most: true };      // find.js names them
  if (/\bwho has what\b|\bwho needs help\b/.test(s)) return { to: '#picture?who=all', title: 'Who has what, and who has too much' };
  // A message stands on a bill: the page of the teammate, or of the team, asks which one.
  if (/\b(?:write|send|message|email|text)\b/.test(s) && !/\btestimony\b/.test(s)) { const p = M.people().find(x => x !== M.me() && new RegExp(`\\b${plain(x)}\\b`).test(s)); if (p) return { to: `#teammate/${(M.personOf(p)?.initials || p).toLowerCase()}`, title: `Write to ${p}`, who: p }; if (new RegExp(`\\b${plain(M.me() || '')}\\b`).test(s) && M.me()) return { to: '#me/messages', title: 'Your messages' }; if (/\b(?:write|send)(?: a)? message\b|\bmessage (?:somebody|someone|a teammate|the team)\b/.test(s)) return { to: '#team', title: 'Write to somebody on the team' }; }
  if (/\bwhat (?:do|should) i (?:do|have)\b|\b(?:my|all my) (?:jobs|tasks|to ?dos?|work)\b|\bwith me\b/.test(s)) return { to: '#next-up/all', title: 'Everything with you' };
  const out = {}, that = []; let some = false, loose = false; const mine = /\b(?:my|mine|do i)\b/.test(s);
  if ((m = s.match(byDay))) { const day = +(m[1] || m[4]), mon = MONTHS.indexOf(m[2] || m[3]), g = M.gates().filter(x => { const [, d, w] = M.date(x.t).split(' '); return +d === day && w?.toLowerCase().startsWith(MONTHS[mon]); }); if (g.length) { out.by = g.map(x => x.id).join(','); that.push(`need a hearing by ${M.date(g[0].t)}`); some = true; s = s.replace(byDay, ' '); } }
  for (const [r, f, say] of PARTS) { if (!r.test(s) || Object.keys(f).some(k => k in out) || f.hearing && out.by) continue; Object.assign(out, f); that.push(say); some = true; s = s.replace(r, ' '); }
  const people = M.people(), led = people.find(p => new RegExp(`\\b${plain(p)}s?\\b`).test(s)); if (led && !out.lead && (some || /\b(?:leads?|bills)\b/.test(s))) { out.lead = M.personOf(led)?.initials || led; that.push(`${led === M.me() ? 'you lead' : `${led} leads`}`); s = s.replace(new RegExp(`\\b${plain(led)}s?\\b`), ' '); some = true; }
  if (mine && /\bbills?\b/.test(s)) some = true;
  const rest = split(s).filter(w => !FILLER.test(w));
  // "food hearing": what it is about, and that it is about a hearing. A day or a room asks for the hearings themselves, which find.js lists.
  if (!some && rest.length && /\bhearings?\b/.test(s) && !/\b(?:today|tomorrow|room|cancell?ed|moved|calendar|go to|chair|ask)\b/.test(s)) { out.hearing = 'have'; that.push('have a hearing'); some = loose = true; }
  if (!some) return null; out.who = mine ? 'me' : 'all';
  if (!rest.length) return { q: out, topic: '', that };
  const subject = M.subjects().find(c => rest.every(w => starts(plain(c.name), w))), issues = M.issueNames().filter(n => fits(plain(n), rest));
  if (subject) out.subject = subject.key; else if (issues.length === 1) out.issue = M.issue?.(M.slug(issues[0]))?.slug || M.slug(issues[0]); else out.words = rest.join(' ');
  return { q: out, loose, topic: subject ? subject.name.split(/[ ,]/)[0] : issues.length === 1 && !subject ? issues[0] : rest.join(' '), that };
}
