// staff8 · My alerts (R-431): where each kind of alert reaches me.
// A stub so the frame can route here while the page is built; its builder replaces this whole file.
import { backBar } from './parts.js';
export function page(rt, ctx) {
  return { title: 'My alerts', html: `<div class="wrap">${backBar(ctx)}<div class="msg"><h1>My alerts</h1><p>This page is being built.</p></div></div>` };
}
