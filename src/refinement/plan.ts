import type { QuiltDocument, TextCellBounds } from '../domain/types';

export type RefinementOperation =
  | { type: 'carve-region'; bounds: TextCellBounds; reason?: string }
  | { type: 'extend-structure'; targetId?: string; direction: 'up' | 'down' | 'left' | 'right'; amount: number }
  | { type: 'add-branch'; targetId?: string; direction: 'left' | 'right' | 'up' | 'down'; amount: number }
  | { type: 'add-bridge'; fromId: string; toId: string; relation: 'support' | 'root' | 'path' | 'signal' | 'threshold' }
  | { type: 'repeat-motif'; targetId?: string; count: number }
  | { type: 'break-repetition'; targetId?: string; amount: number }
  | { type: 'adjust-density'; bounds: TextCellBounds; amount: number }
  | { type: 'create-recursive-host'; bounds: TextCellBounds; relationship: 'echo' | 'inversion' | 'continuation' | 'secret' | 'fractal' }
  | { type: 'erode-region'; bounds: TextCellBounds; amount: number }
  | { type: 'exception'; bounds: TextCellBounds; event: string };

export type RefinementPlan = { schemaVersion: '1.0'; rationale: string; operations: RefinementOperation[]; preserve: string[] };

const OPERATION_TYPES = new Set<RefinementOperation['type']>(['carve-region', 'extend-structure', 'add-branch', 'add-bridge', 'repeat-motif', 'break-repetition', 'adjust-density', 'create-recursive-host', 'erode-region', 'exception']);

function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null; }
function isBounds(value: unknown): value is TextCellBounds { return isRecord(value) && ['x', 'y', 'width', 'height'].every((key) => Number.isInteger(value[key])) && Number(value.width) > 0 && Number(value.height) > 0; }

export function validateRefinementPlan(value: unknown, document?: QuiltDocument): { valid: boolean; errors: string[]; plan?: RefinementPlan } {
  const errors: string[] = [];
  if (!isRecord(value) || value.schemaVersion !== '1.0') errors.push('schemaVersion must be "1.0"');
  if (!isRecord(value) || typeof value.rationale !== 'string') errors.push('rationale must be a string');
  if (!isRecord(value) || !Array.isArray(value.operations) || value.operations.length > 12) errors.push('operations must contain at most 12 entries');
  if (!isRecord(value) || !Array.isArray(value.preserve)) errors.push('preserve must be an array');
  const operations = isRecord(value) && Array.isArray(value.operations) ? value.operations : [];
  operations.forEach((operation, index) => {
    if (!isRecord(operation) || typeof operation.type !== 'string' || !OPERATION_TYPES.has(operation.type as RefinementOperation['type'])) { errors.push(`operations[${index}].type is unsupported`); return; }
    if (isRecord(operation) && 'bounds' in operation && !isBounds(operation.bounds)) errors.push(`operations[${index}].bounds must be positive integer cell bounds`);
    if (isRecord(operation) && typeof operation.amount === 'number' && Math.abs(operation.amount) > 20) errors.push(`operations[${index}].amount exceeds the safe local limit`);
    if (document && isRecord(operation) && isBounds(operation.bounds) && (operation.bounds.x < 0 || operation.bounds.y < 0 || operation.bounds.x + operation.bounds.width > document.text.width || operation.bounds.y + operation.bounds.height > document.text.height)) errors.push(`operations[${index}].bounds exceeds the document`);
  });
  if (errors.length) return { valid: false, errors: [...new Set(errors)] };
  return { valid: true, errors: [], plan: value as unknown as RefinementPlan };
}
