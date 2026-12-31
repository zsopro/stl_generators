import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  testMatch: ["m11-m14-acceptance.spec.js","model-splitting-acceptance.spec.js","svg-editor-acceptance.spec.js","svg-to-dxf-acceptance.spec.js","dxf-to-svg-acceptance.spec.js","mesh-repair-acceptance.spec.js","uv-gpu-texture-acceptance.spec.js","mais-import-acceptance.spec.js","converter-mobile-regression.spec.js","printer-calibration-acceptance.spec.js"],
  timeout: 90000,
  expect: { timeout: 20000 },
  use: {
    baseURL: "http://127.0.0.1:4173",
    browserName: "chromium",
    launchOptions: { args: ["--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader", "--no-sandbox"] },
    trace: "retain-on-failure"
  },
  webServer: {
    command: "python3 -m http.server 4173 --bind 127.0.0.1",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 30000
  },
  reporter: [["list"]]
});
