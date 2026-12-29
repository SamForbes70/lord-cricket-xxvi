import { z } from "zod";
import { BasisPointsSchema, CounterSchema, HashSchema, IDSchema, PositiveCounterSchema } from "./core.js";
import { BOWLED_LENGTHS } from "./ball-record.js";
import { T20CommandSchema, T20MatchExecutionManifestV5Schema } from "./t20-match.js";
import { T20MatchSetupRequestV5Schema } from "./world.js";
/**
 * ADR 053: T20 matches whose umpires can be wrong, with player reviews. The shapes only: `@lcxxvi/simulation/t20-review` plays them, no screen does yet, and no
 * older union, set-up, command list or manifest knows them. The umpires' numbers are in `@lcxxvi/data/umpires`. This file is an
 * entry of its own, `@lcxxvi/contracts/t20-review`, so no page carries it before a match uses it.
 */
export const T20_MATCH_V6_VERSION = "LC_T20_MATCH_V6" as const;
export const T20_SETUP_V6_VERSION = "LC_T20_SETUP_V6" as const;
/** The export that will hold these matches and no others. Nothing reads or writes it yet. */
export const T20_REVIEWS_ARCHIVE_VERSION = "LC_ARCHIVE_V19_T20_REVIEWS" as const;

/* ---- The umpires ---- */
export const MATCH_UMPIRES_VERSION = "LC_MATCH_UMPIRES_V1" as const;
/** Which three umpires a match has, from its own public name. */
export const UMPIRE_DRAW_VERSION = "LC_UMPIRE_DRAW_V1" as const;
/** How good each of the ten is. */
export const UMPIRE_NUMBERS_VERSION = "LC_UMPIRE_NUMBERS_V1" as const;
export const MATCH_UMPIRE_IDS = ["bettina", "horace", "nalini", "tavita", "osric", "perpetua", "magnus", "hyacinth", "cornelius", "dulcie"] as const;
export const MatchUmpireIdSchema = z.enum(MATCH_UMPIRE_IDS);
/** What the form card says. A player and a computer captain are given this and never the number behind it. */
export const UMPIRE_FORMS = ["SHARP", "STEADY", "BOLD"] as const;
export const UmpireFormSchema = z.enum(UMPIRE_FORMS);
/** One umpire as a match stores them, so a later change to the table never alters an old match. */
export const MatchUmpireSchema = z.strictObject({
  id: MatchUmpireIdSchema,
  /** Clear mistakes in 10,000 close appeals, before any review. An umpire's call is never a clear mistake. */
  clearMistakesBp: BasisPointsSchema,
  form: UmpireFormSchema,
});
/** The set-up's one new entry. `ends[0]` is behind the stumps for the even overs, counting from 0, and `ends[1]` for the odd ones. */
export const MatchUmpiresSetupSchema = z.strictObject({
  version: z.literal(MATCH_UMPIRES_VERSION), draw: z.literal(UMPIRE_DRAW_VERSION), numbers: z.literal(UMPIRE_NUMBERS_VERSION),
  ends: z.tuple([MatchUmpireSchema, MatchUmpireSchema]),
  /** The third umpire is never wrong. Their number is stored with the others and decides nothing. */
  upstairs: MatchUmpireSchema,
}).superRefine((u, ctx) => {
  if (new Set([...u.ends, u.upstairs].map((x) => x.id)).size !== 3) ctx.addIssue({ code: "custom", message: "UMPIRE_TWICE" });
});
/** V5's set-up request with the match's three umpires. */
export const T20MatchSetupRequestV6Schema = T20MatchSetupRequestV5Schema.extend({ setupVersion: z.literal(T20_SETUP_V6_VERSION), umpires: MatchUmpiresSetupSchema });

/* ---- The engine's manifest and its commands ---- */
/** Everything about appeals and reviews that is the same for every umpire. The figures are in `@lcxxvi/data/umpires`. */
export const T20_REVIEW_POLICY_VERSION = "LC_T20_REVIEW_POLICY_V1" as const;
export const T20MatchExecutionManifestV6Schema = T20MatchExecutionManifestV5Schema.extend({
  engine: z.literal(T20_MATCH_V6_VERSION), reviewPolicy: z.literal(T20_REVIEW_POLICY_VERSION), reviewPolicyHash: HashSchema,
});
/** V6's own command list: every older command, and the answer to a review. `T20CommandSchema` is unchanged, so an older match refuses the answer. */
export const T20CommandV6Schema = z.discriminatedUnion("kind", [
  ...T20CommandSchema.options,
  z.strictObject({ commandId: IDSchema, expectedRevision: CounterSchema, actorId: IDSchema, kind: z.literal("REVIEW_DECISION"), payload: z.strictObject({ teamId: IDSchema, review: z.boolean() }) }),
]);

/* ---- Where the ball was ---- */
/**
 * LC_REVIEW_GEOMETRY_V1, whole millimetres. The zones are those of the ICC conditions (appendix D, 3.4.4 to 3.4.6): the
 * centre of the ball decides, and a ball that only touches a zone is the umpire's call. The wicket is 228.6 mm wide and 711.2 mm
 * high, with bails up to 12.7 mm above it, and a ball is 224 to 229 mm round.
 */
export const REVIEW_GEOMETRY = Object.freeze({
  version: "LC_REVIEW_GEOMETRY_V1", wicketHalfWidthMm: 114, wicketHeightMm: 724, ballRadiusMm: 36, pitchLengthMm: 20_120,
  /** A pad further from the stumps than this would bring in the ICC's rule about distance (3.4.6.4), so no close appeal is placed there. */
  furthestImpactMm: 2_500,
} as const);
const G = REVIEW_GEOMETRY;
/** The centre of the ball, across the pitch from the middle stump: below 0 is the batter's off side, above 0 the leg side. */
const LineMm = z.number().int().min(-1_500).max(1_500);
/** The centre of the ball above the ground. */
const HeightMm = z.number().int().min(G.ballRadiusMm).max(3_000);
const DistanceMm = PositiveCounterSchema.max(G.pitchLengthMm);
export const BallPlacesSchema = z.strictObject({
  /** Where it bounced, as a distance from the batter's stumps. Null for a full toss. */
  pitch: z.strictObject({ distanceMm: DistanceMm, lineMm: LineMm }).nullable(),
  /** Where it hit the pad. */
  impact: z.strictObject({ distanceMm: PositiveCounterSchema.max(G.furthestImpactMm), lineMm: LineMm, heightMm: HeightMm }),
  /** Where it would have reached the line of the stumps. */
  stumps: z.strictObject({ lineMm: LineMm, heightMm: HeightMm }),
});
/** Pitching has no umpire's call in cricket, and a full toss has no pitching at all. The review exhibitions keep their own three words. */
export const BallReadingsSchema = z.strictObject({
  pitching: z.enum(["IN_LINE", "OUTSIDE_OFF", "OUTSIDE_LEG", "FULL_TOSS"]),
  impact: z.enum(["IN_LINE", "UMPIRES_CALL", "OUTSIDE"]),
  wickets: z.enum(["HITTING", "UMPIRES_CALL", "MISSING"]),
});
export type BallPlaces = z.infer<typeof BallPlacesSchema>;
export type BallReadings = z.infer<typeof BallReadingsSchema>;
/** The only way a reading is made. The places decide, and nothing else is asked. */
export function readBallPlaces({ pitch, impact, stumps }: BallPlaces): BallReadings {
  const wide = (lineMm: number) => Math.max(0, Math.abs(lineMm) - G.wicketHalfWidthMm), high = Math.max(0, stumps.heightMm - G.wicketHeightMm);
  const off = wide(impact.lineMm), past = wide(stumps.lineMm) ** 2 + high ** 2;
  return {
    pitching: pitch === null ? "FULL_TOSS" : wide(pitch.lineMm) === 0 ? "IN_LINE" : pitch.lineMm < 0 ? "OUTSIDE_OFF" : "OUTSIDE_LEG",
    impact: off === 0 ? "IN_LINE" : off < G.ballRadiusMm ? "UMPIRES_CALL" : "OUTSIDE",
    wickets: past === 0 ? "HITTING" : past < G.ballRadiusMm ** 2 ? "UMPIRES_CALL" : "MISSING",
  };
}

/* ---- The two events, and what waits between them ---- */
export const T20_REVIEW_RECORD_VERSION = "LC_T20_REVIEW_RECORD_V1" as const;
export const APPEAL_EVENT_TYPE = "APPEAL_DECIDED" as const;
export const REVIEW_EVENT_TYPE = "REVIEW_DECIDED" as const;
export const REVIEWS_AN_INNINGS = 2;
const Decision = z.enum(["OUT", "NOT_OUT"]), ReviewsLeft = CounterSchema.max(REVIEWS_AN_INNINGS), InningsIndex = z.union([z.literal(0), z.literal(1)]);
const AppealKind = z.enum(["LBW", "CAUGHT_BEHIND"]);
/** What the batter, or the bowler and keeper, can sense. */
const Feeling = z.enum(["SURE", "UNSURE"]);
/**
 * A close appeal and the umpire's decision, written before anybody chooses. It holds only what the ground can see and what the
 * players feel. The answer is not here, nor a fingerprint of it: with so few answers, a fingerprint could be guessed.
 */
export const T20AppealEventSchema = z.strictObject({
  type: z.literal(APPEAL_EVENT_TYPE), version: z.literal(T20_REVIEW_RECORD_VERSION),
  /** The ball it belongs to: the `attemptOrdinal` of the delivery that will follow. */
  attemptOrdinal: CounterSchema, inningsIndex: InningsIndex, legalBallsBefore: CounterSchema.max(119),
  kind: AppealKind, strikerId: IDSchema, bowlerId: IDSchema,
  /** The umpire at the bowler's end, who decides both kinds. */
  umpire: MatchUmpireIdSchema, onField: Decision,
  /** The side the decision went against: the only one that may review. */
  reviewTeamId: IDSchema, reviewsLeft: ReviewsLeft, feeling: Feeling,
});
/** What the match state adds to V5's. While `pending` is not null the match waits for a `REVIEW_DECISION` and takes no other command. */
export const T20ReviewStateSchema = z.strictObject({
  /** Unsuccessful reviews each side has left in this innings. */
  reviewsLeft: z.record(IDSchema, ReviewsLeft),
  pending: T20AppealEventSchema.nullable(),
});
const LbwEvidenceSchema = z.strictObject({
  /** Always flat in the edge trace: the generator's pad contact has no bat in it. */
  kind: z.literal("LBW"), edge: z.literal(false),
  /** The length recorded for the ball. */
  length: z.enum(BOWLED_LENGTHS), places: BallPlacesSchema, readings: BallReadingsSchema,
}).superRefine(({ length, places, readings }, ctx) => {
  const wrong = (message: string) => ctx.addIssue({ code: "custom", message }), truth = readBallPlaces(places);
  if ((length === "FULL_TOSS") !== (places.pitch === null)) wrong("FULL_TOSS_HAS_NO_PITCH");
  if (places.pitch && places.pitch.distanceMm <= places.impact.distanceMm) wrong("PITCHED_BEHIND_THE_PAD");
  if (truth.pitching !== readings.pitching || truth.impact !== readings.impact || truth.wickets !== readings.wickets) wrong("READINGS_DO_NOT_FIT_PLACES");
});
export const T20ReviewEvidenceSchema = z.discriminatedUnion("kind", [LbwEvidenceSchema, z.strictObject({ kind: z.literal("CAUGHT_BEHIND"), edge: z.boolean() })]);
export type T20ReviewEvidence = z.infer<typeof T20ReviewEvidenceSchema>;
/** What the evidence says by itself. The batter always plays a stroke in this game, so a pad outside the line is never out. */
export function verdictOf(evidence: T20ReviewEvidence): "OUT" | "NOT_OUT" | "UMPIRES_CALL" {
  if (evidence.kind === "CAUGHT_BEHIND") return evidence.edge ? "OUT" : "NOT_OUT";
  const { pitching, impact, wickets } = evidence.readings;
  if (pitching === "OUTSIDE_LEG" || impact === "OUTSIDE" || wickets === "MISSING") return "NOT_OUT";
  return impact === "UMPIRES_CALL" || wickets === "UMPIRES_CALL" ? "UMPIRES_CALL" : "OUT";
}
export const T20_REVIEW_OUTCOMES = ["NOT_REVIEWED", "NO_REVIEWS_LEFT", "OVERTURNED", "STRUCK_DOWN", "UMPIRES_CALL"] as const;
/**
 * The review or the refusal, straight after the appeal, and always with the evidence: the TV shows an unreviewed wrong decision
 * afterwards. The delivery follows, as finally decided. The outcome must be the one the evidence gives.
 */
export const T20ReviewEventSchema = z.strictObject({
  type: z.literal(REVIEW_EVENT_TYPE), version: z.literal(T20_REVIEW_RECORD_VERSION),
  attemptOrdinal: CounterSchema, inningsIndex: InningsIndex,
  onField: Decision, outcome: z.enum(T20_REVIEW_OUTCOMES), evidence: T20ReviewEvidenceSchema, final: Decision,
  /** What the side that could review has left after this. */
  reviewsLeft: ReviewsLeft,
}).superRefine((r, ctx) => {
  const wrong = (message: string) => ctx.addIssue({ code: "custom", message }), verdict = verdictOf(r.evidence);
  const reviewed = r.outcome !== "NOT_REVIEWED" && r.outcome !== "NO_REVIEWS_LEFT";
  if (reviewed && r.outcome !== (verdict === "UMPIRES_CALL" ? "UMPIRES_CALL" : verdict === r.onField ? "STRUCK_DOWN" : "OVERTURNED")) wrong("OUTCOME_DOES_NOT_FIT_EVIDENCE");
  if ((r.final !== r.onField) !== (r.outcome === "OVERTURNED")) wrong("FINAL_DOES_NOT_FIT_OUTCOME");
  if (r.outcome === "NO_REVIEWS_LEFT" ? r.reviewsLeft !== 0 : r.outcome === "STRUCK_DOWN" ? r.reviewsLeft === REVIEWS_AN_INNINGS : r.reviewsLeft === 0) wrong("REVIEWS_LEFT_DO_NOT_FIT_OUTCOME");
});

/* ---- What a computer captain is told ---- */
export const T20_REVIEW_NOTE_VERSION = "LC_T20_REVIEW_NOTE_V1" as const;
/**
 * Everything a computer club may use to choose, and all of it is public. It names no player, team, match or seed, so nothing can
 * be looked up from it, and it is strict, so the answer cannot be slipped in.
 */
export const T20ReviewNoteSchema = z.strictObject({
  version: z.literal(T20_REVIEW_NOTE_VERSION),
  kind: AppealKind, onField: Decision, feeling: Feeling, reviewsLeft: ReviewsLeft.min(1),
  /** Whether the side choosing is batting or bowling: always batting after OUT, and bowling after NOT_OUT. */
  side: z.enum(["BATTING", "BOWLING"]),
  /** The striker's place in the order as they came in. */
  battingPlace: PositiveCounterSchema.max(11),
  inningsIndex: InningsIndex, runs: CounterSchema, wickets: CounterSchema.max(9),
  /** Legal balls left in the innings, this one counted, with any over a moment has taken already gone. */
  ballsLeft: PositiveCounterSchema.max(120),
  /** Runs that win the match, in a chase. */
  target: PositiveCounterSchema.nullable(),
  umpireForm: UmpireFormSchema,
}).superRefine((n, ctx) => {
  if ((n.onField === "OUT") !== (n.side === "BATTING")) ctx.addIssue({ code: "custom", message: "NOT_THIS_SIDES_REVIEW" });
  if ((n.inningsIndex === 1) !== (n.target !== null)) ctx.addIssue({ code: "custom", message: "TARGET_ONLY_IN_A_CHASE" });
});
export type MatchUmpireId = z.infer<typeof MatchUmpireIdSchema>;
export type UmpireForm = z.infer<typeof UmpireFormSchema>;
export type MatchUmpire = z.infer<typeof MatchUmpireSchema>;
export type MatchUmpiresSetup = z.infer<typeof MatchUmpiresSetupSchema>;
export type T20MatchSetupRequestV6 = z.infer<typeof T20MatchSetupRequestV6Schema>;
export type T20MatchExecutionManifestV6 = z.infer<typeof T20MatchExecutionManifestV6Schema>;
export type T20CommandV6 = z.infer<typeof T20CommandV6Schema>;
export type T20AppealEvent = z.infer<typeof T20AppealEventSchema>;
export type T20ReviewState = z.infer<typeof T20ReviewStateSchema>;
export type T20ReviewEvent = z.infer<typeof T20ReviewEventSchema>;
export type T20ReviewNote = z.infer<typeof T20ReviewNoteSchema>;
