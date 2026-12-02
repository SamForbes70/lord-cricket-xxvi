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

export type DirectiveTempoRole = z.infer<typeof DirectiveTempoRoleSchema>;
export type DirectiveTempo = z.infer<typeof DirectiveTempoSchema>;
export type DirectiveStrike = z.infer<typeof DirectiveStrikeSchema>;
export type BatterDirective = z.infer<typeof BatterDirectiveSchema>;
export type TargetDirective = z.infer<typeof TargetDirectiveSchema>;
export type SeeOffDirective = z.infer<typeof SeeOffDirectiveSchema>;
export type DirectiveEffort = z.infer<typeof DirectiveEffortSchema>;
export type BowlerDirective = z.infer<typeof BowlerDirectiveSchema>;
export type ShortBallQuota = z.infer<typeof ShortBallQuotaSchema>;
export type DirectiveSheet = z.infer<typeof DirectiveSheetSchema>;
export type DirectiveKind = z.infer<typeof DirectiveKindSchema>;
export type DirectiveSource = z.infer<typeof DirectiveSourceSchema>;
export type DirectiveSheetEntry = z.infer<typeof DirectiveSheetEntrySchema>;
export type DirectiveAppliedEntry = z.infer<typeof DirectiveAppliedEntrySchema>;
export type DirectiveJournalEntry = z.infer<typeof DirectiveJournalEntrySchema>;
export type DirectiveJournal = z.infer<typeof DirectiveJournalSchema>;

export const EMPTY_DIRECTIVE_SHEET: DirectiveSheet = Object.freeze({ batters: {}, target: null, seeOff: null, bowlers: {} }) as DirectiveSheet;

export function emptyDirectiveJournal(captain: DirectiveJournalCaptain = DIRECTIVE_JOURNAL_CAPTAIN): DirectiveJournal {
  return { version: DIRECTIVE_JOURNAL_VERSION, captain, entries: [] };
}

/** ADR 043: whether a journal must travel in an export: only once the player has set standing orders (a SHEET entry). */
export function directiveJournalNeedsExport(journal: DirectiveJournal | null | undefined): boolean {
  return Boolean(journal?.entries.some((entry) => entry.kind === "SHEET"));
}

/** True when a sheet holds no order at all. */
export function isEmptyDirectiveSheet(sheet: DirectiveSheet): boolean {
  return Object.keys(sheet.batters).length === 0 && Object.keys(sheet.bowlers).length === 0 && sheet.target === null && sheet.seeOff === null;
}

/** Parses a journal and checks it is append-only: entries numbered from 0, match revisions never going back, command ids unique. */
export function replayDirectiveJournal(raw: unknown): DirectiveJournal {
  const journal = DirectiveJournalSchema.parse(raw);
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
  input: Omit<DirectiveSheetEntry, "seq"> | Omit<DirectiveAppliedEntry, "seq">,
): DirectiveJournal {
  const journal = replayDirectiveJournal(raw);
  const entry = DirectiveJournalEntrySchema.parse({ ...input, seq: journal.entries.length });
  if (entry.matchRevision < (journal.entries.at(-1)?.matchRevision ?? 0)) throw new Error("DIRECTIVE_JOURNAL_STALE_MATCH");
  if (entry.kind === "APPLIED" && journal.entries.some((e) => e.kind === "APPLIED" && e.commandId === entry.commandId)) {
    throw new Error("DIRECTIVE_JOURNAL_DUPLICATE_COMMAND");
  }
  return { ...journal, entries: [...journal.entries, entry] };
}

/** The journal as it stood at a match revision: entries after it are dropped (a save recovered to an older checkpoint). */
export function directiveJournalAtRevision(raw: unknown, revision: number): DirectiveJournal {
  const journal = replayDirectiveJournal(raw);
  return { ...journal, entries: journal.entries.filter((entry) => entry.matchRevision <= revision) };
}

/** The orders a side has in force: its latest SHEET entry, or none. */
export function directiveSheetForTeam(raw: DirectiveJournal, teamId: string): DirectiveSheet {
  for (let n = raw.entries.length - 1; n >= 0; n -= 1) {
    const entry = raw.entries[n]!;
    if (entry.kind === "SHEET" && entry.teamId === teamId) return entry.sheet;
  }
  return EMPTY_DIRECTIVE_SHEET;
}

/** The APPLIED entries by command id. */
export function appliedDirectivesByCommand(raw: DirectiveJournal): Map<string, DirectiveAppliedEntry> {
  const map = new Map<string, DirectiveAppliedEntry>();
  for (const entry of raw.entries) if (entry.kind === "APPLIED") map.set(entry.commandId, entry);
  return map;
}
