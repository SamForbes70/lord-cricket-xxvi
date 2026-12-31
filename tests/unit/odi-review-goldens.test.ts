import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { REVIEW_BASELINE, reviewPrint } from "../../scripts/step13/umpires/odi-review-baseline.js";

/** ADR 053: LC_ODI_MATCH_V3 and LC_ARCHIVE_V20 change nothing older. The fingerprints were made at 478a70b, before either existed. */
const BEFORE = JSON.parse(readFileSync("tests/fixtures/odi/reviews-baseline-478a70b.json", "utf8")) as Record<string, unknown>;
describe("every older match version is byte for byte what it was", () => {
  it("names all of them", () => { expect(Object.keys(REVIEW_BASELINE)).toEqual(Object.keys(BEFORE)); });
  it.each(Object.keys(BEFORE))("%s, the whole session and its export", async (name) => { expect(await reviewPrint(REVIEW_BASELINE[name]!())).toEqual(BEFORE[name]); }, 60_000);
});
