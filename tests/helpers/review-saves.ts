import { expect, type Page } from "@playwright/test";
import { emptyDirectiveJournalV5 } from "@lcxxvi/contracts";
import { verdictOf, type T20AppealEvent, type T20ReviewEvent } from "@lcxxvi/contracts/t20-review";
import { createPortableArchive, type SaveSummary } from "@lcxxvi/persistence";
import type { T20Session } from "@lcxxvi/simulation";
import type { T20SessionV6 } from "@lcxxvi/simulation/t20-review";
import { t20ArchivePinsFor } from "../../apps/web/src/match/protocol.js";
import { playV6, startV6 } from "../../scripts/step13/umpires/t20-review-game.js";

/**
 * Seeded matches of ADR 053, stopped where the browser tests take them up. Each is played by the real engine and handed to the
 * page as an exported save, so the page is given nothing that a player could not import.
 */
const AT = "2026-12-29T00:00:00.000Z";
export function archiveOf(s: T20SessionV6): Promise<Uint8Array> {
  const summary: SaveSummary = {
    saveId: "auto:reviews", kind: "AUTO", title: "Reviews", matchGameId: s.setup.gameId, matchId: s.setup.matchId, teams: [s.setup.teams[0].name, s.setup.teams[1].name],
    ground: s.setup.ground.name, phase: s.core.phase, revision: s.revision, eventCount: s.events.length, lastEventHash: s.lastEventHash, updatedAt: AT, completed: false,
  };
  return createPortableArchive(s as unknown as T20Session, summary, t20ArchivePinsFor(s.setup.versions, s.setup.setupVersion), AT, null, null, null, null, emptyDirectiveJournalV5());
}
export const reviewsIn = (s: T20SessionV6) => s.events.filter((e) => e.type === "REVIEW_DECIDED").map((e) => e.payload as unknown as T20ReviewEvent);
/** The match `m` until the appeal with this number (from 0) waits for an answer. Every earlier one is answered by `choose`, or by the computer's captain. */
export function waitingAt(m: number, appeal: number, choose?: (n: number) => boolean): T20SessionV6 {
  const asked = (s: T20SessionV6) => s.commands.filter((c) => c.kind === "REVIEW_DECISION").length;
  return playV6(startV6(m, 0, `match-reviews-${m}`), { until: (s) => s.core.reviews.pending !== null && asked(s) === appeal, ...(choose ? { choose: (s: T20SessionV6) => choose(asked(s)) } : {}) });
}
/** What the cameras would say of the appeal a match waits with. Known to the tests only. */
export const truthOf = (s: T20SessionV6, review: (s: T20SessionV6) => T20SessionV6) => { const r = reviewsIn(review(s)).at(-1)!; return { outcome: r.outcome, verdict: verdictOf(r.evidence) }; };
export type Pending = T20AppealEvent;

/** Opens the page with this save, the player captaining `side` ("BOTH" for no computer), and `storage` in the browser. */
export async function openSave(page: Page, s: T20SessionV6, o: { mine?: string | "BOTH"; storage?: Record<string, string> } = {}): Promise<void> {
  const mine = o.mine ?? s.core.reviews.pending?.reviewTeamId ?? s.setup.teams[0].teamId, computer = mine === "BOTH" ? null : s.setup.teams.find((t) => t.teamId !== mine)!.teamId;
  await page.addInitScript(({ computer, storage }) => {
    if (computer) sessionStorage.setItem("lcxxvi-optional-ai-team", computer);
    for (const [k, v] of Object.entries(storage)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
  }, { computer, storage: o.storage ?? {} });
  await page.goto("/#exhibition");
  await expect(page.getByRole("button", { name: "Confirm XIs and start" })).toBeEnabled({ timeout: 60_000 });
  await page.getByLabel("Import saved game").setInputFiles({ name: "reviews.lcxxvi", mimeType: "application/zip", buffer: Buffer.from(await archiveOf(s)) });
}

/** The match just before the ball that brings the appeal with this number, so that the page bowls it. */
export function beforeAppeal(m: number, appeal: number, choose?: (n: number) => boolean): T20SessionV6 {
  const asked = (s: T20SessionV6) => s.commands.filter((c) => c.kind === "REVIEW_DECISION").length, seen = (s: T20SessionV6) => s.events.filter((e) => e.type === "APPEAL_DECIDED").length;
  let before: T20SessionV6 | null = null;
  playV6(startV6(m, 0, `match-reviews-${m}`), { until: (s) => { if (seen(s) > appeal) return true; if (s.core.phase === "READY" && !s.core.reviews.pending) before = s; return false; }, ...(choose ? { choose: (s: T20SessionV6) => choose(asked(s)) } : {}) });
  return before!;
}

/** The match with this number when its last over begins, every review answered by the computer's captain or by `choose`. */
export function nearTheEnd(m: number, choose?: (n: number) => boolean): T20SessionV6 {
  const asked = (s: T20SessionV6) => s.commands.filter((c) => c.kind === "REVIEW_DECISION").length, play = (until: (s: T20SessionV6) => boolean) => playV6(startV6(m, 0, `match-reviews-${m}`), { until, ...(choose ? { choose: (s: T20SessionV6) => choose(asked(s)) } : {}) });
  const balls = play(() => false).events.filter((e) => e.type === "DELIVERY_RECORDED").length;
  return play((s) => s.core.phase === "READY" && !s.core.reviews.pending && s.events.filter((e) => e.type === "DELIVERY_RECORDED").length >= balls - 4);
}
