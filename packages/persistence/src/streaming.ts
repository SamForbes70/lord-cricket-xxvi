/**
 * Streaming helpers for career export and import (docs/decisions/ADR-044-STREAMING-CAREER-EXPORT.md).
 *
 * A long career's match archives are far larger raw than stored (228.7 MB raw against 49.7 MB stored after 15 seasons in
 * the Stage 16 soak), so export and import must never hold every archive, or the whole match-event text, at once. These
 * helpers let the writer append one archive at a time to a gzip stream and an incremental SHA-256, and let the reader
 * decompress the match-event payload chunk by chunk and hand on one NDJSON line at a time.
 *
 * Deflate output does not depend on how the input is split into writes when nothing is flushed, so a stream fed one
 * archive at a time produces the same bytes as `gzipBytes` of the joined text (proved by
 * tests/unit/streaming-career-export.test.ts).
 */
import { sha256 } from "@noble/hashes/sha2";

const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));

function hex(bytes: Uint8Array): string {
  let out = "";
  for (const b of bytes) out += HEX[b]!;
  return out;
}

/** Incremental SHA-256 (WebCrypto has no incremental digest); the hex form matches `sha256Bytes`. */
export type IncrementalSha256 = { update(bytes: Uint8Array): void; hex(): string };

export function createIncrementalSha256(): IncrementalSha256 {
  const hash = sha256.create();
  return {
    update(bytes) {
      hash.update(bytes);
    },
    hex() {
      return hex(hash.digest());
    },
  };
}

/** A gzip stream written one chunk at a time; its output is kept as the chunks the platform produced. */
export type GzipCollector = {
  write(bytes: Uint8Array): Promise<void>;
  /** Ends the stream and returns the compressed bytes as parts, with their total length. */
  close(): Promise<{ parts: Uint8Array[]; byteLength: number }>;
  /** Abandons the stream (a failed or cancelled export); never throws. */
  abort(reason?: unknown): Promise<void>;
};

export function createGzipCollector(): GzipCollector {
  const stream = new CompressionStream("gzip");
  const writer = stream.writable.getWriter();
  const parts: Uint8Array[] = [];
  let byteLength = 0;
  const reader = stream.readable.getReader();
  // Read while writing, so a full output queue never stalls the writer.
  const reading = (async () => {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      parts.push(value);
      byteLength += value.byteLength;
    }
  })();
  // A failed export abandons the stream; the rejection is reported by the write that failed, not as unhandled.
  reading.catch(() => undefined);
  let finished = false;
  return {
    async write(bytes) {
      await writer.write(bytes as Uint8Array<ArrayBuffer>);
    },
    async close() {
      finished = true;
      await writer.close();
      await reading;
      return { parts, byteLength };
    },
    async abort(reason) {
      if (finished) return;
      finished = true;
      try {
        await writer.abort(reason);
      } catch {
        /* already errored */
      }
      try {
        await reading;
      } catch {
        /* expected after abort */
      }
      parts.length = 0;
    },
  };
}

/**
 * Decompresses gzip input chunk by chunk. Throws `COMPRESSED_PAYLOAD_TOO_LARGE` once more than `maxBytes` would be
 * produced, as `gunzipBytes` does. Stopping early (a `break` or an error in the consumer) cancels the stream.
 */
export async function* gunzipChunks(compressed: Uint8Array, maxBytes: number): AsyncGenerator<Uint8Array> {
  // The Blob takes its own copy of the compressed bytes (the file is already in memory; the output is what streams).
  const reader = new Blob([compressed as Uint8Array<ArrayBuffer>])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  let total = 0;
  let completed = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        completed = true;
        return;
      }
      total += value.byteLength;
      if (total > maxBytes) throw new Error("COMPRESSED_PAYLOAD_TOO_LARGE");
      yield value;
    }
  } finally {
    if (!completed) await reader.cancel().catch(() => undefined);
  }
}

/**
 * Splits a byte stream into the non-empty lines between `\n` bytes (UTF-8 never uses that byte inside a character), as
 * `text.split("\n").filter(Boolean)` would split the decoded text. Each line is handed on as its own bytes.
 */
export async function* ndjsonLines(chunks: AsyncIterable<Uint8Array>): AsyncGenerator<Uint8Array> {
  let pending: Uint8Array[] = [];
  let pendingLength = 0;
  const take = (tail: Uint8Array): Uint8Array => {
    if (pending.length === 0) return tail;
    const line = new Uint8Array(pendingLength + tail.byteLength);
    let offset = 0;
    for (const piece of pending) {
      line.set(piece, offset);
      offset += piece.byteLength;
    }
    line.set(tail, offset);
    pending = [];
    pendingLength = 0;
    return line;
  };
  for await (const chunk of chunks) {
    let start = 0;
    for (;;) {
      const end = chunk.indexOf(0x0a, start);
      if (end < 0) break;
      const line = take(chunk.subarray(start, end));
      if (line.byteLength > 0) yield line;
      start = end + 1;
    }
    if (start < chunk.byteLength) {
      // Copy: the platform may reuse a chunk's buffer once it has been read.
      const rest = chunk.slice(start);
      pending.push(rest);
      pendingLength += rest.byteLength;
    }
  }
  const last = take(new Uint8Array(0));
  if (last.byteLength > 0) yield last;
}
