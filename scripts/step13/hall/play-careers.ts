/**
 * Plays new three-tier careers for the Hall of Fame's tier factors (docs/pavilion/step13/HALL_OF_FAME_TIER_FACTORS.md).
 *
 *   NODE_OPTIONS=--max-old-space-size=4096 [WORLD=V27] node --import tsx scripts/step13/hall/play-careers.ts <dir> <seasons> <name>...
 *
 * Each career is the game's own: world state V26 (or, with WORLD=V27, V27 as section 6 registers) with the default names, played day by day, closed with the computer's
 * renewals, the managed club dropping out of every auction lot. The seed is `lcxxvi-hof3-<name>`. Every day is saved to a
 * store on disk, `<dir>/<name>/store`, as the game saves it. The finished state of seasons 1, 4 and 8 is kept as
 * `<dir>/<name>/season-<n>.json` for tier-factors-measure.ts. Nothing is written to the repository.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { PERSISTENT_WORLD_STATE_V26_VERSION, PERSISTENT_WORLD_STATE_V27_VERSION, type TieredAuctionDecision, type TieredMatchDayState, type TieredOpeningState } from "@lcxxvi/contracts/tiered";
import { adviseTieredPressV1 } from "@lcxxvi/ai";
import { captainReviews } from "@lcxxvi/ai/review-captain";
import { TieredWorldRepository } from "@lcxxvi/persistence/tiered";
import { runTieredAuction } from "@lcxxvi/simulation/auction";
import * as sim from "@lcxxvi/simulation/tiered";
import { DiskTieredWorldStore } from "../../step5/disk-tiered-store.js";

const [dir, seasons, ...names] = process.argv.slice(2);
if (!dir || !seasons || names.length === 0) throw new Error("usage: play-careers.ts <dir> <seasons> <name>...");
const read = (name: string) => new Uint8Array(readFileSync(new URL(`../../../packages/data/worlds/${name}`, import.meta.url)));
const { world, nationPack } = sim.verifyTieredWorldBytes(
  read("fictional-tiers-24-01.json"), JSON.parse(Buffer.from(read("fictional-tiers-24-01.manifest.json")).toString("utf8")), read("fictional-nations-08-01.json"),
);
const abilities = sim.verifyTieredAbilitiesBytes(read("namesake-abilities-24-01.json"), world);
const newest = process.env.WORLD === "V27", reviewer = newest ? { reviewCaptain: captainReviews } : {};
const officer = adviseTieredPressV1, OWNER = "hof3", AT = "2027-03-01T00:00:00.000Z";
const turn = async () => { await new Promise<void>((resolve) => setImmediate(resolve)); };

for (const name of names) {
  const home = `${dir}/${name}`, saveId = `tiered-${name}`, base = { saveId, kind: "AUTO" as const, title: name, ownerId: OWNER, updatedAt: AT };
  mkdirSync(home, { recursive: true });
  const repo = new TieredWorldRepository(new DiskTieredWorldStore(`${home}/store`));
  let clock = 1_000;
  const lease = async () => { clock += 1; if (!(await repo.acquireLease(saveId, OWNER, clock))) throw new Error("lease"); return clock; };
  const made = sim.createNewTieredWorldState({
    worldId: `world-hof3-${name}`, careerId: `career-hof3-${name}`, baseSeed: `lcxxvi-hof3-${name}`, startDate: "2027-03-01", world, nationPack, controlledTeamId: "team-12",
    worldStateVersion: newest ? PERSISTENT_WORLD_STATE_V27_VERSION : PERSISTENT_WORLD_STATE_V26_VERSION, nameLayer: "V2", abilities,
  });
  await repo.commit({ ...base, expectedRevision: null, state: made.state, now: await lease(), rosterPacks: [made.seasonPack] });
  let opening = made.state as TieredOpeningState;
  for (let season = 1; season <= Number(seasons); season += 1) {
    const began = Date.now();
    let state = opening as sim.TieredCareerSaveState;
    while (!sim.isTieredSeasonFinished(state)) {
      const step = await sim.playTieredWorldToNextMatchDayAsync({ state, nationPack, pressOfficer: officer, ...reviewer }, turn);
      await repo.commit({ ...base, expectedRevision: state.revision, state: step.state, now: await lease(), archives: step.archives, rosterPacks: step.rosterPacks });
      state = step.state;
    }
    const finished = state as TieredMatchDayState;
    if ([1, 4, 8].includes(season)) writeFileSync(`${home}/season-${season}.json`, JSON.stringify(finished));
    const setup = sim.previewTieredRenewals({ state: finished, nationPack, pressOfficer: officer });
    const renewals = { decisions: setup.candidates.map((c) => [c.player.playerId, c.suggestedKeep ? c.preferredTermSeasons : 0] as [string, number]) };
    const decisions: TieredAuctionDecision[] = [];
    const auction = sim.previewTieredAuction({ state: finished, nationPack, auction: { run: runTieredAuction, decisions }, renewals, pressOfficer: officer }).setup;
    while (!runTieredAuction(auction, decisions).complete) decisions.push("D");
    const closed = sim.closeTieredWorldSeason({ state: finished, nationPack, auction: { run: runTieredAuction, decisions }, renewals, pressOfficer: officer });
    await repo.commit({ ...base, expectedRevision: finished.revision, state: closed.state, now: await lease(), completedRecords: [closed.completedRecord], digestSets: [closed.digestSet] });
    opening = closed.state;
    console.error(`${name} season ${season}: ${Math.round((Date.now() - began) / 1000)} s`);
  }
}
