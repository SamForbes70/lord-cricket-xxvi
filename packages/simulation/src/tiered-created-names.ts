import type { NationalityLedgerEntry, TieredNameLayerV2, TieredNameLayerV3 } from "@lcxxvi/contracts/tiered";
import { sha256Hex } from "./determinism.js";

const encoder = new TextEncoder();
const key = (name: string) => name.toLowerCase();

/**
 * The names a world state V22 career with the second name layer, or a V27 career with the third, shows for the players created during it (youth players,
 * new free agents, top-up signings), by id. For screens only: the saved world keeps the generated names, and no result,
 * rating, seed or hash reads these.
 *
 * The nationality ledger holds one entry for every created player, in the order they came, and is only ever added to. So
 * the names are given by walking it: a youth player takes a name from the group of their academy club's competition, a
 * free agent from any group. The first try follows from the career's seed and the player's id; a name already taken (by
 * the layer, a star player, the user's own edits in `reserved`, or an earlier entry) moves on to the next. An entry's
 * name therefore never changes as the career goes on, and no two players ever share one.
 */
export function tieredCreatedPlayerNames(
  layer: TieredNameLayerV2 | TieredNameLayerV3, ledger: readonly NationalityLedgerEntry[], baseSeed: string, reserved: Iterable<string>,
): ReadonlyMap<string, string> {
  const used = new Set([...layer.players.map((p) => key(p.name)), ...[...reserved].map(key)]);
  const competitionOf = new Map<string, string>(layer.clubs.map((c) => [c.teamId, c.competition]));
  const out = new Map<string, string>();
  for (const entry of ledger) {
    const competition = entry.reason === "YOUTH_PROSPECT" && entry.sourceTeamId !== null ? competitionOf.get(entry.sourceTeamId) : undefined;
    const own = layer.createdNames.filter((g) => competition !== undefined && (g.competitions as readonly string[]).includes(competition));
    const groups = own.length > 0 ? own : layer.createdNames;
    const sizes = groups.map((g) => g.given.length * g.family.length);
    const total = sizes.reduce((a, b) => a + b, 0);
    const nameAt = (index: number): string => {
      let i = index;
      let g = 0;
      while (i >= sizes[g]!) i -= sizes[g++]!;
      const { given, family } = groups[g]!;
      return `${given[i % given.length]!} ${family[Math.floor(i / given.length)]!}`;
    };
    let index = Number.parseInt(sha256Hex(encoder.encode(JSON.stringify(["LC_TIERED_CREATED_NAMES_V1", baseSeed, entry.playerId]))).slice(0, 12), 16) % total;
    let tries = 0;
    // Names run out only after thousands of players; a later one then keeps the generated name.
    while (used.has(key(nameAt(index))) && tries < total) { index = (index + 1) % total; tries += 1; }
    if (tries === total) continue;
    const name = nameAt(index);
    used.add(key(name));
    out.set(entry.playerId, name);
  }
  return out;
}
