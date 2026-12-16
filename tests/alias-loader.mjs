import { statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = path.join(root, "src");
const serverOnlyStub = path.join(root, "tests", "stubs", "server-only.mjs");

function isFile(file) {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

/** Resolve alias "@/..." dan stub "server-only" untuk test Node. */
export async function resolve(specifier, context, nextResolve) {
  if (specifier === "server-only") {
    return { url: pathToFileURL(serverOnlyStub).href, shortCircuit: true };
  }

  if (specifier.startsWith("@/")) {
    const base = path.join(srcRoot, specifier.slice(2));
    const candidates = [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      `${base}.js`,
      path.join(base, "index.ts"),
      path.join(base, "index.tsx"),
    ];
    const found = candidates.find(isFile);
    if (found) return { url: pathToFileURL(found).href, shortCircuit: true };
  }

  return nextResolve(specifier, context);
}
