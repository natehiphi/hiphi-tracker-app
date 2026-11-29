// The public page's first load (R-122): the kernel and the modules on the first wave must not pull the bill-level code.
//   node tools/check_split.mjs        exits 1 with the reasons when the split is broken. Run by .github/workflows/tests.yml.
import fs from 'node:fs';
import path from 'node:path';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const imports = f => [...read(f).matchAll(/^import\s[^;]*?from\s+'([^']+)'/gm)].map(m => m[1]);
const bad = [];
// 1. the kernel imports nothing bill-level
for (const dep of imports('pub/kernel.js')) if (/core\.js|stops\.js|rank\.js|demo\.js/.test(dep)) bad.push(`pub/kernel.js imports ${dep}`);
// 2. the first wave imports only the kernel (and each other), never core.js: a static import there would bring it back
for (const f of ['pub/app.js', 'pub/ui.js', 'pub/fx.js', 'pub/keep.js', 'pub/visitlog.js', 'pub/variant.js', 'pub/errlog.js', 'pub/topics.js', 'pub/start.js'])
  for (const dep of imports(f)) if (/\/core\.js$|stops\.js|demo\.js|lessons\.js|bill\.js|home\.js|actions\.js|start-rest\.js/.test(dep)) bad.push(`${f} imports ${dep} on the first wave`);   // rank.js (4 KB) may ride along: the topics tiles score with it
// 3. the kernel's copy of HELD_RE equals stops.js's
const re = f => (/^export const HELD_RE = (.*)$/m.exec(read(f)) || [])[1];
if (re('pub/kernel.js') !== re('stops.js')) bad.push('HELD_RE differs between pub/kernel.js and stops.js');
// 4. track.html preloads the kernel for everyone and core.js only from its inline script (for the browsers that need it first)
const html = read('track.html');
if (!/<link rel="modulepreload" href="pub\/kernel\.js">/.test(html)) bad.push('track.html does not preload pub/kernel.js');
if (/<link rel="modulepreload" href="pub\/(core|demo)\.js">|<link rel="modulepreload" href="stops\.js">/.test(html)) bad.push('track.html preloads the bill-level code for everyone');
// 5. every module the first wave and the first screens import is named in track.html (R-357 5a). A module's own imports are
//    known to the browser only once it has arrived and been read, so a nested one the page does not name costs a round trip
//    on its own (400 ms on a slow phone; i18n.js -> words/live.js, plans.js -> langpick.js were three such hops). The head's
//    modulepreload lines and the inline script's lists (a first visit's start.js, a returner's calm/home.js, a bill link's
//    bill.js) must between them name the whole static import tree of each. Add the name where the message says.
const staticDeps = f => [...read(f).matchAll(/^(?:import|export)\s[^;]*?from\s+'([^']+)'|^import\s+'([^']+)'/gm)].map(m => m[1] || m[2]).filter(d => d.startsWith('.'));   // import ... from, export ... from, import '...'
const tree = entry => {
  const seen = new Set(), todo = [entry];
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
    for (const d of staticDeps(f)) todo.push(path.posix.normalize(path.posix.join(path.posix.dirname(f), d)));
  }
  return [...seen];
};
// Each screen is held to its own list (R-419): Home's list once missed myprofile.js and titles.js because the bill's list names them, and
// a check that looked for a name anywhere in the page let it pass; each was a round trip nobody preloaded. A screen's modules are named in
// the head's modulepreload lines or in the lists its inline script puts together for it: core + home (calm Home), core + bill, start,
// and under look 4 (?look4=1) those plus startL4, homeL4, billL4. A dynamic import a screen awaits before it draws is one more entry.
const headLinks = new Set([...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map(m => m[1]));
const listOf = name => { const m = new RegExp(`var ${name} = \\[([^\\]]*)\\]`).exec(html); if (!m) { bad.push(`track.html has no "var ${name} = [...]" list in its inline script`); return []; } return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]); };
const L = Object.fromEntries(['core', 'start', 'bill', 'home', 'startL4', 'homeL4', 'billL4'].map(n => [n, listOf(n)]));
if (!/new URLSearchParams\(location\.search\)\.get\('look4'\) === '1'/.test(html)) bad.push("track.html's inline script does not test look 4 the way pub/app.js L4() does (look4 equal to '1')");
const unnamed = new Map();
const need = (what, entries, lists, files = []) => {
  const have = new Set([...headLinks, ...lists.flat()]), used = new Set();
  for (const e of entries) for (const f of tree(e)) { used.add(f); if (!have.has(f)) unnamed.set(f, [...(unnamed.get(f) || []), what]); }
  for (const f of files) if (!used.has(f)) bad.push(`track.html's list for ${what} names ${f}, which nothing of its screen imports: a download for nothing`);
};
need('the first wave', ['pub/app.js'], []);
need('a first visit', ['pub/start.js'], [L.start], L.start);
need('a first visit in look 4 (its welcome awaits l4/marks.js)', ['pub/start.js', 'pub/l4/marks.js'], [L.start, L.startL4], [...L.start, ...L.startL4]);
need('a returner\u2019s Home', ['pub/calm/home.js'], [L.core, L.home], L.home);
need('a returner\u2019s Home in look 4', ['pub/l4/home.js'], [L.core, L.home, L.homeL4], [...L.home, ...L.homeL4]);
need('a bill link', ['pub/bill.js'], [L.core, L.bill], L.bill);
need('a bill link in look 4', ['pub/l4/bill.js'], [L.core, L.bill, L.billL4], [...L.bill, ...L.billL4]);
for (const [f, whats] of unnamed) bad.push(`track.html does not name ${f}, which ${whats.join(' and ')} import${whats.length > 1 ? '' : 's'}: add it to the modulepreload lines or to that screen's list in the inline script`);
// 6. what a phone's first wave leaves out (R-357 5c). The first screen asks for these in pub/app.js (or, for print.css, track.html's
//    printer does once the screen is drawn): none is named in track.html outside <noscript>, and the sending half of the counts is
//    imported by no first-wave module (pub/visitlog.js, the small shell, carries every call and loads it after the first screen).
const asked = html.replace(/<noscript>[\s\S]*?<\/noscript>/g, '');
for (const f of ['pub/actions.css', 'pub/wide.css', 'pub/print.css'])
  if (new RegExp(`(?<![\\w-])href="${f.replace('.', '\\.')}"`).test(asked)) bad.push(`track.html asks for ${f} before the first screen is drawn: pub/app.js loads it (actions.css, wide.css) or the printer does (print.css, data-href)`);
if (/visitlog-send\.js/.test(asked)) bad.push('track.html names pub/visitlog-send.js: it loads after the first screen (pub/visitlog.js)');
if (imports('pub/visitlog.js').length) bad.push(`pub/visitlog.js imports ${imports('pub/visitlog.js').join(', ')}: it is the small shell every module carries; what it needs lives in pub/visitlog-send.js`);
for (const [what, entry] of [['the first wave', 'pub/app.js'], ['a first visit', 'pub/start.js'], ['a returner\u2019s Home', 'pub/calm/home.js'], ['a bill link', 'pub/bill.js']])
  if (tree(entry).includes('pub/visitlog-send.js')) bad.push(`${what} imports pub/visitlog-send.js statically: only pub/visitlog.js may, by import()`);
if (bad.length) { console.error('the first load is not what it should be:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('split ok: the first wave carries the kernel only');
