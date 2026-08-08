import { create } from 'zustand';
import type { GenerationControls, MutationOperation, QuiltDocument, QuiltNode, SceneNode, TopologyFamily } from '../domain/types';
import { mapSceneNodes } from '../domain/scene';
import { applyMutation, promoteNested } from '../generation/mutations/mutate';
import { generateQuilt } from '../generation/generate';
import { PRESETS } from '../generation/presets';
import { deserializeDocument, serializeDocument } from '../domain/serialization';
import { loadWorkspace, persistWorkspace } from '../persistence/localStore';
import { randomSeed } from '../utils/seededRandom';
import { evaluateQuality } from '../quality/critic';

const DEFAULT_SUBJECT = 'The Quilt Protocol awakening into a living visual language';
const DEFAULT_SEED = 'awakening-archaeology-01';
const persisted = loadWorkspace();

function initialDocument(): QuiltDocument {
  if (persisted?.activeDocument) {
    try { return deserializeDocument(persisted.activeDocument); } catch { /* stale local data is safely ignored */ }
  }
  return generateQuilt({ subject: DEFAULT_SUBJECT, seed: DEFAULT_SEED, presetId: 'recursive' });
}

function nestedAtPath(root: QuiltDocument, path: string[]): QuiltDocument {
  let current = root;
  for (const id of path) current = current.text.nestedQuilts.find((entry) => entry.id === id)?.document ?? current;
  return current;
}

function replaceAtPath(root: QuiltDocument, path: string[], replacement: QuiltDocument): QuiltDocument {
  if (path.length === 0) return replacement;
  const [currentId, ...rest] = path;
  const nestedQuilts = root.text.nestedQuilts.map((entry) => entry.id === currentId ? { ...entry, document: replaceAtPath(entry.document, rest, replacement) } : entry);
  return { ...root, text: { ...root.text, nestedQuilts } };
}

type QuiltStore = {
  document: QuiltDocument;
  variants: QuiltDocument[];
  favorites: QuiltDocument[];
  saved: QuiltDocument[];
  recentSeeds: string[];
  selectedNodeId?: string;
  viewPath: string[];
  presetId: string;
  topologyFamily: TopologyFamily;
  metadataOverlay: boolean;
  generate: (subject: string, seed: string, presetId: string, controls?: Partial<GenerationControls>, topologyFamily?: TopologyFamily) => void;
  batchGenerate: (subject: string, seed: string, presetId: string, size: 4 | 9, controls?: Partial<GenerationControls>, topologyFamily?: TopologyFamily) => void;
  setTopologyFamily: (family: TopologyFamily) => void;
  mutate: (operation: MutationOperation, seed: string, selectedNodeId?: string) => void;
  select: (id?: string) => void;
  enterNested: (node: QuiltNode) => void;
  enterNestedText: (id: string) => void;
  navigateTo: (index: number) => void;
  promoteCurrent: () => void;
  toggleLock: () => void;
  toggleFavorite: () => void;
  saveCurrent: () => void;
  setMetadataOverlay: (value: boolean) => void;
  importDocument: (document: QuiltDocument) => void;
};

function persist(state: Pick<QuiltStore, 'document' | 'favorites' | 'saved' | 'recentSeeds' | 'presetId'>): void {
  persistWorkspace({ activeDocument: serializeDocument(state.document), favorites: state.favorites.map(serializeDocument), saved: state.saved.map(serializeDocument), history: state.document.history, recentSeeds: state.recentSeeds, presetId: state.presetId });
}

export const useQuiltStore = create<QuiltStore>((set, get) => {
  const initial = initialDocument();
  return {
  document: initial, variants: [initial], favorites: persisted ? persisted.favorites.flatMap((value) => { try { return [deserializeDocument(value)]; } catch { return []; } }) : [], saved: persisted ? persisted.saved.flatMap((value) => { try { return [deserializeDocument(value)]; } catch { return []; } }) : [], recentSeeds: persisted?.recentSeeds ?? [DEFAULT_SEED], selectedNodeId: undefined, viewPath: [], presetId: persisted?.presetId ?? 'recursive', topologyFamily: initial.topology.family, metadataOverlay: false,
  generate: (subject, seed, presetId, controls, topologyFamily) => set((state) => { const chosenTopology = topologyFamily ?? state.topologyFamily; const document = generateQuilt({ subject, seed, presetId, controls, topologyFamily: chosenTopology }); document.quality = evaluateQuality(document, state.variants); const next = { ...state, document, variants: [document], recentSeeds: [seed, ...state.recentSeeds.filter((entry) => entry !== seed)].slice(0, 16), selectedNodeId: undefined, viewPath: [], presetId, topologyFamily: chosenTopology }; persist(next); return next; }),
  batchGenerate: (subject, seed, presetId, size, controls, topologyFamily) => set((state) => { const chosenTopology = topologyFamily ?? state.topologyFamily; const variants = Array.from({ length: size }, (_, index) => generateQuilt({ subject, seed: `${seed}-v${index + 1}`, presetId, controls, topologyFamily: chosenTopology })); variants.forEach((variant) => { variant.quality = evaluateQuality(variant, variants); }); const document = variants[0]; const next = { ...state, document, variants, recentSeeds: [seed, ...state.recentSeeds.filter((entry) => entry !== seed)].slice(0, 16), selectedNodeId: undefined, viewPath: [], presetId, topologyFamily: chosenTopology }; persist(next); return next; }),
  setTopologyFamily: (family) => set({ topologyFamily: family }),
  mutate: (operation, seed, selectedNodeId) => set((state) => {
    let targetPath = state.viewPath;
    let current = nestedAtPath(state.document, targetPath);
    const nestedTarget = selectedNodeId ? current.text.nestedQuilts.find((entry) => entry.id === selectedNodeId) : undefined;
    if (nestedTarget && (operation === 'deepen-recursion' || operation === 'flatten-recursion')) {
      targetPath = [...targetPath, nestedTarget.id];
      current = nestedTarget.document;
    }
    const mutated = applyMutation(current, { operation, seed, selectedNodeId });
    const document = replaceAtPath(state.document, targetPath, mutated);
    const next = { ...state, document, variants: [document, ...state.variants.filter((variant) => variant.id !== document.id)].slice(0, 9), selectedNodeId }; persist(next); return next;
  }),
  select: (id) => set({ selectedNodeId: id }),
  enterNested: (node) => set((state) => ({ viewPath: [...state.viewPath, node.id], selectedNodeId: node.nestedDocument?.root.id })),
  enterNestedText: (id) => set((state) => state.document.text.nestedQuilts.some((entry) => entry.id === id) || nestedAtPath(state.document, state.viewPath).text.nestedQuilts.some((entry) => entry.id === id) ? { viewPath: [...state.viewPath, id], selectedNodeId: undefined } : state),
  navigateTo: (index) => set((state) => ({ viewPath: state.viewPath.slice(0, index), selectedNodeId: undefined })),
  promoteCurrent: () => set((state) => {
    const current = nestedAtPath(state.document, state.viewPath);
    const selectedNested = state.selectedNodeId ? current.text.nestedQuilts.find((entry) => entry.id === state.selectedNodeId)?.document : undefined;
    const promoted = selectedNested ?? (state.viewPath.length ? current : undefined);
    if (!promoted) return state;
    const document: QuiltDocument = { ...promoted, metadata: { ...promoted.metadata, createdBy: 'mutation' } }; const next = { ...state, document, viewPath: [], selectedNodeId: undefined }; persist(next); return next;
  }),
  toggleLock: () => set((state) => { if (!state.selectedNodeId) return state; const current = nestedAtPath(state.document, state.viewPath); const selectedRegion = current.text.regionMetadata.some((region) => region.id === state.selectedNodeId); const toggled: QuiltDocument = selectedRegion ? { ...current, text: { ...current.text, regionMetadata: current.text.regionMetadata.map((region) => region.id === state.selectedNodeId ? { ...region, locked: !region.locked } : region) } } : { ...current, root: mapSceneNodes(current.root, (node) => node.id === state.selectedNodeId ? { ...node, locked: !node.locked } : node) as QuiltNode }; const document = replaceAtPath(state.document, state.viewPath, toggled); const next = { ...state, document }; persist(next); return next; }),
  toggleFavorite: () => set((state) => { const exists = state.favorites.some((favorite) => favorite.id === state.document.id); const favorites = exists ? state.favorites.filter((favorite) => favorite.id !== state.document.id) : [state.document, ...state.favorites]; const next = { ...state, favorites }; persist(next); return next; }),
  saveCurrent: () => set((state) => { const saved = [state.document, ...state.saved.filter((entry) => entry.id !== state.document.id)].slice(0, 24); const next = { ...state, saved }; persist(next); return next; }),
  setMetadataOverlay: (value) => set({ metadataOverlay: value }),
  importDocument: (document) => set((state) => { const next = { ...state, document, variants: [document], viewPath: [], selectedNodeId: undefined, presetId: document.generation.presetId, topologyFamily: document.topology.family }; persist(next); return next; }),
};
});

export function currentViewDocument(state: QuiltStore): QuiltDocument { return nestedAtPath(state.document, state.viewPath); }
export function randomizeSeed(): string { return randomSeed(); }
