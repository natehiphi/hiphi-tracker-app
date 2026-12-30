// Next Up 2, Setup: what waits for an admin's yes (R-451). Today: the positions to publish. To come: short names and talking points that are held.
import * as S2 from './setup_parts.js';
import { APP } from './app.js';
const panel = () => APP.under.find(x => x.id === 'positions' && x.may()), count = () => panel() && APP.toPublish?.() || 0;
export const line = { key: 'yes', name: 'Waiting for your yes', say: () => { const n = count(); return n ? `${n} ${n === 1 ? 'position' : 'positions'} to publish` : 'Nothing waits'; }, mark: () => count() || '', draw: () => (panel() ? S2.rows([['Positions to publish', panel().say(), ['leaf', 'positions']]]) : '<p>No position waits for you.</p>')
  + S2.later('Short names, talking points and other shared words that a teammate changed and that need a yes from somebody who may give it.') };
