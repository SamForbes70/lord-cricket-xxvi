import { z } from "zod";
/** The most tired a player can start a match, in basis points. */
export const MOST_STARTING_TIREDNESS_BP = 8000 as const;
/** Owner item 407 (docs/pavilion/step13/REST_TIRED_PLAYERS.md): who does not start the match fresh, and how tired they start. A fresh player is left out, so nobody is ever listed at 0. */
export const StartingTirednessSchema = z.record(z.string().min(1).max(160), z.number().int().min(1).max(MOST_STARTING_TIREDNESS_BP));
export type StartingTiredness = Readonly<z.infer<typeof StartingTirednessSchema>>;
