import { useMemo, useRef, useState } from 'react';
import { AI_PROMPT, AI_PROMPT_FILENAME } from '../../utils/aiPrompt.js';
import { parseDrawingJson } from '../../utils/importDiagram.js';
import { parseMermaid } from '../../utils/mermaid.js';
import Icon from '../common/Icon.jsx';
import Modal from '../common/Modal.jsx';

const TABS = [
  { id: 'json', label: 'JSON' },
  { id: 'mermaid', label: 'Mermaid' },
  { id: 'image', label: 'From an image' },
];

const PLACEHOLDER = {
  json: '{ "name": "…", "nodes": [ … ], "edges": [ … ] }',
  mermaid: 'flowchart LR\n  A([Start]) --> B[Do something]\n  B --> C{Done?}\n  C -->|Yes| D([End])\n  C -->|No| B',
};

const ACCEPT = {
  json: '.json,application/json,text/plain',
  mermaid: '.mmd,.mermaid,.md,.markdown,.txt,text/plain',
};

/** Creates a new drawing from a FlowSketch JSON file, AI-written JSON or a Mermaid flowchart. */
export default function ImportDialog({ busy, error, onImport, onCancel }) {
  const [tab, setTab] = useState('json');
  const [texts, setTexts] = useState({ json: '', mermaid: '' });
  const [fileNames, setFileNames] = useState({ json: '', mermaid: '' });
  const [name, setName] = useState(null); // null: use the name from the source
  const [fileError, setFileError] = useState(null);
  const fileInput = useRef(null);

  const text = texts[tab] ?? '';
  const parsed = useMemo(() => {
    if (tab === 'image' || !text.trim()) return null;
    try {
      const fallbackName = fileNames[tab]?.replace(/\.[^.]+$/, '') || undefined;
      return { diagram: tab === 'json' ? withName(parseDrawingJson(text), fallbackName) : parseMermaid(text, { name: fallbackName }) };
    } catch (e) {
      return { error: e.message };
    }
  }, [tab, text, fileNames]);

  const diagram = parsed?.diagram;
  const finalName = (name ?? diagram?.name ?? '').trim();

  const setText = (value) => setTexts((t) => ({ ...t, [tab]: value }));

  const readFile = async (file) => {
    if (!file) return;
    setFileError(null);
    if (file.size > 5_000_000) {
      setFileError(`${file.name} is too large (at most 5 MB).`);
      return;
    }
    const content = await file.text();
    setFileNames((f) => ({ ...f, [tab]: file.name }));
    setName(null);
    setText(content);
  };

  const submit = (e) => {
    e.preventDefault();
    if (diagram && finalName) onImport({ ...diagram, name: finalName });
  };

  return (
    <Modal title="Import drawing" onClose={onCancel} width="max-w-2xl">
      <div role="tablist" aria-label="Import from" className="mb-4 flex gap-1 rounded-lg bg-surface-2 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${tab === t.id ? 'bg-surface text-ink shadow-panel' : 'text-muted hover:text-ink'}`}
            onClick={() => {
              setTab(t.id);
              setName(null);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'image' ? (
        <ImageToJson onHaveJson={() => setTab('json')} />
      ) : (
        <form onSubmit={submit}>
          <p className="mb-3">
            {tab === 'json'
              ? 'A file exported from FlowSketch (Export → JSON), or JSON written by an AI from the “From an image” prompt.'
              : 'A Mermaid flowchart (flowchart or graph). Shapes become Start, Step, Decision and End; the layout is automatic.'}
          </p>
          <div className="mb-2 flex items-center gap-2">
            <button type="button" className="btn" onClick={() => fileInput.current?.click()}>
              <Icon name="upload" /> Choose file
            </button>
            <span className="min-w-0 truncate text-xs">{fileNames[tab] || 'or paste below'}</span>
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPT[tab]}
              className="hidden"
              onChange={(e) => {
                readFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
          <textarea
            className="textarea h-48 font-mono text-xs"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setFileNames((f) => ({ ...f, [tab]: '' }));
            }}
            placeholder={PLACEHOLDER[tab]}
            spellCheck={false}
            aria-label={tab === 'json' ? 'JSON' : 'Mermaid flowchart'}
          />

          {fileError ? <Message tone="danger" icon="alert">{fileError}</Message> : null}
          {parsed?.error ? <Message tone="danger" icon="alert">{parsed.error}</Message> : null}
          {diagram ? (
            <div className="mt-3 rounded-lg border border-line px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="shrink-0 text-xs font-medium">Name</span>
                  <input className="input h-8" value={name ?? diagram.name} maxLength={200} onChange={(e) => setName(e.target.value)} />
                </label>
                <span className="text-xs">
                  <Icon name="check" size={14} className="mr-1 inline text-success" />
                  {diagram.nodes.length} {diagram.nodes.length === 1 ? 'node' : 'nodes'}, {diagram.edges.length}{' '}
                  {diagram.edges.length === 1 ? 'connection' : 'connections'}
                  {diagram.laidOut ? ' · automatic layout' : ''}
                </span>
              </div>
              {diagram.warnings.length ? (
                <details className="mt-2 text-xs text-warning">
                  <summary className="cursor-pointer">
                    {diagram.warnings.length} {diagram.warnings.length === 1 ? 'thing was' : 'things were'} adjusted
                  </summary>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {diagram.warnings.slice(0, 50).map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </div>
          ) : null}
          {error ? <Message tone="danger" icon="alert">{error}</Message> : null}

          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="btn" onClick={onCancel} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy || !diagram || !finalName}>
              {busy ? 'Importing…' : 'Import as new drawing'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function withName(diagram, fallback) {
  return diagram.name === 'Imported drawing' && fallback ? { ...diagram, name: fallback } : diagram;
}

function Message({ tone, icon, children }) {
  const colors = tone === 'danger' ? 'border-danger/30 bg-danger-soft text-danger' : 'border-line bg-surface-2 text-ink';
  return (
    <div role="alert" className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${colors}`}>
      <Icon name={icon} className="mt-0.5 shrink-0" /> <span className="min-w-0 break-words">{children}</span>
    </div>
  );
}

/** Explains the image → AI → JSON route and hands out the prompt. */
function ImageToJson({ onHaveJson }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(AI_PROMPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the prompt is visible below for manual copying.
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([AI_PROMPT], { type: 'text/markdown' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: AI_PROMPT_FILENAME });
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div>
      <ol className="list-decimal space-y-1.5 pl-5">
        <li>Copy the prompt below (or download it as a Markdown file).</li>
        <li>
          Open an AI assistant that can read images (ChatGPT, Claude, Gemini, …), paste the prompt and attach a photo,
          screenshot or scan of your diagram.
        </li>
        <li>Copy the JSON it answers with and import it on the JSON tab.</li>
      </ol>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={copy}>
          <Icon name={copied ? 'check' : 'copy'} /> {copied ? 'Copied' : 'Copy prompt'}
        </button>
        <button type="button" className="btn" onClick={download}>
          <Icon name="download" /> Download .md
        </button>
        <button type="button" className="btn btn-ghost ml-auto" onClick={onHaveJson}>
          I have the JSON →
        </button>
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer text-xs">Show prompt</summary>
        <pre className="mt-2 max-h-64 overflow-auto rounded-lg border border-line bg-surface-2 p-3 text-xs whitespace-pre-wrap text-ink">
          {AI_PROMPT}
        </pre>
      </details>
      <p className="mt-4 text-xs">
        The image goes to the AI service you choose, not to FlowSketch. Check the result in the editor: AI can misread
        handwriting.
      </p>
    </div>
  );
}
