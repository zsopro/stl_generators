import test from "node:test";
import assert from "node:assert/strict";
import { getStudioSectionsForCategory, STUDIO_CATEGORIES } from "../js/studioWorkspace.js";

test("Studio workspace exposes the agreed generator categories", () => {
  assert.deepEqual(STUDIO_CATEGORIES, ["image", "settings", "mode", "geometry", "frame", "material", "check"]);
});

test("settings shows every panel group", () => {
  const groups = [{id:"a",categories:"mode geometry"},{id:"b",categories:"frame"},{id:"c",categories:"image material"}];
  assert.deepEqual(getStudioSectionsForCategory("settings", groups), ["a","b","c"]);
});

test("category selection only shows groups assigned to that category", () => {
  const groups = [{id:"a",categories:"mode geometry"},{id:"b",categories:"frame"},{id:"c",categories:"image material"},{id:"d",categories:"check"}];
  assert.deepEqual(getStudioSectionsForCategory("geometry", groups), ["a"]);
  assert.deepEqual(getStudioSectionsForCategory("image", groups), ["c"]);
  assert.deepEqual(getStudioSectionsForCategory("check", groups), ["d"]);
});
