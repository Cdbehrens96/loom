import { create } from 'zustand';
import type { QuiltDocument } from '../domain/types';
import { DEFAULT_LOOK, parseLook, parseRandomized, type Look, type Randomized } from '../domain/look';
import { POOL_VERSION } from '../domain/characters';
import { deserializeDocument } from '../domain/serialization';
import { loadWorkspace, persistWorkspace } from '../persistence/localStore';

const persisted = loadWorkspace();
let initial: QuiltDocument | undefined;
try {
  if (persisted?.activeDocument) initial = deserializeDocument(persisted.activeDocument);
} catch {
  /* ignore stale data */
}

/** True until a quilt has been drawn since the default symbols grew. */
export const poolOutdated = !!persisted && persisted.poolVersion !== POOL_VERSION;
let poolVersion = poolOutdated ? persisted?.poolVersion : POOL_VERSION;

type QuiltStore = {
  document?: QuiltDocument;
  serialized: string;
  inverted: boolean;
  invert: () => void;
  look: Look;
  setLook: (change: Partial<Look>) => void;
  randomized: Randomized;
  setRandomized: (change: Partial<Randomized>) => void;
  saved: string[];
  favorites: string[];
  recentSeeds: string[];
  storageWarning?: string;
  acceptDocument: (document: QuiltDocument, serialized: string) => void;
  saveCurrent: () => void;
};
let pending: ReturnType<typeof setTimeout> | undefined;
export function flushWorkspace() {
  clearTimeout(pending);
  const state = useQuiltStore.getState();
  if (!state.document) return;
  const stored = persistWorkspace({
    activeDocument: state.serialized,
    inverted: state.inverted,
    look: state.look,
    randomized: state.randomized,
    poolVersion,
    favorites: state.favorites,
    saved: state.saved,
    recentSeeds: state.recentSeeds,
    history: state.document.history,
    presetId: state.document.generation.presetId,
  });
  useQuiltStore.setState({ storageWarning: stored ? undefined : 'Storage unavailable. Download to keep this quilt.' });
}
function schedulePersist() {
  clearTimeout(pending);
  // Let React paint first; newer work replaces pending persistence.
  pending = setTimeout(flushWorkspace, 100);
}
export const useQuiltStore = create<QuiltStore>((set, get) => ({
  inverted: persisted?.inverted === true,
  invert: () => {
    set({ inverted: !get().inverted });
    schedulePersist();
  },
  look: persisted ? parseLook(persisted.look) : DEFAULT_LOOK,
  setLook: (change) => {
    set({ look: { ...get().look, ...change } });
    schedulePersist();
  },
  randomized: parseRandomized(persisted?.randomized),
  setRandomized: (change) => {
    set({ randomized: { ...get().randomized, ...change } });
    schedulePersist();
  },
  document: initial,
  serialized: initial ? persisted!.activeDocument : '',
  saved: persisted?.saved ?? [],
  favorites: persisted?.favorites ?? [],
  recentSeeds: persisted?.recentSeeds ?? [],
  acceptDocument: (document, serialized) => {
    poolVersion = POOL_VERSION;
    set({
      document,
      serialized,
      recentSeeds: [document.seed, ...get().recentSeeds.filter((seed) => seed !== document.seed)].slice(0, 16),
    });
    schedulePersist();
  },
  saveCurrent: () => {
    const { document, serialized, saved } = get();
    if (!document) return;
    set({
      saved: [
        serialized,
        ...saved.filter((value) => {
          try {
            return JSON.parse(value).id !== document.id;
          } catch {
            return false;
          }
        }),
      ].slice(0, 24),
    });
    schedulePersist();
  },
}));
