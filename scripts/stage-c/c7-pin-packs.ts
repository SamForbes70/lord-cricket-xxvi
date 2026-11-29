/**
 * Stage C C7: pin calibrated-t20-03's hashes (delivery V4, then the model hash), as c6-pin-packs.ts does for
 * calibrated-t20-02. The skill (V5) and tactics (V1) components are calibrated-t20-01's, shared unchanged: their pinned
 * hashes are only read and checked. Without --write it only prints.
 *
 *   node --import tsx scripts/stage-c/c7-pin-packs.ts [--write]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { canonicalStateBytes, sha256Hex } from "../../packages/simulation/src/determinism.js";

const SKILL = "packages/data/src/calibrated-t20-pack.ts";
const DELIVERY = "packages/data/src/calibrated-t20-03-delivery-pack.ts";
const TACTICS = "packages/data/src/calibrated-t20-tactics-pack.ts";
const write = process.argv.includes("--write");
const hashOf = async (path: string, name: string) => {
  const mod = await import(`../../${path.replace(/\.ts$/, ".js")}?t=${Date.now()}`) as Record<string, unknown>;
  return sha256Hex(canonicalStateBytes(mod[name]));
};
const pinned = (path: string, name: string) => new RegExp(`${name} = "([0-9a-f]{64})"`).exec(readFileSync(path, "utf8"))?.[1];
const replaceIn = (path: string, pattern: RegExp, value: string) => {
  const before = readFileSync(path, "utf8");
  if (!pattern.test(before)) throw new Error(`pattern not found in ${path}: ${pattern}`);
  if (write) writeFileSync(path, before.replace(pattern, value));
};

const skillPackSha256 = await hashOf(SKILL, "CALIBRATED_T20_PACK");
if (pinned(SKILL, "CALIBRATED_T20_PACK_SHA256") !== skillPackSha256) throw new Error("the shared skill pack does not match its pinned hash");
if (!readFileSync(DELIVERY, "utf8").includes(`skillPackSha256: "${skillPackSha256}"`)) throw new Error("delivery V4 is not built on skill V5");
const tacticsPackSha256 = await hashOf(TACTICS, "CALIBRATED_T20_TACTICS_PACK");
if (pinned(TACTICS, "CALIBRATED_T20_TACTICS_PACK_SHA256") !== tacticsPackSha256) throw new Error("the shared tactics pack does not match its pinned hash");
const deliveryPackSha256 = await hashOf(DELIVERY, "CALIBRATED_T20_03_DELIVERY_PACK");
replaceIn(DELIVERY, /CALIBRATED_T20_03_DELIVERY_PACK_SHA256 = "[0-9a-f]{64}"/, `CALIBRATED_T20_03_DELIVERY_PACK_SHA256 = "${deliveryPackSha256}"`);
const components = { deliveryPackSha256, skillPackSha256, tacticsPackSha256 };
const modelHash = sha256Hex(canonicalStateBytes(components));
replaceIn(DELIVERY, /CALIBRATED_T20_03_MODEL_HASH = "[0-9a-f]{64}"/, `CALIBRATED_T20_03_MODEL_HASH = "${modelHash}"`);
console.log(JSON.stringify({ ...components, modelHash, written: write }));
