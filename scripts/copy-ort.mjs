import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sourceCandidates = [
  join(root, "node_modules", "@huggingface", "transformers", "node_modules", "onnxruntime-web", "dist"),
  join(root, "node_modules", "onnxruntime-web", "dist"),
];
const source = sourceCandidates.find((candidate) => existsSync(candidate));
const destination = join(root, "public", "ort");

if (!source) {
  console.warn("onnxruntime-web is not installed yet; skipping WASM copy.");
  process.exit(0);
}

mkdirSync(destination, { recursive: true });

for (const name of readdirSync(source)) {
  if (name.endsWith(".wasm") || name.endsWith(".mjs")) {
    cpSync(join(source, name), join(destination, name));
  }
}
