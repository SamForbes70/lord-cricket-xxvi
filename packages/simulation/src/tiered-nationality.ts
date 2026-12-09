import { compareCodePoints } from "@lcxxvi/contracts";
import {
  NATIONALITY_LEDGER_ENTRY_VERSION,
  NationalityLedgerEntrySchema,
  type NationalityLedgerEntry,
  type NationId,
  type NationPack,
} from "@lcxxvi/contracts/tiered";
import { createRandomService } from "./determinism.js";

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

/** Appends an entry for each created player not already in the pack or the ledger, in player id order. */
export function appendNationalityEntries(
  ledger: readonly NationalityLedgerEntry[],
  created: readonly CreatedPlayer[],
  context: Readonly<{ nationPack: NationPack; baseSeed: string; seasonNumber: number }>,
): NationalityLedgerEntry[] {
  const next = [...ledger];
  const known = new Set([...Object.keys(context.nationPack.nationality), ...ledger.map((e) => e.playerId)]);
  for (const player of [...created].sort((a, b) => compareCodePoints(a.playerId, b.playerId))) {
    if (known.has(player.playerId)) continue;
    const youth = player.source === "YOUTH_PROSPECT" || player.source === "EMERGENCY_YOUTH";
    const nationId = youth ? context.nationPack.clubHomeNation[player.teamId!] : generatedPlayerNation(context.baseSeed, context.seasonNumber, player.playerId);
    assertNationality(nationId !== undefined, `NO_HOME_NATION:${player.teamId}`);
    next.push(NationalityLedgerEntrySchema.parse({
      ledgerEntryVersion: NATIONALITY_LEDGER_ENTRY_VERSION, sequence: next.length + 1, playerId: player.playerId, nationId, seasonNumber: context.seasonNumber,
      reason: youth ? "YOUTH_PROSPECT" : "GENERATED_FREE_AGENT", sourceTeamId: player.teamId,
    }));
    known.add(player.playerId);
  }
  return next;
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
