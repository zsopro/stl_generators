/**
 * Shared, non-modal feedback for longer-running user operations.
 * The status stays inside the workspace; it never blocks the editor or opens a popup.
 */
let host = null;
let activeOperation = null;
let sequence = 0;

function ensureHost() {
  // The state machine is also exercised in Node.js; DOM rendering is browser-only.
  if (typeof document === "undefined") return null;
  if (host?.isConnected) return host;
  const editor = document.querySelector(".editor-main");
  if (!editor) return null;
  host = document.createElement("section");
  host.className = "operation-feedback";
  host.hidden = true;
  host.setAttribute("role", "status");
  host.setAttribute("aria-live", "polite");
  host.setAttribute("aria-atomic", "true");
  host.innerHTML = `
    <span class="operation-feedback-icon" aria-hidden="true"></span>
    <span class="operation-feedback-copy">
      <strong class="operation-feedback-title"></strong>
      <span class="operation-feedback-detail"></span>
    </span>
    <span class="operation-feedback-progress" hidden>
      <span></span>
    </span>
  `;
  const toolbar = editor.querySelector(".toolbar-strip");
  if (toolbar?.parentNode) toolbar.insertAdjacentElement("afterend", host);
  else editor.prepend(host);
  return host;
}

function render(state) {
  const element = ensureHost();
  if (!element) return;
  element.hidden = !state;
  element.dataset.state = state?.status || "";
  if (!state) return;
  element.querySelector(".operation-feedback-title").textContent = state.title;
  element.querySelector(".operation-feedback-detail").textContent = state.detail || "";
  const icon = element.querySelector(".operation-feedback-icon");
  icon.textContent = state.status === "success" ? "✓" : state.status === "error" ? "!" : "";
  const progress = element.querySelector(".operation-feedback-progress");
  progress.hidden = state.status !== "running" || state.progress == null;
  if (!progress.hidden) {
    progress.setAttribute("role", "progressbar");
    progress.setAttribute("aria-valuemin", "0");
    progress.setAttribute("aria-valuemax", "100");
    progress.setAttribute("aria-valuenow", String(state.progress));
    progress.firstElementChild.style.width = `${state.progress}%`;
  }
}

export function startOperation({ title, detail = "A művelet elindult.", progress = null } = {}) {
  const id = ++sequence;
  activeOperation = { id, status: "running", title: title || "Folyamatban", detail, progress };
  render(activeOperation);
  return {
    update(next = {}) {
      if (activeOperation?.id !== id || activeOperation.status !== "running") return false;
      activeOperation = { ...activeOperation, ...next, status: "running" };
      render(activeOperation);
      return true;
    },
    complete(next = {}) {
      if (activeOperation?.id !== id || activeOperation.status !== "running") return false;
      activeOperation = { ...activeOperation, ...next, status: "success", progress: null };
      render(activeOperation);
      return true;
    },
    fail(error, next = {}) {
      if (activeOperation?.id !== id || activeOperation.status !== "running") return false;
      activeOperation = {
        ...activeOperation, ...next, status: "error", progress: null,
        detail: next.detail || (error?.message ? `Hiba: ${error.message}` : "A művelet nem sikerült.")
      };
      render(activeOperation);
      return true;
    }
  };
}

export function clearOperationFeedback() {
  activeOperation = null;
  render(null);
}

export function getOperationFeedbackState() {
  return activeOperation ? { ...activeOperation } : null;
}
