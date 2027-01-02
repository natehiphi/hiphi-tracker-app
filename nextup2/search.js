// The one box, "Find a bill, a person or a page" (R-438). find.js answers; this draws the answers so that most questions end in the list itself.
// On the phone it stands on top of a page of its own, #find (R-451): the answers fill that page once a word is typed, and the words stay in its address, so that Back brings them again.
import * as M from './m.js';
import { KIT as K } from './kit.js';
import { APP } from './app.js';
import { search, DO, supporters } from './find.js';
import * as E from './everyday.js';
import { LIST } from './list.js';
import { olderMessages } from './data2.js';
import { S, DB, DEMO } from '../staff6/data.js';
import * as F from './fetched.js';
import { write } from './links.js';
import { asPage } from './moremenu.js';

const { esc } = K, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const LEAF = { other: 'other', sort: 'sort', help: 'help', colours: 'colours', start: 'start', views: 'my-views' }, SHOWN = 40;      // SHOWN: under one of the words on top
const small = () => APP.phone.matches, onPage = () => small() && APP.at.v === 'find';
let wrap, box, list, found = [], at = -1, opened = false, quiet = false, told = 0, came = null, words = [], tab = '';      // tab: the one kind that is shown, '' for all
// Bills that are not on our list arrive after the rest. asked: the words they were asked for; rows: what came back (null: on its way).
let outside = { asked: '', rows: null }, wait = 0, at0 = null;

// Asked as typed first. If nothing fits, the same question without its small words, then with fewer and fewer of its words:
// "who chairs transportation" finds the chair and "dental hygienist testimony" finds the bill and its letters. It gives up before it feels slow.
const SMALL = /^(who|whos|what|whats|when|where|which|how|does|do|did|it|its|be|next|heard|years?|last|show|find|open|we|our|us|has|have|about|from|most)$/i, OLD = /testimon|letter|earlier|last year|old/i;
const full = (x, q) => { const s = q.trim().toLowerCase().replace(/ & /g, ' and '), t = x.title.toLowerCase(); return x.type === 'committee' && (t === s || (s.includes(' ') && t.replace(/^(senate|house) /, '') === s)); };
// "What is a hearing", "what does deferred mean": the word itself, from Help, and then what else has it. Whoever asks so wants to know what it is, not a bill with the word in it (round 2).
const MEANS = /^what(?:['’]?s| is| are| does)\s+(?:an?\s+|the\s+)?(.+?)(?:\s+mean)?\s*\??$/i;
function meaning(q) {
  const m = MEANS.exec(q.trim()), t = m && M.plain(m[1]), w = t && (APP.words || []).find(x => [t, t.replace(/s$/, '')].includes(M.plain(x[0]))); if (!w) return null;
  const r = search(m[1], { part: true }); return [{ type: 'word', id: w[0], title: w[0], sub: w[1], more: w[2] }, ...r.filter(x => x.type !== 'word' || x.id !== w[0])];
}
function ask(q) {
  const start = performance.now(), late = () => performance.now() - start > 30;
  let r = search(q, { outside: outside.asked === q ? outside.rows : null, older: older.asked === q ? older.rows : null }); const word = r[0]?.type !== 'ask' && meaning(q); if (word) return word;
  // Where somebody lives is looked up in the box of People, Legislators, and nowhere else (round 2: here it only found nothing). It goes there from hand to hand, never in an address.
  if (STREET.test(q) || !r.length && E.isAddress(q)) return [{ type: 'act', id: 'home', title: 'Look up who represents this address', sub: 'In People, Legislators', press: ['find-home', q.slice(q.search(/\d/))] }, ...r];
  const one = !r.length && E.single(q); if (one) { r = search(one, { part: true }); if (r.length) words = E.split(one).map(w => w.replace('$', '')); }      // "masks"
  if (!r.length) {
    const typed = q.trim().split(/\s+/), w = typed.filter(x => !SMALL.test(x)).map(x => x.replace(/^(chair|bill|hearing|letter)s$/i, '$1')).slice(0, 7);
    if (w.length && w.join(' ') !== typed.join(' ')) r = search(w.join(' '), { part: true });
    // only words that find something by themselves can help
    const some = !r.length && w.length > 1 ? w.filter(x => x.length > 2 && !late() && search(x, { part: true }).length) : [];
    for (let k = Math.min(some.length, w.length - 1); k > 0 && !r.length && !late(); k--) {
      const sets = []; for (let m = 1; m < 1 << some.length && !late(); m++) { const pick = some.filter((x, i) => m >> i & 1); if (pick.length === k) sets.push(search(pick.join(' '), { part: true })); }
      r = sets.filter(x => x.length).sort((a, b) => a.length - b.length).flat();
    }
  }
  if (OLD.test(q)) r = r.flatMap(x => x.type !== 'bill' || late() ? [x] : [x, ...search(x.id + ' earlier', { part: true }).filter(l => l.type === 'letter' && l.id === x.id)]);
  const seen = new Set(); r = r.filter(x => { const k = x.type + x.id + (x.key || '') + x.title; if (seen.has(k)) return false; seen.add(k); return true; });
  return r.filter(x => full(x, q)).concat(r.filter(x => !full(x, q)));                     // a committee named in full comes first
}
// Before a word is typed: where the five pages of People are, what was opened last, what can be done, and Help. Under the box on a laptop; a phone has the page More instead.
const PEOPLE = [['legislators', 'Legislators'], ['committees', 'Committees'], ['team', 'Team'], ['coalitions', 'Coalitions'], ['supporters', 'Supporters']], people = () => PEOPLE.filter(([v]) => v !== 'supporters' || APP.views.supporters?.top);
const start = () => { const here = (id, title, press) => ({ type: 'act', id, title, press });
  return [['People', people().map(([k, w]) => here(k, w, ['go', k]))], ['Opened lately', APP.lately().slice(0, 3).map(x => here(x.hash, x.name, ['to', x.hash]))], ['Do', DO()],
    ['Help', [here('how', 'How do I…', ['go', 'me/help']), here('words', 'Capitol words and dates', ['leaf', 'help', 'words'])]]].filter(x => x[1].length); };
const TRY = 'Type a bill, a name, a word like lunch or housing, a question like “food bills that need a hearing”, or what you want to do';

// ---------- the answers, by what they are ----------
// key: the group's own name in the row of words on top, where it can be asked for alone; without one it only stands under All. few: how many of it stand under All.
const GROUPS = [['', 'Answer', ['ask'], 4], ['', 'Do', ['do', 'act'], 4], ['', 'With you', ['job'], 3], ['', 'With others', ['theirs'], 3], ['', 'Hearings', ['hearing'], 8], ['bills', 'Bills', ['bill'], 3], ['new', 'Not on our list', ['untracked'], 2], ['people', 'People', ['legislator', 'person', 'coalition', 'supporter', 'note'], 3],
  ['committees', 'Committees', ['committee'], 2], ['issues', 'Issues', ['issue', 'subject'], 2], ['testimony', 'Testimony', ['letter'], 2], ['messages', 'Messages', ['message'], 2], ['', 'Pages', ['place'], 3], ['', 'Help', ['how', 'word'], 2]];
const groupOf = r => GROUPS.findIndex(g => g[2].includes(r.type === 'job' && r.other ? 'theirs' : r.type)), LAST = /^(Do|Pages|Help)$/;
/** the answers in their groups. The group of the first answer stands first; what one can do, pages and help come last unless that is what was asked for */
function sorted(l) {
  const by = new Map(); l.forEach(r => { const g = groupOf(r); if (g < 0) return; if (!by.has(g)) by.set(g, []); by.get(g).push(r); }); const all = [...by], top = all[0]?.[0], late = g => g !== top && LAST.test(GROUPS[g][1]);
  return all.sort((a, b) => late(a[0]) - late(b[0])).map(([g, rows]) => ({ key: GROUPS[g][0], name: GROUPS[g][1], few: GROUPS[g][3], rows }));
}

// ---------- one answer: its name, and under it one line ----------
const short = (s, n) => s.length > n ? s.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : s;
const lit = s => E.mark(s, words), row = (title, ...more) => `<span class="s-t">${title}</span>${more.filter(Boolean).length ? `<span class="s-n">${more.filter(Boolean).join('. ')}</span>` : ''}`;
const billNm = n => `${lit(M.bill(n).name)}, ${K.num(n, 1)}`, say1 = s => s && s[0].toUpperCase() + s.slice(1);
const nextDate = () => { const g = M.gates()[0]; return g ? `Next: ${esc(g.name)}, ${M.date(g.t)}` : ''; };
const rows = {
  bill: r => { const b = M.bill(r.id); return row(billNm(r.id), b.position != null && b.stage !== 'stopped' && esc(M.POSITION[b.position]), lit(M.answer(r.id).where), b.stage !== 'stopped' && esc(M.leadSays(b)), K.next ? K.next(r.id) : ''); },
  committee: r => { const c = M.committee(r.id), n = M.working().filter(b => b.stage !== 'stopped' && b.at.includes(r.id)).length; return row(lit(r.title), c.chair ? `${lit(c.chair)} chairs it` : 'Its chair is not listed yet', n && `${n} of our bills ${n === 1 ? 'waits' : 'wait'} there`); },
  job: r => { const j = M.job(r.id); return row(esc(r.title), billNm(r.bill), r.other && j && (h => h ? `With ${esc(h)}` : 'With nobody yet')(M.holder(j)), j && esc(say1(M.byWords(j)))); },
  // A bill we do not track says so.
  untracked: r => row(`${lit(short(r.title, 90))}, <span class="nb">${esc(r.id)}</span>`, 'We do not track it', String(r.year) !== String(M.state().year) && esc(r.year || ''), !E.fits(M.plain(r.title), words) && lit(part(r.about, 110))),
  legislator: r => { const l = M.legislator(r.id), y = M.yours(r.id), k = y.bills.length; return row(lit(r.title), lit(r.sub), lit([l.town, l.island].filter(Boolean).join(', ')), k && `${y.chair ? 'Has' : 'Votes on'} ${k > 3 ? `${k} of your bills` : `your ${esc(M.list(y.bills))}`}`); },
  issue: r => row(lit(r.title), esc(r.sub)),
  subject: r => row(lit(r.title), `All our bills on it, ${esc(r.sub)}`),
  note: r => row(lit(part(r.title, 140)), `A note about ${esc(r.sub)}`, esc(r.more)),
  message: r => row(lit(part(r.title, 140)), `${lit(r.who)}, ${esc(M.when(r.at))}`, esc(r.sub)),
  hearing: r => row(esc(r.title), esc(r.sub), esc(r.more)),
  word: r => row(lit(r.title), esc(r.sub).replace(/\.$/, ''), esc(APP.wordWhen(r.title))),
  letter: r => row(lit(r.title), esc(r.sub), r.past && esc(M.committee(r.past[0]).full)),
  place: r => row(lit(r.title), r.id === 'picture/team' ? esc([...new Set(M.behind().map(j => M.who(j)).filter(Boolean))].join(', ')) || 'Nobody' : r.id === 'help' ? nextDate() : esc(r.sub)),
  supporter: r => row(lit(r.title), esc(r.sub)), ask: r => row(esc(r.title), esc(r.sub)), act: r => row(esc(r.title), esc(r.sub)),
};
// A bill found by a word further on in its summary shows the part with that word; a message the sentence.
const part = (s, n) => { s = String(s || ''); const w = words.flatMap(x => [x, ...E.kin(x).map(k => k.k)]).filter(x => x.length > 2), at = Math.min(...w.map(x => { const m = new RegExp(`(^|[^\\p{L}\\p{N}])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').exec(s.toLowerCase()); return m ? m.index + m[1].length : -1; }).filter(i => i >= 0), 1e9); return at === 1e9 || at < n - 30 ? short(s, n) : '…' + short(s.slice(at - 45).replace(/^\S*\s/, ''), n); };
const plainRow = r => row(lit(r.title), r.sub && esc(r.sub));
const phoneOf = r => r.type === 'legislator' ? M.legislator(r.id)?.phone : r.type === 'committee' ? M.committee(r.id).phone : '';

const FAILED = '<p class="s-none">Bills that are not on our list could not be searched just now. Type again to try again.</p>', chev = K.line('next', 24);
// On a laptop the number itself: what one does with it there is dial it on another phone, and it showed only under the pointer (round 2).
const option = (r, i, q) => { const tel = r.type === 'legislator' && phoneOf(r); return `<div class="fd-one" role="presentation"><button type="button" role="option" tabindex="-1" id="s-${i}" class="fd-r" data-do="pick" data-a="${i}" aria-selected="${i === at}"><span class="s-m">${(rows[r.type] || plainRow)(r)}</span></button>${tel ? `<a class="btn second small fd-call" href="tel:${esc(tel.replace(/[^\d+]/g, ''))}" title="${esc(tel)}" aria-label="Call ${esc(r.title)}, ${esc(tel)}">${small() ? 'Call' : esc(tel)}</a>` : ''}</div>`; };
const group = (name, body) => `<div class="fd-g" role="group" aria-label="${esc(name)}"><p class="fd-n" aria-hidden="true">${esc(name)}</p><div class="fd-l">${body}</div></div>`;
/** the testimony we wrote about it, in one line under the bills: it stood in the answers only when the word testimony was typed too */
const written = q => { if (/^[hs]c?[br]\s*\d/i.test(q)) return ''; const n = M.pastLetters(words.join(' ')).length; return n ? `<button type="button" class="fd-all" ${K.does('find-letters')}>${n} ${n === 1 ? 'testimony' : 'testimonies'} we wrote${chev}</button>` : ''; };
APP.verbs['find-letters'] = () => { box.value = `${box.value.trim()} testimony`; tab = 'testimony'; if (onPage()) remember(); fetchOutside(); draw(); if (!small()) quietly(); };
/** all of our bills with these words, as a list on the page Bills: its number is the list's own, and it is offered only where that is the number found here */
const asList = (q, n0) => { const f = { who: 'all', words: q, also: 'watch,stopped' }, l = LIST.rows('bills', f); if (l.length < 2 || l.length !== n0) return ''; const n = l.filter(b => b.stage !== 'stopped' && b.stage !== 'law').length; return `<button type="button" class="fd-all" ${K.does('find-to', `#bills?${new URLSearchParams(f).toString().replace(/%2C/g, ',')}`)}>All ${l.length} as a list${n && n < l.length ? `, ${n} still alive` : ''}${chev}</button>`; };

// keepAt: a late arrival must not move the answer somebody has chosen
function draw(keepAt) {
  const q = box.value.trim(), had = keepAt && at >= 0 && found[at]; words = E.split(q); const all = q ? ask(q) : [], pending = q && outside.asked === q && !outside.rows, failed = q && outside.asked === q && outside.failed, gs = q ? sorted(all) : [];
  if (tab && !gs.some(g => g.key === tab)) tab = '';      // the words on top are the groups there are
  const shown = !q ? start().map(([name, rows]) => ({ name, rows })) : tab ? gs.filter(g => g.key === tab) : gs, alone = shown.length === 1; found = [];
  const body = shown.map(g => { const n = !q ? g.rows.length : tab ? SHOWN : g.few * (alone ? 3 : 1), l = g.rows.slice(0, n), html = l.map(r => { found.push(r); return option(r, found.length - 1, q); }).join(''), rest = g.rows.length - l.length;
    const more = g.key === 'bills' && q ? asList(q, g.rows.length) : ''; return group(g.name, `${html}${g.key === 'bills' && !gs.some(x => x.key === 'testimony') ? written(q) : ''}${more || (rest > 0 && g.key && !tab ? `<button type="button" class="fd-all" data-do="find-tab" data-a="${g.key}">${g.rows.length} in all${chev}</button>` : rest > 0 ? `<p class="s-none">${rest} more. Type more words.</p>` : '')}${tab === 'messages' ? further() : ''}`); }).join('');
  at = q && found.length ? 0 : -1; if (had) { const i = found.findIndex(x => x.type === had.type && x.id === had.id && x.title === had.title); if (i >= 0) at = i; }
  const other = q && words.length ? E.also(words, found.filter(r => /^(bill|issue|message|letter)$/.test(r.type)).flatMap(r => r.type === 'bill' ? [E.lineOf(M.bill(r.id)).head] : [M.plain(r.title)])) : [];
  const named = gs.filter(g => g.key), tabs = named.length > 1 || tab ? `<div class="fd-tabs" role="group" aria-label="Only one kind">${[['', 'All', 0], ...named.map(g => [g.key, g.name, g.rows.length])].map(([k, w, n]) => `<button type="button" data-do="find-tab" data-a="${k}" aria-pressed="${k === tab}">${esc(w)}${n ? ` <em>${n}</em>` : ''}</button>`).join('')}</div>` : '';
  const out = opened && !(small() && !q); list.hidden = !out; box.setAttribute('aria-expanded', out);      // on the phone the page itself is there until a word is typed
  list.innerHTML = `${tabs}${other.length ? `<p class="fd-also">Also looked for <b>${esc(other.join(' and '))}</b></p>` : ''}${!q ? `<p class="fd-also">${TRY}</p>` : ''}<div role="listbox" id="find-opts" aria-label="Answers"${q ? '' : ' class="start"'}>${body}</div>${found.length ? (failed ? FAILED : '') + (gs[0]?.name === 'Do' ? '<p class="fd-also">You can also type: lead HB 1523, follow HB 1523, or give HB 1523 to Kevin</p>' : '') : failed ? FAILED : `<p class="s-none">${pending ? 'Looking at the Capitol’s other bills' : `Nothing for “${esc(q)}”. Try a bill’s number, a person or a committee.`}</p>`}`;
  if (!keepAt) list.scrollTop = 0; mark(); clearTimeout(told); if (opened && q && !pending) told = setTimeout(() => APP.say(all.length ? `${all.length} found` : 'Nothing found'), 500);
}
// The messages here go back 90 days. Older ones are looked for when somebody asks, and stay for this visit.
let older = { asked: '', rows: null };
const further = () => older.asked === box.value.trim() ? older.rows ? `<p class="s-none">${older.failed ? 'Older messages could not be read just now.' : 'That is everything, older messages too.'}</p>` : '<p class="s-none" role="status">Looking at older messages</p>' : `<button type="button" class="fd-all" data-do="find-older">These go back 90 days. Look further back${chev}</button>`;
APP.verbs['find-older'] = async () => { const y = older = { asked: box.value.trim(), rows: null }; draw(true); try { y.rows = (await olderMessages(y.asked)).map(m => { const b = (S.bills || []).find(x => x.id === m.bill_id); return b && { id: m.id, bill: (M.bills().find(x => x.raw.id === b.id) || {}).number, who: M.nameOfId(m.advocate_id), text: m.body, at: M.toT(m.created_at) }; }).filter(m => m?.bill && !M.state().messages.some(t => t.id === m.id)); } catch (e) { y.rows = []; y.failed = true; console.warn('older messages', e?.message || e); } if (older === y && opened) draw(true); };
APP.verbs['find-tab'] = k => { tab = k; draw(); if (!small()) quietly(); };
function mark() { $$('[role=option]', list).forEach((e, i) => { const on = i === at; e.setAttribute('aria-selected', on); if (on) e.scrollIntoView({ block: 'nearest' }); }); at >= 0 ? box.setAttribute('aria-activedescendant', 's-' + at) : box.removeAttribute('aria-activedescendant'); }
// The bills that are not on our list: asked a moment after the last key, and dropped if the words have changed by then.
const joined = q => q.replace(/^([hs]c?[br])\s+(?=\d+$)/i, '$1');      // "HB 5" is one number: asked for in two parts, HB 5 itself was not among the first forty
function fetchOutside() {
  const q = box.value.trim(); clearTimeout(wait);
  const words = joined(q).split(/\s+/).filter(w => !E.SMALL.test(w.toLowerCase())).join(' ');
  if (words.length < 3 || /^(lead|follow|give|mute)\s/i.test(q) || E.question(q)) { outside = { asked: '', rows: null }; return; }
  const y = outside = { asked: q, rows: null };
  wait = setTimeout(async () => { let l = []; try { l = await (DEMO ? F.searchPractice(words) : F.searchLive(words)); } catch (e) { y.failed = true; console.warn('search', e?.message || e); } if (outside !== y || box.value.trim() !== q) return; y.rows = l || []; if (opened) draw(true); }, 200);
}
// Supporters are read once, when an admin looks for a name; the database gives them to nobody else.
function fetchPeople() { const q = box.value.trim(); if (!M.admin() || S.peopleLoaded || S.peopleLoading || !/[a-z]{3}|@/i.test(q) || /^[hs]c?[br]\s*\d/i.test(q)) return; DB.loadPeople().then(() => { if (opened) draw(true); }, e => console.warn('supporters', e?.message || e)); }
// On a phone the words stand in the address, for Back. Never what may be somebody's name, email, phone number or street address: that is kept in this page's memory only, for the step it was typed in.
const STREET = /\d{2,}[\d-]*[a-z]?\s+.*\b(?:street|avenue|ave|highway|hwy|road|rd|drive|dr|blvd|boulevard|way|place|pl|lane|ln|loop|parkway|pkwy|circle|court)\b/i;      // "who serves 1130 N Nimitz Hwy"
let held = { n: -1, q: '' }; const step = () => history.state?.n ?? -1, secret = q => q.includes('@') || E.isAddress(q) || E.halfAddress(q) && /\s/.test(q) || STREET.test(q) || /\d{5}|\d{3}\D\d{4}/.test(q) || M.admin() && (S.peopleLoading || supporters(q).length > 0);
const remember = () => { const q = box.value.trim(), s = !!q && secret(q); held = { n: step(), q: s ? q : '' }; APP.set({ q: s || !q ? {} : { q } }); };
function show(on) {
  wrap.classList.toggle('open', on && !!(box.value || !small()));
  if (on === opened) return; opened = on;
  if (on) { tab = ''; draw(); } else { list.hidden = true; box.setAttribute('aria-expanded', false); box.removeAttribute('aria-activedescendant'); }
}
// Closed, and the keyboard goes back to where it was.
function leave() {
  box.value = ''; show(false);
  if (onPage()) { APP.set({ q: {} }); show(true); return quietly(); }
  const back = came && document.contains(came) && came.getClientRects().length ? came : null;
  if (back && back !== box) back.focus({ preventScroll: true }); else box.blur();
}

const quietly = () => { quiet = true; box.focus({ preventScroll: true }); quiet = false; };
const HELD = /^(do|act)$/;      // these leave the page as it is: what they did is said at the foot
function pick(i) {
  const r = found[i]; if (!r) return; if (!small()) { show(false); box.value = ''; }      // on the phone the answers stay under whatever is opened, for the way back
  // closing a panel comes back here: to the box without opening the list; on the phone to the answers, without the keyboard coming up
  const home = () => { if (small()) box.blur(); else quietly(); }, leaf = (id, arg) => { home(); APP.leaf(id, arg); };
  if (small()) box.blur(); else if (HELD.test(r.type)) quietly();
  switch (r.type) {
    case 'do': return APP.change(r.run, { stay: true, tell: true });
    case 'act': return APP.verbs[r.press[0]](...r.press.slice(1));
    case 'ask': return r.who ? leaf('team-write', r.who) : APP.to(r.id);
    case 'job': return r.other ? APP.open('bill', r.bill) : APP.go('next-up', r.id);      // Next Up holds only your own list
    case 'letter': return leaf('past', r.key);
    case 'note': return APP.to(`${write({ v: 'legislator', a: r.id })}/talks`);
    case 'message': return M.bill(r.id) ? APP.to(write({ v: 'bill', a: r.id, line: 'messages' })) : null;
    case 'subject': return APP.to(`#bills?who=all&subject=${encodeURIComponent(r.id)}&group=issue`);
    case 'how': return leaf('help', r.id);
    case 'word': return leaf('word', r.id);
    case 'place': return r.id === 'nolead' ? APP.verbs.to('#bills?who=all&lead=nobody') : LEAF[r.id] || APP.under.some(x => x.id === r.id) ? leaf(LEAF[r.id] || r.id, r.id === 'help' ? 'words' : undefined) : APP.go(r.id);
    case 'person': return APP.open('teammate', r.id);
    case 'coalition': return APP.to(`#coalition/${encodeURIComponent(r.id)}`);
    case 'untracked': return APP.open('bill', r.id);
    default: return APP.open(r.type, r.id);      // bill, issue, legislator, committee, hearing, supporter: each has its page, and Back comes back here
  }
}
APP.verbs['find-home'] = v => { APP.verbs['find-to']('#legislators?who=all'); requestAnimationFrame(() => { const i = $('#people-q-legislators'); if (!i) return; i.value = v; i.focus({ preventScroll: true }); i.dispatchEvent(new Event('input', { bubbles: true })); }); };
APP.verbs['find-to'] = hash => { if (small()) box.blur(); else { show(false); box.value = ''; } APP.to(hash); };

const GLASS = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.6" cy="8.6" r="5.8" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="m13 13 4.4 4.4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
export function mount(el) {
  if (!el) return; wrap = el;
  el.innerHTML = `<label class="sr" for="find-box">Find a bill, a person or a page</label>${GLASS}<input id="find-box" type="text" role="combobox" aria-expanded="false" aria-controls="find-opts" aria-autocomplete="list" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="Find a bill, a person or a page"><button type="button" class="find-x" aria-label="Clear">${K.line('close', 24)}</button><div id="find-list" hidden></div>`;
  box = $('input', el); list = $('#find-list', el); APP.verbs.pick = i => pick(+i);
  APP.phone.addEventListener('change', () => show(false)); show(false);
  $('.find-x', el).addEventListener('click', () => leave());
  box.addEventListener('input', () => { opened = true; wrap.classList.toggle('open', !!(box.value || !small())); tab = ''; if (onPage()) remember(); fetchOutside(); fetchPeople(); draw(); });
  box.addEventListener('focus', ev => { if (ev.relatedTarget && !wrap.contains(ev.relatedTarget)) came = ev.relatedTarget; if (quiet) return; show(true); });
  box.addEventListener('click', () => show(true));
  // On the phone the keyboard can be put away while the answers stay; they close by the button, by Escape or by going elsewhere.
  wrap.addEventListener('focusout', ev => { if (!APP.phone.matches && !(ev.relatedTarget && wrap.contains(ev.relatedTarget))) show(false); });
  list.addEventListener('mousedown', ev => ev.preventDefault());                          // the box keeps the keyboard while the mouse picks
  list.addEventListener('mousemove', ev => { const o = ev.target.closest('[role=option]'), i = o ? +o.dataset.a : -1; if (o && box.value.trim() && i !== at) { at = i; $$('[role=option]', list).forEach((e, k) => e.setAttribute('aria-selected', k === at)); box.setAttribute('aria-activedescendant', 's-' + at); } });
  box.addEventListener('keydown', ev => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
    if (d) { ev.preventDefault(); if (!opened) return show(true); if (found.length) { at = at < 0 ? (d > 0 ? 0 : found.length - 1) : (at + d + found.length) % found.length; mark(); } }
    else if (ev.key === 'Enter' && opened) { ev.preventDefault(); if (at >= 0) pick(at); }
  });
  wrap.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); leave(); } });      // also from the words on top, which Tab reaches
  document.addEventListener('keydown', ev => { if (ev.key === '/' || ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k')) quiet = false; }, true);   // asked for by key: the list opens
  M.on(() => { if (opened) draw(true); });
  // Another page, or this one again: the box holds what the address holds.
  const where = () => `${APP.at.v}?${APP.at.q?.q || ''}`;
  APP.onDraw.push(() => { if (small() ? !onPage() : at0 === where()) { if (small() && opened) { box.value = ''; show(false); } return; } const left = !small() && at0?.startsWith('find?'); at0 = where(); if (APP.at.v !== 'find') { if (left) { box.value = ''; show(false); } return; } const q = APP.at.q.q || (held.n === step() ? held.q : ''); if (box.value.trim() !== q) { box.value = q; tab = ''; fetchOutside(); } if (q || small()) { show(true); draw(true); } if (!small()) box.focus({ preventScroll: true }); });
}

// Find as a page: on a phone, where the bar calls it More, and on a laptop for whoever opens its address. What can be reached without typing stands under the box (moremenu.js).
APP.page('find', { of: 'people', name: () => small() ? 'More' : 'Find', draw: () => { const l = APP.lately().slice(0, 3); return `<h1 class="sr">${small() ? 'More' : 'Find'}</h1><div class="fd-page">${asPage()}${l.length ? `<section><h2>Opened lately</h2><ul>${l.map(x => `<li><button type="button" ${K.does('to', x.hash)}>${esc(x.name)}</button></li>`).join('')}</ul></section>` : ''}</div>`; } });

// ---------- a bill we do not track: what the Capitol has on it (bills-7) ----------
// Its page is billpage.js's; here is what stands under the name there. K.capitol(f) gives it, f the bill as it was read (fetched.js).
const listOf = v => (Array.isArray(v) ? v : String(v || '').split(/[,;]/)).map(x => typeof x === 'string' ? x.trim() : x?.name || x?.n || x?.bill_number || x?.number || '').filter(Boolean);
K.capitol = f => {
  if (!f) return ''; const day = d => M.date(M.toT(`${String(d).slice(0, 10)}T12:00:00-10:00`)), h = f.id && !DEMO ? F.ask(`hearings:${f.id}`, async () => (await DB.billHearings(f.id)).hearings) : [], now = M.now(), at = x => M.toT(x.scheduled_at);
  const l = (h || []).slice().sort((a, b) => at(b) - at(a)), next = l.filter(x => at(x) > now && x.status !== 'cancelled').reverse(), was = l.filter(x => at(x) <= now && x.status !== 'cancelled').slice(0, 5), one = x => `${esc(M.when(at(x)))}, ${esc(M.stopName(String(x.committee || '').split(/[\/,-]/).map(c => c.trim()).filter(Boolean)))}${x.room ? `, ${/\d/.test(x.room) ? 'room ' : ''}${esc(String(x.room).replace(/^(conference room|cr|room)\s*/i, ''))}` : ''}`;
  const facts = [['Last action', f.last_action && `${esc(String(f.last_action).replace(/\.\s*$/, ''))}${f.last_action_date ? `, ${esc(day(f.last_action_date))}` : ''}`], ['Coming hearings', next.map(one).join('<br>') || (h === null ? 'Looking them up' : h === undefined ? 'They could not be read just now' : DEMO ? '' : 'None')], ['Hearings it had', was.map(one).join('<br>')], ['Introduced by', esc(listOf(f.sponsors).slice(0, 6).join(', '))], ['The same bill in the other chamber', listOf(f.companions).map(n => n.replace(/^([A-Z]+)\s*(\d+)$/, '$1 $2')).map(n => `<a class="ms-link" href="${esc(write({ v: 'bill', a: n }))}" ${K.does('page', 'bill', n)}>${K.num(n, 1)}</a>`).join(', ')]].filter(x => x[1]);
  return `<div class="fd-capitol">${facts.length ? `<h2>What the Capitol has on it</h2><dl class="u-facts">${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>` : DEMO ? '<p class="u-note">The practice copy knows only its number and what it is about.</p>' : ''}</div>`;
};
