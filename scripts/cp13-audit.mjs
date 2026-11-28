/* global document, window, getComputedStyle, NodeFilter, localStorage, requestAnimationFrame, SVGElement */
/**
 * CP13 accessibility audit (Studio Production Directive 05). Walks the game's screens from a served build in Chromium
 * and measures, without changing anything outside the browser profiles it creates:
 *
 *   - structure: the number of h1 elements, heading levels that skip (h2 straight to h4), landmarks, the document
 *     title, and controls with no accessible name (from Chromium's own accessibility tree);
 *   - contrast: every visible text element against its effective background (WCAG 2.2 AA: 4.5:1, 3:1 for large text),
 *     and the borders of form fields against the surface they sit on (3:1), with the colour scheme emulated as dark
 *     and as light;
 *   - motion: elements whose computed animation or transition still has a duration, with reduced motion requested by
 *     the system, and with the game's own settings (Highlight motion, Reduced motion) set but the system not asking.
 *
 *   npm run build
 *   LCXXVI_PREVIEW_PORT=4245 node scripts/ui-preview-server.mjs &
 *   CP13_BASE=http://127.0.0.1:4245 CP13_OUT=docs/pavilion/creative/cp13 node scripts/cp13-audit.mjs
 *
 * Text drawn over a picture or a gradient is measured against the solid colour under it and flagged `overImage`;
 * SVG text is measured against the nearest page background and flagged `svg`. Both need a look by eye. Disabled
 * controls are exempt from the contrast minimum (WCAG 1.4.3) and are listed separately. This is an automated check: it
 * is not a screen-reader walkthrough and no person has used the screens for it.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.CP13_BASE ?? "http://127.0.0.1:4245";
const OUT = process.env.CP13_OUT ?? "cp13-out";
const ONLY = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });

const metrics = { base: BASE, startedAt: new Date().toISOString(), screens: {}, motion: {}, pageErrors: [], notCaptured: [] };

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"], ...(process.env.LCXXVI_CHROMIUM_EXECUTABLE ? { executablePath: process.env.LCXXVI_CHROMIUM_EXECUTABLE } : {}) });

async function newPage({ colorScheme = "dark", reducedMotion = "reduce", storage = {} } = {}, label = "") {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme, reducedMotion });
  if (Object.keys(storage).length) await context.addInitScript((entries) => { for (const [k, v] of Object.entries(entries)) { try { localStorage.setItem(k, v); } catch { /* blocked */ } } }, storage);
  const page = await context.newPage();
  page.on("pageerror", (e) => metrics.pageErrors.push({ label, message: e.message }));
  return page;
}
const settle = async (page, ms = 400) => { await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.waitForTimeout(ms); };
const decisionIdle = (page) => page.waitForFunction(() => document.querySelector("#decision")?.getAttribute("aria-busy") === "false", null, { timeout: 120_000 });

/** One decision of a quick match: the toss, bat or bowl, a batter or bowler, otherwise the given advance. */
async function decide(page, advance) {
  await decisionIdle(page);
  const phase = await page.locator("#decision").getAttribute("data-phase");
  if (phase === "COMPLETE") return phase;
  if (phase === "TOSS") await page.getByRole("button", { name: "Call heads" }).click();
  else if (phase === "AWAITING_INNINGS") await page.getByRole("button", { name: "Bat first" }).click();
  else if (phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER") await page.locator("button[data-candidate]:enabled").first().click();
  else await page.locator("#decision").getByRole("button", { name: advance, exact: true }).click();
  await page.waitForTimeout(150);
  await decisionIdle(page);
  return page.locator("#decision").getAttribute("data-phase");
}
async function quickMatch(page) {
  await page.goto(BASE + "/#title");
  const keep = page.getByRole("button", { name: "Keep sound off" });
  if (await keep.isVisible().catch(() => false)) await keep.click();
  await page.getByRole("button", { name: /Quick match/ }).click();
  await page.locator("#decision").waitFor({ timeout: 60_000 });
}

/** Structure from the DOM and from Chromium's accessibility tree. */
async function structure(page) {
  const dom = await page.evaluate(() => {
    const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
    const heads = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter(shown);
    const levels = heads.map((h) => Number(h.tagName[1]));
    const skips = [];
    for (let i = 1; i < levels.length; i += 1) if (levels[i] > levels[i - 1] + 1) skips.push(`${heads[i - 1].tagName.toLowerCase()} "${heads[i - 1].textContent.trim().slice(0, 40)}" then ${heads[i].tagName.toLowerCase()} "${heads[i].textContent.trim().slice(0, 40)}"`);
    const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
    const dupIds = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
    return {
      title: document.title,
      lang: document.documentElement.lang,
      h1: heads.filter((h) => h.tagName === "H1").map((h) => h.textContent.trim().slice(0, 60)),
      firstHeading: heads[0] ? `${heads[0].tagName.toLowerCase()} ${heads[0].textContent.trim().slice(0, 60)}` : null,
      headingCount: heads.length,
      headingSkips: skips,
      mainCount: document.querySelectorAll("main, [role=main]").length,
      navCount: document.querySelectorAll("nav, [role=navigation]").length,
      duplicateIds: dupIds,
      imagesWithoutAlt: [...document.querySelectorAll("img:not([alt])")].filter(shown).length,
    };
  });
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const interactive = new Set(["button", "link", "textbox", "combobox", "listbox", "checkbox", "radio", "slider", "spinbutton", "switch", "tab", "menuitem", "searchbox"]);
  const unnamed = [];
  let controls = 0;
  for (const node of nodes) {
    if (node.ignored) continue;
    const role = node.role?.value;
    if (!interactive.has(role)) continue;
    controls += 1;
    const name = String(node.name?.value ?? "").trim();
    if (!name) unnamed.push(role);
  }
  await cdp.detach();
  return { ...dom, controls, unnamedControls: unnamed };
}

/** Contrast of every visible text element, and of form field borders, against what is behind them. */
function contrastWalk() {
  const parse = (s) => {
    const m = s && s.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : null;
  };
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
  const lum = (c) => { const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const pageBg = parse(getComputedStyle(document.body).backgroundColor);
  const rootBg = parse(getComputedStyle(document.documentElement).backgroundColor);
  const canvas = pageBg && pageBg[3] > 0 ? pageBg : rootBg && rootBg[3] > 0 ? rootBg : [255, 255, 255, 1];
  /** Effective background of an element: its own and its ancestors' colours composited down to the first solid one. */
  function background(el) {
    const layers = [];
    let image = false;
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      const cs = getComputedStyle(cur);
      if (cs.backgroundImage && cs.backgroundImage !== "none") image = true;
      const c = parse(cs.backgroundColor);
      if (c && c[3] > 0) { layers.push(c); if (c[3] >= 0.999) break; }
    }
    let colour = [canvas[0], canvas[1], canvas[2]];
    for (let i = layers.length - 1; i >= 0; i -= 1) colour = over(layers[i], colour);
    return { colour, image };
  }
  const opacity = (el) => { let o = 1; for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) o *= Number(getComputedStyle(cur).opacity || 1); return o; };
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") return false;
    if (cs.clip === "rect(0px, 0px, 0px, 0px)" || cs.clipPath === "inset(50%)") return false;
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) { if (cur.hidden) return false; const c = getComputedStyle(cur); if (c.display === "none" || c.opacity === "0") return false; }
    return true;
  };
  const describe = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}${el.dataset?.testid ? `[${el.dataset.testid}]` : ""}`;
  const text = [];
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    if (["SCRIPT", "STYLE", "NOSCRIPT", "TITLE", "OPTION"].includes(el.tagName)) continue;
    if (!shown(el)) continue;
    const cs = getComputedStyle(el);
    const svg = el instanceof SVGElement;
    const fgRaw = parse(svg ? (cs.fill && cs.fill.startsWith("rgb") ? cs.fill : cs.color) : cs.color);
    if (!fgRaw) continue;
    let { colour: bg, image } = background(svg ? el.closest("svg")?.parentElement ?? el : el);
    // SVG text sitting on a marker (a circle or rect drawn just before it in the same group) is measured on that fill.
    let marker = false;
    if (svg) {
      const box = el.getBoundingClientRect();
      const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
      const shape = [...(el.parentElement?.children ?? [])].find((c) => {
        if (c === el || !["circle", "rect", "ellipse"].includes(c.tagName)) return false;
        const r = c.getBoundingClientRect();
        return cx > r.left && cx < r.right && cy > r.top && cy < r.bottom;
      });
      const fill = shape ? parse(getComputedStyle(shape).fill) : null;
      if (fill && fill[3] > 0) { bg = over(fill, bg); marker = true; image = false; }
    }
    const alpha = fgRaw[3] * opacity(el);
    const fg = over([fgRaw[0], fgRaw[1], fgRaw[2], alpha], bg);
    // Rendered size: an SVG font size is in user units, scaled by the drawing's transform.
    const size = parseFloat(cs.fontSize) * (svg && el.getScreenCTM ? Math.abs(el.getScreenCTM()?.a ?? 1) : 1);
    const weight = Number(cs.fontWeight) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const disabled = Boolean(el.closest("button:disabled, input:disabled, select:disabled, textarea:disabled, fieldset:disabled, [aria-disabled=true]"));
    const value = Math.round(ratio(fg, bg) * 100) / 100;
    text.push({ el: describe(el), text: n.nodeValue.trim().slice(0, 50), ratio: value, need: large ? 3 : 4.5, large, size: Math.round(size * 10) / 10, overImage: image, svg, marker, disabled });
  }
  const fields = [];
  for (const el of document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), select, textarea")) {
    if (!shown(el) || el.disabled) continue;
    const cs = getComputedStyle(el);
    const width = parseFloat(cs.borderBottomWidth) || 0;
    const border = parse(cs.borderBottomColor);
    const surround = background(el.parentElement).colour;
    const fill = background(el).colour;
    const borderRatio = width > 0 && border ? ratio(over(border, fill), surround) : 0;
    const fillRatio = ratio(fill, surround);
    fields.push({ el: describe(el), label: (el.getAttribute("aria-label") || el.labels?.[0]?.textContent || "").trim().slice(0, 40), borderRatio: Math.round(borderRatio * 100) / 100, fillRatio: Math.round(fillRatio * 100) / 100 });
  }
  const ringColour = parse(getComputedStyle(document.documentElement).getPropertyValue("--focus-ring-colour").trim().replace(/^#(..)(..)(..)$/, (_, r, g, b) => `rgb(${parseInt(r, 16)}, ${parseInt(g, 16)}, ${parseInt(b, 16)})`));
  return { text, fields, ringOnPage: ringColour ? Math.round(ratio(ringColour, canvas) * 100) / 100 : null, canvas };
}

/** Elements that would still move: a computed animation or transition with a duration. */
function motionScan() {
  const moving = [];
  const secs = (v) => Math.max(...String(v).split(",").map((s) => parseFloat(s) * (s.trim().endsWith("ms") ? 0.001 : 1) || 0));
  for (const el of document.querySelectorAll("body *")) {
    for (const pseudo of [null, "::before", "::after"]) {
      const cs = getComputedStyle(el, pseudo);
      const anim = cs.animationName !== "none" && secs(cs.animationDuration) > 0;
      const trans = cs.transitionProperty !== "none" && secs(cs.transitionDuration) > 0;
      if (anim || trans) {
        const name = `${el.tagName.toLowerCase()}${typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}${pseudo ?? ""}`;
        moving.push(`${name}: ${anim ? `animation ${cs.animationName} ${cs.animationDuration}` : ""}${anim && trans ? "; " : ""}${trans ? `transition ${cs.transitionProperty} ${cs.transitionDuration}` : ""}`);
      }
    }
  }
  return [...new Set(moving)];
}

/** Tab through the page from the top and record every stop that shows no focus indicator (outline or shadow). */
async function focusWalk(page, stops = 120) {
  await page.evaluate(() => { window.scrollTo(0, 0); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); });
  const missing = [];
  let visited = 0;
  const seen = new Set();
  for (let n = 0; n < stops; n += 1) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const outline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0;
      const shadow = cs.boxShadow && cs.boxShadow !== "none";
      const key = `${el.tagName.toLowerCase()} ${(el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40)}`;
      const again = Boolean(el.cp13Visited);
      el.cp13Visited = true;
      return { key, again, ok: outline || shadow, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}` };
    });
    if (!info) continue;
    if (info.again) break;
    seen.add(info.key);
    visited += 1;
    if (!info.ok) missing.push(info.key);
  }
  return { tabStopsChecked: visited, withoutFocusIndicator: missing };
}

function summarise(walk) {
  const failing = walk.text.filter((t) => !t.disabled && t.ratio < t.need);
  const lowest = [...walk.text].filter((t) => !t.disabled).sort((a, b) => a.ratio - b.ratio)[0] ?? null;
  return {
    textElements: walk.text.length,
    disabledText: walk.text.filter((t) => t.disabled).length,
    failing: failing.length,
    failingOnSolid: failing.filter((t) => !t.overImage && !t.svg).length,
    lowest: lowest ? { el: lowest.el, text: lowest.text, ratio: lowest.ratio, need: lowest.need } : null,
    failures: failing.slice(0, 40),
    overImage: walk.text.filter((t) => t.overImage && !t.disabled).length,
    svgText: walk.text.filter((t) => t.svg).length,
    fields: walk.fields.length,
    fieldsUnder3: walk.fields.filter((f) => Math.max(f.borderRatio, f.fillRatio) < 3),
    fieldBoundaryLowest: walk.fields.length ? Math.min(...walk.fields.map((f) => Math.max(f.borderRatio, f.fillRatio))) : null,
    focusRingOnPage: walk.ringOnPage,
  };
}

/** Screens: a label and the steps that reach it from a fresh page. */
const SCREENS = [
  ["title-first-launch", async (p) => { await p.goto(BASE + "/"); await p.getByRole("button", { name: "Keep sound off" }).waitFor(); }],
  ["title", async (p) => { await p.goto(BASE + "/"); await p.getByRole("button", { name: "Keep sound off" }).click(); }],
  ["exhibition-setup", async (p) => { await p.goto(BASE + "/#exhibition"); await p.getByRole("button", { name: "Confirm XIs and start" }).waitFor({ timeout: 60_000 }); }],
  ["match-toss", async (p) => { await quickMatch(p); await decisionIdle(p); }],
  ["match-live", async (p) => { await quickMatch(p); for (let i = 0; i < 14; i += 1) await decide(p, "Next delivery"); await settle(p); }],
  ["match-complete", async (p) => { await quickMatch(p); for (let i = 0; i < 80 && (await decide(p, "Finish match")) !== "COMPLETE"; i += 1); await settle(p, 800); }],
  ["career-start", async (p) => { await p.goto(BASE + "/#career"); await p.getByRole("button", { name: /Aster Harbour/i }).waitFor({ timeout: 60_000 }); }],
  ["career-clubhouse", async (p) => { await p.goto(BASE + "/#career"); await p.getByRole("button", { name: /Aster Harbour/i }).click(); await p.getByRole("navigation", { name: "Career navigation" }).waitFor({ timeout: 60_000 }); await settle(p, 800); }],
  ...[["career-squad", "Squad"], ["career-office", "Office"], ["career-season", "Season"], ["career-settings", "Settings"]].map(([label, tab]) => [label, async (p) => {
    await p.goto(BASE + "/#career"); await p.getByRole("button", { name: /Aster Harbour/i }).click();
    const nav = p.getByRole("navigation", { name: "Career navigation" }); await nav.waitFor({ timeout: 60_000 });
    await nav.getByRole("button", { name: tab }).click(); await settle(p, 800);
  }]),
  ["scenarios", async (p) => { await p.goto(BASE + "/#scenarios"); await p.getByRole("heading", { level: 1 }).waitFor(); await settle(p, 800); }],
  ["tournaments", async (p) => { await p.goto(BASE + "/#tournaments"); await p.getByRole("heading", { level: 1 }).waitFor(); await settle(p, 800); }],
  ["rain", async (p) => { await p.goto(BASE + "/#rain"); await p.getByRole("heading", { level: 1 }).waitFor(); await settle(p, 800); }],
  ["settings-no-career", async (p) => { await p.goto(BASE + "/#settings"); await p.getByRole("heading", { level: 1, name: "Settings" }).waitFor(); }],
  ["engineering-recovery", async (p) => { await p.goto(BASE + "/engineering.html"); await p.getByRole("heading", { level: 1 }).waitFor(); }],
].filter(([label]) => !ONLY.length || ONLY.includes(label));

for (const [label, reach] of SCREENS) {
  const entry = {};
  for (const scheme of ["dark", "light"]) {
    const page = await newPage({ colorScheme: scheme }, `${label}/${scheme}`);
    try {
      await reach(page);
      await settle(page);
      if (scheme === "dark") entry.structure = await structure(page);
      const walk = await page.evaluate(contrastWalk);
      entry[scheme] = summarise(walk);
      if (scheme === "dark") entry.motionWithSystemReduce = await page.evaluate(motionScan);
      if (scheme === "dark") entry.focus = await focusWalk(page);
      console.log("ok", label, scheme, `text ${entry[scheme].textElements}, failing ${entry[scheme].failing} (on solid ${entry[scheme].failingOnSolid}), lowest ${entry[scheme].lowest?.ratio}`);
    } catch (e) {
      console.log("FAIL", label, scheme, e.message.split("\n")[0]);
      metrics.notCaptured.push({ name: `${label}/${scheme}`, error: String(e.message).split("\n")[0].slice(0, 300) });
    }
    await page.context().close();
  }
  metrics.screens[label] = entry;
}

/** The game's own motion settings, with the system not asking for reduced motion. */
const MOTION = [
  ["match-live, Highlight motion: Reduced motion", { "lcxxvi-highlight-motion": "REDUCED" }, async (p) => { await quickMatch(p); for (let i = 0; i < 10; i += 1) await decide(p, "Next delivery"); }],
  ["match-live, no setting (system no-preference)", {}, async (p) => { await quickMatch(p); for (let i = 0; i < 10; i += 1) await decide(p, "Next delivery"); }],
  ["career-clubhouse, Reduced motion", { "lcxxvi-career-motion": "reduced" }, async (p) => { await p.goto(BASE + "/#career"); await p.getByRole("button", { name: /Aster Harbour/i }).click(); await p.getByRole("navigation", { name: "Career navigation" }).waitFor({ timeout: 60_000 }); }],
  ["settings-no-career, Reduced motion", { "lcxxvi-career-motion": "reduced" }, async (p) => { await p.goto(BASE + "/#settings"); await p.getByRole("heading", { level: 1, name: "Settings" }).waitFor(); }],
].filter(() => !ONLY.length || ONLY.includes("motion"));
for (const [label, storage, reach] of MOTION) {
  const page = await newPage({ reducedMotion: "no-preference", storage }, label);
  try {
    await reach(page);
    await settle(page, 900);
    metrics.motion[label] = await page.evaluate(motionScan);
    console.log("ok motion", label, metrics.motion[label].length);
  } catch (e) {
    console.log("FAIL motion", label, e.message.split("\n")[0]);
    metrics.notCaptured.push({ name: `motion/${label}`, error: String(e.message).split("\n")[0].slice(0, 300) });
  }
  await page.context().close();
}

await browser.close();
metrics.finishedAt = new Date().toISOString();
writeFileSync(join(OUT, process.env.CP13_FILE ?? "cp13-a11y-metrics.json"), JSON.stringify(metrics, null, 2) + "\n");
console.log("wrote", join(OUT, process.env.CP13_FILE ?? "cp13-a11y-metrics.json"));
