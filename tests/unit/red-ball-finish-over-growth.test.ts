import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalJson } from "@lcxxvi/contracts";
import { eventRowsAfter, sha256Text } from "@lcxxvi/persistence";
import { red5FixtureAutopilotStep, type Red5Session } from "@lcxxvi/simulation";
import { createRed5MatchController } from "../../apps/web/src/match/controller-red5.js";
import { createRequestDedupe } from "../../apps/web/src/match/request-dedupe.js";
import { UI_VERSION, type Request } from "../../apps/web/src/match/protocol.js";

/**
 * The per-over work of a five-day match that grew with the match (docs/pavilion/RED_BALL_FINISH_OVER_FIREFOX.md):
 * the match controller kept a copy of every response it had given (each with the whole match view), and every durable
 * commit serialised and hashed every event of the match although it writes only the new ones.
 */
const world = new Uint8Array(readFileSync("packages/data/worlds/fictional-eight-01.json"));
const manifest = JSON.parse(readFileSync("packages/data/worlds/fictional-eight-01.manifest.json", "utf8"));
type Command = Extract<Request, { type: "COMMAND" }>["command"];

function redBall(seed: string) {
  const c = createRed5MatchController(world, manifest, () => seed, () => ({ gameId: `game-${seed}`, matchId: `match-${seed}` }));
  let serial = 0;
  const boot = c.handle({ version: UI_VERSION, requestId: `ui-${++serial}`, expectedRevision: 0, type: "BOOT" });
  const teams = boot.catalog!.teams;
  let response = c.handle({ version: UI_VERSION, requestId: `ui-${++serial}`, expectedRevision: 0, type: "START", format: "RED_BALL",
    selections: [teams[0]!.suggested, teams[1]!.suggested], groundId: boot.catalog!.grounds[0]!.id });
  /** The next request the player's page would send: one over when the match is ready, else the autopilot's choice. */
  const next = (): Extract<Request, { type: "COMMAND" }> => {
    const s = c.peek() as Red5Session;
    const id = `ui-${++serial}`;
    const proposal = red5FixtureAutopilotStep(s);
    const command = s.core.phase === "READY"
      ? { kind: "ADVANCE", payload: { scope: "OVER" }, actorId: "SYSTEM" }
      : { ...proposal, actorId: proposal.actorId.startsWith("AI:") ? `USER:${proposal.actorId.slice(3)}` : proposal.actorId };
    return { version: UI_VERSION, type: "COMMAND", origin: "HUMAN", requestId: id, expectedRevision: response.revision,
      command: { ...command, commandId: id, expectedRevision: response.revision } as Command };
  };
  return {
    c,
    next,
    send(request: Extract<Request, { type: "COMMAND" }>) {
      response = c.handle(request);
      return response;
    },
  };
}

describe("five-day match: per-over work does not grow with the match", () => {
  it("the controller answers a repeat of an earlier request with the current state, without keeping its old response", () => {
    const m = redBall("finish-over-growth-1");
    const first = m.next();
    const firstResponse = m.send(first);
    expect(firstResponse.error).toBeNull();
    let last = first;
    for (let i = 0; i < 20; i++) {
      last = m.next();
      expect(m.send(last).error).toBeNull();
    }
    const revision = m.c.peek()!.revision;
    const events = m.c.peek()!.events.length;
    // The latest request repeated: the same response as before, applied once.
    const latestAgain = m.c.handle(last);
    expect(latestAgain.error).toBeNull();
    expect(latestAgain.revision).toBe(revision);
    // An earlier request repeated: not applied again, and answered with the current state rather than a kept copy of
    // its old response (the controller no longer holds one).
    const earlierAgain = m.c.handle(first);
    expect(earlierAgain.error).toBeNull();
    expect(earlierAgain.requestId).toBe(first.requestId);
    expect(earlierAgain.revision).toBe(revision);
    expect(earlierAgain.revision).not.toBe(firstResponse.revision);
    expect(m.c.peek()!.events.length).toBe(events);
    // An earlier id reused with different content is still refused, however long ago it was used.
    const altered = { ...first, expectedRevision: revision, command: { ...first.command, expectedRevision: revision } };
    expect(m.c.handle(altered).error).toMatch(/already used with different content/);
    expect(m.c.peek()!.revision).toBe(revision);
  });

  it("the request memory holds one full response however many requests it has seen", () => {
    const dedupe = createRequestDedupe<{ view: number[] }>();
    for (let i = 0; i < 500; i++) dedupe.remember(`ui-${i}`, `{"n":${i}}`, { view: Array.from({ length: i }, (_, k) => k) });
    expect(dedupe.heldResponses()).toBe(1);
    expect(dedupe.lookup("ui-499", `{"n":499}`)).toEqual({ kind: "latest", response: { view: Array.from({ length: 499 }, (_, k) => k) } });
    expect(dedupe.lookup("ui-3", `{"n":3}`)).toEqual({ kind: "earlier" });
    expect(dedupe.lookup("ui-3", `{"n":4}`)).toEqual({ kind: "conflict" });
    expect(dedupe.lookup("ui-500", `{"n":500}`)).toEqual({ kind: "new" });
    dedupe.clear();
    expect(dedupe.heldResponses()).toBe(0);
    expect(dedupe.lookup("ui-3", `{"n":3}`)).toEqual({ kind: "new" });
  });

  it("a commit serialises and hashes only the events after those already stored, with the same rows as before", async () => {
    const m = redBall("finish-over-growth-2");
    for (let i = 0; i < 12; i++) expect(m.send(m.next()).error).toBeNull();
    const events = m.c.peek()!.events;
    expect(events.length).toBeGreaterThan(10);
    // The rows the commit computed before this change: every event, then only those after the stored count written.
    const everyRow = await Promise.all(events.map(async (event) => {
      const payload = canonicalJson(event);
      return { saveId: "auto:x", sequence: event.sequence, payload, sha256: await sha256Text(payload) };
    }));
    const stored = events.length - 4;
    const rows = await eventRowsAfter("auto:x", events, stored);
    expect(rows).toEqual(everyRow.filter((row) => row.sequence > stored));
    expect(rows).toHaveLength(4);
    expect(await eventRowsAfter("auto:x", events, 0)).toEqual(everyRow);
    expect(await eventRowsAfter("auto:x", events, events.length)).toEqual([]);
  });
});
