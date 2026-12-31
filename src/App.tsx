import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Button, Dialog, TextField } from '@sheol/ui';
import { Section, Slider } from './controls';
import { DEFAULT_LOOK, LOOK_RANGES, randomLook, type Look, type RandomKey } from './domain/look';
import { flushWorkspace, poolOutdated, useQuiltStore } from './state/useQuiltStore';
import { GenerationRunner, type PanelCheckpoint } from './generation/GenerationRunner';
import type { QuiltDocument } from './domain/types';
import {
  isPrintStyle,
  localStyleDeck,
  printStyles,
  type LocalStyle,
  type PrintStyle,
} from './domain/printStyle';
import { customResolution, quiltSize, RESOLUTION } from './domain/format';
import { DEFAULT_CHARACTERS, parseCharacters, upgradePool, usedCharacters, type SymbolChoice } from './domain/characters';
import { randomRecipe } from './generation/randomRecipe';
import { randomSeed, SeededRandom } from './utils/seededRandom';
import { TextQuiltSurface } from './rendering/text/TextQuiltSurface';
import { documentToSvg, documentToText } from './rendering/svg/exportSvg';
import { documentToPng } from './export/png';
import { quiltDocumentToPrompt } from './export/quiltPrompt';
import { ensureTextFilename, extractTextArtifact } from './export/textArtifact';

import {
  drawingModels,
  estimate,
  isMultiPanel,
  panelSize,
  type DrawingMode,
  type PanelCount,
} from './domain/drawing';

const resolutionOf = (document?: QuiltDocument) =>
  (document && customResolution(document)) ?? RESOLUTION.default;

/** The symbol controls for a quilt. Quilts from before the pool existed start from the defaults. */
function symbolsOf(document?: QuiltDocument): SymbolChoice & { characters: string } {
  const { characters, symbolCount, symbolSeed, inkDensity } = document?.generationManifest ?? {};
  const density =
    typeof inkDensity === 'number' && inkDensity >= 0 && inkDensity < 100 ? { inkDensity } : undefined;
  const pool = typeof characters === 'string' ? parseCharacters(characters).characters : '';
  if (!pool) return { characters: DEFAULT_CHARACTERS, ...density };
  return {
    characters: pool,
    symbolCount: Number.isInteger(symbolCount) ? symbolCount : undefined,
    symbolSeed: typeof symbolSeed === 'string' ? symbolSeed : undefined,
    ...density,
  };
}

function localStyleOf(document?: QuiltDocument): LocalStyle | undefined {
  const manifest = document?.generationManifest;
  const style = manifest?.model ? undefined : manifest?.localStyle;
  return style === 'Original' || isPrintStyle(style) ? style : undefined;
}

/** Fresh settings for a new quilt, leaving alone any that are switched off. */
function randomSettings(seed: string, symbols: SymbolChoice & { characters: string }) {
  const { look, randomized } = useQuiltStore.getState();
  const random = new SeededRandom(seed + '|settings');
  const pool = [...symbols.characters].length;
  const count = Math.round(pool ** random.range(0.3, 1));
  const density = Math.round(100 - 70 * random.next() ** 2);
  return {
    look: randomLook(look, randomized, random),
    symbols: {
      ...symbols,
      symbolSeed: undefined,
      ...(randomized.symbolCount && { symbolCount: count < pool ? count : undefined }),
      ...(randomized.inkDensity && { inkDensity: density }),
    },
  };
}

function download(filename: string, content: string | Blob, mime?: string): void {
  const url = URL.createObjectURL(
    typeof content === 'string' ? new Blob([content], { type: mime }) : content,
  );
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
  const [prompts, setPrompts] = useState(['', '', '', '']);
  const [count, setCount] = useState<PanelCount>(1);
  const [combine, setCombine] = useState(false);
  const unified = count > 1 && combine;
  const [pendingPanels, setPendingPanels] = useState<PanelCheckpoint>();
  const reusable = pendingPanels?.document ?? active;
  const panelModel = reusable?.generationManifest?.model;
  const currentPrompts = panelModel?.prompts;
  const canReuse =
    Array.isArray(currentPrompts) &&
    isMultiPanel(currentPrompts.length) &&
    currentPrompts.every((p) => typeof p === 'string' && p.trim() && p.length <= 240) &&
    !panelModel?.unified &&
    reusable?.text.width === panelSize(1).width &&
    reusable.text.height === panelSize(1).height;
  const [reference, setReference] = useState('');
  const [mode, setMode] = useState<DrawingMode>('motifs');
  const subjects = prompts.slice(0, count).map((p) => p.trim());
  const ready = subjects.every(Boolean);
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState('');
  const [openai, setOpenai] = useState(false);
  const [style, setStyle] = useState<PrintStyle>();
  const [localStyle, setLocalStyle] = useState(() => localStyleOf(active));
  const deck = useRef<PrintStyle[]>([]);
  const [resolution, setResolution] = useState(() => resolutionOf(active));
  const [symbols, setSymbols] = useState(() => {
    const symbols = symbolsOf(active);
    return poolOutdated ? { ...symbols, characters: upgradePool(symbols.characters) } : symbols;
  });
  const [rejected, setRejected] = useState<string[]>([]);
  const redrawTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const redrawing = useRef(false);
  /** Appears together with the quilt it was made for. */
  const nextLook = useRef<Look>(undefined);
  const layered = openai && mode !== 'direct';
  const calls = count * (layered ? 2 : 1) + Number(unified);
  const selected = drawingModels.find((m) => m.id === model);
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
          const available = drawingModels.map((m) => m.id).filter((id) => data.models.includes(id));
          setModels(available);
          setModel(available[0] ?? '');
        }
      })
      .catch(() => {
        /* Static builds work offline. */
      });
    return () => controller.abort();
  }, []);
  const [busy, setBusy] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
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

  const source = collection.find((entry) => entry.id === reference);

  useEffect(() => {
    const instance = new GenerationRunner(
      () => new Worker(new URL('./generation/generation.worker.ts', import.meta.url), { type: 'module' }),
      (result) => {
        if (nextLook.current) useQuiltStore.getState().setLook(nextLook.current);
        nextLook.current = undefined;
        useQuiltStore.getState().acceptDocument(result.document, result.serialized);
        // Redrawing the current quilt must not discard finished paid panels.
        if (!redrawing.current) setPendingPanels(undefined);
        // The controls already hold what a redraw asked for, and may have moved on.
        if (!redrawing.current && !redrawTimer.current) {
          setResolution(resolutionOf(result.document));
          setSymbols(symbolsOf(result.document));
          setLocalStyle(localStyleOf(result.document));
          setRejected([]);
        }
        setBusy(false);
        setError('');
        const recovered = result.document.generationManifest?.model?.recoveredPanels;
        setFeedback(
          Array.isArray(recovered) && recovered.length && recovered.every(Number.isInteger)
            ? 'Layout recovered locally · ' +
                (recovered.length === 1 ? 'panel ' : 'panels ') +
                recovered.join(', ')
            : '',
        );
      },
      (message) => {
        nextLook.current = undefined;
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
      const recipe = randomRecipe();
      const fresh = randomSettings(recipe.seed, symbolsOf());
      nextLook.current = fresh.look;
      instance.generate({ recipe: { ...recipe, ...fresh.symbols }, style: 'Original' });
    }
    return () => {
      stopRedraw();
      instance.cancel();
      runner.current = null;
      window.removeEventListener('pagehide', flushWorkspace);
    };
  }, []);

  // Local quilts are reproducible, so their recipe can be drawn again on another grid.
  const manifest = active?.generationManifest;
  const redrawSource = collection.find((entry) => entry.id === manifest?.referenceId)?.value;
  const canRedraw = !!localStyleOf(active) && (!manifest?.referenceId || !!redrawSource);

  function stopRedraw() {
    clearTimeout(redrawTimer.current);
    redrawTimer.current = undefined;
    redrawing.current = false;
    nextLook.current = undefined;
  }
  function changeResolution(value: number) {
    setResolution(value);
    redraw({ resolution: value }, 100);
  }
  function changeCharacters(input: string) {
    const parsed = parseCharacters(input);
    setRejected(parsed.rejected);
    const next = { ...symbols, characters: parsed.characters };
    setSymbols(next);
    // Leave the artwork alone while the field is briefly empty.
    if (parsed.characters) redraw(next, 250);
    else clearTimeout(redrawTimer.current);
  }
  function resetCharacters() {
    setRejected([]);
    const next = {
      ...symbols,
      characters: DEFAULT_CHARACTERS,
      symbolCount: undefined,
      symbolSeed: undefined,
    };
    setSymbols(next);
    redraw(next, 0);
  }
  function changeSymbolCount(value: number) {
    const next = { ...symbols, symbolCount: value < poolSize ? value : undefined };
    setSymbols(next);
    redraw(next, 100);
  }
  function changeDensity(value: number) {
    const next = { ...symbols, inkDensity: value < 100 ? value : undefined };
    setSymbols(next);
    redraw(next, 100);
  }
  function randomizeSymbols() {
    const next = { ...symbols, symbolSeed: randomSeed() };
    setSymbols(next);
    redraw(next, 0);
  }
  function changeStyle(value: string) {
    if (value !== 'Original' && !isPrintStyle(value)) return;
    setLocalStyle(value);
    redraw({ style: value }, 0);
  }
  // Start from what the controls show, since an earlier redraw may still be running.
  function redraw(
    change: SymbolChoice & { resolution?: number; style?: LocalStyle },
    delay: number,
  ) {
    if (!active || !canRedraw || !localStyle) return;
    const { style, ...options } = { resolution, ...symbols, style: localStyle, ...change };
    clearTimeout(redrawTimer.current);
    redrawTimer.current = setTimeout(() => {
      redrawTimer.current = undefined;
      redrawing.current = true;
      actionSequence.current++;
      setError('');
      setFeedback('');
      runner.current?.generate({
        recipe: { ...randomRecipe(active.seed), ...options },
        reference: redrawSource,
        style,
      });
    }, delay);
  }
  const poolSize = [...symbols.characters].length;
  const symbolCount = Math.min(symbols.symbolCount ?? poolSize, poolSize);
  const defaultSymbols =
    symbols.characters === DEFAULT_CHARACTERS && symbolCount === poolSize && !symbols.symbolSeed;

  function generate(reuse = false) {
    if (openai && (busy || (reuse ? !canReuse : !ready))) return;
    stopRedraw();
    actionSequence.current++;
    setError('');
    setBusy(true);
    setFeedback(
      reuse
        ? 'Unifying scene…'
        : openai
          ? count === 1
            ? 'Drawing…'
            : `Drawing ${count} panels…`
          : 'Generating…',
    );
    const recipe = randomRecipe();
    const fresh = randomSettings(recipe.seed, symbols);
    nextLook.current = fresh.look;
    // Every new quilt changes composition, including after one was picked by hand.
    if (!openai && !deck.current.length) deck.current = localStyleDeck(recipe.seed, localStyle);
    if (!openai && deck.current[0] === localStyle && deck.current.length > 1)
      deck.current.push(deck.current.shift()!);
    if (!openai && deck.current[0] === localStyle) deck.current = localStyleDeck(recipe.seed, localStyle);
    const retryStyle =
      reuse && pendingPanels && isPrintStyle(panelModel?.style) ? panelModel.style : undefined;
    runner.current?.generate(
      openai
        ? {
            openai: true,
            model,
            mode,
            style: layered || unified || reuse ? (style ?? retryStyle) : undefined,
            prompts: reuse && canReuse ? currentPrompts : subjects,
            unified: reuse || unified,
            currentPanels: reuse ? reusable?.text.lines : undefined,
            seed: recipe.seed,
            wordless: !!recipe.controls?.wordlessMode,
          }
        : { recipe: { ...recipe, resolution, ...fresh.symbols }, reference: source?.value, style: deck.current.shift()! },
      setFeedback,
      setPendingPanels,
    );
  }
  function cancel() {
    stopRedraw();
    actionSequence.current++;
    runner.current?.cancel();
    setBusy(false);
    setFeedback('Cancelled.');
  }
  function restore(serialized: string) {
    stopRedraw();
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
    stopRedraw();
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
  async function exportFile(kind: 'text' | 'prompt' | 'json' | 'svg' | 'png') {
    if (!active) return;
    try {
      if (kind === 'png') {
        setExportingPng(true);
        download(`${active.id}.png`, await documentToPng(active, state.inverted, state.look));
      }
      if (kind === 'text') download(`${active.id}.txt`, documentToText(active), 'text/plain;charset=utf-8');
      if (kind === 'prompt')
        download(`${active.id}.prompt.txt`, quiltDocumentToPrompt(active), 'text/plain;charset=utf-8');
      if (kind === 'json') download(`${active.id}.json`, state.serialized, 'application/json');
      if (kind === 'svg')
        download(`${active.id}.svg`, documentToSvg(active, state.inverted, state.look), 'image/svg+xml');
      setError('');
      setFeedback('Downloaded.');
    } catch {
      setFeedback('');
      setError('Export failed.');
    } finally {
      if (kind === 'png') setExportingPng(false);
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
  function randomToggle(key: RandomKey) {
    return {
      checked: state.randomized[key],
      onChange: (checked: boolean) => state.setRandomized({ [key]: checked }),
    };
  }
  function look(key: keyof Look, unit = '') {
    const value = state.look[key];
    return {
      ...LOOK_RANGES[key],
      value,
      random: randomToggle(key),
      display: (unit === 'x' ? value.toFixed(2) : value) + unit,
      onChange: (next: number) => state.setLook({ [key]: next }),
    };
  }
  function resetLook(...keys: (keyof Look)[]) {
    state.setLook(Object.fromEntries(keys.map((key) => [key, DEFAULT_LOOK[key]])));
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
        {active && <TextQuiltSurface document={active} inverted={state.inverted} look={state.look} />}
      </section>
      <aside className="actions" aria-label="Quilt actions">
        <header>
          <h1>Loom</h1>
          {active && (
            <span>
              {active.generationManifest?.localStyle && active.generationManifest.localStyle + ' · '}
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
          <div className="primary">
            <Button type="submit" size="lg" disabled={openai && (busy || !ready)}>
              <strong>Generate quilt</strong>
              <span aria-hidden="true">↗</span>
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
          {!openai && (
            <>
              <p className="sh-help">Checked sliders change with each new quilt.</p>
              <Section id="layout" title="Layout">
                {collection.length > 0 && (
                  <div className="sh-field">
                    <label className="sh-label" htmlFor="reference">
                      Reference
                    </label>
                    <select
                      className="sh-select"
                      id="reference"
                      disabled={busy}
                      value={source?.id ?? ''}
                      onChange={(e) => setReference(e.target.value)}
                    >
                      <option value="">None</option>
                      {collection.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.id.slice(-5)} · {entry.title.slice(0, 60)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="sh-field">
                  <label className="sh-label" htmlFor="local-composition">
                    Composition
                  </label>
                  <select
                    id="local-composition"
                    className="sh-select"
                    value={localStyle ?? ''}
                    disabled={busy || !canRedraw}
                    onChange={({ target }) => changeStyle(target.value)}
                  >
                    {!localStyle && <option value="">—</option>}
                    <option>Original</option>
                    {printStyles.map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                </div>
                <Slider
                  id="resolution"
                  label="Resolution"
                  {...RESOLUTION}
                  value={resolution}
                  display={`${resolution} × ${quiltSize(resolution).canvasHeight}`}
                  disabled={busy}
                  onChange={changeResolution}
                />
              </Section>
              <Section id="symbols" title="Symbols">
                <div className="sh-field">
                  <div className="range-label">
                    <label className="sh-label" htmlFor="characters">
                      Characters
                    </label>
                    <output htmlFor="characters">{poolSize}</output>
                  </div>
                  <textarea
                    id="characters"
                    className="characters"
                    rows={6}
                    value={symbols.characters}
                    disabled={busy}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoComplete="off"
                    autoCorrect="off"
                    aria-invalid={rejected.length > 0}
                    aria-describedby="characters-help"
                    onChange={({ target }) => changeCharacters(target.value)}
                    onBlur={() => {
                      if (!symbols.characters) resetCharacters();
                    }}
                  />
                  <div className="characters-foot">
                    <span id="characters-help" className="sh-help" role="status">
                      {rejected.length > 0
                        ? `Not supported: ${rejected.join(' ')}`
                        : active && !canRedraw
                          ? 'Changes apply to the next quilt.'
                          : 'Type to add. Delete to remove.'}
                    </span>
                    {!defaultSymbols && (
                      <Button type="button" size="sm" disabled={busy} onClick={resetCharacters}>
                        Reset characters
                      </Button>
                    )}
                  </div>
                </div>
                <Slider
                  id="symbol-count"
                  label="Number of symbols"
                  min={1}
                  max={Math.max(1, poolSize)}
                  value={Math.max(1, symbolCount)}
                  display={`${symbolCount} / ${poolSize}`}
                  disabled={busy || poolSize < 2}
                  random={randomToggle('symbolCount')}
                  onChange={changeSymbolCount}
                />
                <Slider
                  id="density"
                  label="Density"
                  min={0}
                  max={100}
                  value={symbols.inkDensity ?? 100}
                  display={`${symbols.inkDensity ?? 100}%`}
                  disabled={busy}
                  random={randomToggle('inkDensity')}
                  onChange={changeDensity}
                />
                {active && canRedraw && symbolCount < poolSize && (
                  <span className="sh-help in-use">In use: {usedCharacters(active.text.lines)}</span>
                )}
                <Button
                  type="button"
                  className="randomize"
                  disabled={busy || !canRedraw || !poolSize}
                  onClick={randomizeSymbols}
                >
                  Randomize symbols
                </Button>
              </Section>
            </>
          )}
          {openai && selected && (
            <Section id="prompt" title="Prompt" initial>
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
                  {drawingModels
                    .filter((m) => models.includes(m.id))
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} · {m.input / drawingModels[0].input}×
                      </option>
                    ))}
                </select>
              </div>
              <div className="sh-field">
                <label className="sh-label" htmlFor="method">
                  Method
                </label>
                <select
                  className="sh-select"
                  id="method"
                  value={mode}
                  disabled={busy}
                  onChange={(e) => setMode(e.target.value as DrawingMode)}
                >
                  <option value="motifs">Details first · 2 passes</option>
                  <option value="layers">Layered · 2 passes</option>
                  <option value="direct">Direct · 1 pass</option>
                </select>
              </div>
              <div className="pair">
                <div className="sh-field">
                  <label className="sh-label" htmlFor="panels">
                    Panels
                  </label>
                  <select
                    className="sh-select"
                    id="panels"
                    value={count}
                    disabled={busy}
                    onChange={(e) => setCount(Number(e.target.value) as PanelCount)}
                  >
                    <option value="1">1</option>
                    <option value="2">2 · side by side</option>
                    <option value="3">3 · triptych</option>
                    <option value="4">4 · grid</option>
                  </select>
                </div>
                {(layered || unified) && (
                  <div className="sh-field">
                    <label className="sh-label" htmlFor="composition">
                      Composition
                    </label>
                    <select
                      id="composition"
                      className="sh-select"
                      value={style ?? ''}
                      disabled={busy}
                      onChange={({ target }) =>
                        setStyle(isPrintStyle(target.value) ? target.value : undefined)
                      }
                    >
                      <option value="">Varied</option>
                      {printStyles.map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              {count > 1 && (
                <label className="scene-option">
                  <input
                    type="checkbox"
                    className="sh-switch"
                    checked={combine}
                    disabled={busy}
                    onChange={(e) => setCombine(e.target.checked)}
                  />
                  Unified scene · +1 call
                </label>
              )}
              {subjects.map((_, i) => (
                <TextField
                  key={i}
                  label={
                    count === 1
                      ? 'Prompt'
                      : unified
                        ? `Prompt ${i + 1}`
                        : count === 3
                          ? ['Left', 'Center', 'Right'][i]
                          : count === 2
                            ? ['Left', 'Right'][i]
                            : ['Top left', 'Top right', 'Bottom left', 'Bottom right'][i]
                  }
                  name={'prompt' + i}
                  required
                  maxLength={240}
                  disabled={busy}
                  value={prompts[i]}
                  onChange={(e) => setPrompts(prompts.map((p, j) => (j === i ? e.target.value : p)))}
                />
              ))}
              <div className="cost" aria-live="polite">
                <span>
                  {calls} {calls === 1 ? 'call' : 'calls'}
                </span>
                <span>Est. {estimate(selected, mode, count, unified)} / quilt</span>
              </div>
            </Section>
          )}
          {pendingPanels && !busy && (
            <Button type="button" size="sm" onClick={() => restore(pendingPanels.serialized)}>
              Open panels
            </Button>
          )}
          {openai && selected && canReuse && !busy && (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => generate(true)}
              title="Send the completed panels and their original prompts to the selected model"
            >
              {pendingPanels ? 'Retry scene' : 'Unify current panels'} · 1 call · ~
              {estimate(selected, mode, 0, true)}
            </Button>
          )}
        </form>
        <Section id="appearance" title="Character style">
          <Slider id="scale" label="Scale" {...look('scale', 'x')} />
          <Slider id="width" label="Width" {...look('width', 'x')} />
          <Slider id="height" label="Height" {...look('height', 'x')} />
          <Slider id="weight" label="Weight" {...look('weight')} />
          <div className="pair">
            <Button aria-pressed={state.inverted} onClick={state.invert}>
              Invert <span aria-hidden="true">{state.inverted ? '◑' : '◐'}</span>
            </Button>
            <Button onClick={() => resetLook('scale', 'width', 'height', 'weight')}>Reset style</Button>
          </div>
        </Section>
        <Section id="noise" title="Noise">
          <Slider id="noise-strength" label="Noise strength" {...look('noiseStrength', '%')} />
          <Slider id="noise-scale" label="Noise scale" {...look('noiseScale', '%')} disabled={!state.look.noiseStrength} />
          <Button onClick={() => resetLook('noiseStrength', 'noiseScale')}>Reset noise</Button>
        </Section>
        <Section id="export" title="Export">
          <div className="pair">
            <Button disabled={!active || exportingPng} onClick={() => exportFile('png')}>
              PNG
            </Button>
            <Button disabled={!active} onClick={() => exportFile('svg')}>
              SVG
            </Button>
            <Button disabled={!active} onClick={() => exportFile('text')}>
              TXT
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
          <Button disabled={!active} onClick={copyText}>
            Copy text
          </Button>
        </Section>
        {collection.length > 0 && (
          <Section id="saved" title={`Saved quilts (${collection.length})`}>
            <div className="saved">
              {collection.map((entry) => (
                <Button key={entry.id} onClick={() => restore(entry.value)}>
                  {entry.title}
                </Button>
              ))}
            </div>
          </Section>
        )}
        <Section id="llm" title="LLM tools">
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
        </Section>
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
