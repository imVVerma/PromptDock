import { defineConfig } from '@playwright/test';

const baseConfig = defineConfig({
  testDir: '.',
  timeout: 30000,
  expect: {
    timeout: 5000,
  },
  use: {
    browserName: 'firefox',
    headless: true,
    launchOptions: {
      args: ['--start-maximized'],
    },
    navigationTimeout: 60000,
  },
});

export default defineConfig({
  testDir: '.',
  timeout: 30000,
  expect: {
    timeout: 5000,
  },
  use: {
    browserName: 'firefox',
    headless: true,
    launchOptions: {
      args: ['--start-maximized'],
    },
    navigationTimeout: 60000,
  },
  projects: [
    {
      name: 'firefox-mv3',
      testMatch: ['tests/**/*.smoke-test.ts'],
      use: {
        ...baseConfig.use,
      },
    },
    {
      name: 'firefox',
      use: {
        ...baseConfig.use,
      },
    },
  ],
});