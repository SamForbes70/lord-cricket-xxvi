import { z } from "zod";
import { HashSchema } from "./core.js";
import { TieredNameLayerRefSchema } from "./tiered-name-layer.js";
import { TieredNameLayerClubV2Schema, TieredNameLayerPlayerV2Schema, TieredNameLayerRefV2Schema, TieredNameLayerV2Schema } from "./tiered-names-v2.js";
import { TIERED_WORLD_PLAYER_COUNT, TIERED_WORLD_TEAM_COUNT } from "./tiered-world.js";

/**
 * Owner request 22, Brighton Dads and Lads (docs/pavilion/step13/BRIGHTON_DADS_AND_LADS.md). `LC_TIERED_NAME_LAYER_V3` is the
 * third name layer over `fictional-tiers-24-01`: the second layer with one club of tier 3, its ground and its twenty players
 * shown by other names. Display names only, as the others are. Only world state V27 accepts it; the schemas of every
 * earlier world state still name the first two layers alone.
 */
export const TIERED_NAME_LAYER_V3_VERSION = "LC_TIERED_NAME_LAYER_V3" as const;
export const TIERED_NAME_LAYER_V3_ID = "australian-indian-names-24-03" as const;

const CompetitionV3Schema = z.enum(["Sheffield Shield", "Big Bash League", "Cricket Southern Bayside", "Indian Premier League", "Men's Second XI"]);
export const TieredNameLayerClubV3Schema = TieredNameLayerClubV2Schema.extend({ competition: CompetitionV3Schema });
export const TieredNameLayerPlayerV3Schema = TieredNameLayerPlayerV2Schema.extend({ competition: CompetitionV3Schema });

export const TieredNameLayerV3Schema = TieredNameLayerV2Schema.extend({
  nameLayerVersion: z.literal(TIERED_NAME_LAYER_V3_VERSION),
  nameLayerId: z.literal(TIERED_NAME_LAYER_V3_ID),
  clubs: z.array(TieredNameLayerClubV3Schema).length(TIERED_WORLD_TEAM_COUNT),
  players: z.array(TieredNameLayerPlayerV3Schema).length(TIERED_WORLD_PLAYER_COUNT),
  createdNames: z.array(TieredNameLayerV2Schema.shape.createdNames.element.extend({ competitions: z.array(CompetitionV3Schema).min(1).max(5) })).min(1).max(8),
});

/** The third layer, by id and canonical hash. */
export const TieredNameLayerRefV3Schema = z.strictObject({ nameLayerId: z.literal(TIERED_NAME_LAYER_V3_ID), nameLayerCanonicalSha256: HashSchema });
/** The layer a world state V27 career shows: any of the three. */
export const TieredV27NameLayerRefSchema = z.discriminatedUnion("nameLayerId", [TieredNameLayerRefSchema, TieredNameLayerRefV2Schema, TieredNameLayerRefV3Schema]);

export type TieredNameLayerV3 = z.infer<typeof TieredNameLayerV3Schema>;
export type TieredNameLayerRefV3 = z.infer<typeof TieredNameLayerRefV3Schema>;
export type TieredV27NameLayerRef = z.infer<typeof TieredV27NameLayerRefSchema>;
