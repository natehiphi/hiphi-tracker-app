// staff8 · More (R-431): every place staff8 has, one line each (and, on a phone, the search box).
// A stub so the frame can route here while the page is built; its builder replaces this whole file.
import { backBar } from './parts.js';
export function page(rt, ctx) {
  return { title: 'More', html: `<div class="wrap">${backBar(ctx)}<div class="msg"><h1>More</h1><p>This page is being built.</p></div></div>` };
}
