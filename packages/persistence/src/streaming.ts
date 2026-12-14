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
// Stage 7A.0: the tables are marked pure, so the bundler can leave this module out of a chunk that does not use it (the
// three-tier career worker keeps it in its export and import chunk).
const HEX = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));

// SHA-256 round constants (FIPS 180-4, section 4.2.2).
const K = /* @__PURE__ */ new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
  0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
  0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
  0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/** Incremental SHA-256 (WebCrypto has no incremental digest); the hex form matches `sha256Bytes`. */
export type IncrementalSha256 = { update(bytes: Uint8Array): void; hex(): string };

/** A plain FIPS 180-4 SHA-256 that takes its input in pieces (checked against WebCrypto in the unit tests). */
export function createIncrementalSha256(): IncrementalSha256 {
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const block = new Uint8Array(64);
  let blockLength = 0;
  let totalBytes = 0;
  let finished = false;
  const compress = (data: Uint8Array, offset: number) => {
    for (let i = 0; i < 16; i += 1) {
      const j = offset + i * 4;
      w[i] = ((data[j]! << 24) | (data[j + 1]! << 16) | (data[j + 2]! << 8) | data[j + 3]!) >>> 0;
    }
    for (let i = 16; i < 64; i += 1) {
      const a = w[i - 15]!;
      const b = w[i - 2]!;
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }
    let a = h[0]!, b = h[1]!, c = h[2]!, d = h[3]!, e = h[4]!, f = h[5]!, g = h[6]!, k = h[7]!;
    for (let i = 0; i < 64; i += 1) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (k + S1 + ch + K[i]! + w[i]!) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      k = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0]! + a) >>> 0;
    h[1] = (h[1]! + b) >>> 0;
    h[2] = (h[2]! + c) >>> 0;
    h[3] = (h[3]! + d) >>> 0;
    h[4] = (h[4]! + e) >>> 0;
    h[5] = (h[5]! + f) >>> 0;
    h[6] = (h[6]! + g) >>> 0;
    h[7] = (h[7]! + k) >>> 0;
  };
  const update = (bytes: Uint8Array) => {
    if (finished) throw new Error("SHA256_ALREADY_FINISHED");
    totalBytes += bytes.byteLength;
    let offset = 0;
    if (blockLength > 0) {
      const take = Math.min(64 - blockLength, bytes.byteLength);
      block.set(bytes.subarray(0, take), blockLength);
      blockLength += take;
      offset = take;
      if (blockLength < 64) return;
      compress(block, 0);
      blockLength = 0;
    }
    for (; offset + 64 <= bytes.byteLength; offset += 64) compress(bytes, offset);
    if (offset < bytes.byteLength) {
      block.set(bytes.subarray(offset), 0);
      blockLength = bytes.byteLength - offset;
    }
  };
  return {
    update,
    hex() {
      const bitLength = totalBytes * 8;
      const padLength = blockLength < 56 ? 56 - blockLength : 120 - blockLength;
      const tail = new Uint8Array(padLength + 8);
      tail[0] = 0x80;
      const view = new DataView(tail.buffer);
      view.setUint32(padLength, Math.floor(bitLength / 0x100000000));
      view.setUint32(padLength + 4, bitLength >>> 0);
      update(tail);
      finished = true;
      let out = "";
      for (const word of h) out += HEX[word >>> 24]! + HEX[(word >>> 16) & 255]! + HEX[(word >>> 8) & 255]! + HEX[word & 255]!;
      return out;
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
  yield* gunzipStreamChunks(new Blob([compressed as Uint8Array<ArrayBuffer>]).stream(), maxBytes);
}

/** `gunzipChunks` of a stream of compressed bytes (stage 5F: an import reads them from the file, not from a copy). */
export async function* gunzipStreamChunks(compressed: ReadableStream<Uint8Array>, maxBytes: number): AsyncGenerator<Uint8Array> {
  const reader = compressed.pipeThrough(new DecompressionStream("gzip") as unknown as TransformStream<Uint8Array, Uint8Array>).getReader();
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
