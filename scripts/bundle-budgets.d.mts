export type FileMeasurement = { file: string; raw: number; gzip?: number };
export type GroupTotal = { raw: number; gzip: number; files: number };
export type Measurement = { files: Record<string, FileMeasurement>; totals: Record<string, GroupTotal> };
export type FirstLoadBudget = { requests: number; bytes: number; baseline: { requests: number; bytes: number; files: string[] }; measuredBy?: string };
export type BudgetFile = {
  version: string; purpose: string; measuredOn: string; revision: string; command: string;
  baseline: Record<string, number>; budgets: Record<string, number>; firstLoad?: FirstLoadBudget;
};
export const BUDGET_VERSION: string;
export const DEFAULT_DIST: string;
export const DEFAULT_BUDGET_FILE: string;
export const HEADROOM: number;
export function stableName(path: string): string;
export function kindOf(name: string): "worker" | "script" | "style" | "font" | "image" | "html" | "other";
export function measureDist(dist?: string): Measurement;
export function metricsOf(measurement: Measurement): Record<string, number>;
export function budgetFor(metric: string, value: number): number;
export function compareBudgets(metrics: Record<string, number>, budgets: Record<string, number>): {
  ok: boolean; failures: string[]; rows: Array<{ metric: string; value: number; budget: number; ok: boolean }>;
};
export function budgetFileFrom(measurement: Measurement, options: { revision: string; measuredOn: string; firstLoad?: FirstLoadBudget }): BudgetFile;
