import type { T20TeamSelection } from "@lcxxvi/contracts";
import { TIERED_USER_ORDER_VERSION, type TieredUserOrderV1 } from "@lcxxvi/contracts/tiered";

/**
 * The remembered batting order of the managed club (docs/pavilion/step5/TIER_SAVED_ORDER_DESIGN.md section 5; owner items
 * 235 to 239): how it fills in an eleven, how a finished match changes it, and how it passes a rollover. Pure rules on
 * ids. They only ever set what the page suggests and what the user's own match starts with; a match the computer plays
 * never reads them.
 */
export type TieredUserLineUp = Pick<T20TeamSelection, "playerIds" | "captainId" | "keeperId">;

type FillInput = Readonly<{
  remembered: TieredUserOrderV1 | null;
  /** The computer's order, keeper and captain for the eleven picked (its players are the eleven). */
  computer: TieredUserLineUp;
  /** The club captain, picked or not. */
  clubCaptainId: string | null;
}>;

const lineUp = (t: TieredUserLineUp): TieredUserLineUp => ({ playerIds: [...t.playerIds], captainId: t.captainId, keeperId: t.keeperId });
const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id, i) => id === b[i]);

/**
 * The order for an eleven: a picked player who is not remembered bats exactly where the computer puts them, and the
 * remembered players fill the other places from the top in their own order. The first choice keeper keeps if picked.
 * The club captain leads if picked, then the remembered stand-in, then the computer's choice.
 */
export function fillTieredUserOrder({ remembered, computer, clubCaptainId }: FillInput): TieredUserLineUp {
  if (remembered === null) return lineUp(computer);
  const picked = new Set(computer.playerIds);
  const known = (remembered.battingOrder ?? []).filter((id) => picked.has(id));
  const isKnown = new Set(known);
  let next = 0;
  const playerIds = computer.playerIds.map((id) => (isKnown.has(id) ? null : id)).map((id) => id ?? known[next++]!);
  const { keeperId, standInCaptainId } = remembered;
  return {
    playerIds,
    keeperId: keeperId !== null && picked.has(keeperId) ? keeperId : computer.keeperId,
    captainId: clubCaptainId !== null && picked.has(clubCaptainId) ? clubCaptainId
      : standInCaptainId !== null && picked.has(standInCaptainId) ? standInCaptainId : computer.captainId,
  };
}

/** The remembered order with nothing left in it is no order. */
function orNothing(battingOrder: readonly string[] | null, keeperId: string | null, standInCaptainId: string | null): TieredUserOrderV1 | null {
  const order = battingOrder !== null && battingOrder.length > 0 ? [...battingOrder] : null;
  return order === null && keeperId === null && standInCaptainId === null ? null : { orderVersion: TIERED_USER_ORDER_VERSION, battingOrder: order, keeperId, standInCaptainId };
}

/**
 * What is remembered once a match with `used` is over or rained off. The order and the keeper are treated apart: used as
 * filled in, nothing changes; the computer's own is used instead, it is forgotten; anything else is remembered, and a
 * remembered player who missed the match goes straight after the player who was ahead of them, or first. The stand-in
 * captain follows the same steps, but only on a day the club captain is not picked.
 */
export function updateTieredUserOrder(input: FillInput & Readonly<{ used: TieredUserLineUp }>): TieredUserOrderV1 | null {
  const { remembered, computer, clubCaptainId, used } = input;
  const filled = fillTieredUserOrder(input);
  const one = (old: string | null, was: string, computers: string, now: string) => (now === was ? old : now === computers ? null : now);
  const old = remembered?.battingOrder ?? null;
  let battingOrder = old;
  if (!same(used.playerIds, filled.playerIds)) {
    if (same(used.playerIds, computer.playerIds)) battingOrder = null;
    else {
      const list = [...used.playerIds];
      const played = new Set(list);
      // In the old order, so whoever was directly ahead is already in the list.
      (old ?? []).forEach((id, i) => { if (!played.has(id)) list.splice(i === 0 ? 0 : list.indexOf(old![i - 1]!) + 1, 0, id); });
      battingOrder = list;
    }
  }
  const clubCaptainPlays = clubCaptainId !== null && used.playerIds.includes(clubCaptainId);
  return orNothing(
    battingOrder,
    one(remembered?.keeperId ?? null, filled.keeperId, computer.keeperId, used.keeperId),
    clubCaptainPlays ? remembered?.standInCaptainId ?? null : one(remembered?.standInCaptainId ?? null, filled.captainId, computer.captainId, used.captainId),
  );
}

/** The remembered order for the next season's squad: whoever has left is dropped and the others close up. */
export function tieredUserOrderForSquad(remembered: TieredUserOrderV1 | null, squadIds: readonly string[]): TieredUserOrderV1 | null {
  if (remembered === null) return null;
  const squad = new Set(squadIds);
  const stays = (id: string | null) => (id !== null && squad.has(id) ? id : null);
  return orNothing(remembered.battingOrder?.filter((id) => squad.has(id)) ?? null, stays(remembered.keeperId), stays(remembered.standInCaptainId));
}
