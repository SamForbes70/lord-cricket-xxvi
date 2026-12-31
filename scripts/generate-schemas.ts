import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { z } from "zod";
import * as coreContracts from "../packages/contracts/src/index.js";
import * as m7jResearchContracts from "../packages/contracts/src/m7j-adjudication.js";
import * as tieredContracts from "../packages/contracts/src/tiered.js";
import * as saveBundleContracts from "../packages/contracts/src/save-bundle.js";
import * as t20ReviewContracts from "../packages/contracts/src/t20-review.js";
import * as rosterT20ReviewContracts from "../packages/contracts/src/roster-t20-review.js";
import * as odiReviewContracts from "../packages/contracts/src/odi-review.js";
// Owner decision 198: the slim saved match reply, on its own entry (@lcxxvi/contracts/match-saved-reply) so only the match
// worker carries it.
import * as matchSavedReplyContracts from "../packages/contracts/src/match-saved-reply.js";
const contracts = {...coreContracts, ...m7jResearchContracts, ...tieredContracts, ...matchSavedReplyContracts, ...saveBundleContracts, ...t20ReviewContracts, ...odiReviewContracts, ...rosterT20ReviewContracts};
const dir = "packages/contracts/schemas";
await mkdir(dir, { recursive: true });
const names: string[] = [];
for (const [name, value] of Object.entries(contracts).sort(([a], [b]) =>
  a < b ? -1 : a > b ? 1 : 0,
)) {
  if (!name.endsWith("Schema") || !(value instanceof z.ZodType)) continue;
  const schema = {
    ...z.toJSONSchema(value, {
      target: "draft-2020-12",
      unrepresentable: "throw",
      override: ({ zodSchema, jsonSchema }) => {
        if (zodSchema instanceof z.ZodTuple && !zodSchema.def.rest) {
          jsonSchema.minItems = zodSchema.def.items.length;
          jsonSchema.maxItems = zodSchema.def.items.length;
          jsonSchema.items = false;
        }
      },
    }),
    $id: `urn:lcxxvi:${name.replace(/Schema$/, "")}:1`,
    title: name.replace(/Schema$/, ""),
  };
  const text = JSON.stringify(schema, null, 2) + "\n";
  const path = `${dir}/${name}.json`;
  names.push(`${name}.json`);
  if (process.argv.includes("--check")) {
    if ((await readFile(path, "utf8")) !== text)
      throw new Error(`Stale schema: ${path}`);
  } else await writeFile(path, text);
}
if (process.argv.includes("--check")) {
  const actual = (await readdir(dir)).filter((n) => n.endsWith(".json")).sort();
  if (JSON.stringify(actual) !== JSON.stringify(names.sort()))
    throw new Error("Schema file set drift");
}
console.log(
  `${names.length} JSON Schemas ${process.argv.includes("--check") ? "verified" : "generated"}`,
);
