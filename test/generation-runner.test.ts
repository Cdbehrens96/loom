import { afterEach, describe, expect, it, vi } from 'vitest';
import { GenerationRunner, type WorkerPort } from '../src/generation/GenerationRunner';

function setup(timeout = 15000) {
  const workers: WorkerPort[] = [];
  const complete = vi.fn(), fail = vi.fn();
  const factory = () => {
    const worker: WorkerPort = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: null, onerror: null, onmessageerror: null };
    workers.push(worker); return worker;
  };
  const runner = new GenerationRunner(factory, complete, fail, timeout);
  return { workers, complete, fail, runner };
}
const input = { subject: 'test', seed: 'test' };
function respond(worker: WorkerPort, data: unknown) { worker.onmessage?.call(worker as Worker, { data } as MessageEvent); }

afterEach(() => vi.useRealTimers());
describe('generation interruption and recovery', () => {
  it('terminates superseded work and ignores stale responses', () => {
    const { runner, workers, complete } = setup();
    runner.generate(input); runner.generate({ ...input, seed: 'second' });
    expect(workers[0].terminate).toHaveBeenCalledOnce();
    respond(workers[0], { document: { seed: 'first' } }); expect(complete).not.toHaveBeenCalled();
    respond(workers[1], { document: { seed: 'second' } }); expect(complete).toHaveBeenCalledOnce();
    expect(workers[1].terminate).not.toHaveBeenCalled();
    runner.generate(input); expect(workers.length).toBe(2);
    runner.cancel(); expect(workers[1].terminate).toHaveBeenCalledOnce();
  });
  it('cancels without publishing and remains usable', () => {
    const { runner, workers, complete } = setup();
    runner.generate(input); runner.cancel(); respond(workers[0], {}); expect(complete).not.toHaveBeenCalled();
    runner.generate(input); respond(workers[1], {}); expect(complete).toHaveBeenCalledOnce();
  });
  it('reports generation, worker, transfer, startup and timeout failures', () => {
    vi.useFakeTimers();
    const { runner, workers, fail } = setup(100);
    runner.generate(input); respond(workers[0], { error: 'bad recipe' }); expect(fail).toHaveBeenLastCalledWith('bad recipe');
    runner.generate(input); workers[1].onerror?.call(workers[1] as Worker, { preventDefault() {} } as ErrorEvent); expect(fail).toHaveBeenCalledTimes(2);
    runner.generate(input); workers[2].onmessageerror?.call(workers[2] as Worker, {} as MessageEvent); expect(fail).toHaveBeenCalledTimes(3);
    runner.generate(input); vi.advanceTimersByTime(101); expect(fail).toHaveBeenCalledTimes(4);
    const failed = new GenerationRunner(() => { throw new Error('startup'); }, vi.fn(), fail);
    failed.generate(input); expect(fail).toHaveBeenCalledTimes(5);
  });
});

it('keeps panel checkpoints separate from completed work and ignores late checkpoints', () => {
  const { runner, workers, complete, fail } = setup();
  const checkpoint = vi.fn();
  runner.generate(input, undefined, checkpoint);
  const panels = { serialized: 'panels' };
  respond(workers[0], { checkpoint: panels });
  expect(checkpoint).toHaveBeenCalledWith(panels);
  expect(complete).not.toHaveBeenCalled();
  respond(workers[0], { error: 'Scene stopped' });
  expect(fail).toHaveBeenCalledWith('Scene stopped');
  respond(workers[0], { checkpoint: { serialized: 'stale' } });
  expect(checkpoint).toHaveBeenCalledOnce();
});
