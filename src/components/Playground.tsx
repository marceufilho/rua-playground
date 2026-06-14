import Editor, { type OnMount } from "@monaco-editor/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { examples } from "../generated/examples";
import { RUA_LANGUAGE_ID, ruaLanguage, ruaLanguageConfig } from "../playground/rua-monarch";

type Mode = "compile" | "arduino";
type Diag = { line: number; column: number; message: string; severity: string };
type CompileResult = {
  ok: boolean;
  diagnostics: Diag[];
  ast?: string;
  c?: string;
  ino?: string;
  ino_error?: string;
  __error?: string;
};

const DEFAULT_SOURCE =
  examples.find((e) => e.name === "greeter.rua")?.source ??
  'function main():\n    println("Ola, Rua");\nend\n';

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Playground() {
  const [source, setSource] = useState(DEFAULT_SOURCE);
  const [mode, setMode] = useState<Mode>("compile");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CompileResult | null>(null);
  const [tab, setTab] = useState<"ast" | "c" | "ino">("ast");

  const workerRef = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, (v: unknown) => void>());
  const idRef = useRef(0);
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const monacoRef = useRef<Parameters<OnMount>[1] | null>(null);

  const send = useCallback((type: string, payload: Record<string, unknown>) => {
    return new Promise<any>((resolve) => {
      const id = ++idRef.current;
      pending.current.set(id, resolve);
      workerRef.current?.postMessage({ type, id, ...payload });
    });
  }, []);

  // Boot the Pyodide worker once.
  useEffect(() => {
    const worker = new Worker(new URL("../playground/worker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;
    worker.onmessage = (e: MessageEvent) => {
      const { type, id, result: res, message } = e.data ?? {};
      if (type === "ready") {
        setReady(true);
        return;
      }
      const cb = pending.current.get(id);
      if (cb) {
        pending.current.delete(id);
        cb(type === "error" ? { __error: message } : res);
      }
    };
    worker.postMessage({ type: "init", pkgUrl: `${import.meta.env.BASE_URL}rua-pkg.json` });
    return () => worker.terminate();
  }, []);

  // Load an example from ?example=<name> on first render.
  useEffect(() => {
    const name = new URLSearchParams(location.search).get("example");
    const ex = examples.find((e) => e.name === name || e.label === name);
    if (ex) {
      setSource(ex.source);
      setMode(ex.arduino ? "arduino" : "compile");
    }
  }, []);

  const setMarkers = useCallback((diags: Diag[]) => {
    const monaco = monacoRef.current;
    const editor = editorRef.current;
    if (!monaco || !editor) return;
    const model = editor.getModel();
    if (!model) return;
    monaco.editor.setModelMarkers(
      model,
      "rua",
      diags.map((d) => ({
        startLineNumber: d.line,
        startColumn: d.column,
        endLineNumber: d.line,
        endColumn: model.getLineMaxColumn(Math.min(d.line, model.getLineCount())),
        message: d.message,
        severity: monaco.MarkerSeverity.Error,
      })),
    );
  }, []);

  // Debounced live diagnostics as you type.
  useEffect(() => {
    if (!ready) return;
    const handle = setTimeout(async () => {
      const diags = (await send("diagnose", { src: source })) as Diag[] | { __error: string };
      if (Array.isArray(diags)) setMarkers(diags);
    }, 300);
    return () => clearTimeout(handle);
  }, [source, ready, send, setMarkers]);

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    if (!monaco.languages.getLanguages().some((l) => l.id === RUA_LANGUAGE_ID)) {
      monaco.languages.register({ id: RUA_LANGUAGE_ID, extensions: [".rua"] });
      monaco.languages.setMonarchTokensProvider(RUA_LANGUAGE_ID, ruaLanguage as never);
      monaco.languages.setLanguageConfiguration(RUA_LANGUAGE_ID, ruaLanguageConfig as never);
    }
  };

  const compile = useCallback(async () => {
    if (!ready) return;
    setBusy(true);
    const res = (await send("compile", { src: source, arduino: mode === "arduino" })) as CompileResult;
    setResult(res);
    if (res.diagnostics?.length) setMarkers(res.diagnostics);
    else setMarkers([]);
    setTab(mode === "arduino" && res.ino ? "ino" : "ast");
    setBusy(false);
  }, [ready, send, source, mode, setMarkers]);

  const outputText =
    tab === "ast" ? result?.ast : tab === "c" ? result?.c : result?.ino ?? result?.ino_error;
  const downloadName =
    tab === "ast" ? "program.ast.txt" : tab === "c" ? "program.c" : "program_arduino.ino";

  return (
    <div className="pg">
      <div className="pg-toolbar">
        <select
          aria-label="Exemplo"
          onChange={(e) => {
            const ex = examples.find((x) => x.name === e.target.value);
            if (ex) {
              setSource(ex.source);
              setMode(ex.arduino ? "arduino" : "compile");
            }
          }}
          defaultValue=""
        >
          <option value="" disabled>
            Exemplos…
          </option>
          {examples.map((e) => (
            <option key={e.name} value={e.name}>
              {e.label}
              {e.arduino ? " (arduino)" : ""}
            </option>
          ))}
        </select>

        <div className="pg-modes" role="radiogroup" aria-label="Modo">
          <label>
            <input type="radio" checked={mode === "compile"} onChange={() => setMode("compile")} /> Compilar
          </label>
          <label>
            <input type="radio" checked={mode === "arduino"} onChange={() => setMode("arduino")} /> Arduino
          </label>
        </div>

        <button className="pg-run" onClick={compile} disabled={!ready || busy}>
          {ready ? (busy ? "Compilando…" : "Compilar ▶") : "Carregando runtime…"}
        </button>
      </div>

      <div className="pg-cols">
        <div className="pg-editor">
          <Editor
            height="100%"
            language={RUA_LANGUAGE_ID}
            theme="vs-dark"
            value={source}
            onChange={(v) => setSource(v ?? "")}
            onMount={handleMount}
            options={{ minimap: { enabled: false }, fontSize: 14, scrollBeyondLastLine: false }}
          />
        </div>

        <div className="pg-output">
          <div className="pg-tabs">
            <button className={tab === "ast" ? "on" : ""} onClick={() => setTab("ast")}>
              AST
            </button>
            <button className={tab === "c" ? "on" : ""} onClick={() => setTab("c")}>
              C
            </button>
            {mode === "arduino" && (
              <button className={tab === "ino" ? "on" : ""} onClick={() => setTab("ino")}>
                .ino
              </button>
            )}
            <span className="pg-spacer" />
            {outputText && tab !== "ino" && (
              <button onClick={() => download(downloadName, outputText)}>Baixar</button>
            )}
            {tab === "ino" && result?.ino && (
              <button onClick={() => download(downloadName, result.ino!)}>Baixar .ino</button>
            )}
          </div>

          {result?.__error && <pre className="pg-pre err">Erro interno: {result.__error}</pre>}
          {result && !result.ok && (
            <pre className="pg-pre err">
              {result.diagnostics.map((d) => `${d.line}:${d.column}  ${d.message}`).join("\n")}
            </pre>
          )}
          {result?.ok && tab === "ino" && result.ino_error && (
            <pre className="pg-pre err">{result.ino_error}</pre>
          )}
          {result?.ok && outputText && <pre className="pg-pre">{outputText}</pre>}
          {!result && <pre className="pg-pre muted">Escreva Rua e clique em Compilar.</pre>}
        </div>
      </div>
    </div>
  );
}
