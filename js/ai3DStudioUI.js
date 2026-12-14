/**
 * AI 3D Studio visual prototype.
 * Local image preview and prompt editing only; no upload, inference, queue or billing.
 */
export function initAi3DStudioUI(app = null) {
  const nav = document.getElementById("navAi3DBtn");
  const aiWorkspace = document.getElementById("ai3dWorkspace");
  const classicWorkspace = document.getElementById("classicStudioWorkspace");
  const toolbarUpload = document.querySelector(".toolbar-strip .upload-btn");
  const toolbarInfo = document.querySelector(".toolbar-strip .active-selection-info");
  const toolbarProjects = document.getElementById("projectsToolbarBtn");
  const toolbarInspector = document.getElementById("toggleInspectorBtn");
  const toolbarShapes = document.getElementById("navShapesBtn");
  const dashboardHome = document.getElementById("dashboardHome");
  const workspaceRoot = document.getElementById("workspaceRoot");
  const imageInput = document.getElementById("ai3dImageInput");
  const preview = document.getElementById("ai3dImagePreview");
  const fileName = document.getElementById("ai3dFileName");
  const removeImage = document.getElementById("ai3dRemoveImage");
  const prompt = document.getElementById("ai3dPrompt");
  const promptCount = document.getElementById("ai3dPromptCount");
  let previewUrl = null;
  let selectedImageFile = null;

  const viewHistory = window.__studioViewHistory || (window.__studioViewHistory = []);
  const setAiMode = (enabled) => {
    const current = aiWorkspace && !aiWorkspace.hidden ? "ai" : (dashboardHome && !dashboardHome.hidden ? "home" : "classic");
    if (enabled && current !== "ai") {
      const currentMode = document.getElementById("navEmbossBtn")?.classList.contains("is-active") ? "emboss" : "lithophane";
      viewHistory.push({ view: current, mode: currentMode });
    }
    if (dashboardHome) dashboardHome.hidden = true;
    if (workspaceRoot) workspaceRoot.hidden = false;
    if (aiWorkspace) aiWorkspace.hidden = !enabled;
    if (classicWorkspace) classicWorkspace.hidden = enabled;
    [toolbarUpload, toolbarInfo, toolbarProjects, toolbarInspector, toolbarShapes].forEach((el) => {
      if (el) el.hidden = enabled;
    });
    nav?.classList.toggle("is-active", enabled);
    document.getElementById("navLithophaneBtn")?.classList.toggle("is-active", false);
    document.getElementById("navEmbossBtn")?.classList.toggle("is-active", false);
  };

  nav?.addEventListener("click", () => setAiMode(true));
  document.getElementById("navLithophaneBtn")?.addEventListener("click", () => setAiMode(false));
  document.getElementById("navEmbossBtn")?.addEventListener("click", () => setAiMode(false));
  document.getElementById("navShapesBtn")?.addEventListener("click", () => setAiMode(false));
  document.getElementById("navProjectsBtn")?.addEventListener("click", () => setAiMode(false));

  const renderSelectedImage = (file) => {
    selectedImageFile = file || null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    if (!file) {
      if (preview) {
        preview.removeAttribute("src");
        preview.hidden = true;
      }
      document.getElementById("ai3dUploadDrop")?.classList.remove("has-image");
      if (fileName) fileName.textContent = "";
      if (removeImage) removeImage.hidden = true;
      return;
    }
    previewUrl = URL.createObjectURL(file);
    if (preview) {
      preview.src = previewUrl;
      preview.hidden = false;
    }
    document.getElementById("ai3dUploadDrop")?.classList.add("has-image");
    if (fileName) fileName.textContent = file.name;
    if (removeImage) removeImage.hidden = false;
  };

  if (app) {
    app.getAdditionalHistoryState = () => ({
      prompt: prompt?.value || "",
      imageFile: selectedImageFile
    });
    app.restoreAdditionalHistoryState = (snapshot = {}) => {
      if (prompt) prompt.value = snapshot.prompt || "";
      if (promptCount) promptCount.textContent = (prompt?.value.length || 0) + " / 1200";
      if (imageInput) imageInput.value = "";
      renderSelectedImage(snapshot.imageFile || null);
    };
  }

  imageInput?.addEventListener("change", () => {
    const file = imageInput.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12 * 1024 * 1024) {
      imageInput.value = "";
      if (fileName) fileName.textContent = "JPG, PNG vagy WebP kép szükséges (max. 12 MB).";
      return;
    }
    renderSelectedImage(file);
    app?.undoManager?.record("AI referencia-kép módosítása");
  });

  removeImage?.addEventListener("click", () => {
    if (imageInput) imageInput.value = "";
    renderSelectedImage(null);
    app?.undoManager?.record("AI referencia-kép eltávolítása");
  });

  // The app shell may process ?open=ai before this module attaches the click listener.
  // Re-apply the deep-linked view now so the dedicated AI workspace is actually shown.
  if (new URLSearchParams(window.location.search).get("open") === "ai") setAiMode(true);

  prompt?.addEventListener("input", () => {
    if (promptCount) promptCount.textContent = prompt.value.length + " / 1200";
  });
  prompt?.addEventListener("change", () => {
    app?.undoManager?.record("AI leírás módosítása");
  });

  document.querySelectorAll("[data-ai3d-example]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!prompt) return;
      prompt.value = button.dataset.ai3dExample || "";
      prompt.dispatchEvent(new Event("input", { bubbles: true }));
      prompt.focus();
      app?.undoManager?.record("AI mintaszöveg beillesztése");
    });
  });
}
