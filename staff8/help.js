// staff8 · Help (R-431): how-to guides, where things are, the Capitol's words.
// A stub so the frame can route here while the page is built; its builder replaces this whole file.
import { backBar } from './parts.js';
export function page(rt, ctx) {
  return { title: 'Help', html: `<div class="wrap">${backBar(ctx)}<div class="msg"><h1>Help</h1><p>This page is being built.</p></div></div>` };
}
