// Next Up: old address forms (after staff8/links.js, R-432). The database writes these into Slack and email; each opens the page here that is nearest to it,
// and the address is replaced, never pushed, so Back does not return to the old form. The sign-in and invite links are never touched: signin.js reads those.
const AUTH = /^#(?:access_token|refresh_token|provider_token|token_hash|type|error|error_code|error_description|expires_in|expires_at|token_type|sb)=?|^#\/link\//i;
const tidy = h => { try { return decodeURIComponent(h); } catch { return h; } };
/** modern(hash) -> the address here for an old form, or '' when it is one of ours already (or a sign-in link): leave it alone */
export function modern(hash) {
  const raw = String(hash || ''); if (!raw || raw === '#' || AUTH.test(raw)) return ''; const h = tidy(raw); let m;
  if ((m = /^#bill=([A-Za-z]+)\s*(\d+)/.exec(h))) return `#bill/${m[1].toUpperCase()}${m[2]}`;
  if (/^#calendar=/.test(h)) return '#week'; if (/^#[^/?]+=/.test(h)) return '#next-up'; if (!/^#\//.test(h)) return '';
  const seg = h.replace(/^#\//, '').split('?')[0].split('/').filter(Boolean), rest = seg.slice(1).join('/');
  switch (seg[0]) {
    case 'bill': case 'bill-issues': return rest ? `#bill/${rest}` : '#bills';
    case 'issue': return rest ? `#issue/${rest}` : '#bills';
    case 'legislator': case 'lawmaker': return rest ? `#legislator/${rest}` : '#legislators';
    case 'legislators': case 'lawmakers': return '#legislators';
    case 'hearings': case 'hearing': case 'calendar': return '#week';
    case 'bills': case 'issues': return '#bills'; case 'testimony': return '#bills/testimony';
    default: return '#next-up';
  }
}
/** the same thing in Staff v6, for what is not here */
export const six = (v, a, demo) => { const q = demo ? '?demo=1' : '', p = v === 'bill' ? `bill/${a}` : v === 'issue' ? `issue/${a}` : v === 'bills' ? 'bills' : v === 'legislators' || v === 'legislator' ? 'legislators' : v === 'week' ? 'hearings' : v === 'today' ? '' : v || ''; return `staff6.html${q}#/${p}`; };

/** ways(APP): until a view of ours is drawn, or if one is taken out again, it says so and opens Staff v6. Never an empty page. */
export function ways(APP) {
  const NAMES = { week: 'Week', ahead: 'Ahead', bills: 'Bills', legislators: 'Legislators', legislator: 'This legislator', bill: 'This bill', issue: 'This issue' };
  Object.keys(NAMES).forEach(v => { if (!APP.views[v]) APP.views[v] = { draw(el) { const demo = /[?&]demo=1/.test(location.search), a = v === 'bill' ? String(APP.arg || '').replace(' ', '').replace(/ of (\d+)$/, '') : ''; el.innerHTML = `<div class="sorry"><h1 class="d">${NAMES[v]} opens in Staff v6 for now</h1><a class="btn main" href="${six(v, a, demo)}" target="_blank" rel="noopener">Open it there</a></div>`; } }; });
}
