# PromptDock Engineering Diary

Chronological log of project setup, fixes, UI/UX refinements, and open next steps.

---

## 2026-12-15

### 8. Focus-Trap Shields, Voice Input Detection, Adaptive Positioning & Exclusive Overlays
- **ChatGPT Focus-Trap Fix (`entrypoints/content.ts`, `lib/ui/workspace.ts`):**
  - Added bubbling Shadow DOM event shields (`keydown`, `keyup`, `keypress`, `input`, `beforeinput`, `paste`, `focusin`, `focusout`, `mousedown`, `pointerdown`) on `panel`, `wsDrawer`, and `host`, plus a capturing `focusin` guard that restores Shadow DOM editable focus when host scripts hijack focus without a user click.
  - Added explicit `requestAnimationFrame` `.focus()` on modal open (`orig` / `enh`) and `workspaceController.focusDraft()`.
- **Voice Typing & Programmatic Input (`entrypoints/content.ts`):**
  - Added `input`, `change`, `paste`, `compositionend`, `keyup`, and a debounced `MutationObserver` (`characterData`, `childList`, `subtree`) on the active chat input so dictated/pasted text immediately highlights `Enhance`.
- **Selectors, Anchoring & Perplexity (`lib/constants.ts`, `lib/providers/dom.ts`, `lib/providers/index.ts`):**
  - Added `chat.openai.com`, visible-first `firstMatch()`, React-safe `setNativeControlValue()` in `writeText()`, and per-platform `findComposerAnchor()` (`unified-composer` / `composer-background` for ChatGPT, `chat-input-grid-container` for Claude, `input-area-v2` / `rich-textarea` for Gemini, `#ask-input` / `composer-container` for Perplexity).
- **Adaptive Positioning & Mutually Exclusive Overlays (`entrypoints/content.ts`, `entrypoints/background.ts`):**
  - Positioned pop-up above bottom-docked inputs (`spaceBelow < 260px`) or on whichever side has more space for centered New Chat inputs, clamped inside the viewport.
  - Enforced strict mutual exclusivity between the floating pop-up, the docked Workspace drawer, and toolbar `sidebarAction.toggle()` (`CLOSE_OVERLAYS`).

### 7. Context-Aware Linter & Weighted Deterministic Enhancer (`21c0c32`)
- **Context-Aware Directives (`lib/enhance/lint.ts`):** Added `analyzePrompt()` with directive-aware regexes so domain nouns (`"JSON parsing error"`) and conversational phrases (`"without forgetting"`) no longer falsely suppress `<output_format>` or `<constraints>`, plus `isUltraShort` (`<= 2` words) detection.
- **Weighted Intents & Clean Schema (`lib/enhance/fallback_patterns.json`):** Removed dead `curatedTemplates`/`enhancementLevels` keys; added `strongKeywords` (+3), `keywords` (+1), `negativeKeywords` (-2), new `creator_media` and `onboarding_roadmap` intents, and `comparisonModifier`.
- **Compound Blending & Guardrails (`lib/enhance/local.ts`, `lib/enhance/local.test.ts`):** Blended domain `<role>` + `comparisonModifier` output format for comparison queries, always rendered `<role>` (including `generalFallback.role` when unmatched), and prepended a clarifying-questions constraint for ultra-short inputs (`"debug"`).
- **Verified:** All 8 benchmark prompts + `typecheck`, `vitest` (13/13), `wxt build -b firefox` (`118.99 kB`), and `web-ext lint` (0 errors/warnings).

### 6. UX Polish, Same-Page Workspace Drawer, Sticky Controls & Multi-Provider APIs (`bbcf673`)
- **Clean Live State (`entrypoints/content.ts`, `lib/storage.ts`):**
  - Removed stale `savedPrompts` pre-fill on modal open; modal now reads exclusively from the host chat box. Opening on an empty chat box keeps `Original` and `Enhanced` blank with `Replace in chat` disabled.
  - Added reactive clearing: clearing `Original` immediately resets `Enhanced` and disables `Replace in chat`.
  - Ephemeral handoff (`consumePlaygroundDraft`) clears itself immediately upon reading so standalone Workspace opens cleanly.
- **Sticky Flex Layout (`entrypoints/content.ts`):**
  - Refactored `.panel` into a `75vh` flex column with a pinned top header, scrollable body (`Original` compact 2-line box + flexible `Enhanced` textarea), and pinned bottom action bar (`Undo`, `Save`, `Enhance`, `Replace in chat`).
- **True Same-Page Sidebar & Native Toggle (`lib/ui/workspace.ts`, `entrypoints/content.ts`, `entrypoints/background.ts`, `wxt.config.ts`):**
  - Removed `default_popup` from `manifest.action` via WXT `build:manifestGenerated` hook so `browser.action.onClicked` invokes `browser.sidebarAction.toggle()` synchronously inside the user gesture (no tab redirect).
  - Extracted shared `mountWorkspaceUI()` into `lib/ui/workspace.ts` and mounted it inside both `sidepanel.html` and a docked `380px` right-side slide-over drawer in the content Shadow DOM (`Open Workspace` / `⚙`).
- **Human-Friendly Settings & Multi-Provider API Presets (`lib/providers/llmProviders.ts`, `lib/enhance/llm.ts`, `lib/types.ts`):**
  - Settings drawer is always closed by default; switching to `Cloud API` expands inline config for 6 presets (`OpenRouter`, `Groq`, `OpenAI`, `Google Gemini`, `Anthropic`, `Custom OpenAI-Compatible`) with persistent key storage and **Save & Verify** (`Connected` badge).
  - Plain-English **Show Enhance button** options (`After typing a few words`, `Always visible on text box`, `Keyboard shortcut only (Alt+E)`), silent 200-item history cap with **Data & Privacy → Clear History**, and **Folder:** (`General`, `Coding`, `Writing`, `Research`, `+ New Folder`).

### 5. Sidebar Workspace, Pencil Trigger, Pattern Scraper & Unified Settings (`bdadd79`)
- **Pattern Scraper & Fallback Knowledge Base (`scripts/scrape_prompt_patterns.py`, `lib/enhance/fallback_patterns.json`):**
  - Built and ran `scrape_prompt_patterns.py` to harvest 72 prompt entries from `https://www.promptly.fyi/api/prompts` and 3 enhancement rule sets / 4 directives from `https://github.com/prasoonk1204/Promptly.ai.git`.
  - Normalized into 7 intent rule buckets (`web_dev`, `coding_dev`, `summarization`, `research_analysis`, `writing_content`, `education_learning`, `system_prompt`) + 18 curated templates inside `lib/enhance/fallback_patterns.json`.
  - Wired `fallback_patterns.json` into `lib/enhance/local.ts` (verbatim task preservation, empty-section omission, `Auto / Markdown / XML` format override).
- **Firefox / Zen Sidebar Workspace & Retained Popup (`entrypoints/sidepanel/`, `entrypoints/popup/`, `entrypoints/background.ts`):**
  - Added WXT `sidepanel` entrypoint generating Firefox/Zen `sidebar_action` (`sidepanel.html`, `open_at_install: false`) with a light-themed 3-tab UI (**Playground**, **History**, **Vault**).
  - Automatic enhancement **History** logging (`id`, `timestamp`, `platform`, `verbatimPrompt`, `enhancedPrompt`, `mode: 'api' | 'fallback'`, `formatUsed`) with configurable retention (`50`, `200`, `Unlimited`) and Clear History.
  - Categorized **Vault** (`Coding & Dev`, `Writing & Content`, `Research & Analysis`, `System Prompts`, `Uncategorized`) with favorites, inline editing, and JSON backup import/export.
  - Retained and upgraded `entrypoints/popup/` (light theme, fixed favorite/DOM bugs, `Open Workspace ↗` button, unified settings).
  - Updated `entrypoints/background.ts` to validate and handle `OPEN_WORKSPACE`, `GET_UI_CONFIG`, `UPDATE_UI_CONFIG`, `ENHANCE`, and `SAVE_PROMPT` (keeping `apiKey` isolated from content scripts).
- **In-Page Modal & Pencil Trigger (`entrypoints/content.ts`):**
  - Switched trigger icon to a clean geometric **Pencil** SVG (`createPencilIcon`) anchored left of the bottom-right controls.
  - Added **Open Workspace ↗**, inline **⚙ Settings** drawer (mode, output format, trigger highlight behavior), **Enhance** loading spinner, and quick category save picker (`Save` → category chips).
- **Documentation (`README.md`):** Documented Workspace, fallback scraper, and noted Local LLM (Ollama / LM Studio) as a future exploration while keeping permissions minimal.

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
