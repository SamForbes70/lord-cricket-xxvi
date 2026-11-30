import { describe, expect, test } from "vitest";
import { createRequestQueue, requestIdOf } from "../../apps/web/src/match/request-queue.js";

/**
 * The match worker's request queue (docs/pavilion/STUCK_MATCH_AND_BREAK_GLASS.md). A request whose reply cannot be
 * built must still be answered, and the requests after it must be answered too.
 */
type Reply = { requestId: string; error: string | null };
const raw = (requestId: string, kind = "OK") => ({ requestId, kind });

function harness(options: { failedThrows?: boolean; postThrowsFor?: string } = {}) {
  const posted: Reply[] = [];
  const queue = createRequestQueue<Reply>({
    async handle(request) {
      const { kind } = request as { kind: string };
      if (kind === "THROW") throw new Error("handler failed");
      await new Promise((resolve) => setTimeout(resolve, 1));
      return { requestId: requestIdOf(request), error: null };
    },
    async failed(request, error) {
      if (options.failedThrows) throw new Error("the error reply failed too");
      return { requestId: requestIdOf(request), error: error instanceof Error ? error.message : "?" };
    },
    lastResort: (request, error) => ({ requestId: requestIdOf(request), error: `last resort: ${error instanceof Error ? error.message : "?"}` }),
    post(reply) {
      if (options.postThrowsFor === reply.requestId && reply.error === null) throw new Error("DataCloneError");
      posted.push(reply);
    },
  });
  return { queue, posted };
}

describe("match worker request queue", () => {
  test("the old chained queue went silent for good once an error reply itself failed", async () => {
    // The shape match.worker.ts had: queue = queue.then(async () => { try { handle } catch { post(await errorReply()) } }).
    const posted: string[] = [];
    let queue = Promise.resolve();
    const push = (id: string, poison: boolean) => {
      queue = queue.then(async () => {
        try {
          if (poison) throw new Error("handler failed");
          posted.push(id);
        } catch {
          throw new Error("the error reply failed too");
        }
      });
      queue.catch(() => undefined);
    };
    push("ui-1", false);
    push("ui-2", true);
    push("ui-3", false);
    push("ui-4", false);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(posted).toEqual(["ui-1"]);
  });

  test("a request whose handler and error reply both fail is still answered, and so is every later request", async () => {
    const { queue, posted } = harness({ failedThrows: true });
    await Promise.all([queue.push(raw("ui-1")), queue.push(raw("ui-2", "THROW")), queue.push(raw("ui-3")), queue.push(raw("ui-4"))]);
    expect(posted.map((reply) => reply.requestId)).toEqual(["ui-1", "ui-2", "ui-3", "ui-4"]);
    expect(posted[1]!.error).toBe("last resort: the error reply failed too");
    expect(posted[2]!.error).toBeNull();
  });

  test("a failing handler gets the ordinary error reply when that can be built", async () => {
    const { queue, posted } = harness();
    await Promise.all([queue.push(raw("ui-1", "THROW")), queue.push(raw("ui-2"))]);
    expect(posted).toEqual([{ requestId: "ui-1", error: "handler failed" }, { requestId: "ui-2", error: null }]);
  });

  test("a reply that cannot be sent is replaced by the last resort, and the queue carries on", async () => {
    const { queue, posted } = harness({ postThrowsFor: "ui-1" });
    await Promise.all([queue.push(raw("ui-1")), queue.push(raw("ui-2"))]);
    expect(posted).toEqual([{ requestId: "ui-1", error: "last resort: DataCloneError" }, { requestId: "ui-2", error: null }]);
  });

  test("requests are answered in the order they arrived", async () => {
    const { queue, posted } = harness();
    await Promise.all(Array.from({ length: 10 }, (_, index) => queue.push(raw(`ui-${index + 1}`, index % 3 === 1 ? "THROW" : "OK"))));
    expect(posted.map((reply) => reply.requestId)).toEqual(Array.from({ length: 10 }, (_, index) => `ui-${index + 1}`));
  });

  test("a request with no id is answered as invalid", () => {
    expect(requestIdOf(null)).toBe("invalid");
    expect(requestIdOf({ requestId: 7 })).toBe("7");
  });
});

describe("match worker replies carry the request's own id", () => {
  test("a reply the handler labelled \"invalid\" is answered under the page's request id", async () => {
    // The alpha build: the computer captain's command failed the command schema inside AI_STEP, the controller answered
    // with the id "invalid", and the page, waiting for its own id, never settled.
    const posted: Reply[] = [];
    const queue = createRequestQueue<Reply>({
      handle: async () => ({ requestId: "invalid", error: "Invalid request. Check selections, required fields and supported settings." }),
      failed: async (request) => ({ requestId: requestIdOf(request), error: "?" }),
      lastResort: (request) => ({ requestId: requestIdOf(request), error: "?" }),
      post: (reply) => posted.push(reply),
    });
    await queue.push(raw("ui-10322"));
    expect(posted).toEqual([{ requestId: "ui-10322", error: "Invalid request. Check selections, required fields and supported settings." }]);
  });
});
