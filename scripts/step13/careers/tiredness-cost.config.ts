/** For scripts/step13/careers/tiredness-cost.ts only: lets it start a match with tired bowlers, before the game itself can. */
import { defineConfig } from "vite";

const swap = (code: string, from: string, to: string) => { if (code.split(from).length !== 2) throw new Error(`NOT_FOUND_ONCE ${from}`); return code.replace(from, to); };
export default defineConfig({
  plugins: [{
    name: "look-starts-bowlers-tired",
    transform: (code, id) => (id.endsWith("/simulation/dist/roster-t20-review-match.js")
      ? swap(swap(code, "map((id) => [id, 0])", "map((id) => [id, globalThis.lookTired?.[id] ?? 0])"), "if (kind === \"INNINGS_STARTED\")",
        "for (const id of Object.keys(c.fatigueBp)) c.fatigueBp[id] = Math.max(c.fatigueBp[id], globalThis.lookTired?.[id] ?? 0);\n    if (kind === \"INNINGS_STARTED\")") : null),
  }],
});
