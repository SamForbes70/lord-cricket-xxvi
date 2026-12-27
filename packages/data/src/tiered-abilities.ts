import type { Player, WorldPack } from "@lcxxvi/contracts";
import { TIERED_ABILITIES_ID, TieredAbilitiesFileV1Schema, type TieredAbilitiesFileV1 } from "@lcxxvi/contracts/tiered";
import { TIERED_WORLD_PINS } from "./world-pins.js";

/**
 * The abilities list `namesake-abilities-24-01` (docs/pavilion/step13/PLAYER_LIKENESS_DESIGN.md): what makes the starting
 * players of a new three-tier career with the default names bat, bowl and keep as their names suggest. It is made by the
 * one written rule in section 5 of that document; no player's ratings are set by hand.
 *
 * The roles, hands, bowling types and ratings are in the data file, which is read only when a career is created
 * (`verifyTieredAbilitiesBytes` in the simulation package checks it against `file`). What a career needs afterwards is here:
 *
 * - `positions`: the players who usually bat at one, two and so on to eleven in T20 cricket. A player whose place is not
 *   established is not listed, and bats where their ratings put them.
 * - `reserveKeepers`: at a club that would have one keeper, the batter who keeps wicket only when the keeper is missing.
 * - `names`: a slightly different spelling for one record of a person who appears twice.
 *
 * A starting player missing from the data file keeps the generated world's own abilities.
 */
export const TIERED_ABILITIES: Readonly<{
  abilitiesId: typeof TIERED_ABILITIES_ID;
  file: Readonly<{ fileSha256: string; canonicalSha256: string; byteLength: number }>;
  positions: readonly (readonly string[])[];
  reserveKeepers: readonly Readonly<{ teamId: string; playerId: string }>[];
  names: Readonly<Record<string, string>>;
}> = {
  abilitiesId: TIERED_ABILITIES_ID,
  file: {
    fileSha256: "cf2ceec1841fe60619a700a827440e85709271a1e99a38dc7481dc6ffa8796db",
    canonicalSha256: "162d4dfa84d8c83a1482a85428786d9ea327a6127aed9d3ef3cc408d8a43f688",
    byteLength: 59916,
  },
  positions: [
    // 1
    [
      "p009", "p040", "p042", "p050", "p074", "p082", "p109", "p134", "p154", "p161", "p213", "p241", "p242", "p249", "p272", "p281",
      "p315", "p317", "p318", "p333", "p336", "p357", "p391", "p402", "p430",
    ],
    // 2
    [
      "p010", "p034", "p057", "p072", "p081", "p097", "p101", "p122", "p152", "p172", "p181", "p197", "p201", "p221", "p222", "p229",
      "p230", "p236", "p252", "p292", "p372", "p375", "p399",
    ],
    // 3
    [
      "p014", "p033", "p038", "p051", "p073", "p076", "p094", "p111", "p121", "p153", "p173", "p176", "p179", "p182", "p218", "p261",
      "p294", "p302", "p316", "p321", "p352", "p379", "p389", "p415", "p433", "p438",
    ],
    // 4
    [
      "p018", "p032", "p041", "p061", "p093", "p113", "p120", "p136", "p141", "p155", "p195", "p209", "p212", "p232", "p238", "p253",
      "p269", "p274", "p293", "p301", "p322", "p334", "p362", "p371", "p374", "p381", "p417", "p429",
    ],
    // 5
    [
      "p012", "p070", "p089", "p098", "p117", "p133", "p142", "p174", "p175", "p192", "p210", "p217", "p234", "p239", "p254", "p255",
      "p282", "p298", "p311", "p314", "p392", "p431", "p437",
    ],
    // 6
    [
      "p013", "p019", "p037", "p049", "p056", "p069", "p090", "p099", "p112", "p119", "p129", "p149", "p162", "p169", "p170", "p189",
      "p193", "p214", "p220", "p233", "p258", "p262", "p270", "p297", "p313", "p319", "p329", "p378", "p396", "p409", "p432",
    ],
    // 7
    [
      "p008", "p036", "p053", "p071", "p110", "p131", "p150", "p157", "p177", "p196", "p231", "p235", "p275", "p289", "p291", "p330",
      "p370",
    ],
    // 8
    [
      "p026", "p046", "p066", "p091", "p124", "p139", "p158", "p167", "p171", "p190", "p200", "p250", "p251", "p260", "p263", "p303",
      "p309", "p323", "p328", "p407",
    ],
    // 9
    [
      "p023", "p045", "p079", "p096", "p125", "p130", "p140", "p151", "p165", "p185", "p203", "p223", "p225", "p264", "p266", "p325",
      "p343", "p344", "p350", "p410",
    ],
    // 10
    [
      "p024", "p028", "p044", "p048", "p084", "p123", "p145", "p146", "p163", "p164", "p168", "p183", "p207", "p224", "p247", "p248",
      "p284", "p327", "p364", "p385", "p386", "p404",
    ],
    // 11
    [
      "p027", "p059", "p067", "p083", "p160", "p187", "p226", "p243", "p268", "p283", "p307", "p324", "p358", "p400",
    ],
  ],
  reserveKeepers: [
    { teamId: "team-02", playerId: "p036" },
    { teamId: "team-03", playerId: "p053" },
    { teamId: "team-04", playerId: "p074" },
    { teamId: "team-12", playerId: "p232" },
    { teamId: "team-20", playerId: "p395" },
    { teamId: "team-24", playerId: "p475" },
  ],
  names: {
    p321: "Joss Philipe",
    p322: "Lochlan Shew",
    p324: "Joss Hazelwood",
    p327: "Shaun Abbot",
    p331: "Tanvir Sanga",
    p334: "Nick Madinson",
    p341: "Jimmie Peirsen",
    p343: "Zavier Bartlet",
    p346: "Marc Steketey",
    p348: "Thom Strayker",
    p350: "Haydn Ker",
    p356: "Lochlan Heerne",
    p357: "Huw Waibgen",
    p358: "Calum Vidlar",
    p359: "Thom Whitnie",
    p361: "Alec Cairy",
    p362: "Mathew Gilkas",
    p363: "Brenden Dogget",
    p364: "Spenser Johnsen",
    p367: "Loyd Popp",
    p368: "Henri Thornten",
    p378: "Jayson Sanga",
    p380: "Harrie Neylsen",
    p384: "Mathew Kuhneman",
    p385: "Reilly Maredith",
    p386: "Billie Stenlake",
    p389: "Bo Webstar",
    p392: "Jorden Sylk",
    p393: "Kaleb Jewel",
    p396: "Nikil Chaudhari",
    p398: "Ian Cerlisle",
    p399: "Wil Prastwidge",
    p400: "Markus Been",
    p404: "Tod Murphi",
    p407: "Thom Rogars",
    p409: "Wil Sutherlend",
    p412: "Markus Haris",
    p415: "Harrie Dixen",
    p420: "Austen Anlezerk",
    p421: "Joss Ingles",
    p423: "Jye Richardsen",
    p426: "Cory Rochiccioli",
    p428: "Brodie Couche",
    p431: "Hylton Certwright",
    p437: "Arron Hardey",
  },
};

/** The canonical hash of `TIERED_ABILITIES` (the data file's hashes included), which a career's reference to it names. */
export const TIERED_ABILITIES_CANONICAL_SHA256 = "e10cecc5da540295616faa2fe5a429a4ba1c13246ebf234a945286cbff480f71";

/** A reserve keeper's keeping rating in every format: well below a regular keeper's. */
export const TIERED_RESERVE_KEEPING = 52;

export type TieredPlayerAbilities = Pick<Player, "role" | "batHand" | "bowlHand" | "bowlingStyle" | "skills">;

const FORMATS = ["T20", "ODI", "RED_BALL"] as const;
const LEFT_ONLY = new Set(["SLOW_LEFT_ARM", "LEFT_ARM_WRIST"]);
const RIGHT_ONLY = new Set(["OFF_SPIN", "LEG_SPIN"]);

function assert(ok: boolean, message: string): asserts ok {
  if (!ok) throw new Error(`INVALID_TIERED_ABILITIES: ${message}`);
}

/**
 * Structural acceptance of the data file against the generated three-tier world, and its rows as abilities by player id:
 * bound to the world by canonical hash, starting players only, in id order, each once, every rating named once, and no
 * bowler whose hand and type cannot go together, unless the generated world itself pairs them for that player.
 */
export function validateTieredAbilities(input: unknown, world: WorldPack): ReadonlyMap<string, TieredPlayerAbilities> {
  const file: TieredAbilitiesFileV1 = TieredAbilitiesFileV1Schema.parse(input);
  assert(file.worldPackId === world.packId && file.worldCanonicalSha256 === TIERED_WORLD_PINS.worldCanonicalSha256, "not bound to the three-tier world");
  const ratings = Object.keys(world.players[0]!.skills.T20);
  assert([...file.ratingOrder].sort().join() === [...ratings].sort().join(), "rating names");
  const listed = new Set(file.players.map((p) => p[0]));
  assert(listed.size === file.players.length, "a player listed twice");
  assert(world.players.filter((p) => listed.has(p.playerId)).map((p) => p.playerId).join() === file.players.map((p) => p[0]).join(), "players not in the world, or out of order");
  const made = new Map(world.players.map((p) => [p.playerId, p]));
  return new Map(file.players.map(([playerId, role, batHand, bowlHand, bowlingStyle, digits]) => {
    const own = made.get(playerId)!;
    const asMade = own.bowlHand === bowlHand && own.bowlingStyle === bowlingStyle;
    assert(asMade || !(bowlingStyle !== null && (bowlHand === "R" ? LEFT_ONLY : RIGHT_ONLY).has(bowlingStyle)), `bowling hand and type of ${playerId}`);
    assert(bowlingStyle !== null || role === "BATTER" || role === "KEEPER", `${playerId} is a bowler without a bowling type`);
    const skills = Object.fromEntries(FORMATS.map((format, f) => [format, Object.fromEntries(file.ratingOrder.map((name, i) => {
      const at = (f * file.ratingOrder.length + i) * 2;
      return [name, Number(digits.slice(at, at + 2))];
    }))])) as Player["skills"];
    return [playerId, { role, batHand, bowlHand, bowlingStyle, skills }] as const;
  }));
}
