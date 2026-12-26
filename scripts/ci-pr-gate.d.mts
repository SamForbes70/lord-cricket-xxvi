export const UNIT_SHARDS: number;
export const GATE_JOBS: string[];
export function unitTestFiles(root?: string): string[];
export function combinePrGate(options: {
  needs: Record<string, { result?: string }>;
  shardOutputs: Record<string, string>;
  expectedFiles: number;
}): { status: "PASS" | "FAIL"; unitFiles: number; expectedFiles: number; problems: string[] };
export function partitionUnitFiles(
  files: string[],
  weights: { defaultSeconds: number; seconds?: Record<string, number> },
  shards?: number,
  startSeconds?: number[],
): Array<{ seconds: number; files: string[] }>;
export function unitFileSeconds(file: string, weights: { defaultSeconds: number; seconds?: Record<string, number> }): number;
export function orderUnitFilesHeaviestFirst(
  files: string[],
  weights: { defaultSeconds: number; seconds?: Record<string, number> },
): string[];
export function unitShardFiles(
  shard: number,
  weights: { defaultSeconds: number; seconds?: Record<string, number> },
  files?: string[],
  shards?: number,
): string[];
export function compareShardFiles(
  report: { testResults?: Array<{ name: string }> },
  planned: string[],
  root?: string,
): { ran: string[]; missing: string[]; extra: string[] };
