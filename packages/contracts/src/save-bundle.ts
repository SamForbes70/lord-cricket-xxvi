import { z } from "zod";

/**
 * Stage 11A, save safety (docs/pavilion/step11/STEP11_DESKTOP_WRAPPER_OPTIONS.md section 3 way (b) and section 4; owner
 * item 169): "Back up all saves" writes every save this browser keeps for the game's address into one file, and
 * "Restore" reads such a file back one save at a time.
 *
 * `LC_SAVE_BUNDLE_V1` is a new format. It wraps the stored rows of the game's IndexedDB database exactly as stored, so no
 * existing save, career or export format is read differently, widened or migrated. Kept off the package entry, like the
 * tiered contracts, so the first-load bundle does not carry it: import it from `@lcxxvi/contracts/save-bundle`.
 *
 * The file is a text line `LCXXVI-SAVE-BUNDLE`, a line holding the manifest as JSON, then each unit's rows as one gzip
 * member, in manifest order. Offsets count from the first byte after the manifest line. Each unit's rows are NDJSON
 * lines of `SaveBundleRowV1` before compression.
 */
export const SAVE_BUNDLE_VERSION = "LC_SAVE_BUNDLE_V1" as const;
export const SAVE_BUNDLE_ROW_ENCODING = "LC_SAVE_BUNDLE_ROW_V1" as const;
/** The first line of every bundle file, without its newline. */
export const SAVE_BUNDLE_MAGIC = "LCXXVI-SAVE-BUNDLE" as const;
export const SAVE_BUNDLE_FILE_EXTENSION = ".lcxxvi-saves" as const;
export const SAVE_BUNDLE_DATABASE_NAME = "lord-cricket-xxvi" as const;
export const SAVE_BUNDLE_DATABASE_VERSION = 1 as const;
export const SAVE_BUNDLE_MAX_UNITS = 20_000;
/** A unit's rows before compression; the restore decompresses no more than the manifest declares. */
export const SAVE_BUNDLE_MAX_UNIT_CONTENT_BYTES = 4 * 1024 * 1024 * 1024;

/** The object stores of database version 1 (packages/persistence/src/index.ts). */
export const SaveBundleStoreNameSchema = z.enum([
  "games",
  "snapshots",
  "events",
  "commands",
  "projections",
  "worldPacks",
  "modelPacks",
  "rulePacks",
  "settings",
]);
export type SaveBundleStoreName = z.infer<typeof SaveBundleStoreNameSchema>;

/**
 * SAVE: every row of one save id (its game record, snapshots, events, commands, projections and the settings rows named
 * after it). RECORD: one projections row whose owner has no game record (a tournament run, a rain match, the scenario
 * ledger and similar). PACKS: the content-addressed world, model and rule packs, only ever added. SETTINGS: the other
 * settings rows and the game's `lcxxvi-` keys in local storage.
 */
export const SaveBundleUnitKindSchema = z.enum(["SAVE", "RECORD", "PACKS", "SETTINGS"]);
export type SaveBundleUnitKind = z.infer<typeof SaveBundleUnitKindSchema>;

const Sha256HexSchema = z.string().regex(/^[0-9a-f]{64}$/);
const ByteCountSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

export const SaveBundleUnitSchema = z.strictObject({
  unitId: z.string().min(1).max(4096),
  kind: SaveBundleUnitKindSchema,
  /** What the player sees: a save's title, or a plain description. */
  label: z.string().min(1).max(300),
  detail: z.string().max(300).nullable(),
  /** The save id for SAVE and RECORD units (a RECORD's owner); null otherwise. */
  saveId: z.string().min(1).max(1024).nullable(),
  /** For a RECORD: the projections row's scope and key; null otherwise. */
  recordScope: z.string().min(1).max(1024).nullable(),
  recordKey: z.union([z.string().max(4096), z.number()]).nullable(),
  /** When the save was last changed, from its game record, if it has one. */
  updatedAt: z.string().max(64).nullable(),
  rowCount: z.number().int().min(0).max(100_000_000),
  offset: ByteCountSchema,
  byteLength: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  /** SHA-256 of the unit's gzip bytes as stored in the file. */
  sha256: Sha256HexSchema,
  /** SHA-256 and length of the unit's NDJSON rows before compression. */
  contentSha256: Sha256HexSchema,
  contentBytes: z.number().int().min(0).max(SAVE_BUNDLE_MAX_UNIT_CONTENT_BYTES),
});
export type SaveBundleUnit = z.infer<typeof SaveBundleUnitSchema>;

export const SaveBundleManifestV1Schema = z.strictObject({
  bundleVersion: z.literal(SAVE_BUNDLE_VERSION),
  rowEncoding: z.literal(SAVE_BUNDLE_ROW_ENCODING),
  createdAt: z.iso.datetime(),
  /** The address the backup was made at, so the player can tell 127.0.0.1 from localhost. */
  origin: z.string().max(512).nullable(),
  database: z.strictObject({
    name: z.literal(SAVE_BUNDLE_DATABASE_NAME),
    version: z.literal(SAVE_BUNDLE_DATABASE_VERSION),
  }),
  units: z.array(SaveBundleUnitSchema).min(1).max(SAVE_BUNDLE_MAX_UNITS),
});
export type SaveBundleManifestV1 = z.infer<typeof SaveBundleManifestV1Schema>;

/**
 * One NDJSON line of a unit. An IndexedDB row's value is the stored value in the tagged JSON of
 * `LC_SAVE_BUNDLE_ROW_V1` (packages/persistence/src/save-bundle.ts): plain JSON, with `$`-tagged objects for values
 * JSON cannot hold (undefined, bigint, non-finite numbers and -0, maps, sets and byte arrays) and `$object` for a
 * plain object that has a key starting with `$`. A local storage row holds a key and its text.
 */
export const SaveBundleRowV1Schema = z.union([
  z.strictObject({ store: SaveBundleStoreNameSchema, value: z.unknown() }),
  z.strictObject({
    store: z.literal("localStorage"),
    key: z.string().min(1).max(1024),
    value: z.string().max(16 * 1024 * 1024),
  }),
]);
export type SaveBundleRowV1 = z.infer<typeof SaveBundleRowV1Schema>;
