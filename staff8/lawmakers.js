// staff8 · Lawmakers (R-431): the lawmakers, one lawmaker's page, the committees (also #/lawmaker, #/committees, #/committee).
// A stub so the frame can route here while the page is built; its builder replaces this whole file.
import { backBar } from './parts.js';
export function page(rt, ctx) {
  return { title: 'Lawmakers', html: `<div class="wrap">${backBar(ctx)}<div class="msg"><h1>Lawmakers</h1><p>This page is being built.</p></div></div>` };
}
