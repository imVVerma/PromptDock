# PromptDock

Prompt enhancer + library for Claude, ChatGPT, Gemini and Perplexity. Built for Zen/Firefox (Gecko).

## Run it in Zen
```bash
npm install
npm run build
```
Zen → `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → pick `.output/firefox-mv3/manifest.json`.
If you work in WSL, build there and browse to the folder via `\\wsl$\<distro>\...`, or just run the commands in Windows PowerShell.

Check `about:addons` → PromptDock → Permissions and make sure the site access is granted. Firefox MV3 can require approving host access.

Live reload: `npm run dev` (set `ZEN_PATH` to your `zen.exe`).

## Permanent install
Zen is based on release Firefox, so unsigned add-ons only last until restart. Get a free signed build:
```bash
npm run zip
npx web-ext sign --channel=unlisted --source-dir .output/firefox-mv3 --api-key=... --api-secret=...
```
Install the signed `.xpi` in Zen. See `AGENTS.md` for the roadmap.
