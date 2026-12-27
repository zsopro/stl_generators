import { renderPlatformBrand } from "./PlatformBrand.js";

/** Shared platform header renderer. */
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
      brandHref: "./projects.html?view=workshop",
      brandLabel: "STL Generators",
      brandTooltip: null,
      brandMark: "⬡",
      brandTitle: "3D STL Stúdió",
      brandTitleTag: "span",
      backClass: "studio-parent-back",
      backLabel: null,
      backHref: null,
      backAriaLabel: null,
      adminLabel: null,
      adminHref: null,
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
    if (Boolean(this.options.adminLabel) !== Boolean(this.options.adminHref)) {
      throw new TypeError("PlatformHeader: adminLabel and adminHref must be supplied together.");
    }
  }

  render() {
    const o = this.options;
    const brand = renderPlatformBrand({ href:o.brandHref, label:o.brandLabel, name:o.brandName || "STL Generators", studio:o.studioLabel || "Studio", beta:o.betaLabel || "Beta", showStudio:o.showStudio !== false, showBeta:o.showBeta !== false, markSize:o.markSize || "44px", nameSize:o.nameSize || "19px", studioSize:o.studioSize || "14px", betaSize:o.betaSize || "10px", betaBackground:o.betaBackground || "#8128df", betaColor:o.betaColor || "#fff" }, { brandClass:o.brandClass, markClass:o.markClass, copyClass:"studio-brand-copy" });
    const brandContent = o.wrapperClass
      ? `<div class="${escapeHtml(o.wrapperClass)}">${brand}</div>`
      : brand;
    const back = o.backLabel
      ? `<a class="${escapeHtml(o.backClass)}" href="${escapeHtml(o.backHref)}"${o.backAriaLabel ? ` aria-label="${escapeHtml(o.backAriaLabel)}"` : ""}>← ${escapeHtml(o.backLabel)}</a>`
      : "";
    const admin = o.adminLabel
      ? `<a class="studio-admin-link" href="${escapeHtml(o.adminHref)}">${escapeHtml(o.adminLabel)}</a>`
      : "";
    return `<header class="${escapeHtml(o.headerClass)}">${brandContent}${back}${admin}</header>`;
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
