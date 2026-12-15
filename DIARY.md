# PromptDock Engineering Diary

Chronological log of project setup, fixes, UI/UX refinements, and open next steps.

---

## 2026-12-15

### 4. Dock Glyph & Bottom-Right Control-Cluster Positioning (`bcaa8fe`)
- **Iconography (`entrypoints/content.ts`):** Replaced the sparkle/wand SVG (`createWandIcon`) with a clean structured-prompt dock glyph (`createDockIcon`) so the extension trigger is distinct from native AI sparkle icons.
- **Trigger Placement (`entrypoints/content.ts`, `lib/providers/index.ts`):**
  - Added `getComposerContainer()` and `getBottomRightClusterPoint()` to detect the bottom-right control row (Send / Mic / Voice / Model selector) inside the chatbox and position the `Enhance` pill `8px` to its left, vertically centered on that row.
  - Added `isElementVisible()` checks to skip hidden/zero-size nodes during SPA transitions, and expanded `GENERIC_SEND` / provider selectors for Mic and Voice controls.
- **Competitive UX Reference:** Reviewed `https://www.promptly.fyi/` (one-click in-chatbox optimizer, keyboard shortcut, library + playground controls).
- **Verified:** Windows & WSL `typecheck`, `vitest` (7/7), `wxt build -b firefox`, and `web-ext lint` (0 errors/warnings).

### 3. Shadow DOM CSS Fix, Modal Redesign, & Local Enhancer Cleanup (`48382e3`)
- **Root Cause Fixed (`entrypoints/content.ts`):** Moved CSS variables from `:root` to `:host` inside the closed Shadow DOM (in Shadow DOM `:root` does not match, which had made modal surfaces, borders, and primary buttons transparent and allowed host UI bleed-through).
- **Modal & Action Hierarchy (`entrypoints/content.ts`):**
  - Solid `#ffffff` modal card, `#f8fafc` field surfaces, `1px solid #e2e8f0` borders, and explicit disabled states on **Replace in chat**.
  - Shrunk **Original** to a single-line compact input/preview so **Enhanced (editable)** gets most of the modal height; reset `enh.scrollTop = 0` after enhancement.
  - Grouped **Undo** and **Save** as subtle icon buttons, **Enhance** as secondary, **Replace in chat** as primary, and removed the redundant bottom **Close** button (keeping `×`, `Esc`, and outside click).
  - Added `Alt+E` shortcut and input-length readiness highlight (`>= 10` chars).
- **Local Scaffolding (`lib/enhance/local.ts`, `lib/enhance/local.test.ts`):** Removed empty `- ` and blank `<output_format>` boilerplate; kept the user's draft verbatim in `## Task` / `<task>`, omitted sections when already present, and inferred context-aware starter constraints/output format (website/UI, code/API, writing/summary, or general fallback).

---

## 2026-12-14

### 2. Build & Lint Recovery (`384abfa`)
- **Fixed `entrypoints/content.ts`:** Repaired imports (`dom.ts`, `storage.ts`), replaced invalid `fab.collapsed` property access, removed top-level `await` inside synchronous `main()` and undefined `undoWrapper`/`quickArea` variables, and fixed closed-Shadow-DOM outside-click detection via `e.composedPath().includes(host)`.
- **Security/Lint Hardening (`entrypoints/popup/main.ts`):** Replaced `folderSelect.innerHTML` with `el('option', ...)` + `replaceChildren(...)`.
- **Verified:** Windows & WSL builds generated `.output/firefox-mv3/manifest.json` cleanly with `web-ext lint` reporting 0 errors/warnings.

### 1. Workspace Consolidation & GitHub Init (`9379042`)
- Reconciled WSL (`~/projects/promptdock`) against the older nested Windows extract (`promptdock/promptdock/`), removed stray nested duplicate files and `promptdock.zip`, updated `.gitignore` (added `test-results`), initialized Git (`main`), pushed to `https://github.com/imVVerma/PromptDock.git`, and cloned cleanly into the Windows workspace.

---

## Current Architecture Snapshot (Enhancement Pipeline)
- **Routing (`lib/enhance/index.ts`):** Reads `Settings` from `browser.storage.local` via `getSettings()`.
  - **Default (`mode: 'local'`):** Runs `enhanceLocal(provider, text)` — 100% offline/no-network deterministic structuring (XML tags for Claude, Markdown headings for ChatGPT/Gemini/Perplexity).
  - **Optional LLM (`mode: 'llm'` + non-empty `apiKey`):** Calls `enhanceLLM(provider, text, settings)` against `https://openrouter.ai/api/v1/chat/completions` (default model `meta-llama/llama-3.3-70b-instruct:free`, `temperature: 0.2`, `15000ms` timeout via `AbortController`). Automatically falls back to `enhanceLocal()` if the request fails.
