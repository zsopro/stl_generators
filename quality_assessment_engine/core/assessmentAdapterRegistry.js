/** S12 – bővíthető, verziózott QAE adapter-regiszter. */
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;

export function validateAssessmentAdapter(adapter) {
  const errors = [];
  if (!isRecord(adapter)) return { valid: false, errors: ["Az adapter objektum legyen."] };
  if (!nonEmpty(adapter.id)) errors.push("Az adapter id kötelező.");
  if (!Number.isSafeInteger(adapter.version) || adapter.version < 1) errors.push("Az adapter version pozitív egész legyen.");
  if (!nonEmpty(adapter.domain)) errors.push("Az adapter domain kötelező.");
  if (typeof adapter.run !== "function") errors.push("Az adapter run függvénye kötelező.");
  if (adapter.description !== undefined && !nonEmpty(adapter.description)) errors.push("Az adapter description nem lehet üres.");
  return { valid: errors.length === 0, errors };
}

export function createAssessmentAdapterRegistry() {
  const adapters = new Map();
  const get = (id, version) => {
    if (version !== undefined) return adapters.get(`${id}@${version}`) ?? null;
    return [...adapters.values()].filter(item => item.id === id).sort((a,b)=>b.version-a.version)[0] ?? null;
  };
  return Object.freeze({
    register(adapter) {
      const validation = validateAssessmentAdapter(adapter);
      if (!validation.valid) throw new TypeError(`Érvénytelen QAE adapter: ${validation.errors.join(" ")}`);
      const key = `${adapter.id.trim()}@${adapter.version}`;
      if (adapters.has(key)) throw new Error(`A QAE adapterverzió már regisztrálva van: ${key}`);
      const stored = Object.freeze({
        id: adapter.id.trim(), version: adapter.version, domain: adapter.domain.trim(),
        ...(adapter.description ? { description: adapter.description.trim() } : {}),
        run: adapter.run
      });
      adapters.set(key, stored);
      return stored;
    },
    get,
    list({ domain } = {}) {
      return [...adapters.values()].filter(item => domain === undefined || item.domain === domain)
        .sort((a,b)=>a.id.localeCompare(b.id)||a.version-b.version);
    },
    async run(id, request, version) {
      const adapter = get(id, version);
      if (!adapter) throw new Error("A kért QAE adapter nincs regisztrálva.");
      const result = await adapter.run(request);
      if (!result || result.domain !== adapter.domain) throw new TypeError("A QAE adapter eredményének domainje nem egyezik a szerződéssel.");
      return result;
    },
    get size() { return adapters.size; }
  });
}


/** Converts declarative adapter selections into checks accepted by the orchestrator. */
export function createAssessmentChecksFromAdapters(registry, adapters, defaultInput = {}) {
  if (!registry || typeof registry.run !== "function") throw new TypeError("Érvényes QAE adapter-regiszter szükséges.");
  if (!isRecord(defaultInput)) throw new TypeError("Az alapértelmezett adapterInput objektum legyen.");
  if (!Array.isArray(adapters) || !adapters.length) throw new TypeError("Legalább egy QAE adapter kiválasztása szükséges.");
  return adapters.map((spec, index) => {
    if (!spec || typeof spec.id !== "string" || !spec.id.trim()) throw new TypeError(`Az adapters[${index}].id kötelező.`);
    const id = spec.id.trim();
    const version = spec.version;
    if (version !== undefined && (!Number.isSafeInteger(version) || version < 1)) throw new RangeError(`Az adapters[${index}].version pozitív egész legyen.`);
    const input = spec.input ?? {};
    if (!isRecord(input)) throw new TypeError(`Az adapters[${index}].input objektum legyen.`);
    return Object.freeze({
      id: spec.checkId ?? id,
      run: context => registry.run(id, { ...defaultInput, ...input, context }, version)
    });
  });
}
