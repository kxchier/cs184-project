import { butterflyState } from './butterfly-state.js';

self.addEventListener('message', ({ data: { config, selection } }) => {
  try {
    self.postMessage({ state: butterflyState(config, selection) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
});
