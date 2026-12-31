import type { CareerFixtureLaunch, Response } from "./protocol.js";
import { hideInspectionRatings } from "./scouted-inspection.js";
import { isFullTieredLaunch, isTieredLaunch } from "./tiered-launch.js";

/**
 * Plan step 7, stage 7A (owner item 65 of 13 December 2026): the match screen of a three-tier career fixture stops
 * showing the true ratings of the other club's players. The engine and the computer captain still read them inside
 * the match worker; every reply leaves the worker through `scoutMatchReply`, which removes from it, for each player of
 * the other club's eleven:
 *
 * - the batting ratings a batter choice carries (power, rotation, defence);
 * - the ratings and batting style on a choice's card, the reason a choice is recommended (it ranks their ratings), and
 *   the ratings of their batter on strike when the user picks a bowler;
 * - the ratings, batting style and favourite scoring areas on the cards of the players in the middle (`studies`): what
 *   stays is their hand, their bowling type, their quirk (it names no rating) and what this match's recorded balls have
 *   shown. The words about a freak ability go with the ratings;
 * - the playing style worked out from the ratings (the style chip by the player's name);
 * - the delivery inspector's ratings (`hideInspectionRatings`);
 * - and, from a finished match's career result, the completed session (which holds every player's ratings). The
 *   three-tier career never reads it from the reply: it rebuilds the result from the durable match.
 *
 * Every other reply passes unchanged, and so does every reply of a match that is not a three-tier fixture.
 *
 * Stage 7B: the fixture may be the full launch (V6, V8) or the page's copy (V7, V9); and a launch the reply carries is replaced
 * never leaves in its full form: `withLaunch` in the worker gives the page's copy, and a full three-tier launch that
 * reached a reply anyway is removed from it here, whatever match is open.
 */
export function tieredHiddenPlayerIds(fixture: CareerFixtureLaunch | null): ReadonlySet<string> | null {
  if (!fixture || !isTieredLaunch(fixture) || !fixture.managedTeamId) return null;
  return new Set(fixture.selections.filter((s) => s.teamId !== fixture.managedTeamId).flatMap((s) => s.playerIds));
}

export function scoutMatchReply<R>(reply: R, fixture: CareerFixtureLaunch | null): R {
  if (typeof reply !== "object" || reply === null) return reply;
  const carried = (reply as unknown as Response).careerFixture;
  if (isFullTieredLaunch(carried)) reply = { ...reply, careerFixture: null };
  const hidden = tieredHiddenPlayerIds(fixture);
  if (!hidden) return reply;
  const r = { ...(reply as unknown as Response) };
  if (r.view) {
    const view = { ...r.view };
    view.candidates = view.candidates.map((c) => {
      if (!hidden.has(c.id)) return c;
      const { batting: _batting, why: _why, card, ...rest } = c;
      void _batting; void _why;
      if (!card) return rest;
      const { ratings: _ratings, style: _style, ...known } = card;
      void _ratings; void _style;
      return { ...rest, card: known };
    });
    if (view.matchup && hidden.has(view.matchup.playerId)) {
      const { ratings: _ratings, ...known } = view.matchup;
      void _ratings;
      view.matchup = known;
    }
    if (view.studies) {
      view.studies = Object.fromEntries(Object.entries(view.studies).map(([id, study]) => {
        if (!hidden.has(id)) return [id, study];
        const { role, batHand, bowlHand, bowlingStyle, seen, quirk } = study;
        return [id, { role, batHand, bowlHand, bowlingStyle, seen, ...(quirk && { quirk }) }];
      }));
    }
    if (view.playingStyles) view.playingStyles = Object.fromEntries(Object.entries(view.playingStyles).filter(([id]) => !hidden.has(id)));
    r.view = view;
  }
  if (r.careerResult?.completedSession !== undefined) {
    const { completedSession: _session, ...result } = r.careerResult;
    void _session;
    r.careerResult = result;
  }
  if (r.deliveryInspection) r.deliveryInspection = hideInspectionRatings(r.deliveryInspection, (id) => hidden.has(id));
  return r as unknown as R;
}
