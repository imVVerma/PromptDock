# PromptDock

Prompt enhancer, history tracker, and categorized prompt vault for **Claude**, **ChatGPT**, **Gemini**, and **Perplexity**. Built with WXT + TypeScript for **Zen / Firefox (MV3)** (also buildable for Chrome).

## Key Features
- **In-Page Pencil Trigger (`Alt+E`):** Non-intrusive closed-Shadow-DOM pill anchored to the left of the chatbox's bottom-right controls, with configurable visibility (`After typing a few words`, `Always visible on text box`, or `Keyboard shortcut only (Alt+E)`).
- **Platform-Aware Formatting:** XML tags (`<role>`, `<task>`, `<constraints>`, `<output_format>`) for Claude; Markdown (`##`) headings for ChatGPT, Gemini, and Perplexity (configurable to Force Markdown or Force XML).
- **Multi-Provider Cloud API + Deterministic Fallback Engine:** Supports **OpenRouter**, **Groq**, **OpenAI**, **Google Gemini**, **Anthropic**, and **Custom OpenAI-Compatible** endpoints with **Save & Verify** connection testing. Automatically falls back to the offline deterministic engine powered by [fallback_patterns.json](lib/enhance/fallback_patterns.json) (harvested via [scrape_prompt_patterns.py](scripts/scrape_prompt_patterns.py)).
- **True Same-Page Workspace & Native Sidebar (`sidebar_action`):** Clicking the toolbar icon toggles the native Zen/Firefox `PromptDock Workspace` sidebar; clicking **Open Workspace** in-page opens a `380px` docked right-side drawer on the current page (`Playground`, `History`, `Vault` folders, and `⚙` Settings).

## Run it in Zen / Firefox
```bash
npm install
npm run build
```
1. Open `about:debugging#/runtime/this-firefox` in Zen.
2. Click **Load Temporary Add-on…** and pick `.output/firefox-mv3/manifest.json`.
3. Open `about:addons` → **PromptDock** → **Permissions** and grant host access.
4. Click the pinned **PromptDock** toolbar icon to toggle the native sidebar (`PromptDock Workspace`), or click **Open Workspace** inside the in-page modal for the same-page drawer.

Live reload: `npm run dev` (set `ZEN_PATH` to your `zen.exe`).

## Refresh Fallback Pattern Knowledge Base
```bash
python scripts/scrape_prompt_patterns.py
```

## Permanent install
Zen is based on release Firefox, so unsigned add-ons only last until restart. Get a free signed build:
```bash
npm run zip
npx web-ext sign --channel=unlisted --source-dir .output/firefox-mv3 --api-key=... --api-secret=...
```
Install the signed `.xpi` in Zen.

## Future Exploration
- **Local LLM Endpoints (Ollama / LM Studio):** Optional local OpenAI-compatible endpoint support (`http://localhost:11434` / `http://127.0.0.1:1234`) may be explored in a future release, balanced against keeping extension `host_permissions` minimal.

See `AGENTS.md` for architecture rules and roadmap.
