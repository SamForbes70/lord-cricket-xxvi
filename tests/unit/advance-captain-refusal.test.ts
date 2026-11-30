import { describe, expect, test } from "vitest";
import { advanceWithCaptains, type AdvancePort, type CaptainSeat, type EngineCommand } from "../../apps/web/src/match/advance-with-captains.js";

/**
 * docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md: a computer command the engine refuses changes nothing. It used to stop
 * every advance before its first ball ("ERROR"), so a match whose computer captain kept proposing a refused command
 * could never move again, whichever button was pressed. The refusal is now skipped and reported, and play goes on.
 */
type FakeSession = { revision: number; core: { phase: string; activeInningsIndex: number; innings: { innings: { legalBalls: number } }[] } };

function fakePort(refuse: (revision: number) => boolean, saveFails = false) {
  const state: FakeSession = { revision: 10, core: { phase: "READY", activeInningsIndex: 0, innings: [{ innings: { legalBalls: 0 } }] } };
  const committed: string[] = [];
  const plan = { kind: "SET_BOWLING_PLAN", payload: {}, actorId: "AI:team-02", commandId: "x", expectedRevision: 0 } as unknown as EngineCommand;
  const port: AdvancePort = {
    session: () => structuredClone(state) as never,
    propose: (session) => ((session as unknown as FakeSession).revision % 2 === 0 ? plan : null),
    stopRequested: () => false,
    async commit(origin) {
      if (origin === "AI") {
        if (saveFails) return { error: "Save failed.", blocked: false };
        if (refuse(state.revision)) return { error: "Invalid request.", blocked: false, refused: true };
        committed.push(`AI@${state.revision}`);
        state.revision += 1;
        return { error: null, blocked: false };
      }
      committed.push(`ball@${state.revision}`);
      state.revision += 1;
      state.core.innings[0]!.innings.legalBalls += 1;
      return { error: null, blocked: false };
    },
  };
  return { port, committed, state };
}
const seats: CaptainSeat[] = [{ teamId: "team-02", delegated: false }];

describe("a refused computer command does not stop the match", () => {
  test("Finish over bowls the over when every computer proposal is refused, and reports each refusal", async () => {
    const { port, committed } = fakePort(() => true);
    const report = await advanceWithCaptains(port, "OVER", seats, false);
    expect(report.stop).toBe("OVER");
    expect(report.balls).toBe(6);
    expect(committed.filter((entry) => entry.startsWith("AI@"))).toEqual([]);
    expect(report.captainRefusals.length).toBeGreaterThan(0);
    expect(report.captainRefusals.every((refusal) => refusal.seat === "opponent:team-02" && refusal.error === "Invalid request.")).toBe(true);
    // A refusal uses up no command: only the six balls were committed.
    expect(report.commands).toBe(6);
  });

  test("with no refusals nothing changes: the computer acts before each ball it has a command for", async () => {
    const { port, committed } = fakePort(() => false);
    const report = await advanceWithCaptains(port, "OVER", seats, false);
    expect(report.stop).toBe("OVER");
    expect(report.captainRefusals).toEqual([]);
    expect(committed[0]).toBe("AI@10");
    expect(committed.filter((entry) => entry.startsWith("ball@"))).toHaveLength(6);
  });

  test("a save that fails still stops the advance with an error", async () => {
    const { port } = fakePort(() => false, true);
    const report = await advanceWithCaptains(port, "OVER", seats, false);
    expect(report.stop).toBe("ERROR");
    expect(report.balls).toBe(0);
  });
});
