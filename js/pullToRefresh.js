/**
 * Mobilos lehúzásos frissítés – külön, kapcsolható gesztus.
 * Csak a felső eszközsávon figyel; a modellasztal OrbitControls eseményeit nem érinti.
 */
const STORAGE_KEY = "studio_3d_pull_to_refresh_v1";
const PULL_THRESHOLD_PX = 78;

function readEnabled() {
  try { return localStorage.getItem(STORAGE_KEY) === "true"; }
  catch (_) { return false; }
}

function writeEnabled(enabled) {
  try { localStorage.setItem(STORAGE_KEY, String(enabled)); }
  catch (_) { /* A tárolási hiba nem akadályozhatja a Studio működését. */ }
}

export function bindPullToRefresh() {
  const toggle = document.getElementById("pullRefreshToggle");
  const topbar = document.querySelector(".topbar");
  if (!toggle || !topbar) return;

  let enabled = readEnabled();
  let startX = 0;
  let startY = 0;
  let tracking = false;
  let triggered = false;

  toggle.checked = enabled;
  toggle.addEventListener("change", () => {
    enabled = toggle.checked;
    writeEnabled(enabled);
  });

  topbar.addEventListener("touchstart", (event) => {
    if (!enabled || event.touches.length !== 1) {
      tracking = false;
      return;
    }
    if (event.target.closest("button, a, input, select, textarea, [role='button']")) {
      tracking = false;
      return;
    }
    const touch = event.touches[0];
    startX = touch.clientX;
    startY = touch.clientY;
    tracking = true;
    triggered = false;
  }, { passive: true });

  topbar.addEventListener("touchmove", (event) => {
    if (!enabled || !tracking || triggered || event.touches.length !== 1) return;
    const touch = event.touches[0];
    const deltaY = touch.clientY - startY;
    const deltaX = Math.abs(touch.clientX - startX);
    if (deltaY <= 0) return;
    if (deltaX > deltaY) {
      tracking = false;
      return;
    }
    if (deltaY >= PULL_THRESHOLD_PX) {
      triggered = true;
      tracking = false;
      window.location.reload();
    }
  }, { passive: true });

  const stopTracking = () => {
    tracking = false;
    triggered = false;
  };
  topbar.addEventListener("touchend", stopTracking, { passive: true });
  topbar.addEventListener("touchcancel", stopTracking, { passive: true });
}
