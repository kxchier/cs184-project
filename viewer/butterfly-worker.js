import { butterflyState, butterflyPageContactState } from './butterfly-state.js';

self.addEventListener('message', ({ data: { config, selection } }) => {
  try {
    const solve = selection.contact === 'page' ? butterflyPageContactState : butterflyState;
    self.postMessage({ state: solve(config, selection) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
});
