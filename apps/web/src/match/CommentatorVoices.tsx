/**
 * Dot and Barney out loud. It draws nothing: it listens to the same exchanges the screen shows and plays their recordings
 * one after another. One exchange at a time: a wicket or a six cuts in, a joke waits its turn or is let go.
 */
import { useEffect, useRef } from "react";
import type { CricketAudioManager } from "./audio-manager.js";
import type { ColourExchange } from "./lively-talk.js";
import { exchangeToShow } from "./GroundTalk.js";
import { heardAloud, useLively, type TalkSource } from "./use-lively.js";
import { clipsFor } from "./voice-clips.js";

/** The breath between two people talking, and between hearing the ball and talking about it. */
const BREATH_SEC = 0.22;
/** A line that is not ready this long after its moment is left to be read. */
const TOO_LATE_MS = 4000;

interface Playing {
  /** The last entry of the match when it was asked for: once there is a later one, a line not yet ready is too late. */
  asOf: number;
  /** Its recordings are at hand and it has its place in time. */
  ready: boolean;
  stop: () => void;
}

export function CommentatorVoices({ manager, quiet, delayMs, level, ...source }: TalkSource & {
  manager: CricketAudioManager;
  /** Several balls are being played at once: say nothing until they are done. */
  quiet: boolean;
  /** How long the picture takes to show the ball. */
  delayMs: number;
  /** 0 when muted. */
  level: number;
}) {
  const silent = level <= 0;
  const talk = useLively(true, source);
  const exchange = talk && exchangeToShow(source.entries, talk.exchanges);
  const playing = useRef<Playing | null>(null);
  const heard = useRef<{ match: string; sequence: number } | null>(null);
  const volume = useRef<GainNode | null>(null);

  useEffect(() => {
    manager.voicesOn = true;
    const hush = () => { if (document.visibilityState === "hidden") playing.current?.stop(); };
    document.addEventListener("visibilitychange", hush);
    return () => {
      manager.voicesOn = false;
      document.removeEventListener("visibilitychange", hush);
      playing.current?.stop();
    };
  }, [manager]);
  useEffect(() => {
    if (level <= 0) playing.current?.stop();
    else if (volume.current) volume.current.gain.value = level;
  }, [level]);

  useEffect(() => {
    if (!talk) return;
    const last = source.entries.at(-1)?.sequence ?? 0;
    if (heard.current?.match !== source.matchKey) {
      playing.current?.stop();
      // A match picked up part way through starts from now. A new one starts with the welcome.
      heard.current = { match: source.matchKey, sequence: source.entries.some((entry) => entry.eventType === "DELIVERY_RECORDED") ? last : -1 };
    }
    // Still being fetched when the next ball came: it is not spoken over it.
    if (playing.current && !playing.current.ready && playing.current.asOf !== last) playing.current.stop();
    // With the sound off nothing is fetched; switched on, it starts with the remark on the screen.
    if (quiet || silent || !exchange || exchange.sequence <= heard.current.sequence) return;
    heard.current.sequence = exchange.sequence;
    if (playing.current) {
      if (exchange.weight !== "MOMENT") return;
      playing.current.stop();
    }
    playing.current = say(exchange, last, () => heardAloud(source, exchange));
  }, [talk, exchange, quiet, silent, source.entries, source.matchKey]);

  function say(what: ColourExchange, asOf: number, begun: () => void): Playing {
    const sources: AudioBufferSourceNode[] = [];
    let stopped = false;
    const me: Playing = {
      asOf,
      ready: false,
      stop: () => {
        stopped = true;
        clearTimeout(late);
        for (const node of sources) try { node.stop(); } catch { /* it had not started */ }
        if (playing.current === me) playing.current = null;
        mark(null);
      },
    };
    const asked = performance.now(), late = setTimeout(() => me.stop(), delayMs + TOO_LATE_MS);
    void (async () => {
      const clips = await clipsFor(what.speeches);
      const output = clips && !stopped ? manager.voiceOutput() : null;
      if (!clips || !output || output.level <= 0) return me.stop();
      const ctx = output.ctx as unknown as AudioContext;
      const buffers = await Promise.all(clips.map((clip) => ctx.decodeAudioData(clip)));
      if (stopped) return;
      clearTimeout(late);
      me.ready = true;
      const gain = (volume.current = ctx.createGain());
      gain.gain.value = output.level;
      gain.connect(output.input as AudioNode);
      let at = ctx.currentTime + Math.max(0, delayMs - (performance.now() - asked)) / 1000;
      const begins = at;
      for (const buffer of buffers) {
        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.connect(gain);
        node.start(at);
        at += buffer.duration + BREATH_SEC;
        sources.push(node);
      }
      mark(what.sequence);
      begun();
      setTimeout(() => { if (!stopped) manager.holdCrowd(at - begins); }, (begins - ctx.currentTime) * 1000);
      sources.at(-1)!.onended = me.stop;
    })().catch((error: unknown) => {
      // The words are on the screen; the match carries on without the sound of them.
      console.error("The commentators could not be heard", error);
      me.stop();
    });
    return me;
  }
  return null;
}

/** For the browser tests: which exchange is being spoken. */
function mark(sequence: number | null): void {
  if (sequence === null) delete document.documentElement.dataset.speaking;
  else document.documentElement.dataset.speaking = String(sequence);
}
