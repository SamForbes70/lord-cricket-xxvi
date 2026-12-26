import { clamp, easeOut, lerp, mix, rgba, settle, smooth, words, type Ctx } from "./paint.js";

/**
 * The scene director. A scene is a list of timed shots; the director says which shot is on, moves its camera, cuts or
 * wipes to the next and puts the words on the picture. It knows nothing of cricket, so an auction, a press room or an
 * uninvited runner on the field needs only its own list of shots.
 *
 * Every shot is drawn on a picture 900 high with x measured from the middle, so one drawing serves a wide screen and a
 * phone. Everything comes from the time alone: any frame can be drawn by itself, which is how the still picture for
 * reduced motion and the tests work.
 */
export const HEIGHT = 900;
/** The narrowest and widest picture. Outside these the player adds a plain border instead of cropping a face. */
export const ASPECT = { min: 0.8, max: 2 } as const;
export const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';

export type Cam = readonly [x: number, y: number, zoom: number];
export type Caption = { kind: "title" | "lower" | "tag"; text: string; sub?: string; from?: number; to?: number; /** A title at the foot of the picture, clear of the faces. */ low?: boolean; /** Another club's colours and crest, when the words are about that club. */ look?: SceneLook };
export type View = {
  g: Ctx;
  /** Width of the picture in its own units, and time in the shot: milliseconds and 0 to 1. */
  w: number; t: number; u: number;
  /** Draws at a depth: 1 moves with the camera, 0 stays with the frame, more than 1 is nearer the lens. */
  layer(depth: number, draw: () => void): void;
};
export type Shot = {
  id: string; ms: number; cam?: readonly [Cam, Cam]; shake?: number; enter?: "cut" | "wipe" | "fade";
  captions?: readonly Caption[];
  /** What a person who cannot see the picture is told. */
  words: string;
  draw(v: View): void;
};
export type SceneLook = { main: string; accent: string; ink: string; crest: HTMLCanvasElement | null };
export type Scene = {
  id: string; label: string; look: SceneLook; shots: readonly Shot[];
  /** The shot and the moment in it that stand for the whole scene when movement is off. */
  still: { shot: string; at: number };
};

export const WIPE_MS = 760;
export const sceneMs = (shots: readonly Pick<Shot, "ms">[]): number => shots.reduce((sum, s) => sum + s.ms, 0);

/** Which shot is on at a time from the start, and how far into it. After the end, the last frame of the last shot. */
export function shotAt(shots: readonly Pick<Shot, "ms">[], time: number): { index: number; t: number; over: boolean } {
  let left = Math.max(0, time);
  for (let index = 0; index < shots.length; index += 1) {
    const { ms } = shots[index]!;
    if (left < ms) return { index, t: left, over: false };
    left -= ms;
  }
  return { index: shots.length - 1, t: shots[shots.length - 1]?.ms ?? 0, over: true };
}
/** When a shot starts, by its name. */
export function startOf(scene: Pick<Scene, "shots">, id: string): number {
  const i = scene.shots.findIndex((s) => s.id === id);
  return sceneMs(scene.shots.slice(0, Math.max(0, i)));
}
export const stillTime = (scene: Pick<Scene, "shots" | "still">): number => startOf(scene, scene.still.shot) + scene.still.at;

/** Where the camera is in a shot, with a little of the unsteadiness of a hand-held one. */
export function camAt(shot: Pick<Shot, "cam" | "shake" | "ms">, t: number): Cam {
  const [a, b] = shot.cam ?? [[0, 0, 1], [0, 0, 1]], k = smooth(t / shot.ms) * 0.55 + clamp(t / shot.ms) * 0.45, s = shot.shake ?? 0.6;
  return [lerp(a[0], b[0], k) + (Math.sin(t / 510) * 3 + Math.sin(t / 173) * 1.1) * s, lerp(a[1], b[1], k) + (Math.sin(t / 430 + 1) * 2.4 + Math.sin(t / 149) * 0.9) * s, lerp(a[2], b[2], k)];
}

function drawShot(g: Ctx, shot: Shot, w: number, t: number): void {
  const [x, y, zoom] = camAt(shot, t);
  g.save();
  shot.draw({
    g, w, t, u: clamp(t / shot.ms),
    layer(depth, draw) {
      const z = 1 + (zoom - 1) * depth;
      g.save();
      g.translate(0, HEIGHT / 2); g.scale(z, z); g.translate(-x * depth, -HEIGHT / 2 - y * depth);
      draw();
      g.restore();
    },
  });
  g.restore();
}

function drawCaption(g: Ctx, c: Caption, look: SceneLook, w: number, t: number, ms: number): void {
  const from = c.from ?? 250, to = c.to ?? ms - 150, on = easeOut((t - from) / 420) * (1 - smooth((t - to + 260) / 260));
  if (on <= 0.01) return;
  const narrow = w < 1000, left = -w / 2 + (narrow ? 30 : 64);
  g.save(); g.textBaseline = "alphabetic"; g.lineJoin = "round";
  if (c.kind === "title") {
    // One word at a time, each landing with a small bounce.
    const list = c.text.split(" "), size = (narrow ? 118 : 158) * (c.low ? 0.86 : 1);
    g.font = `800 ${size}px ${FONT}`; g.textAlign = "left";
    const gap = size * 0.24, wide = list.map((x) => g.measureText(x).width), total = wide.reduce((a, b) => a + b, 0) + gap * (list.length - 1), k = Math.min(1, (w - 60) / total);
    let x = -total / 2;
    g.translate(0, c.low ? 868 : 760); g.scale(k, k);
    const band = g.createLinearGradient(0, -size * 1.3, 0, size * 0.7); band.addColorStop(0, "rgba(6,10,24,0)"); band.addColorStop(0.6, `rgba(6,10,24,${0.62 * on})`); band.addColorStop(1, "rgba(6,10,24,0)");
    g.fillStyle = band; g.fillRect(-w / k, -size * 1.3, (w * 2) / k, size * 2);
    list.forEach((word, i) => {
      const u = (t - from - i * 170) / 520;
      if (u > 0) {
        const s = 0.55 + 0.45 * settle(u);
        g.save(); g.globalAlpha = clamp(u * 5) * on; g.translate(x + wide[i]! / 2, 0); g.scale(s, s); g.textAlign = "center";
        g.strokeStyle = "#0a1024"; g.lineWidth = size * 0.13; g.strokeText(word, 0, size * 0.045); 
        const fill = g.createLinearGradient(0, -size * 0.72, 0, 0); fill.addColorStop(0, "#ffffff"); fill.addColorStop(0.46, "#ffe9ad"); fill.addColorStop(0.54, "#e3ae45"); fill.addColorStop(1, "#ffdc8b");
        g.fillStyle = fill; g.fillText(word, 0, 0); g.restore();
      }
      x += wide[i]! + gap;
    });
    if (c.sub) { g.globalAlpha = on * clamp((t - from - 600) / 400); g.textAlign = "center"; g.fillStyle = "#ffffff"; words(g, c.sub, 0, size * 0.42, size * 0.31, w / k - 100, FONT, 600); }
  } else if (c.kind === "lower") {
    const size = narrow ? 50 : 54, sub = narrow ? 31 : 32, max = Math.min(w - (narrow ? 60 : 128), 940);
    g.font = `700 ${size}px ${FONT}`; const a = g.measureText(c.text).width; g.font = `500 ${sub}px ${FONT}`;
    const b = c.sub ? g.measureText(c.sub).width : 0, crest = look.crest ? 104 : 0, wide = Math.min(max, Math.max(a, b) + 56 + crest), high = c.sub ? 112 : 78, y = HEIGHT - 62 - high;
    g.beginPath(); g.rect(left - 20, y - 20, (wide + 40) * on, high + 40); g.clip();
    g.fillStyle = "rgba(7,13,28,0.93)"; g.beginPath(); g.roundRect(left, y, wide, high, 6); g.fill();
    g.fillStyle = look.main; g.fillRect(left, y, crest + 12, high); g.fillStyle = look.accent; g.fillRect(left + crest + 12, y, 6, high);
    if (look.crest) g.drawImage(look.crest, left + 13, y + high / 2 - 46, 90, 93);
    g.textAlign = "left"; g.fillStyle = "#ffffff"; words(g, c.text, left + crest + 34, y + (c.sub ? 56 : 58), size, wide - crest - 52, FONT, 700);
    if (c.sub) { g.fillStyle = "#c9d6e8"; words(g, c.sub, left + crest + 34, y + 94, sub, wide - crest - 52, FONT, 500); }
  } else {
    g.font = `700 34px ${FONT}`; const wide = g.measureText(c.text).width + 44, k = Math.min(1, (w - 60) / wide); g.translate(left, 44); g.scale(k, k); g.translate(-left, -44);
    g.globalAlpha = on; g.fillStyle = look.main; g.beginPath(); g.roundRect(left, 44, wide, 54, 6); g.fill(); g.fillStyle = look.accent; g.fillRect(left, 44, 8, 54);
    g.fillStyle = look.ink; g.textAlign = "left"; g.fillText(c.text, left + 26, 83);
  }
  g.restore();
}

/** The club's crest on a diagonal sweep of its colours, hiding a cut. `u` runs 0 to 1 and covers all at one half. */
export function drawWipe(g: Ctx, look: SceneLook, w: number, u: number): void {
  if (u <= 0 || u >= 1) return;
  const span = w + 900, x = lerp(-w / 2 - span - 200, w / 2 + 700, u);
  g.save();
  for (const [colour, off, wide] of [[look.accent, 0, span + 120], [mix(look.main, "#050a18", 0.25), 60, span], [look.main, 150, span - 180]] as const) { g.fillStyle = colour; g.beginPath(); g.moveTo(x + off + 220, 0); g.lineTo(x + off + wide + 220, 0); g.lineTo(x + off + wide - 220, HEIGHT); g.lineTo(x + off - 220, HEIGHT); g.fill(); }
  if (look.crest) { const s = 330 * (0.85 + 0.15 * Math.sin(Math.PI * u)); g.drawImage(look.crest, x + span / 2 - s / 2 + 40, HEIGHT / 2 - s * 0.51, s, s * 1.03); }
  g.restore();
}

/** Draws the whole picture at a time. The caller has set the scale so that the picture is `w` by 900 with x from the middle. */
export function drawScene(g: Ctx, scene: Scene, w: number, time: number, still = false): void {
  const { index, t } = shotAt(scene.shots, time), shot = scene.shots[index]!, next = scene.shots[index + 1];
  g.fillStyle = "#070d1c"; g.fillRect(-w / 2 - 2, -2, w + 4, HEIGHT + 4);
  drawShot(g, shot, w, t);
  // A figure is many overlapping shapes, so two shots cannot be mixed: a fade comes up from dark instead.
  if (!still && shot.enter === "fade" && t < 420) { g.fillStyle = rgba("#070d1c", 1 - smooth(t / 420)); g.fillRect(-w / 2, 0, w, HEIGHT); }
  // A soft darkening of the corners, as a lens has.
  const v = g.createRadialGradient(0, HEIGHT * 0.46, HEIGHT * 0.5, 0, HEIGHT * 0.46, Math.max(w, HEIGHT) * 0.72);
  v.addColorStop(0, rgba("#040818", 0)); v.addColorStop(1, rgba("#040818", 0.5));
  g.fillStyle = v; g.fillRect(-w / 2, 0, w, HEIGHT);
  for (const c of shot.captions ?? []) drawCaption(g, c, c.look ?? scene.look, w, still ? shot.ms * 0.5 + 900 : t, still ? shot.ms * 4 : shot.ms);
  if (still) return;
  if (next?.enter === "wipe" && shot.ms - t < WIPE_MS / 2) drawWipe(g, scene.look, w, 0.5 - (shot.ms - t) / WIPE_MS);
  if (shot.enter === "wipe" && t < WIPE_MS / 2) drawWipe(g, scene.look, w, 0.5 + t / WIPE_MS);
}
