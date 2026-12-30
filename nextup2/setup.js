// Next Up 2: Setup, for admins only (R-451). Six lines, one file each; every file gives `line`: { key, name, say(), mark?(), draw(), after?(el) }, and lines.js draws them.
// Whoever is no admin gets the not-found page, and sees no way in. The database refuses them as well: this only keeps it out of their sight.
import * as M from './m.js';
import * as P from './lines.js';
import { APP } from './app.js';
import { line as session } from './setup_session.js';
import { line as team } from './setup_team.js';
import { line as yes } from './setup_yes.js';
import { line as records } from './setup_records.js';
import { line as connect } from './setup_connect.js';
import { line as data } from './setup_data.js';
APP.page('setup', { of: '', name: () => 'Setup', may: () => M.admin(), draw: el => P.page(el, { kind: 'setup', a: null, name: 'Setup', html: 'Only admins see this. What is changed here holds for the whole team.', lines: [session, team, yes, records, connect, data] }) });
