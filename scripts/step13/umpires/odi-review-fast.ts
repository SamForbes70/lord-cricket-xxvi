/**
 * MEASURING ONLY, imported before anything else: a load hook that can leave out the SHA-256 of each state, event and trace in this
 * process, as scripts/moments/odi-measure.ts does. No ball reads one. The trial's `check` plays matches both ways and compares them.
 */
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
const fast = globalThis as { lcNoStateHash?: boolean };
registerHooks({
  load(url, context, next) {
    if (!url.endsWith("/packages/simulation/dist/determinism.js")) return next(url, context);
    const source = readFileSync(new URL(url), "utf8"), from = "return sha256Hex(canonicalStateBytes(value));";
    if (source.split(from).length !== 2) throw new Error("HASH_HOOK");
    return { format: "module", shortCircuit: true, source: source.replace(from, `return globalThis.lcNoStateHash ? "${"0".repeat(64)}" : sha256Hex(canonicalStateBytes(value));`) };
  },
});
export function withoutHashes<T>(f: () => T): T { fast.lcNoStateHash = true; try { return f(); } finally { fast.lcNoStateHash = false; } }
