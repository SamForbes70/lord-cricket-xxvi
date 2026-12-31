import { expect, type Page } from "@playwright/test";
import { emptyDirectiveJournalV5, emptyODIDirectiveJournal } from "@lcxxvi/contracts";
import { verdictOf, type T20ReviewEvent } from "@lcxxvi/contracts/t20-review";
import { createPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import type { ODISession, T20Session } from "@lcxxvi/simulation";
import type { ODISessionV3 } from "@lcxxvi/simulation/odi-review";
import type { T20SessionV6 } from "@lcxxvi/simulation/t20-review";
import { odiArchivePinsFor, t20ArchivePinsFor } from "../../apps/web/src/match/protocol.js";
import { playV3, startV3 } from "../../scripts/step13/umpires/odi-review-game.js";
import { playV6, startV6 } from "../../scripts/step13/umpires/t20-review-game.js";

/**
 * Seeded matches of ADR 053, stopped where the browser tests take them up. Each is played by the real engine and handed to the
 * page as an exported save, so the page is given nothing that a player could not import. ODI has the same for one-day matches.
 */
const AT = "2026-12-29T00:00:00.000Z";
type AnyReviewSession = T20SessionV6 | ODISessionV3;
export function archiveOf(s: AnyReviewSession): Promise<Uint8Array> {
  const summary: SaveSummary = {
    saveId: "auto:reviews", kind: "AUTO", title: "Reviews", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name],
    ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: false,
  };
  const oneDay = s.setup.format === "ODI", pins = (oneDay ? odiArchivePinsFor : t20ArchivePinsFor)(s.setup.versions, s.setup.setupVersion);
  return createPortableArchive(s as unknown as T20Session | ODISession, summary, pins, AT, null, null, null, null, oneDay ? emptyODIDirectiveJournal() : emptyDirectiveJournalV5());
}
const payloads = (s: AnyReviewSession, type: string) => (s.events as { type: string; payload: unknown }[]).filter((e) => e.type === type).map((e) => e.payload);
export const reviewsIn = (s: AnyReviewSession) => payloads(s, "REVIEW_DECIDED") as T20ReviewEvent[];
/** What the cameras would say of the appeal a match waits with. Known to the tests only. */
export const truthOf = (s: AnyReviewSession, review: (s: AnyReviewSession) => AnyReviewSession) => { const r = reviewsIn(review(s)).at(-1)!; return { outcome: r.outcome, verdict: verdictOf(r.evidence) }; };


type Options<S> = { until: (s: S) => boolean; choose?: (s: S) => boolean };
/** The ways to stop one format's matches, given how to start match `m` and how to play it on. */
function stops<S extends AnyReviewSession>(start: (m: number) => S, playOn: (from: S, o: Options<S>) => S) {
  type Choose = (n: number) => boolean;
  const asked = (s: S) => (s.commands as { kind: string }[]).filter((c) => c.kind === "REVIEW_DECISION").length, balls = (s: S) => payloads(s, "DELIVERY_RECORDED").length;
  const play = (m: number, until: (s: S) => boolean, choose?: Choose) => playOn(start(m), { until, ...(choose ? { choose: (s: S) => choose(asked(s)) } : {}) });
  return {
    /** The match `m` until the appeal with this number (from 0) waits for an answer. Every earlier one is answered by `choose`, or by the computer's captain. */
    waitingAt: (m: number, appeal: number, choose?: Choose): S => play(m, (s) => s.core.reviews.pending !== null && asked(s) === appeal, choose),
    /** The match just before the ball that brings the appeal with this number, so that the page bowls it. */
    beforeAppeal(m: number, appeal: number, choose?: Choose): S {
      let before: S | null = null;
      play(m, (s) => { if (payloads(s, "APPEAL_DECIDED").length > appeal) return true; if (s.core.phase === "READY" && !s.core.reviews.pending) before = s; return false; }, choose);
      return before!;
    },
    /** The match with this number when its last over begins, every review answered by the computer's captain or by `choose`. */
    nearTheEnd(m: number, choose?: Choose): S {
      const all = balls(play(m, () => false, choose));
      return play(m, (s) => s.core.phase === "READY" && !s.core.reviews.pending && balls(s) >= all - 4, choose);
    },
  };
}
export const { waitingAt, beforeAppeal, nearTheEnd } = stops<T20SessionV6>((m) => startV6(m, 0, `match-reviews-${m}`), playV6);
/** The same for one-day matches. */
export const ODI = stops<ODISessionV3>((m) => startV3(m, 520, `match-odi-reviews-${m}`), playV3);

/** Opens the page with this save, the player captaining `side` ("BOTH" for no computer), and `storage` in the browser. */
export async function openSave(page: Page, s: AnyReviewSession, o: { mine?: string | "BOTH"; storage?: Record<string, string> } = {}): Promise<void> {
  const mine = o.mine ?? s.core.reviews.pending?.reviewTeamId ?? s.setup.teams[0].teamId, computer = mine === "BOTH" ? null : s.setup.teams.find((t) => t.teamId !== mine)!.teamId;
  await page.addInitScript(({ computer, storage }) => {
    if (computer) sessionStorage.setItem("lcxxvi-optional-ai-team", computer);
    for (const [k, v] of Object.entries(storage)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
  }, { computer, storage: o.storage ?? {} });
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 60_000 });
  await page.getByLabel("Import saved game").setInputFiles({ name: "reviews.lcxxvi", mimeType: "application/zip", buffer: Buffer.from(await archiveOf(s)) });
}
