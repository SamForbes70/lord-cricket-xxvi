import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chromiumLocalPortsArgs, playwrightDisabledFeatures } from "../../scripts/chromium-local-ports-args.mjs";

describe("Chromium's random local ports in the browser tests", () => {
  it("are turned off on Windows, and everything Playwright turns off stays off", () => {
    const own = playwrightDisabledFeatures(), args = chromiumLocalPortsArgs("win32", own);
    expect(own).toContain("Translate");
    expect(args).toHaveLength(1);
    expect(args[0]).toBe(`--disable-features=${[...own, "TcpPortRandomizationWin"].join(",")}`);
  });
  it("change nothing on Linux, or once Playwright turns them off itself", () => {
    expect(chromiumLocalPortsArgs("linux")).toEqual([]);
    expect(chromiumLocalPortsArgs("win32", ["Translate", "TcpPortRandomizationWin"])).toEqual([]);
  });
  it("are asked for by every configuration that runs on hosted Windows", () => {
    const runner = readFileSync(new URL("../../scripts/owner-acceptance.mjs", import.meta.url), "utf8");
    const configs = [...new Set([...runner.matchAll(/--config=(playwright\.[\w.]+\.ts)/g)].map(([, name]) => name!))];
    expect(configs.length).toBeGreaterThan(3);
    for (const name of configs) expect(readFileSync(new URL(`../../${name}`, import.meta.url), "utf8"), name).toContain("chromiumLocalPortsArgs()");
  });
});
