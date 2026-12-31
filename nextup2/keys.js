// Next Up 2: the keys (R-451). One list, so that Help can show every one of them and one switch turns the single letters off.
//   key('j', 'The next bill', () => {...}, { on: 'bills' })      on: the page it works on, or a function that says whether it does. Left out: everywhere
//   keys()                                                        the list, for Help: [{ k, words, on, always }]
// A key is silent while somebody types, while a panel or a menu is open, and when it is switched off. What always works (Esc, Cmd K, Cmd Z) is handled in app.js and only listed here.
import { APP } from './app.js';
import * as D from './data2.js';
const list = [];
export const key = (k, words, fn, { on = null, always = false } = {}) => { list.push({ k, words, fn, on, always }); };
export const keys = () => list.slice();
/** the person's own switch, kept with their settings. "off" is what is saved, so whoever never touched it has the keys */
// Until it is said here, it is as in the staff app, which keeps it in the browser.
export const keysOff = () => { const v = D.own('keys'); if (v != null) return v === 'off'; try { return localStorage.getItem('sv_keys') === 'off'; } catch { return false; } };
const here = x => x.on == null || (typeof x.on === 'function' ? x.on() : x.on === APP.at.v);
// 'A' and 'a' are two keys; a digit or a sign is one with or without Shift, since keyboards differ.
const is = (x, ev) => x.k === ev.key || x.k === 'Space' && ev.key === ' ';
const held = el => /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable;
document.addEventListener('keydown', ev => {
  if (ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.altKey || held(ev.target) || APP.leafOpen || APP.menuOpen?.() || keysOff()) return;
  if (/^(Enter| )$/.test(ev.key) && ev.target.closest('button, a, [role=button], [role=option]')) return;      // the button that has the focus is pressed, and nothing else
  const x = list.find(y => !y.always && is(y, ev) && here(y)); if (!x || x.fn(ev) === false) return; ev.preventDefault();
});
const go = (n, words, v) => key(String(n), words, () => APP.go(v));
go(1, 'Next Up', 'next-up'); go(2, 'Big Picture', 'picture'); go(3, 'Week', 'week'); go(4, 'Bills', 'bills'); go(5, 'People', 'legislators');
key('6', 'My Plan', () => APP.go('plan'), { on: () => APP.hasPlan() });
key('/', 'Find', () => APP.find());
[['Cmd K', 'Find, also while you type'], ['Cmd Z', 'Undo what you just did'], ['Esc', 'Close what is open']].forEach(([k, w]) => key(k, w, null, { always: true }));
