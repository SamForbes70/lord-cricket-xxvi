// P1 item 1: measures the 2D match canvas in Chromium (docs/design/MATCH_CANVAS_2D.md). Per ball: the time from the
// worker reply to the first animation frame (the canvas's own record, data-latency-ms, and data-latency-painted-ms, the
// time to the next animation-frame callback, an upper bound on the time to the screen) and frame timing (the canvas's
// own record from its requestAnimationFrame timestamps, and an independent page-wide requestAnimationFrame probe).
// Needs a built app served (node scripts/ui-preview-server.mjs --port=<port>).
// Usage: node scripts/measure-match-canvas.mjs <outdir> <baseUrl> <balls> <cpuThrottle> <viewportWidth> <tag>
import { chromium } from 'playwright';
const [OUT = '.', BASE = 'http://127.0.0.1:4180', NSTR, THROTTLE, WIDTH, TAG] = process.argv.slice(2);
const N = Number(NSTR || 30), throttle = Number(THROTTLE || 1), width = Number(WIDTH || 1366), tag = TAG || 'run';
await (async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  if (throttle > 1) { const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle }); }
  await page.goto(BASE + '/#exhibition');
  await page.getByRole('button', { name: 'Confirm XIs and start' }).click({ timeout: 60000 });
  await page.getByRole('button', { name: 'Call heads' }).click({ timeout: 30000 });
  await page.locator('#decision[data-phase="AWAITING_INNINGS"]').waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Bat first' }).click();
  const decision = page.locator('#decision');
  const ready = async () => {
    await page.locator('#decision[aria-busy="false"]').waitFor({ timeout: 60000 });
    for (let n = 0; n < 20; n++) {
      if (await decision.getByRole('button', { name: 'Next delivery', exact: true }).isEnabled().catch(() => false)) return;
      await decision.locator('button:not([disabled])').first().click();
      await page.locator('#decision[aria-busy="false"]').waitFor({ timeout: 60000 });
    }
  };
  await ready();
  const surface = page.getByTestId('match-canvas-surface');
  await surface.scrollIntoViewIfNeeded();
  await page.getByTestId('match-canvas').screenshot({ path: `${OUT}/${tag}-idle.png` });
  const shotKinds = new Set();
  const samples = [];
  for (let b = 0; b < N; b++) {
    await ready();
    const before = (await surface.getAttribute('data-anim-sequence')) ?? 'none';
    await page.evaluate(() => {
      const probe = { frames: [], clickAt: globalThis.performance.now(), stop: false };
      globalThis.__probe = probe;
      const loop = (t) => { probe.frames.push(t); if (!probe.stop) globalThis.requestAnimationFrame(loop); };
      globalThis.requestAnimationFrame(loop);
    });
    await decision.getByRole('button', { name: 'Next delivery', exact: true }).click();
    await page.waitForFunction((prev) => (globalThis.document.querySelector('[data-testid="match-canvas-surface"]').dataset.animSequence ?? 'none') !== prev, before, { timeout: 60000 });
    const seq = await surface.getAttribute('data-anim-sequence');
    if (b === 1) { await page.waitForTimeout(260); await page.getByTestId('match-canvas').screenshot({ path: `${OUT}/${tag}-mid-delivery.png` }); }
    if (b === 2) { await page.waitForTimeout(800); await page.getByTestId('match-canvas').screenshot({ path: `${OUT}/${tag}-mid-shot.png` }); }
    await page.waitForFunction((s) => { const c = globalThis.document.querySelector('[data-testid="match-canvas-surface"]'); return c.dataset.animState === 'static' || (c.dataset.animState === 'done' && c.dataset.doneSequence === s) || c.dataset.animSequence !== s; }, seq, { timeout: 60000 });
    const d = await surface.evaluate(c => ({ ...c.dataset }));
    const probe = await page.evaluate(() => { globalThis.__probe.stop = true; return globalThis.__probe; });
    const text = await page.getByTestId('match-canvas-text').textContent();
    const word = text.includes('Wicket') ? 'wicket' : text.includes('Six runs') ? 'six' : text.includes('Four runs') ? 'four' : null;
    if (word && !shotKinds.has(word) && d.doneSequence === seq) { shotKinds.add(word); await page.getByTestId('match-canvas').screenshot({ path: `${OUT}/${tag}-end-${word}.png` }); }
    samples.push({ seq: Number(seq), state: d.animState, latencyMs: d.latencySequence === seq ? Number(d.latencyMs) : null, latencyEventMs: d.latencySequence === seq ? Number(d.latencyEventMs) : null, latencyPaintedMs: d.latencySequence === seq && d.latencyPaintedMs ? Number(d.latencyPaintedMs) : null,
      fps: d.doneSequence === seq ? Number(d.fps) : null, frames: d.doneSequence === seq ? Number(d.frames) : null, maxGapMs: d.doneSequence === seq ? Number(d.maxFrameGapMs) : null, p95GapMs: d.doneSequence === seq ? Number(d.p95FrameGapMs) : null, maxDrawMs: d.doneSequence === seq ? Number(d.maxDrawMs) : null,
      probeFrames: probe.frames.length, probeMaxGapMs: probe.frames.slice(1).reduce((m, t, i) => Math.max(m, t - probe.frames[i]), 0), text });
  }
  const done = samples.filter(s => s.fps !== null), lat = samples.filter(s => s.latencyMs !== null).map(s => s.latencyMs).sort((a, b) => a - b);
  const q = (arr, p) => arr.length ? arr[Math.min(arr.length - 1, Math.ceil(arr.length * p) - 1)] : null;
  const pl = samples.filter(s => s.latencyPaintedMs !== null).map(s => s.latencyPaintedMs).sort((a, b) => a - b);
  const fpsList = done.map(s => s.fps).sort((a, b) => a - b);
  const summary = { tag, throttle, width, balls: samples.length, animated: done.length,
    latencyMs: { n: lat.length, min: lat[0], median: q(lat, 0.5), p95: q(lat, 0.95), max: lat.at(-1), over150: lat.filter(x => x > 150).length },
    latencyPaintedMs: { n: pl.length, min: pl[0], median: q(pl, 0.5), p95: q(pl, 0.95), max: pl.at(-1), over150: pl.filter(x => x > 150).length },
    fps: { min: fpsList[0], median: q(fpsList, 0.5), max: fpsList.at(-1) },
    maxFrameGapMs: Math.max(...done.map(s => s.maxGapMs)), p95FrameGapMsWorst: Math.max(...done.map(s => s.p95GapMs)),
    maxDrawMsWorst: Math.max(...done.map(s => s.maxDrawMs)), probeMaxGapMsWorst: Math.max(...samples.map(s => s.probeMaxGapMs)), consoleErrors: errors };
  console.log(JSON.stringify({ summary, samples }, null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
