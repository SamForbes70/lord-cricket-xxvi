/**
 * The match controllers' memory of the requests they have handled, so a repeated request id is never applied twice.
 *
 * It keeps the content of every handled request, so an id reused with different content is still refused however long
 * ago it was used, but the full response of the latest request only. The controllers used to keep a copy of every
 * response, and every response carries the whole match view, which grows with the match: a five-day match played over
 * by over left about 450 MB of old responses in the match worker by its end, growing with the square of its length
 * (docs/pavilion/RED_BALL_FINISH_OVER_FIREFOX.md). An identical repeat of an earlier request is answered with the
 * current state, as the worker already answers a command it finds in the saved command log.
 */
export type DedupeLookup<R> =
  | { kind: "new" }
  | { kind: "conflict" }
  | { kind: "latest"; response: R }
  | { kind: "earlier" };

export function createRequestDedupe<R>() {
  const requests = new Map<string, string>();
  let latest: { id: string; response: R } | null = null;
  return {
    /** What to do with a request: handle it, refuse it, replay the latest response, or answer with the current state. */
    lookup(id: string, request: string): DedupeLookup<R> {
      const prior = requests.get(id);
      if (prior === undefined) return { kind: "new" };
      if (prior !== request) return { kind: "conflict" };
      if (latest?.id === id) return { kind: "latest", response: structuredClone(latest.response) };
      return { kind: "earlier" };
    },
    remember(id: string, request: string, response: R): void {
      requests.set(id, request);
      latest = { id, response: structuredClone(response) };
    },
    clear(): void {
      requests.clear();
      latest = null;
    },
    /** For tests: how many full responses are held. */
    heldResponses(): number {
      return latest ? 1 : 0;
    },
  };
}
