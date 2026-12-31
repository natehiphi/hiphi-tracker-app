// Next Up 2 · sign in, a new password, and "not on the team" (copied from staff8/signin.js, R-432), for the real tracker only: the practice copy signs nobody in.
// The calls and the words are staff6's (staff6/app.js renderLogin, renderLink, renderRecovery), drawn in this app's look. Signing in or out
// reloads the page (main.js sets hooks.onAuth): a reload is the one reliable way to start every page's module state clean for a new person.
import { S, DB, LINK_ERR, LINK_TOKEN, RECOVERY, setRecovery } from '../staff6/data.js';
import { KIT } from './kit.js';
const { esc } = KIT, ic = () => '';

const SELF_RESET = false;   // as staff6: true after Supabase Auth sends through Postmark (docs/BREAK-GLASS.md, R-101); until then "Forgot" asks Nate in Slack
const $ = id => document.getElementById(id);
const err = (id, m, extra = '') => { const el = $(id); if (el) el.innerHTML = m ? `<p class="signin-err" role="alert">${ic('circle-alert')}<span>${m}</span></p>${extra}` : ''; };

/** needsSignIn() -> true when this page cannot go on without one of the sign-in views: nobody signed in, a new password to choose, or an
 *  invite link not yet used (staff6's order). */
export const needsSignIn = () => !S.session || RECOVERY || (!!LINK_TOKEN && !S.linkUsed);

const shell = (title, inner) => {
  document.title = `${title}, HIPHI`;
  document.body.innerHTML = `<main class="gate"><div class="fld"><div class="g"></div><div class="in"><p class="logo">HIPHI</p><h1 class="d">${esc(title)}</h1><div class="gate-in">${inner}</div></div></div></main>`;
  document.documentElement.dataset.ready = '1'; const f = document.querySelector('.gate input'); if (f && matchMedia('(min-width:1000px)').matches) f.focus();
};

/** show(): the right view for this page's state. */
export function show() {
  if (RECOVERY && S.session) return recovery();
  if (LINK_TOKEN && !S.linkUsed) return invite();
  return login();
}

function login() {
  shell('Staff sign in', `<form id="siForm" class="signin-card" novalidate>
      <div class="field"><label for="siEmail">Email</label><input id="siEmail" type="email" autocomplete="username" inputmode="email" required></div>
      <div class="field"><label for="siPass">Password</label><input id="siPass" type="password" autocomplete="current-password" required></div>
      <div id="siErr">${LINK_ERR ? `<p class="signin-err" role="alert">${ic('circle-alert')}<span>${esc(LINK_ERR)}. Each link works only once. Request a new one.</span></p>` : ''}</div>
      <button class="btn main" type="submit" id="siGo"><span>Sign in</span></button>
      <button class="link" type="button" id="siForgot" aria-expanded="false" aria-controls="siHelp"><span>Forgot your password?</span></button>
      <div id="siHelp" hidden></div>
    </form>`);
  const fail = (m, fields = false) => { err('siErr', m ? esc(m) : '');
    for (const id of ['siEmail', 'siPass']) { const el = $(id); if (m && fields) { el.setAttribute('aria-invalid', 'true'); } else el.removeAttribute('aria-invalid'); } };
  $('siForm').onsubmit = async e => { e.preventDefault(); fail('');
    const b = $('siGo'); b.setAttribute('aria-busy', 'true');
    try { await DB.login($('siEmail').value.trim(), $('siPass').value); }   // on success the data layer fires hooks.onAuth: the page reloads
    catch (x) { const m = String(x.message || ''); if (/fetch|network|load failed|timed? ?out/i.test(m) || navigator.onLine === false) fail('No connection. Check your signal and press Sign in again.'); else fail(/invalid login|credentials/i.test(m) ? 'That email and password do not match.' : m || 'That did not go through. Try again.', true); } finally { b.removeAttribute('aria-busy'); } };
  $('siForgot').onclick = async () => { const email = $('siEmail').value.trim(); fail('');
    const help = $('siHelp'), b = $('siForgot');
    if (!email) { fail('Enter your email address first, then press Forgot your password? again.'); $('siEmail').focus(); return; }
    b.setAttribute('aria-busy', 'true');
    try {
      if (SELF_RESET) { await DB.sendRecovery(email); help.innerHTML = `<p class="signin-help" role="status">If ${esc(email)} is on the team, a link to choose a new password is on its way. It works once.</p>`; }
      else { await DB.askPasswordHelp(email); help.innerHTML = `<p class="signin-help" role="status">We've let the tracker's admin (Nate) know in Slack. If ${esc(email)} is on the team, Nate will email you a new sign-in link. Open it, press Continue, and choose a new password.</p>`; }
      help.hidden = false; b.setAttribute('aria-expanded', 'true');
    } catch (x) { console.warn(x); fail('That did not go through. Ask Nate directly for a new sign-in link.'); }   // plain words, never the server's
    finally { b.removeAttribute('aria-busy'); } };
}

// A sign-in link from Team opens here first: nothing is used until Continue is pressed, so a link preview cannot spend it.
function invite() {
  shell('Welcome to the Bill Tracker', `<div class="signin-card"><p>Press Continue to choose your password and sign in. This link works once.</p><div id="siErr"></div>
      <button class="btn main" type="button" id="siGo"><span>Continue</span></button></div>`);
  $('siGo').onclick = async () => { const b = $('siGo'); if (b.getAttribute('aria-busy')) return; err('siErr', '');
    b.setAttribute('aria-busy', 'true'); S.linkUsed = true; setRecovery(true);
    try { await DB.verifyLink(LINK_TOKEN); history.replaceState(null, '', location.pathname + location.search); recovery(); }
    catch { S.linkUsed = false; setRecovery(false); b.removeAttribute('aria-busy');
      err('siErr', `This link has already been used or has run out. Ask Nate for a new one, or <a href="${esc(location.pathname + location.search)}">sign in</a> if you have a password.`); } };
}

function recovery() {
  shell(S.linkUsed ? 'Choose your password' : 'Choose a new password', `<form id="pwForm" class="signin-card" novalidate>
      <div class="field"><label for="pwA">New password</label><input id="pwA" type="password" autocomplete="new-password"><span class="signin-note">At least 8 characters.</span></div>
      <div class="field"><label for="pwB">Type it again</label><input id="pwB" type="password" autocomplete="new-password"></div>
      <div id="pwErr"></div><button class="btn main" type="submit"><span>Save password</span></button></form>`);
  $('pwForm').onsubmit = async e => { e.preventDefault();
    const a = $('pwA').value, b2 = $('pwB').value;
    if (a.length < 8) return err('pwErr', 'Use at least 8 characters.');
    if (a !== b2) return err('pwErr', 'Those two passwords do not match.');
    try { await DB.setPassword(a); setRecovery(false); history.replaceState(null, '', location.pathname + location.search);
      try { sessionStorage.setItem('nu2_pw', S.linkUsed ? 'first' : 'updated'); } catch { /* the page just opens */ }
      location.reload(); }   // the session is made: the reload opens the tracker as this person
    catch (x) { err('pwErr', esc(x.message || 'Could not save the password.')); } };
}

/** notTeammate(): signed in, but no active staff record (staff6's words). */
export function notTeammate() {
  shell('Signed in, but not on the team', `<p>You signed in as <b>${esc(S.session?.user?.email || 'somebody')}</b>. That address is not on the team. Ask Nate, or sign out and use your work email.</p>
    <p class="msg-acts"><button class="btn main" type="button" id="siOut"><span>Sign out</span></button></p>`);
  $('siOut').onclick = () => DB.logout();
}

/** notYet(): signed in, and Next Up 2 is not open for this person yet (gate.js). */
export function notYet() {
  shell('Next Up 2', `<p>Next Up 2 is being tried out by Nate first.</p><a class="btn main" href="nextup.html"><span>Open Next Up</span></a>`);
}

/** welcome() -> the toast words after a password was saved (once), or ''. */
export function welcome() {
  let k = ''; try { k = sessionStorage.getItem('nu2_pw') || ''; sessionStorage.removeItem('nu2_pw'); } catch { /* nothing to say */ }
  if (!k) return '';
  const first = String(S.me?.full_name || '').split(' ')[0];
  return k === 'first' && first ? `Welcome, ${first}.` : 'Password updated';
}
