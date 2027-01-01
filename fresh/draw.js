// The fresh design (R-451): the lines on the canvas, and the one movement of this page: a line travels from where it is to where it is wanted. Somebody who asked for less motion sees it there at once.
import { G, N, xs, xOf, mix } from './lay.js';
import { M } from './facts.js';

const INK = [18, 48, 58], LINE = [143, 167, 175], ACT = 'rgb(180,0,94)', calm = matchMedia('(prefers-reduced-motion:reduce)'), rgb = k => `rgb(${INK.map((c, i) => Math.round(mix(LINE[i], c, k)))})`;
let cx, cv, cur = null, lay = null, tween = 0, hot = null, seen = false;
export function canvas(e) { cv = e; cx = e.getContext('2d'); }
export function size() { const d = devicePixelRatio || 1; cv.width = G.W * d; cv.height = G.H * d; }
export const yOn = (q, x) => { const f = Math.min(N, Math.max(0, x / G.W * N)), j = Math.min(N - 1, Math.floor(f)); return mix(q.ys[j], q.ys[j + 1], f - j); };
export const lineAt = n => cur?.get(n) || null, laid = () => lay;
/** the line under the pointer or the keys. seen: the keys are on it, so it is drawn in the colour of the focus */
export function light(n, keys) { hot = n; seen = keys; if (lay && cur) paint(cur, lay, 1); }

function trace(q, a, b) { cx.beginPath(); cx.moveTo(a, yOn(q, a)); if (!q.flat) for (let j = Math.floor(a / G.W * N) + 1; j <= N && xs(j) < b; j++) cx.lineTo(xs(j), q.ys[j]); cx.lineTo(b, yOn(q, b)); cx.stroke(); }
function paint(s, L, k) {
  const d = devicePixelRatio || 1, small = G.small; cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, G.W, G.H); cx.lineCap = 'butt'; cx.lineJoin = 'round';
  if (L.kind !== 'bill') { cx.globalAlpha = k; cx.fillStyle = rgb(.35); for (let h = 1; h <= 8; h++) cx.fillRect(xOf(M.now() + h) - .5, L.axisY + 24, 1, 5); if (L.kind === 'road') L.walls.forEach(w => { const x = xOf(w.t), end = small ? L.capY - 10 : G.H; let y = L.axisY + 28; cx.fillStyle = rgb(.45); (L.gaps || []).filter(q => x > q[0] && x < q[1]).sort((a, b) => a[2] - b[2]).concat([[0, 0, end, end]]).forEach(q => { if (q[2] > y) cx.fillRect(x - .5, y, 1, q[2] - y); y = Math.max(y, q[3]); }); }); }
  (L.base || []).forEach(b => { cx.globalAlpha = k; cx.fillStyle = rgb(b.me ? 1 : .4); cx.fillRect(0, b.y - .5, G.W, b.me ? 1.6 : 1); });
  const order = [...s].sort((a, b) => (a[0] === hot) - (b[0] === hot) || a[1].ink - b[1].ink || a[1].w - b[1].w);
  for (const [n, q] of order) { const lit = n === hot && L.kind !== 'bill', e = Math.min(q.end, G.W + 4), f = Math.min(q.soft, e); if (q.a < .02) continue; cx.strokeStyle = lit && seen ? ACT : rgb(lit ? 1 : q.ink); cx.lineWidth = lit ? Math.max(3.4, q.w) : q.w; cx.globalAlpha = lit ? 1 : q.a; trace(q, 0, f);
    if (f < e) { cx.globalAlpha = (lit ? .8 : mix(.75, .45, q.ink)) * q.a; cx.lineWidth = q.w > 4 ? q.w : Math.max(1, q.w * .7); if (q.w > 4) cx.strokeStyle = rgb(0); trace(q, f, e); } }
  if (L.kind !== 'bill') s.forEach(q => { if (q.end > G.W || q.a < .02) return; cx.globalAlpha = k * q.a; cx.fillStyle = rgb(mix(.25, 1, q.ink)); const h = Math.max(q.g + .4, 2); cx.fillRect(q.end - 2.5, yOn(q, q.end) - h / 2, small ? 4 : 6, h); });
  cx.globalAlpha = 1; cx.lineCap = 'round'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  // one mark for one thing: dots of the same step are joined into one, from the first line to the last
  for (const m of L.marks) { const ys = m.ns ? m.ns.map(n => yOn(s.get(n), m.x)) : [m.y], a = Math.min(...ys), z = Math.max(...ys) + .01, bar = (w, c) => { cx.beginPath(); cx.moveTo(m.x, a); cx.lineTo(m.x, z); cx.lineWidth = w; cx.strokeStyle = c; cx.stroke(); }, c = m.hot ? ACT : rgb(1);
    if (m.ring) { bar(m.r * 2 + 1.8, rgb(1)); bar(m.r * 2 - 1.8, '#fff'); } else { if (m.r > 4) bar(m.r * 2 + 5, '#fff'); bar(m.r * 2, c); if (m.n) { cx.fillStyle = '#fff'; cx.font = '700 15px "Nunito Sans",system-ui,sans-serif'; cx.fillText(m.n, m.x, m.y + 1); } } }
}
export function move(L) {
  cancelAnimationFrame(tween); const from = cur, to = L.s, D = calm.matches || !from ? 0 : 230, t0 = performance.now(); lay = L;
  const go = at => { const k = D ? Math.min(1, Math.max(0, (at - t0) / D)) : 1, u = 1 - (1 - k) ** 3; cur = k === 1 ? to : new Map([...to].map(([n, q]) => { const f = from.get(n) || q, r = { g: q.g }; for (const p of ['w', 'ink', 'a', 'end', 'soft']) r[p] = mix(f[p], q[p], u); r.ys = q.ys.map((y, j) => mix(f.ys[j], y, u)); return [n, r]; })); paint(cur, L, u); if (k < 1) tween = requestAnimationFrame(go); };
  go(t0);
}
export const forget = () => { cur = null; };
