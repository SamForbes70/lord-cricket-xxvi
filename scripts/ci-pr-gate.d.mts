export const UNIT_SHARDS: number;
export const GATE_JOBS: string[];
export function unitTestFiles(root?: string): string[];
export function combinePrGate(options: {
  needs: Record<string, { result?: string }>;
  shardOutputs: Record<string, string>;
  expectedFiles: number;
}): { status: "PASS" | "FAIL"; unitFiles: number; expectedFiles: number; problems: string[] };
