import { expect, type Page } from "@playwright/test";
import type { DeliveryHighlightCue } from "@lcxxvi/contracts";
import { T20_BALL_EVENT_TYPE, type BallKind, type T20BallRecord } from "@lcxxvi/contracts/ball-record";
import { replayFor } from "../../apps/web/src/scenes/moments.js";
import { buildDuelView, type BallOrder, type CalledBall, type DuelFacts, type DuelView, type Hand, type Style } from "../../apps/web/src/match/duel-view.js";

/**
 * The match screen fed with written balls. calibrated-t20-05 is not switched on, so no match in the game records its balls
 * yet: a real quick match is played to its first decision, and from there this stands between the page and its worker. An
 * advance is answered with the next written ball, on the real screen; a bowling plan is answered and kept, to be read back.
 * `view.duel` comes from `buildDuelView`, the function the match worker is to use, so what the page is sent is what it will be.
 */
export type WrittenBall = Readonly<{
  record: Omit<T20BallRecord, "version" | "bowlerId" | "strikerId" | "attemptOrdinal">;
  result?: Partial<Pick<DeliveryHighlightCue, "legality" | "runsScored" | "batRuns" | "boundary" | "dismissalKind" | "trajectory">> & { sector?: number };
}>;
export type Feed = Readonly<{
  own: boolean; style: Style; hand: Hand; set: readonly BallKind[]; signature: BallKind | null; calls?: readonly CalledBall[]; order?: BallOrder; stamina?: number; balls: readonly WrittenBall[];
  /** Whether the wickets are ones the filmed replay picks (scenes/moments.ts). Off, none is: the live match decides that by chance. */
  filmed?: boolean;
}>;
type Start = { sequence: number; bowlerId: string; strikerId: string; bowlingTeamId: string; battingTeamId: string; index: number; legalBalls: number };

declare global { interface Window { __duel: { last: unknown; steps: unknown[] | null; at: number; plans: unknown[]; start(): Start; run(steps: unknown[]): void } } }

/** Before the page's own script. */
export async function installFeed(page: Page): Promise<void> {
  await page.addInitScript(() => {
    type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const RealWorker = window.Worker, feed: Any = { last: null, steps: null, at: -1, plans: [], worker: null };
    (window as unknown as Any).__duel = feed;
    const shown = (view: Any, step: Any): Any => {
      const next = structuredClone(view), ledger = next.innings[next.activeIndex], p = next.fieldPresentation;
      next.duel = step.duel;
      const mirrored = p.strikerHand !== step.hand;
      if (mirrored) { p.strikerHand = step.hand; for (const s of p.positions) s.point.x10 = 2000 - s.point.x10; p.keeperPoint.x10 = 2000 - p.keeperPoint.x10; }
      if (next.studies?.[step.bowlerId]) next.studies[step.bowlerId].bowlingStyle = step.style;
      if (next.bowlingPlan) next.bowlingPlan = { ...next.bowlingPlan, ...step.plan };
      if (!step.cue) return next;
      const cue = { ...step.cue, strikerName: next.names[step.cue.strikerId], bowlerName: next.names[step.cue.bowlerId] };
      if (cue.dismissalKind) cue.dismissedPlayerName = cue.strikerName;
      p.recentHighlights = [...p.recentHighlights, cue].slice(-12); p.latestHighlight = cue;
      const line = ledger.bowling[cue.bowlerId], bat = ledger.batting[cue.strikerId], legal = cue.legality === "LEGAL" ? 1 : 0;
      ledger.innings.runs += cue.runsScored; ledger.innings.legalBalls += legal; line.runsConceded += cue.runsScored; line.legalBalls += legal; bat.runs += cue.batRuns; bat.ballsFaced += legal;
      if (cue.dismissalKind) { ledger.innings.wickets += 1; line.wickets += 1; }
      return next;
    };
    window.Worker = class extends RealWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener("message", (e: MessageEvent) => { if ((e.data as Any)?.view) { feed.last = e.data; feed.worker = this; } });
      }
      override postMessage(message: any, transfer?: any): void { // eslint-disable-line @typescript-eslint/no-explicit-any
        if (!feed.steps || this !== feed.worker || !message?.requestId) { super.postMessage(message, transfer); return; }
        const last = feed.last as Any, kind = message.type === "COMMAND" ? message.command.kind : message.type;
        let view = last.view, revision = last.revision;
        if (kind === "ADVANCE_WITH_CAPTAINS" || kind === "ADVANCE") {
          const step = feed.steps[feed.at + 1];
          if (step) { feed.at += 1; revision += 1; view = shown(view, step); view.revision = revision; }
        } else if (kind === "SET_BOWLING_PLAN") {
          const plan = message.command.payload, duel = view.duel; feed.plans.push(plan); revision += 1;
          view = structuredClone(view); view.revision = revision; view.bowlingPlan = plan;
          const lean: Any = { "plan-swing": "SWING", "plan-yorkers": "YORKERS", "plan-short": "SHORT", "plan-change": "CHANGE" }, now = duel.choice.order, back = now.by === "CALLED" ? now.then : now;
          view.duel = { ...duel, choice: { ...duel.choice, order: plan.variationId === "bowlers-choice" ? { by: "BOWLER" } : lean[plan.variationId] ? { by: "SPELL_PLAN", plan: lean[plan.variationId] } : { by: "CALLED", ball: { kind: plan.variationId, length: plan.length }, then: back } } };
        }
        const reply = { ...last, advance: undefined, requestId: message.requestId, revision, view, error: null, ...(message.type === "COMMAND" ? { acknowledgement: { commandId: message.requestId, committedRevision: revision, fromSequence: 1, toSequence: 1, lastEventHash: view.lastEventHash } } : {}) };
        feed.last = reply;
        window.setTimeout(() => this.dispatchEvent(new MessageEvent("message", { data: reply })), 5);
      }
    } as typeof Worker;
    feed.start = () => {
      const v = feed.last.view, i = v.innings[v.activeIndex].innings;
      return { sequence: v.fieldPresentation.latestHighlight?.sequence ?? 20, bowlerId: i.bowlerId, strikerId: i.strikerEnd === "NORTH" ? i.northBatterId : i.southBatterId, bowlingTeamId: i.bowlingTeamId, battingTeamId: i.battingTeamId, index: v.activeIndex, legalBalls: i.legalBalls };
    };
    feed.run = (steps: unknown[]) => { feed.steps = steps; feed.at = -1; };
  });
}

const decision = (page: Page) => page.locator("#decision");
export const settled = async (page: Page) => { await expect(decision(page)).toHaveAttribute("aria-busy", "false", { timeout: 60_000 }); };
export async function advance(page: Page): Promise<void> {
  await decision(page).getByRole("button", { name: "Next delivery", exact: true }).click();
  await settled(page);
}

/** A real quick match, played to the first ball with the player's side bowling, or batting. */
export async function openMatch(page: Page, bowling: boolean): Promise<void> {
  await page.goto("/#title");
  await page.evaluate(() => { localStorage.setItem("lcxxvi-routine-picks", "on"); localStorage.setItem("lcxxvi-graphics-quality", "high"); });
  await page.getByRole("button", { name: /Quick match/i }).click();
  await expect(decision(page)).toBeVisible({ timeout: 60_000 });
  const side = bowling ? "BOWLING" : "BATTING";
  for (let n = 0; n < 30; n += 1) {
    await settled(page);
    const phase = await decision(page).getAttribute("data-phase");
    if (phase === "READY") break;
    if (phase === "TOSS") await decision(page).getByRole("button", { name: "Call heads" }).click();
    else if (phase === "AWAITING_INNINGS") await decision(page).getByRole("button", { name: bowling ? "Bowl first" : "Bat first" }).click();
    else await decision(page).locator("[data-candidate]:enabled").first().click();
  }
  await expect(decision(page)).toHaveAttribute("data-phase", "READY");
  // The toss is not ours to win: when the computer chose the other way, take the other seat by starting again.
  if ((await page.getByTestId("plan-buttons").getAttribute("data-side")) !== side) { await page.goto("about:blank"); await openMatch(page, bowling); }
}

const POINT: Record<number, { x10: number; y10: number }> = { 0: { x10: 1560, y10: 1500 }, 1: { x10: 1640, y10: 1120 }, 2: { x10: 1500, y10: 700 }, 3: { x10: 1180, y10: 420 }, 4: { x10: 820, y10: 420 }, 5: { x10: 480, y10: 720 }, 6: { x10: 340, y10: 1080 }, 7: { x10: 500, y10: 1480 } };
const KEEPER = { x10: 1000, y10: 1330 };

/** A recorded hash for the ball that the filmed replay picks, or passes over. */
function hashFor(sequence: number, r: NonNullable<WrittenBall["result"]>, filmed: boolean): string {
  const cue = { sequence, deliveryIndex: 0, inningsIndex: 0, boundary: r.boundary ?? "NONE", dismissalKind: r.dismissalKind ?? null, fieldOutcome: "NONE", trajectory: null, targetPoint: KEEPER, sectorStatus: "PITCH_CHANNEL_ONLY" } as const;
  for (let n = 0; n < 200; n += 1) {
    const eventHash = n.toString(16).padStart(64, "0");
    if ((replayFor({ ...cue, eventHash }, []) !== null) === filmed) return eventHash;
  }
  return "0".repeat(64); // a ball the replay never picks, or always does
}

/** Hands the page the written balls. The first advance shows the first of them. Returns every step's view of the duel. */
export async function startFeed(page: Page, feed: Feed): Promise<DuelView[]> {
  const at = await page.evaluate(() => window.__duel.start());
  const other = "written-other-side";
  const players: DuelFacts["players"] = new Map([
    [at.bowlerId, { playerId: at.bowlerId, teamId: at.bowlingTeamId, bowlingStyle: feed.style, batHand: "R" }],
    [at.strikerId, { playerId: at.strikerId, teamId: at.battingTeamId, bowlingStyle: null, batHand: feed.hand }],
  ]);
  const events: { sequence: number; type: string; payload: unknown }[] = [];
  const kinds = feed.set, usual = 1390;
  const duelNow = (order: BallOrder): DuelView => buildDuelView({
    events, players, controls: [feed.own ? at.bowlingTeamId : other], inningsIndex: at.index, strikerId: at.strikerId,
    bowler: { playerId: at.bowlerId, set: kinds, signature: feed.signature, staminaPercent: feed.stamina ?? 72, usualTenths: usual, topTenths: 1470 },
    order, calls: feed.calls ?? [],
  });
  const step = (cue: unknown) => ({ duel: duelNow(feed.order ?? { by: "BOWLER" }), cue, hand: feed.hand, style: feed.style, bowlerId: at.bowlerId, plan: { variationId: "bowlers-choice", length: "GOOD" } });
  // First the screen as it stands before a ball of the match, as every such match opens.
  const first = step(null);
  const steps = feed.balls.map((b, i) => {
    const sequence = at.sequence + 10 + i * 2, r = b.result ?? {}, legality = r.legality ?? "LEGAL", sector = r.sector;
    const record = { version: "LC_T20_BALL_RECORD_V1", attemptOrdinal: 500 + i, bowlerId: at.bowlerId, strikerId: at.strikerId, ...b.record, inningsIndex: at.index } as T20BallRecord;
    events.push({ sequence, type: "DELIVERY_RECORDED", payload: {} }, { sequence: sequence + 1, type: T20_BALL_EVENT_TYPE, payload: record });
    const target = sector === undefined ? (r.dismissalKind ? { x10: 1000, y10: 1190 } : KEEPER) : { ...POINT[sector]!, ...(feed.hand === "L" ? { x10: 2000 - POINT[sector]!.x10 } : {}) };
    const over = Math.floor(b.record.legalBallsBefore / 6), ball = (b.record.legalBallsBefore % 6) + 1;
    return step({
      sequence, eventHash: hashFor(sequence, r, feed.filmed ?? false), inningsIndex: at.index, deliveryIndex: 500 + i, overBallLabel: `${over}.${ball}${legality === "WIDE" ? "wd" : ""}`, strikerId: at.strikerId, strikerHand: feed.hand, bowlerId: at.bowlerId,
      momentKind: "DOT", isKeyMoment: false, runsScored: r.runsScored ?? r.batRuns ?? (legality === "WIDE" ? 1 : 0), batRuns: r.batRuns ?? 0, boundary: r.boundary ?? "NONE", legality, dismissalKind: r.dismissalKind ?? null, dismissedPlayerName: null,
      fieldOutcome: "NONE", executedLength: b.record.bowled.length, trajectory: sector === undefined ? null : r.trajectory ?? "GROUND", recordedSector: sector ?? null, displaySector: sector ?? null, sectorStatus: sector === undefined ? "PITCH_CHANNEL_ONLY" : "RECORDED_SECTOR",
      releasePoint: { x10: 1000, y10: 760 }, pitchBouncePoint: { x10: 1000, y10: 1000 }, strikerCreasePoint: { x10: 1000, y10: 1160 }, targetPoint: target,
      headline: "Written ball", detailText: "Written ball", trackingDisclaimer: "Written ball",
    });
  });
  await page.evaluate((s) => window.__duel.run(s), [first, ...steps]);
  await advance(page);
  if (feed.own) await expect(page.getByTestId("plan-buttons")).toHaveAttribute("data-step", "PLAN");
  return [first, ...steps].map((s) => s.duel);
}
