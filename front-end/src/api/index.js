import { IS_DEMO } from './config.js';
import { createServices } from './services.js';

/**
 * The backend is chosen at build time. Each branch is a dynamic import, so
 * a demo build does not ship Firebase and a Firebase build does not ship
 * the sample dataset.
 */
async function loadBackend() {
  if (import.meta.env.VITE_DATA_MODE === 'demo') {
    const { createDemoBackend } = await import('./backends/demo.js');
    return createDemoBackend();
  }
  const { backend } = await import('./backends/firebase.js');
  return backend;
}

let apiPromise = null;
export function getApi() {
  if (!apiPromise) apiPromise = loadBackend().then(createServices);
  return apiPromise;
}

export { IS_DEMO };
export { ValidationError } from './services.js';
