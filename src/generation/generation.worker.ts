import { deserializeDocument } from '../domain/serialization';
import { requestDrawing } from './modelDrawing';
import { generateQuilt, modelQuilt } from './generate';
import type { GenerationRequest } from './GenerationRunner';

async function run(input: GenerationRequest) {
  if ('serialized' in input) return deserializeDocument(input.serialized);
  if ('openai' in input) {
    const drawing = await requestDrawing(input.seed, input.prompt, input.model, input.layered);
    return modelQuilt(input.seed, input.prompt, drawing, input.model, input.wordless, input.layered);
  }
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
