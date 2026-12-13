/**
 * Plan step 5, stage 5B: turns the proof soak's work directory (scripts/step5/tiered-proof-soak.ts) and the browser
 * import result (scripts/step5/tiered-proof-browser-import.ts) into the report's tables (Markdown, on stdout) and a
 * compact JSON summary for docs/pavilion/step5/. Reads only; the raw outputs stay out of the repository.
 *
 *   node --import tsx scripts/step5/tiered-proof-report.ts --work-dir <dir> [--browser <result.json>] [--summary <out.json>]
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const argValue = (flag: string) => { const i = process.argv.indexOf(flag); return i >= 0 ? process.argv[i + 1] : undefined; };
const workDir = argValue("--work-dir");
if (!workDir) throw new Error("--work-dir is required");
const browserPath = argValue("--browser");
const summaryPath = argValue("--summary");
const jsonl = (file: string) => (existsSync(file) ? readFileSync(file, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as Row) : []);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
const seasons: Row[] = jsonl(join(workDir, "seasons.jsonl"));
const days: Row[] = jsonl(join(workDir, "match-days.jsonl"));
const runLines: Row[] = jsonl(join(workDir, "run.json"));
const browser: Row | null = browserPath && existsSync(browserPath) ? JSON.parse(readFileSync(browserPath, "utf8")) : null;
const TIERS = ["tier-1", "tier-2", "tier-3"] as const;

const mb = (b: number) => (b / 1e6).toFixed(1);
const mb2 = (b: number) => (b / 1e6).toFixed(2);
const s1 = (msv: number) => (msv / 1000).toFixed(1);
const k = (n: number) => n.toLocaleString("en-AU");
const pf = (b: boolean) => (b ? "PASS" : "FAIL");
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const table = (head: string[], rows: (string | number)[][], right = head.map((_, i) => i > 0)) =>
  [`| ${head.join(" | ")} |`, `| ${head.map((_, i) => (right[i] ? "---:" : "---")).join(" | ")} |`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
const out: string[] = [];
const section = (title: string, body: string) => out.push(`### ${title}\n\n${body}\n`);

// Headline per season.
section("Headline per season", table(
  ["Season", "User matches", "Managed tier, finish", "`careerSeasonSha256`", "Persisted = unpersisted", "Protection", "Legal squads", "Tier sizes", "Economy and cash", "Stage 3B checks", "Champion", "Match-day checkpoint, last (MB)", "Export (MB)", "Import (s)", "Stored (MB)", "Wall (min)"],
  seasons.map((r) => [
    r.season, r.recordUserMatches, `${r.managedTier}, ${r.managedFinish}`, `\`${r.persisted.careerSeasonSha256.slice(0, 12)}\``, pf(r.hashesEqual && r.transfer.importedStateSha256Equal && r.transfer.reExportSameExceptKind),
    pf(r.invariants.callUpProtection.pass), pf(r.invariants.legalNationalSquads.pass), pf(r.invariants.tierSizes.pass), pf(r.invariants.economyAndCash.pass), pf(r.invariants.stage3bDriverChecks.pass),
    r.champion, mb2(r.matchDaySaves.checkpointBytesMax), mb(r.transfer.bytes), s1(r.transfer.importMs), mb(r.stored.totalBytes), (r.wallMs / 60000).toFixed(1),
  ]),
  [false, true, false, false, false, false, false, false, false, false, false, true, true, true, true, true],
));

// Money by tier.
for (const tier of TIERS) {
  section(`Money and strength, ${tier} (clubs in that tier during the season)`, table(
    ["Season", "Mean budget (k)", "Mean committed (k)", "Top-ups (k)", "Cash during (k)", "Cash after rollover (k)", "Held at wages owed", "Mean squad index", "Mean XI index", "Budget vs XI (Spearman)", "XI vs finish (Spearman)", "Winner"],
    seasons.map((r) => {
      const t = r.moneyByTier[tier];
      return [r.season, k(t.meanBudgetK), k(t.meanCommittedK), k(sum(t.topUpsK)), k(t.totalCashDuringK), k(t.rollover.totalCashAfterK), t.basis.HELD_AT_WAGES_OWED ?? 0,
        t.meanSquadIndex, t.meanXiIndex, t.budgetVsXiSpearman ?? "n/a", t.xiVsFinishSpearman ?? "n/a", t.clubsInFinishingOrder[0]];
    }),
  ));
}

// Title concentration.
const concentration = Object.fromEntries(TIERS.map((tier, i) => {
  const winners = seasons.map((r) => r.tierWinners[i] as string);
  const counts: Record<string, number> = {};
  for (const w of winners) counts[w] = (counts[w] ?? 0) + 1;
  let longest = 0, run = 0, who = "";
  winners.forEach((w, j) => { run = j > 0 && winners[j - 1] === w ? run + 1 : 1; if (run > longest) { longest = run; who = w; } });
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return [tier, { winners, distinct: Object.keys(counts).length, counts: Object.fromEntries(top), mostTitles: top[0] ?? null, longestStreak: { team: who, seasons: longest } }];
}));
const t3ThenT2 = seasons.slice(1).filter((r, i) => r.tierWinners[1] === seasons[i].tierWinners[2]).map((r) => r.season);
const t2ThenT1 = seasons.slice(1).filter((r, i) => r.tierWinners[0] === seasons[i].tierWinners[1]).map((r) => r.season);
section("Title concentration", table(
  ["Tier", "Distinct winners", "Most titles", "Longest run", "Titles by club"],
  TIERS.map((tier) => { const c = concentration[tier]!; return [tier, c.distinct, c.mostTitles ? `${c.mostTitles[0]} (${c.mostTitles[1]})` : "", `${c.longestStreak.team} (${c.longestStreak.seasons})`, Object.entries(c.counts).map(([t, n]) => `${t} ${n}`).join(", ")]; }),
  [false, true, false, false, false],
) + `\n\nWinners by season (tier 1 / tier 2 / tier 3):\n\n${seasons.map((r) => `${r.season}: ${r.tierWinners.join(" / ")}`).join("; ")}.\n\nA tier 3 winner that won tier 2 the next season: ${t3ThenT2.length ? `seasons ${t3ThenT2.join(", ")}` : "none"}. A tier 2 winner that won tier 1 the next season: ${t2ThenT1.length ? `seasons ${t2ThenT1.join(", ")}` : "none"}.`);

// Cash growth.
const clubs = Object.keys(seasons[0]?.cashByClubAfterK ?? {}).sort();
const finalCash = seasons.at(-1)?.cashByClubAfterK ?? {};
const richest = [...clubs].sort((a, b) => finalCash[b] - finalCash[a]).slice(0, 5);
section("Cash growth (balances after each rollover, k)", table(
  ["Season", "Total, all clubs", "Tier 1 total", "Tier 2 total", "Tier 3 total", "Highest balance", ...richest.map((c) => c)],
  seasons.map((r) => {
    const top = Object.entries(r.cashByClubAfterK as Record<string, number>).sort((a, b) => b[1] - a[1])[0]!;
    return [r.season, k(sum(Object.values(r.cashByClubAfterK as Record<string, number>))), ...TIERS.map((t) => k(r.moneyByTier[t].rollover.totalCashAfterK)), `${top[0]} ${k(top[1])}`, ...richest.map((c) => k(r.cashByClubAfterK[c]))];
  }),
  [false, true, true, true, true, false, ...richest.map(() => true)],
) + `\n\nTier totals here are for the clubs in each tier after the rollover. Clubs at a balance of 0 after the last rollover: ${clubs.filter((c) => finalCash[c] === 0).length} of ${clubs.length}.`);

// Match-day saves (item 36).
section("Match-day saves (owner item 36)", table(
  ["Season", "Saves", "Checkpoint, first to last (MB)", "Progress, last (MB)", "Save, mean (ms)", "Save, most (ms)", "Saving, whole season (s)", "Load, mean (ms)", "Load, most (ms)", "Opening save (ms)"],
  seasons.map((r) => [r.season, r.matchDaySaves.count, `${mb2(r.matchDaySaves.checkpointBytesMin)} to ${mb2(r.matchDaySaves.checkpointBytesMax)}`, mb2(r.matchDaySaves.progressBytesMax),
    k(r.matchDaySaves.saveMsMean), k(r.matchDaySaves.saveMsMax), s1(r.matchDaySaves.saveMsTotal), k(r.matchDaySaves.loadMsMean), k(r.matchDaySaves.loadMsMax), k(r.openingSaveMs)]),
));

// Stage 5E: what a world state V10 save stores (only when the run stored V10).
if (seasons.some((r) => r.matchDaySaves.storedCheckpointBytesMax !== undefined && r.stored.byScope.TIERED_STORED_OPENING_V1)) {
  section("What the save stores (stage 5E; MB)", table(
    ["Season", "Match-day checkpoint stored, first to last", "Opening checkpoint stored (bytes)", "Stored opening rows (rows, MB)", "History rows (rows, MB)", "Snapshots (MB)", "Finished-season records (MB)"],
    seasons.map((r) => {
      const scope = (name: string) => r.stored.byScope[name] ?? { rows: 0, bytes: 0 };
      return [r.season, `${mb2(r.matchDaySaves.storedCheckpointBytesMin)} to ${mb2(r.matchDaySaves.storedCheckpointBytesMax)}`, k(r.openingStoredCheckpointBytes),
        `${scope("TIERED_STORED_OPENING_V1").rows}, ${mb2(scope("TIERED_STORED_OPENING_V1").bytes)}`, `${scope("TIERED_SEASON_HISTORY_V1").rows}, ${mb2(scope("TIERED_SEASON_HISTORY_V1").bytes)}`,
        mb2(scope("snapshots").bytes), mb2(scope("COMPLETED_TIERED_SEASON_RECORD_V2").bytes)];
    }),
  ));
}

// History inside the save (item 32).
const part = (r: Row, path: string[]) => path.reduce((o, p) => o?.[p], r.openingState) as number;
section("What the save holds at each season opening (owner item 32; MB of JSON)", table(
  ["Opening of season", "Whole state", "Lifecycle", "of which retired players", "historical roster packs", "skill ledger", "transitions", "Economy", "of which economy ledger", "cash ledger", "Nationality ledger", "Career projection", "Retired players (count)", "Economy ledger entries"],
  seasons.map((r) => [r.season + 1, mb2(r.openingState.totalCanonicalBytes), mb2(part(r, ["top", "lifecycle"])), mb2(part(r, ["lifecycle", "retiredPlayers"])), mb2(part(r, ["lifecycle", "historicalRosterPacks"])),
    mb2(part(r, ["lifecycle", "skillLedger"])), mb2(part(r, ["lifecycle", "transitions"])), mb2(part(r, ["top", "economy"])), mb2(part(r, ["economy", "ledger"])), mb2(part(r, ["cash", "ledger"])),
    mb2(part(r, ["top", "nationalityLedger"])), mb2(part(r, ["top", "careerProjection"])), k(r.openingState.counts.retiredPlayers), k(r.openingState.counts.economyLedgerEntries)]),
));

// Export and import.
section("Export (V10, or V11 for world state V10) and import into a fresh store, at each season opening", table(
  ["Opening of season", "Export (bytes)", "Export (s)", "Export peak heap (MB)", "Import (s)", "Import peak heap (MB)", "Reload (s)", "Same state", "Re-export same", "Heap after load (MB)", "Stored rows (MB)", "Kept archives"],
  seasons.map((r) => [r.season + 1, k(r.transfer.bytes), s1(r.transfer.exportMs), r.transfer.exportPeakHeapMb, s1(r.transfer.importMs), r.transfer.importPeakHeapMb, s1(r.transfer.reloadMs),
    pf(r.transfer.importedStateSha256Equal), pf(r.transfer.reExportSameExceptKind), r.heapAfterOpeningLoadMb, mb(r.stored.totalBytes), k(r.stored.byScope.CAREER_MATCH_EVENTS_GZIP_V1?.rows ?? 0)]),
));

// Item 42.
const userSeasons = seasons.filter((r) => r.userSeason);
section("Seasons with user matches (owner item 42)", table(
  ["Season", "User matches", "Changed elevens", "Record version", "Mid-season export at day", "Mid-season export (bytes)", "Import (s)", "Resumed season = uninterrupted", "Persisted = uninterrupted"],
  userSeasons.map((r) => [r.season, r.recordUserMatches, r.userPicks.filter((p: Row) => p.changed).length, `\`${r.recordVersion}\``, r.midSeason ? "10" : "none", r.midSeason ? k(r.midSeason.row.bytes) : "", r.midSeason ? s1(r.midSeason.row.importMs) : "",
    r.midSeason ? pf(JSON.stringify(r.midSeason.resumed) === JSON.stringify(r.unpersisted)) : "NOT RUN", pf(r.hashesEqual)]),
));

// Call-ups.
section("Call-ups and squads", table(
  ["Season", "Call-ups", "Protection hits", "Fewest available for a fixture", "National squad sizes", "Fuller searches", "Free-agent pool", "Kept archives", "Digests"],
  seasons.map((r) => [r.season, r.callUps, r.protectionHits, r.minimumAvailableForAnyFixture, `${Math.min(...r.nationalSquadSizes)} to ${Math.max(...r.nationalSquadSizes)}`, r.fullerSearches, r.freeAgentPool, r.keptArchives, r.digests]),
));

if (browser) {
  section("Browser import (owner item 37)", table(
    ["Measure", "Value"],
    [["Export imported (bytes)", k(browser.exportBytes)], ["Browser", `Chromium ${browser.browserVersion ?? "?"} headless (Playwright)`], ["Import time (s)", browser.importMs ? s1(browser.importMs) : "n/a"],
      ["Process-tree PSS before import (MiB)", browser.beforePssMiB ?? "n/a"], ["Peak process-tree PSS (MiB)", browser.peakPssMiB ?? "n/a"], ["Peak process-tree RSS (MiB)", browser.peakRssMiB ?? "n/a"],
      ["PSS 5 s after import (MiB)", browser.afterPssMiB ?? "n/a"], ["Peak page main-thread JS heap (MiB)", browser.peakPageJsHeapMiB ?? "n/a"], ["Budget (MiB)", 768], ["Verdict", browser.verdict]],
    [false, true],
  ));
}

const days36 = days.length;
const summary = {
  summaryVersion: "LC_STEP5_STAGE5B_PROOF_SUMMARY_V1",
  run: runLines, seasonsCompleted: seasons.length, matchDays: days36,
  failures: seasons.flatMap((r) => r.failuresThisSeason), stoppedBy: runLines.find((l) => l.stoppedBy)?.stoppedBy?.message ?? null,
  seasons: seasons.map((r) => ({
    season: r.season, userSeason: r.userSeason, recordUserMatches: r.recordUserMatches, careerSeasonSha256: r.persisted.careerSeasonSha256, recordSha256: r.persisted.recordSha256,
    nextOpeningStateSha256: r.persisted.nextOpeningStateSha256, hashesEqual: r.hashesEqual, midSeasonResumedEqual: r.midSeason ? JSON.stringify(r.midSeason.resumed) === JSON.stringify(r.unpersisted) : null,
    invariants: Object.fromEntries(Object.entries(r.invariants).map(([n, v]) => [n, (v as Row).pass])), tierWinners: r.tierWinners, managedTier: r.managedTier,
    meanBudgetK: TIERS.map((t) => r.moneyByTier[t].meanBudgetK), meanCommittedK: TIERS.map((t) => r.moneyByTier[t].meanCommittedK), meanXiIndex: TIERS.map((t) => r.moneyByTier[t].meanXiIndex),
    cashAfterByTierK: TIERS.map((t) => r.moneyByTier[t].rollover.totalCashAfterK), maxCashK: Math.max(...Object.values(r.cashByClubAfterK as Record<string, number>)),
    checkpointBytesMax: r.matchDaySaves.checkpointBytesMax, storedCheckpointBytesMax: r.matchDaySaves.storedCheckpointBytesMax ?? null,
    openingStoredCheckpointBytes: r.openingStoredCheckpointBytes ?? null, storedOpeningRowBytes: r.stored.byScope.TIERED_STORED_OPENING_V1?.bytes ?? null,
    historyRowBytes: r.stored.byScope.TIERED_SEASON_HISTORY_V1?.bytes ?? null, saveMsMean: r.matchDaySaves.saveMsMean, saveMsMax: r.matchDaySaves.saveMsMax,
    openingStateBytes: r.openingState.totalCanonicalBytes, exportBytes: r.transfer.bytes, exportMs: r.transfer.exportMs, importMs: r.transfer.importMs, importPeakHeapMb: r.transfer.importPeakHeapMb,
    storedBytes: r.stored.totalBytes, heapAfterOpeningLoadMb: r.heapAfterOpeningLoadMb, wallMs: r.wallMs,
  })),
  titleConcentration: concentration, tier3WinnerWonTier2Next: t3ThenT2, tier2WinnerWonTier1Next: t2ThenT1,
  browserImport: browser ? { exportBytes: browser.exportBytes, browserVersion: browser.browserVersion, importMs: browser.importMs, beforePssMiB: browser.beforePssMiB, peakPssMiB: browser.peakPssMiB, peakRssMiB: browser.peakRssMiB, afterPssMiB: browser.afterPssMiB, peakPageJsHeapMiB: browser.peakPageJsHeapMiB, budgetMiB: 768, verdict: browser.verdict, error: browser.error ?? null } : null,
};
if (summaryPath) writeFileSync(summaryPath, `${JSON.stringify(summary, null, 1)}\n`);
process.stdout.write(out.join("\n"));
