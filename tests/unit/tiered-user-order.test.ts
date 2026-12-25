/**
 * The remembered batting order's rules (docs/pavilion/step5/TIER_SAVED_ORDER_DESIGN.md section 5; owner items 235 to 239)
 * on their own, as a table: filling in an eleven, the change after a match, the rollover and the save's checks.
 */
import { describe, expect, it } from "vitest";
import { TIERED_USER_ORDER_VERSION, tieredUserOrderProblem, type TieredUserOrderV1 } from "@lcxxvi/contracts/tiered";
import { fillTieredUserOrder, tieredUserOrderForSquad, updateTieredUserOrder, type TieredUserLineUp } from "@lcxxvi/simulation/tiered";

const ids = (s: string) => [...s];
/** Players are letters: A to K the remembered eleven, L and M newcomers, K the first keeper, J the other, A the club captain. */
const remember = (order: string | null, keeperId: string | null = null, standInCaptainId: string | null = null): TieredUserOrderV1 =>
  ({ orderVersion: TIERED_USER_ORDER_VERSION, battingOrder: order === null ? null : ids(order), keeperId, standInCaptainId });
const side = (order: string, keeperId = "J", captainId = keeperId): TieredUserLineUp => ({ playerIds: ids(order), keeperId, captainId });
const fill = (remembered: TieredUserOrderV1 | null, computer: TieredUserLineUp, clubCaptainId: string | null = "A") => fillTieredUserOrder({ remembered, computer, clubCaptainId });
const after = (remembered: TieredUserOrderV1 | null, computer: TieredUserLineUp, used: TieredUserLineUp, clubCaptainId: string | null = "A") =>
  updateTieredUserOrder({ remembered, computer, used, clubCaptainId });
const R = remember("ABCDEFGHIJK");

describe("filling in an eleven", () => {
  it.each([
    ["nothing remembered: the computer's order", null, "KJIHGFEDCBA", "KJIHGFEDCBA"],
    ["nobody remembered is picked: the computer's order", "XYZ", "KJIHGFEDCBA", "KJIHGFEDCBA"],
    ["the same eleven: the remembered order", "ABCDEFGHIJK", "KJIHGFEDCBA", "ABCDEFGHIJK"],
    ["A away, L at 7", "ABCDEFGHIJK", "KJIHGFLEDCB", "BCDEFGLHIJK"],
    ["A away, L opens", "ABCDEFGHIJK", "LKJIHGFEDCB", "LBCDEFGHIJK"],
    ["A and B away, L at 2 and M at 9", "ABCDEFGHIJK", "KLJIHGFEMDC", "CLDEFGHIMJK"],
  ])("%s", (_name, remembered, computer, expected) => {
    expect(fill(remembered === null ? null : remember(remembered), side(computer)).playerIds.join("")).toBe(expected);
  });

  it("the first choice keeper keeps when picked, the computer's when not, and keeps again on return", () => {
    const r = remember("ABCDEFGHIJK", "K");
    expect(fill(r, side("KJIHGFEDCBA", "J", "A")).keeperId).toBe("K");
    const away = side("JIHGFEDCBAL", "J", "A");
    expect(fill(r, away)).toMatchObject({ playerIds: ids("ABCDEFGHIJL"), keeperId: "J" });
    expect(after(r, away, fill(r, away))).toEqual(r);
  });

  it("the club captain leads when picked, then the stand-in, then the computer's choice", () => {
    const r = remember(null, null, "C");
    expect(fill(r, side("ABCDEFGHIJK", "J", "A")).captainId).toBe("A");
    expect(fill(r, side("LBCDEFGHIJK")).captainId).toBe("C");
    expect(fill(r, side("LBMDEFGHIJK")).captainId).toBe("J");
    expect(fill(r, side("ABCDEFGHIJK"), null).captainId).toBe("C");
  });
});

describe("the change after a match", () => {
  const computer = side("KJIHGFEDCBA", "J", "A");
  it.each([
    ["used as filled in: no change", "ABCDEFGHIJK", "KJIHGFEDCBA", "ABCDEFGHIJK", "ABCDEFGHIJK"],
    ["the computer's order used: forgotten", "ABCDEFGHIJK", "KJIHGFEDCBA", "KJIHGFEDCBA", null],
    ["a new order: remembered", null, "KJIHGFEDCBA", "BACDEFGHIJK", "BACDEFGHIJK"],
    ["the computer's order with nothing remembered: still nothing", null, "KJIHGFEDCBA", "KJIHGFEDCBA", null],
    ["A away and filled in: A keeps first place", "ABCDEFGHIJK", "KJIHGFLEDCB", "BCDEFGLHIJK", "ABCDEFGHIJK"],
    ["A away and a changed order: A goes back first, L is remembered", "ABCDEFGHIJK", "KJIHGFLEDCB", "CBDEFGLHIJK", "ACBDEFGLHIJK"],
    ["C and D away and a changed order: they follow B wherever B bats", "ABCDEFGHIJK", "KJIHGFEMLBA", "AEBFGHIJKLM", "AEBCDFGHIJKLM"],
  ])("%s", (_name, remembered, c, used, expected) => {
    const result = after(remembered === null ? null : remember(remembered), side(c, "J", "A"), side(used, "J", "A"));
    expect(result?.battingOrder?.join("") ?? null).toBe(expected);
  });

  it("the keeper and the order are remembered and forgotten apart", () => {
    const used = side("BACDEFGHIJK", "K", "A");
    expect(after(null, computer, used)).toEqual(remember("BACDEFGHIJK", "K"));
    expect(after(null, computer, { ...computer, keeperId: "K" })).toEqual(remember(null, "K"));
    expect(after(remember("BACDEFGHIJK", "K"), computer, { ...used, keeperId: "J" })).toEqual(remember("BACDEFGHIJK"));
    expect(after(remember("BACDEFGHIJK", "K"), computer, { ...computer, keeperId: "K" })).toEqual(remember(null, "K"));
    expect(after(remember("BACDEFGHIJK", "K"), computer, computer)).toBeNull();
  });

  it("a stand-in captain is remembered only from a day the club captain is not picked", () => {
    expect(after(null, computer, { ...computer, captainId: "C" })).toBeNull();
    const without = side("KJIHGFEDCBL");
    expect(after(null, without, { ...without, captainId: "C" })).toEqual(remember(null, null, "C"));
    const r = remember(null, null, "C");
    expect(after(r, computer, { ...computer, captainId: "B" })).toEqual(r);
    expect(after(r, without, { ...without, captainId: "C" })).toEqual(r);
    expect(after(r, without, without)).toBeNull();
    const neither = side("KJIHGFEDMBL");
    expect(after(r, neither, neither)).toEqual(r);
  });
});

describe("the rollover and the save's checks", () => {
  it("whoever has left is dropped, the others close up, and a list with nobody left is none", () => {
    expect(tieredUserOrderForSquad(remember("ABCDEFGHIJK", "K", "C"), ids("ABDEFGHIJLM"))).toEqual(remember("ABDEFGHIJ"));
    expect(tieredUserOrderForSquad(R, ids("ABCDEFGHIJKLM"))).toEqual(R);
    expect(tieredUserOrderForSquad(R, ids("XYZ"))).toBeNull();
    expect(tieredUserOrderForSquad(null, ids("ABC"))).toBeNull();
  });

  it("names what is wrong with an order", () => {
    const squad = ids("ABCDEFGHIJKLM").map((playerId) => ({ playerId, role: "JK".includes(playerId) ? "KEEPER" : "BATTER" }));
    expect(tieredUserOrderProblem(null, null)).toBeNull();
    expect(tieredUserOrderProblem(remember("ABCDEFGHIJKLM", "K", "C"), squad)).toBeNull();
    expect(tieredUserOrderProblem(R, null)).toBe("WITHOUT_CLUB");
    expect(tieredUserOrderProblem(remember(null), squad)).toBe("EMPTY");
    expect(tieredUserOrderProblem(remember("ABA"), squad)).toBe("REPEATED_PLAYER");
    for (const wrong of [remember("ABX"), remember(null, "X"), remember(null, null, "X")]) expect(tieredUserOrderProblem(wrong, squad)).toBe("NOT_IN_SQUAD");
    expect(tieredUserOrderProblem(remember(null, "A"), squad)).toBe("NOT_A_KEEPER");
  });
});
