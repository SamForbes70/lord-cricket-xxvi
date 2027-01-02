import { compareCodePoints } from "@lcxxvi/contracts";
import {
  NATIONALITY_LEDGER_ENTRY_VERSION,
  NationalityLedgerEntrySchema,
  type NationalityLedgerEntry,
  type AnyNationPack,
  type NationId,
  type NationPack,
} from "@lcxxvi/contracts/tiered";
import { createRandomService } from "./determinism.js";
import { isRealNationPack, realFreeAgentNation } from "./tiered-real-nations.js";

/**
 * Plan step 5, stage 3 part B: the nationality ledger (design, section 4.2), in memory. Nationality never changes and
 * player records keep their shape: a player's nation is the nation pack's entry or, for a player created during the
 * career, the ledger's. The ledger is append-only.
 *
 * - A youth prospect takes the home nation of the club whose academy produced it (an emergency youth intake too).
 * - A generated free agent takes a nation from the seeded counter stream when it is created (a minimum-wage top-up
 *   signing, which the economy generates as a free agent for a club, too).
 */
const NATION_IDS: readonly NationId[] = ["nation-01", "nation-02", "nation-03", "nation-04", "nation-05", "nation-06", "nation-07", "nation-08"];

export type CreatedPlayer = Readonly<{
  playerId: string;
  source: "YOUTH_PROSPECT" | "EMERGENCY_YOUTH" | "GENERATED_FREE_AGENT" | "MINIMUM_TOP_UP";
  teamId: string | null;
}>;

function assertNationality(condition: unknown, code: string): asserts condition {
  if (!condition) throw new Error(`LC_TIERED_NATIONALITY_${code}`);
}

/** The seeded nation of a generated player: one draw of the SHA-256 counter stream, addressed by the player id. */
export function generatedPlayerNation(baseSeed: string, seasonNumber: number, playerId: string): NationId {
  const draw = createRandomService().uint32({
    seed: `${baseSeed}:nationality`.slice(0, 256), domain: "WORLD_GENERATION", entityId: playerId, eventOrdinal: seasonNumber, stageName: "nationality", drawIndex: 0,
  });
  return NATION_IDS[draw % NATION_IDS.length]!;
}

/** Owner decision 25, layer 3 (9 December 2026): the size each nation's pool is held near (each starts at 60). */
export const NATION_POOL_TARGET = 60;

/**
 * Owner decision 25, layer 3: the lean toward nations short of players. A created player keeps the nation the design
 * gives it (`designNation`: the academy club's home nation, or the seeded draw) unless that nation already has
 * `NATION_POOL_TARGET` players or more while some nation has fewer. Then it takes a seeded draw among the nations below
 * the target, each weighted by how many players it is short. `counts` are the nations' pool sizes as the caller counts
 * them. One draw of the SHA-256 counter stream, addressed by the player id; no other randomness.
 */
export function leanedPlayerNation(
  designNation: NationId, counts: Readonly<Record<string, number>>, baseSeed: string, seasonNumber: number, playerId: string,
): NationId {
  const short = NATION_IDS.filter((n) => (counts[n] ?? 0) < NATION_POOL_TARGET);
  if ((counts[designNation] ?? 0) < NATION_POOL_TARGET || short.length === 0) return designNation;
  const weights = short.map((n) => NATION_POOL_TARGET - (counts[n] ?? 0));
  const total = weights.reduce((a, b) => a + b, 0);
  let draw = createRandomService().uint32({
    seed: `${baseSeed}:nationality-lean`.slice(0, 256), domain: "WORLD_GENERATION", entityId: playerId, eventOrdinal: seasonNumber, stageName: "nationality-lean", drawIndex: 0,
  }) % total;
  for (let i = 0; i < short.length; i += 1) {
    if (draw < weights[i]!) return short[i]!;
    draw -= weights[i]!;
  }
  return short.at(-1)!;
}

/**
 * Appends an entry for each created player not already in the pack or the ledger, in player id order.
 *
 * With `poolCounts` (each nation's pool at the rollover), each player's nation leans toward nations short of players
 * (`leanedPlayerNation`), and each player given a nation adds one to that nation's count before the next player is
 * drawn. Without it, the stage 3B rule: youth take their club's home nation, generated players the seeded draw.
 *
 * On the real nation pack (world state V28) youth always take their club's country, and a free agent's comes from `realFreeAgentNation`.
 */
export function appendNationalityEntries(
  ledger: readonly NationalityLedgerEntry[],
  created: readonly CreatedPlayer[],
  context: Readonly<{ nationPack: AnyNationPack; baseSeed: string; seasonNumber: number; poolCounts?: Readonly<Record<string, number>> }>,
): NationalityLedgerEntry[] {
  const next = [...ledger];
  const known = new Set([...Object.keys(context.nationPack.nationality), ...ledger.map((e) => e.playerId)]);
  const real = isRealNationPack(context.nationPack) ? context.nationPack : null;
  const counts: Record<string, number> | null = context.poolCounts ? { ...context.poolCounts } : real ? Object.fromEntries(real.nations.map((n) => [n.nationId, n.startingClubPlayers])) : null;
  for (const player of [...created].sort((a, b) => compareCodePoints(a.playerId, b.playerId))) {
    if (known.has(player.playerId)) continue;
    const youth = player.source === "YOUTH_PROSPECT" || player.source === "EMERGENCY_YOUTH";
    const designNation = youth ? context.nationPack.clubHomeNation[player.teamId!] : real ? realFreeAgentNation(real, counts!, context.baseSeed, player.playerId) : generatedPlayerNation(context.baseSeed, context.seasonNumber, player.playerId);
    assertNationality(designNation !== undefined, `NO_HOME_NATION:${player.teamId}`);
    const nationId = counts && !real ? leanedPlayerNation(designNation, counts, context.baseSeed, context.seasonNumber, player.playerId) : designNation;
    if (counts) counts[nationId] = (counts[nationId] ?? 0) + 1;
    next.push(NationalityLedgerEntrySchema.parse({
      ledgerEntryVersion: NATIONALITY_LEDGER_ENTRY_VERSION, sequence: next.length + 1, playerId: player.playerId, nationId, seasonNumber: context.seasonNumber,
      reason: youth ? "YOUTH_PROSPECT" : "GENERATED_FREE_AGENT", sourceTeamId: player.teamId,
    }));
    known.add(player.playerId);
  }
  return next;
}

/**
 * Each nation's pool: the club players whose nation is known (nation pack, then ledger), counted by nation. Players with
 * no nation yet (created at this rollover) are left out; they are counted as they are given one.
 */
export function nationPoolCounts(players: readonly Readonly<{ playerId: string }>[], nationPack: NationPack, ledger: Readonly<Record<string, string>>): Record<NationId, number> {
  const out = Object.fromEntries(NATION_IDS.map((n) => [n, 0])) as Record<NationId, number>;
  for (const p of players) {
    const nationId = (nationPack.nationality[p.playerId] ?? ledger[p.playerId]) as NationId | undefined;
    if (nationId !== undefined) out[nationId] += 1;
  }
  return out;
}

/** The ledger's nationalities (the players created during the career), for selection alongside the nation pack. */
export function ledgerNationality(ledger: readonly NationalityLedgerEntry[]): Record<string, NationId> {
  const out: Record<string, NationId> = {};
  ledger.forEach((entry, i) => {
    assertNationality(entry.sequence === i + 1, `SEQUENCE:${entry.sequence}`);
    assertNationality(out[entry.playerId] === undefined, `DUPLICATE:${entry.playerId}`);
    out[entry.playerId] = entry.nationId;
  });
  return out;
}

/**
 * Stage E2b: the nationalities a career adds to the nation pack: the ledger's (players created during the career) and,
 * for a career from a world edit set (identity V3), its created players' resolved nations. The nation pack stays the
 * pinned one.
 */
export function careerNationality(
  ledger: readonly NationalityLedgerEntry[],
  identity: Readonly<{ worldIdentityVersion: string; worldEdit?: Readonly<{ createdNationality: readonly Readonly<{ playerId: string; nationId: NationId }>[] }> }> | null,
): Record<string, NationId> {
  const out = ledgerNationality(ledger);
  for (const entry of identity?.worldEdit?.createdNationality ?? []) {
    assertNationality(out[entry.playerId] === undefined, `DUPLICATE:${entry.playerId}`);
    out[entry.playerId] = entry.nationId;
  }
  return out;
}
