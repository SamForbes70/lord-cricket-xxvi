import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

// Loaded by a path the tools type check does not follow: that check has no JSX setting.
const component: string = "../../apps/web/src/world/TeamCrest.js";
const { TeamCrest } = (await import(/* @vite-ignore */ component)) as { TeamCrest: ComponentType<{ teamId: string; name: string; colours: readonly string[] }> };

describe("the crest before its art has loaded", () => {
  it("is a shield with no text, so a table reads the same before and after", () => {
    const html = renderToStaticMarkup(createElement(TeamCrest, { teamId: "team-01", name: "Aster Harbour", colours: ["#17456b", "#f2c14e"] }));
    expect(html).toContain("<path");
    expect(html.replace(/<title>.*?<\/title>/g, "").replace(/<[^>]*>/g, "").trim()).toBe("");
  });
});
