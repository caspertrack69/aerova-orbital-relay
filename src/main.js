import { mountApplication } from './app/game-application.js';

/** The bundle is inserted after the complete HTML shell by tools/build.mjs. */
try {
  mountApplication(document);
} catch (error) {
  console.error('AEROVA could not initialize:', error);
  const boot = document.getElementById('boot');
  const menu = document.getElementById('menu');
  const fallback = document.getElementById('unsupported');
  if (boot) {
    boot.hidden = true;
  }
  if (menu) {
    menu.hidden = true;
  }
  if (fallback) {
    fallback.hidden = false;
  }
}
