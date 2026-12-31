import { it, expect, vi } from 'vitest';
import { drawPanels } from '../src/generation/panels';
import { drawingModels, estimate } from '../src/domain/drawing';
import { renderLayers } from '../src/generation/layers';
import { compileLayout, parseDesign, placeMotifs } from '../src/server/motifs';
import { deserializeDocument, serializeDocument } from '../src/domain/serialization';
import { randomRecipe } from '../src/generation/randomRecipe';
import { generateQuilt } from '../src/generation/generate';
import { variationQuilt } from '../src/generation/variation';

const input = {
  openai: true,
  seed: 'panels',
  prompts: ['1', '2', '3', '4'],
  model: 'gpt-6-luna',
  wordless: true,
  mode: 'motifs',
} as const;
const program = (ink: string) => `layer plane\nfill ${ink} 0 0 119 0 119 59 0 59\nlayer detail`;
it('assembles independent plates in reading order with protected gutters', async () => {
  const doc = await drawPanels({ ...input, prompts: [...input.prompts] }, async (_, prompt) =>
    program(prompt),
  );
  const rows = doc.text.lines;
  expect(rows).toHaveLength(60);
  expect(rows[0]).toBe('1'.repeat(59) + '  ' + '2'.repeat(59));
  expect(rows[29] + rows[30]).toBe(' '.repeat(240));
  expect(rows[59]).toBe('3'.repeat(59) + '  ' + '4'.repeat(59));
  const restored = deserializeDocument(serializeDocument(doc));
  expect(restored.generationManifest?.model).toMatchObject({
    iterations: 8,
    mode: 'motifs',
    prompts: input.prompts,
  });
  expect(restored.text.lines).toEqual(rows);
});
it('centres a direct diptych, refuses missing prompts and stops after a failed pair', async () => {
  const draw = vi.fn(async () => Array(5).fill('╭───╮').join('\n'));
  const doc = await drawPanels({ ...input, prompts: ['left', 'right'], mode: 'direct' }, draw);
  expect(doc.text.lines[28].indexOf('╭')).toEqual(27);
  expect(doc.text.lines[28].lastIndexOf('╭')).toEqual(88);
  draw.mockClear();
  await expect(drawPanels({ ...input, prompts: ['one', ' '] }, draw)).rejects.toThrow();
  expect(draw).not.toHaveBeenCalled();
  await expect(drawPanels({ ...input, prompts: [...input.prompts] }, draw)).rejects.toThrow('Panel 1');
  expect(draw).toHaveBeenCalledTimes(2);
});
it('keeps costs ordered and proportional to panel count', () => {
  const rates = drawingModels.map((m) => m.output);
  expect(rates).toEqual([...rates].sort((a, b) => a - b));
  expect(estimate(drawingModels[0], 'motifs', 4)).toBe('$0.0055');
});
it('uses bounded Bézier paths, orbital stamps and normalized asset IDs', () => {
  const layers = 'layer a\npath ─ 0 45 60 45\nlayer b\n';
  const lines = renderLayers(layers + 'curve AUTO 10 20 20 0 30 20\norbit 60 20 8 4 4 ✧', 'ink').lines;
  expect(lines[10][20]).not.toBe(' ');
  const curve = renderLayers(layers + 'curve + 10 20 10 4 30 4 30 20', 'ink').lines;
  expect(curve[20][10] + curve[8][20] + curve[20][30]).toBe('+++');
  expect(lines[16][60] + lines[20][68] + lines[24][60] + lines[20][52]).toBe('✧✧✧✧');
  for (const bad of ['curve AUTO 0 2', 'orbit 1 2 3 4 25 *', 'orbit 1 2 3 4 5 hello'])
    expect(() => renderLayers(layers + bad, 'ink')).toThrow();
  const design = parseDesign('plan\n: mark\n```text\n│ │\n╰─╯\n```', 4);
  expect(placeMotifs('place ID 23 4 1', design)).toBe('stamp 23 4 │@│;╰─╯');
  expect(() => placeMotifs('place #3 2 9', design)).toThrow();
});
it('remixes saved text deterministically, with distinct seeds and source attribution', async () => {
  const ref = await drawPanels({ ...input, prompts: ['lighthouse'] }, async () => program('░'));
  const original = serializeDocument(ref);
  const a = variationQuilt(randomRecipe('mix'), ref);
  expect(a.text.lines).toEqual(variationQuilt(randomRecipe('mix'), ref).text.lines);
  expect(a.text.lines).not.toEqual(variationQuilt(randomRecipe('mix-other'), ref).text.lines);
  expect(a.text.lines).not.toEqual(
    variationQuilt(randomRecipe('mix'), generateQuilt(randomRecipe('local'))).text.lines,
  );
  expect(serializeDocument(ref)).toEqual(original);
  expect(deserializeDocument(serializeDocument(a)).generationManifest?.referenceId).toBe(ref.id);
  expect(a.generationManifest?.model).toBeUndefined();
  expect(a.text.lines.every((l) => l.length === 120)).toBe(true);
});

it('keeps three 38-column panels in one horizontal row with equal margins', async () => {
  const prompts = ['1', '2', '3'];
  const doc = await drawPanels({ ...input, prompts }, async (_, prompt) => program(prompt));
  expect(doc.text.lines).toEqual(Array(60).fill(' ' + prompts.map((p) => p.repeat(38)).join('  ') + ' '));
  expect(doc.generationManifest?.model).toMatchObject({ iterations: 6, unified: false });
});

it.each([2, 3, 4])(
  'passes %i drawings and their original prompts to one full-canvas scene call',
  async (count) => {
    const prompts = input.prompts.slice(0, count);
    const scene = 'layer wide\npath ─ 0 29 119 29\nlayer spine\npath │ 59 0 59 59';
    const draw = vi.fn(async (_seed: string, subject: string, _model: string, mode: string) =>
      mode === 'scene' ? scene : program(subject),
    );
    const separate = await drawPanels({ ...input, prompts }, draw);
    draw.mockClear();
    const doc = await drawPanels({ ...input, prompts, unified: true }, draw);
    expect(draw).toHaveBeenCalledTimes(count + 1);
    const args = draw.mock.calls.at(-1)!;
    expect(args[2]).toBe(input.model);
    expect(args[3]).toBe('scene');
    const payload = JSON.parse(args[1]);
    expect(payload.map((p: { prompt: string }) => p.prompt)).toEqual(prompts);
    expect(payload.map((p: { rows: string[] }) => p.rows[0][0])).toEqual(prompts);
    expect(doc.text.lines[29].trim()).toHaveLength(120);
    expect(doc.text.lines[30][59]).toBe('│');
    expect(deserializeDocument(serializeDocument(doc)).generationManifest?.model).toMatchObject({
      iterations: 2 * count + 1,
      unified: true,
      operationPlan: scene,
      prompts,
    });
    draw.mockClear();
    const reused = await drawPanels(
      { ...input, prompts, unified: true, currentPanels: separate.text.lines },
      draw,
    );
    expect(draw).toHaveBeenCalledOnce();
    expect(draw.mock.calls[0]).toEqual(args);
    expect(reused.generationManifest?.model?.iterations).toBe(1);
    expect(reused.text.lines).toEqual(doc.text.lines);
  },
);

it('uses the same fusion pass for Direct, charges only for multi-panel scenes and rejects invalid output', async () => {
  const draw = vi.fn(async (_seed: string, _subject: string, _model: string, mode: string) =>
    mode === 'scene' ? 'invalid' : Array(5).fill('╭───╮').join('\n'),
  );
  const direct = { ...input, mode: 'direct' as const, unified: true };
  await drawPanels({ ...direct, prompts: ['one'] }, draw);
  expect(draw).toHaveBeenCalledOnce();
  await expect(drawPanels({ ...direct, prompts: ['one', 'two'] }, draw)).rejects.toThrow();
  expect(draw.mock.calls.map((c) => c[3])).toEqual(['direct', 'direct', 'direct', 'scene']);
  expect(estimate(drawingModels[7], 'motifs', 4, true)).toBe('$0.707');
  expect(estimate(drawingModels[7], 'motifs', 0, true)).toBe('$0.155');
  expect(estimate(drawingModels[7], 'motifs', 1, true)).toBe(estimate(drawingModels[7], 'motifs', 1));
});

it('recovers four completed panels and resends the same scene once after an early stop', async () => {
  const prompts = [...input.prompts];
  const checkpoint = vi.fn();
  const draw = vi.fn(async (_seed: string, subject: string, _model: string, mode: string) => {
    if (mode === 'scene') throw Error('Output limit reached.');
    return program(subject);
  });
  const request = { ...input, prompts, unified: true, wordless: false };
  await expect(drawPanels(request, draw, undefined, checkpoint)).rejects.toThrow('Output limit');
  expect(checkpoint).toHaveBeenCalledOnce();
  const saved = deserializeDocument(serializeDocument(checkpoint.mock.calls[0][0]));
  expect(saved.generationManifest?.model).toMatchObject({ unified: false, iterations: 8, prompts });
  const scene = draw.mock.calls.at(-1);
  draw.mockClear();
  draw.mockResolvedValueOnce(program('≈'));
  await drawPanels({ ...request, currentPanels: saved.text.lines }, draw, undefined, checkpoint);
  expect(draw).toHaveBeenCalledOnce();
  expect(draw.mock.calls[0]).toEqual(scene);
  expect(checkpoint).toHaveBeenCalledOnce();
});

it('resolves mixed placement formats independently, including mirrored and repeated tags', () => {
  const design = parseDesign(': moon\n╭─╮\n╰─╯\n: glint\n✧', 4);
  const raw = [
    'place #1 5 2',
    'mirror 25 place 8 11 #2',
    'repeat 2 5 0 place ID #1 (2, 9)',
    'place 34 5 2',
    'place 2 19 12',
  ].join('\n');
  expect(placeMotifs(raw, design)).toBe(
    [
      'stamp 5 2 ╭─╮;╰─╯',
      'mirror 25 stamp 8 11 ✧',
      'repeat 2 5 0 stamp 2 9 ╭─╮;╰─╯',
      'stamp 34 5 ✧',
      'stamp 19 12 ✧',
    ].join('\n'),
  );
  expect(() => placeMotifs('place #7 3 1', design)).toThrow('Unknown motif');
});

it('keeps valid model commands and positions when a single command fails', () => {
  const design = parseDesign(': moon\n╭─╮\n╰─╯', 4);
  const program = 'layer field\npath ─ 0 7 40 7\nlayer cut light\nplace #1 28 15';
  const original = compileLayout(program, design, 'seed', 4);
  expect(original.recovered).toBeUndefined();
  for (const bad of ['curve * 3 1', 'place #9 1 2', 'wave ≈ 45 30 6 5 0']) {
    expect(compileLayout(program + '\n' + bad, design, 'seed', 4)).toEqual({ ...original, recovered: true });
  }
  const missingLayer = compileLayout(program.replace('layer field\n', ''), design, 'seed', 4);
  expect(missingLayer).toEqual({ ...original, recovered: true });
});

it('records recovered panels in order and sends the completed set to the scene once', async () => {
  const prompts = [...input.prompts];
  const calls: string[] = [];
  const checkpoint = vi.fn();
  const result = await drawPanels(
    { ...input, prompts, unified: true },
    async (_seed, subject, _model, mode, _count, _style, recovered) => {
      calls.push(mode);
      if (mode === 'scene') {
        expect(JSON.parse(subject).map((item: { rows: string[] }) => item.rows[0][0])).toEqual(prompts);
        return program('░');
      }
      if (subject === '2' || subject === '4') recovered?.();
      return program(subject);
    },
    undefined,
    checkpoint,
  );
  expect(calls).toEqual(['motifs', 'motifs', 'motifs', 'motifs', 'scene']);
  expect(checkpoint.mock.calls[0][0].generationManifest.model.recoveredPanels).toEqual([2, 4]);
  expect(deserializeDocument(serializeDocument(result)).generationManifest?.model).toMatchObject({
    recoveredPanels: [2, 4],
    iterations: 9,
  });
});
