// staff8's icons: Lucide through ../icons.js, plus the few it does not carry, drawn in Lucide's style. ic(name) draws any of them
// (an unknown name draws a plain circle). Add a missing one to EXTRA here; never touch ../icons.js.
import { ICONS, icon } from '../icons.js';
const EXTRA = {
  layers: '<path d="M12 3 3 8l9 5 9-5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  'pen-line': '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
  'file-check': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
  'corner-up-left': '<path d="M20 20v-7a4 4 0 0 0-4-4H4"/><path d="M9 14 4 9l5-5"/>',
  'layout-list': '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/><path d="M14 4h7"/><path d="M14 9h7"/><path d="M14 15h7"/><path d="M14 20h7"/>',
  'file-pen': '<path d="M12.5 22H18a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v9.5"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M13.378 15.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/>',
};
for (const k of Object.keys(EXTRA)) if (!Object.hasOwn(ICONS, k)) ICONS[k] = EXTRA[k];   // icons.js hands its table out, so icon() finds ours too
/** ic(name, cls?) -> an svg string, 20px by default (base.css sizes it by where it sits); decorative (aria-hidden). */
export const ic = (name, cls = '') => icon(typeof name === 'string' && Object.hasOwn(ICONS, name) ? name : 'circle', { size: '20', cls: /^[\w -]*$/.test(cls) ? cls : '' });
