// staff8's entry: loads the frame. R-432: staff8 runs live as well as practice, so there is no gate here any more; the frame asks the data layer's own
// DEMO (staff6/data.js) whether this is the practice copy (?demo=1) or the live database behind a sign-in, so the two can never disagree.
// A module that fails to load shows one calm line instead of a blank page.
const msg = (h, p) => `<div class="wrap"><div class="msg"><h1>${h}</h1><p>${p}</p></div></div>`;
import('./frame.js').catch(e => {
  console.error(e);
  const practice = new URLSearchParams(location.search).has('demo');
  document.getElementById('app').innerHTML = msg(practice ? 'We could not load the practice copy' : 'We could not load the tracker', 'Reload the page to try again.');
});
