import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.mjs",
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: "http://127.0.0.1:4398",
    channel: "chrome",
    launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  },
  webServer: {
    command: "npm run build && node dist/server.js",
    url: "http://127.0.0.1:4398",
    env: { PORT: "4398", STATELENS_TOKEN: "statelens-test-fixture-private-loopback-only" },
  },
});
