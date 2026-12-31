/**
 * What a world state V27 career's match must keep from the page while it is played (ADR 051, 052 and 054; owner item 407), beyond
 * the ratings an older one keeps: how tired the other side's bowlers are, how hard they bowl and how fast they can, what their
 * captain has told them, and an unusual moment that has not happened yet. For the unit and browser tests of the close leaks.
 */
import type { MatchMomentSetup } from "@lcxxvi/contracts";
import { BOWLERS_CHOICE } from "@lcxxvi/contracts/ball-record";
import { MOMENT_REPORT } from "@lcxxvi/data/moments";
import type { View } from "../../apps/web/src/match/protocol.js";
import { LABEL_FATIGUE_BP } from "../../apps/web/src/match/side-view.js";

/** The parts of a view the check reads: a browser test keeps only these. */
export type WatchedView = Pick<View, "phase" | "fatigueBp" | "bowlingPlan" | "duel" | "moment" | "names" | "commentary" | "innings">;
export type Secrets = Readonly<{ hidden: ReadonlySet<string>; planned: MatchMomentSetup["planned"] }>;

const LABELS: ReadonlySet<number> = new Set(Object.values(LABEL_FATIGUE_BP));
/** Names only the match worker may use for these facts, wherever they would be in a view. */
const WORKER_ONLY = /"(startingTiredness|planned|usualTenths|topTenths|staminaBp|staminaPercent)":/;

/** Everything in one view that tells the page what it may not know yet. Once the match is over all of it may be known. */
export function v27Leaks(view: WatchedView, { hidden, planned }: Secrets): string[] {
  const out: string[] = [], text = JSON.stringify(view);
  if (view.phase === "COMPLETE") return out;
  for (const id of hidden) if (!LABELS.has(view.fatigueBp![id]!)) out.push(`tiredness ${id}: ${view.fatigueBp![id]}`);
  const plan = view.bowlingPlan;
  if (plan && hidden.has(plan.bowlerId) && (plan.effort !== "NORMAL" || plan.length !== "GOOD" || plan.line !== "STUMPS" || plan.variationId !== BOWLERS_CHOICE)) out.push(`bowling plan ${plan.bowlerId}`);
  const on = view.duel?.bowler;
  if (on && hidden.has(on.playerId)) {
    if (on.own || typeof on.stamina === "number") out.push(`stamina ${on.playerId}`);
    if (on.usual !== null || on.top !== null) out.push(`speed ${on.playerId}`);
    if (view.duel!.choice !== null) out.push(`orders ${on.playerId}`);
  }
  for (const b of view.duel?.balls ?? []) if (hidden.has(b.bowlerId) && (b.effort !== null || b.chosenBy !== null)) out.push(`effort of ball ${b.sequence}`);
  // "Will bowl." and "will bowl from the other end" say only who is on.
  const said = JSON.stringify(view.commentary).split(" will bowl from the other end").join("");
  for (const id of hidden) if (said.includes(`${view.names[id]} will bowl `)) out.push(`plan in words ${id}`);
  const worker = WORKER_ONLY.exec(text);
  if (worker) out.push(`field ${worker[1]}`);
  const told = view.moment ?? null;
  if (told) {
    const balls = view.innings[told.innings]?.innings.legalBalls ?? 0;
    if (!planned || told.id !== planned.id || told.innings !== planned.innings || told.over < planned.over || balls < told.over * 6) out.push(`moment ${told.id} after ${balls} balls`);
  } else if (planned && text.includes(MOMENT_REPORT[planned.id])) out.push(`moment ${planned.id} in words`);
  return out;
}
