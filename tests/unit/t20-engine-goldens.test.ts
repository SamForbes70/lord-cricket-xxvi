import { describe, expect, it } from "vitest";
import { T20_ENGINES, wholeMatchHash } from "../helpers/t20-engines.js";

/**
 * One whole match on every T20 engine released before ADR 054, hashed with everything it stores: the set-up, the manifest, the
 * state, the events, the receipts and the commands. The hashes were taken from the code of 478a70b, before `LC_T20_MATCH_ROSTER_V4`
 * was written. They never change. An engine that must play differently gets a version of its own.
 */
const AT_478A70B: Readonly<Record<string, string>> = {
  "LC_T20_MATCH_V1, synthetic-alpha-01": "d22cbbdf60ec0e02c927df0beebad5f15ca3cfd23ff974ef851f3bfffa1dfa60",
  "LC_T20_MATCH_V1, calibrated-t20-03": "6a47977f9a6cbf5dee2b066a994c616f0eec1f38ebd9ce579578e0bcdc4b3879",
  "LC_T20_MATCH_V1, calibrated-t20-04": "859c3590ae79106d2b36640d0bacfdde225e33a1d21c30255b41e6b2bb9419e9",
  "LC_T20_MATCH_V4": "f081fa3018627dc7e947c2424e796924bf18dc07a19eabf2389c7561434d8046",
  "LC_T20_MATCH_V5": "f8664777626c098c6ffa5bbd779f935f49a31ba93c69e90e37bd3812fdd3cdf8",
  "LC_T20_MATCH_V6": "60a2997ff7c9b9b8e126cac82da165f201a1b860316e313abfdea0da5b95404b",
  "LC_T20_MATCH_ROSTER_V2": "c904cb9a21e59c480759c0537812f6468cb98c1830ab15f18cadc98403a0c87d",
  "LC_T20_MATCH_ROSTER_V3": "1b0e32e6256d61027cab1127c5cd4c73907c7dff2a7213f843b3dee5ddad09e6",
};

describe("every older T20 engine gives the bytes it always gave", () => {
  it("covers every engine the helper can play", () => expect(Object.keys(AT_478A70B).sort()).toEqual(Object.keys(T20_ENGINES).sort()));
  it.each(Object.entries(T20_ENGINES))("%s", (name, play) => {
    const s = play();
    expect(name.split(",")[0]).toBe(s.executionManifest.engine);
    expect(wholeMatchHash(s)).toBe(AT_478A70B[name]);
  }, 30_000);
});
