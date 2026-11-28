/** Checks the diagnostic NetLog summary used for the hosted Windows ERR_CONNECTION_FAILED investigation. */
import { describe, it, expect } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { netLogCoverage, parseNetLogName, summariseNetLogDirectory } from "../../scripts/chromium-netlog-summary.mjs";
import { chromiumNetLogArgs } from "../../scripts/chromium-netlog-args.mjs";

const constants = {
  logEventTypes: { REQUEST_ALIVE: 1, TCP_CONNECT_ATTEMPT: 2, TCP_CONNECT: 3, HTTP_CACHE_OPEN_OR_CREATE_ENTRY: 4, SOCKET_OPEN: 5 },
  logSourceType: { URL_REQUEST: 1, TCP_CONNECT_JOB: 2, UDP_CLIENT_SOCKET: 3 },
  netError: { ERR_CONNECTION_FAILED: -104, ERR_ABORTED: -3, ERR_FAILED: -2, ERR_ADDRESS_UNREACHABLE: -109 },
  timeTickOffset: 1_795_000_000_000,
};
const event = (type: number, sourceId: number, sourceType: number, params?: Record<string, unknown>, time = 1000) =>
  JSON.stringify({ phase: 2, source: { id: sourceId, type: sourceType, start_time: "1" }, time: String(time), type, ...(params ? { params } : {}) });
const head = `{"constants": ${JSON.stringify(constants)},\n"events": [\n`;
const at = (ms: number) => new Date(constants.timeTickOffset + ms).toISOString();

describe("Chromium NetLog summary", () => {
  it("keeps the operating-system error of a failed connect, ignores routine events and removes the raw log", async () => {
    const directory = mkdtempSync(join(tmpdir(), "lc-netlog-"));
    try {
      const lines = [
        event(2, 7, 2, { net_error: -104, os_error: 10049 }),
        event(3, 7, 2, { net_error: -104 }),
        event(1, 9, 1, { net_error: -3 }),
        event(4, 9, 1, { net_error: -2 }),
        event(5, 11, 3, { net_error: -109 }),
      ];
      // A browser killed mid-run leaves the log without its closing brackets.
      writeFileSync(join(directory, "a.netlog.json"), `{"constants": ${JSON.stringify(constants)},\n"events": [\n${lines.join(",\n")},\n`);
      const out = join(directory, "summary.json");
      const summary = await summariseNetLogDirectory(directory, out);
      expect(summary.totalFailures).toBe(2);
      const file = summary.files[0]!;
      expect(file.complete).toBe(false);
      expect(file.events).toBe(5);
      expect(file.failureCounts).toEqual({ "TCP_CONNECT_ATTEMPT ERR_CONNECTION_FAILED os_error=10049": 1, "TCP_CONNECT ERR_CONNECTION_FAILED os_error=none": 1 });
      expect(file.failingSourceEvents?.map(sample => sample.sourceId)).toEqual([7]);
      expect(JSON.parse(readFileSync(out, "utf8")).version).toBe("LC_CHROMIUM_NETLOG_SUMMARY_V2");
      expect(file.writersOverlapped).toBe(false);
      expect(existsSync(join(directory, "a.netlog.json"))).toBe(false);
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
  it("reads a closed log to its end and writes an empty summary when no log exists", async () => {
    const directory = mkdtempSync(join(tmpdir(), "lc-netlog-"));
    try {
      writeFileSync(join(directory, "b.netlog.json"), `{"constants": ${JSON.stringify(constants)},\n"events": [\n${event(1, 3, 1)}],\n"polledData": {}\n}\n`);
      const closed = await summariseNetLogDirectory(directory, join(directory, "s1.json"), { keepRaw: true });
      expect(closed.files[0]).toMatchObject({ complete: true, events: 1, unparsed: 0 });
      expect(existsSync(join(directory, "b.netlog.json"))).toBe(true);
      const empty = await summariseNetLogDirectory(join(directory, "missing"), join(directory, "s2.json"));
      expect(empty).toMatchObject({ files: [], totalFailures: 0 });
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
  it("reads past another browser's closing bracket and flags a log two browsers wrote (run 46150358986)", async () => {
    const directory = mkdtempSync(join(tmpdir(), "lc-netlog-"));
    try {
      // A browser launched by a test with the worker's NetLog path truncates the file, writes from the start and closes
      // it; the worker's browser keeps writing at its own offset, past a run of zero bytes, after that closing bracket.
      const second = `${head}${event(1, 3, 1, undefined, 50_000)},\n${event(1, 3, 1, undefined, 60_000)}],\n"polledData": {}\n}\n`;
      const worker = `${event(1, 20, 1, undefined, 70_000)},\n${event(2, 21, 2, { net_error: -104, os_error: 10055 }, 90_000)},\n${event(1, 20, 1, undefined, 95_000)}],\n"polledData": {}\n}\n`;
      writeFileSync(join(directory, "chromium-worker-9680-1795873003741-1.netlog.json"), second + "\u0000".repeat(500) + worker);
      const summary = await summariseNetLogDirectory(directory, join(directory, "s.json"), { keepRaw: true });
      const file = summary.files[0]!;
      expect(file).toMatchObject({ label: "worker", pid: 9680, launch: 1, events: 5, complete: true, writersOverlapped: true });
      expect(file.overlapEvidence).toEqual(["1 line(s) with zero bytes", "3 event(s) after a closing bracket"]);
      // The failure the earlier reader stopped short of.
      expect(file.failureCounts).toEqual({ "TCP_CONNECT_ATTEMPT ERR_CONNECTION_FAILED os_error=10055": 1 });
      expect(file.failures?.[0]?.wallTimeUtc).toBe(at(90_000));
      expect(file.segments?.map(part => [part.startsWith, part.events])).toEqual([["header", 2], ["zero-filled", 3]]);
      expect(summary.coverage.filesWithOverlappingWriters).toEqual(["chromium-worker-9680-1795873003741-1.netlog.json"]);
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
  it("reads a log whose header was overwritten without holding it as a header", async () => {
    const directory = mkdtempSync(join(tmpdir(), "lc-netlog-"));
    try {
      writeFileSync(join(directory, "c.netlog.json"), `${"\u0000".repeat(100)}${event(2, 5, 2, { net_error: -104, os_error: 10013 })},\n${event(1, 5, 1)},\n`);
      const file = (await summariseNetLogDirectory(directory, join(directory, "s.json"))).files[0]!;
      expect(file).toMatchObject({ events: 2, complete: false, writersOverlapped: true });
      expect(file.overlapEvidence).toContain("no log header");
      expect(file.failureCounts).toEqual({ "2 -104 os_error=10013": 1 });
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
  it("reports which stretches of a step have no browser log", () => {
    const segment = (from: string, to: string) => ({ startsWith: "header" as const, events: 10, firstEventUtc: from, lastEventUtc: to });
    const coverage = netLogCoverage([
      { file: "/d/chromium-worker-1-1795873003741-1.netlog.json", label: "worker", pid: 1, segments: [segment("2026-11-28T13:50:45.000Z", "2026-11-28T13:51:39.000Z")] },
      { file: "/d/chromium-worker-2-1795874705228-1.netlog.json", label: "worker", pid: 2, segments: [segment("2026-11-28T14:05:05.000Z", "2026-11-28T14:17:18.000Z")] },
      { file: "/d/chromium-retained-profile-1-1795873836000-2.netlog.json", segments: [segment("2026-11-28T13:51:00.000Z", "2026-11-28T13:51:20.000Z"), segment("2026-11-28T13:52:00.000Z", "2026-11-28T13:52:30.000Z")] },
    ], { windowStartUtc: "2026-11-28T13:36:37.000Z", windowEndUtc: "2026-11-28T14:17:21.000Z" });
    expect(coverage.coveredRanges.map(range => [range.fromUtc, range.toUtc])).toEqual([
      ["2026-11-28T13:50:45.000Z", "2026-11-28T13:52:30.000Z"], ["2026-11-28T14:05:05.000Z", "2026-11-28T14:17:18.000Z"]]);
    // The two stretches that the 28 November summary could not show were missing.
    expect(coverage.uncoveredRanges.map(range => [range.fromUtc, range.toUtc, range.seconds])).toEqual([
      ["2026-11-28T13:36:37.000Z", "2026-11-28T13:50:45.000Z", 848], ["2026-11-28T13:52:30.000Z", "2026-11-28T14:05:05.000Z", 755]]);
    expect(coverage.browsers.map(browser => browser.pid)).toEqual([1, 2, null]);
    expect(netLogCoverage([], { windowStartUtc: "2026-11-28T13:00:00.000Z", windowEndUtc: "2026-11-28T13:10:00.000Z" }).uncoveredRanges).toEqual([
      { fromUtc: "2026-11-28T13:00:00.000Z", toUtc: "2026-11-28T13:10:00.000Z", seconds: 600 }]);
  });
  it("reads the browser label, process id and launch time from a log's name", () => {
    expect(parseNetLogName("chromium-retained-profile-4242-1795873836000-3.netlog.json")).toEqual({ label: "retained-profile", pid: 4242, launchedAtUtc: new Date(1795873836000).toISOString(), launch: 3 });
    expect(parseNetLogName("chromium-9680-1795873003741.netlog.json")).toEqual({ label: null, pid: 9680, launchedAtUtc: new Date(1795873003741).toISOString(), launch: null });
    expect(parseNetLogName("other.netlog.json")).toEqual({ label: null, pid: null, launchedAtUtc: null, launch: null });
  });
});

describe("Chromium NetLog launch arguments", () => {
  it("gives every launch its own file, and nothing when no NetLog folder is set", () => {
    expect(chromiumNetLogArgs("worker", {})).toEqual([]);
    const env = { LCXXVI_CHROMIUM_NETLOG_DIR: join(tmpdir(), "netlog") };
    const paths = [chromiumNetLogArgs("worker", env), chromiumNetLogArgs("retained-profile", env), chromiumNetLogArgs("retained-profile", env)]
      .map(args => { expect(args[1]).toBe("--net-log-capture-mode=Default"); return args[0]!; });
    expect(new Set(paths).size).toBe(3);
    for (const path of paths) expect(path.startsWith(`--log-net-log=${env.LCXXVI_CHROMIUM_NETLOG_DIR}`)).toBe(true);
    const names = paths.map(path => parseNetLogName(path.split(/[\\/]/).at(-1)!));
    expect(names.map(name => [name.label, name.pid])).toEqual([["worker", process.pid], ["retained-profile", process.pid], ["retained-profile", process.pid]]);
    expect(names[2]!.launch).toBe(names[1]!.launch! + 1);
    expect(() => chromiumNetLogArgs("Bad Label", env)).toThrow("CHROMIUM_NETLOG_LABEL");
  });
});
