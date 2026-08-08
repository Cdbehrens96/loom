/**
 * Server-only integration seam. This module intentionally accepts an injected
 * model caller; the browser bundle must never import it or receive credentials.
 * A Node adapter can read OPENAI_MODEL and the server-side secret, construct a
 * current Responses API request, and inject the returned structured JSON here.
 */
import type { QuiltDocument } from '../domain/types';
import { validateRefinementPlan } from '../refinement/plan';

export type ModelCaller = (input: { model: string; subject: string; document: QuiltDocument; critic: QuiltDocument['quality'] }) => Promise<unknown>;

export async function requestRefinementPlan(document: QuiltDocument, model: string, callModel: ModelCaller): Promise<ReturnType<typeof validateRefinementPlan>> {
  const result = await callModel({ model, subject: document.metadata.subject, document, critic: document.quality });
  return validateRefinementPlan(result, document);
}
