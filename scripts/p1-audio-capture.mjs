/* global document, window, AudioNode, AudioContext, requestAnimationFrame */
/**
 * P1 item 4 (match audio) capture. Sound cannot be heard in a headless browser, so this records what can be measured:
 * an exhibition T20 with sound on, played ball by ball, with the audio panel's record of every ball's sound
 * (`data-last-sound`) and the crowd bed (`data-ambience`), the peak of the mixed signal reaching the speakers (an
 * AnalyserNode tapped onto the audio context's destination by an init script; the game itself is unchanged), and
 * screenshots of the audio panel with the mixer open, sound on and muted. It changes nothing outside the browser
 * profile it creates and needs a served build:
 *
 *   npm run build
 *   node scripts/ui-preview-server.mjs --port=4205 &
 *   P1_AUDIO_BASE=http://127.0.0.1:4205 P1_AUDIO_OUT=/tmp/p1-audio node scripts/p1-audio-capture.mjs
 *
 * Set P1_AUDIO_BROWSER=firefox to use Firefox, P1_AUDIO_BALLS to change the number of balls (default 90).
 */
import { chromium, firefox } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.P1_AUDIO_BASE ?? "http://127.0.0.1:4205";
const OUT = process.env.P1_AUDIO_OUT ?? "p1-audio-out";
const BALLS = Number(process.env.P1_AUDIO_BALLS ?? "90");
const browserName = process.env.P1_AUDIO_BROWSER === "firefox" ? "firefox" : "chromium";
mkdirSync(OUT, { recursive: true });
const metrics = {
  base: BASE,
  browser: browserName,
  startedAt: new Date().toISOString(),
  balls: [],
  ambience: [],
  soundCounts: {},
  statusCounts: {},
  peaks: {},
  pageErrors: [],
  consoleErrors: [],
};

const browser = await (browserName === "firefox" ? firefox : chromium).launch({ headless: true });

/** Taps every connection to an AudioContext's destination into one analyser per context and keeps the running peak. */
function tapDestination() {
  const seen = new WeakMap();
  window.__p1Peak = { max: 0, samples: 0, contexts: 0 };
  const original = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function connect(target, ...rest) {
    const result = original.call(this, target, ...rest);
    try {
      const ctx = this.context;
      if (ctx && target === ctx.destination && ctx instanceof AudioContext) {
        let analyser = seen.get(ctx);
        if (!analyser) {
          analyser = ctx.createAnalyser();
          analyser.fftSize = 2048;
          seen.set(ctx, analyser);
          window.__p1Peak.contexts += 1;
          const buf = new Float32Array(analyser.fftSize);
          const poll = () => {
            analyser.getFloatTimeDomainData(buf);
            for (let i = 0; i < buf.length; i += 1) {
              const v = Math.abs(buf[i]);
              if (v > window.__p1Peak.max) window.__p1Peak.max = v;
            }
            window.__p1Peak.samples += 1;
            requestAnimationFrame(poll);
          };
          requestAnimationFrame(poll);
        }
        original.call(this, analyser);
      }
    } catch {
      /* Measurement only. */
    }
    return result;
  };
}

function watch(page) {
  page.on("pageerror", (e) => metrics.pageErrors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") metrics.consoleErrors.push(m.text().slice(0, 300)); });
}

try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await context.addInitScript(tapDestination);
  const page = await context.newPage();
  watch(page);
  const decision = page.locator("#decision");
  const panel = page.getByTestId("match-audio-panel");
  const idle = () => page.waitForFunction(() => document.querySelector("#decision")?.getAttribute("aria-busy") === "false", null, { timeout: 60_000 });
  await page.goto(`${BASE}/#exhibition`);
  await page.getByRole("button", { name: "Confirm XIs and start" }).waitFor();
  metrics.beforeSound = { ambience: await panel.getAttribute("data-ambience"), pill: await page.getByTestId("audio-status-pill").textContent() };
  await page.getByRole("button", { name: "Sound: Muted" }).click();
  await page.getByRole("button", { name: "Confirm XIs and start" }).click();
  await page.getByRole("button", { name: "Call heads" }).click();
  await idle();
  await page.getByRole("button", { name: "Bat first" }).click();
  for (let guard = 0; guard < 8; guard++) {
    await idle();
    if ((await decision.getAttribute("data-phase")) === "READY") break;
    await decision.locator("button[data-candidate]:not([disabled])").first().click();
  }
  let peakAt = 0;
  for (let ball = 0; ball < BALLS; ball++) {
    const phase = await decision.getAttribute("data-phase");
    if (phase === "COMPLETE") break;
    if (phase === "AWAITING_BATTER" || phase === "AWAITING_BOWLER") {
      await decision.locator("button[data-candidate]:not([disabled])").first().click();
      await idle();
      ball -= 1;
      continue;
    }
    await page.evaluate(() => { window.__p1Peak.max = 0; });
    await page.getByRole("button", { name: "Next delivery", exact: true }).click();
    await idle();
    // Let the longest cue (about 2.6 s) finish before reading the peak.
    await page.waitForTimeout(900);
    const sound = await panel.getAttribute("data-last-sound");
    const ambience = await panel.getAttribute("data-ambience");
    const caption = (await page.getByTestId("audio-caption-banner").textContent())?.replace("Audio caption:", "").trim();
    const peak = await page.evaluate(() => window.__p1Peak.max);
    metrics.balls.push({ ball: ball + 1, sound, ambience, caption, peak: Math.round(peak * 10_000) / 10_000 });
    const [kind, variant, status] = (sound ?? "::").split(":");
    metrics.soundCounts[`${kind}:${variant}`] = (metrics.soundCounts[`${kind}:${variant}`] ?? 0) + 1;
    metrics.statusCounts[status] = (metrics.statusCounts[status] ?? 0) + 1;
    const key = `${kind}:${variant}`;
    metrics.peaks[key] = Math.max(metrics.peaks[key] ?? 0, Math.round(peak * 10_000) / 10_000);
    peakAt = Math.max(peakAt, peak);
    if (!metrics.ambience.length || metrics.ambience[metrics.ambience.length - 1].value !== ambience) metrics.ambience.push({ ball: ball + 1, value: ambience });
  }
  metrics.maxPeak = Math.round(peakAt * 10_000) / 10_000;
  metrics.tap = await page.evaluate(() => window.__p1Peak);
  await page.getByRole("button", { name: "Audio mixer & provenance" }).click();
  await page.getByTestId("audio-ambience-status").waitFor();
  metrics.mixerOpen = { ambienceText: await page.getByTestId("audio-ambience-status").textContent(), pill: await page.getByTestId("audio-status-pill").textContent() };
  await panel.screenshot({ path: join(OUT, `01-audio-panel-sound-on_${browserName}.png`) });
  await page.getByLabel("Crowd ambience").uncheck();
  await page.waitForTimeout(200);
  metrics.bedSwitchedOff = { ambience: await panel.getAttribute("data-ambience"), text: await page.getByTestId("audio-ambience-status").textContent() };
  await page.getByLabel("Crowd ambience").check();
  await page.getByLabel("Mute all audio").check();
  await page.waitForTimeout(200);
  metrics.muted = { ambience: await panel.getAttribute("data-ambience"), text: await page.getByTestId("audio-ambience-status").textContent(), pill: await page.getByTestId("audio-status-pill").textContent() };
  await panel.screenshot({ path: join(OUT, `02-audio-panel-muted_${browserName}.png`) });
  await page.getByLabel("Mute all audio").uncheck();
  await context.close();

  const narrow = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const small = await narrow.newPage();
  watch(small);
  await small.goto(`${BASE}/#exhibition`);
  await small.getByRole("button", { name: "Confirm XIs and start" }).waitFor();
  await small.getByRole("button", { name: "Audio mixer & provenance" }).click();
  await small.getByTestId("audio-mixer-drawer").waitFor();
  metrics.narrow = { overflowX: await small.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) };
  await small.getByTestId("match-audio-panel").screenshot({ path: join(OUT, `03-audio-panel-mixer_390x844_${browserName}.png`) });
  await narrow.close();
} finally {
  metrics.finishedAt = new Date().toISOString();
  writeFileSync(join(OUT, `p1-audio-metrics_${browserName}.json`), JSON.stringify(metrics, null, 2));
  await browser.close();
}
console.log(JSON.stringify({ balls: metrics.balls.length, soundCounts: metrics.soundCounts, statusCounts: metrics.statusCounts, maxPeak: metrics.maxPeak, ambience: metrics.ambience, errors: metrics.pageErrors.length + metrics.consoleErrors.length }, null, 1));
