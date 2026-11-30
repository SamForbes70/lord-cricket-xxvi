/**
 * The match worker's request queue (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md).
 *
 * The worker answers one request at a time, in order. Before this module it chained each request onto the last with
 * `queue = queue.then(handler)`. When the handler failed and its own error path failed too (for example a storage read
 * inside the error reply), the chained promise rejected, and every later `.then` on it was skipped: the worker never
 * answered again, while its lease timer kept the match locked to this tab. The page waited for a reply that could not
 * come, with every match control disabled and nothing on screen to say why.
 *
 * Here every request is settled: the full reply if it can be built, a plain error reply if not, and a last-resort reply
 * built from nothing but the request id if even that fails. The queue itself never rejects.
 *
 * Every reply also carries the request's own id. A computer command the engine could not even read was answered with
 * the id "invalid", which the page ignores, so the page waited for good: the alpha build's frozen "Applying…" after the
 * computer captain's second bowling-plan change in an over.
 *
 * Pure: no worker globals, so the unit tests run this exact code.
 */
export interface RequestQueuePort<Reply> {
  /** Builds the reply for one request. May throw. */
  handle(raw: unknown): Promise<Reply>;
  /** The reply when `handle` threw: an error on the current match state. May throw too. */
  failed(raw: unknown, error: unknown): Promise<Reply>;
  /** The last resort when `failed` threw as well: built from the request id alone, so it cannot fail. */
  lastResort(raw: unknown, error: unknown): Reply;
  /** Sends a reply to the page. A reply that cannot be sent (for example, it cannot be copied) is replaced by the last resort. */
  post(reply: Reply): void;
  /** Runs around each request, whatever its outcome. */
  started?(): void;
  finished?(): void;
}

export interface RequestQueue {
  /** Queues one request. The returned promise settles once its reply has been posted; it never rejects. */
  push(raw: unknown): Promise<void>;
}

export function createRequestQueue<Reply extends { requestId: string }>(port: RequestQueuePort<Reply>): RequestQueue {
  let tail: Promise<void> = Promise.resolve();
  async function run(raw: unknown): Promise<void> {
    port.started?.();
    try {
      let reply: Reply;
      try {
        reply = await port.handle(raw);
      } catch (error) {
        try {
          reply = await port.failed(raw, error);
        } catch (second) {
          reply = port.lastResort(raw, second);
        }
      }
      const id = requestIdOf(raw);
      if (id !== "invalid" && reply.requestId !== id) reply = { ...reply, requestId: id };
      try {
        port.post(reply);
      } catch (error) {
        port.post(port.lastResort(raw, error));
      }
    } catch {
      /* posting the last resort failed: nothing more can be sent, but the queue must carry on */
    } finally {
      port.finished?.();
    }
  }
  return {
    push(raw) {
      const next = tail.then(() => run(raw)).catch(() => undefined);
      tail = next;
      return next;
    },
  };
}

/** The request id of a raw request, or "invalid" when it has none. */
export function requestIdOf(raw: unknown): string {
  return raw && typeof raw === "object" && "requestId" in raw ? String((raw as Record<string, unknown>).requestId) : "invalid";
}
