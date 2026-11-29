/**
 * Stage C slice C8: writes tests/fixtures/c8/synthetic-golden.json, the hashes of the synthetic-alpha-01 projections
 * (likely total, chase win chance, match situation, post-match analysis V2) over the grid in
 * tests/unit/c8-synthetic-golden-grid.ts, computed with the projection sources of a given commit (main before C8).
 *
 *   dir=$(mktemp -d); for f in match-situation t20-expectation-table post-match-analysis post-match-analysis-v2; do
 *     git show f0e61c4:packages/projections/src/$f.ts > "$dir/$f.ts"; done
 *   node --import tsx scripts/stage-c/c8-synthetic-golden.ts "$dir" f0e61c4 tests/fixtures/c8/synthetic-golden.json
 *
 * tests/unit/c8-calibrated-projections.test.ts recomputes the same hashes with this build's code and compares.
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { postMatchHashes, projectionHashes } from "../../tests/unit/c8-synthetic-golden-grid.js";

const [dir, commit, out] = process.argv.slice(2);
if (!dir || !commit || !out) throw new Error("USAGE: c8-synthetic-golden.ts <dir with the old sources> <commit> <out.json>");
const old = await import(pathToFileURL(resolve(dir, "match-situation.ts")).href);
const oldPma = await import(pathToFileURL(resolve(dir, "post-match-analysis-v2.ts")).href);
const result = {
  version: "LC_C8_SYNTHETIC_GOLDEN_V1",
  source: commit,
  grid: "tests/unit/c8-synthetic-golden-grid.ts",
  projections: projectionHashes(old),
  postMatch: postMatchHashes(oldPma.projectPostMatchAnalysisV2),
};
writeFileSync(out, JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
