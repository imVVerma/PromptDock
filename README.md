# PromptDock

Prompt enhancer, history tracker, and categorized prompt vault for **Claude**, **ChatGPT**, **Gemini**, and **Perplexity**. Built with WXT + TypeScript for **Zen / Firefox (MV3)** (also buildable for Chrome).

## Key Features
- **In-Page Pencil Trigger (`Alt+E`):** Non-intrusive closed-Shadow-DOM pill anchored to the left of the chatbox's bottom-right controls.
- **Platform-Aware Formatting:** XML tags (`<role>`, `<task>`, `<constraints>`, `<output_format>`) for Claude; Markdown (`##`) headings for ChatGPT, Gemini, and Perplexity (configurable to Force Markdown or Force XML).
- **Deterministic Fallback Engine + Pattern KB:** Offline enhancement powered by [fallback_patterns.json](lib/enhance/fallback_patterns.json) (harvested via [scrape_prompt_patterns.py](scripts/scrape_prompt_patterns.py)), preserving your draft verbatim and omitting empty sections. Optional Cloud API mode via OpenRouter automatically falls back to this engine if unreachable.
- **PromptDock Workspace (`sidebar_action` + Popup):** 3-tab Firefox/Zen sidebar (`Playground`, `History` of verbatim → enhanced pairs, and categorized `Vault` with JSON export/import) plus quick toolbar popup.

## Run it in Zen / Firefox
```bash
npm install
npm run build
```
1. Open `about:debugging#/runtime/this-firefox` in Zen.
2. Click **Load Temporary Add-on…** and pick `.output/firefox-mv3/manifest.json`.
3. Open `about:addons` → **PromptDock** → **Permissions** and grant host access.
4. Open the Sidebar via **View → Sidebar → PromptDock Workspace** or click **Open Workspace ↗** from the toolbar popup or in-page modal.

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
