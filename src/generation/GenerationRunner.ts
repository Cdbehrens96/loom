import type { DrawingMode } from '../domain/drawing';
import type { LocalStyle, PrintStyle } from '../domain/printStyle';
import type { GenerateInput, QuiltDocument } from '../domain/types';
export type GenerationRequest =
  | GenerateInput
  | { serialized: string }
  | { reference?: string; recipe: GenerateInput; style: LocalStyle }
  | {
      openai: true;
      model: string;
      prompts: string[];
      seed: string;
      wordless: boolean;
      mode: DrawingMode;
      unified?: boolean;
      currentPanels?: string[];
      style?: PrintStyle;
    };
export type GenerationResult = { document: QuiltDocument; serialized: string; generationMs: number };
export type PanelCheckpoint = Pick<GenerationResult, 'document' | 'serialized'>;
type WorkerMessage =
  GenerationResult | { error: string } | { progress: string } | { checkpoint: PanelCheckpoint };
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
  generate(
    input: GenerationRequest,
    progress?: (message: string) => void,
    checkpoint?: (panels: PanelCheckpoint) => void,
  ) {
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
      worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
        if (sequence !== this.sequence) return;
        if ('progress' in event.data) {
          progress?.(event.data.progress);
          return;
        }
        if ('checkpoint' in event.data) {
          checkpoint?.(event.data.checkpoint);
          return;
        }
        if ('error' in event.data) {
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
        error('Generation interrupted.');
      };
      worker.onmessageerror = () => error('The generated quilt could not be read. Try again.');
      this.timeout = setTimeout(
        () => error('Generation timed out.'),
        'openai' in input
          ? (input.currentPanels
              ? 0
              : (input.mode === 'direct' ? 95000 : 155000) * Math.ceil(input.prompts.length / 2)) +
              (input.unified ? 155000 : 0)
          : this.timeoutMs,
      );
      worker.postMessage(input);
    } catch {
      error('The generation worker could not start. Try again or reload Loom.');
    }
  }
}
