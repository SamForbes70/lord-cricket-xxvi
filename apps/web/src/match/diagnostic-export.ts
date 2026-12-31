import { canonicalJson, PROBABILITY_MODEL_ID } from "@lcxxvi/contracts";
import type { T20Session, ODISession, Red5Session } from "@lcxxvi/simulation";
import type { Request, SeenAppeal } from "./protocol.js";
import { shownDiagnostic } from "./side-view.js";

type Session = T20Session | ODISession | Red5Session;
export type DiagnosticFailure = { requestType: string; sequence: number | null; invariantCode: string | null; command: Extract<Request, { type: "COMMAND" }>["command"] | null };
export type DiagnosticPreview = { format: string | null; eventCount: number; revision: number | null; byteCount: number; sha256: string; failure: { requestType: string; sequence: number | null; invariantCode: string | null } | null; includesSeed: boolean; engine: string | null; rulesHash: string | null; modelHash: string | null;
  /** The file's version and the model the match records (rollout step 2). Absent in previews made before it. */
  fileVersion?: "LC_MATCH_DIAGNOSTIC_V1" | "LC_MATCH_DIAGNOSTIC_V2"; model?: string | null };
/** V1, unchanged, for every match on synthetic-alpha-01 and for no match at all. */
export const DIAGNOSTIC_VERSION = "LC_MATCH_DIAGNOSTIC_V1" as const;
/**
 * Rollout step 2 (docs/decisions/ADR-035-GAMEPLAY-MODEL-EXHIBITIONS.md): a match on another gameplay model. V1 states
 * `modelStatus: "SYNTHETIC_ALPHA"`, which would be untrue here, so V2 drops it and names the match's own model instead.
 */
export const GAMEPLAY_DIAGNOSTIC_VERSION = "LC_MATCH_DIAGNOSTIC_V2" as const;

/**
 * The seed makes every future draw of an unfinished match replayable, so it is included only when the
 * match is complete or the player explicitly opts in. It never appears in the preview text.
 *
 * ADR 051: `hidden` is the side the computer captains, or null. Until the match is over the file leaves out what the page is
 * not told about that side, unless the player opts in to the seed, which gives the whole match away in any case.
 */
export async function createDiagnostic(session: Session | null, failure: DiagnosticFailure | null, includeSeed = false, appeals: readonly Pick<SeenAppeal, "review">[] | null = null, hidden: string | null = null): Promise<{ preview: DiagnosticPreview; bytes: Uint8Array }> {
  const seed = session && (includeSeed || session.core?.phase === "COMPLETE") ? session.setup.seed : null;
  // A diagnostic must never fail: a session without recorded versions is reported as V1, as before.
  const model = (session?.setup as { versions?: { model?: string } } | undefined)?.versions?.model ?? null;
  const gameplay = model !== null && model !== PROBABILITY_MODEL_ID;
  // ADR 053: the evidence of a decision that was right and not reviewed is nobody's to see, here as on the screen.
  let seen = 0;
  const shown = session?.setup.format === "T20" && hidden !== null && !includeSeed ? shownDiagnostic(session as T20Session, hidden, failure?.command ?? null) : null;
  const all = (shown?.events ?? session?.events ?? []) as readonly { type: string }[];
  const events = !appeals ? all : all.map((e) => (e.type === "REVIEW_DECIDED" ? { ...e, payload: appeals[seen++]!.review } : e));
  const body = { format: session?.setup.format ?? null,
    gameId: session?.setup.gameId ?? null, matchId: session?.setup.matchId ?? null,
    seed, revision: session?.revision ?? null,
    manifest: session?.executionManifest ?? null, lastEventHash: session?.lastEventHash ?? null,
    failure: failure && shown ? { ...failure, command: shown.command } : failure, events };
  const report = gameplay
    ? { version: GAMEPLAY_DIAGNOSTIC_VERSION, model, ...body }
    : { version: DIAGNOSTIC_VERSION, modelStatus: "SYNTHETIC_ALPHA", ...body };
  const bytes = new TextEncoder().encode(canonicalJson(report));
  if (bytes.length > 20 * 1024 * 1024) throw new Error("Diagnostic exceeds the 20 MiB export limit.");
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const sha256 = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
  return { bytes, preview: { format: report.format, eventCount: report.events.length, revision: report.revision,
    byteCount: bytes.length, sha256, includesSeed: report.seed !== null,
    engine: report.manifest?.engine ?? null, rulesHash: report.manifest?.rulesHash ?? null, modelHash: report.manifest?.modelHash ?? null,
    fileVersion: report.version, model,
    failure: failure ? { requestType: failure.requestType, sequence: failure.sequence, invariantCode: failure.invariantCode } : null } };
}
