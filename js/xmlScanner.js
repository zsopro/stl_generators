/**
 * Függőségmentes XML-olvasó Web Workerhez és Node-hoz, ahol nincs DOMParser.
 * - scanXml: eseményalapú; nagy modelleknél nem épít fát a memóriában.
 * - parseXmlTree: egyszerű fa ugyanarra az olvasóra építve.
 * A dokumentumban definiált entitásokat szándékosan nem bontja ki.
 */
const TOKEN = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<!DOCTYPE(?:[^>\[]|\[[^\]]*\])*>|<\/([^\s<>\/]+)\s*>|<([^\s<>\/!?]+)((?:[^<>"']|"[^"]*"|'[^']*')*)>/gi;
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodeEntities(value) {
  if (!value.includes("&")) return value;
  return value.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(amp|lt|gt|quot|apos));/gi, (raw, dec, hex, name) => {
    if (name) return NAMED[name.toLowerCase()];
    const code = parseInt(dec || hex, dec ? 10 : 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : raw;
  });
}
function parseAttributes(raw) {
  const attributes = {};
  if (!raw.includes("=")) return attributes;
  for (const m of raw.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    attributes[m[1].split(":").pop()] = decodeEntities(m[2] ?? m[3] ?? "");
  }
  return attributes;
}

/** Hibás vagy csonka XML-nél kivételt dob; az addig jelentett események érvényesek maradnak. */
export function scanXml(xml, { open = () => {}, text = () => {}, close = () => {} }) {
  const stack = [], token = new RegExp(TOKEN.source, TOKEN.flags);
  let position = xml.charCodeAt(0) === 0xfeff ? 1 : 0, rootSeen = false, match;
  const emitText = end => {
    if (end <= position) return;
    const raw = xml.slice(position, end);
    if (raw.includes("<")) throw new Error("Hibás XML: lezáratlan vagy érvénytelen elem.");
    if (stack.length) text(decodeEntities(raw));
    else if (raw.trim()) throw new Error("Hibás XML: szöveg a gyökérelemen kívül.");
  };
  token.lastIndex = position;
  while ((match = token.exec(xml))) {
    emitText(match.index);
    position = token.lastIndex;
    if (match[1] !== undefined) { if (stack.length) text(match[1]); }
    else if (match[2] !== undefined) {
      if (stack.pop() !== match[2]) throw new Error("Hibás XML: nem illeszkedő záróelem: " + match[2]);
      close(match[2].split(":").pop());
    } else if (match[3] !== undefined) {
      if (!stack.length && rootSeen) throw new Error("Hibás XML: több gyökérelem.");
      rootSeen = true;
      const name = match[3].split(":").pop();
      open(name, parseAttributes(match[4]));
      if (match[4].endsWith("/")) close(name); else stack.push(match[3]);
    }
  }
  emitText(xml.length);
  if (stack.length) throw new Error("Hibás XML: hiányzó záróelem: " + stack.at(-1));
  if (!rootSeen) throw new Error("Hibás XML dokumentumstruktúra.");
}

function descendants(node, name, out = []) {
  for (const child of node.children) {
    if (name === "*" || child.localName === name) out.push(child);
    descendants(child, name, out);
  }
  return out;
}
/** A DOMParser használt részhalmaza: documentElement, children, localName, getAttribute, textContent. */
export function parseXmlTree(xml) {
  const root = { children: [], textContent: "" }, stack = [root];
  scanXml(xml, {
    open(localName, attributes) {
      const node = { localName, children: [], textContent: "",
        getAttribute: key => Object.hasOwn(attributes, key) ? attributes[key] : null };
      stack.at(-1).children.push(node); stack.push(node);
    },
    text(value) { stack.at(-1).textContent += value; },
    close() { stack.pop(); }
  });
  return { documentElement: root.children[0], getElementsByTagName: name => descendants(root, name) };
}
