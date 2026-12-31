import { panelOrigin, isMultiPanel, panelSize, type PanelCount } from '../domain/drawing';
import { printStyleForSeed } from '../domain/printStyle';
import type { QuiltDocument } from '../domain/types';
import type { GenerationRequest } from './GenerationRunner';
import { composedQuilt } from './generate';
import { renderLayers } from './layers';
import { fitDrawing, inscribe, requestDrawing } from './modelDrawing';

function joinPanels(tiles: string[][], count: PanelCount) {
  const { width, height } = panelSize(1);
  const rows: string[] = Array(height).fill(' '.repeat(width));
  tiles.forEach((tile, index) => {
    const { x, y } = panelOrigin(count, index);
    tile.forEach((line, j) => {
      const row = rows[y + j];
      rows[y + j] = row.slice(0, x) + line + row.slice(x + line.length);
    });
  });
  return rows;
}

function splitPanels(lines: string[], count: PanelCount) {
  const { width, height } = panelSize(count);
  return Array.from({ length: count }, (_, index) => {
    const { x, y } = panelOrigin(count, index);
    return lines.slice(y, y + height).map((row) => row.slice(x, x + width));
  });
}

export async function drawPanels(
  input: Extract<GenerationRequest, { openai: true }>,
  draw = requestDrawing,
  progress?: (message: string) => void,
  checkpoint?: (panels: QuiltDocument) => void,
) {
  const { seed, model, mode, prompts, wordless } = input;
  const count = prompts.length;
  if ((count !== 1 && !isMultiPanel(count)) || prompts.some((p) => !p.trim() || p.length > 240))
    throw Error('Invalid prompts.');
  const unified = !!input.unified && count > 1;
  const style = mode === 'direct' && !unified ? undefined : (input.style ?? printStyleForSeed(seed));
  if (input.currentPanels && !unified) throw Error('Expected multiple panels.');
  const tiles: string[][] = input.currentPanels ? splitPanels(input.currentPanels, count) : [],
    programs: string[] = [];
  const recovered: number[] = [];
  // Two concurrent requests at most. A failed pair prevents any later charges.
  for (let start = 0; !input.currentPanels && start < count; start += 2) {
    if (count > 1) progress?.(`Drawing panels · ${start}/${count}`);
    await Promise.all(
      prompts.slice(start, start + 2).map(async (prompt, k) => {
        const i = start + k;
        const panelSeed = count === 1 ? seed : seed + '-' + i;
        try {
          const raw = await draw(
            panelSeed,
            prompt,
            model,
            mode,
            count,
            mode === 'direct' ? undefined : style,
            () => {
              recovered.push(i + 1);
            },
          );
          tiles[i] =
            mode === 'direct'
              ? fitDrawing(raw, panelSeed, true, count)
              : renderLayers(raw, panelSeed, panelSize(count)).lines;
          programs[i] = raw;
        } catch (error) {
          if (count === 1) throw error;
          throw Error(
            'Panel ' + (i + 1) + ' · ' + (error instanceof Error ? error.message : 'Drawing failed.'),
          );
        }
      }),
    );
  }
  const recoveredPanels = recovered.length ? recovered.sort() : undefined;
  const calls = input.currentPanels ? 0 : count * (mode === 'direct' ? 1 : 2);
  const subject = prompts.join(' / ');
  if (!input.currentPanels && (!unified || checkpoint)) {
    const rows = joinPanels(tiles, count);
    // Keep the checkpoint free of inscriptions so a retry sends identical panel rows.
    const separate = composedQuilt(
      seed,
      subject,
      unified ? rows : inscribe(rows, seed, wordless),
      unified || wordless,
      {
        id: model,
        mode,
        style,
        prompts,
        unified: false,
        iterations: calls,
        recoveredPanels,
        operationPlan: mode === 'direct' ? undefined : count === 1 ? programs[0] : programs,
      },
    );
    if (!unified) return separate;
    checkpoint?.(separate);
  }
  progress?.('Unifying scene…');
  const payload = prompts.map((prompt, i) => ({ prompt, rows: tiles[i].map((line) => line.trimEnd()) }));
  const scene = await draw(seed, JSON.stringify(payload), model, 'scene', count, style);
  const lines = renderLayers(scene, seed).lines;
  return composedQuilt(seed, subject, inscribe(lines, seed, wordless), wordless, {
    id: model,
    mode: input.currentPanels ? 'scene' : mode,
    style,
    prompts,
    unified: true,
    iterations: calls + 1,
    recoveredPanels,
    operationPlan: scene,
  });
}
