/** Capital letters and figures drawn as strokes on a 6 by 10 grid, so lettering on a crest or a shirt needs no font. */
const GLYPHS: Record<string, string> = {
  A: "M0 10L3 0L6 10M1.2 6.6H4.8", B: "M0 0V10H3.5C7 10 7 5 3.5 5H0M3.5 5C6.5 5 6.5 0 3.5 0H0", C: "M6 2C5 -.6 0 -1 0 5C0 11 5 10.6 6 8",
  D: "M0 0V10H2.5C7.2 10 7.2 0 2.5 0Z", E: "M5.6 0H0V10H5.6M0 5H4.6", F: "M5.6 0H0V10M0 5H4.6", G: "M6 2C5 -.6 0 -1 0 5C0 11 6 11 6 5.6H3.4",
  H: "M0 0V10M6 0V10M0 5H6", I: "M3 0V10", J: "M5 0V7C5 11 0 11 0 7.4", K: "M0 0V10M6 0L.4 5.8M2.2 4.2L6 10", L: "M0 0V10H5.4", M: "M0 10V0L3 5.5L6 0V10",
  N: "M0 10V0L6 10V0", O: "M3 0C-1 0 -1 10 3 10C7 10 7 0 3 0Z", P: "M0 10V0H3.5C7 0 7 5.6 3.5 5.6H0", Q: "M3 0C-1 0 -1 10 3 10C7 10 7 0 3 0ZM3.6 7L6.4 10.6",
  R: "M0 10V0H3.5C7 0 7 5.4 3.5 5.4H0M3.2 5.4L6 10", S: "M5.8 1.8C5 -.8 0 -.6 .2 2.6C.4 5.4 6 4.6 6 7.6C6 10.8 .6 10.8 0 8", T: "M0 0H6M3 0V10",
  U: "M0 0V6.6C0 11 6 11 6 6.6V0", V: "M0 0L3 10L6 0", W: "M-.4 0L1.4 10L3 3L4.6 10L6.4 0", X: "M0 0L6 10M6 0L0 10", Y: "M0 0L3 5.2L6 0M3 5.2V10", Z: "M0 0H6L0 10H6",
  0: "M3 0C-1 0 -1 10 3 10C7 10 7 0 3 0Z", 1: "M1 2L3.6 0V10", 2: "M.2 2.2C.6 -.8 6 -.8 5.8 2.8C5.6 5.4 1 7 0 10H6", 3: "M.4 0H5.8L2.8 4C7 4 7 10 2.8 10C1.4 10 .4 9.4 0 8.2",
  4: "M4.4 10V0L0 7H6", 5: "M5.6 0H.8L.4 4.4C3 3 6 4 6 6.8C6 10.8 .8 10.8 0 8.4", 6: "M5 0C1.6 1.6 0 4.4 0 7C0 11 6 11 6 7C6 3.6 1.4 3.4 .2 6", 7: "M0 0H6L2 10",
  8: "M3 4.7C-.8 4.7 -.6 0 3 0C6.6 0 6.8 4.7 3 4.7C-1.2 4.7 -1.2 10 3 10C7.2 10 7.2 4.7 3 4.7Z", 9: "M1 10C4.4 8.4 6 5.6 6 3C6 -1 0 -1 0 3C0 6.4 4.6 6.6 5.8 4",
};

const ADVANCE = 8.4;
/** One line of lettering centred on x, y, no wider than `width`; `bow` lifts its ends by that much, to follow a ribbon. `layers` paints it back to front as [colour, stroke]. */
export function Lettering(props: { text: string; x: number; y: number; width: number; height: number; bow?: number; layers: readonly (readonly [string, number])[] }) {
  const chars = [...props.text.toUpperCase()];
  let at = 0;
  const placed = chars.flatMap((ch) => {
    const x = at;
    at += ch === " " ? 4.6 : ch === "I" || ch === "1" ? ADVANCE - 1.5 : ADVANCE;
    return GLYPHS[ch] ? [{ x: ch === "I" ? x - 1 : x, d: GLYPHS[ch]! }] : [];
  });
  const natural = Math.max(1, at - (ADVANCE - 6));
  const tall = props.height / 10;
  const wide = Math.min(tall, props.width / natural);
  return (
    <g transform={`translate(${props.x - (natural * wide) / 2} ${props.y - props.height / 2}) scale(${wide} ${tall})`} fill="none" strokeLinecap="square" strokeLinejoin="round">
      {props.layers.map(([colour, w], n) => (
        <g key={n} stroke={colour} strokeWidth={w}>
          {placed.map((g, i) => {
            // Follow the ribbon: a letter's height and lean come from where it sits, not from how long the name is.
            const off = ((g.x + 3 - natural / 2) * wide) / 57, bow = props.bow ?? 0;
            return <path key={i} d={g.d} transform={`translate(${g.x} ${((-bow * off * off) / tall).toFixed(2)})${bow ? ` rotate(${(-bow * off * 2).toFixed(1)} 3 5)` : ""}`} />;
          })}
        </g>
      ))}
    </g>
  );
}

/** The name on a crest's ribbon: the whole name when short, or its most telling words. */
export function ribbonName(name: string): string {
  const words = name.replace(/[^A-Za-z0-9 ]/g, "").trim().split(/\s+/).filter((w) => w !== "W");
  // The two halves of this club are its name: the town is what can go.
  if (words.join(" ") === "Brighton Dads and Lads") return "Dads and Lads";
  const whole = words.join(" ");
  if (whole.length <= 17 || words.length < 2) return whole.slice(0, 17);
  const last = words[words.length - 1]!;
  return last.length >= 5 ? last : words.slice(0, 2).join(" ").slice(0, 14);
}
