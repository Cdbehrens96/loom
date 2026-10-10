import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadWorkspace, persistWorkspace, type PersistedWorkspace } from '../src/persistence/localStore';
const workspace: PersistedWorkspace = { activeDocument: '{}', favorites: ['favorite'], saved: ['saved'], recentSeeds: ['seed'], history: [], presetId: 'classic' };
afterEach(() => vi.unstubAllGlobals());
describe('browser persistence failures', () => {
  it('ignores blocked reads and reports quota failures without throwing', () => {
    vi.stubGlobal('window', { localStorage: { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('quota'); } } });
    expect(loadWorkspace()).toBeUndefined(); expect(persistWorkspace(workspace)).toBe(false);
  });
  it('preserves legacy saved quilts and favorites', () => {
    vi.stubGlobal('window', { localStorage: { getItem(key: string) { return key.startsWith('quilt-studio') ? JSON.stringify(workspace) : null; } } });
    expect(loadWorkspace()).toEqual(workspace);
  });
  it('ignores malformed data and defaults absent recent seeds', () => {
    const getItem = vi.fn(() => '{bad'); vi.stubGlobal('window', { localStorage: { getItem } });
    expect(loadWorkspace()).toBeUndefined();
    getItem.mockReturnValue(JSON.stringify({ ...workspace, recentSeeds: undefined }));
    expect(loadWorkspace()?.recentSeeds).toEqual([]);
  });
});
