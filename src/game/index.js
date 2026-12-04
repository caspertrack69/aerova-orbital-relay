// Public domain boundary. Import this module from application code; renderers
// may import config.js directly when they only need coordinate conventions.
export { CONFIG } from './config.js';
export { makeCourse } from './course.js';
export { createRun, phaseAt, snapshot } from './state.js';
export { advance } from './simulation.js';
