import { describe, expect, it } from "vitest";
import { t20StaminaLabel, executeT20Command, recordedBalls, t20BowlerOnNow, type T20Session } from "@lcxxvi/simulation";
import { proposeOpponentT20Command } from "../../apps/web/src/match/ai-opponent.js";
import { ballPanel, pressBall } from "../../apps/web/src/match/ball-choice.js";
import { duelViewOf } from "../../apps/web/src/match/duel-from-session.js";
import { orderAction } from "../../apps/web/src/match/ball-order.js";
import { staminaNote } from "../../apps/web/src/match/stamina-note.js";
import { staminaWord, type BallOrder } from "../../apps/web/src/match/duel-view.js";
import type { View } from "../../apps/web/src/match/protocol.js";
import { ballsBowled, newT2005, playOn } from "../helpers/t20-05.js";

/** The screen's data and commands against the real calibrated-t20-05 engine. Nothing here pins a result. */
const V9 = (s: T20Session, teamId: string) => proposeOpponentT20Command(s, teamId, undefined, true, false, { version: "V9" }) as Record<string, unknown> | null;
const at = (balls: number) => playOn(newT2005(3, 2), V9, (x) => ballsBowled(x) === balls && x.core.phase === "READY");
const sides = (s: T20Session) => { const i = s.core.innings[s.core.activeInningsIndex]!.innings; return { bowls: i.bowlingTeamId, bats: i.battingTeamId }; };
let n = 0;
const send = (s: T20Session, order: BallOrder): T20Session => {
  const action = orderAction(order, { bowlingPlan: s.core.bowlingPlan } as unknown as View)!, like = s.commands.at(-1)!;
  return executeT20Command(s, { ...like, commandId: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, expectedRevision: s.revision, actorId: `USER:${sides(s).bowls}`, ...action } as never).session;
};

describe("the duel on the real engine", () => {
  it("uses the engine's stamina words at every percentage", () => {
    const words = { FRESH: "FRESH", TIRING: "TIRING", NEARLY_SPENT: "SPENT" } as const;
    for (let p = 0; p <= 100; p += 1) expect(staminaWord(p)).toBe(words[t20StaminaLabel(p * 100)]);
    const notes = { FRESH: null, TIRING: "Tiring", NEARLY_SPENT: "Nearly spent" } as const;
    for (let bp = 0; bp <= 10000; bp += 50) expect(staminaNote(bp)).toBe(notes[t20StaminaLabel(10000 - bp)]);
  });
  it("each ball carries its own delivery's sequence", () => {
    const s = at(20), v = duelViewOf(s, null)!, deliveries = s.events.filter((e) => e.type === "DELIVERY_RECORDED");
    expect(v.balls.length).toBeGreaterThan(0);
    expect(v.balls.at(-1)!.sequence).toBe(deliveries.at(-1)!.sequence);
    for (const b of v.balls) expect(deliveries.some((e) => e.sequence === b.sequence)).toBe(true);
    expect(recordedBalls(s.events).length).toBe(deliveries.length);
  });
  it("every bowler's balls and lengths fit the five controls", () => {
    let bowlers = 0;
    const seen = new Set<string>();
    playOn(newT2005(3, 2), V9, (x) => {
      const now = x.core.phase === "READY" ? t20BowlerOnNow(x) : null;
      if (now && !seen.has(now.playerId)) {
        seen.add(now.playerId); bowlers += 1;
        const d = duelViewOf(x, null)!, pick = ballPanel(d, "BALL", "A Bowler", true)!;
        expect(pick.buttons).toHaveLength(now.set.length); expect(pick.buttons.length).toBeLessThanOrEqual(5);
        for (const [i] of pick.buttons.entries()) {
          const step = pressBall(pick, i)!; const how = ballPanel(d, step.step, "A Bowler", true)!;
          expect(how.buttons.length).toBeGreaterThanOrEqual(2); expect(how.buttons.length).toBeLessThanOrEqual(5);
        }
      }
      return false;
    });
    expect(bowlers).toBeGreaterThan(5);
  });
  it("takes every order the screen can send, and tells the screen the same order back", () => {
    const s = at(20);
    for (const plan of ["SWING", "YORKERS", "SHORT", "CHANGE"] as const) {
      const order = { by: "SPELL_PLAN", plan } as const, told = send(s, order);
      expect(duelViewOf(told, null)!.choice!.order).toEqual(order);
      for (const ball of duelViewOf(told, null)!.choice!.calls) {
        const called: BallOrder = { by: "CALLED", ball, then: order };
        expect(duelViewOf(send(told, called), null)!.choice!.order).toEqual(called);
      }
    }
  });
  it("the computer's bowler: the data is the same whatever it has been told, and holds no choice", () => {
    const s = at(20), { bowls, bats } = sides(s), shown = duelViewOf(s, bowls)!;
    expect(shown.choice).toBeNull();
    expect(shown.bowler).toMatchObject({ own: false, usual: null, top: null });
    expect(typeof shown.bowler!.stamina).toBe("string");
    expect(shown.balls.every((b) => b.chosenBy === null && b.effort === null)).toBe(true);
    for (const ball of duelViewOf(s, bats)!.choice!.calls)
      expect(duelViewOf(send(s, { by: "CALLED", ball, then: { by: "BOWLER" } }), bowls)).toEqual(shown);
  });
});
