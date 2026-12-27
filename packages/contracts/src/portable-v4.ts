import { z } from "zod";
import {
  PERSISTENT_WORLD_PRESENTATION_SAVE_V4_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V4_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V5_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V5_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V6_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V6_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V7_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V7_SCHEMA_VERSION,
  PERSISTENT_WORLD_PRESENTATION_SAVE_V9_SCHEMA_VERSION,
  PERSISTENT_WORLD_SAVE_V9_SCHEMA_VERSION,
  PersistentWorldPortableV3ManifestSchema,
} from "./squad-economy.js";

/**
 * Persistent-world export with gzip-compressed entries (docs/design/MATCH_ARCHIVE_STORAGE_V2.md, step 5).
 * The contents are those of V3; every payload file is stored as `<name>.gz`, and `files` records the
 * uncompressed size and sha256 of each, so verification is unchanged after decompression.
 */
export const PERSISTENT_WORLD_PORTABLE_V4_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V4_GZIP" as const;

export const PersistentWorldPortableV4ManifestSchema = PersistentWorldPortableV3ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V4_ARCHIVE_VERSION),
  compression: z.literal("gzip"),
});
export type PersistentWorldPortableV4Manifest = z.infer<typeof PersistentWorldPortableV4ManifestSchema>;

/**
 * Export of a world state V4 save (docs/design/WORLD_STATE_HISTORY_V4.md): the V4 gzip layout, a V4 save
 * schema, and every stored lifecycle roster pack, because the state embeds only the last two seasons'.
 * A new version, so V4 readers never meet a V4 world state.
 */
export const PERSISTENT_WORLD_PORTABLE_V5_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V5_WORLD_V4" as const;

export const PersistentWorldPortableV5ManifestSchema = PersistentWorldPortableV4ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V5_ARCHIVE_VERSION),
  saveSchema: z.enum([
    PERSISTENT_WORLD_SAVE_V4_SCHEMA_VERSION,
    PERSISTENT_WORLD_PRESENTATION_SAVE_V4_SCHEMA_VERSION,
  ]),
});
export type PersistentWorldPortableV5Manifest = z.infer<typeof PersistentWorldPortableV5ManifestSchema>;

/**
 * Export of a world state V5 save (docs/design/WORLD_STATE_V5_SEASON_REFS.md): the V5 gzip layout, a V5 save
 * schema, and `game.json` holding the full V5 state, so the archive is self-contained.
 */
export const PERSISTENT_WORLD_PORTABLE_V6_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V6_WORLD_V5" as const;

export const PersistentWorldPortableV6ManifestSchema = PersistentWorldPortableV4ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V6_ARCHIVE_VERSION),
  saveSchema: z.enum([
    PERSISTENT_WORLD_SAVE_V5_SCHEMA_VERSION,
    PERSISTENT_WORLD_PRESENTATION_SAVE_V5_SCHEMA_VERSION,
  ]),
});
export type PersistentWorldPortableV6Manifest = z.infer<typeof PersistentWorldPortableV6ManifestSchema>;

/**
 * Export of a world state V6 save (docs/pavilion/CAREER_FIXTURE_POLICY_V2.md): the V6 export layout with a V6 save
 * schema and `game.json` holding the full V6 state. A new version, so a V6 reader never meets a V6 world state.
 */
export const PERSISTENT_WORLD_PORTABLE_V7_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V7_WORLD_V6" as const;

export const PersistentWorldPortableV7ManifestSchema = PersistentWorldPortableV4ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V7_ARCHIVE_VERSION),
  saveSchema: z.enum([
    PERSISTENT_WORLD_SAVE_V6_SCHEMA_VERSION,
    PERSISTENT_WORLD_PRESENTATION_SAVE_V6_SCHEMA_VERSION,
  ]),
});
export type PersistentWorldPortableV7Manifest = z.infer<typeof PersistentWorldPortableV7ManifestSchema>;

/**
 * Export of a world state V7 save (rollout step 3, docs/decisions/ADR-037-GAMEPLAY-MODEL-CAREERS.md): the V7 export's
 * layout with a V7 save schema and `game.json` holding the full V7 state. Its match archives are lifecycle archives V3.
 * The V8 reader accepts only world state V7, and the V7 reader refuses V8.
 */
export const PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V8_WORLD_V7" as const;

export const PersistentWorldPortableV8ManifestSchema = PersistentWorldPortableV4ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V8_ARCHIVE_VERSION),
  saveSchema: z.enum([
    PERSISTENT_WORLD_SAVE_V7_SCHEMA_VERSION,
    PERSISTENT_WORLD_PRESENTATION_SAVE_V7_SCHEMA_VERSION,
  ]),
});
export type PersistentWorldPortableV8Manifest = z.infer<typeof PersistentWorldPortableV8ManifestSchema>;

/**
 * Export of a world state V23 save (owner item 283, docs/pavilion/step12/T20_CAREER_TEMPO.md section 4): the V8 export's
 * layout with a V9 save schema and `game.json` holding the full V23 state. Exports V9 to V23 belong to the three-tier
 * career. The V24 reader accepts only world state V23, and every other reader refuses V24.
 */
export const PERSISTENT_WORLD_PORTABLE_V24_ARCHIVE_VERSION = "LC_PERSISTENT_WORLD_PORTABLE_V24_WORLD_V23" as const;

export const PersistentWorldPortableV24ManifestSchema = PersistentWorldPortableV4ManifestSchema.extend({
  archiveVersion: z.literal(PERSISTENT_WORLD_PORTABLE_V24_ARCHIVE_VERSION),
  saveSchema: z.enum([
    PERSISTENT_WORLD_SAVE_V9_SCHEMA_VERSION,
    PERSISTENT_WORLD_PRESENTATION_SAVE_V9_SCHEMA_VERSION,
  ]),
});
export type PersistentWorldPortableV24Manifest = z.infer<typeof PersistentWorldPortableV24ManifestSchema>;
