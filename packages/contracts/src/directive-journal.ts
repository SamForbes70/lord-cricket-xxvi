import { z } from "zod";

/**
 * P1 item 3, stage 1 (docs/design/TACTICAL_DIRECTIVES.md; owner decisions C1, C5 and C6 of 2 December 2026): standing
 * orders for a T20 match, and the journal that explains them.
 *
 * A directive is a standing order ("Finisher at the death", "attack their fifth bowler", "one bouncer an over, ball
 * 4"). The directive compiler (`@lcxxvi/ai`, directives.ts) turns the orders in force into the ordinary commands the
 * engine already takes (SET_BATTING_PLAN, SET_BOWLING_PLAN) before each ball, from public information only. The
 * commands are recorded in the match's event chain as always, so a match replays from its commands; the journal is not
 * needed to replay a match, only to explain one.
 *
 * `LC_DIRECTIVE_JOURNAL_V1` is append-only, like `LC_DELEGATION_JOURNAL_V1`:
 * - a SHEET entry records the orders a side set (the whole sheet, at the match revision it was set);
 * - an APPLIED entry records that a recorded command (by its command id) was produced by the compiler, and which
 *   directives set which plan value, so the delivery inspector can name the directive behind a ball's plan.
 * `captain` names the tactical captain the match's computer side uses: V7 for a standalone T20 exhibition started by
 * this build, V6 for a match imported from an archive that carried no journal (it keeps the captain every pre-V8
 * export plays with, and may still take standing orders). A match without a journal (every saved match from an older
 * build) keeps captain V6 and takes no orders.
 *
 * Export rule (ADR 043): a journal travels in an export (LC_ARCHIVE_V8_DIRECTIVES) only when the player has set
 * standing orders, that is when it holds a SHEET entry (directiveJournalNeedsExport). A match without one, whether its
 * journal is empty or holds only the computer captain's applications, exports exactly as before this change, so older
 * builds still read it.
 */
export const DIRECTIVE_JOURNAL_VERSION = "LC_DIRECTIVE_JOURNAL_V1" as const;
export const DIRECTIVE_JOURNAL_CAPTAIN = "LC_T20_TACTICAL_CAPTAIN_V7" as const;
/** The captains a journal may name: V7 (new standalone exhibitions) or V6 (a match imported without a journal). */
export const DirectiveJournalCaptainSchema = z.enum(["LC_T20_TACTICAL_CAPTAIN_V6", DIRECTIVE_JOURNAL_CAPTAIN]);
export type DirectiveJournalCaptain = z.infer<typeof DirectiveJournalCaptainSchema>;
/** The T20 playing condition the compiler enforces (owner decision C5): at most one short ball an over. */
export const T20_SHORT_BALLS_PER_OVER_LIMIT = 1;

const PlayerIdSchema = z.string().min(1).max(128);
export const DirectiveAggressionSchema = z.number().int().min(0).max(4);
/** One aggression level for each phase: overs 1 to 6, 7 to 15, 16 to 20. Null keeps the captain's or the hand plan. */
export const DirectivePhaseLevelsSchema = z.tuple([DirectiveAggressionSchema.nullable(), DirectiveAggressionSchema.nullable(), DirectiveAggressionSchema.nullable()]);
export const DirectiveTempoRoleSchema = z.enum(["ANCHOR", "FLOATER", "FINISHER", "CUSTOM"]);
/** The tempo levels of each named role (design section 3a). */
export const DIRECTIVE_TEMPO_ROLES = {
  ANCHOR: [1, 2, 3],
  FLOATER: [2, 2, 4],
  FINISHER: [2, 3, 4],
} as const satisfies Record<Exclude<z.infer<typeof DirectiveTempoRoleSchema>, "CUSTOM">, readonly [number, number, number]>;

export const DirectiveTempoSchema = z
  .strictObject({ role: DirectiveTempoRoleSchema, levels: DirectivePhaseLevelsSchema })
  .refine((tempo) => tempo.role === "CUSTOM" || DIRECTIVE_TEMPO_ROLES[tempo.role].every((level, index) => tempo.levels[index] === level), {
    message: "DIRECTIVE_TEMPO_ROLE_LEVELS",
  });
/**
 * Strike: ROTATE looks for singles, PROTECT defends, FARM keeps the strike for this batter (a weaker partner on strike
 * looks for the single; this batter plays normally).
 */
export const DirectiveStrikeSchema = z.enum(["ROTATE", "PROTECT", "FARM"]);
export const BatterDirectiveSchema = z.strictObject({
  tempo: DirectiveTempoSchema.optional(),
  strike: DirectiveStrikeSchema.optional(),
});
/** Attack one bowler: the opposition's fifth bowler by public skill, or a named one. Not in the last over. */
export const TargetDirectiveSchema = z
  .strictObject({ bowler: z.enum(["FIFTH_BOWLER", "NAMED"]), playerId: PlayerIdSchema.optional(), boost: z.number().int().min(1).max(2) })
  .refine((t) => (t.bowler === "NAMED") === (t.playerId !== undefined), { message: "DIRECTIVE_TARGET_PLAYER" });
/** See one bowler off: the opposition's strongest bowler by public skill, or a named one. Not in the last over. */
export const SeeOffDirectiveSchema = z
  .strictObject({ bowler: z.enum(["STRONGEST_BOWLER", "NAMED"]), playerId: PlayerIdSchema.optional(), drop: z.number().int().min(1).max(2) })
  .refine((t) => (t.bowler === "NAMED") === (t.playerId !== undefined), { message: "DIRECTIVE_SEE_OFF_PLAYER" });
export const DirectiveEffortSchema = z.enum(["CONSERVE", "NORMAL", "MAXIMUM"]);
/** A spell plan: the effort for each phase (overs 1 to 6, 7 to 15, 16 to 20). Null keeps the captain's or the hand plan. */
export const DirectiveSpellSchema = z.tuple([DirectiveEffortSchema.nullable(), DirectiveEffortSchema.nullable(), DirectiveEffortSchema.nullable()]);
/**
 * A short-ball quota: `perOver` short balls an over, the first on ball `ball` (1 to 6) of the over. The compiler caps
 * the quota at T20_SHORT_BALLS_PER_OVER_LIMIT, so 2 bowls one. Quota 0 means no short ball from this bowler.
 */
export const ShortBallQuotaSchema = z.strictObject({ perOver: z.number().int().min(0).max(2), ball: z.number().int().min(1).max(6) });
export const BowlerDirectiveSchema = z.strictObject({
  spell: DirectiveSpellSchema.optional(),
  shortBalls: ShortBallQuotaSchema.optional(),
});
const elevenAtMost = (record: Record<string, unknown>) => Object.keys(record).length <= 11;
/** The standing orders of one side. */
export const DirectiveSheetSchema = z.strictObject({
  batters: z.record(PlayerIdSchema, BatterDirectiveSchema).refine(elevenAtMost, { message: "DIRECTIVE_SHEET_TOO_MANY_BATTERS" }),
  target: TargetDirectiveSchema.nullable(),
  seeOff: SeeOffDirectiveSchema.nullable(),
  bowlers: z.record(PlayerIdSchema, BowlerDirectiveSchema).refine(elevenAtMost, { message: "DIRECTIVE_SHEET_TOO_MANY_BOWLERS" }),
});

export const DirectiveKindSchema = z.enum(["TEMPO", "STRIKE", "FARM", "TARGET", "SEE_OFF", "SPELL", "SHORT_BALL_QUOTA", "SHORT_BALL_LIMIT"]);
/** One plan value a directive set: which directive, which field, the value it set and the value it replaced. */
export const DirectiveSourceSchema = z.strictObject({
  directive: DirectiveKindSchema,
  field: z.enum(["aggression", "intent", "length", "effort"]),
  value: z.union([z.number().int(), z.string().min(1).max(16)]),
  base: z.union([z.number().int(), z.string().min(1).max(16)]),
  /** The player the order is about: the batter or bowler it belongs to, or the bowler targeted or seen off. */
  subjectId: PlayerIdSchema.nullable(),
  note: z.string().min(1).max(240),
});
export const DirectiveSheetEntrySchema = z.strictObject({
  kind: z.literal("SHEET"),
  seq: z.number().int().nonnegative(),
  matchRevision: z.number().int().nonnegative(),
  teamId: PlayerIdSchema,
  sheet: DirectiveSheetSchema,
});
export const DirectiveAppliedEntrySchema = z.strictObject({
  kind: z.literal("APPLIED"),
  seq: z.number().int().nonnegative(),
  /** The match revision the command was committed at. */
  matchRevision: z.number().int().positive(),
  commandId: z.string().min(1).max(128),
  teamId: PlayerIdSchema,
  /** USER: the side's own standing orders. CAPTAIN: the computer captain's (V7) orders, from the same directive set. */
  by: z.enum(["USER", "CAPTAIN"]),
  plan: z.enum(["BATTING", "BOWLING"]),
  sources: z.array(DirectiveSourceSchema).min(1).max(8),
});
export const DirectiveJournalEntrySchema = z.discriminatedUnion("kind", [DirectiveSheetEntrySchema, DirectiveAppliedEntrySchema]);
export const DirectiveJournalSchema = z.strictObject({
  version: z.literal(DIRECTIVE_JOURNAL_VERSION),
  captain: DirectiveJournalCaptainSchema,
  entries: z.array(DirectiveJournalEntrySchema).max(20_000),
});

/**
 * ADR 049 (docs/decisions/ADR-049-DIRECTIVES-BOWLING-LINE-DEATH-YORKERS.md; owner decision 4 of 4 December 2026): two
 * side-level bowling orders, for calibrated-t20-04 matches only, carried by a new journal version so V1 is unchanged.
 *
 * - `line`: every ball of the side's bowlers on this line. Only OFF is offered: the leg-stump line still measures clearly
 *   worse than stumps (A7) and needs a leg-side field, so the schema refuses LEG until it is measured otherwise.
 *   Absent keeps the plan's own line (stumps unless set by hand).
 * - `deathYorkers`: overs 16 to 20, pace bowlers only: every ball a yorker (ALL), or no yorker (NONE: a yorker in the
 *   plan is bowled at a good length). Absent keeps the plan's own lengths.
 *
 * `LC_DIRECTIVE_JOURNAL_V2` is V1 with these two optional sheet orders, the LINE and DEATH_YORKERS directive kinds and the
 * `line` plan field. Every V1 entry is a valid V2 entry. A journal becomes V2 only when the player sets a sheet that uses
 * one of the new orders (directiveSheetNeedsV2); every other journal stays V1, byte for byte, and exports exactly as
 * before. A V2 journal travels only in LC_ARCHIVE_V12_T20_EXHIBITION_DIRECTIVES (ADR 049); V8 and V11 refuse it.
 */
export const DIRECTIVE_JOURNAL_V2_VERSION = "LC_DIRECTIVE_JOURNAL_V2" as const;
export const DirectiveBowlingLineSchema = z.enum(["OFF"]);
export const DirectiveDeathYorkersSchema = z.enum(["ALL", "NONE"]);
export const DirectiveSheetV2Schema = z.strictObject({
  batters: z.record(PlayerIdSchema, BatterDirectiveSchema).refine(elevenAtMost, { message: "DIRECTIVE_SHEET_TOO_MANY_BATTERS" }),
  target: TargetDirectiveSchema.nullable(),
  seeOff: SeeOffDirectiveSchema.nullable(),
  bowlers: z.record(PlayerIdSchema, BowlerDirectiveSchema).refine(elevenAtMost, { message: "DIRECTIVE_SHEET_TOO_MANY_BOWLERS" }),
  line: DirectiveBowlingLineSchema.optional(),
  deathYorkers: DirectiveDeathYorkersSchema.optional(),
});
export const DirectiveKindV2Schema = z.enum(["TEMPO", "STRIKE", "FARM", "TARGET", "SEE_OFF", "SPELL", "SHORT_BALL_QUOTA", "SHORT_BALL_LIMIT", "LINE", "DEATH_YORKERS"]);
export const DirectiveSourceV2Schema = z.strictObject({
  directive: DirectiveKindV2Schema,
  field: z.enum(["aggression", "intent", "length", "effort", "line"]),
  value: z.union([z.number().int(), z.string().min(1).max(16)]),
  base: z.union([z.number().int(), z.string().min(1).max(16)]),
  subjectId: PlayerIdSchema.nullable(),
  note: z.string().min(1).max(240),
});
export const DirectiveSheetEntryV2Schema = z.strictObject({
  kind: z.literal("SHEET"),
  seq: z.number().int().nonnegative(),
  matchRevision: z.number().int().nonnegative(),
  teamId: PlayerIdSchema,
  sheet: DirectiveSheetV2Schema,
});
export const DirectiveAppliedEntryV2Schema = z.strictObject({
  kind: z.literal("APPLIED"),
  seq: z.number().int().nonnegative(),
  matchRevision: z.number().int().positive(),
  commandId: z.string().min(1).max(128),
  teamId: PlayerIdSchema,
  by: z.enum(["USER", "CAPTAIN"]),
  plan: z.enum(["BATTING", "BOWLING"]),
  sources: z.array(DirectiveSourceV2Schema).min(1).max(8),
});
export const DirectiveJournalEntryV2Schema = z.discriminatedUnion("kind", [DirectiveSheetEntryV2Schema, DirectiveAppliedEntryV2Schema]);
export const DirectiveJournalV2Schema = z.strictObject({
  version: z.literal(DIRECTIVE_JOURNAL_V2_VERSION),
  captain: DirectiveJournalCaptainSchema,
  entries: z.array(DirectiveJournalEntryV2Schema).max(20_000),
});
/** Either journal version. */
export const AnyDirectiveJournalSchema = z.discriminatedUnion("version", [DirectiveJournalSchema, DirectiveJournalV2Schema]);

/**
 * One-day standing orders, stage 1 (docs/design/ONE_DAY_STANDING_ORDERS.md; owner item 227 of 24 December 2026,
 * docs/decisions/OWNER_DECISIONS_2026-12-07.md): the order journal of a one-day (50-over) match.
 *
 * `LC_DIRECTIVE_JOURNAL_V3` is a journal of its own, never an upgrade of a V1 or V2 one, which stay T20 and unchanged:
 * - `format` says which overs the three tempo levels mean: 1 to 10, 11 to 40 and 41 to 50, the one-day fielding phases;
 * - a sheet holds the batting orders only (tempo, rotate, protect, farm the strike, a bowler to target or to see off).
 *   No bowling order: adding one later needs another version;
 * - `captain` names the one-day captain the match's computer side uses. Today that is always V2, which gives no
 *   standing orders. V3 is named from the start so that a later captain that uses them needs no new journal.
 * Append-only, with the same SHEET and APPLIED entries, the same export rule (directiveJournalNeedsExport) and the same
 * replay as the T20 journals. It travels only in LC_ARCHIVE_V13_ODI_DIRECTIVES.
 */
export const DIRECTIVE_JOURNAL_V3_VERSION = "LC_DIRECTIVE_JOURNAL_V3" as const;
export const ODI_DIRECTIVE_JOURNAL_CAPTAIN = "LC_ODI_TACTICAL_CAPTAIN_V2" as const;
export const ODIDirectiveJournalCaptainSchema = z.enum([ODI_DIRECTIVE_JOURNAL_CAPTAIN, "LC_ODI_TACTICAL_CAPTAIN_V3"]);
export const ODIDirectiveSheetSchema = z.strictObject({
  batters: z.record(PlayerIdSchema, BatterDirectiveSchema).refine(elevenAtMost, { message: "DIRECTIVE_SHEET_TOO_MANY_BATTERS" }),
  target: TargetDirectiveSchema.nullable(),
  seeOff: SeeOffDirectiveSchema.nullable(),
});
export const ODIDirectiveKindSchema = z.enum(["TEMPO", "STRIKE", "FARM", "TARGET", "SEE_OFF"]);
export const ODIDirectiveSourceSchema = z.strictObject({
  directive: ODIDirectiveKindSchema,
  field: z.enum(["aggression", "intent"]),
  value: z.union([z.number().int(), z.string().min(1).max(16)]),
  base: z.union([z.number().int(), z.string().min(1).max(16)]),
  subjectId: PlayerIdSchema.nullable(),
  note: z.string().min(1).max(240),
});
export const DirectiveSheetEntryV3Schema = z.strictObject({
  kind: z.literal("SHEET"),
  seq: z.number().int().nonnegative(),
  matchRevision: z.number().int().nonnegative(),
  teamId: PlayerIdSchema,
  sheet: ODIDirectiveSheetSchema,
});
export const DirectiveAppliedEntryV3Schema = z.strictObject({
  kind: z.literal("APPLIED"),
  seq: z.number().int().nonnegative(),
  matchRevision: z.number().int().positive(),
  commandId: z.string().min(1).max(128),
  teamId: PlayerIdSchema,
  by: z.enum(["USER", "CAPTAIN"]),
  plan: z.literal("BATTING"),
  sources: z.array(ODIDirectiveSourceSchema).min(1).max(8),
});
export const DirectiveJournalEntryV3Schema = z.discriminatedUnion("kind", [DirectiveSheetEntryV3Schema, DirectiveAppliedEntryV3Schema]);
export const DirectiveJournalV3Schema = z.strictObject({
  version: z.literal(DIRECTIVE_JOURNAL_V3_VERSION),
  format: z.literal("ODI"),
  captain: ODIDirectiveJournalCaptainSchema,
  entries: z.array(DirectiveJournalEntryV3Schema).max(20_000),
});
/** Every journal version, T20 (V1, V2) and one-day (V3). AnyDirectiveJournalSchema stays the two T20 versions. */
export const EveryDirectiveJournalSchema = z.discriminatedUnion("version", [DirectiveJournalSchema, DirectiveJournalV2Schema, DirectiveJournalV3Schema]);

/**
 * Tactical captain V8 (docs/pavilion/step12/OPPONENT_CHASE_V8.md; owner item 283): the journal of a T20 match whose
 * computer side is captained by V8. V1 and V2 name only V6 and V7, so a match on V8 needs a version of its own. It is
 * never an upgrade of another journal: a match keeps the captain it was started with.
 *
 * - `playerOrders` true (a new exhibition): the player may give every T20 order V2 holds, so V4 is never upgraded to V2.
 * - `playerOrders` false (a new career match): the journal only names the captain and records what it applied. It
 *   refuses a SHEET entry, and the match shows no standing orders.
 * With a SHEET entry it travels only in LC_ARCHIVE_V14_T20_EXHIBITION_CAPTAIN_V8.
 */
export const DIRECTIVE_JOURNAL_V4_VERSION = "LC_DIRECTIVE_JOURNAL_V4" as const;
export const DIRECTIVE_JOURNAL_V4_CAPTAIN = "LC_T20_TACTICAL_CAPTAIN_V8" as const;
export const DirectiveJournalV4Schema = z.strictObject({
  version: z.literal(DIRECTIVE_JOURNAL_V4_VERSION),
  captain: z.literal(DIRECTIVE_JOURNAL_V4_CAPTAIN),
  playerOrders: z.boolean(),
  entries: z.array(DirectiveJournalEntryV2Schema).max(20_000),
});
/** Every journal version up to V4. EveryDirectiveJournalSchema stays V1 to V3. */
export const DirectiveJournalV1ToV4Schema = z.discriminatedUnion("version", [DirectiveJournalSchema, DirectiveJournalV2Schema, DirectiveJournalV3Schema, DirectiveJournalV4Schema]);

/**
 * ADR 051: the journal of a calibrated-t20-05 match, whose computer side is captained by V9. Every such match has one from
 * its first command, and it ALWAYS travels in an export (LC_ARCHIVE_V15_T20_SPEED_AND_BALLS), with or without standing
 * orders: a match without a journal is captained by V6, which knows nothing of stamina. It is never an upgrade of another
 * journal. Its orders are V2's, less the two that would stop the bowler choosing: a sheet may not forbid yorkers at the
 * death or short balls, because in these matches the bowler chooses the ball and no plan can hold them to that.
 */
export const DIRECTIVE_JOURNAL_V5_VERSION = "LC_DIRECTIVE_JOURNAL_V5" as const;
export const DIRECTIVE_JOURNAL_V5_CAPTAIN = "LC_T20_TACTICAL_CAPTAIN_V9" as const;
/** Whether a sheet forbids a length, which a V5 journal cannot hold. */
export const directiveSheetForbidsALength = (sheet: Pick<z.infer<typeof DirectiveSheetV2Schema>, "bowlers" | "deathYorkers">): boolean =>
  sheet.deathYorkers === "NONE" || Object.values(sheet.bowlers).some((b) => b.shortBalls?.perOver === 0);
export const DirectiveJournalV5Schema = z.strictObject({
  version: z.literal(DIRECTIVE_JOURNAL_V5_VERSION),
  captain: z.literal(DIRECTIVE_JOURNAL_V5_CAPTAIN),
  playerOrders: z.literal(true),
  entries: z.array(DirectiveJournalEntryV2Schema).max(20_000),
}).refine((journal) => !journal.entries.some((e) => e.kind === "SHEET" && directiveSheetForbidsALength(e.sheet)), { message: "DIRECTIVE_SHEET_FORBIDS_A_LENGTH" });
/** Every journal version up to V5. DirectiveJournalV1ToV4Schema stays V1 to V4. */
export const DirectiveJournalV1ToV5Schema = z.union([DirectiveJournalV1ToV4Schema, DirectiveJournalV5Schema]);

export type DirectiveTempoRole = z.infer<typeof DirectiveTempoRoleSchema>;
export type DirectiveTempo = z.infer<typeof DirectiveTempoSchema>;
export type DirectiveStrike = z.infer<typeof DirectiveStrikeSchema>;
export type BatterDirective = z.infer<typeof BatterDirectiveSchema>;
export type TargetDirective = z.infer<typeof TargetDirectiveSchema>;
export type SeeOffDirective = z.infer<typeof SeeOffDirectiveSchema>;
export type DirectiveEffort = z.infer<typeof DirectiveEffortSchema>;
export type BowlerDirective = z.infer<typeof BowlerDirectiveSchema>;
export type ShortBallQuota = z.infer<typeof ShortBallQuotaSchema>;
/** A sheet of either version: a V1 sheet is a V2 sheet without the two new orders. */
export type DirectiveSheet = z.infer<typeof DirectiveSheetV2Schema>;
export type DirectiveSheetV1 = z.infer<typeof DirectiveSheetSchema>;
export type DirectiveBowlingLine = z.infer<typeof DirectiveBowlingLineSchema>;
export type DirectiveDeathYorkers = z.infer<typeof DirectiveDeathYorkersSchema>;
export type DirectiveKind = z.infer<typeof DirectiveKindV2Schema>;
export type DirectiveSource = z.infer<typeof DirectiveSourceV2Schema>;
export type DirectiveSheetEntry = z.infer<typeof DirectiveSheetEntryV2Schema>;
export type DirectiveAppliedEntry = z.infer<typeof DirectiveAppliedEntryV2Schema>;
export type DirectiveJournalEntry = z.infer<typeof DirectiveJournalEntryV2Schema>;
/** A journal of any version: T20 V1, V2 (ADR 049), V4 (captain V8) or V5 (captain V9, ADR 051), or one-day V3. */
export type DirectiveJournal = z.infer<typeof DirectiveJournalV1ToV5Schema>;
export type DirectiveJournalV5 = z.infer<typeof DirectiveJournalV5Schema>;
export type DirectiveJournalV1 = z.infer<typeof DirectiveJournalSchema>;
export type DirectiveJournalV2 = z.infer<typeof DirectiveJournalV2Schema>;
export type DirectiveJournalV3 = z.infer<typeof DirectiveJournalV3Schema>;
export type DirectiveJournalV4 = z.infer<typeof DirectiveJournalV4Schema>;
/** A one-day sheet: batting orders only. A T20 sheet without bowling orders has the same three fields. */
export type ODIDirectiveSheet = z.infer<typeof ODIDirectiveSheetSchema>;
export type ODIDirectiveSheetEntry = z.infer<typeof DirectiveSheetEntryV3Schema>;
export type ODIDirectiveJournalCaptain = z.infer<typeof ODIDirectiveJournalCaptainSchema>;

export const EMPTY_DIRECTIVE_SHEET: DirectiveSheet = Object.freeze({ batters: {}, target: null, seeOff: null, bowlers: {} }) as DirectiveSheet;

export function emptyDirectiveJournal(captain: DirectiveJournalCaptain = DIRECTIVE_JOURNAL_CAPTAIN): DirectiveJournal {
  return { version: DIRECTIVE_JOURNAL_VERSION, captain, entries: [] };
}

/** A new one-day match's journal: no orders yet, the computer side on the present one-day captain. */
export function emptyODIDirectiveJournal(captain: ODIDirectiveJournalCaptain = ODI_DIRECTIVE_JOURNAL_CAPTAIN): DirectiveJournalV3 {
  return { version: DIRECTIVE_JOURNAL_V3_VERSION, format: "ODI", captain, entries: [] };
}

/** A new T20 match's journal on captain V8. `playerOrders`: whether the player may give standing orders in it. */
export function emptyDirectiveJournalV4(playerOrders: boolean): DirectiveJournalV4 {
  return { version: DIRECTIVE_JOURNAL_V4_VERSION, captain: DIRECTIVE_JOURNAL_V4_CAPTAIN, playerOrders, entries: [] };
}

/** ADR 051: a new calibrated-t20-05 match's journal on captain V9. */
export function emptyDirectiveJournalV5(): DirectiveJournalV5 {
  return { version: DIRECTIVE_JOURNAL_V5_VERSION, captain: DIRECTIVE_JOURNAL_V5_CAPTAIN, playerOrders: true, entries: [] };
}

/** Whether the player may give standing orders in a match with this journal: always, but for a career match's V4 journal. */
export function directiveJournalTakesOrders(journal: DirectiveJournal): boolean {
  return journal.version !== DIRECTIVE_JOURNAL_V4_VERSION || journal.playerOrders;
}

/** ADR 043: whether a journal must travel in an export: only once the player has set standing orders (a SHEET entry), but always for V5. */
export function directiveJournalNeedsExport(journal: DirectiveJournal | null | undefined): boolean {
  // ADR 051: a V5 journal always travels, because it names the captain of a calibrated-t20-05 match.
  return journal?.version === DIRECTIVE_JOURNAL_V5_VERSION || Boolean(journal?.entries.some((entry) => entry.kind === "SHEET"));
}

/** True when a sheet holds no order at all. */
export function isEmptyDirectiveSheet(sheet: DirectiveSheet): boolean {
  return Object.keys(sheet.batters).length === 0 && Object.keys(sheet.bowlers).length === 0 && sheet.target === null && sheet.seeOff === null &&
    sheet.line === undefined && sheet.deathYorkers === undefined;
}

/** ADR 049: whether a sheet uses an order only LC_DIRECTIVE_JOURNAL_V2 carries (the bowling line or death yorkers). */
export function directiveSheetNeedsV2(sheet: DirectiveSheet): boolean {
  return sheet.line !== undefined || sheet.deathYorkers !== undefined;
}

/**
 * ADR 049: the same journal as LC_DIRECTIVE_JOURNAL_V2 (every V1 entry is a V2 entry), so a sheet with a new order can be
 * appended. A V2 journal is returned as it is. Done only when the player sets such a sheet.
 */
export function upgradeDirectiveJournalToV2(raw: unknown): DirectiveJournalV2 {
  const journal = replayDirectiveJournal(raw);
  if (journal.version === DIRECTIVE_JOURNAL_V3_VERSION || journal.version === DIRECTIVE_JOURNAL_V4_VERSION || journal.version === DIRECTIVE_JOURNAL_V5_VERSION) throw new Error("DIRECTIVE_JOURNAL_FORMAT_MISMATCH");
  return journal.version === DIRECTIVE_JOURNAL_V2_VERSION ? journal : DirectiveJournalV2Schema.parse({ ...journal, version: DIRECTIVE_JOURNAL_V2_VERSION });
}

/** Parses a journal and checks it is append-only: entries numbered from 0, match revisions never going back, command ids unique. */
export function replayDirectiveJournal(raw: unknown): DirectiveJournal {
  // Each version's own schema: a V1 journal never holds a V2-only order (ADR 049), and a one-day journal no bowling order.
  const journal: DirectiveJournal = DirectiveJournalV1ToV5Schema.parse(raw);
  if (!directiveJournalTakesOrders(journal) && journal.entries.some((entry) => entry.kind === "SHEET")) throw new Error("DIRECTIVE_JOURNAL_TAKES_NO_ORDERS");
  const commandIds = new Set<string>();
  let matchRevision = 0;
  journal.entries.forEach((entry, index) => {
    if (entry.seq !== index || entry.matchRevision < matchRevision) throw new Error("DIRECTIVE_JOURNAL_INVALID");
    if (entry.kind === "APPLIED") {
      if (commandIds.has(entry.commandId)) throw new Error("DIRECTIVE_JOURNAL_INVALID");
      commandIds.add(entry.commandId);
    }
    matchRevision = entry.matchRevision;
  });
  return journal;
}

/** Appends one entry (without its `seq`, which is its position). Refuses an entry that would go back in match revision. */
export function appendDirectiveEntry(
  raw: unknown,
  input: Omit<DirectiveSheetEntry, "seq"> | Omit<ODIDirectiveSheetEntry, "seq"> | Omit<DirectiveAppliedEntry, "seq">,
): DirectiveJournal {
  const journal = replayDirectiveJournal(raw);
  const entrySchema = journal.version === DIRECTIVE_JOURNAL_V3_VERSION ? DirectiveJournalEntryV3Schema
    : journal.version === DIRECTIVE_JOURNAL_V2_VERSION || journal.version === DIRECTIVE_JOURNAL_V4_VERSION || journal.version === DIRECTIVE_JOURNAL_V5_VERSION ? DirectiveJournalEntryV2Schema : DirectiveJournalEntrySchema;
  if (input.kind === "SHEET" && !directiveJournalTakesOrders(journal)) throw new Error("DIRECTIVE_JOURNAL_TAKES_NO_ORDERS");
  const entry = entrySchema.parse({ ...input, seq: journal.entries.length });
  if (entry.matchRevision < (journal.entries.at(-1)?.matchRevision ?? 0)) throw new Error("DIRECTIVE_JOURNAL_STALE_MATCH");
  if (entry.kind === "SHEET" && journal.version === DIRECTIVE_JOURNAL_V5_VERSION && directiveSheetForbidsALength(entry.sheet as DirectiveSheet)) throw new Error("DIRECTIVE_SHEET_FORBIDS_A_LENGTH");
  if (entry.kind === "APPLIED" && journal.entries.some((e) => e.kind === "APPLIED" && e.commandId === entry.commandId)) {
    throw new Error("DIRECTIVE_JOURNAL_DUPLICATE_COMMAND");
  }
  return { ...journal, entries: [...journal.entries, entry] } as DirectiveJournal;
}

/** The journal as it stood at a match revision: entries after it are dropped (a save recovered to an older checkpoint). */
export function directiveJournalAtRevision(raw: unknown, revision: number): DirectiveJournal {
  const journal = replayDirectiveJournal(raw);
  return { ...journal, entries: journal.entries.filter((entry) => entry.matchRevision <= revision) } as DirectiveJournal;
}

/** The orders a side has in force: its latest SHEET entry, or none. A one-day sheet reads as one with no bowling orders. */
export function directiveSheetForTeam(raw: DirectiveJournal, teamId: string): DirectiveSheet {
  for (let n = raw.entries.length - 1; n >= 0; n -= 1) {
    const entry = raw.entries[n]!;
    if (entry.kind === "SHEET" && entry.teamId === teamId) return "bowlers" in entry.sheet ? entry.sheet : { ...entry.sheet, bowlers: {} };
  }
  return EMPTY_DIRECTIVE_SHEET;
}

/** The APPLIED entries by command id. */
export function appliedDirectivesByCommand(raw: DirectiveJournal): Map<string, DirectiveAppliedEntry> {
  const map = new Map<string, DirectiveAppliedEntry>();
  for (const entry of raw.entries) if (entry.kind === "APPLIED") map.set(entry.commandId, entry);
  return map;
}
