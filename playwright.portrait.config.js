import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  testMatch: "portrait-relief-studio-acceptance.spec.js",
  timeout: 120000,
  expect: { timeout: 30000 },
  use: {
    baseURL: "http://127.0.0.1:4174",
    browserName: "chromium",
    launchOptions: { args: ["--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader", "--no-sandbox"] },
    trace: "retain-on-failure"
  },
  webServer: {
    command: "python3 -m http.server 4174 --bind 127.0.0.1",
    url: "http://127.0.0.1:4174",
    reuseExistingServer: !process.env.CI,
    timeout: 30000
  },
  reporter: [["list"]]
});
