import { createServer } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { quiltApi } from '../src/server/quiltApi';
import { modelQuilt } from '../src/generation/generate';
import { fitDrawing } from '../src/generation/modelDrawing';
import { deserializeDocument, serializeDocument } from '../src/domain/serialization';

const drawing = '  .───┼───.\n   ╲  │  ╱\n    ╲ │ ╱\n  ────┴────';
const servers: ReturnType<typeof createServer>[] = [];
afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

async function fixture(response: object, key = 'server-only', model?: string) {
  const upstream = vi.fn(async (_url: string | URL | Request, _options?: RequestInit) =>
    Response.json(response),
  );
  const handle = quiltApi({ key, model }, upstream);
  const server = createServer((req, res) => handle(req, res, () => res.end()));
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw Error('Test server unavailable');
  const url = 'http://127.0.0.1:' + addr.port;
  const send = (body: string, origin = url, selected?: string, mode = 'direct') =>
    fetch(url, {
      method: 'POST',
      body,
      headers: {
        origin,
        'X-Loom-Seed': 'same-seed',
        'X-Loom-Mode': mode,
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
    expect(await (await fetch(url)).json()).toEqual({ models: ['gpt-6-luna', 'gpt-5.4-mini', 'gpt-5.4'] });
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
      'gpt-5.4-mini',
    );
    expect((await (await fetch(url)).json()).models).toEqual(['gpt-5.4-mini', 'gpt-6-luna', 'gpt-5.4']);
    expect((await send('sky', url, 'unknown')).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
    for (const model of ['gpt-5.4-mini', 'gpt-5.4', 'gpt-6-luna']) {
      expect(await (await send('sky', url, model)).json()).toEqual({ drawing, model });
      expect(JSON.parse(String(upstream.mock.lastCall?.[1]?.body))).toMatchObject({
        model,
        max_output_tokens: model === 'gpt-6-luna' ? 3600 : 2300,
      });
    }
  });

  it('sends the printed draft for one finishing pass and keeps the program out of the critique', async () => {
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
      const res = await send('midnight', url, 'gpt-6-luna', 'layers');
      expect(await res.json()).toEqual({
        model: 'gpt-6-luna',
        layered: true,
        drawing: finish === 'KEEP' ? draft : draft + '\n' + finish,
      });
      const [first, second] = upstream.mock.calls.slice(-2).map(([, init]) => JSON.parse(String(init!.body)));
      expect(first).toMatchObject({ input: 'midnight', max_output_tokens: 4000, store: false });
      expect(second.max_output_tokens).toEqual(1700);
      const { rows, subject } = JSON.parse(second.input);
      expect(subject).toBe('midnight');
      expect(rows).toHaveLength(60);
      expect(rows[4]).toBe('      *');
      expect(second.input).not.toContain('secret title');
    }
    expect(upstream).toHaveBeenCalledTimes(4);
  });

  it('blocks unsupported modes before billing and stops after an invalid draft', async () => {
    const { send, upstream, url } = await fixture({
      status: 'completed',
      output: [{ content: [{ type: 'output_text', text: 'prose' }] }],
    });
    expect((await send('cloud', url, 'gpt-5.4', 'layers')).status).toBe(400);
    expect((await send('cloud', url, 'gpt-6-luna', 'other')).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
    expect((await send('cloud', url, 'gpt-6-luna', 'layers')).status).toBe(502);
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
    const { send, upstream } = await fixture({
      status: 'incomplete',
      output: [{ content: [{ type: 'output_text', text: drawing }] }],
    });
    expect((await send('light')).status).toBe(502);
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
