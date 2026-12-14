import { defineWebExtConfig } from 'wxt';

// Lets `npm run dev` launch Zen instead of stock Firefox.
// Set ZEN_PATH, or edit the fallback. Run `dev` on the OS where Zen is installed
// (Windows PowerShell), not inside WSL.
export default defineWebExtConfig({
  binaries: {
    firefox: process.env.ZEN_PATH ?? 'C:\\Program Files\\Zen Browser\\zen.exe',
  },
  keepProfileChanges: true,
  firefoxProfile: '.profile',
});
