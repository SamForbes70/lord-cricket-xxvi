import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The drawings read what a page already shows and change nothing (docs/graphics/GRAPHICS_DESIGN_SYSTEM.md): no game engine,
 * no computer captain, no worker, no save, and no random numbers but their own named-ground generator.
 */
const files = [...["stadium", "scenes"].flatMap((folder) => readdirSync(`apps/web/src/${folder}`).map((name) => `apps/web/src/${folder}/${name}`)), "apps/web/src/match/DuelCard.tsx", "apps/web/src/tiered/Ratings.tsx"];

describe("the drawings are kept apart from the game", () => {
  it("covers the whole stadium and scenes folders", () => expect(files.length).toBeGreaterThan(25));
  it.each(files)("%s imports no engine, captain, worker or save", (file) => {
    const source = readFileSync(file, "utf8");
    // Type-only imports are erased when the game is built.
    const imports = [...source.matchAll(/^import\s+(?!type\b)[^;]*?from\s+"([^"]+)"/gm)].map((m) => m[1]!);
    for (const from of imports) expect(from).not.toMatch(/@lcxxvi\/|worker|service|persistence|runtime|session/i);
    expect(source).not.toMatch(/postMessage|indexedDB|new Worker/);
  });
  it.each(files)("%s draws no gameplay or untraceable random numbers", (file) => {
    expect(readFileSync(file, "utf8")).not.toMatch(/Math\.random|getRandomValues|RandomService/);
  });
});
