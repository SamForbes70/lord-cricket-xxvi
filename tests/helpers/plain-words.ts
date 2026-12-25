import { expect, type Page } from "@playwright/test";

/**
 * What must not appear on a screen a player reads (owner's playability brief, task 4): model identifiers, record or
 * rules versions, hashes and schema words. They live on the About and support page. The whole page is read, shown or
 * not, with its labels and tooltips, so an identifier behind a closed note counts too. The one exception is the sheet for
 * the printer, which is a file like the CSV scorecard and names its engine; it must stay off the screen.
 */
const NOT_FOR_PLAYERS: readonly (readonly [string, RegExp])[] = [
  ["model identifier", /\b(?:synthetic-alpha|calibrated-(?:t20|odi))(?:-\d+)?\b|\bsynthetic[ _]alpha\b/gi],
  ["version identifier", /\bLC_[A-Z0-9_]+/g],
  ["hash", /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{12,}\b|\bSHA-?256\b|\bhash(?:es|ed)?\b/gi],
  ["schema word", /\b(?:schema|provenance|resimulation|deterministic|autopilot|projection version|event chain)\b/gi],
];

export function identifiersIn(text: string): string[] {
  return NOT_FOR_PLAYERS.flatMap(([kind, pattern]) => [...text.matchAll(pattern)].map((m) => {
    const at = m.index;
    return `${kind}: ${text.slice(Math.max(0, at - 40), at + m[0].length + 40).replace(/\s+/g, " ")}`;
  }));
}

export async function expectNoIdentifiers(page: Page, screen: string): Promise<void> {
  const text = await page.evaluate(() => {
    const parts: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node instanceof Element) {
        for (const name of ["aria-label", "title", "placeholder", "alt"]) parts.push(node.getAttribute(name) ?? "");
      } else if (!node.parentElement?.closest("script, style, template, .print-scorecard")) parts.push(node.nodeValue ?? "");
    }
    return parts.map((part) => part.trim()).filter(Boolean).join("\n");
  });
  await expect(page.locator(".print-scorecard:visible")).toHaveCount(0);
  // Guard against a check of an empty page.
  expect(text.length, `${screen}: text read`).toBeGreaterThan(200);
  expect.soft([...new Set(identifiersIn(text))], `${screen}: words that belong on the About and support page`).toEqual([]);
}
