import { QUILT_SIZE } from './format.ts';
export type DrawingMode = 'motifs' | 'layers' | 'direct';
export type PanelCount = 1 | 2 | 3 | 4;

// Standard short-context USD per million tokens, input / output (2026-12-30).
// https://developers.openai.com/api/docs/pricing
export const drawingModels = [
  { id: 'gpt-6-luna', name: 'GPT-6 Luna', input: 0.1, output: 0.5 },
  { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra', input: 1, output: 5 },
  { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol', input: 2, output: 10 },
  { id: 'gpt-6.1-sol', name: 'GPT-6.1 Sol', input: 2, output: 10 },
  { id: 'gpt-6-sol', name: 'GPT-6 Sol', input: 2, output: 10 },
  { id: 'gpt-6.3-astra', name: 'GPT-6.3 Astra', input: 8, output: 40 },
  { id: 'gpt-6.2-astra', name: 'GPT-6.2 Astra', input: 8, output: 40 },
  { id: 'gpt-6-astra', name: 'GPT-6 Astra', input: 10, output: 50 },
];

export function estimate(
  model: (typeof drawingModels)[number],
  mode: DrawingMode,
  count: PanelCount | 0,
  unified = false,
) {
  const [input, output] = { motifs: [2300, 2300], layers: [3900, 1700], direct: [600, 2300] }[mode];
  // 0 panels means only recompose an existing quilt.
  const scene = unified && count !== 1;
  const dollars =
    ((count * input + (scene ? 4000 : 0)) * model.input +
      (count * output + (scene ? 2300 : 0)) * model.output) /
    1e6;
  return '$' + dollars.toFixed(dollars < 0.01 ? 4 : 3);
}

export function panelSize(count: PanelCount) {
  const { canvasWidth: w, canvasHeight: h } = QUILT_SIZE;
  return {
    width: count === 1 ? w : count === 3 ? (w - 6) / 3 : (w - 2) / 2,
    height: count === 4 ? (h - 2) / 2 : h,
  };
}

export function panelOrigin(count: PanelCount, index: number) {
  const { width, height } = panelSize(count);
  const columns = count === 3 ? 3 : 2;
  return {
    x: (count === 3 ? 1 : 0) + (index % columns) * (width + 2),
    y: Math.floor(index / columns) * (height + 2),
  };
}

export function isMultiPanel(count: number): count is Exclude<PanelCount, 1> {
  return count === 2 || count === 3 || count === 4;
}
