import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { ClubRef } from "../club-art/kit.js";
import type { AuctionRoomView } from "../tiered/tiered-auction.js";
import { auctionMoment, auctionWords, makeAuction, type AuctionMoment } from "./auction.js";
import { crestPicture } from "./crest.js";
import { InlineScene } from "./InlineScene.js";

/** Lots that settle themselves arrive faster than this; the picture waits for the room to stop. */
const REST_MS = 420;
const crests = new Map<string, Promise<HTMLCanvasElement | null>>();
const crestOf = (c: ClubRef) => { let p = crests.get(c.teamId); if (!p) crests.set(c.teamId, p = crestPicture(c, 200)); return p; };

/**
 * The auction as pictures, beside the lot. It only watches: the clock, the bids and every button work the same with it, and
 * a new bid replaces whatever it was showing.
 */
export default function AuctionFloor({ room }: { room: AuctionRoomView }): ReactNode {
  const seen = useRef<AuctionRoomView | null>(null), [moment, setMoment] = useState<AuctionMoment | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => { const next = auctionMoment(room, seen.current); seen.current = room; setMoment(next); }, REST_MS);
    return () => clearTimeout(timer);
  }, [room]);
  const make = useCallback(async (tick: () => Promise<void>) => {
    const m = moment!, clubs = [m.own, m.leader, m.settled?.buyer, m.lot?.club, ...m.rivals].filter((c): c is ClubRef => !!c);
    return makeAuction(m, new Map(await Promise.all(clubs.map(async (c) => [c.teamId, await crestOf(c)] as const))), tick);
  }, [moment]);
  return moment ? <InlineScene make={make} label={auctionWords(moment)} auto /> : <div className="scene-inline" />;
}
