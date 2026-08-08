import type { GenerateInput, QuiltDocument } from '../domain/types';
import { generateQuilt } from './generate';
import { structuralFingerprint } from '../quality/fingerprint';

export const GALLERY_FIXTURE_SUBJECTS = [
  'despite the ending of the story the book still has pages',
  'fungus learning the architecture of a cathedral',
  'an abandoned machine remembering its workers',
  'a civilization living inside the fossil of a god',
  'rain moving through an archive',
  'the last road through a city that has forgotten roads',
  'a garden growing around a mathematical error',
  'pilgrims crossing a broken signal',
  'an observatory buried beneath successive civilizations',
  'nothing survives except the instructions',
] as const;

export function generateGallery(subject: string, seeds: string[], options: Omit<GenerateInput, 'subject' | 'seed'> = {}): { documents: QuiltDocument[]; fingerprints: ReturnType<typeof structuralFingerprint>[]; elapsedMs: number } {
  const started = typeof performance === 'undefined' ? Date.now() : performance.now();
  const documents = seeds.map((seed) => generateQuilt({ ...options, subject, seed }));
  const ended = typeof performance === 'undefined' ? Date.now() : performance.now();
  return { documents, fingerprints: documents.map(structuralFingerprint), elapsedMs: ended - started };
}

export function generateFixtureGallery(seedsPerSubject = 2): ReturnType<typeof generateGallery> {
  const started = typeof performance === 'undefined' ? Date.now() : performance.now();
  const documents = GALLERY_FIXTURE_SUBJECTS.flatMap((subject, subjectIndex) => Array.from({ length: seedsPerSubject }, (_, seedIndex) => generateQuilt({ subject, seed: `fixture-${subjectIndex}-${seedIndex}` })));
  const ended = typeof performance === 'undefined' ? Date.now() : performance.now();
  return { documents, fingerprints: documents.map(structuralFingerprint), elapsedMs: ended - started };
}
