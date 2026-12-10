/**
 * Shared generator registry.
 *
 * Definitions are declarative: generator engines remain separate modules and
 * the App Shell must not contain generator-specific implementation branches.
 */
const definitions = new Map();

function normalizeDefinition(definition) {
  if (!definition || typeof definition !== "object") throw new TypeError("Generator Registry: definition is required.");
  const id = String(definition.id || "").trim();
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(id)) throw new Error("Generator Registry: invalid generator id.");
  if (!definition.labelKey || typeof definition.labelKey !== "string") {
    throw new Error(`Generator Registry: ${id} requires a labelKey.`);
  }
  return Object.freeze({
    ...definition,
    id,
    contractVersion: Number.isInteger(definition.contractVersion) ? definition.contractVersion : 1,
    capabilities: Object.freeze([...(definition.capabilities || [])]),
    parameterSchema: definition.parameterSchema || null,
    engine: definition.engine || null,
    assetAdapter: definition.assetAdapter || null
  });
}

function addBuiltIn(definition) {
  const normalized = normalizeDefinition(definition);
  definitions.set(normalized.id, normalized);
}

addBuiltIn({
  id: "lithophane",
  labelKey: "tool.lithophane",
  settingsTitleKey: "group.litho",
  capabilities: ["image-input", "heightmap", "mesh", "stl", "3mf"],
  engine: "legacy-studio",
  assetAdapter: "studio-model-v1"
});
addBuiltIn({
  id: "emboss",
  labelKey: "tool.emboss",
  settingsTitleKey: "group.emboss",
  capabilities: ["image-input", "heightmap", "relief", "mesh", "stl", "3mf"],
  engine: "legacy-studio",
  assetAdapter: "studio-model-v1"
});

export const GENERATOR_REGISTRY = new Proxy(Object.create(null), {
  get: (_, id) => definitions.get(String(id)),
  ownKeys: () => [...definitions.keys()],
  getOwnPropertyDescriptor: (_, id) => definitions.has(String(id))
    ? { enumerable: true, configurable: true, value: definitions.get(String(id)), writable: false }
    : undefined,
  set: () => false,
  deleteProperty: () => false
});

export function registerGeneratorDefinition(definition, { replace = false } = {}) {
  const normalized = normalizeDefinition(definition);
  if (definitions.has(normalized.id) && !replace) {
    throw new Error(`Generator Registry: ${normalized.id} is already registered.`);
  }
  definitions.set(normalized.id, normalized);
  return normalized;
}

export function unregisterGeneratorDefinition(id) {
  if (id === "lithophane" || id === "emboss") return false;
  return definitions.delete(String(id));
}

export function getGeneratorDefinition(id) {
  return definitions.get(String(id)) || null;
}

export function isRegisteredGenerator(id) {
  return definitions.has(String(id));
}

export function listGeneratorDefinitions() {
  return [...definitions.values()];
}
