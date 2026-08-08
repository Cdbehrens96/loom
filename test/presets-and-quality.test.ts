import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/generation/presets';
import { generateQuilt } from '../src/generation/generate';

describe('text-native presets and quality advice', () => {
  it('keeps every curated text preset within the control envelope', () => {
    expect(PRESETS).toHaveLength(16);
    for (const preset of PRESETS) {
      expect(preset.controls.canvasWidth).toBeGreaterThanOrEqual(36);
      expect(preset.controls.canvasHeight).toBeGreaterThanOrEqual(16);
      expect(preset.controls.emojiMode).toBe(false);
      expect(preset.controls.glyphPaletteSize).toBeGreaterThanOrEqual(4);
      expect(preset.topology).toBeTruthy();
    }
  });

  it('criticizes text structure without blocking an unconventional dense field', () => {
    const document = generateQuilt({ subject: 'an archive of noise', seed: 'quality-01', presetId: 'dense' });
    expect(document.quality.overall).toBeGreaterThan(0);
    expect(document.quality.evaluatedNodeCount).toBeGreaterThan(0);
    expect(Array.isArray(document.quality.warnings)).toBe(true);
  });
});
