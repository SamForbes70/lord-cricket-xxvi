import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import tiers from "../../packages/data/worlds/fictional-tiers-24-01.json" with { type: "json" };
import names from "../../packages/data/worlds/australian-domestic-names-24-01.json" with { type: "json" };
import second from "../../packages/data/worlds/australian-indian-names-24-02.json" with { type: "json" };
import third from "../../packages/data/worlds/australian-indian-names-24-03.json" with { type: "json" };
import { clubColours, clubDesign, NAMED_CLUBS, SHAPES } from "../../apps/web/src/club-art/designs.js";
import { CLASH, clubKit, matchKits, patternPaths, shirtNumber } from "../../apps/web/src/club-art/kit.js";
import { MOTIFS, motifLayers, type MotifId } from "../../apps/web/src/club-art/motifs.js";
import { colourDistance, contrast } from "../../apps/web/src/club-art/palette.js";

// The drawings are JSX, which the tools' type check does not read, so they are loaded by a path it does not follow.
type Drawings = Record<"ClubBanner" | "CrestArt" | "KitArt" | "MatchUp" | "PortraitArt", ComponentType<Record<string, unknown>>>;
const drawings = "../../apps/web/src/club-art/club-art.js";
const { ClubBanner, CrestArt, KitArt, MatchUp, PortraitArt } = (await import(/* @vite-ignore */ drawings)) as Drawings;

const invented = tiers.teams.map((t) => ({ teamId: t.teamId, name: t.name, colours: t.colours }));
const altered = [...names.clubs, ...second.clubs.filter((c) => !names.clubs.some((n) => n.name === c.name)), ...third.clubs.filter((c) => !second.clubs.some((n) => n.name === c.name))].map((c) => ({ teamId: c.teamId, name: c.name, colours: tiers.teams.find((t) => t.teamId === c.teamId)!.colours }));
const coming = ["Clarence", "Glenorchy", "Devonport", "North Hobart", "Valley", "South Brisbane", "Wynnum Manly", "Norths"]
  .map((name, i) => ({ ...invented[i]!, name }));
const every = [...invented, ...altered, ...coming];
const PATH = /^[MLHVCSQTAZmlhvcsqtaz0-9eE.,\s-]+$/;

describe("club art", () => {
  it("gives every known club its own emblem, and no two the same shield and emblem", () => {
    const designs = [...invented.map((c) => clubDesign(c.teamId, c.name)), ...NAMED_CLUBS.map((name) => clubDesign("team-01", name))];
    expect(new Set(designs.map((d) => d.motif)).size).toBe(designs.length);
    for (const world of [invented, altered, coming]) {
      const looks = world.map((c) => clubDesign(c.teamId, c.name));
      expect(new Set(looks.map((d) => `${d.shape} ${d.motif}`)).size).toBe(world.length);
      expect(new Set(looks.map((d) => `${d.pattern} ${d.collar}`)).size).toBe(world.length);
    }
    for (const c of [...altered, ...coming]) expect(NAMED_CLUBS).toContain(c.name);
  });

  it("holds only drawable paths", () => {
    for (const shape of Object.values(SHAPES)) expect(shape).toMatch(PATH);
    for (const id of Object.keys(MOTIFS) as MotifId[]) for (const layer of motifLayers(id)) expect(layer.path, id).toMatch(PATH);
    for (const c of every) for (const [, , path] of patternPaths(clubKit(c.teamId, c.name, c.colours))) expect(path, c.name).toMatch(PATH);
  });

  it("keeps numbers readable on both shirts and separates every pair of sides that would clash", () => {
    for (const c of every) for (const which of ["home", "alternate"] as const) {
      const kit = clubKit(c.teamId, c.name, c.colours, which);
      expect(contrast(kit.ink, kit.base), `${c.name} ${which}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const a of invented) for (const b of invented) {
      if (a === b) continue;
      const [first, second] = matchKits(a, b);
      expect(first.which).toBe("home");
      const homes = colourDistance(first.base, clubKit(b.teamId, b.name, b.colours).base);
      expect(colourDistance(first.base, second.base)).toBeGreaterThanOrEqual(Math.min(homes, CLASH));
      if (homes >= CLASH) expect(second.which).toBe("home");
    }
  });

  it("follows edited colours, keeps the emblem for a renamed club, and survives odd input", () => {
    expect(clubKit("team-01", "Aster Harbour", ["#cc0000", "#ffffff"]).base).not.toBe(clubKit("team-01", "Aster Harbour", invented[0]!.colours).base);
    expect(clubDesign("team-01", "My Own Club")).toEqual(clubDesign("team-01", "Aster Harbour"));
    expect(clubColours("team-01", undefined).map((c) => c.toLowerCase())).toEqual(invented[0]!.colours.map((c) => c.toLowerCase()));
    for (const club of [{ teamId: "", name: "", colours: [] }, { teamId: "constructor", name: "constructor", colours: ["red", "#12"] }, { teamId: "team-99", name: "<b>&", colours: undefined }]) {
      const art = renderToStaticMarkup(createElement("svg", null, createElement(CrestArt, { ...club, size: 200 }), createElement(KitArt, { ...club, view: "locker", number: 7 })));
      expect(art).not.toMatch(/NaN|undefined/);
    }
  });

  it("puts altered-real clubs in their true colours until the player chooses others", () => {
    const heet = altered.find((c) => c.name === "Brisbane Heet")!;
    const own = clubColours(heet.teamId, undefined, heet.name);
    expect(own).not.toEqual(clubColours(heet.teamId, undefined));
    expect(clubColours(heet.teamId, heet.colours, heet.name)).toEqual(own);
    expect(clubColours(heet.teamId, undefined, "Brisbane Heet W")).toEqual(own);
    expect(clubColours(heet.teamId, ["#123456", "#abcdef"], heet.name)).toEqual(["#123456", "#abcdef"]);
    for (const c of invented) expect(clubColours(c.teamId, c.colours, c.name), c.name).toEqual(c.colours);
  });

  it("draws the same picture every time, for every club and view", () => {
    for (const club of every) {
      const draw = () => renderToStaticMarkup(createElement("div", null,
        createElement(ClubBanner, { club, height: 160 }), createElement(MatchUp, { clubs: [club, invented[1]!], height: 120 }),
        createElement("svg", null, createElement(CrestArt, { ...club, size: 24 }), createElement(PortraitArt, { playerId: "p-1", role: "KEEPER", club }))));
      const art = draw();
      expect(art).toBe(draw());
      expect(art).not.toMatch(/NaN|undefined/);
    }
    expect(shirtNumber("player-001")).toBe(shirtNumber("player-001"));
    for (let i = 0; i < 300; i += 1) expect(shirtNumber(`p-${i}`)).toBeGreaterThanOrEqual(1);
  });
});
