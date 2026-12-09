/**
 * Central registry of generator modes supported by the shared Studio shell.
 * Add future generators here before wiring their dedicated settings modules.
 */
export const GENERATOR_REGISTRY = Object.freeze({
  lithophane: Object.freeze({
    id: "lithophane",
    labelKey: "tool.lithophane",
    settingsTitleKey: "group.litho"
  }),
  emboss: Object.freeze({
    id: "emboss",
    labelKey: "tool.emboss",
    settingsTitleKey: "group.emboss"
  })
});

export function getGeneratorDefinition(id) {
  return GENERATOR_REGISTRY[id] || GENERATOR_REGISTRY.emboss;
}

export function isRegisteredGenerator(id) {
  return Object.prototype.hasOwnProperty.call(GENERATOR_REGISTRY, id);
}
