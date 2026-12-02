/**
 * P1 item 1: timing evidence for the 2D match canvas. The match screen notes when each worker reply arrives
 * (`noteWorkerReply`, called first thing in the worker's message handler); the canvas takes that time when it draws the
 * first frame of a new ball's animation. Display only, kept in this page's memory and never saved.
 */

type Reply = { readonly handlerAt: number; readonly eventAt: number | null };

let lastReply: Reply | null = null;

/** Called at the start of the match worker's message handler. `eventTimeStamp` is the message event's own timestamp. */
export function noteWorkerReply(handlerAt: number, eventTimeStamp?: number): void {
  lastReply = {
    handlerAt,
    eventAt: typeof eventTimeStamp === "number" && Number.isFinite(eventTimeStamp) && eventTimeStamp > 0 ? eventTimeStamp : null,
  };
}

/**
 * The latency from the latest worker reply to `frameAt`, and forgets that reply, so one reply is counted once. Null
 * when no reply has arrived since the last call (an animation that a reply did not start, such as a replay on load).
 */
export function takeReplyLatency(frameAt: number): { fromHandlerMs: number; fromEventMs: number | null } | null {
  const reply = lastReply;
  lastReply = null;
  if (!reply || frameAt < reply.handlerAt) return null;
  return {
    fromHandlerMs: Math.round((frameAt - reply.handlerAt) * 10) / 10,
    fromEventMs: reply.eventAt === null ? null : Math.round((frameAt - reply.eventAt) * 10) / 10,
  };
}
