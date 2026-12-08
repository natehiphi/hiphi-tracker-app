// staff8 · Public words (R-431): public mode: what the public sees about each bill and issue.
// A stub so the frame can route here while the page is built; its builder replaces this whole file.
import { backBar } from './parts.js';
export function page(rt, ctx) {
  return { title: 'Public words', html: `<div class="wrap">${backBar(ctx)}<div class="msg"><h1>Public words</h1><p>This page is being built.</p></div></div>` };
}
