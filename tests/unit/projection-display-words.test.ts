import { describe, expect, test } from "vitest";
import { completionReasonWords, planWord } from "../../packages/projections/src/display-words.js";

// Projection text cleanup (CD-030, CD-031): display text built in packages/projections names stored values in words.
describe("projection display words", () => {
  test("plan, style and phase values read as words", () => {
    expect(planWord("GOOD")).toBe("good");
    expect(planWord("STUMPS")).toBe("stumps");
    expect(planWord("OFF")).toBe("off stump");
    expect(planWord("LEG")).toBe("leg stump");
    expect(planWord("NORMAL", true)).toBe("Normal");
    expect(planWord("LEG_SPIN")).toBe("leg spin");
    expect(planWord("AWAITING_BOWLER", true)).toBe("Awaiting bowler");
    // A value that is already a word, such as the stock variation, is unchanged.
    expect(planWord("stock")).toBe("stock");
  });

  test("match completion reasons read as words", () => {
    expect(completionReasonWords("CHASE_COMPLETE_LEVEL")).toBe("scores level");
    expect(completionReasonWords("TIME_EXPIRED")).toBe("time ran out");
    expect(completionReasonWords("SOMETHING_NEW")).toBe("something new");
  });
});
