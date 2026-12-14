import test from "node:test";
import assert from "node:assert/strict";
import {
  getStudioSectionsForCategory, STUDIO_CATEGORIES, STUDIO_CATEGORY_DEFINITIONS,
  STUDIO_PROGRAM_PROFILES, STUDIO_SETTING_MODULES, getStudioProgramProfile,
  getStudioCategoriesForProgram, getStudioSettingModulesForCategory, validateStudioProgramProfiles
} from "../js/studioWorkspace.js";

test("Studio workspace exposes the current focused editor categories", () => {
  assert.deepEqual(STUDIO_CATEGORIES, ["image", "material", "tone", "frame", "lighting", "polarity", "geometry", "mode", "check"]);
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

test("each program profile declares its own categories and setting modules", () => {
  assert.deepEqual(Object.keys(STUDIO_PROGRAM_PROFILES).sort(), ["emboss", "lithophane"]);
  assert.deepEqual(getStudioCategoriesForProgram("lithophane").map(x => x.id), STUDIO_PROGRAM_PROFILES.lithophane.categories);
  assert.deepEqual(getStudioCategoriesForProgram("emboss").map(x => x.id), STUDIO_PROGRAM_PROFILES.emboss.categories);
  assert.deepEqual(getStudioSettingModulesForCategory("lithophane", "polarity").map(x => x.id), ["generator.lithophane"]);
  assert.deepEqual(getStudioCategoriesForProgram("lithophane").map(x => x.id), ["image", "material", "tone", "frame", "lighting", "polarity", "geometry", "check"]);
  assert.deepEqual(getStudioSettingModulesForCategory("emboss", "mode").map(x => x.id), ["generator.emboss"]);
  assert.deepEqual(getStudioSettingModulesForCategory("lithophane", "frame"), []);
});

test("program-specific setting modules cannot leak into another program", () => {
  assert.equal(getStudioSettingModulesForCategory("lithophane", "polarity").some(x => x.id === "generator.emboss"), false);
  assert.equal(getStudioSettingModulesForCategory("emboss", "mode").some(x => x.id === "generator.lithophane"), false);
  assert.deepEqual(getStudioCategoriesForProgram("unknown"), []);
  assert.equal(getStudioProgramProfile("unknown"), null);
});

test("all built-in program profiles and module ownership references are valid", () => {
  assert.equal(validateStudioProgramProfiles(), true);
  assert.equal(STUDIO_SETTING_MODULES["generator.emboss"].program, "emboss");
  assert.equal(STUDIO_SETTING_MODULES["generator.lithophane"].program, "lithophane");
  assert.equal(STUDIO_SETTING_MODULES["generator.lithophane"].category, "polarity");
});
