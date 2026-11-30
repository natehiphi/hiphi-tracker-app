// A trimmed copy of the public tracker for publishing (R-422, the owner's yes of 29 Nov 2026): the code's comments and
// indentation taken out, the code in the repo left exactly as it is. Measured after gzip, comments and indentation are
// 34-39% of each first screen's JS and 45% of its CSS, about 3 s on a weak 3G phone. The repo keeps no build step on
// purpose; this is the one step, run by .github/workflows/pages.yml on the way to the published site, and never needed
// to run or test the repo's own files.
//
//   node tools/trim.mjs <src> <out> [--link] [--deps <dir>]
//
// <src> is a git checkout; <out> must not exist or be empty. The copy holds exactly the files `git ls-files` lists
// (minus any path with a segment starting with a dot, as .github/), plus published.txt. Default: a plain copy. --link: files left untouched are hard links (a local copy costs almost no
// disk); a trimmed file is always written as a NEW file, never through a link, so the repo's own file cannot change.
// esbuild is loaded from <dir> (where `npm install --prefix <dir> esbuild@<version>` was run), so nothing is added to
// the repo. Only whitespace and comments go: names, quotes aside (esbuild prints "double" quotes), imports and
// every file's path stay, and each trimmed file ends with a sourceMappingURL pointing at its <file>.map (the original,
// for DevTools and tools/unmap.mjs).
//
// Checks, each failure printed with its file, exit 1 if any fails (a failed check must publish nothing):
//   a. every trimmed .js passes `node --experimental-default-type=module --check`;
//   b. every trimmed file has the same imports as its original (esbuild's metafile, a real parser);
//   c. no trimmed file is bigger than its original;
// and the output is deterministic (the same input gives the same bytes; tested by running twice).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import os from 'node:os';
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';

// The public tracker's own code. Everything under pub/ (pub/og/ holds only images), plus what the public pages load
// from outside pub/. Staff apps (app.js, styles.css, public.js, staff*/, classic.html ...) are left as they are.
const TRIM_DIRS = [
  'pub/',   // the tracker itself (track.html)
  'one/',   // act.html's one-ask page: its own modules and one.css (act.html preloads them by name)
];
const TRIM_ROOT = [
  'icons.js',        // pub/ modules and track.html, act.html import it: the icon set
  'icons-drawn.js',  // imported by icons.js, preloaded by track.html
  'share-icon.js',   // imported by icons.js, preloaded by track.html
  'stops.js',        // the stage words: imported by pub/core.js, preloaded by track.html and act.html
];
const isTrimmed = f => /\.(js|css)$/.test(f) && (TRIM_DIRS.some(d => f.startsWith(d)) || TRIM_ROOT.includes(f));

const args = process.argv.slice(2);
const flag = n => args.includes(n);
const opt = n => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };
const pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1] === '--deps'));
if (pos.length !== 2) { console.error('usage: node tools/trim.mjs <src> <out> [--link] [--deps <dir>]'); process.exit(2); }
const SRC = path.resolve(pos[0]), OUT = path.resolve(pos[1]), LINK = flag('--link');
const DEPS = path.resolve(opt('--deps') || '.');
const esbuild = createRequire(path.join(DEPS, 'x.js'))('esbuild');

if (fs.existsSync(OUT) && fs.readdirSync(OUT).length) { console.error(`${OUT} is not empty`); process.exit(2); }

const files = execFileSync('git', ['-C', SRC, 'ls-files', '-z'], { maxBuffer: 1 << 28 }).toString().split('\0')
  // Not a path with a segment that starts with a dot: today's site (Jekyll) does not serve those (.gitignore and
  // tests/.gitignore are 404 live), and the Pages artifact leaves them out too, so the copy matches what is live now.
  .filter(f => f && !f.split('/').some(seg => seg.startsWith('.')) && fs.existsSync(path.join(SRC, f)));
const set = new Set(files);
const toTrim = files.filter(isTrimmed);
const fails = [];
const fail = (f, why) => fails.push(`${f}: ${why}`);

for (const f of toTrim) if (set.has(f + '.map')) fail(f, `${f}.map already exists in the repo`);

// The imports of a file, in order, as a real parser sees them (static, export-from, dynamic with a literal, CSS @import and url()).
async function importsOf(abs) {
  const r = await esbuild.build({ entryPoints: [abs], bundle: true, write: false, metafile: true, external: ['*'], logLevel: 'silent',
    outdir: path.join(os.tmpdir(), 'trim-unused'), format: 'esm', loader: { '.js': 'js', '.css': 'css' } });
  const input = Object.values(r.metafile.inputs)[0];
  return input.imports.map(i => `${i.kind}:${i.original || i.path}`);
}

const gz = b => zlib.gzipSync(b, { level: 9 }).length;
const tot = { js: { raw0: 0, raw1: 0, gz0: 0, gz1: 0, n: 0 }, css: { raw0: 0, raw1: 0, gz0: 0, gz1: 0, n: 0 } };
const trimmed = new Map();   // file -> { code, map }

for (const f of toTrim) {
  const src = fs.readFileSync(path.join(SRC, f));
  const base = path.basename(f), css = f.endsWith('.css');
  let r;
  try {
    r = await esbuild.transform(src.toString('utf8'), {
      loader: css ? 'css' : 'js', minifyWhitespace: true, minifyIdentifiers: false, minifySyntax: false,
      target: 'esnext', charset: 'utf8', legalComments: 'none', sourcemap: 'external', sourcesContent: true, sourcefile: base,
    });
  } catch (e) { fail(f, 'esbuild: ' + String(e.message).split('\n')[0]); continue; }
  let code = r.code.replace(/\n+$/, '');
  code += css ? `\n/*# sourceMappingURL=${base}.map */\n` : `\n//# sourceMappingURL=${base}.map\n`;
  trimmed.set(f, { code: Buffer.from(code), map: Buffer.from(r.map) });
}

// Write the copy. A trimmed file is never a link: it is created fresh.
fs.mkdirSync(OUT, { recursive: true });
for (const f of files) {
  const to = path.join(OUT, f);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (trimmed.has(f)) {
    const t = trimmed.get(f);
    fs.writeFileSync(to, t.code, { flag: 'wx' });
    fs.writeFileSync(to + '.map', t.map, { flag: 'wx' });
  } else if (LINK) {
    try { fs.linkSync(path.join(SRC, f), to); } catch { fs.copyFileSync(path.join(SRC, f), to); }
  } else fs.copyFileSync(path.join(SRC, f), to);
}

// published.txt: line 1 the commit this copy was made from, line 2 the UTC time. pages.yml reads the live one to tell
// whether a commit is already published; it also tells anyone which commit is live. Not code, never trimmed or checked.
const head = execFileSync('git', ['-C', SRC, 'rev-parse', 'HEAD']).toString().trim();
fs.writeFileSync(path.join(OUT, 'published.txt'), `${head}\n${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}\n`);

// Checks.
const warned = new Set();
for (const [f, t] of trimmed) {
  const orig = path.join(SRC, f), out = path.join(OUT, f), css = f.endsWith('.css');
  const o = fs.readFileSync(orig);
  const k = tot[css ? 'css' : 'js'];
  k.n++; k.raw0 += o.length; k.raw1 += t.code.length; k.gz0 += gz(o); k.gz1 += gz(t.code);
  if (t.code.length > o.length) fail(f, `trimmed (${t.code.length} bytes) is bigger than the original (${o.length})`);
  if (!css) {
    const c = spawnSync(process.execPath, ['--experimental-default-type=module', '--check', out], { encoding: 'utf8' });
    if (c.status !== 0) fail(f, 'syntax check failed: ' + (c.stderr || '').split('\n').find(l => /Error/.test(l)));
  }
  try {
    const a = await importsOf(orig), b = await importsOf(out);
    if (JSON.stringify(a) !== JSON.stringify(b)) fail(f, `imports differ\n  original: ${a.join(' ')}\n  trimmed:  ${b.join(' ')}`);
    // A relative import that lands on a .js/.css file this script leaves untrimmed: told, not failed.
    for (const imp of a) {
      const spec = imp.slice(imp.indexOf(':') + 1);
      if (!spec.startsWith('.')) continue;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(f), spec));
      if (/\.(js|css)$/.test(target) && !isTrimmed(target) && !warned.has(f + target)) { warned.add(f + target); console.warn(`warning: ${f} imports ${target}, which is not on the trim list`); }
    }
  } catch (e) { fail(f, 'import check: ' + String(e.message).split('\n')[0]); }
}

const n = x => x.toLocaleString('en-US').padStart(10);
console.log(`trimmed ${trimmed.size} files (${tot.js.n} js, ${tot.css.n} css) of ${files.length} copied to ${OUT}${LINK ? ' (links)' : ''}`);
console.log('            raw before   raw after  gzip before  gzip after   gzip saved');
for (const [name, k] of Object.entries(tot)) console.log(`${name.padEnd(4)}${n(k.raw0)}${n(k.raw1)}  ${n(k.gz0)}${n(k.gz1)}   ${(100 * (1 - k.gz1 / (k.gz0 || 1))).toFixed(0)}%`);
console.log('(gzip is each file on its own, level 9; the .map files are extra and are fetched only by DevTools)');

if (fails.length) { console.error(`\n${fails.length} check(s) failed:\n` + fails.join('\n')); process.exit(1); }
console.log('checks passed: syntax, same imports, none bigger');
