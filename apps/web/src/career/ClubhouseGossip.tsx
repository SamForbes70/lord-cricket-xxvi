/**
 * Owner request 23: one line of gossip from the clubhouse under a match report (docs/pavilion/step13/ADULT_TUNING.md).
 * Everyone in it is invented and has no name: staff, committee and supporters, never a player. It is chosen from the day or
 * the round alone when the page is drawn, so nothing is saved, nothing random is drawn and nothing in the career changes.
 */
import { useSyncExternalStore } from "react";
import { adultHumour, watchAdultHumour } from "../adult-humour.js";
import { gossipFor } from "./clubhouse-gossip.js";

export function ClubhouseGossip({ turn }: { turn: number }) {
  const wanted = useSyncExternalStore(watchAdultHumour, adultHumour);
  return wanted && <p className="muted" data-testid="clubhouse-gossip"><strong>Heard in the clubhouse bar:</strong> {gossipFor(turn)}</p>;
}
