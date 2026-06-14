/// <reference lib="webworker" />
// Web Worker that runs the real Rua compiler in the browser via Pyodide. It loads the pure-Python
// compiler bundled at build time (public/rua-pkg.json) and exposes compile/diagnose. All heavy work
// happens off the main thread.

const PYODIDE_VERSION = "0.26.4";

const BRIDGE = `
import json, sys
sys.path.insert(0, "/pkg")
from rua.scanner import Scanner
from rua.parser import Parser
from rua.semantic import analyze
from rua.ast_printer import format_ast
from rua.c_transpiler import transpile_to_c
from rua.diagnostics import collect
import arduino_emit

def _diags(src):
    return [{"line": d.line, "column": d.column, "message": d.message, "severity": d.severity}
            for d in collect(src)]

def diagnose(src):
    return json.dumps(_diags(src))

def compile_rua(src, arduino):
    diags = _diags(src)
    if diags:
        return json.dumps({"ok": False, "diagnostics": diags})
    program = Parser(Scanner(src).scan_tokens()).parse()
    rt = {n: s.return_type for n, s in analyze(program).items()}
    out = {"ok": True, "diagnostics": [], "ast": format_ast(program), "c": transpile_to_c(program, rt)}
    if arduino:
        try:
            out["ino"] = arduino_emit.render_arduino_sketch(out["c"])
        except arduino_emit.ArduinoEmitError as e:
            out["ino_error"] = str(e)
    return json.dumps(out)
`;

let pyodide: any = null;

async function boot(pkgUrl: string): Promise<void> {
  const base = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
  const mod = await import(/* @vite-ignore */ `${base}pyodide.mjs`);
  pyodide = await mod.loadPyodide({ indexURL: base });

  const modules: Record<string, string> = await (await fetch(pkgUrl)).json();
  for (const [path, content] of Object.entries(modules)) {
    const full = `/pkg/${path}`;
    pyodide.FS.mkdirTree(full.slice(0, full.lastIndexOf("/")));
    pyodide.FS.writeFile(full, content);
  }
  pyodide.runPython(BRIDGE);
}

function call(fn: "compile_rua" | "diagnose", args: unknown[]): unknown {
  for (let i = 0; i < args.length; i++) pyodide.globals.set(`__arg${i}`, args[i]);
  const argList = args.map((_, i) => `__arg${i}`).join(", ");
  const json = pyodide.runPython(`${fn}(${argList})`);
  return JSON.parse(json);
}

self.onmessage = async (event: MessageEvent) => {
  const { type, id, pkgUrl, src, arduino } = event.data ?? {};
  try {
    if (type === "init") {
      await boot(pkgUrl);
      self.postMessage({ type: "ready" });
      return;
    }
    if (type === "compile") {
      self.postMessage({ type: "result", id, result: call("compile_rua", [src, !!arduino]) });
      return;
    }
    if (type === "diagnose") {
      self.postMessage({ type: "result", id, result: call("diagnose", [src]) });
      return;
    }
  } catch (err) {
    self.postMessage({ type: "error", id, message: err instanceof Error ? err.message : String(err) });
  }
};
