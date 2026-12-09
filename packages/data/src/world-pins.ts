/** Frozen external trust anchor. Changing the seed/world requires an explicit new pack and ADR. */
export const FROZEN_WORLD_PINS = Object.freeze({
  "worldPackId": "fictional-eight-01",
  "worldSeed": "lcxxvi-fictional-eight-v1-20260927",
  "worldGeneratorVersion": "LC_FICTIONAL_WORLD_GENERATOR_V1",
  "generatorSourceSha256": "a3aaa4b64926ad9859f84222eb51274e7881df750308c2e9ae8fd1fa66e2f4da",
  "provenanceSourceSha256": "97c7a43de0937ce85dcc03c3cddbd2a1be67b99b8af2f0099391bb7c39562982",
  "worldFileSha256": "0136173903ba42a199c84a17407cf711c2caf1b57c52472abb52e9be7a6d8257",
  "worldCanonicalSha256": "f4cbe33f4a2ea41385143cc03ab6d64e94a356f8af75e30483a68de87bdca252",
  "worldByteLength": 310033
} as const);

/**
 * Frozen trust anchor of the three-tier world and its nation pack (plan step 5, stage 2; LC_FICTIONAL_WORLD_GENERATOR_V2,
 * scripts/generate-fictional-world-v2.py). `FROZEN_WORLD_PINS` above is unchanged. No game path loads this world yet.
 */
export const TIERED_WORLD_PINS = Object.freeze({
  "worldPackId": "fictional-tiers-24-01",
  "worldSeed": "lcxxvi-fictional-tiers-24-v2-20261209",
  "worldGeneratorVersion": "LC_FICTIONAL_WORLD_GENERATOR_V2",
  "generatorSourceSha256": "b89f217776ac970cf66e6c0fd4f7886356761d60f2b348d688709c3903978725",
  "provenanceSourceSha256": "3dd7f381c08ef82c04f39a25b85f1bf1297a2b47c77bee35da3fbbc34092a122",
  "worldFileSha256": "f82b127659d96e29b7fced36c511f055e1bd540180644e52c62235bf821753b5",
  "worldCanonicalSha256": "0a108f101d6f48b2d985caec76e4ae0c5b02e42c9b523795c9236da9a609bcc4",
  "worldByteLength": 930394,
  "nationPackId": "fictional-nations-08-01",
  "nationPackFileSha256": "99bc17567a2a2fc30411c7d3f2084d8b468acfaa4dd65cacfb9f8835493543c7",
  "nationPackCanonicalSha256": "3657ebf06ba38cbde36ff9049992d8e14dfa99b50dd1ea485f4365fba30e32a4",
  "nationPackByteLength": 14039
} as const);
