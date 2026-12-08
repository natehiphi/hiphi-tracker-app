// staff8's gate: draws the practice copy, or says this page is practice-only; nothing live is imported before that is decided.
// The test is the data layer's own (staff6/data.js DEMO), so the two can never disagree. frame.js (the app) is loaded only when it passes.
const msg = (h, p, extra = '') => `<div class="msg"><h1>${h}</h1><p>${p}</p>${extra}</div>`;
if (new URLSearchParams(location.search).has('demo')) {
  import('./frame.js').catch(e => { console.error(e); document.getElementById('app').innerHTML = msg('We could not load the practice copy', 'Reload the page to try again.'); });
} else {
  const u = new URL(location.href); u.searchParams.set('demo', '1');
  document.getElementById('app').innerHTML = msg('This page is a practice copy.', 'Nothing here is live, and nothing you do here is saved.', '<p><a class="btn filled" id="goPractice">Open the practice copy</a></p>');
  document.getElementById('goPractice').href = u.toString();
}
