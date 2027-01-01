/**
 * Mark F5 of docs/pavilion/step13/HALL_OF_FAME_TIER_FACTORS.md: real players who changed tier between two seasons,
 * their form in the higher tier against the lower, with the frozen factors and with none.
 *
 *   node --import tsx scripts/step13/hall/movers-check.ts <store>=<save id>...
 */
import { TieredWorldRepository, tieredSaveOpening } from "@lcxxvi/persistence/tiered";
import { PAVILION_FIRST_SEASON_PAR, pavilionFeats, pavilionMeasure, pavilionPar, pavilionTierFactors, type PavilionFeat, type PavilionPar } from "@lcxxvi/projections";
import { DiskTieredWorldStore } from "../../step5/disk-tiered-store.js";
import { storedSeasons } from "./career-seasons.js";

type Sum = { points: number; weight: number }; type Line = { tier: number; sample: number; form: Sum };
const none = (): Sum => ({ points: 0, weight: 0 }), disciplines = ["BATTING", "BOWLING"] as const;
const totals = new Map<string, { high: Sum; low: Sum; players: number }>();
for (const source of process.argv.slice(2)) {
  const [root, saveId] = source.split("=") as [string, string];
  const { version, club: levels } = pavilionTierFactors(tieredSaveOpening((await new TieredWorldRepository(new DiskTieredWorldStore(root)).load(saveId))!.state).worldStateVersion);
  console.log(`${saveId} ${version}`);
  let pars: PavilionPar[] = [1, 2, 3].map((t) => levels[`tier-${t}`]?.firstPar ?? PAVILION_FIRST_SEASON_PAR), before = new Map<string, Line>();
  for await (const season of storedSeasons(root, saveId, () => false)) {
    const now = new Map<string, Line>(), feats: PavilionFeat[][] = [[], [], []];
    for (const match of season.clubs) {
      const tier = Number(match.level!.slice(-1));
      for (const f of pavilionFeats(match, undefined)) {
        feats[tier - 1]!.push(f);
        if (f.discipline !== "BATTING" && f.discipline !== "BOWLING") continue;
        const key = `${f.discipline} ${f.playerId}`, line = now.get(key) ?? { tier, sample: 0, form: none() }, [points, weight] = pavilionMeasure(f, pars[tier - 1]!);
        line.form.points += Number(points); line.form.weight += Number(weight); line.sample += f.sample;
        now.set(key, line);
      }
    }
    for (const [key, line] of now) {
      const was = before.get(key), d = key.split(" ")[0]!, least = d === "BATTING" ? 8 : 120;
      if (!was || was.tier === line.tier || was.sample < least || line.sample < least) continue;
      const [high, low] = line.tier < was.tier ? [line, was] : [was, line];
      for (const way of ["with", "without"]) {
        const id = `${d} ${way} ${line.tier < was.tier ? "up" : "down"}`, t = totals.get(id) ?? { high: none(), low: none(), players: 0 };
        for (const [to, from] of [[t.high, high], [t.low, low]] as const) {
          const factor = way === "with" && from.form.points > 0 ? levels[`tier-${from.tier}`]!.factors[d as "BATTING"] / 1000 : 1;
          to.points += from.form.points * factor; to.weight += from.form.weight;
        }
        t.players += 1;
        totals.set(id, t);
      }
    }
    pars = pars.map((par, i) => pavilionPar(feats[i]!, par));
    before = now;
  }
}
const ratio = (id: string) => { const t = totals.get(id)!; return (1000 * (t.high.points / t.high.weight)) / (t.low.points / t.low.weight); };
for (const d of disciplines) {
  const level = (way: string) => (ratio(`${d} ${way} up`) + ratio(`${d} ${way} down`)) / 2, w = level("with"), o = level("without");
  console.log(`F5 ${Math.abs(w - 1000) <= 60 && Math.abs(w - 1000) < Math.abs(o - 1000) ? "PASS" : "FAIL"} ${d}: with factors ${w.toFixed(0)} (up ${ratio(`${d} with up`).toFixed(0)}, down ${ratio(`${d} with down`).toFixed(0)}), without ${o.toFixed(0)}; ${totals.get(`${d} with up`)!.players} went up, ${totals.get(`${d} with down`)!.players} went down`);
}
