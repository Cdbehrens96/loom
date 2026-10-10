import type { QuiltDocument, QuiltNode, SceneNode, TextQuiltDocument } from './types';
import { countSceneNodes } from './scene';
import { validateSafeText } from './glyphWidth';

export type ValidationResult = { valid: boolean; errors: string[] };

function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null; }
function isInteger(value: unknown): value is number { return typeof value === 'number' && Number.isInteger(value); }

function validateNode(value: unknown, path: string, errors: string[], structuralDepth: number, nestingDepth: number): value is SceneNode {
  if (!isRecord(value)) { errors.push(`${path} must be an object`); return false; }
  for (const key of ['id', 'seed', 'type', 'bounds', 'style', 'children']) if (!(key in value)) errors.push(`${path}.${key} is required`);
  if (typeof value.id !== 'string' || !value.id) errors.push(`${path}.id must be a non-empty string`);
  if (typeof value.seed !== 'string') errors.push(`${path}.seed must be a string`);
  if (!['quilt', 'region', 'glyph', 'texture', 'connector', 'void', 'text'].includes(String(value.type))) errors.push(`${path}.type is not supported`);
  const box = value.bounds;
  if (!isRecord(box) || ['x', 'y', 'width', 'height'].some((key) => typeof box[key] !== 'number')) errors.push(`${path}.bounds must contain numeric x, y, width, height`);
  if (!Array.isArray(value.children)) errors.push(`${path}.children must be an array`);
  if (structuralDepth > 80) errors.push(`${path} exceeds the scene-graph structural limit`);
  if (nestingDepth > 8) errors.push(`${path} exceeds the nested Quilt validation limit`);
  if (Array.isArray(value.children) && structuralDepth <= 80) value.children.forEach((child, index) => validateNode(child, `${path}.children[${index}]`, errors, structuralDepth + 1, nestingDepth));
  if (value.type === 'quilt' && value.nestedDocument !== undefined) validateDocumentShape(value.nestedDocument, `${path}.nestedDocument`, errors, nestingDepth + 1);
  return true;
}

function validateText(value: unknown, path: string, errors: string[], nestingDepth: number, emojiMode = false): value is TextQuiltDocument {
  if (!isRecord(value)) { errors.push(`${path} must be an object`); return false; }
  if (value.schemaVersion !== '2.0') errors.push(`${path}.schemaVersion must be "2.0"`);
  if (typeof value.id !== 'string' || typeof value.generationSeed !== 'string') errors.push(`${path}.id and generationSeed are required strings`);
  if (!isInteger(value.width) || !isInteger(value.height) || value.width < 1 || value.height < 1) errors.push(`${path}.width and height must be positive integers`);
  if (!Array.isArray(value.lines) || value.lines.length !== value.height) errors.push(`${path}.lines must contain exactly height rows`);
  if (Array.isArray(value.lines)) value.lines.forEach((line, index) => {
    if (typeof line !== 'string' || [...line].length !== value.width) errors.push(`${path}.lines[${index}] must contain exactly width character cells`);
    else {
      const unsafe = validateSafeText(line, emojiMode);
      if (unsafe.length) errors.push(`${path}.lines[${index}] contains unsupported-width glyphs: ${unsafe.join(', ')}`);
    }
  });
  if (!Array.isArray(value.regionMetadata)) errors.push(`${path}.regionMetadata must be an array`);
  if (!Array.isArray(value.relationships)) errors.push(`${path}.relationships must be an array`);
  if (!Array.isArray(value.nestedQuilts)) errors.push(`${path}.nestedQuilts must be an array`);
  if (nestingDepth > 8) errors.push(`${path} exceeds the nested Quilt validation limit`);
  if (Array.isArray(value.regionMetadata)) value.regionMetadata.forEach((region, index) => {
    const bounds = isRecord(region) && isRecord(region.bounds) ? region.bounds : undefined;
    if (!isRecord(region) || typeof region.id !== 'string' || !bounds || ['x', 'y', 'width', 'height'].some((key) => !isInteger(bounds[key]))) errors.push(`${path}.regionMetadata[${index}] has invalid character-cell bounds`);
  });
  if (Array.isArray(value.nestedQuilts) && nestingDepth <= 8) value.nestedQuilts.forEach((nested, index) => { const nestedDocument = isRecord(nested) && isRecord(nested.document) ? nested.document : undefined; validateDocumentShape(nestedDocument, `${path}.nestedQuilts[${index}].document`, errors, nestingDepth + 1); });
  return true;
}

function validateDocumentShape(value: unknown, path: string, errors: string[], nestingDepth: number): value is QuiltDocument {
  if (!isRecord(value)) { errors.push(`${path} must be an object`); return false; }
  if (value.schemaVersion !== '2.0') errors.push(`${path}.schemaVersion must be "2.0"; version 1 graphical documents are legacy and are not auto-migrated`);
  for (const key of ['id', 'seed', 'metadata', 'semanticField', 'artDirection', 'palette', 'topology', 'compositionPlan', 'root', 'text', 'generation', 'quality', 'history']) if (!(key in value)) errors.push(`${path}.${key} is required`);
  for (const key of ['id', 'seed']) if (typeof value[key] !== 'string' || !value[key]) errors.push(`${path}.${key} must be a non-empty string`);
  const metadata = value.metadata;
  if (!isRecord(metadata) || ['title', 'subject', 'patchnote'].some(key => typeof metadata[key] !== 'string')) errors.push(`${path}.metadata must contain title, subject and patchnote strings`);
  if (!isRecord(value.artDirection) || !isRecord(value.artDirection.controls)) errors.push(`${path}.artDirection.controls must be an object`);
  const palette = value.palette;
  if (!isRecord(palette) || typeof palette.background !== 'string' || typeof palette.foreground !== 'string' || !Array.isArray(palette.colors) || !palette.colors.length || palette.colors.some(color => typeof color !== 'string')) errors.push(`${path}.palette must contain background, foreground and color strings`);
  if (!isRecord(value.topology) || typeof value.topology.name !== 'string') errors.push(`${path}.topology.name must be a string`);
  if (!isRecord(value.generation) || typeof value.generation.presetId !== 'string') errors.push(`${path}.generation.presetId must be a string`);
  if (!isRecord(value.quality) || typeof value.quality.overall !== 'number' || !Number.isFinite(value.quality.overall)) errors.push(`${path}.quality.overall must be a finite number`);
  validateNode(value.root, `${path}.root`, errors, 0, nestingDepth);
  const artDirection = isRecord(value.artDirection) && isRecord(value.artDirection.controls) ? value.artDirection.controls : undefined;
  validateText(value.text, `${path}.text`, errors, nestingDepth, artDirection?.emojiMode === true);
  if (!Array.isArray(value.history)) errors.push(`${path}.history must be an array`);
  return true;
}

export function validateQuiltDocument(value: unknown): ValidationResult {
  const errors: string[] = [];
  validateDocumentShape(value, 'document', errors, 0);
  if (!errors.length && isRecord(value) && value.schemaVersion === '2.0' && isRecord(value.root)) {
    const nodeCount = countSceneNodes(value.root as QuiltNode);
    if (nodeCount > 1200) errors.push(`document contains ${nodeCount} semantic nodes; the safety limit is 1200`);
    const controls = isRecord(value.artDirection) && isRecord(value.artDirection.controls) ? value.artDirection.controls : undefined;
    if (controls && typeof controls.maxNodeCount === 'number' && nodeCount > controls.maxNodeCount * 1.25) errors.push(`document contains ${nodeCount} nodes beyond its configured budget`);
  }
  return { valid: errors.length === 0, errors: [...new Set(errors)] };
}

export function serializeDocument(document: QuiltDocument): string { return JSON.stringify(document, null, 2); }

export function deserializeDocument(serialized: string): QuiltDocument {
  let parsed: unknown;
  try { parsed = JSON.parse(serialized) as unknown; } catch { throw new Error('Quilt JSON could not be parsed. Check that the file is complete JSON.'); }
  const result = validateQuiltDocument(parsed);
  if (!result.valid) throw new Error(`Invalid Quilt document:\n${result.errors.slice(0, 8).map((error) => `• ${error}`).join('\n')}`);
  return parsed as QuiltDocument;
}

export function cloneDocument(document: QuiltDocument): QuiltDocument { return deserializeDocument(serializeDocument(document)); }
