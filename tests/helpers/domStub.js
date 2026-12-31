/**
 * tests/helpers/domStub.js
 *
 * Minimális, de ténylegesen működő DOM a Node-tesztekhez, hogy a böngészőre írt
 * felületépítő függvények (például `mountAssemblySelector`) valóban lefuttathatók
 * legyenek, ne csak a forrásszövegük legyen grepelhető.
 *
 * Miért kell: a `node --check` csak szintaxist ellenőriz, a forrásszöveget vizsgáló
 * tesztek pedig akkor is zöldek, ha a modul futtatáskor azonnal kivételt dob. Egy
 * beragadt diff-fejléc (`++ b/...`) például érvényes kifejezés, ezért átment a
 * szintaxisellenőrzésen, és csak a böngészős elfogadási teszt bukott el tőle.
 *
 * NEM helyettesíti a böngészős elfogadási tesztet: nincs layout, nincs eseménysorrend,
 * nincs tényleges rajzolás, és a canvas-kontextus csak értékeket nyel el.
 */

class StubClassList {
  constructor() { this.set = new Set(); }
  add(...names) { for (const name of names) if (name) this.set.add(name); }
  remove(...names) { for (const name of names) this.set.delete(name); }
  toggle(name, on) { if (on === undefined) on = !this.set.has(name); on ? this.set.add(name) : this.set.delete(name); return on; }
  contains(name) { return this.set.has(name); }
  get value() { return [...this.set].join(" "); }
}

/** Mindent elnyelő 2D canvas-kontextus; csak azt biztosítja, hogy a rajzolás ne dobjon. */
function stubCanvasContext() {
  const noop = () => {};
  return new Proxy({ canvas: null }, {
    get: (target, key) => (key in target ? target[key] : noop),
    set: (target, key, value) => { target[key] = value; return true; }
  });
}

export class StubElement {
  constructor(tagName = "div") {
    this.tagName = String(tagName).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.style = {};
    this.dataset = {};
    this.attributes = {};
    this.classList = new StubClassList();
    this.listeners = new Map();
    this.disabled = false;
    this.checked = false;
    this.hidden = false;
    this.value = "";
    this._textContent = "";
    this._innerHTML = "";
  }
  get textContent() { return this._textContent; }
  set textContent(value) { this._textContent = String(value ?? ""); }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(value) { this._innerHTML = String(value ?? ""); }
  get className() { return this.classList.value; }
  set className(value) { this.classList = new StubClassList(); this.classList.add(...String(value || "").split(/\s+/)); }
  append(...nodes) { for (const node of nodes) if (node && typeof node === "object") { node.parentNode = this; this.children.push(node); } }
  appendChild(node) { this.append(node); return node; }
  insertBefore(node, reference) {
    const at = reference ? this.children.indexOf(reference) : -1;
    node.parentNode = this;
    if (at < 0) this.children.push(node); else this.children.splice(at, 0, node);
    return node;
  }
  replaceChildren(...nodes) { this.children = nodes.filter(node => node && typeof node === "object"); for (const node of this.children) node.parentNode = this; }
  remove() { const siblings = this.parentNode?.children; const at = siblings?.indexOf(this) ?? -1; if (at >= 0) siblings.splice(at, 1); }
  setAttribute(name, value) { this.attributes[name] = String(value); if (name === "id") this.id = String(value); }
  getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null; }
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener(type, handler) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(handler); }
  removeEventListener(type, handler) { const list = this.listeners.get(type) || []; const at = list.indexOf(handler); if (at >= 0) list.splice(at, 1); }
  /** Esemény kiváltása a teszt kedvéért; a visszatérés a kezelők eredménye. */
  dispatch(type, event = {}) { return Promise.all((this.listeners.get(type) || []).map(handler => handler({ target: this, ...event }))); }
  click() { return this.dispatch("click"); }
  focus() {}
  getContext() { const context = stubCanvasContext(); context.canvas = this; return context; }
  toDataURL() { return "data:image/png;base64,"; }
  /** Mélységi keresés osztály- vagy elemnév-szelektorral (csak egyszerű szelektorok). */
  querySelectorAll(selector) {
    const parts = String(selector).trim().split(/\s+/);
    const matches = node => parts.every(part => part.startsWith(".")
      ? node.classList.contains(part.slice(1))
      : node.tagName === part.toUpperCase());
    const out = [];
    const walk = node => { for (const child of node.children) { if (matches(child)) out.push(child); walk(child); } };
    walk(this);
    return out;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

/**
 * Beállítja a globális `document`/`navigator` csonkot a megadott függvény futásának
 * idejére, majd visszaállítja az eredeti értékeket.
 */
export async function withStubDom(run) {
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const document = {
    createElement: tag => new StubElement(tag),
    createElementNS: (_ns, tag) => new StubElement(tag),
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    head: new StubElement("head"),
    body: new StubElement("body")
  };
  Object.defineProperty(globalThis, "document", { value: document, configurable: true, writable: true });
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: "node", hardwareConcurrency: 4 }, configurable: true, writable: true });
  try { return await run({ document, root: new StubElement("div") }); }
  finally {
    if (previousDocument) Object.defineProperty(globalThis, "document", previousDocument); else delete globalThis.document;
    if (previousNavigator) Object.defineProperty(globalThis, "navigator", previousNavigator); else delete globalThis.navigator;
  }
}
