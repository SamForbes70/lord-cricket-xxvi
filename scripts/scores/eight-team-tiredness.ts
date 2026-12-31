/**
 * How tired players are in the eight-team career, and when: over whole seasons played by the computer, at the moment an
 * eleven is picked and straight after the match day. `node --import tsx scripts/scores/eight-team-tiredness.ts [seasons]`.
 * Reads the shipped world only and writes nothing.
 */
import { readFileSync } from "node:fs";
import type { CareerDayStateV2 } from "../../packages/contracts/src/index.js";
import { advanceCareerDayV2, createCareerDayStateV2, generateSeasonSchedule, simulateOffscreenRound } from "../../packages/simulation/src/index.js";

const seasons = Number(process.argv[2] ?? 2), read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const worldBytes = new Uint8Array(readFileSync(new URL("../../packages/data/worlds/fictional-eight-01.json", import.meta.url)));
const worldManifest = JSON.parse(read("packages/data/worlds/fictional-eight-01.manifest.json")), request = JSON.parse(read("tests/fixtures/season/schedule-request.json"));
const seen = { picked: [] as number[], squad: [] as number[], after: [] as number[] }, gaps: number[] = [];
const tired = (state: CareerDayStateV2) => new Map(state.playerConditions.map((c) => [c.playerId, c.fatigueBp]));
for (let n = 1; n <= seasons; n += 1) {
  const schedule = generateSeasonSchedule({ ...request, seasonSeed: `player-score-tiredness-${n}` });
  let career = createCareerDayStateV2({ careerId: `player-score-tiredness-${n}`, schedule }), last = "";
  for (const round of schedule.rounds) {
    while (career.currentDate < round.matchDayDate) career = advanceCareerDayV2(career).state;
    if (last) gaps.push((Date.parse(round.matchDayDate) - Date.parse(last)) / 86_400_000);
    last = round.matchDayDate;
    const before = tired(career), played = simulateOffscreenRound({ schedule, careerState: career, roundNumber: round.roundNumber, worldBytes, worldManifest });
    seen.squad.push(...before.values());
    for (const s of played.sessions) for (const t of s.setup.teams) for (const id of t.playerIds) seen.picked.push(before.get(id)!);
    career = played.careerState;
    seen.after.push(...tired(career).values());
  }
}
const line = (name: string, all: number[]) => console.log(`${name}: ${all.length} readings, above zero ${all.filter((x) => x > 0).length}, highest ${Math.max(...all)} of 10000`);
line("Places in elevens, when picked", seen.picked);
line("Everyone in a squad, when elevens are picked", seen.squad);
line("Everyone in a squad, straight after a match day", seen.after);
console.log(`Days between rounds: ${Math.min(...gaps)} to ${Math.max(...gaps)}`);
