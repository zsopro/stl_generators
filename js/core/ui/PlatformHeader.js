/**
 * Shared platform header renderer.
 * Visual styling is intentionally delegated to the existing page CSS classes.
 * Pages provide only their existing class names, labels and navigation targets.
 */
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

const requiredText = (value, name) => {
  const text = String(value ?? "").trim();
  if (!text) throw new TypeError(`PlatformHeader: "${name}" is required.`);
  return text;
};

export class PlatformHeader {
  constructor(options = {}) {
    this.options = {
      headerClass: "studio-site-header",
      brandClass: "studio-brand",
      markClass: "studio-brand-mark",
      titleClass: "studio-brand-title",
      brandHref: "./projects.html",
      brandLabel: "STL Generators",
      brandTooltip: null,
      brandMark: "⬡",
      brandTitle: "3D STL Stúdió",
      brandTitleTag: "span",
      backClass: "studio-parent-back",
      backLabel: null,
      backHref: null,
      backAriaLabel: null,
      wrapperClass: "",
      ...options
    };
    requiredText(this.options.headerClass, "headerClass");
    requiredText(this.options.brandClass, "brandClass");
    requiredText(this.options.brandHref, "brandHref");
    requiredText(this.options.brandLabel, "brandLabel");
    requiredText(this.options.brandTitle, "brandTitle");
    if (Boolean(this.options.backLabel) !== Boolean(this.options.backHref)) {
      throw new TypeError("PlatformHeader: backLabel and backHref must be supplied together.");
    }
  }

  render() {
    const o = this.options;
    const brand = `<a class="${escapeHtml(o.brandClass)}" href="${escapeHtml(o.brandHref)}" aria-label="${escapeHtml(o.brandLabel)}"${o.brandTooltip ? ` title="${escapeHtml(o.brandTooltip)}"` : ""}><span class="${escapeHtml(o.markClass)}" aria-hidden="true">${escapeHtml(o.brandMark)}</span><span class="studio-brand-copy"><strong>STL Generators</strong><small>Studio <i>Beta</i></small></span></a>`;
    const brandContent = o.wrapperClass
      ? `<div class="${escapeHtml(o.wrapperClass)}">${brand}</div>`
      : brand;
    const back = o.backLabel
      ? `<a class="${escapeHtml(o.backClass)}" href="${escapeHtml(o.backHref)}"${o.backAriaLabel ? ` aria-label="${escapeHtml(o.backAriaLabel)}"` : ""}>← ${escapeHtml(o.backLabel)}</a>`
      : "";
    return `<header class="${escapeHtml(o.headerClass)}">${brandContent}${back}</header>`;
  }

  mount(target) {
    const host = typeof target === "string" ? document.querySelector(target) : target;
    if (!host) throw new Error("PlatformHeader: mount target was not found.");
    const template = document.createElement("template");
    template.innerHTML = this.render().trim();
    const header = template.content.firstElementChild;
    host.replaceWith(header);
    return header;
  }
}

export function mountPlatformHeader(options, target = "[data-platform-header]") {
  return new PlatformHeader(options).mount(target);
}
