// The fresh design (R-451): where the lines lie. Every bill is one line from now to the end of the session, near days wide and far days narrow, as a road looks from where one stands.
// A view only says which lines stand open; the others stay, thin. Nothing here is a number that is shown: those come from facts.js.
import { M, all, onMine, things, cardBills, when, isNow, isLate, first, group, hearing, ends, ordered, step, later, risk, walls, team } from './facts.js';
import * as say from './say.js';

export const G = { W: 0, H: 0, small: false }, N = 150;
const H0 = 4, LEFT = () => G.small ? 16 : 40; let now = 0, end = 1;
/** read the clock once for a drawing: the road begins now and ends a little after the last day on which a bill of ours can stop */
export function clockIn() { now = M.now(); end = Math.max(now + 45 * 24, ...all().map(b => ends(b) ?? 0)) + 6 * 24; }
/** where a step stands on the road: at its hour, and at the very beginning when it is late */
const spot = j => isLate(j) ? now : when(j);
export const xOf = t => LEFT() + (G.W - LEFT() - (G.small ? 6 : 14)) * Math.log(1 + Math.max(0, t - now) / H0) / Math.log(1 + (end - now) / H0);
export const xs = j => j / N * G.W, mix = (a, b, u) => a + (b - a) * u, soft = u => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const curve = f => Float32Array.from({ length: N + 1 }, (_, j) => f(xs(j)));

/** one factor makes every line fit the height: role -> [least, usual, most] */
function pitches(role, h, lim) {
  const tot = k => role.reduce((s, r) => s + Math.min(lim[r][2], Math.max(lim[r][0], lim[r][1] * k)), 0); let lo = .05, hi = 4;
  for (let i = 0; i < 32; i++) { const m = (lo + hi) / 2; if (tot(m) > h) hi = m; else lo = m; }
  return role.map(r => Math.min(lim[r][2], Math.max(lim[r][0], lim[r][1] * lo)));
}
const line = b => { const e = ends(b), h = hearing(b), x = e == null ? G.W + 4 : xOf(e); return { w: 1, ink: 0, a: 1, g: 2, ys: null, end: x, soft: e == null && h ? xOf(h.at) : x }; };
/** a filled dot is something to do, a ring is a hearing. Dots of one step for several bills are one mark, so three of them are not a pile */
function marksOf(l, hotOf, dots) {
  const m = []; l.forEach(b => { const h = hearing(b); if (h) m.push({ ns: [b.number], x: xOf(h.at), r: G.small ? 3.4 : 4, ring: true }); }); dots.forEach(d => m.push(d));
  const out = []; m.forEach(x => { const p = out.find(o => o.ring === x.ring && !o.solo && !x.solo && o.hot === x.hot && o.r === x.r && Math.abs(o.x - x.x) < 1.5); if (p && x.group && p.group === x.group) p.ns.push(...x.ns); else out.push({ ...x, ns: x.ns.slice() }); }); return out;
}
const nick = b => `<span class="num">${say.spaced(b.number)}</span> <span class="nick">${say.esc(b.name)}</span>`;

/** the road: my bills (scope mine) or everyone's (all). done: the bills I finished something on just now, with what was said. rowsH: on a phone, how tall the rows above the road turned out */
export function road(scope, done, rowsH) {
  const own = scope === 'mine', inn = new Set(own ? onMine([...done.keys()]) : all()), B = ordered([...new Set([...all(), ...inn])]), th = own ? things() : [], open = new Map(), small = G.small, gone = new Map(own ? done : []);
  if (own) {
    // whose it is: the writer's testimony where one approves it, as on its page; else who leads the bill
    const whose = (j, b) => { const w = /^(approve|second)$/.test(j.kind) && M.nameOfId(j.d?.submitted_by); return w && w !== M.me() ? `${w}’s testimony` : b.leads.length && !b.leads.includes(M.me()) ? `${M.list(b.leads)} ${b.leads.length > 1 ? 'lead' : 'leads'}` : ''; }, one = (j, b) => `<span class="when">${say.verb(j)}${j.late ? ', ' : ' '}${say.at(j)}</span> ${nick(b)}${whose(j, b) ? `<span class="who">${say.esc(whose(j, b))}</span>` : ''}`;
    const far = new Map(); th.forEach(j => { if (isNow(j)) { const b = cardBills(j).sort((x, y) => B.indexOf(x) - B.indexOf(y))[0]; if (j.more?.length) return void open.set(b.number, { hot: true, jobs: [j], html: `<span class="when">${say.together([j], true)}</span>` }); open.set(b.number, { hot: true, jobs: [j], html: one(j, b) }); return; }
      const k = String(when(j)); if (M.dayOf(when(j)) > 7 && !far.has(k) && (open.size || far.size)) return; /* the first of them is always said */ if (!far.has(k)) far.set(k, []); far.get(k).push(j); });
    far.forEach(l => { const bs = l.flatMap(cardBills), b = bs.slice().sort((x, y) => B.indexOf(x) - B.indexOf(y))[0]; open.set(b.number, { jobs: l, html: bs.length === 1 ? one(l[0], b) : `<span class="when">${say.together(l, true)}</span>` }); });
    gone.forEach((t, n) => { const b = M.bill(n); if (b && inn.has(b) && !open.has(n)) open.set(n, { done: true, html: `<span class="ok">${say.esc(t)}</span>` }); });
  } else risk().forEach(r => { const you = r.who.includes(M.me()); open.set(r.b.number, { hot: you, risk: true, html: `<span class="when">${say.danger(r, !small)}</span> ${nick(r.b)}` }); });
  const named = own && inn.size <= 12; if (named) B.slice().sort((a, b) => first(a) - first(b)).forEach(b => { if (inn.has(b) && !open.has(b.number)) open.set(b.number, { plain: true, html: `${nick(b)}<span class="who">${say.esc(say.brief(b))}</span>` }); });

  // On a phone the open ones are rows of their own, as wide as the hand needs, and the road lies below them.
  const rows = small ? [...open.keys()] : [], top = small ? (rowsH ?? rows.length * 58) + (rows.length ? 14 : 0) + 38 : 40;
  const role = B.map(b => !inn.has(b) ? 'off' : small ? (own ? 'mine' : 'rest') : open.has(b.number) ? (open.get(b.number).hot || open.get(b.number).risk ? 'hot' : 'lab') : own ? 'mine' : 'rest');
  // words above a line need more room when the line before them is a thin one with its ring
  if (!small) { let thin = false; B.forEach((b, i) => { if (role[i] === 'off') return; const open1 = role[i] === 'hot' || role[i] === 'lab'; if (open1 && thin) role[i] += '2'; thin = !open1; }); }
  const lim = small ? { mine: [5, 7, 13], rest: [2.6, 3, 4], off: [0, 0, 0] } : { hot: [32, 42, 56], lab: [33, 38, 48], hot2: [39, 45, 56], lab2: [39, 42, 50], mine: [5, 8, 14], rest: [2.4, 4, 6], off: [0, 0, 0] }, gap = small ? 10 : 18;
  const foot = small ? own ? 146 : 196 : 46, least = role.reduce((s, r) => s + lim[r][0], 0) + 2 * gap, room = Math.max(G.H - top - foot, least, small ? (own ? 220 : 250) : 0), p = pitches(role, room - 2 * gap, lim), used = p.reduce((a, b) => a + b, 0) + 2 * gap;
  let y = top + (small ? 0 : Math.max(0, (room - used) * .3)); const yL = {}, l = B.filter(b => inn.has(b)), s = new Map(), last = { g: null };
  B.forEach((b, i) => { if (inn.has(b)) { if (last.g != null && group(b) !== last.g) y += gap; last.g = group(b); } y += p[i]; yL[b.number] = y - (p[i] > 20 ? 9 : p[i] / 2); });
  const bottom = y, W = walls(l), main = W.find(w => w.list.length > 2) || W[0], xg = main ? xOf(main.t) : G.W * .77, g = Math.min(small ? 6 : 8, (bottom - top) * .74 / Math.max(1, l.length)), yc = top + (bottom - top) * .52, yR = {};
  // where they end, each day's lines have at least the height of the words beside them
  const parts = []; l.forEach(b => { const k = `${group(b)}|${group(b) === 1 ? b.gate.id : ''}`; if (parts.at(-1)?.k !== k) parts.push({ k, l: [] }); parts.at(-1).l.push(b); }); parts.forEach(p1 => { p1.h = p1.l.length * g; p1.lead = p1 === parts[0] ? 0 : p1.k[0] === '1' && !small && (own || p1.l.length > 1) ? Math.max(12, 72 - p1.h) : 14; }); const gh = parts.reduce((t, p1) => t + p1.h + p1.lead, 0); let r = Math.max(small ? top + 10 : 92, yc - gh / 2); parts.forEach(p1 => { r += p1.lead; p1.l.forEach(b => { yR[b.number] = r; r += g; }); });
  const L = { kind: 'road', s, B, labels: [], marks: [], rows, top, axisY: small ? top - 34 : 6, walls: W, need: Math.max(bottom + foot, G.H), capY: bottom + 14, bend(xa) {
    const xb = Math.max(xa + 60, xg - (small ? 14 : 36));
    B.forEach((b, i) => { const q = s.get(b.number), a = yL[b.number], z = yR[b.number] ?? a; q.ys = curve(x => { const v = mix(a, z, soft((x - xa) / (xb - xa))); return yc + (v - yc) * (x > xg ? 1 - .16 * soft((x - xg) / (G.W - xg)) : 1); }); });
  } };
  const hotN = new Set([...open].filter(([, o]) => o.hot).map(([n]) => n)), my = new Set(th.flatMap(cardBills).map(b => b.number));
  B.forEach(b => { const q = line(b), on = inn.has(b), o = open.get(b.number), me = own || b.leads.includes(M.me()); q.g = g; q.a = on ? 1 : 0; q.w = o ? 2.2 : own ? (small ? 1.4 : 1.7) : 1.2; q.ink = o || own ? 1 : me ? .62 : .3; s.set(b.number, q); });
  const dots = [];
  th.forEach(j => cardBills(j).forEach(b => dots.push({ ns: [b.number], x: xOf(spot(j)), r: isNow(j) ? (small ? 6 : 7) : small ? 5 : 5.5, hot: isNow(j), group: isNow(j) ? '' : String(when(j)) })));
  const until = r => r.job && isLate(r.job) ? now : r.until;
  if (!own) risk().forEach(r => dots.push({ ns: [r.b.number], x: xOf(until(r)), r: small ? 5 : 6.5, hot: hotN.has(r.b.number) }));
  // what others have to do, as small dots; on a phone they would be specks that nothing explains
  if (!small) l.forEach(b => { if (my.has(b.number) || (!own && open.has(b.number))) return; const j = step(b) || later(b); if (j) dots.push({ ns: [b.number], x: xOf(spot(j)), r: 2.3 }); });
  L.marks = marksOf(l, null, dots);
  open.forEach((o, n) => { const j = o.jobs?.[0], r = o.risk && risk().find(x => x.b.number === n), at = j ? xOf(spot(j)) : r ? xOf(until(r)) : null; L.labels.push({ n, html: o.html, hot: o.hot, row: small ? rows.indexOf(n) : -1, y: yL[n], dot: at, jobs: o.jobs, cls: o.done ? 'did' : o.plain ? 'plain' : '' }); });

  // what the ends of the lines say, said where they end
  const at = (b, x) => s.get(b.number).ys[Math.round(x / G.W * N)], have = l.filter(b => group(b) === 0), rest = l.filter(b => group(b) === 2), day = t => M.date(t).replace(/^\w+ /, '');
  L.captions = () => { const c = []; let told = small;      // "without one" is said once, beside the first of them

    if (have.length) c.push({ key: 'have', html: `<b>${have.length}</b> <span>${have.length === 1 ? 'has' : 'have'} a hearing</span>`, x: xg + 12, bottom: at(have[0], xg) - 10 });
    W.forEach(w => { if (xOf(w.t) < xg - 1 || w.list.length < 2 && !own) return; const f = l.filter(b => w.list.includes(b)), x = xOf(w.t); c.push({ key: `wall:${w.id}`, html: `<b>${w.list.length}</b> <span>${w.list.length === 1 ? 'stops' : 'stop'}${small ? ` ${M.date(w.t).replace(/^\w+ /, '')}` : ''}${small || !told ? '<br>without one' : ''}</span>`, brief: `<b>${w.list.length}</b> <span>${w.list.length === 1 ? 'stops' : 'stop'}</span>`, x: x + 14, ...(at(f.at(-1), x) - at(f[0], x) > 80 ? { mid: (at(f[0], x) + at(f.at(-1), x)) / 2 } : { bottom: at(f.at(-1), x) + 6 }) }); told = true; });
    // every bill is in one of the numbers: the last one is the bills that ask nothing of anybody now, as in Next Up 2
    if (rest.length && !own) c.push({ key: 'rest', html: `<b>${rest.length}</b> <span>${rest.length === 1 ? 'needs' : 'need'} nothing${small ? ' now' : ''}</span>`, x: xg + 12, top: at(rest.at(-1), xg) + 12 });
    if (!small) return c; const big = c.filter(x => x.key !== 'rest').slice(0, 3), low = own ? [] : W.filter(w => !big.some(x => x.key === `wall:${w.id}`)).map(w => ({ key: `wall:${w.id}`, html: `<b>${w.list.length}</b> <span>${w.list.length === 1 ? 'stops' : 'stop'} ${day(w.t)}</span>`, low: true })).concat(c.filter(x => x.key === 'rest').map(x => ({ ...x, low: true }))); return big.concat(low); };
  return L;
}

/** some lines stand open, the others stay thin. ns: the bills, by number; tall: how high the words of each turned out, where they take more than one line; words: what a row says in place of its next step */
export function set(ns, tall, words) {
  const inn = new Set(ns), B = ordered([...new Set([...all(), ...ns.map(M.bill).filter(Boolean)])]), k = inn.size, small = G.small, top = 40, room = G.H - top - (small ? 60 : 36), thin = small ? 1 : k > 12 ? 1.2 : 1.8, min = small ? 60 : k > 12 ? 35 : 38, max = small ? 68 : 54;
  // rows whose words take two lines need more: the others give way first, and only then does the picture grow
  const high = n => (tall?.get(n) || 0) + 12, full = p => [...inn].reduce((t, n) => t + Math.max(p, high(n)), 0), free = room - (B.length - k) * thin; let p = k ? Math.max(min, Math.min(max, free / k)) : 0; while (p > min && full(p) > free) p = Math.max(min, p - 1);
  const rest = Math.max(thin, Math.min(small ? 3 : 7, (room - full(p)) / Math.max(1, B.length - k))), s = new Map(), labels = [], marks = []; let y = top;
  B.forEach(b => { const on = inn.has(b.number), a = on ? Math.max(p, high(b.number)) : rest; y += a; const at = y - (on ? 7 : a / 2), q = line(b); q.ys = new Float32Array(N + 1).fill(at); q.flat = true; q.g = on ? 16 : rest; q.w = on ? 1.8 : rest < 2.4 ? .6 : 1; q.ink = on ? 1 : .06; q.a = on || rest > 1.5 ? 1 : .55; s.set(b.number, q); if (!on) return;
    const r = risk().find(x => x.b === b), j = step(b) || later(b), t = j ? spot(j) : null, mineNow = j && !j.soon && M.has(j), hot = !!mineNow && isNow(j), h = hearing(b), who = `<span class="who">${say.esc(words?.get(b.number) || say.brief(b))}</span>`;
    if (h) marks.push({ ns: [b.number], x: xOf(h.at), r: 4.5, ring: true, solo: true }); if (t != null) marks.push({ ns: [b.number], x: xOf(t), r: j.soon ? 3 : hot || r ? 6.5 : 5, hot, solo: true });
    labels.push({ n: b.number, html: `${nick(b)}${small ? '<br>' : ''}${who}`, y: at, x: LEFT(), hot, row: -1, set: true }); });
  return { kind: 'set', s, B, labels, marks, rows: [], top, axisY: 6, walls: walls(B.filter(b => inn.has(b.number))), need: Math.max(y + (small ? 50 : 36), G.H), captions: () => [], bend() {} };
}

/** by person: the lines of the bills somebody leads run together, and their dots are what that person has to do */
export function people() {
  const T = team().filter(x => x.jobs.length || x.leads), B = ordered(all()), small = G.small, none = B.filter(b => !b.leads.length), rows = T.map(x => ({ ...x, id: x.p })); if (none.length) rows.push({ p: '', id: 'nobody', jobs: [], today: 0, leads: none.length });
  const top = 40, foot = small ? 60 : 46, p = Math.max(small ? 56 : 44, Math.min(small ? 66 : 70, (G.H - top - foot) / rows.length)), s = new Map(), labels = [], marks = [], base = [];
  rows.forEach((x, i) => { const y = top + (i + 1) * p - 12, l = B.filter(b => x.p ? b.leads[0] === x.p : !b.leads.length), g = Math.min(1, 14 / Math.max(1, l.length)); base.push({ y, me: x.p === M.me() });
    l.forEach((b, k) => { const q = line(b); q.ys = new Float32Array(N + 1).fill(y + (k - (l.length - 1) / 2) * g); q.flat = true; q.soft = q.end; q.g = g; q.w = 1; q.ink = .42; s.set(b.number, q); });
    const at = new Map(); x.jobs.forEach(j => { const t = spot(j); at.set(t, (at.get(t) || 0) + 1); }); at.forEach((n, t) => marks.push({ y, x: xOf(t), r: n > 1 ? 11 : M.dayOf(t) <= 0 ? 7 : 5.5, n: n > 1 ? n : 0, hot: M.dayOf(t) <= 0 && x.p === M.me() }));
    labels.push({ n: x.id, person: true, html: `<span class="num">${say.esc(x.p ? x.p === M.me() ? 'You' : x.p : 'Nobody')}</span> <span class="who">${[x.jobs.length ? `<b>${x.jobs.length}</b> to do` : '', x.leads ? `${x.p === M.me() ? 'lead' : 'leads'} ${x.leads}` : ''].filter(Boolean).join(', ')}</span>`, y, x: LEFT(), row: -1, aria: `${x.p || 'Nobody'}: ${x.jobs.length} to do, ${x.today} of them today, leads ${say.many(x.leads, 'bill')}` }); });
  return { kind: 'people', s, B, labels, marks, base, rows: [], top, axisY: 6, walls: [], need: Math.max(top + rows.length * p + foot, G.H), captions: () => [], bend() {} };
}

/** one bill: the road parts around it. lineY: where its own line runs, from: how far it has come, foot: where the road closes again */
export function bill(n, lineY, from, foot) {
  const B = ordered([...new Set([...all(), M.bill(n)])]), ia = B.findIndex(b => b.number === n), s = new Map(), small = G.small, p = small ? 2 : 3.4, m = small ? 0 : G.W <= 1240 ? 40 : 96, lo = small ? 16 : 40, len = B.length, f0 = Math.min(foot, G.H - Math.min(lo, 6 + (len - 1 - ia) * p)), pf = Math.max(p, Math.min(9, (G.H - f0 + 30) / Math.max(1, len - ia)));
  B.forEach((b, i) => { const q = line(b), d = i - ia, edge = d < 0 ? (lineY + 14) / (ia + 1) : (G.H + 30 - lineY) / Math.max(1, len - ia), band = d < 0 ? Math.min(lo, 6 - d * p) + d * p : f0 + (d - 1) * pf, mid = lineY + d * edge;
    q.ys = !d ? new Float32Array(N + 1).fill(lineY) : small ? new Float32Array(N + 1).fill(band) : curve(x => mix(mid, band, soft(Math.min(x, G.W - x) / m))); q.end = q.soft = G.W + 4; q.a = .75; if (!d) { q.w = 5; q.ink = 1; q.a = small ? 0 : 1; q.soft = from; } s.set(b.number, q); });
  return { kind: 'bill', s, B, labels: [], marks: [], rows: [], walls: [], captions: () => [], bend() {} };
}
