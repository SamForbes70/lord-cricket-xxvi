/**
 * Lively commentary on the Ground screen: the newest exchange about the last ball, in the caption's own strip. It is not a
 * live region (the match announcer speaks each ball), and its place keeps one height, so the picture never changes size.
 * An exchange too long for the strip is cut to what fits; all of it is on the Commentary tab.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ColourExchange } from "./lively-talk.js";
import { useHeard, useLively, type TalkSource } from "./use-lively.js";

/** Stories and jokes are as good a ball later; anything about the play goes when the next ball is bowled. */
const KEEPS = /^(?:tale|joke|wise|banter|horrie|saga\..*|adult\..*|yarn\.(?!if\.).*)$/;

/** The newest exchange since the last ball was bowled, that ball included, or a story from the ball before it. */
export function exchangeToShow(entries: TalkSource["entries"], exchanges: ReadonlyMap<number, ColourExchange>): ColourExchange | null {
  let balls = 0;
  for (let i = entries.length - 1; i >= 0 && balls < 2; i -= 1) {
    const exchange = exchanges.get(entries[i]!.sequence);
    if (exchange) return balls === 0 || KEEPS.test(exchange.kind) ? exchange : null;
    if (entries[i]!.eventType === "DELIVERY_RECORDED") balls += 1;
  }
  return null;
}

/** What to show at each step of cutting: fewer speeches, then fewer words of the first. */
function cutTo(speeches: ColourExchange["speeches"], step: number): ColourExchange["speeches"] {
  if (step < speeches.length) return speeches.slice(0, speeches.length - step);
  const first = speeches[0]!, words = first.text.split(" ");
  const keep = Math.max(3, words.length - 2 * (step - speeches.length + 1));
  return [{ ...first, text: words.slice(0, keep).join(" ").replace(/[,.;:]$/, "") }];
}

export function GroundTalk(source: TalkSource) {
  const talk = useLively(true, source);
  const exchange = talk && exchangeToShow(source.entries, talk.exchanges);
  useHeard(source, [exchange]);
  const box = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState("");
  const key = `${exchange?.sequence ?? "none"}|${size}`;
  const [cut, setCut] = useState({ key, step: 0 });
  const step = cut.key === key ? cut.step : 0;
  useEffect(() => {
    if (!box.current || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(([entry]) => setSize(`${Math.round(entry!.contentRect.width)}x${Math.round(entry!.contentRect.height)}`));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = box.current;
    if (!exchange || !el || el.clientHeight === 0 || step >= 40) return;
    // A third line overflows by a whole line; a name's border or a descender by a pixel or two, which does no harm.
    if (el.scrollHeight - el.clientHeight > el.clientHeight / 4) setCut({ key, step: step + 1 });
  }, [exchange, key, step]);
  return (
    <div className="ground-talk" data-testid="ground-talk" ref={box}>
      {talk && exchange && (
        <p key={exchange.sequence} data-sequence={exchange.sequence} data-kind={exchange.kind} data-cut={step > 0 ? "true" : undefined}>
          {cutTo(exchange.speeches, step).map((speech, index) => (
            <span key={index} data-speaker={speech.speaker}>
              <b>{talk.speakers[speech.speaker].name}<span className="sr-only">:</span></b> {speech.text}{" "}
            </span>
          ))}
          {step > 0 && <span className="ground-talk-more"><span aria-hidden="true">… </span>More in Commentary</span>}
        </p>
      )}
      {talk && !exchange && <p className="ground-talk-idle">On air: Dot Hathersedge and Barney Trundlewick</p>}
    </div>
  );
}
