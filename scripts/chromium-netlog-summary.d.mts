export type NetLogSegment = { startsWith: "header" | "zero-filled" | "after-end" | "no-header"; events: number; firstEventUtc: string | null; lastEventUtc: string | null };
export type NetLogName = { label: string | null; pid: number | null; launchedAtUtc: string | null; launch: number | null };
export type NetLogFileSummary = Partial<NetLogName> & {
  file: string; bytes?: number; complete?: boolean; events?: number; unparsed?: number;
  firstEventUtc?: string | null; lastEventUtc?: string | null; error?: string;
  writersOverlapped?: boolean; overlapEvidence?: string[]; segments?: NetLogSegment[];
  failureCounts?: Record<string, number>;
  failures?: Array<{ type: string | number; wallTimeUtc?: string | null; sourceId?: number; sourceType?: string | number; netErrorName: string | null; osError: number | null; params?: Record<string, unknown> }>;
  failingSourceEvents?: Array<{ sourceId: number; events: unknown[] }>;
};
export type NetLogRange = { fromUtc: string | null; toUtc: string | null; seconds: number };
export type NetLogCoverage = {
  windowStartUtc: string | null; windowEndUtc: string | null; gapThresholdSeconds: number;
  browsers: Array<{ file: string; label: string | null; pid: number | null; launchedAtUtc: string | null; firstEventUtc: string | null; lastEventUtc: string | null; complete: boolean | null; writersOverlapped: boolean | null; error: string | null }>;
  coveredRanges: NetLogRange[]; uncoveredRanges: NetLogRange[]; filesWithOverlappingWriters: string[];
};
export type NetLogSummary = { version: string; purpose: string; generatedAtUtc: string; directory: string; rawLogsKept: boolean; coverage: NetLogCoverage; files: NetLogFileSummary[]; totalFailures: number };
export const COVERAGE_GAP_MS: number;
export function parseNetLogName(name: string): NetLogName;
export function summariseNetLog(path: string): Promise<NetLogFileSummary>;
export function netLogCoverage(files: NetLogFileSummary[], window?: { windowStartUtc?: string | null; windowEndUtc?: string | null }): NetLogCoverage;
export function summariseNetLogDirectory(directory: string, outFile: string, options?: { keepRaw?: boolean; windowStartUtc?: string | null; windowEndUtc?: string | null }): Promise<NetLogSummary>;
