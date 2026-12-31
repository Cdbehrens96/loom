import { createServer } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drawingModels } from '../src/domain/drawing';
import { cleanDraft, revise } from '../src/server/layerPrompt';
import { quiltApi } from '../src/server/quiltApi';
import { modelQuilt } from '../src/generation/generate';
import { fitDrawing } from '../src/generation/modelDrawing';
import { deserializeDocument, serializeDocument } from '../src/domain/serialization';

const drawing = '  .───┼───.\n   ╲  │  ╱\n    ╲ │ ╱\n  ────┴────';
const servers: ReturnType<typeof createServer>[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const server of servers.splice(0)) server.close();
});

async function fixture(response: object, key = 'server-only') {
  const upstream = vi.fn(async (_url: string | URL | Request, _options?: RequestInit) =>
    Response.json(response),
  );
  const handle = quiltApi({ key }, upstream);
  const server = createServer((req, res) => handle(req, res, () => res.end()));
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw Error('Test server unavailable');
  const url = 'http://127.0.0.1:' + addr.port;
  const send = (body: string, origin = url, selected?: string, mode = 'direct', style?: string) =>
    fetch(url, {
      method: 'POST',
      body,
      headers: {
        origin,
        'X-Loom-Seed': 'same-seed',
        'X-Loom-Mode': mode,
        ...(style ? { 'X-Loom-Style': style } : {}),
        ...(selected ? { 'X-Loom-Model': selected } : {}),
      },
    });
  return { send, upstream, url };
}

describe('prompted quilts', () => {
  it('passes whole phrases independently of the seed and keeps credentials server-side', async () => {
    const { send, upstream, url } = await fixture({
      status: 'completed',
      output: [{ content: [{ type: 'output_text', text: drawing }] }],
    });
    expect(await (await fetch(url)).json()).toEqual({ models: drawingModels.map((m) => m.id) });
    const subjects = ['water under the earth', 'water from the sky'];
    for (const subject of subjects) {
      const response = await send(subject);
      expect(await response.json()).toEqual({ drawing, model: 'gpt-6-luna' });
    }
    expect(upstream).toHaveBeenCalledTimes(2);
    const payloads = upstream.mock.calls.map(([, init]) => JSON.parse(String(init!.body)));
    expect(payloads.map((p) => p.input)).toEqual(subjects);
    expect(
      payloads.every(
        (p) => p.store === false && p.model === 'gpt-6-luna' && p.instructions.includes('prepositions'),
      ),
    ).toBe(true);
    expect(payloads[0]).toMatchObject({ reasoning: { effort: 'low' }, max_output_tokens: 3600 });
  });

  it('honors explicit model choices and rejects unknown models before billing', async () => {
    const { send, upstream, url } = await fixture(
      {
        status: 'completed',
        output: [{ content: [{ type: 'output_text', text: drawing }] }],
      },
      'server-only',
    );
    const { models } = await (await fetch(url)).json();
    expect(models[0]).toBe('gpt-6-luna');
    expect(models).toHaveLength(8);
    expect((await send('sky', url, 'gpt-5.4-mini')).status).toBe(400);
    expect((await send('sky', url, 'unknown')).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
    for (const model of models) {
      expect(await (await send('sky', url, model)).json()).toEqual({ drawing, model });
      expect(JSON.parse(String(upstream.mock.lastCall?.[1]?.body))).toMatchObject({
        model,
        max_output_tokens: 3600,
      });
    }
  });

  it('sends printed rows and numbered commands without layer notes for one edit pass', async () => {
    const draft = 'layer secret title\npath ─ 0 0 32 0\nlayer light\nstamp 6 4 *';
    const answer = (text: string) => ({
      status: 'completed',
      output: [{ content: [{ type: 'output_text', text }] }],
    });
    const { send, upstream, url } = await fixture(answer(draft));
    for (const finish of ['KEEP', 'layer detail\nstamp 3 7 ***']) {
      upstream
        .mockResolvedValueOnce(Response.json(answer(draft)))
        .mockResolvedValueOnce(Response.json(answer(finish)));
      const res = await send('midnight', url, 'gpt-6-luna', 'layers', 'Monument');
      expect(await res.json()).toEqual({
        model: 'gpt-6-luna',
        layered: true,
        drawing: finish === 'KEEP' ? draft : draft + '\n' + finish,
      });
      const [first, second] = upstream.mock.calls.slice(-2).map(([, init]) => JSON.parse(String(init!.body)));
      expect(first).toMatchObject({ input: 'midnight', max_output_tokens: 4000, store: false });
      expect(second.max_output_tokens).toEqual(1700);
      expect(first.instructions).toContain('precise central axis');
      const { rows, subject, commands } = JSON.parse(second.input);
      expect(commands[1]).toEqual({ id: 2, text: 'stamp 6 4 *' });
      expect(subject).toBe('midnight');
      expect(rows).toHaveLength(60);
      expect(rows[4]).toBe('      *');
      expect(second.input).not.toContain('secret title');
    }
    expect(upstream).toHaveBeenCalledTimes(4);
  });

  it('supports details first across the full model catalog and bounds the canvas before billing', async () => {
    const answer = (text: string) =>
      Response.json({ status: 'completed', output: [{ content: [{ type: 'output_text', text }] }] });
    const { send, upstream, url } = await fixture({});
    const invalid = await fetch(url, {
      method: 'POST',
      headers: { origin: url, 'X-Loom-Seed': 'seed', 'X-Loom-Panel': '5' },
      body: 'test',
    });
    expect(invalid.status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
    for (const m of drawingModels) {
      upstream
        .mockResolvedValueOnce(answer('Plan\n: portal\n╭──╮\n│  │\n╰──╯'))
        .mockResolvedValueOnce(answer('layer horizon\npath ─ 1 40 60 40\nlayer room\nplace #1 8 10'));
      const res = await send('room', url, m.id, 'motifs', 'Quiet');
      expect(await res.json()).toMatchObject({
        model: m.id,
        layered: true,
        drawing: expect.stringContaining('stamp 8 10 ╭──╮;│@@│;╰──╯'),
      });
      const [first, second] = upstream.mock.calls.slice(-2).map(([, init]) => JSON.parse(String(init?.body)));
      expect(first.input).toBe('room');
      expect(first.instructions).toContain('uninterrupted');
      expect(JSON.parse(second.input).assets[0].width).toEqual(4);
      expect(second.model).toBe(m.id);
    }
  });

  it('blocks unsupported modes before billing and stops after an invalid draft', async () => {
    const { send, upstream, url } = await fixture({
      status: 'completed',
      output: [{ content: [{ type: 'output_text', text: 'prose' }] }],
    });
    expect((await send('cloud', url, 'gpt-6-luna', 'layers', 'arbitrary')).status).toBe(400);
    expect((await send('cloud', url, 'gpt-6-luna', 'direct', 'Quiet')).status).toBe(400);
    expect((await send('cloud', url, 'gpt-5.4', 'layers')).status).toBe(400);
    expect((await send('cloud', url, 'gpt-6-luna', 'other')).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
    expect((await send('cloud', url, 'gpt-6-luna', 'layers')).status).toBe(422);
    expect(upstream).toHaveBeenCalledOnce();
  });

  it('keeps the paid path unavailable without credentials', async () => {
    const { send, upstream, url } = await fixture({}, '');
    expect(await (await fetch(url)).json()).toEqual({ models: [] });
    expect((await send('sky')).status).toBe(503);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('refuses empty, oversized and cross-origin requests before calling the provider', async () => {
    const { send, upstream } = await fixture({});
    expect((await send('  ')).status).toBe(400);
    expect((await send('a'.repeat(241))).status).toBe(413);
    expect((await send('subject', 'https://example.org')).status).toBe(403);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('rejects incomplete output without automatically retrying', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { send, upstream } = await fixture({
      status: 'incomplete',
      output: [{ content: [{ type: 'output_text', text: drawing }] }],
    });
    expect((await send('light')).status).toBe(422);
    expect(upstream).toHaveBeenCalledOnce();
  });

  it('keeps model art free of procedural overlays and stores the original prompt', () => {
    const prompt = 'water under the earth';
    const doc = modelQuilt('seed', prompt, drawing, 'fixture', true);
    expect(doc.proceduralComposition).toBeUndefined();
    expect(doc.generationManifest?.model?.id).toBe('fixture');
    expect(doc.metadata.subject).toBe(prompt);
    expect(doc.text.lines).toHaveLength(60);
    expect(doc.text.lines.every((l) => l.length === 120)).toBe(true);
    expect(doc.text.lines.slice(28, 32).map((line) => line.slice(55).trimEnd())).toEqual(
      drawing.split('\n').map((row) => row.slice(2)),
    );
    expect(deserializeDocument(serializeDocument(doc)).text.lines).toEqual(doc.text.lines);
    expect(modelQuilt('seed', prompt, drawing.replace('┼', '╳'), 'fixture', true).id).not.toEqual(doc.id);
  });

  it('clears a stray label without moving adjacent marks and rejects longer text', () => {
    const art = ['.'.repeat(58), '|root|V|o|', '.'.repeat(58)].join('\n');
    expect(fitDrawing(art, 'seed', true)[29].trim()).toEqual('|    |↓|0|');
    expect(() => fitDrawing(art.replace('root', 'deep root'), 'seed', true)).toThrow();
  });

  it('removes redundant rows only for overflow and rejects prose, excess width and unsupported marks', () => {
    const fit = (s: string) => fitDrawing(s, 'seed', true);
    const repeated = Array(65).fill('│´´´´´│').join('\n');
    expect(
      fit('┌─────┐\n' + repeated + '\n└─────┘')
        .at(-1)
        ?.trim(),
    ).toBe('└─────┘');
    for (const line of ['HELLO', '🙂', '-'.repeat(121)]) expect(() => fit(line + '\n' + drawing)).toThrow();
    expect(() => fit(Array.from({ length: 61 }, (_, i) => String(i)).join('\n'))).toThrow();
  });
});

describe('editing a layered draft', () => {
  const draft = 'layer field\npath * 0 50 100 50\nlayer glint\nstamp 3 9 +\nstamp 9 11 ✦';
  it('removes a distracting command while retaining the rest', () => {
    expect(revise(draft, 'DROP 2', 'test')).toBe(draft.replace('stamp 3 9 +\n', ''));
    expect(cleanDraft(draft + '\ntier')).toBe(draft);
  });
  it('keeps a valid draft when an edit is invalid or changes too much', () => {
    for (const edit of [
      'DROP 6',
      'DROP 1',
      'layer distraction\nfill WHITE 0 0 119 0 119 59 0 59',
      'layer malformed\npath ·',
      'layer repeated\n' + 'stamp 0 1 +\n'.repeat(5),
    ])
      expect(revise(draft, edit, 'test')).toBe(draft);
  });
});

it('validates every scene panel locally and forwards only the original prompts and drawing rows', async () => {
  const drawing = 'layer wide\npath ─ 0 30 119 30\nlayer light\nstamp 25 15 ✦';
  const { url, upstream } = await fixture({
    status: 'completed',
    output: [{ content: [{ type: 'output_text', text: drawing }] }],
  });
  const panel = { prompt: 'waves', rows: Array(60).fill('≈'.repeat(38)), private: 'local only' };
  const scene = (body: unknown, count = '3') =>
    fetch(url, {
      method: 'POST',
      headers: {
        origin: url,
        'X-Loom-Seed': 'test',
        'X-Loom-Panel': count,
        'X-Loom-Mode': 'scene',
        'X-Loom-Model': 'gpt-6-astra',
      },
      body: JSON.stringify(body),
    });
  for (const invalid of [
    null,
    {},
    [panel, panel],
    [panel, panel, { ...panel, prompt: '' }],
    [panel, panel, { ...panel, rows: ['too short'] }],
    [panel, panel, { ...panel, rows: Array(60).fill('-'.repeat(39)) }],
  ]) {
    expect((await scene(invalid)).status).toBe(400);
  }
  expect((await scene([panel], '1')).status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
  expect(await (await scene([panel, panel, panel])).json()).toEqual({
    model: 'gpt-6-astra',
    drawing,
    layered: true,
  });
  expect(upstream).toHaveBeenCalledOnce();
  const req = JSON.parse(String(upstream.mock.calls[0][1]?.body));
  expect(req.store).toBe(false);
  expect(req.model).toBe('gpt-6-astra');
  expect(req.instructions).toContain('120 columns × 60 rows');
  expect(JSON.parse(req.input)).toEqual(Array(3).fill({ prompt: panel.prompt, rows: panel.rows }));
});

it('diagnoses a stopped four-panel Luna scene without exposing partial work or rerunning it', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { url, upstream } = await fixture({});
  const panel = { prompt: 'private prompt', rows: Array(29).fill('─'.repeat(59)) };
  const scene = () =>
    fetch(url, {
      method: 'POST',
      headers: {
        origin: url,
        'X-Loom-Seed': 'test',
        'X-Loom-Panel': '4',
        'X-Loom-Mode': 'scene',
        'X-Loom-Model': 'gpt-6-luna',
        'X-Loom-Style': 'Woodcut',
      },
      body: JSON.stringify(Array(4).fill(panel)),
    });
  const partial = [{ content: [{ type: 'output_text', text: 'layer one\npath * 0 0 90 0\nlayer two' }] }];
  upstream.mockResolvedValueOnce(
    Response.json(
      {
        status: 'incomplete',
        incomplete_details: { reason: 'max_output_tokens' },
        output: partial,
        usage: { output_tokens: 8192, output_tokens_details: { reasoning_tokens: 812 } },
      },
      { headers: { 'x-request-id': 'trace' } },
    ),
  );
  const result = await scene();
  expect(result.status).toBe(422);
  expect(await result.json()).toEqual({ error: 'Scene · Output limit reached (8192 tokens).' });
  expect(upstream).toHaveBeenCalledOnce();
  expect(JSON.parse(String(upstream.mock.calls[0][1]?.body)).max_output_tokens).toBe(8192);
  expect(warn).toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({
      stage: 'Scene',
      count: 4,
      reason: 'max_output_tokens',
      outputTokens: 8192,
      reasoningTokens: 812,
      requestId: 'trace',
    }),
  );
  expect(JSON.stringify(warn.mock.calls)).not.toMatch(/private prompt|layer one|server-only|─/);
  for (const response of [
    { status: 'incomplete', incomplete_details: { reason: 'content_filter' }, output: partial },
    { status: 'completed', output: [{ content: [{ type: 'refusal' }] }, ...partial] },
    { status: 'completed', output: [] },
  ]) {
    upstream.mockResolvedValueOnce(Response.json(response));
    expect(await (await scene()).json()).toEqual({
      error: expect.stringContaining(response.output.length ? 'declined' : 'empty'),
    });
  }
  upstream.mockResolvedValueOnce(new Response('', { status: 429 })).mockRejectedValueOnce(Error('offline'));
  expect((await scene()).status).toBe(429);
  expect((await scene()).status).toBe(502);
  expect(upstream).toHaveBeenCalledTimes(6);
});

it('normalizes stamp fences, a stray repeat argument and unambiguous wave coordinate swaps', () => {
  expect(cleanDraft('repeat 3 5 -1 1 stamp 9 7 @```text@;╭─╮;╰─╯;@```@')).toBe(
    'repeat 3 5 -1 stamp 9 7 ╭─╮;╰─╯',
  );
  expect(cleanDraft('wave · 79 51 112 2 13')).toBe('wave · 79 112 51 2 13');
  for (const line of ['wave · 79 112 51 2 13', 'wave · 40 20 51 2 13', 'repeat 4 8 2 stamp 1 4 ~'])
    expect(cleanDraft(line)).toBe(line);
});

describe('Details first layout recovery', () => {
  const design = 'Plan\n: boat\n╭──────╮\n│  00  │\n│  ──  │\n╰──────╯\n: star\n✧✦✧';
  const answer = (text: string) =>
    Response.json({ status: 'completed', output: [{ content: [{ type: 'output_text', text }] }] });
  it.each(['2', '3', '4'])(
    'recovers a broken %s-panel layout with just the two original calls',
    async (panel) => {
      const { url, upstream } = await fixture({});
      upstream
        .mockResolvedValueOnce(answer(design))
        .mockResolvedValueOnce(answer('layer wrong\nplace #42 1 1\npath + 0 0\nlayer sea'));
      const res = await fetch(url, {
        method: 'POST',
        headers: { origin: url, 'X-Loom-Seed': 'seed-2', 'X-Loom-Mode': 'motifs', 'X-Loom-Panel': panel },
        body: 'boat',
      });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toMatchObject({ layered: true, model: 'gpt-6-luna', recovered: true });
      expect(data.drawing).toContain('╭──────╮;│@@00@@│;│@@──@@│;╰──────╯');
      expect(data.drawing).toContain('✧✦✧');
      expect(data.drawing).not.toContain('#42');
      expect(upstream).toHaveBeenCalledTimes(2);
    },
  );
  it('never substitutes local placement for incomplete or refused responses', async () => {
    const { url, send, upstream } = await fixture({});
    for (const body of [
      { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } },
      { status: 'completed', output: [{ content: [{ type: 'refusal' }] }] },
    ]) {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      upstream.mockResolvedValueOnce(answer(design)).mockResolvedValueOnce(Response.json(body));
      const res = await send('boat', url, 'gpt-6-luna', 'motifs');
      expect(res.status).toBe(422);
      expect(await res.json()).toEqual({ error: expect.stringContaining('Layout · ') });
    }
    expect(upstream).toHaveBeenCalledTimes(4);
  });
  it('rejects a failed layout with too few marks to form a panel', async () => {
    const { url, send, upstream } = await fixture({});
    upstream.mockResolvedValueOnce(answer(': tiny\n*')).mockResolvedValueOnce(answer('bad'));
    const res = await send('boat', url, 'gpt-6-luna', 'motifs');
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: expect.stringContaining('could not form a complete drawing') });
    expect(upstream).toHaveBeenCalledTimes(2);
  });
});
