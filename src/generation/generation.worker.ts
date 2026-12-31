import { deserializeDocument } from '../domain/serialization';
import { drawPanels } from './panels';
import { localQuilt } from './variation';
import { generateQuilt } from './generate';
import type { GenerationRequest } from './GenerationRunner';

async function run(input: GenerationRequest) {
  if ('serialized' in input) return deserializeDocument(input.serialized);
  if ('openai' in input)
    return drawPanels(
      input,
      undefined,
      (progress) => self.postMessage({ progress }),
      (document) => self.postMessage({ checkpoint: { document, serialized: JSON.stringify(document) } }),
    );
  if ('recipe' in input)
    return localQuilt(
      input.recipe,
      input.style,
      input.reference ? deserializeDocument(input.reference) : undefined,
    );
  return generateQuilt(input);
}

self.onmessage = async (event: MessageEvent<GenerationRequest>) => {
  try {
    const start = performance.now();
    const document = await run(event.data);
    const generationMs = performance.now() - start;
    const serialized = JSON.stringify(document);
    self.postMessage({ document, serialized, generationMs });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Could not generate this quilt.' });
  }
};
