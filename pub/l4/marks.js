// Look 4's topic marks (R-412, mockup J1-Welcome): one drawn HIPHI issue mark a topic, shared by the welcome's tiles and Find's. No imports, so the
// welcome can load it without waiting for core.js. pub/l4/kit.js re-exports both names.
export const TILE_MARK = { tobacco: 'disposable-e-cigarette-ban', around: 'safer-walking-near-schools', care: 'keep-preventive-care-covered', food: 'free-school-meals-for-every-student', climate: 'protect-students-from-heat', family: 'paid-family-and-medical-leave' };
export const tileMarkUrl = slug => String(new URL(`../issue-marks/${slug}.svg?v=1`, import.meta.url));
