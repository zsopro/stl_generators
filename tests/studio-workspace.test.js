import test from "node:test";
import assert from "node:assert/strict";
import { getStudioSectionsForCategory, STUDIO_CATEGORIES, STUDIO_CATEGORY_DEFINITIONS } from "../js/studioWorkspace.js";

test("Studio workspace exposes the current focused editor categories", () => {
  assert.deepEqual(STUDIO_CATEGORIES, ["image", "mode", "geometry", "frame", "material", "check"]);
  assert.equal(STUDIO_CATEGORIES.includes("settings"), false);
});

test("each editor category shows the panel groups assigned to it", () => {
  const groups = [{id:"a",categories:"mode geometry"},{id:"b",categories:"frame"},{id:"c",categories:"image material"}];
  assert.deepEqual(getStudioSectionsForCategory("mode", groups), ["a"]);
  assert.deepEqual(getStudioSectionsForCategory("frame", groups), ["b"]);
  assert.deepEqual(getStudioSectionsForCategory("image", groups), ["c"]);
});

test("category selection only shows groups assigned to that category", () => {
  const groups = [{id:"a",categories:"mode geometry"},{id:"b",categories:"frame"},{id:"c",categories:"image material"},{id:"d",categories:"check"}];
  assert.deepEqual(getStudioSectionsForCategory("geometry", groups), ["a"]);
  assert.deepEqual(getStudioSectionsForCategory("image", groups), ["c"]);
  assert.deepEqual(getStudioSectionsForCategory("check", groups), ["d"]);
});

test("studio category metadata is the single source for toolbar identifiers", () => {
  assert.deepEqual(STUDIO_CATEGORY_DEFINITIONS.map(item => item.id), STUDIO_CATEGORIES);
  assert.ok(STUDIO_CATEGORY_DEFINITIONS.every(item => item.labelKey && item.titleKey && item.icon));
  assert.equal(new Set(STUDIO_CATEGORIES).size, STUDIO_CATEGORIES.length);
});
