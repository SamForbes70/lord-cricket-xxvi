import { describe, expect, test } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import {
  availabilityLabel,
  careerPhaseLabel,
  enumLabel,
  matchPhaseLabel,
  NO_VALUE_TEXT,
  plainDisplayText,
  roleLabel,
} from "../../apps/web/src/display-labels.js";

// CP02B (CD-030): the project's style rule is no en or em dashes. The web app's source is scanned whole (string
// literals, JSX text and comments), so a dash cannot reach a screen through a label, a placeholder or a template.
const ROOT = "apps/web/src";
const DASH = /[–—]/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(tsx|ts)$/.test(entry.name) ? [path] : [];
  });
}

describe("CP02B UI strings", () => {
  test("no en or em dash in any web app source file", () => {
    const files = sourceFiles(ROOT);
    expect(files.filter((file) => file.endsWith(".tsx")).length).toBeGreaterThan(30);
    const found: string[] = [];
    for (const file of files) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, index) => {
          if (DASH.test(line)) found.push(`${relative(".", file)}:${index + 1}: ${line.trim().slice(0, 100)}`);
        });
    }
    expect(found).toEqual([]);
  });

  // Projection text cleanup: the projection files that build display text (commentary, field restrictions, the tactical
  // assistant and spell reviews, historical statistics) are held to the same rule. awards.ts is not: its explanation and headline
  // text is kept in the stored awards ledger, so screens pass it through plainDisplayText instead.
  test("no en or em dash in the projection files that build display text", () => {
    const files = ["commentary.ts", "display-words.ts", "field-presentation.ts", "tactical-briefing.ts", "historical-stats.ts"].map((name) => join("packages/projections/src", name));
    const found: string[] = [];
    for (const file of files) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, index) => {
          if (DASH.test(line)) found.push(`${relative(".", file)}:${index + 1}: ${line.trim().slice(0, 100)}`);
        });
    }
    expect(found).toEqual([]);
  });

  test("the scan itself sees both dashes", () => {
    expect(DASH.test("a – b")).toBe(true);
    expect(DASH.test("a — b")).toBe(true);
    expect(DASH.test("a - b")).toBe(false);
  });
});

// CP02B (CD-031): stored values shown in words. Display only; the stored spelling is untouched.
describe("CP02B display labels", () => {
  test("stored upper-case values read as sentence case", () => {
    expect(enumLabel("BATTING_PRACTICE")).toBe("Batting practice");
    expect(enumLabel("FIELDING_PRACTICE")).toBe("Fielding practice");
    expect(enumLabel("NORMAL")).toBe("Normal");
    expect(enumLabel("GOOD")).toBe("Good");
    expect(enumLabel("YORKER")).toBe("Yorker");
    expect(enumLabel("STUMPS")).toBe("Stumps");
    expect(enumLabel("OFF")).toBe("Off stump");
    expect(enumLabel("AGE_AND_WORKLOAD")).toBe("Age and workload");
    expect(enumLabel("Already words")).toBe("Already words");
  });

  test("roles, availability and phases have friendly words", () => {
    expect(roleLabel("ALLROUNDER")).toBe("All-rounder");
    expect(roleLabel("KEEPER")).toBe("Keeper");
    expect(availabilityLabel("AVAILABLE")).toBe("Available");
    expect(availabilityLabel("UNAVAILABLE")).toBe("Unavailable");
    expect(careerPhaseLabel("ACTIVE")).toBe("In progress");
    expect(careerPhaseLabel("COMPLETE")).toBe("Season complete");
    expect(matchPhaseLabel("AWAITING_BATTER")).toBe("Awaiting batter");
    expect(matchPhaseLabel("COMPLETE")).toBe("Finished");
  });

  test("a missing value is the word none, never a dash or a dot", () => {
    expect(NO_VALUE_TEXT).toBe("none");
  });

  test("stored award text reads without dashes, and is otherwise unchanged", () => {
    expect(plainDisplayText("Ann Lee (Aster Harbour) awarded Player of the Match with 72.29 pts \u2014 21 (18) \u00b7 2/41 (4.0).")).toBe(
      "Ann Lee (Aster Harbour) awarded Player of the Match with 72.29 pts: 21 (18) \u00b7 2/41 (4.0).",
    );
    expect(plainDisplayText("Ann Lee (Aster Harbour) won Best bowler \u2013 9 wkts")).toBe("Ann Lee (Aster Harbour) won Best bowler: 9 wkts");
    expect(plainDisplayText("overs 1\u20136")).toBe("overs 1 to 6");
    expect(plainDisplayText("Econ \u2013")).toBe("Econ none");
    expect(plainDisplayText("3 wkts (econ \u2013)")).toBe("3 wkts (econ none)");
    expect(plainDisplayText("No dashes here: 2/41")).toBe("No dashes here: 2/41");
    expect(plainDisplayText("well-known")).toBe("well-known");
  });
});
