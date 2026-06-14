# Rua Playground

A Kotlin-Playground-style web app for the [Rua](https://github.com/your-org/Rua) language: write Rua,
choose **Compile** or **Compile for Arduino**, and see the **AST**, the **C**, and (Arduino) the
**`.ino`** — each downloadable — with live error squiggles. Plus a **Docs** section (language guide,
grammar, built-ins, examples).

The Rua compiler is **pure stdlib Python**, so the whole thing runs **in the browser via Pyodide** —
no backend, hosted free on GitHub Pages. The compiler is reused **read-only**; nothing here modifies it.

## How it works

```
Monaco editor ──source──▶ Web Worker (Pyodide)
                              │  imports the real rua.* + arduino_emit
   markers ◀──diagnose────────┤  rua.diagnostics.collect
   AST/C/.ino ◀──compile──────┘  Scanner→Parser→analyze→format_ast/transpile_to_c/render_arduino_sketch
```

`scripts/sync-compiler.mjs` (run on every `dev`/`build`) copies the compiler's `src/rua/*.py` +
`arduino_emit.py` into `public/rua-pkg.json`, the examples into `src/generated/examples.ts`, and the
`GRAMMAR.md` / `RUA_QUICKSTART.md` docs into the content collection. These are generated (gitignored).

## Get the compiler source

The sync script reads from **`./compiler`** (a git submodule) if present, else the sibling
**`../Rua`** checkout. For local dev next to the compiler repo, nothing is needed. For CI/Pages, add
the submodule so the build can regenerate the bundle:

```sh
git submodule add https://github.com/your-org/Rua compiler
```

## Develop

```sh
npm install
npm run dev        # runs the sync, then astro dev
```

Open the playground, write Rua, click **Compilar**. Toggle **Arduino** to get the `.ino` tab.

## Configure & deploy (GitHub Pages)

1. In `astro.config.mjs`, set `site` to `https://<user>.github.io` and `base` to `"/<repo-name>"`
   (or `"/"` for a user page / custom domain).
2. Commit with the `compiler` submodule present.
3. Push to `main`: `.github/workflows/deploy.yml` checks out submodules, builds, and deploys to Pages
   (enable Pages → "GitHub Actions" in repo settings).

> Prefer not to use a submodule? Remove the generated paths from `.gitignore` and commit
> `public/rua-pkg.json`, `src/generated/`, and the synced docs instead.

## Tests

`scripts/smoke.py` loads the bundled compiler (`public/rua-pkg.json`) and compiles every example
through the same bridge the browser worker uses — catching compiler regressions and sync bugs:

```sh
node scripts/sync-compiler.mjs && python scripts/smoke.py
```

CI (`.github/workflows/ci.yml`) runs it on every push/PR.

## A note on `npm audit`

The audit warnings come from **dev-only tooling** (the Astro dev server, `esbuild`, `vite`) and do
**not** affect the static files served to visitors. Do **not** run `npm audit fix --force` — it pulls
Astro 6, which requires Node ≥22 and breaks the build on Node 18. This project pins **Astro 4**
(Node-18 compatible) on purpose. To clear the advisories, upgrade to Node 22+ and move to Astro's
latest, but it isn't required for a static deploy.

## Scope

The playground **compiles** (produces AST/C/.ino) entirely client-side. *Running* a program
(`gcc`) or invoking real `arduino-cli` is out of scope — that would need a sandboxed backend.

## Layout

```
scripts/sync-compiler.mjs     # copies the compiler (read-only) into the site
src/playground/worker.ts      # Pyodide worker: runs the compiler, returns AST/C/.ino + diagnostics
src/playground/rua-monarch.ts # Monaco syntax highlighting for Rua
src/components/Playground.tsx # editor + mode toggle + output tabs + download + markers
src/pages/index.astro         # the playground
src/pages/docs/*              # docs (content collection) + examples gallery
```
