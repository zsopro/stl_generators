import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

test("lithophane and relief inline editor script parses", () => {
  const html = readFileSync(new URL("../lito&dombor.html", import.meta.url), "utf8");
  const match = html.match(/<script>([\\s\\S]*?)<\\/script>/i);
  assert.ok(match, "classic editor script must exist");
  assert.doesNotThrow(() => new vm.Script(match[1], { filename: "lito&dombor.inline.js" }));
});
