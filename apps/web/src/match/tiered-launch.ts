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
 * ADR 054: a world state V27 career's match has the same two forms, V8 (full) and V9 (page). V8 also holds the unusual moment
 * planned for the match and how tired both elevens start it. The page may know neither the moment before it happens nor
 * the other side's exact stamina, so V9 names no moment, lists only the player's own side in `startingTiredness`, and has
 * the SHA-256 of what is missing in its place. The pack's text goes into that hash first, so it cannot be guessed from the
 * few values a moment or a bowler's tiredness can have.
 *
 * This module imports no schema, so the career worker can use it without growing (its bundle budget is tight).
 */
const V6 = "LC_CAREER_USER_MATCH_LAUNCH_V6_TIERED";
const V7 = "LC_CAREER_USER_MATCH_LAUNCH_V7_TIERED_PAGE";
const V8 = "LC_CAREER_USER_MATCH_LAUNCH_V8_TIERED_REVIEWS";
const V9 = "LC_CAREER_USER_MATCH_LAUNCH_V9_TIERED_REVIEWS_PAGE";
/** Each full launch with its page's copy. */
const PAGE_OF: Readonly<Record<string, string>> = { [V6]: V7, [V8]: V9 };

type FullLaunch = Extract<CareerFixtureLaunch, { launchVersion: typeof V6 | typeof V8 }>;
export type PageLaunch = Extract<CareerFixtureLaunch, { launchVersion: typeof V7 | typeof V9 }>;

type FullReviews = Extract<CareerFixtureLaunch, { launchVersion: typeof V8 }>;
/** What V9 leaves out of V8. A match on the reviews engine has the same two fields in its own set-up. */
export type KeptFacts = Pick<FullReviews, "moment" | "startingTiredness">;

const sideOf = (launch: Pick<FullReviews, "selections" | "managedTeamId">, own: boolean) => new Set(launch.selections.filter((s) => (s.teamId === launch.managedTeamId) === own).flatMap((s) => s.playerIds));
const only = (tired: FullReviews["startingTiredness"], ids: ReadonlySet<string>) => Object.fromEntries(Object.entries(tired).filter(([id]) => ids.has(id)));
const keptSha256 = (packText: string, moment: unknown, theirs: unknown) => sha256Hex(`${packText}${canonicalJson({ moment, theirs })}`);

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The page's copy of a full three-tier launch. Any other launch is returned as it is. */
export async function pageLaunch<L extends Record<string, unknown>>(launch: L): Promise<L> {
  const page = PAGE_OF[String(launch.launchVersion)];
  if (!page) return launch;
  const { rosterPack, ...rest } = launch, packText = canonicalJson(rosterPack), rosterPackSha256 = await sha256Hex(packText);
  if (page !== V9) return { ...rest, launchVersion: page, rosterPackSha256 } as unknown as L;
  const full = launch as unknown as FullReviews, { moment, ...told } = rest as Record<string, unknown>;
  return {
    ...told, launchVersion: page, rosterPackSha256, startingTiredness: only(full.startingTiredness, sideOf(full, true)),
    keptSha256: await keptSha256(packText, moment, only(full.startingTiredness, sideOf(full, false))),
  } as unknown as L;
}

/**
 * The full launch of a page copy with its roster pack, or null when the pack is not the one the copy names. A V9 copy also
 * needs `kept`: the facts it leaves out, from the launch the career sent or the saved match's own set-up. They are checked too.
 */
export async function fullLaunch(launch: PageLaunch, rosterPack: unknown, kept: unknown = null): Promise<FullLaunch | null> {
  if (!rosterPack) return null;
  const packText = canonicalJson(rosterPack);
  if ((await sha256Hex(packText)) !== launch.rosterPackSha256) return null;
  if (launch.launchVersion === V7) {
    const { rosterPackSha256: _sha, ...rest } = launch;
    void _sha;
    return { ...rest, launchVersion: V6, rosterPack } as FullLaunch;
  }
  const { rosterPackSha256: _sha, keptSha256: sealed, ...rest } = launch;
  void _sha;
  const { moment, startingTiredness } = (kept ?? {}) as Partial<KeptFacts>;
  if (!moment || !startingTiredness) return null;
  const theirs = only(startingTiredness, sideOf(launch, false));
  if ((await keptSha256(packText, moment, theirs)) !== sealed) return null;
  return { ...rest, launchVersion: V8, rosterPack, moment, startingTiredness: { ...launch.startingTiredness, ...theirs } } as FullLaunch;
}

/**
 * Whether a full launch sent through the port is the one the page copy names: the same fields once the copy's game id
 * (which a reopened binding keeps) is applied. Returns that full launch, or null.
 */
export async function checkedFullLaunch(sent: unknown, launch: PageLaunch): Promise<FullLaunch | null> {
  if (!sent || typeof sent !== "object" || !isFullTieredLaunch(sent)) return null;
  const full = { ...(sent as FullLaunch), matchGameId: launch.matchGameId };
  return canonicalJson(await pageLaunch(full)) === canonicalJson(launch) ? full : null;
}

export function isTieredPageLaunch(launch: CareerFixtureLaunch | null | undefined): launch is PageLaunch {
  return launch?.launchVersion === V7 || launch?.launchVersion === V9;
}
/** A full three-tier launch, which holds every player's true skills. */
export function isFullTieredLaunch(launch: object | null | undefined): launch is FullLaunch {
  const version = (launch as { launchVersion?: unknown } | null | undefined)?.launchVersion;
  return version === V6 || version === V8;
}

/** A three-tier launch in either form. */
export function isTieredLaunch(launch: CareerFixtureLaunch | null | undefined): boolean {
  return isFullTieredLaunch(launch) || isTieredPageLaunch(launch);
}
