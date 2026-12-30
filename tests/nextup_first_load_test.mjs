// Next Up asks for everything its first screen needs at once (R-438, 24 Dec 2026). A file nextup.html does not name is found only when the file that imports it has arrived and been read: a round
// trip more on every first visit, and nothing looks broken. This fails when a file that Next Up loads is missing from nextup.html's list, when the list names one that nothing imports, and when the
// sample data or the sign-in library is asked for at another address than staff6/data.js uses (then it comes twice).
// Next Up 2 (nextup2.html, R-451) is held to the same.
//   node tests/nextup_first_load_test.mjs        run by tools/quick_checks.mjs, before every push and on GitHub
import fs from 'node:fs';
import path from 'node:path';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const bad = [], said = [], data = read('staff6/data.js');

for (const [name, page] of [['Next Up', 'nextup.html'], ['Next Up 2', 'nextup2.html']]) {
const html = read(page);

// 1. the modules: main.js and everything it imports, all the way down
const importsOf = s => [...s.matchAll(/^\s*(?:import|export)\s(?:[^'";]*?\sfrom\s*)?['"]([^'"]+)['"]/gm)].map(m => m[1]).filter(d => d.startsWith('.'));
const entry = /<script type="module" src="([^"]+)"/.exec(html)?.[1], seen = new Set(), todo = [entry];
while (todo.length) { const f = todo.pop(); if (seen.has(f)) continue; seen.add(f); for (const d of importsOf(read(f))) todo.push(path.posix.join(path.posix.dirname(f), d)); }
// named in two places: the largest beside the stylesheets, the rest in the list of the script after them
const list = /<script>\n\[([^\]]*)\]\.forEach\(function \(f\) \{[^\n]*'modulepreload'/.exec(html), named = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g), ...(list ? list[1].matchAll(/'([^']+)'/g) : [])].map(m => m[1]);
if (!list) bad.push(`${page} has no list of files after its stylesheets, or this test no longer reads it`);
else if (html.indexOf(list[0]) < html.lastIndexOf('<link rel="stylesheet"')) bad.push(`the list of files stands before a stylesheet in ${page}: the first words would wait for all of them`);
if (seen.size < 30) bad.push(`only ${seen.size} files were found from ${entry}: this test no longer reads the imports`);
for (const f of seen) if (!named.includes(f)) bad.push(`${page} does not ask for ${f}, which ${name} loads: add '${f}' to the list after the stylesheets`);
for (const f of named) if (!seen.has(f)) bad.push(`${page} asks for ${f}, which nothing in ${name} imports: a download for nothing, take the line out`);
for (const f of new Set(named)) if (named.filter(x => x === f).length > 1) bad.push(`${page} asks for ${f} twice`);

// 2. the practice copy's sample data: the address and version of demoInit()
const snap = /fetch\('(demo\/snapshot\.json\?v=[^']+)'/.exec(data)?.[1], asked = /'(demo\/snapshot\.json[^']*)'/.exec(html)?.[1];
if (!snap || asked !== snap) bad.push(`${page} asks for ${asked}, staff6/data.js for ${snap}: change the ?v= in ${page} too`);
if (!/export const DEMO = new URLSearchParams\(location\.search\)\.has\('demo'\)/.test(data) || !/new URLSearchParams\(location\.search\)\.has\('demo'\)/.test(html)) bad.push(`${page} does not tell the practice copy from the real tracker as staff6/data.js does (DEMO)`);

// 3. the real tracker's sign-in library and its parts: the one staff6/data.js starts, and the same list as track.html
const lib = /import\('https:\/\/cdn\.jsdelivr\.net\/npm\/([^']+)\/\+esm'\)/.exec(data)?.[1], parts = [...html.matchAll(/'((?:@supabase\/)?[\w-]+@\d[\d.]*)'/g)].map(m => m[1]);
const pub = [...read('track.html').matchAll(/'https:\/\/cdn\.jsdelivr\.net\/npm\/([^']+)\/\+esm'/g)].map(m => m[1]);
if (!lib || parts[0] !== lib) bad.push(`${page} asks for ${parts[0]}, staff6/data.js for ${lib}`);
if (JSON.stringify([...parts].sort()) !== JSON.stringify([...pub].sort())) bad.push(`the library's parts in ${page} differ from track.html's: ${parts.join(' ')} / ${pub.join(' ')}`);
said.push(`${name} asks for its ${named.length} files at once, with the sample data (${snap}) or the library's ${parts.length} parts`);
}

if (bad.length) { console.error(bad.map(b => '- ' + b).join('\n')); process.exit(1); }
console.log(said.join('\n'));
