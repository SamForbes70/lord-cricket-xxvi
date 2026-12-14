import { canonicalJson } from "@lcxxvi/contracts";
import type { CareerFixtureLaunch } from "./protocol.js";

/**
 * Plan step 7, stage 7B (owner items 61, 65, 85 and 86): a three-tier launch has two forms.
 *
 * - The full launch, `LC_CAREER_USER_MATCH_LAUNCH_V6_TIERED`, holds the season's roster pack: every player's true
 *   skills. It exists only inside the workers: the career worker makes it, sends it to the match worker through a
 *   message port the page passes on unread, and the match worker binds its match to it.
 * - The page's copy, `LC_CAREER_USER_MATCH_LAUNCH_V7_TIERED_PAGE`: the same fields without the pack, and the SHA-256 of
 *   the pack's canonical JSON in its place. The page, session storage and the durable binding hold only this.
 *
 * This module imports no schema, so the career worker can use it without growing (its bundle budget is tight).
 */
const V6 = "LC_CAREER_USER_MATCH_LAUNCH_V6_TIERED";
const V7 = "LC_CAREER_USER_MATCH_LAUNCH_V7_TIERED_PAGE";

type FullLaunch = Extract<CareerFixtureLaunch, { launchVersion: typeof V6 }>;
type PageLaunch = Extract<CareerFixtureLaunch, { launchVersion: typeof V7 }>;

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The page's copy of a full three-tier launch. Any other launch is returned as it is. */
export async function pageLaunch<L extends Record<string, unknown>>(launch: L): Promise<L> {
  if (launch.launchVersion !== V6) return launch;
  const { rosterPack, ...rest } = launch;
  return { ...rest, launchVersion: V7, rosterPackSha256: await sha256Hex(canonicalJson(rosterPack)) } as unknown as L;
}

/** The full launch of a page copy with its roster pack, or null when the pack is not the one the copy names. */
export async function fullLaunch(launch: PageLaunch, rosterPack: unknown): Promise<FullLaunch | null> {
  if (!rosterPack || (await sha256Hex(canonicalJson(rosterPack))) !== launch.rosterPackSha256) return null;
  const { rosterPackSha256: _sha, ...rest } = launch;
  void _sha;
  return { ...rest, launchVersion: V6, rosterPack } as FullLaunch;
}

/**
 * Whether a full launch sent through the port is the one the page copy names: the same fields once the copy's game id
 * (which a reopened binding keeps) is applied. Returns that full launch, or null.
 */
export async function checkedFullLaunch(sent: unknown, launch: PageLaunch): Promise<FullLaunch | null> {
  if (!sent || typeof sent !== "object" || (sent as { launchVersion?: unknown }).launchVersion !== V6) return null;
  const full = { ...(sent as FullLaunch), matchGameId: launch.matchGameId };
  return canonicalJson(await pageLaunch(full)) === canonicalJson(launch) ? full : null;
}

export function isTieredPageLaunch(launch: CareerFixtureLaunch | null | undefined): launch is PageLaunch {
  return launch?.launchVersion === V7;
}

/** A three-tier launch in either form. */
export function isTieredLaunch(launch: CareerFixtureLaunch | null | undefined): boolean {
  return launch?.launchVersion === V6 || launch?.launchVersion === V7;
}
