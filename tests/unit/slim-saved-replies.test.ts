import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { canonicalJson } from "@lcxxvi/contracts";
import { MATCH_SAVED_REPLY_SLIM_VERSION, MatchSavedReplySlimV1Schema } from "@lcxxvi/contracts/match-saved-reply";
import { red5EventChainManifest, red5FixtureAutopilotStep, replayRed5Events, type Red5Session } from "@lcxxvi/simulation";
import { createRed5MatchController } from "../../apps/web/src/match/controller-red5.js";
import { UI_VERSION, type Request } from "../../apps/web/src/match/protocol.js";
import { savedMatchReplyKind, slimMatchReplyJson } from "../../apps/web/src/match/saved-reply.js";

/**
 * Owner decision 198 (docs/pavilion/SLIM_SAVED_REPLIES.md): a new match command record keeps the reply without the match
 * view and catalogue, as LC_MATCH_SAVED_REPLY_SLIM_V1. The stored reply then stays the same size however long the
 * match runs, where the whole reply grows with it. The browser side (old saves load and play on, copies, export and
 * import) is tests/m4/slim-saved-replies.spec.ts.
 */
const world = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
type Command = Extract<Request, { type: "COMMAND" }>["command"];

const ajv = new Ajv2020.default({ strict: true, allErrors: true });
addFormats.default(ajv);
const ajvSlim = ajv.compile(JSON.parse(readFileSync("packages/contracts/schemas/MatchSavedReplySlimV1Schema.json", "utf8")));

function redBall(seed: string) {
  const c = createRed5MatchController(world, manifest, () => seed, () => ({ gameId: `game-${seed}`, matchId: `match-${seed}` }));
  let serial = 0;
  const boot = c.handle({ version: UI_VERSION, requestId: `ui-${++serial}`, expectedRevision: 0, type: "BOOT" });
  const teams = boot.catalog!.teams;
  const start = c.handle({ version: UI_VERSION, requestId: `ui-${++serial}`, expectedRevision: 0, type: "START", format: "RED_BALL",
    selections: [teams[0]!.suggested, teams[1]!.suggested], groundId: boot.catalog!.grounds[0]!.id });
  /** The next request the player's page would send: one over when the match is ready, else the autopilot's choice. */
  const next = (session: Red5Session, revision: number): Extract<Request, { type: "COMMAND" }> => {
    const id = `ui-${++serial}`;
    const proposal = red5FixtureAutopilotStep(session);
    const command = session.core.phase === "READY"
      ? { kind: "ADVANCE", payload: { scope: "OVER" }, actorId: "SYSTEM" }
      : { ...proposal, actorId: proposal.actorId.startsWith("AI:") ? `USER:${proposal.actorId.slice(3)}` : proposal.actorId };
    return { version: UI_VERSION, type: "COMMAND", origin: "HUMAN", requestId: id, expectedRevision: revision,
      command: { ...command, commandId: id, expectedRevision: revision } as Command };
  };
  return { c, boot, start, next };
}

describe("owner decision 198: slim saved match replies", () => {
  it("a slim reply keeps the identifying fields, revision, error and verification, and matches both validators", () => {
    const m = redBall("slim-replies-1");
    // The START reply as the worker saved it before (whole) and as it saves it now (slim).
    const slimText = slimMatchReplyJson(m.start);
    const slim = JSON.parse(slimText) as Record<string, unknown>;
    expect(Object.keys(slim).sort()).toEqual(["error", "pins", "requestId", "revision", "savedReplyVersion", "verification", "version"]);
    expect(slim).toEqual({
      savedReplyVersion: MATCH_SAVED_REPLY_SLIM_VERSION,
      version: m.start.version,
      requestId: m.start.requestId,
      revision: m.start.revision,
      pins: m.start.pins,
      error: null,
      verification: null,
    });
    expect(slimText).toBe(canonicalJson(slim));
    expect(MatchSavedReplySlimV1Schema.safeParse(slim).success).toBe(true);
    expect(ajvSlim(slim)).toBe(true);
    expect(m.start.view).not.toBeNull();
    // Each validator refuses the view, the catalogue or an unknown version.
    for (const bad of [{ ...slim, view: m.start.view }, { ...slim, catalog: null }, { ...slim, savedReplyVersion: "LC_MATCH_SAVED_REPLY_SLIM_V2" }]) {
      expect(MatchSavedReplySlimV1Schema.safeParse(bad).success).toBe(false);
      expect(ajvSlim(bad)).toBe(false);
    }
  });

  it("tells the three kinds of stored reply apart, and flags a slim reply that does not match its schema", () => {
    const m = redBall("slim-replies-2");
    expect(savedMatchReplyKind(canonicalJson(m.start))).toBe("FULL");
    expect(savedMatchReplyKind("")).toBe("EMPTY");
    expect(savedMatchReplyKind(slimMatchReplyJson(m.start))).toBe("SLIM_V1");
    const tampered = JSON.parse(slimMatchReplyJson(m.start)) as Record<string, unknown>;
    expect(savedMatchReplyKind(canonicalJson({ ...tampered, view: {} }))).toBe("INVALID");
    expect(savedMatchReplyKind(`${slimMatchReplyJson(m.start)}x`)).toBe("INVALID");
  });

  it("the stored reply stays the same size through a five-day match while the whole reply grows with it", () => {
    const m = redBall("slim-replies-3");
    let revision = m.start.revision;
    const full: number[] = [];
    const slim: number[] = [];
    for (let i = 0; i < 90; i++) {
      const response = m.c.handle(m.next(m.c.peek() as Red5Session, revision));
      expect(response.error).toBeNull();
      revision = response.revision;
      full.push(canonicalJson(response).length);
      const text = slimMatchReplyJson(response);
      expect(ajvSlim(JSON.parse(text))).toBe(true);
      slim.push(text.length);
    }
    expect(Math.max(...slim)).toBeLessThan(1_000);
    expect(Math.max(...slim) - Math.min(...slim)).toBeLessThan(40);
    // The whole reply grew several times over in 90 commands; the slim reply did not grow at all.
    expect(full.at(-1)!).toBeGreaterThan(3 * full[0]!);
    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
    expect(sum(full) / sum(slim)).toBeGreaterThan(100);
  });

  it("a match restored from its snapshot replays and plays on identically: the stored reply plays no part", () => {
    const m = redBall("slim-replies-4");
    let revision = m.start.revision;
    for (let i = 0; i < 25; i++) revision = m.c.handle(m.next(m.c.peek() as Red5Session, revision)).revision;
    // A reload restores the match from its snapshot alone (the worker never reads a stored reply back).
    const restored = createRed5MatchController(world, manifest, () => "unused", () => ({ gameId: "unused", matchId: "unused" }));
    restored.restore(structuredClone(m.c.snapshot()));
    expect(canonicalJson(restored.snapshot())).toBe(canonicalJson(m.c.snapshot()));
    // Replaying the restored match's events gives the same match state.
    const session = restored.peek() as Red5Session;
    const replayed = replayRed5Events(session.setup, session.events, red5EventChainManifest(session));
    expect(canonicalJson(replayed.core)).toBe(canonicalJson((m.c.peek() as Red5Session).core));
    // The same next command on both gives the same state and the same slim reply.
    const command = m.next(m.c.peek() as Red5Session, revision);
    const left = m.c.handle(command);
    const right = restored.handle(command);
    expect(right.error).toBeNull();
    expect(slimMatchReplyJson(right)).toBe(slimMatchReplyJson(left));
    expect(canonicalJson(restored.snapshot())).toBe(canonicalJson(m.c.snapshot()));
  });

  it("a slim reply keeps a verification as it was given", () => {
    const m = redBall("slim-replies-5");
    const verification = { revision: 3, eventsSha256: "a".repeat(64), scorecardSha256: "b".repeat(64), eventCount: 9,
      replay: true as const, resimulation: true as const, humanRequests: 2, systemAutopilotRequests: 1 };
    const slim = JSON.parse(slimMatchReplyJson({ ...m.start, verification })) as Record<string, unknown>;
    expect(slim.verification).toEqual(verification);
    expect(ajvSlim(slim)).toBe(true);
    expect(() => slimMatchReplyJson({ ...m.start, verification: { ...verification, replay: false } })).toThrow();
  });
});
