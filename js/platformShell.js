/** Shared responsive navigation shell for the platform entry point. */
export function bindPlatformShell() {
  const menuButton = document.getElementById("menuToggleBtn");
  const drawer = document.getElementById("appMenuDrawer");
  const backdrop = document.getElementById("appMenuBackdrop");
  const closeButton = document.getElementById("closeAppMenuBtn");

  const setOpen = (open, { restoreFocus = false } = {}) => {
    drawer?.classList.toggle("is-open", open);
    backdrop?.classList.toggle("is-visible", open);
    menuButton?.setAttribute("aria-expanded", String(open));
    drawer?.setAttribute("aria-hidden", String(!open));
    if (restoreFocus) menuButton?.focus();
    if (open) {
      const firstAction = drawer?.querySelector("button:not([disabled]),a[href],select");
      firstAction?.focus({ preventScroll: true });
    }
  };

  menuButton?.addEventListener("click", () => setOpen(true));
  closeButton?.addEventListener("click", () => setOpen(false, { restoreFocus: true }));
  backdrop?.addEventListener("click", () => setOpen(false, { restoreFocus: true }));

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && drawer?.classList.contains("is-open")) {
      setOpen(false, { restoreFocus: true });
      return;
    }
    if (event.key !== "Tab" || !drawer?.classList.contains("is-open")) return;
    const items = [...drawer.querySelectorAll("button:not([disabled]),a[href],select,[tabindex]:not([tabindex='-1'])")]
      .filter((element) => element.getClientRects().length);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  });

  return setOpen;
}
