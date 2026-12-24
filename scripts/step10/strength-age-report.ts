/**
 * Plan step 10, stage 10B (docs/pavilion/step10/STAGE10B_BALANCE_REPORT.md): the strength and age report offline, by the
 * same pure function as the Player Editor's. Not a game path; it reads files and prints, and writes nothing.
 *
 *   node --import tsx scripts/step10/strength-age-report.ts [--base tiers|eight] [--set <edit set.json>] [--json]
 *
 * With no arguments it reports both shipped worlds. `--set` takes a player edit set (LC_PLAYER_EDIT_SET_V1) or a world
 * edit set (LC_WORLD_EDIT_SET_V1), checks it as the game does and reports the world it makes; its base is its own.
 * Flags warn only: the exit code is 0 with or without them.
 */
import { readFileSync } from "node:fs";
import type { WorldPack } from "@lcxxvi/contracts";
import type { NationPack } from "@lcxxvi/contracts/tiered";
import { TIERED_WORLD_INITIAL_TIER_TEAM_IDS } from "@lcxxvi/data/tiered";
import { verifyPlayerEditSet } from "@lcxxvi/simulation";
import { strengthAndAgeReport, type BalanceReport } from "@lcxxvi/simulation/balance";
import { ratingEditedPlayerIds, verifyWorldEditSet, worldEditSeasonCloseCeiling, wrapPlayerEditSet } from "@lcxxvi/simulation/tiered";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const readJson = (path: string | URL): unknown => JSON.parse(readFileSync(path, "utf8"));
const PACKS = { tiers: "fictional-tiers-24-01", eight: "fictional-eight-01" } as const;
const tiersOf = (id: string) => (id === PACKS.tiers ? { tiers: TIERED_WORLD_INITIAL_TIER_TEAM_IDS } : {});
const pack = (id: string) => readJson(new URL(`../../packages/data/worlds/${id}.json`, import.meta.url));

function reportOnSet(path: string): { title: string; report: BalanceReport } {
  const raw = readJson(path) as { baseWorldPackId?: string; worldEditSetVersion?: string; label?: string };
  if (raw.baseWorldPackId !== PACKS.tiers && raw.baseWorldPackId !== PACKS.eight) throw new Error("The file is not an edit set over a shipped world.");
  const base = pack(raw.baseWorldPackId) as WorldPack;
  const nations = raw.baseWorldPackId === PACKS.tiers ? (pack("fictional-nations-08-01") as NationPack) : null;
  const { set, world } = verifyWorldEditSet(raw.worldEditSetVersion ? raw : wrapPlayerEditSet(verifyPlayerEditSet(raw, base).set), base, nations);
  const ratingCeiling = worldEditSeasonCloseCeiling({ mode: set.mode, ratingEdited: ratingEditedPlayerIds(base, set.players).length > 0 });
  return { title: `${set.label} (edit set on ${set.baseWorldPackId})`, report: strengthAndAgeReport(world, { ...tiersOf(set.baseWorldPackId), ratingCeiling }) };
}

function print(title: string, report: BalanceReport): void {
  console.log(`\n${title}`);
  for (const tier of report.tiers) {
    console.log(`Tier ${tier.tier}: top 11 mean ${tier.top11Mean.toFixed(1)}, SD ${tier.top11Sd.toFixed(1)}, leader ${tier.leaderTeamId}, lead ${tier.lead} (${tier.leadOverMean.toFixed(1)} over the mean), mean top 15 age ${tier.meanAge.toFixed(1)}; five seasons on (expected) leader ${tier.fiveSeasonsLeaderTeamId}, lead ${tier.fiveSeasonsLead}`);
    console.table(Object.fromEntries(tier.clubs.map(({ teamId, ...club }) => [teamId, { ...club, top15MeanAge: Number(club.top15MeanAge.toFixed(1)) }])));
  }
  console.log(report.flags.length === 0 ? "No flags." : report.flags.map((flag) => `Flag ${flag.code}: ${flag.message}`).join("\n"));
}

const setPath = argValue("--set");
const base = argValue("--base");
if (base !== undefined && !(base in PACKS)) throw new Error("--base is tiers or eight.");
const results = setPath
  ? [reportOnSet(setPath)]
  : (base ? [PACKS[base as keyof typeof PACKS]] : Object.values(PACKS)).map((id) => ({ title: `${id} (shipped)`, report: strengthAndAgeReport(pack(id) as WorldPack, tiersOf(id)) }));
if (process.argv.includes("--json")) console.log(JSON.stringify(results, null, 2));
else for (const { title, report } of results) print(title, report);
