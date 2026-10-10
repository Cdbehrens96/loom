import type { GenerationRecord, QuiltDocument } from '../domain/types';
import { deserializeDocument, serializeDocument } from '../domain/serialization';

const STORAGE_KEY = 'loom:workspace:v2';
const LEGACY_STORAGE_KEY = 'quilt-studio:workspace:v2';

export type PersistedWorkspace = {
  activeDocument: string;
  favorites: string[];
  saved: string[];
  history: GenerationRecord[];
  recentSeeds: string[];
  presetId: string;
};

export function loadWorkspace(): PersistedWorkspace | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const serialized = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!serialized) return undefined;
    const parsed = JSON.parse(serialized) as PersistedWorkspace;
    if (typeof parsed.activeDocument !== 'string' || !Array.isArray(parsed.favorites) || !Array.isArray(parsed.saved)) return undefined;
    return { ...parsed, favorites: parsed.favorites.filter(value => typeof value === 'string'), saved: parsed.saved.filter(value => typeof value === 'string'), recentSeeds: Array.isArray(parsed.recentSeeds) ? parsed.recentSeeds.filter(value => typeof value === 'string') : [] };
  } catch {
    return undefined;
  }
}

export function persistWorkspace(workspace: PersistedWorkspace): boolean {
  if (typeof window === 'undefined') return false;
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace)); return true; }
  catch { return false; }
}

export function encodeDocuments(documents: QuiltDocument[]): string[] { return documents.map(serializeDocument); }
export function decodeDocuments(values: string[]): QuiltDocument[] { return values.flatMap((value) => { try { return [deserializeDocument(value)]; } catch { return []; } }); }
