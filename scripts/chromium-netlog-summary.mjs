/**
 * Summarises Chromium NetLog files written by the browser suite (see playwright.ui.config.ts) into one small JSON file,
 * then removes the raw logs, which are too large to keep as CI artifacts.
 *
 * This is a diagnostic for the intermittent hosted Windows `net::ERR_CONNECTION_FAILED` on http://127.0.0.1:4180
 * (docs/verification-pass07a/WINDOWS_CONNECTION_FAILED_2026-11-26.md). Chromium reports any connect error it does not
 * map to a named error as ERR_CONNECTION_FAILED; the NetLog keeps the underlying operating-system error code
 * (`os_error`), which is what the summary records. It changes no test outcome.
 *
 * A browser that is killed leaves its log without the closing brackets, so the reader works line by line and never
 * needs the whole file to be valid JSON. It reads every file to its end and reports, for each browser, the stretch its
 * log covers, so that a missing or overwritten log shows as a gap instead of passing unnoticed.
 */
import { createReadStream, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Errors that are routine in a browser test suite (cancelled loads, closed pages) and say nothing about a connect. */
const ROUTINE = new Set([-1, -3, -400]); // ERR_IO_PENDING, ERR_ABORTED, ERR_CACHE_MISS
/** Disk-cache lookups and Chromium's UDP network-change probe fail routinely and involve no connection to the server. */
const routineEvent = named => String(named.type).startsWith("HTTP_CACHE_") || named.sourceType === "UDP_CLIENT_SOCKET";
const MAX_SAMPLES = 40;
const MAX_EVENTS_PER_SAMPLE = 80;
/** A stretch of a step this long with no NetLog event from any browser is reported as uncovered. */
export const COVERAGE_GAP_MS = 60_000;

const invert = map => Object.fromEntries(Object.entries(map ?? {}).map(([name, value]) => [value, name]));
const iso = ms => (ms === null || !Number.isFinite(ms) ? null : new Date(ms).toISOString());

/**
 * Reads the label, process id and launch time from a NetLog file name: `chromium-<label>-<pid>-<epoch ms>-<n>` (from
 * scripts/chromium-netlog-args.mjs) or the earlier `chromium-<pid>-<epoch ms>`.
 */
export function parseNetLogName(name) {
  const match = /^chromium-(?:([a-z0-9-]+?)-)?(\d+)-(\d{12,})(?:-(\d+))?\.netlog\.json$/.exec(name);
  if (!match) return { label: null, pid: null, launchedAtUtc: null, launch: null };
  return { label: match[1] ?? null, pid: Number(match[2]), launchedAtUtc: iso(Number(match[3])), launch: match[4] ? Number(match[4]) : null };
}

/**
 * Reads one NetLog file and returns its failures, with every event of each failing source for context.
 *
 * It reads to the end of the file even after the log's closing `]`. Two browsers given the same path (as happened on
 * 28 November 2026, run 46150358986) truncate and overwrite each other: the file then holds a second header, runs of
 * zero bytes where one writer's data was cut away, or events after another writer's closing bracket. Each such
 * boundary starts a new `segment`, and `writersOverlapped` says the file cannot be trusted to cover its browser's life.
 */
export async function summariseNetLog(path) {
  let constants = null, eventTypes = {}, sourceTypes = {}, netErrors = {}, timeTickOffset = 0;
  let header = "", inEvents = false, events = 0, unparsed = 0, headers = 0, endMarkers = 0, zeroFilledLines = 0, eventsAfterEnd = 0;
  let firstTime = null, lastTime = null, eventsSinceEnd = 0;
  const segments = [];
  let segment = null;
  const boundary = reason => { segment = { startsWith: reason, events: 0, firstEventUtc: null, lastEventUtc: null, minTime: null, maxTime: null }; segments.push(segment); };
  const failures = [], bySource = new Map(), failingSources = new Set();
  const lines = createInterface({ input: createReadStream(path, { encoding: "utf8" }), crlfDelay: Infinity });
  for await (const raw of lines) {
    if (!inEvents) {
      const at = raw.indexOf('"events": [');
      if (at >= 0) {
        header += raw.slice(0, at);
        try {
          constants = JSON.parse(header.replace(/,\s*$/, "") + "}").constants ?? null;
        } catch { constants = null; }
        eventTypes = invert(constants?.logEventTypes); sourceTypes = invert(constants?.logSourceType); netErrors = invert(constants?.netError);
        timeTickOffset = Number(constants?.timeTickOffset ?? 0);
        inEvents = true; headers = 1; header = "";
        boundary("header");
        continue;
      }
      if (!raw.includes("\u0000") && header.length < 8_000_000) { header += raw + "\n"; continue; }
      // The header itself was overwritten: read the events without names rather than holding the file as a header.
      inEvents = true; header = "";
      boundary("no-header");
    }
    let line = raw;
    if (line.includes("\u0000")) {
      // Zero bytes are what is left where a second writer truncated the file under the first.
      zeroFilledLines++;
      line = line.slice(line.lastIndexOf("\u0000") + 1);
      boundary("zero-filled");
    }
    line = line.trim();
    if (line.startsWith('{"constants"')) { headers++; boundary("header"); continue; }
    // A closed log ends its events with `]` (on the last event's line or its own) and then `"polledData"`.
    if (line.startsWith('"polledData"') || line.startsWith('"events": [')) continue;
    if (line.startsWith("]")) { endMarkers++; eventsSinceEnd = 0; boundary("after-end"); continue; }
    line = line.replace(/,$/, "");
    let closes = false;
    if (line.endsWith("}]")) { line = line.slice(0, -1); closes = true; }
    if (!line.startsWith("{")) continue;
    let event;
    try { event = JSON.parse(line); } catch { unparsed++; continue; }
    events++;
    if (endMarkers > 0) eventsAfterEnd++;
    eventsSinceEnd++;
    const time = Number(event.time);
    if (Number.isFinite(time)) {
      firstTime = firstTime === null ? time : Math.min(firstTime, time);
      lastTime = lastTime === null ? time : Math.max(lastTime, time);
      segment.minTime = segment.minTime === null ? time : Math.min(segment.minTime, time);
      segment.maxTime = segment.maxTime === null ? time : Math.max(segment.maxTime, time);
    }
    segment.events++;
    const sourceId = event.source?.id;
    const named = {
      wallTimeUtc: Number.isFinite(time) ? new Date(time + timeTickOffset).toISOString() : null,
      type: eventTypes[event.type] ?? event.type, phase: event.phase,
      sourceId, sourceType: sourceTypes[event.source?.type] ?? event.source?.type, params: event.params,
    };
    if (sourceId !== undefined && (bySource.has(sourceId) || bySource.size < 200_000)) {
      const list = bySource.get(sourceId) ?? [];
      if (list.length < MAX_EVENTS_PER_SAMPLE) list.push(named);
      bySource.set(sourceId, list);
    }
    const netError = event.params?.net_error;
    const osError = event.params?.os_error;
    if (!routineEvent(named) && ((typeof netError === "number" && netError < 0 && !ROUTINE.has(netError)) || (typeof osError === "number" && osError !== 0))) {
      failures.push({ ...named, netErrorName: netErrors[netError] ?? null, osError: osError ?? null });
      if (sourceId !== undefined) failingSources.add(sourceId);
    }
    if (closes) { endMarkers++; eventsSinceEnd = 0; boundary("after-end"); }
  }
  const counts = {};
  for (const failure of failures) {
    const key = `${failure.type} ${failure.netErrorName ?? failure.params?.net_error ?? ""} os_error=${failure.osError ?? "none"}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  const samples = [...failingSources].slice(0, MAX_SAMPLES).map(id => ({ sourceId: id, events: bySource.get(id) ?? [] }));
  const kept = segments.filter(part => part.events > 0).map(({ startsWith, events: count, minTime, maxTime }) => ({
    startsWith, events: count, firstEventUtc: iso(minTime === null ? null : minTime + timeTickOffset), lastEventUtc: iso(maxTime === null ? null : maxTime + timeTickOffset),
  }));
  const overlapEvidence = [
    ...(headers === 0 && events > 0 ? ["no log header"] : []),
    ...(headers > 1 ? [`${headers} log headers`] : []),
    ...(zeroFilledLines > 0 ? [`${zeroFilledLines} line(s) with zero bytes`] : []),
    ...(eventsAfterEnd > 0 ? [`${eventsAfterEnd} event(s) after a closing bracket`] : []),
  ];
  return {
    file: path, ...parseNetLogName(basename(path)), bytes: statSync(path).size,
    // Closed: the last thing in the file is a closing bracket with no event after it.
    complete: endMarkers > 0 && eventsSinceEnd === 0, events, unparsed,
    firstEventUtc: iso(firstTime === null ? null : firstTime + timeTickOffset),
    lastEventUtc: iso(lastTime === null ? null : lastTime + timeTickOffset),
    writersOverlapped: overlapEvidence.length > 0, overlapEvidence, segments: kept,
    failureCounts: counts, failures: failures.slice(0, 200), failingSourceEvents: samples,
  };
}

/**
 * Which stretches of [windowStartUtc, windowEndUtc] have NetLog events from some browser, and which have none for at
 * least COVERAGE_GAP_MS. An uncovered stretch is either a browser idle for that long, Firefox's half of an unsplit run,
 * or a browser whose log is missing: compare it with the test start times in the step's Playwright report.
 */
export function netLogCoverage(files, { windowStartUtc = null, windowEndUtc = null } = {}) {
  const ranges = files.flatMap(file => (file.segments ?? []).filter(part => part.firstEventUtc && part.lastEventUtc)
    .map(part => [Date.parse(part.firstEventUtc), Date.parse(part.lastEventUtc)])).sort((a, b) => a[0] - b[0]);
  const covered = [];
  for (const [start, end] of ranges) {
    const last = covered.at(-1);
    if (last && start <= last[1] + COVERAGE_GAP_MS) last[1] = Math.max(last[1], end);
    else covered.push([start, end]);
  }
  const uncovered = [];
  const windowStart = windowStartUtc ? Date.parse(windowStartUtc) : null, windowEnd = windowEndUtc ? Date.parse(windowEndUtc) : null;
  let cursor = windowStart;
  for (const [start, end] of covered) {
    if (cursor !== null && start - cursor >= COVERAGE_GAP_MS) uncovered.push([cursor, start]);
    cursor = cursor === null ? end : Math.max(cursor, end);
  }
  if (windowEnd !== null) {
    if (cursor === null) uncovered.push([windowStart ?? windowEnd, windowEnd]);
    else if (windowEnd - cursor >= COVERAGE_GAP_MS) uncovered.push([cursor, windowEnd]);
  }
  const asRange = ([start, end]) => ({ fromUtc: iso(start), toUtc: iso(end), seconds: Math.round((end - start) / 1000) });
  return {
    windowStartUtc, windowEndUtc, gapThresholdSeconds: COVERAGE_GAP_MS / 1000,
    browsers: files.map(file => ({ file: basename(file.file ?? ""), label: file.label ?? null, pid: file.pid ?? null, launchedAtUtc: file.launchedAtUtc ?? null,
      firstEventUtc: file.firstEventUtc ?? null, lastEventUtc: file.lastEventUtc ?? null, complete: file.complete ?? null,
      writersOverlapped: file.writersOverlapped ?? null, error: file.error ?? null })),
    coveredRanges: covered.map(asRange), uncoveredRanges: uncovered.map(asRange),
    filesWithOverlappingWriters: files.filter(file => file.writersOverlapped).map(file => basename(file.file ?? "")),
  };
}

/**
 * Summarises every `*.netlog.json` in `directory` into `outFile`; removes the raw logs unless `keepRaw`. The optional
 * window (the step's start and end) lets the coverage report a stretch with no log at the start or end of the step.
 */
export async function summariseNetLogDirectory(directory, outFile, { keepRaw = false, windowStartUtc = null, windowEndUtc = null } = {}) {
  let names = [];
  try { names = readdirSync(directory).filter(name => name.endsWith(".netlog.json")).sort(); } catch { names = []; }
  const files = [];
  for (const name of names) {
    const path = join(directory, name);
    try { files.push(await summariseNetLog(path)); } catch (error) { files.push({ file: path, ...parseNetLogName(name), error: error.message }); }
  }
  const summary = {
    version: "LC_CHROMIUM_NETLOG_SUMMARY_V2",
    purpose: "Diagnostic only: records the operating-system error behind any failed Chromium connection in a browser suite, and which stretches of the step each browser's log covers.",
    generatedAtUtc: new Date().toISOString(), directory, rawLogsKept: keepRaw,
    coverage: netLogCoverage(files, { windowStartUtc, windowEndUtc }), files,
    totalFailures: files.reduce((sum, file) => sum + (file.failures?.length ?? 0), 0),
  };
  writeFileSync(outFile, JSON.stringify(summary, null, 2) + "\n");
  if (!keepRaw) for (const name of names) rmSync(join(directory, name), { force: true });
  return summary;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [directory, outFile, ...rest] = process.argv.slice(2);
  if (!directory || !outFile || rest.some(flag => flag !== "--keep-raw")) throw new Error("usage: chromium-netlog-summary.mjs <dir> <out.json> [--keep-raw]");
  const summary = await summariseNetLogDirectory(directory, outFile, { keepRaw: rest.includes("--keep-raw") });
  console.log(`Chromium NetLog summary: ${summary.files.length} file(s), ${summary.totalFailures} failed network event(s) -> ${outFile}`);
}
