/**
 * P1 item 2: the "Why did that happen?" delivery inspector (docs/design/DELIVERY_INSPECTOR.md).
 * The inspector must show what the engine used for a ball and nothing else: its stage chances are the engine's own trace
 * (checked against the recorded trace hash), and its whole-ball distribution must equal the engine's probabilities.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { UserTourSchema } from "@lcxxvi/contracts";
import { viewTournament } from "@lcxxvi/projections";
import { generatedRunRoster, generatedSelections, tourCompetition } from "../../apps/web/src/tournament/generated-roster.js";
import { fixtureSeed, tournamentMatchIdentity } from "../../apps/web/src/tournament/runner.js";
import type { DeliveryRecorded, GenerateDeliveryRequest, WorldPack } from "@lcxxvi/contracts";
import { CALIBRATED_T20_03_MODEL_ID } from "@lcxxvi/contracts";
import { contextFromLedger, scoreDelivery } from "@lcxxvi/domain";
import { CALIBRATED_T20_03_MODEL_HASH, DELIVERY_STAGE_PACK_SHA256, EXP_LUT_SHA256, FIELD_REGISTRY, suggestedEleven } from "@lcxxvi/data";
import {
  createStateHasher, createT20CorpusRequest, createT20Session, executeT20Command,
  expectedGeneratorPhase, createRosterT20Session, executeRosterT20Command, rehydrateRosterT20Session, replayT20Events, fixtureAutopilotStep, generateDelivery, registeredModel, runFixtureODI, validateODIMatchSetup,
  validateT20MatchSetup, type DeliveryInspection, type ODISession, type T20Session,
} from "@lcxxvi/simulation";
import { INSPECTOR_OUTCOME_IDS, deliveryOutcomeDistribution, inspectDelivery, inspectT20Delivery, inspectorOutcomeOf } from "@lcxxvi/simulation/inspector";

const bytes = readFileSync("packages/data/worlds/fictional-eight-01.json");
const world = JSON.parse(bytes.toString("utf8")) as WorldPack;
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
const base = JSON.parse(readFileSync("tests/fixtures/world/t20-valid-setup.json", "utf8"));
const corpus = JSON.parse(readFileSync("tests/fixtures/t20/seed_corpus.json", "utf8")) as { cases: unknown[] };
const hash = (v: unknown) => createStateHasher().hash(v);

function t20Request(index: number, model: "synthetic" | "calibrated") {
  const byId = new Map(world.players.map((p) => [p.playerId, p]));
  const request = createT20CorpusRequest(corpus.cases[index], base, world as never) as unknown as {
    setupVersion: string; modelHash: string; setup: { modelId: string }; selectedTeams: { teamId: string }[];
  };
  request.selectedTeams = request.selectedTeams.map((s) => ({
    teamId: s.teamId,
    ...suggestedEleven(world.teams.find((t) => t.teamId === s.teamId)!.squadIds.map((id) => byId.get(id)!), "T20"),
  }));
  if (model === "calibrated") {
    request.setupVersion = "LC_T20_SETUP_V2";
    request.setup.modelId = CALIBRATED_T20_03_MODEL_ID;
    request.modelHash = CALIBRATED_T20_03_MODEL_HASH;
  }
  return request;
}
function playT20(index: number, model: "synthetic" | "calibrated"): T20Session {
  let s = createT20Session(validateT20MatchSetup(t20Request(index, model), bytes, manifest));
  for (let n = 0; s.core.phase !== "COMPLETE"; n += 1) {
    if (n > 3000) throw new Error("NO_PROGRESS");
    s = executeT20Command(s, fixtureAutopilotStep(s)).session;
  }
  return s;
}
function playODI(): ODISession {
  const raw = JSON.parse(readFileSync("tests/fixtures/world/odi-valid-setup.json", "utf8"));
  return runFixtureODI(validateODIMatchSetup(raw, bytes, manifest), 800);
}
const deliveries = (s: { events: readonly { sequence: number; type: string }[] }) =>
  s.events.filter((e) => e.type === "DELIVERY_RECORDED").map((e) => e.sequence);
type Verified = Extract<DeliveryInspection, { status: "VERIFIED" }>;
/** Vitest's worker RPC times out if one synchronous stretch runs for a minute; yield between batches. */
async function each<T>(items: readonly T[], fn: (item: T) => void): Promise<void> {
  for (let i = 0; i < items.length; i += 1) {
    fn(items[i]!);
    if (i % 8 === 7) await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

function checkInspection(s: T20Session | ODISession, sequence: number): Verified {
  const result = inspectDelivery(s, sequence);
  if (result.status !== "VERIFIED") throw new Error(`ball ${sequence}: ${result.reason}`);
  // Each stage is the engine's normalised distribution: it sums to exactly 1 and the drawn category was possible.
  for (const stage of result.stages) {
    expect(stage.categories.reduce((a, c) => a + c.probability, 0)).toBeCloseTo(1, 12);
    expect(stage.categories.find((c) => c.id === stage.selectedId)!.probability).toBeGreaterThan(0);
  }
  expect(result.outcomes).not.toBeNull();
  const total = result.outcomes!.reduce((a, o) => a + o.probability, 0);
  expect(Math.abs(total - 1)).toBeLessThan(1e-9);
  expect(result.outcomes!.map((o) => o.id)).toEqual([...INSPECTOR_OUTCOME_IDS]);
  expect(result.outcomes!.find((o) => o.id === result.realisedOutcome)!.probability).toBeGreaterThan(0);
  const recorded = (s.events[sequence - 1]!.payload as { event: DeliveryRecorded }).event;
  expect(result.realisedOutcome).toBe(inspectorOutcomeOf(recorded));
  return result;
}

describe("delivery inspector", () => {
  const synthetic = playT20(0, "synthetic");
  const calibrated = playT20(1, "calibrated");
  const odi = playODI();

  it("explains every ball of a synthetic-alpha-01 T20 match exactly (trace hash verified, distribution sums to 1)", async () => {
    const sequences = deliveries(synthetic);
    expect(sequences.length).toBeGreaterThan(150);
    await each(sequences, (sequence) => checkInspection(synthetic, sequence));
  }, 120_000);

  it("explains every ball of a calibrated-t20-03 T20 match exactly", async () => {
    await each(deliveries(calibrated), (sequence) => {
      const r = checkInspection(calibrated, sequence);
      expect(r.factors.modelId).toBe(CALIBRATED_T20_03_MODEL_ID);
      expect(r.factors.components).toEqual({ skill: true, delivery: true, tactics: true });
      expect(r.factors.bowler.variation).not.toBeNull();
    });
  }, 120_000);

  it("explains sampled balls of a synthetic-alpha-01 one-day match exactly", async () => {
    const sequences = deliveries(odi);
    expect(sequences.length).toBeGreaterThan(400);
    await each(sequences.filter((_, i) => i % 5 === 0), (sequence) => {
      const r = checkInspection(odi, sequence);
      expect(r.factors.format).toBe("ODI");
      expect(r.factors.components).toEqual({ skill: false, delivery: false, tactics: false });
    });
  }, 120_000);

  it("reports the stage chances the engine drew from, in the engine's draw order", () => {
    const r = checkInspection(calibrated, deliveries(calibrated)[0]!);
    expect(r.stages[0]!.key).toBe("EXECUTED_LENGTH");
    expect(r.stages[1]!.key).toBe("LEGALITY");
    expect(r.stages.at(-1)!.key === "RUNS" || r.stages.some((s) => s.key === "RUNS") || r.realisedOutcome === "WICKET").toBe(true);
  });

  // Independent of the inspector's mirror: draw the same pre-ball request under many seeds through the engine's own
  // generateDelivery and compare the observed outcome frequencies with the enumerated distribution.
  for (const [label, pick] of [["synthetic-alpha-01", 37], ["calibrated-t20-03", 101], ["calibrated-t20-03", 233]] as const) {
    it(`matches the engine's own probabilities (${label}, ball ${pick}): the distribution equals generateDelivery's frequencies`, async () => {
      const session = label === "synthetic-alpha-01" ? synthetic : calibrated;
      const sequence = deliveries(session)[pick]!;
      const inspected = checkInspection(session, sequence);
      const req = captureRequest(session, sequence);
      const exact = deliveryOutcomeDistribution(req);
      for (const o of inspected.outcomes!) expect(o.probability).toBeCloseTo(exact[o.id], 12);
      const n = 6000, counts = Object.fromEntries(INSPECTOR_OUTCOME_IDS.map((id) => [id, 0])) as Record<string, number>;
      await each(Array.from({ length: n }, (_, i) => i), (i) => {
        const g = generateDelivery({ ...req, seed: `inspector-check-${i}` });
        counts[inspectorOutcomeOf(scoreDelivery(req.context, g.resolution))]! += 1;
      });
      for (const id of INSPECTOR_OUTCOME_IDS) {
        const p = exact[id], se = Math.sqrt(Math.max(p * (1 - p), 1e-6) / n);
        expect(Math.abs(counts[id]! / n - p)).toBeLessThan(5 * se + 1e-3);
      }
    }, 120_000);
  }

  it("changes nothing: the session, its events and its hashes are untouched", () => {
    const before = hash(calibrated);
    for (const sequence of deliveries(calibrated).slice(0, 20)) inspectDelivery(calibrated, sequence);
    expect(hash(calibrated)).toBe(before);
  });

  it("never returns the seed, a random draw or a draw address", () => {
    const text = JSON.stringify(deliveries(synthetic).slice(0, 30).map((sq) => inspectDelivery(synthetic, sq)));
    expect(text).not.toContain(synthetic.setup.seed);
    expect(text).not.toMatch(/"draw"|"address"|"seed"|eventOrdinal/);
  });

  it("refuses rather than guesses: a non-delivery entry, a tampered trace hash and a red-ball session are unavailable", () => {
    expect(inspectDelivery(synthetic, 1).status).toBe("UNAVAILABLE");
    const sequence = deliveries(synthetic)[5]!;
    const tampered = structuredClone(synthetic);
    (tampered.events[sequence - 1]!.payload as { traceHash: string }).traceHash = "0".repeat(64);
    expect(inspectDelivery(tampered, sequence).status).toBe("UNAVAILABLE");
    const redBall = { ...synthetic, setup: { ...synthetic.setup, format: "RED_BALL" } } as unknown as T20Session;
    expect(inspectDelivery(redBall, sequence)).toMatchObject({ status: "UNAVAILABLE" });
  });

  it("item 67: the T20-only inspector gives inspectDelivery's answer for a T20 ball and refuses a one-day session", () => {
    for (const s of [synthetic, calibrated]) {
      for (const sequence of [1, ...deliveries(s).filter((_, i) => i % 40 === 0)]) {
        expect(inspectT20Delivery(s, sequence)).toEqual(inspectDelivery(s, sequence));
      }
    }
    const sequence = deliveries(odi)[3]!;
    expect(inspectDelivery(odi, sequence).status).toBe("VERIFIED");
    expect(inspectT20Delivery(odi as unknown as T20Session, sequence)).toMatchObject({ status: "UNAVAILABLE", reason: "This explainer covers T20 matches only." });
  });

  it("explains a ball of a session rebuilt from its event chain only, as a career archive replay is", () => {
    const replayed = replayT20Events(synthetic.setup, synthetic.events);
    expect(replayed.commands).toEqual([]);
    for (const sequence of deliveries(replayed).filter((_, i) => i % 40 === 0)) {
      expect(inspectDelivery(replayed, sequence)).toEqual(inspectDelivery(synthetic, sequence));
    }
  });

  it("explains a ball of a roster T20 match (tours, auctions, lifecycle careers)", async () => {
    const tour = UserTourSchema.parse({ tourId: "user-tour-inspect", title: "Vale Tour", format: "T20", hostTeamId: "team-02", touringName: "Wanderers XI", matches: 3, groundIds: ["ground-02"] });
    const roster = generatedRunRoster(world, { tour });
    const fixture = viewTournament(tourCompetition(tour), []).next!;
    const request = { ...tournamentMatchIdentity("run-inspect", fixture.matchNumber), seed: fixtureSeed("seed-inspect", fixture.fixtureId), format: "T20" as const,
      selection: { groundId: fixture.groundId, teams: generatedSelections(world, roster.squads, fixture, "T20") } };
    const pack = JSON.parse(JSON.stringify(roster.pack));
    let s = createRosterT20Session(pack, request);
    while (s.core.phase !== "COMPLETE") s = executeRosterT20Command(s, fixtureAutopilotStep(s as unknown as T20Session)).session;
    const session = rehydrateRosterT20Session(JSON.parse(JSON.stringify(s)), pack) as unknown as T20Session;
    await each(deliveries(session).filter((_, i) => i % 25 === 0), (sequence) => checkInspection(session, sequence));
  }, 120_000);

  it("is not reachable by the computer captains", () => {
    const aiFiles = [
      ...readdirSync("packages/ai/src").map((f) => `packages/ai/src/${f}`),
      "apps/web/src/match/ai-opponent.ts", "apps/web/src/match/advance-with-captains.ts", "apps/web/src/match/routine-picks.ts",
      "apps/web/src/match/recommendation.ts",
    ].filter((f) => f.endsWith(".ts"));
    for (const file of aiFiles) expect(readFileSync(file, "utf8")).not.toMatch(/inspectDelivery|delivery-inspector|deliveryOutcomeDistribution/);
  });
});

/**
 * The generator request for a recorded ball, rebuilt independently of the inspector: the engine's command log is
 * re-executed up to the ball (splitting the over into single-ball advances, which draws the same addresses), and the
 * request is proved to be the engine's by the trace hash the event recorded.
 */
function captureRequest(s: T20Session, sequence: number): GenerateDeliveryRequest {
  const inspected = inspectDelivery(s, sequence) as Verified;
  const { req } = rebuild(s, sequence);
  expect(req.context.strikerId).toBe(inspected.factors.batter.playerId);
  const g = generateDelivery(req);
  expect(hash(g.trace)).toBe((s.events[sequence - 1]!.payload as { traceHash: string }).traceHash);
  return req;
}
function rebuild(s: T20Session, sequence: number): { req: GenerateDeliveryRequest } {
  let r = createT20Session(s.setup);
  for (const command of s.commands) {
    const next = executeT20Command(r, command).session;
    if (next.events.length >= sequence) break;
    r = next;
  }
  // r ends before the ADVANCE that bowled the ball; bowl that over's earlier balls one at a time.
  while (r.events.length < sequence - 1) {
    r = executeT20Command(r, { commandId: `inspect-${r.revision}`, expectedRevision: r.revision, actorId: "SYSTEM", kind: "ADVANCE", payload: { scope: "DELIVERY" } }).session;
  }
  return { req: engineRequest(r) };
}
/** Written independently from the engine's `generate` in t20-match.ts for this test. */
function engineRequest(s: T20Session): GenerateDeliveryRequest {
  const model = registeredModel(s.setup.versions.model, s.setup.versions.modelHash)!;
  const l = s.core.innings[s.core.activeInningsIndex]!, context = contextFromLedger(l);
  const p = (id: string) => s.setup.teams.flatMap((t) => t.xi).find((x) => x.playerId === id)!;
  const bat = p(context.strikerId), bowl = p(context.bowlerId), keeper = p(context.keeperId);
  return {
    kind: "GENERATE_DELIVERY", generatorVersion: "LC_CONDITIONAL_DELIVERY_V1", stagePackId: "synthetic-alpha-01-delivery-v1",
    stagePackHash: DELIVERY_STAGE_PACK_SHA256, randomVersion: "SHA256_COUNTER_V1", probabilityVersion: s.executionManifest.probabilityVersion,
    modelId: model.modelId, modelHash: model.modelHash, lutVersion: "LC_EXP_LUT_V1", lutHash: EXP_LUT_SHA256,
    rulesHash: s.setup.versions.rulesHash, matchId: s.setup.matchId, seed: s.setup.seed, attemptOrdinal: s.core.globalAttemptOrdinal,
    format: "T20", phase: expectedGeneratorPhase("T20", l.innings.legalBalls), context,
    bowling: { bowlingStyle: bowl.bowlingStyle!, controlRating: bowl.skills.T20.control, movementRating: bowl.skills.T20.movement,
      fatigueBp: s.core.fatigueBp[bowl.playerId]!, line: s.core.bowlingPlan!.line, intendedLength: s.core.bowlingPlan!.length,
      effort: s.core.bowlingPlan!.effort, variationId: "stock", ...(model.skillPack ? { variationRating: bowl.skills.T20.variation } : {}) },
    batting: { defenceRating: bat.skills.T20.defence, timingRating: bat.skills.T20.timing, powerRating: bat.skills.T20.power,
      rotationRating: bat.skills.T20.rotation, vsPaceRating: bat.skills.T20.vsPace, vsSpinRating: bat.skills.T20.vsSpin,
      aggression: s.core.battingPlans[bat.playerId]?.aggression ?? 2, intent: s.core.battingPlans[bat.playerId]?.intent ?? "NORMAL",
      attemptedStroke: true, shotSectorWeights: [...bat.shotSectorWeights] },
    conditions: { seamBp: s.core.pitch.seamBp, turnBp: s.core.pitch.turnBp },
    field: { keeper: { keepingRating: keeper.skills.T20.keeping, catchingRating: keeper.skills.T20.catching, throwingRating: keeper.skills.T20.throwing },
      slots: s.core.fieldSlots.map((slot) => {
        const f = p(slot.playerId), pos = FIELD_REGISTRY.positions.find((x) => x.slotId === slot.slotId)!;
        return { playerId: slot.playerId, sector: pos.sector, depth: pos.depth, role: slot.slotId.startsWith("slip") ? "SLIP" as const : "NORMAL" as const,
          catchingRating: f.skills.T20.catching, throwingRating: f.skills.T20.throwing };
      }) },
  } as GenerateDeliveryRequest;
}

describe("delivery inspector words", () => {
  it("never rounds a possible chance down to 0% or up to 100%", async () => {
    const { percent } = await import("../../apps/web/src/match/delivery-inspector-text.js");
    expect(percent(0)).toBe("0%");
    expect(percent(0.0004)).toBe("under 0.1%");
    expect(percent(0.2834)).toBe("28.3%");
    expect(percent(0.99995)).toBe("over 99.9%");
    expect(percent(1)).toBe("100.0%");
  });
  it("uses no en or em dashes in its words", () => {
    for (const file of ["apps/web/src/match/DeliveryInspector.tsx", "apps/web/src/match/delivery-inspector-text.ts", "packages/simulation/src/delivery-inspector.ts", "docs/design/DELIVERY_INSPECTOR.md"]) {
      expect(readFileSync(file, "utf8")).not.toMatch(/[–—]/);
    }
  });
});
