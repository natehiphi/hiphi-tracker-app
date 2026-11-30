// Turns a position in the published (trimmed) site's code back into the repo's own file, line and column (R-422).
// An error report records `file:line:col` (pub/errlog.js); the published file is nearly one long line (only
// line breaks inside template literals stay), so the position is mostly a column in line 1. Each trimmed file has a <file>.map beside it (tools/trim.mjs).
//   node tools/unmap.mjs pub/home.js:1:23456                 reads the map from the published site
//   node tools/unmap.mjs pub/home.js:1:23456 --base URL      or another copy of it (e.g. http://127.0.0.1:8852/)
//   node tools/unmap.mjs pub/home.js:1:23456 --map path      or a local .map file
// Prints the original file:line:col and that line of the source. No dependencies.
import fs from 'node:fs';

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };
const spec = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const m = /^(.+?):(\d+):(\d+)$/.exec(spec || '');
if (!m) { console.error('usage: node tools/unmap.mjs <file>:<line>:<col> [--base URL | --map path]   (line and col as in the error report, line 1-based)'); process.exit(2); }
const [, file, line, col] = m, L = +line - 1, C = +col - 1;   // an error report's line and column are 1-based (V8's stack text); the map's are 0-based
const base = (opt('--base') || 'https://natehiphi.github.io/hiphi-tracker-app/').replace(/\/?$/, '/');
const mapText = opt('--map') ? fs.readFileSync(opt('--map'), 'utf8') : await fetch(base + file.replace(/^\//, '') + '.map').then(r => { if (!r.ok) throw new Error(`${r.status} for ${base}${file}.map`); return r.text(); });
const map = JSON.parse(mapText);

// Base64 VLQ: 5 bits a digit, the 6th bit says "more", the lowest bit of the result is the sign.
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function* vlq(seg) {
  let v = 0, shift = 0;
  for (const ch of seg) {
    const d = B64.indexOf(ch);
    v += (d & 31) << shift;
    if (d & 32) { shift += 5; continue; }
    yield (v & 1) ? -(v >> 1) : v >> 1;
    v = 0; shift = 0;
  }
}

// mappings: ';' ends a generated line, ',' ends a segment: [genCol, source, origLine, origCol, (name)], all but the
// first column relative to the previous segment (the line and source ones carry over across lines).
let best = null, src = 0, oLine = 0, oCol = 0;
map.mappings.split(';').forEach((lineText, gl) => {
  let gc = 0;
  for (const seg of lineText.split(',')) {
    if (!seg) continue;
    const f = [...vlq(seg)];
    gc += f[0];
    if (f.length < 4) continue;
    src += f[1]; oLine += f[2]; oCol += f[3];
    if (gl === L && gc <= C) best = { src, oLine, oCol, gc };   // the nearest mapping at or before the column
  }
});
if (!best) { console.error(`no mapping at or before line ${line}, column ${col}`); process.exit(1); }
const name = map.sources[best.src];
console.log(`${name}:${best.oLine + 1}:${best.oCol + 1}   (mapped from column ${best.gc + 1}${best.gc === C ? '' : `, ${C - best.gc} columns before the position`})`);
const text = (map.sourcesContent && map.sourcesContent[best.src]) || '';
const srcLine = text.split('\n')[best.oLine];
if (srcLine !== undefined) console.log(srcLine.length > 220 ? srcLine.slice(0, 220) + ' ...' : srcLine);
