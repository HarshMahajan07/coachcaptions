let enginePromise: Promise<typeof import("@tscaps/engine")> | null = null;
let runtimeReady: Promise<void> | null = null;

function yieldToMain(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

async function configureRuntime(): Promise<void> {
  if (runtimeReady) return runtimeReady;
  runtimeReady = (async () => {
    const { env } = await import("@huggingface/transformers");
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    const wasm = env.backends.onnx.wasm;
    if (!wasm) throw new Error("This browser cannot run in-browser transcription.");
    wasm.wasmPaths = `${window.location.origin}/ort/`;
    wasm.proxy = false;
    wasm.numThreads = typeof crossOriginIsolated === "boolean" && crossOriginIsolated ? 4 : 1;
  })();
  return runtimeReady;
}

export function loadEngine(): Promise<typeof import("@tscaps/engine")> {
  if (!enginePromise) {
    enginePromise = configureRuntime().then(() => import("@tscaps/engine"));
  }
  return enginePromise;
}

export { yieldToMain };
