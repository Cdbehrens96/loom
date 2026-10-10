import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Badge, Button, Dialog, Panel, TextField } from '@sheol/ui';
import { deserializeDocument, serializeDocument } from './domain/serialization';
import { flushWorkspace, useQuiltStore } from './state/useQuiltStore';
import { GenerationRunner } from './generation/GenerationRunner';
import { randomRecipe } from './generation/randomRecipe';
import { TextQuiltSurface } from './rendering/text/TextQuiltSurface';
import { documentToSvg, documentToText } from './rendering/svg/exportSvg';
import { quiltDocumentToPrompt } from './export/quiltPrompt';
import { documentToTextArtifact, ensureTextFilename, extractTextArtifact } from './export/textArtifact';
import './styles.css';

function download(filename: string, content: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const anchor = window.document.createElement('a');
  anchor.href = url; anchor.download = filename; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const state = useQuiltStore();
  const active = state.document;
  const runner = useRef<GenerationRunner>(null);
  const actionSequence = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const llmInput = useRef<HTMLTextAreaElement>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [showLlmSaver, setShowLlmSaver] = useState(false);
  const [llmOutput, setLlmOutput] = useState('');
  const [llmFilename, setLlmFilename] = useState('quilt-continuation.txt');
  const [llmError, setLlmError] = useState('');
  useEffect(() => { if (showLlmSaver) llmInput.current?.focus(); }, [showLlmSaver]);
  const collection = useMemo(() => [...state.saved, ...state.favorites].flatMap(value => {
    try { const document = JSON.parse(value); return [{ id: document.id as string, title: document.metadata.title as string, value }]; }
    catch { return []; }
  }).filter((entry, index, entries) => entries.findIndex(other => other.id === entry.id) === index), [state.saved, state.favorites]);

  useEffect(() => {
    const instance = new GenerationRunner(() => new Worker(new URL('./generation/generation.worker.ts', import.meta.url), { type: 'module' }),
      result => {
        useQuiltStore.getState().acceptDocument(result.document, result.serialized);
        setBusy(false); setFeedback('New quilt ready.');
      }, message => { setBusy(false); setError(message); setFeedback(''); });
    runner.current = instance;
    window.addEventListener('pagehide', flushWorkspace);
    if (!useQuiltStore.getState().document) { setBusy(true); setFeedback('Generating your first quilt…'); instance.generate(randomRecipe()); }
    return () => { instance.cancel(); runner.current = null; window.removeEventListener('pagehide', flushWorkspace); };
  }, []);

  function generate() {
    actionSequence.current++;
    setError(''); setBusy(true); setFeedback('Generating a new quilt…');
    runner.current?.generate(randomRecipe());
  }
  function cancel() {
    actionSequence.current++;
    runner.current?.cancel(); setBusy(false); setFeedback('Generation cancelled.');
  }
  function restore(serialized: string) {
    actionSequence.current++;
    try {
      const document = deserializeDocument(serialized);
      runner.current?.cancel(); setBusy(false);
      state.acceptDocument(document, JSON.stringify(document)); setError(''); setFeedback('Quilt opened.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not open this quilt.'); }
  }
  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { setError('Choose a Quilt JSON file smaller than 20 MB.'); event.target.value = ''; return; }
    // Import is an explicit interruption, so pending generation cannot overwrite it.
    runner.current?.cancel(); setBusy(false);
    const sequence = ++actionSequence.current;
    try {
      const serialized = await file.text();
      if (sequence === actionSequence.current) restore(serialized);
    } catch { if (sequence === actionSequence.current) setError('This file could not be read. Try another Quilt JSON file.'); }
    event.target.value = '';
  }
  function exportFile(kind: 'text' | 'prompt' | 'json' | 'svg') {
    if (!active) return;
    try {
      if (kind === 'text') download(`${active.id}.txt`, documentToTextArtifact(active), 'text/plain;charset=utf-8');
      if (kind === 'prompt') download(`${active.id}.prompt.txt`, quiltDocumentToPrompt(active), 'text/plain;charset=utf-8');
      if (kind === 'json') download(`${active.id}.json`, serializeDocument(active), 'application/json');
      if (kind === 'svg') download(`${active.id}.svg`, documentToSvg(active), 'image/svg+xml');
      setError(''); setFeedback('Export downloaded.');
    } catch { setError('This export could not be created. Try another format.'); }
  }
  async function copyText() {
    if (!active) return;
    try { await navigator.clipboard.writeText(documentToText(active)); setError(''); setFeedback('Quilt copied.'); }
    catch { setError('Clipboard access is unavailable. Download the text file instead.'); }
  }
  function saveLlmOutput() {
    const artifact = extractTextArtifact(llmOutput);
    if (!artifact.trim()) { setLlmError('Paste a response before saving.'); return; }
    download(ensureTextFilename(llmFilename, 'quilt-continuation.txt'), artifact, 'text/plain;charset=utf-8');
    setShowLlmSaver(false); setFeedback('Continuation downloaded.');
  }

  return <div className="loom-shell">
    <header className="masthead"><div className="brand"><h1>Loom<span aria-hidden="true">↗</span></h1><p>Text, woven into worlds.</p></div><span className="edition">QUILT PROTOCOL / LOCAL GENERATIVE ART</span></header>
    <main className="workspace">
      <section className="artwork-column" aria-label="Quilt artwork">
        <div className="artwork-heading"><span>THE FIELD</span><span>{active ? `${active.text.width} × ${active.text.height} cells` : 'A new world is on its way'}</span></div>
        <div className="artboard" aria-busy={busy}>
          {active ? <TextQuiltSurface document={active} /> : <div className="empty-artwork"><span aria-hidden="true">┌─┬─┐<br/>├─┼─┤<br/>└─┴─┘</span><p>{error ? 'Your next quilt is one press away.' : 'Weaving your first quilt…'}</p></div>}
        </div>
        <div className="artwork-caption"><p>{active?.metadata.subject ?? 'Every press opens a different possibility.'}</p><span>{active?.topology.name ?? 'TEXT-NATIVE'} / {active?.generation.presetId ?? 'LOOM'}</span></div>
      </section>
      <aside className="action-column" aria-label="Quilt actions">
        <Panel className="action-panel">
          <div className="generate-group"><span className="module-label">01 / A NEW WORLD</span><h2>Let the thread wander.</h2><p>A fresh subject, structure, palette and rhythm. Every time.</p><Button tone="orange" size="lg" className="generate-button" onClick={generate} aria-describedby="generation-help">Generate quilt <span aria-hidden="true">↗</span></Button><p id="generation-help" className="help">{busy ? 'Press again to start a different quilt.' : 'All parameters are randomized together.'}</p><Button onClick={cancel} disabled={!busy}>Cancel generation</Button>
            <div className="feedback" role="status" aria-live="polite">{feedback}</div>
            {error && <div className="error-message" role="alert">{error}</div>}
            {state.storageWarning && <p className="storage-warning" role="status">{state.storageWarning}</p>}
          </div>
          <div className="export-group"><span className="module-label">02 / TAKE IT WITH YOU</span><h2>Keep the quilt.</h2><div className="export-grid"><Button disabled={!active} onClick={() => exportFile('text')}>Text .txt</Button><Button disabled={!active} onClick={() => exportFile('svg')}>Artwork .svg</Button><Button disabled={!active} onClick={() => exportFile('json')}>Quilt .json</Button><Button disabled={!active} onClick={() => exportFile('prompt')}>LLM prompt</Button></div><Button disabled={!active} onClick={copyText}>Copy artwork</Button><p className="help">Text keeps the exact character matrix and a generation manifest. JSON keeps the full quilt.</p></div>
          <div className="collection-group"><span className="module-label">03 / YOUR THREADS</span><div className="collection-actions"><Button disabled={!active} onClick={() => { state.saveCurrent(); setFeedback('Quilt added to your saved list.'); }}>Save quilt</Button><Button onClick={() => fileInput.current?.click()}>Open JSON</Button></div><input ref={fileInput} type="file" accept="application/json,.json" aria-label="Open Quilt JSON" hidden onChange={importFile}/>
            {collection.length > 0 && <details className="saved-quilts"><summary>Saved quilts ({collection.length})</summary><div>{collection.map(entry => <Button key={entry.id} onClick={() => restore(entry.value)}>{entry.title}</Button>)}</div></details>}
            <Button onClick={() => { setLlmError(''); setLlmFilename(`${active?.id ?? 'quilt'}-continuation.txt`); setShowLlmSaver(true); }}>Save LLM response</Button>
            {active && <details className="recipe-details"><summary>About this quilt</summary><Badge tone="blue">{active.artDirection.controls.wordlessMode ? 'Wordless' : 'Text & glyphs'}</Badge><p>{active.metadata.patchnote}</p><dl><dt>Seed</dt><dd>{active.seed}</dd><dt>Quality</dt><dd>{active.quality.overall} / 100</dd><dt>Palette</dt><dd>{active.palette.paletteId}</dd></dl><p className="help">The recipe is preserved in exported files.</p></details>}
          </div>
        </Panel>
      </aside>
    </main>
    <footer className="page-footer"><span>Every visible mark is a character cell.</span><span>Made here. Kept here.</span></footer>
    <Dialog open={showLlmSaver} onOpenChange={setShowLlmSaver} title="Save LLM response" description="Paste a continuation returned inline. Markdown fences are removed; spaces in the artwork are preserved." footer={<><Button onClick={() => setShowLlmSaver(false)}>Cancel</Button><Button tone="orange" onClick={saveLlmOutput}>Download .txt</Button></>}>
      <div className="bridge-fields"><TextField label="Filename" value={llmFilename} onChange={event => setLlmFilename(event.target.value)} /><label className="response-label" htmlFor="llm-response">LLM response</label><textarea ref={llmInput} id="llm-response" rows={10} value={llmOutput} onChange={event => { setLlmOutput(event.target.value); setLlmError(''); }} aria-invalid={Boolean(llmError)} aria-describedby={llmError ? 'llm-error' : undefined} />{llmError && <p id="llm-error" role="alert">{llmError}</p>}</div>
    </Dialog>
  </div>;
}
