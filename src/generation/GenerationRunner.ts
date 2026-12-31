import type { GenerateInput, QuiltDocument } from '../domain/types';
export type GenerationRequest =
  | GenerateInput
  | { serialized: string }
  | { openai: true; model: string; prompt: string; seed: string; wordless: boolean; layered: boolean };
export type GenerationResult = { document: QuiltDocument; serialized: string; generationMs: number };
export type WorkerPort = Pick<
  Worker,
  'postMessage' | 'terminate' | 'onmessage' | 'onerror' | 'onmessageerror'
>;

/** Latest request wins; cancelled work cannot overwrite the visible quilt. */
export class GenerationRunner {
  private worker?: WorkerPort;
  private timeout?: ReturnType<typeof setTimeout>;
  private sequence = 0;
  private pending = false;
  constructor(
    private factory: () => WorkerPort,
    private complete: (result: GenerationResult) => void,
    private fail: (message: string) => void,
    private timeoutMs = 15000,
  ) {}
  cancel() {
    this.sequence++;
    clearTimeout(this.timeout);
    this.worker?.terminate();
    this.worker = undefined;
    this.pending = false;
  }
  generate(input: GenerationRequest) {
    if (this.pending) this.cancel();
    else this.sequence++;
    const sequence = this.sequence;
    const error = (message: string) => {
      if (sequence !== this.sequence) return;
      this.cancel();
      this.fail(message);
    };
    try {
      const worker = this.worker ?? this.factory();
      this.worker = worker;
      this.pending = true;
      worker.onmessage = (event: MessageEvent<GenerationResult & { error?: string }>) => {
        if (sequence !== this.sequence) return;
        if (event.data.error) {
          error(event.data.error);
          return;
        }
        clearTimeout(this.timeout);
        this.pending = false;
        this.sequence++;
        this.complete(event.data);
      };
      worker.onerror = (event) => {
        event.preventDefault();
        error('Generation interrupted. Try Generate quilt again.');
      };
      worker.onmessageerror = () => error('The generated quilt could not be read. Try again.');
      this.timeout = setTimeout(
        () => error('Generation took too long. Try Generate quilt again.'),
        'openai' in input ? (input.layered ? 155000 : 95000) : this.timeoutMs,
      );
      worker.postMessage(input);
    } catch {
      error('The generation worker could not start. Try again or reload Loom.');
    }
  }
}
