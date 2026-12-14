# PromptDock: agent handoff

Browser extension (WebExtension MV3, WXT + TypeScript) for **Zen Browser / Firefox**, also buildable for Chrome.
It adds a ✨ button on Claude, ChatGPT, Gemini and Perplexity that restructures the user's draft prompt
WITHOUT losing context, lets them replace/undo, and saves prompts per provider into a searchable library.

## What already works (scaffolded, typechecks, builds, passes web-ext lint)
- `entrypoints/content.ts`: floating button + closed-Shadow-DOM panel (original / enhanced / Replace / Undo / Save)
- `entrypoints/background.ts`: message router with sender + schema validation; the ONLY place that touches the LLM and API key
- `lib/providers/`: per-site adapters (selectors are UNVERIFIED GUESSES) and `dom.ts` read/write helpers
- `lib/enhance/`: local (no-network) enhancer, OpenRouter LLM enhancer, lint heuristics
- `lib/storage.ts`: prompts + settings in `browser.storage.local`
- `entrypoints/popup/`: library list, search, provider filter, copy/delete, settings

## Hard rules (do not break)
1. Permissions stay minimal: `storage` + the 4 chat hosts + openrouter.ai. Never `<all_urls>`.
2. API key is read only in the background script. Never pass it to a content script.
3. Never use `innerHTML` with page text or LLM output. Use `textContent`.
4. Enhancement must preserve the user's content verbatim. Show a diff-able original, keep Undo working.
5. No analytics/telemetry. Prompts are sensitive and stay local.
6. Validate `sender.id` and message shape on every `runtime.onMessage`.

## Tasks, in priority order
1. **[VERIFY SELECTORS]** Open each site and fix `lib/providers/index.ts` (input box + send button) and confirm
   `writeText` really updates the editor on all four sites (including multi-line prompts). Selector drift is the #1 risk.
   Add a debug flag that logs: adapter found input? writeText succeeded?
2. **[LLM MODE HARDENING]** timeout/AbortController, clear errors for 401/429, model picker, mocked-fetch unit tests (vitest).
3. **[AUTO-SAVE ON SEND]** hook `adapter.getSendButton()` click + Enter keydown to save the prompt per provider.
4. **[SLASH PICKER]** typing `/` in the chat box opens a searchable list of saved prompts; selecting inserts it.
5. **[LIBRARY]** folders/tags, favourites, usage count, JSON + markdown export/import, MiniSearch, `sidebar_action` UI.
6. **[TEMPLATES]** `{{variables}}` filled in at insert time.
7. **[DIFF VIEW]** word-level diff between original and enhanced in the panel.
8. **[TESTS]** Playwright (Firefox) smoke test that loads the built extension and checks the button mounts on a local fixture page.
9. **[SECURITY PASS]** `npm audit`, review message handlers, optional passphrase encryption (WebCrypto) for stored prompts.
10. **[RELEASE]** `npm run zip`, then `web-ext sign --channel=unlisted` (AMO API keys) to get a signed .xpi for permanent install in Zen.

## Commands
- `npm run build` then load `.output/firefox-mv3/manifest.json` via `about:debugging#/runtime/this-firefox`
- `npm run dev` launches Zen with live reload (set `ZEN_PATH`; run on the OS where Zen is installed, not WSL)
- `npm run typecheck`, `npm run lint:ext`

## Tip for verification
The sites' DOM is the same in Chrome and Zen. A browser-capable agent can inspect selectors on the live sites
(logged in as the user) and report the real input/send selectors, then the code agent patches the adapters.
