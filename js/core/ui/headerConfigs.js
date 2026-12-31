/**
 * Navigation-only configuration for the shared PlatformHeader.
 * Existing CSS class names are preserved so this refactor does not alter appearance.
 */
export const platformHeaderConfigs = Object.freeze({
  brandDefaults: { brandHref: "./projects.html?view=workshop" },
  category: {
    headerClass: "category-topbar studio-site-header",
    brandClass: "category-brand studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "STL Generators",
    brandLabel: "STL Generators",
    backLabel: "Műhely",
    backHref: "./projects.html?view=workshop",
    backClass: "studio-parent-back"
  },
  import: {
    headerClass: "iw-topbar studio-site-header",
    brandClass: "iw-brand studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "Vissza a Háló és nyomtatás-előkészítés kategóriához",
    backLabel: "Háló kategória",
    backHref: "./category.html?category=mesh",
    backClass: "iw-back"
  },
  keychain: {
    headerClass: "top studio-site-header",
    brandClass: "studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "Vissza a Generátorok kategóriához",
    backLabel: "Generátorok",
    backHref: "./category.html?category=generators",
    backClass: "top-back"
  },
  laserImageWizard: {
    headerClass: "wizard-header studio-site-header",
    brandClass: "studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "Vissza a Lézer kategóriához",
    backLabel: "Lézer",
    backHref: "./category.html?category=laser",
    backClass: "wizard-back"
  },
  svgDxfConverter: {
    headerClass: "studio-site-header",
    brandClass: "studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "3D és Lézer Stúdió",
    brandLabel: "Vissza a Műhelyhez",
    backLabel: "Konvertálás",
    backHref: "./category.html?category=convert",
    backClass: "studio-parent-back"
  },
  dxfSvgConverter: {
    headerClass: "studio-site-header",
    brandClass: "studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "3D és Lézer Stúdió",
    brandLabel: "Vissza a Műhelyhez",
    backLabel: "Konvertálás",
    backHref: "./category.html?category=convert",
    backClass: "studio-parent-back"
  },
  laserVector: {
    headerClass: "lv-top studio-site-header",
    brandClass: "lv-brand studio-brand",
    markClass: "lv-brand-mark studio-brand-mark",
    titleClass: "lv-brand-title studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "Vissza a Lézer kategóriához",
    backLabel: "Lézer",
    backHref: "./category.html?category=laser",
    backClass: "lv-back"
  },
  photoRestoration: {
    headerClass: "top studio-site-header",
    brandClass: "studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "STL Generators – Műhely megnyitása",
    backLabel: "Kép",
    backHref: "./category.html?category=image",
    backClass: "top-back",
    adminLabel: "Admin",
    adminHref: "./admin/diagnostic-validation.html"
  },
  parametric3d: {
    headerClass: "topbar studio-site-header",
    brandClass: "brand-lockup studio-brand",
    markClass: "brand-mark studio-brand-mark",
    titleClass: "brand-title studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "Vissza a Generátorok kategóriához",
    backLabel: "Generátorok",
    backHref: "./category.html?category=generators",
    backClass: "parametric-header-back",
    wrapperClass: "topbar-left"
  },
  meshOptimizer: {
    headerClass: "topbar studio-site-header",
    brandClass: "brand-lockup studio-brand",
    markClass: "brand-mark studio-brand-mark",
    titleClass: "brand-title studio-brand-title",
    brandTitle: "3D és Lézer Stúdió",
    brandLabel: "Vissza a Műhelyhez",
    backLabel: "3D optimalizálás",
    backHref: "./category.html?category=optimization",
    backClass: "studio-parent-back"
  },
  uvInspector: {
    headerClass: "topbar studio-site-header",
    brandClass: "brand-lockup studio-brand",
    markClass: "brand-mark studio-brand-mark",
    titleClass: "brand-title studio-brand-title",
    brandTitle: "3D és Lézer Stúdió",
    brandLabel: "Vissza a Műhelyhez",
    backLabel: "Textúrák",
    backHref: "./category.html?category=textures",
    backClass: "studio-parent-back"
  },
  printerCalibration: {
    headerClass: "top studio-site-header",
    brandClass: "studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "Vissza a Nyomtatás kategóriához",
    backLabel: "Nyomtatás",
    backHref: "./category.html?category=printing",
    backClass: "top-back"
  },
  testlab: {
    headerClass: "tl-topbar studio-site-header",
    brandClass: "tl-brand studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "Vissza a Háló kategóriához",
    backLabel: "Háló",
    backHref: "./category.html?category=mesh",
    backClass: "tl-back"
  }
});

export function getPlatformHeaderConfig(pageId) {
  const config = platformHeaderConfigs[pageId];
  if (!config) throw new Error(`Unknown platform header configuration: ${pageId}`);
  return { ...platformHeaderConfigs.brandDefaults, ...config };
}
