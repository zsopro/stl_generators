import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const html = await readFile(new URL("./regression.html", import.meta.url), "utf8");
const runner = await readFile(new URL("./regression.js", import.meta.url), "utf8");
const status = await readFile(new URL("../js/testCenterStatus.js", import.meta.url), "utf8");
test("A Tesztközpont felülete betölti a meglévő böngészős regressziós csomagot", () => {
  assert.match(html, /id="runTests"/);
  assert.match(html, /src="\.\/regression\.js/);
  assert.match(html, /id="results"/);
  assert.match(html, /id="ciStatus"/);
});
test("A tételes futtató frissíti a siker/hiba számlálókat és a futási időt", () => {
  assert.match(runner, /passedCount/);
  assert.match(runner, /failedCount/);
  assert.match(runner, /performance\.now\(\)/);
  assert.match(runner, /HIBA –/);
});
test("A GitHub státusznézet csak olvas és a tényleges workflow futásokra hivatkozik", () => {
  assert.match(status, /actions\/runs/);
  assert.match(status, /run\.html_url/);
  assert.doesNotMatch(status, /workflow_dispatch|POST|Authorization/);
});