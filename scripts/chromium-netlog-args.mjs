/**
 * Chromium launch arguments for the diagnostic NetLog (docs/verification-pass07a/WINDOWS_CONNECTION_FAILED_2026-11-26.md).
 *
 * Every call returns a path no other call returns, so every Chromium launch writes its own file. That matters because
 * Playwright passes a project's launch options to any `chromium.launch()` or `launchPersistentContext()` a test makes
 * itself: two browsers given the same `--log-net-log` path truncate and overwrite each other's log. On 28 November 2026
 * that destroyed the NetLog of the browser that failed (run 46150358986).
 *
 * When LCXXVI_CHROMIUM_NETLOG_DIR is unset (the Linux job, local runs) it returns no arguments and nothing changes.
 * The file name is `chromium-<label>-<pid>-<epoch ms>-<launch number>.netlog.json`; the NetLog summary reads the
 * label, process id and launch time back from it.
 */
import { join } from "node:path";

let launches = 0;

/** NetLog arguments for one Chromium launch, or none when no NetLog folder is set. */
export function chromiumNetLogArgs(label, env = process.env) {
  const directory = env.LCXXVI_CHROMIUM_NETLOG_DIR;
  if (!directory) return [];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(label)) throw new Error(`CHROMIUM_NETLOG_LABEL:${label}`);
  launches += 1;
  return [`--log-net-log=${join(directory, `chromium-${label}-${process.pid}-${Date.now()}-${launches}.netlog.json`)}`, "--net-log-capture-mode=Default"];
}
