import { generateQuilt } from './generate';
import type { GenerateInput } from '../domain/types';

self.onmessage = (event: MessageEvent<GenerateInput>) => {
  try {
    const start = performance.now();
    const document = generateQuilt(event.data);
    const generationMs = performance.now() - start;
    const serialized = JSON.stringify(document);
    self.postMessage({ document, serialized, generationMs });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Could not generate this quilt.' });
  }
};
