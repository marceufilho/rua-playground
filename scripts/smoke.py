#!/usr/bin/env python3
"""Smoke test: every example must compile through the *bundled* compiler the playground ships.

Loads public/rua-pkg.json (produced by sync-compiler.mjs) into a temp dir and runs the same bridge
as the browser worker over every compiler example. Catches both compiler regressions and sync bugs.
Run: `node scripts/sync-compiler.mjs && python scripts/smoke.py`.
"""

import json
import os
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARDUINO = {"counter.rua", "tamagotchi.rua"}  # have nullary setup()/loop(); pet.rua is compile-only


def load_bundle_onto_path() -> None:
    bundle = os.path.join(ROOT, "public", "rua-pkg.json")
    if not os.path.exists(bundle):
        sys.exit("smoke: public/rua-pkg.json missing — run `node scripts/sync-compiler.mjs` first.")
    modules = json.load(open(bundle, encoding="utf-8"))
    tmp = tempfile.mkdtemp(prefix="rua-bundle-")
    for path, content in modules.items():
        full = os.path.join(tmp, path)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "w", encoding="utf-8") as handle:
            handle.write(content)
    sys.path.insert(0, tmp)


def find_examples_dir() -> str:
    for candidate in (os.path.join(ROOT, "compiler"), os.path.join(ROOT, "..", "Rua")):
        examples = os.path.join(candidate, "examples")
        if os.path.isdir(examples):
            return examples
    sys.exit("smoke: examples dir not found (expected ./compiler or ../Rua).")


def main() -> int:
    load_bundle_onto_path()
    from rua.ast_printer import format_ast
    from rua.c_transpiler import transpile_to_c
    from rua.diagnostics import collect
    from rua.parser import Parser
    from rua.scanner import Scanner
    from rua.semantic import analyze
    import arduino_emit

    def compile_rua(src: str, arduino: bool) -> dict:
        diags = collect(src)
        if diags:
            return {"ok": False, "diagnostics": [d.message for d in diags]}
        program = Parser(Scanner(src).scan_tokens()).parse()
        rt = {n: s.return_type for n, s in analyze(program).items()}
        out = {"ok": True, "ast": format_ast(program), "c": transpile_to_c(program, rt)}
        if arduino:
            out["ino"] = arduino_emit.render_arduino_sketch(out["c"])
        return out

    examples_dir = find_examples_dir()
    failures = 0
    for name in sorted(os.listdir(examples_dir)):
        if not name.endswith(".rua"):
            continue
        src = open(os.path.join(examples_dir, name), encoding="utf-8").read()
        is_arduino = name in ARDUINO
        try:
            res = compile_rua(src, is_arduino)
        except Exception as exc:  # noqa: BLE001 — surface any failure as a test failure
            print(f"FAIL  {name}: raised {type(exc).__name__}: {exc}")
            failures += 1
            continue
        if not res["ok"]:
            print(f"FAIL  {name}: diagnostics {res['diagnostics']}")
            failures += 1
        elif not res["ast"] or not res["c"]:
            print(f"FAIL  {name}: empty ast/c")
            failures += 1
        elif is_arduino and not res.get("ino"):
            print(f"FAIL  {name}: no .ino emitted")
            failures += 1
        else:
            print(f"ok    {name}{' (.ino)' if is_arduino else ''}")

    print(f"\nsmoke: {failures} failure(s).")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
