import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Button, Dialog, Panel, TextField } from '@sheol/ui';
import { flushWorkspace, useQuiltStore } from './state/useQuiltStore';
import { GenerationRunner } from './generation/GenerationRunner';
import { randomRecipe } from './generation/randomRecipe';
import { TextQuiltSurface } from './rendering/text/TextQuiltSurface';
import { documentToSvg, documentToText } from './rendering/svg/exportSvg';
import { quiltDocumentToPrompt } from './export/quiltPrompt';
import { ensureTextFilename, extractTextArtifact } from './export/textArtifact';

const modelNames: Record<string, string> = {
  'gpt-6-luna': 'GPT-6 Luna',
  'gpt-5.4-mini': 'GPT-5.4 mini',
  'gpt-5.4': 'GPT-5.4',
};

function download(filename: string, content: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const anchor = window.document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const state = useQuiltStore();
  const active = state.document;
  const runner = useRef<GenerationRunner>(null);
  const actionSequence = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const llmInput = useRef<HTMLTextAreaElement>(null);
  const [prompt, setPrompt] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState('');
  const [openai, setOpenai] = useState(false);
  const [layersEnabled, setLayersEnabled] = useState(true);
  const layered = openai && model === 'gpt-6-luna' && layersEnabled;
  useEffect(() => {
    if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return;
    const controller = new AbortController();
    fetch('/api/loom', { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        if (
          Array.isArray(data.models) &&
          data.models.length &&
          data.models.every((m: unknown) => typeof m === 'string')
        ) {
          setModels(data.models);
          setModel(data.models[0]);
        }
      })
      .catch(() => {
        /* Static builds work offline. */
      });
    return () => controller.abort();
  }, []);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [showLlmSaver, setShowLlmSaver] = useState(false);
  const [llmOutput, setLlmOutput] = useState('');
  const [llmFilename, setLlmFilename] = useState('quilt-continuation.txt');
  const [llmError, setLlmError] = useState('');
  useEffect(() => {
    if (showLlmSaver) llmInput.current?.focus();
  }, [showLlmSaver]);
  const collection = useMemo(
    () =>
      [...state.saved, ...state.favorites]
        .flatMap((value) => {
          try {
            const { id, metadata } = JSON.parse(value);
            return typeof id === 'string' && typeof metadata?.title === 'string'
              ? [{ id, title: metadata.title, value }]
              : [];
          } catch {
            return [];
          }
        })
        .filter((entry, index, entries) => entries.findIndex((other) => other.id === entry.id) === index),
    [state.saved, state.favorites],
  );

  useEffect(() => {
    const instance = new GenerationRunner(
      () => new Worker(new URL('./generation/generation.worker.ts', import.meta.url), { type: 'module' }),
      (result) => {
        useQuiltStore.getState().acceptDocument(result.document, result.serialized);
        setBusy(false);
        setError('');
        setFeedback('');
      },
      (message) => {
        setBusy(false);
        setError(message);
        setFeedback('');
      },
    );
    runner.current = instance;
    window.addEventListener('pagehide', flushWorkspace);
    if (!useQuiltStore.getState().document) {
      setBusy(true);
      setFeedback('Generating…');
      instance.generate(randomRecipe());
    }
    return () => {
      instance.cancel();
      runner.current = null;
      window.removeEventListener('pagehide', flushWorkspace);
    };
  }, []);

  function generate() {
    if (openai && (busy || !prompt.trim())) return;
    actionSequence.current++;
    setError('');
    setBusy(true);
    setFeedback(layered ? 'Drawing layers…' : openai ? 'Drawing…' : 'Generating…');
    const recipe = randomRecipe();
    runner.current?.generate(
      openai
        ? {
            openai: true,
            model,
            layered,
            prompt: prompt.trim(),
            seed: recipe.seed,
            wordless: !!recipe.controls?.wordlessMode,
          }
        : recipe,
    );
  }
  function cancel() {
    actionSequence.current++;
    runner.current?.cancel();
    setBusy(false);
    setFeedback('Cancelled.');
  }
  function restore(serialized: string) {
    actionSequence.current++;
    setBusy(true);
    setError('');
    setFeedback('Opening…');
    runner.current?.generate({ serialized });
  }
  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setError('Maximum file size is 20 MB.');
      event.target.value = '';
      return;
    }
    // Import is an explicit interruption, so pending generation cannot overwrite it.
    runner.current?.cancel();
    setBusy(false);
    setFeedback('');
    const sequence = ++actionSequence.current;
    try {
      const serialized = await file.text();
      if (sequence === actionSequence.current) restore(serialized);
    } catch {
      if (sequence === actionSequence.current) setError('Could not read file.');
    }
    event.target.value = '';
  }
  function exportFile(kind: 'text' | 'prompt' | 'json' | 'svg') {
    if (!active) return;
    try {
      if (kind === 'text') download(`${active.id}.txt`, documentToText(active), 'text/plain;charset=utf-8');
      if (kind === 'prompt')
        download(`${active.id}.prompt.txt`, quiltDocumentToPrompt(active), 'text/plain;charset=utf-8');
      if (kind === 'json') download(`${active.id}.json`, state.serialized, 'application/json');
      if (kind === 'svg')
        download(`${active.id}.svg`, documentToSvg(active, state.inverted), 'image/svg+xml');
      setError('');
      setFeedback('Downloaded.');
    } catch {
      setError('Export failed.');
    }
  }
  async function copyText() {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(documentToText(active));
      setError('');
      setFeedback('Copied.');
    } catch {
      setError('Clipboard unavailable. Use TXT.');
    }
  }
  function saveLlmOutput() {
    const artifact = extractTextArtifact(llmOutput);
    if (!artifact.trim()) {
      setLlmError('Paste a response before saving.');
      return;
    }
    download(ensureTextFilename(llmFilename, 'quilt-continuation.txt'), artifact, 'text/plain;charset=utf-8');
    setShowLlmSaver(false);
    setFeedback('Downloaded.');
  }

  return (
    <main className="workspace">
      <section className="artboard" aria-label="Quilt artwork" aria-busy={busy}>
        {active && <TextQuiltSurface document={active} inverted={state.inverted} />}
      </section>
      <aside className="actions" aria-label="Quilt actions">
        <header>
          <h1>Loom</h1>
          {active && (
            <span>
              {active.text.width} × {active.text.height}
            </span>
          )}
        </header>
        <form
          className="generator"
          onSubmit={(event) => {
            event.preventDefault();
            generate();
          }}
        >
          {model && (
            <fieldset className="source" disabled={busy}>
              <legend className="sh-sr-only">Generator</legend>
              <label>
                <input type="radio" name="source" checked={!openai} onChange={() => setOpenai(false)} />
                Local
              </label>
              <label>
                <input type="radio" name="source" checked={openai} onChange={() => setOpenai(true)} />
                OpenAI · paid
              </label>
            </fieldset>
          )}
          {openai && (
            <>
              <div className="sh-field">
                <label className="sh-label" htmlFor="model">
                  Model
                </label>
                <select
                  id="model"
                  className="sh-select"
                  value={model}
                  disabled={busy}
                  onChange={(e) => setModel(e.target.value)}
                >
                  {models.map((id) => (
                    <option key={id} value={id}>
                      {modelNames[id] ?? id}
                    </option>
                  ))}
                </select>
              </div>
              {model === 'gpt-6-luna' && (
                <label className="layer-option">
                  <input
                    type="checkbox"
                    className="sh-switch"
                    checked={layersEnabled}
                    disabled={busy}
                    onChange={(event) => setLayersEnabled(event.target.checked)}
                  />
                  Layered · 2 passes
                </label>
              )}
              <TextField
                label="Prompt"
                name="prompt"
                required
                maxLength={240}
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
              />
            </>
          )}
          <div className="primary">
            <Button type="submit" size="lg" disabled={openai && (busy || !prompt.trim())}>
              <strong>Generate quilt</strong>
              <span aria-hidden="true">↗</span>
            </Button>
          </div>
        </form>
        <div className="pair">
          <Button aria-pressed={state.inverted} onClick={state.invert}>
            Invert <span aria-hidden="true">{state.inverted ? '◑' : '◐'}</span>
          </Button>
          <Button disabled={!active} onClick={copyText}>
            Copy text
          </Button>
        </div>
        <div className="messages">
          {busy && (
            <Button size="sm" onClick={cancel}>
              Cancel
            </Button>
          )}
          <span role="status">
            {feedback || (active && <span className="sh-sr-only">{active.metadata.title}</span>)}
          </span>
          {error && <div role="alert">{error}</div>}
          {state.storageWarning && <div role="status">{state.storageWarning}</div>}
        </div>
        <Panel className="files">
          <h2>Export</h2>
          <div className="formats">
            <Button disabled={!active} onClick={() => exportFile('text')}>
              TXT
            </Button>
            <Button disabled={!active} onClick={() => exportFile('svg')}>
              SVG
            </Button>
            <Button disabled={!active} onClick={() => exportFile('json')}>
              JSON
            </Button>
          </div>
          <div className="pair">
            <Button
              disabled={!active}
              onClick={() => {
                state.saveCurrent();
                setFeedback('Saved.');
              }}
            >
              Save quilt
            </Button>
            <Button onClick={() => fileInput.current?.click()}>Open JSON</Button>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            aria-label="Open Quilt JSON"
            hidden
            onChange={importFile}
          />
        </Panel>
        {collection.length > 0 && (
          <details>
            <summary>Saved quilts ({collection.length})</summary>
            <div className="saved">
              {collection.map((entry) => (
                <Button key={entry.id} onClick={() => restore(entry.value)}>
                  {entry.title}
                </Button>
              ))}
            </div>
          </details>
        )}
        <details>
          <summary>LLM tools</summary>
          <div className="saved">
            <Button disabled={!active} onClick={() => exportFile('prompt')}>
              Download prompt
            </Button>
            <Button
              onClick={() => {
                setLlmError('');
                setLlmFilename(`${active?.id ?? 'quilt'}-continuation.txt`);
                setShowLlmSaver(true);
              }}
            >
              Save LLM response
            </Button>
          </div>
        </details>
      </aside>
      <Dialog
        open={showLlmSaver}
        onOpenChange={setShowLlmSaver}
        title="Save LLM response"
        footer={
          <>
            <Button onClick={() => setShowLlmSaver(false)}>Cancel</Button>
            <Button onClick={saveLlmOutput}>Download .txt</Button>
          </>
        }
      >
        <div className="bridge-fields">
          <TextField
            label="Filename"
            value={llmFilename}
            onChange={(event) => setLlmFilename(event.target.value)}
          />
          <label className="response-label" htmlFor="llm-response">
            LLM response
          </label>
          <textarea
            ref={llmInput}
            id="llm-response"
            rows={10}
            value={llmOutput}
            onChange={(event) => {
              setLlmOutput(event.target.value);
              setLlmError('');
            }}
            aria-invalid={Boolean(llmError)}
            aria-describedby={llmError ? 'llm-error' : undefined}
          />
          {llmError && (
            <p id="llm-error" role="alert">
              {llmError}
            </p>
          )}
        </div>
      </Dialog>
    </main>
  );
}
