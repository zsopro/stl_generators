/**
 * Shared module-worker runner: request ids, progress reporting, cancellation
 * and a main-thread fallback whenever a worker cannot be started or fails.
 *
 * Protocol: the client posts { id, type: "request", payload } and may post
 * { id, type: "cancel" }; the worker answers with { id, type: "progress" },
 * { id, type: "result", result } or { id, type: "error", message, name }.
 */

let sequence = 0;

export function createAbortError(message = "A feladat megszakadt.") {
  return Object.assign(new Error(message), { name: "AbortError" });
}

/**
 * Runs one task in a worker. `createWorker` builds the Worker (so the caller
 * owns the module URL), `fallback(reason)` runs the same task on the main
 * thread. Without a fallback a missing worker rejects instead.
 */
export function runWorkerTask({
  createWorker, payload = null, transfer = [], fallback = null,
  onProgress = () => {}, signal = null, taskName = "worker-task",
  errorMessage = "A háttérszálas feldolgozás sikertelen."
} = {}) {
  if (signal?.aborted) return Promise.reject(createAbortError());
  const id = `${taskName}-${++sequence}-${Date.now().toString(36)}`;
  const runFallback = reason => {
    if (!fallback) return Promise.reject(new Error(reason || errorMessage));
    if (signal?.aborted) return Promise.reject(createAbortError());
    return Promise.resolve(fallback(reason)).then(result => {
      if (signal?.aborted) throw createAbortError();
      return result;
    });
  };
  if (typeof Worker === "undefined") return runFallback("A böngésző nem támogatja a Web Workert.");

  return new Promise((resolve, reject) => {
    let worker = null, settled = false;
    const cleanup = () => {
      signal?.removeEventListener("abort", abort);
      if (!worker) return;
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
      worker = null;
    };
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      cleanup();
      error ? reject(error) : resolve(result);
    };
    const recover = reason => {
      if (settled) return;
      settled = true;
      cleanup();
      runFallback(reason).then(result => resolve(result), error => reject(error));
    };
    function abort() {
      try { worker?.postMessage({ id, type: "cancel" }); } catch { /* already gone */ }
      finish(createAbortError());
    }
    try { worker = createWorker(); } catch (error) { recover("A háttérszál nem indítható: " + (error?.message || String(error))); return; }
    signal?.addEventListener("abort", abort, { once: true });
    worker.onmessage = event => {
      const message = event.data || {};
      if (message.id !== id) return;
      if (message.type === "progress") { onProgress(message); return; }
      if (message.type === "result") finish(null, message.result);
      else if (message.name === "AbortError") finish(createAbortError(message.message));
      // A task that failed inside the worker usually fails on the main thread
      // too, so its message is reported rather than silently retried.
      else finish(new Error(message.message || errorMessage));
    };
    worker.onerror = event => recover(event?.message || "A háttérszál hibát jelzett.");
    try { worker.postMessage({ id, type: "request", payload }, transfer); }
    catch (error) { recover("Az adatok nem adhatók át a háttérszálnak: " + (error?.message || String(error))); }
  });
}

/**
 * Worker side of the protocol: `run(payload, context)` gets a `report()` for
 * progress, `isCancelled()` and a `transfer` array it may fill with buffers.
 */
export function handleWorkerTask(run, scope = self) {
  const cancelled = new Set();
  scope.onmessage = async event => {
    const message = event.data || {}, id = message.id;
    if (message.type === "cancel") { cancelled.add(id); return; }
    if (message.type !== "request") return;
    const transfer = [];
    const isCancelled = () => cancelled.has(id);
    try {
      const result = await run(message.payload, {
        report: (stage, progress, detail) => scope.postMessage({ id, type: "progress", stage, progress, detail }),
        isCancelled, transfer,
        throwIfCancelled: () => { if (isCancelled()) throw createAbortError(); }
      });
      if (isCancelled()) throw createAbortError();
      scope.postMessage({ id, type: "result", result }, transfer);
    } catch (error) {
      scope.postMessage({ id, type: "error", message: error?.message || String(error), name: error?.name || "Error" });
    } finally {
      cancelled.delete(id);
    }
  };
}
