'use strict';
const fs = require('node:fs');
const { defineConfig, devices, webkit } = require('@playwright/test');

const ci = !!process.env.CI;
// Safari's engine is a separate download (npm run setup:iphone), so leave it out where it isn't installed.
const safari = ci || fs.existsSync(webkit.executablePath());

module.exports = defineConfig({
  testDir: __dirname,
  outputDir: '../../../test-results',
  fullyParallel: true,
  workers: 3, // more isn't faster on a 4-core computer, and slows each test
  timeout: 60_000,
  expect: { timeout: 7_000 },
  forbidOnly: ci,
  retries: 0, // a test that only sometimes passes should be fixed, not repeated
  reporter: ci ? [['list'], ['github']] : [['list']],
  use: {
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    screenshot: 'only-on-failure',
    trace: ci ? 'retain-on-failure' : 'off', // recording slows every test; add --trace=on to look into one
  },
  projects: [
    { name: 'computer', use: { channel: 'chrome', viewport: { width: 1440, height: 900 } } },
    { name: 'android', use: { ...devices['Pixel 7'], deviceScaleFactor: 1, channel: 'chrome' } },
    ...(safari ? [{ name: 'iphone', use: { ...devices['iPhone 15'], deviceScaleFactor: 1 } }] : []),
  ],
});
