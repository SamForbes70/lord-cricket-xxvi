/**
 * For scripts/step13/careers/tiredness-measure.ts only. It lets that program see each match as the career plays it, and play a career in
 * which nobody ever starts a match tired. The game's own files are not changed.
 */
import { defineConfig } from "vite";

const swap = (code: string, from: string, to: string, times = 1) => { if (code.split(from).length !== times + 1) throw new Error(`NOT_FOUND_${times}_TIMES ${from}`); return code.split(from).join(to); };
export default defineConfig({
  plugins: [{
    name: "measure-sees-each-match",
    transform: (code, id) => {
      if (id.endsWith("/simulation/dist/tiered-match.js")) return swap(code, "const baseline = tieredMatchView(session);", "globalThis.measureMatch?.({ session, selectedTeams, input }); const baseline = tieredMatchView(session);", 3);
      if (id.endsWith("/simulation/dist/tiered-recent-work.js")) return swap(code, "const balls = new Map();", "if (globalThis.measureFresh) return new Map(); const balls = new Map();");
      return null;
    },
  }],
});
