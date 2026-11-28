// Who changed an issue's description (R-409 pick 9). PRACTICE COPY ONLY: the list lives in memory and is gone when the page reloads. A lasting record
// needs a database column (issues.description_changed_by / _at) or an audit table, and comes with the switch work (the move to the real tracker).
const log = [];   // { issueId, by, at, before, after }, oldest first
export const addEntry = e => { log.push(e); return e; };
export const removeEntry = e => { const i = log.indexOf(e); if (i >= 0) log.splice(i, 1); };   // Undo takes the entry (and so the "Changed by" line) away
// R-409 (critic 1): the entries of the last 30 days, newest first, for the admin's list on Public words (an admin's own change reaches the public site with nobody approving it)
export const recentEntries = () => log.filter(x => Date.now() - new Date(x.at) < 30 * 864e5).slice().reverse();
export const latestFor = issueId => { for (let i = log.length - 1; i >= 0; i--) if (log[i].issueId === issueId) return log[i]; return null; };
