/**
 * Plan step 5, stage 5F (docs/pavilion/step5/STAGE5F_IMPORT_MEMORY.md, owner item 44): the import reads a portable file
 * in pieces. `indexZip` finds the entries of a stored zip, from bytes or from the file itself (a `Blob`), with every
 * check of `parseZip` in the same order and with the same refusal codes, and copies no entry. `gzipBytes` and
 * `gunzipBytes` now write straight into the (de)compression stream rather than through a `Blob`; their bytes and
 * their refusals are unchanged.
 */
import { describe, expect, it } from "vitest";
import { gunzipBytes, gunzipStreamChunks, gzipBytes, indexZip, makeZip, parseZip, zipSourceOf } from "@lcxxvi/persistence";

const MAX = 1024 * 1024;
const text = (n: number, seed: number) => {
  let x = seed;
  return new TextEncoder().encode(Array.from({ length: n }, () => { x = (x * 1103515245 + 12345) >>> 0; return String.fromCharCode(32 + ((x >>> 16) % 90)); }).join(""));
};
const sample = () => makeZip([
  { name: "manifest.json", data: new TextEncoder().encode('{"archiveVersion":"x"}') },
  { name: "a/b.ndjson.gz", data: text(70_000, 1) },
  { name: "empty", data: new Uint8Array(0) },
  { name: "c.json", data: text(3_000_000, 2) },
]);
/** The outcome of reading a zip: its entries' bytes, or the refusal. */
async function viaIndex(input: Uint8Array | Blob, maxArchive = 16 * MAX, maxExpanded = 16 * MAX): Promise<string> {
  try {
    const source = zipSourceOf(input);
    const index = await indexZip(source, maxArchive, maxExpanded);
    const out: string[] = [];
    for (const [name, at] of index) out.push(`${name}:${Buffer.from(await source.read(at.start, at.start + at.size)).toString("base64")}`);
    return out.join("|");
  } catch (error) {
    return `ERROR ${(error as Error).message}`;
  }
}
function viaParse(input: Uint8Array, maxArchive = 16 * MAX, maxExpanded = 16 * MAX): string {
  try {
    return [...parseZip(input, maxArchive, maxExpanded)].map(([name, data]) => `${name}:${Buffer.from(data).toString("base64")}`).join("|");
  } catch (error) {
    return `ERROR ${(error as Error).message}`;
  }
}
const at = (bytes: Uint8Array, offset: number, change: (b: Uint8Array) => void) => { const copy = new Uint8Array(bytes); change(copy.subarray(offset)); return copy; };

describe("stage 5F: the zip index", () => {
  it("finds the entries parseZip finds, from bytes and from a Blob", async () => {
    const zip = sample();
    const expected = viaParse(zip);
    expect(expected.startsWith("ERROR")).toBe(false);
    expect(await viaIndex(zip)).toBe(expected);
    expect(await viaIndex(new Blob([zip as BlobPart]))).toBe(expected);
    // The bytes source hands out views of the file, not copies.
    const index = await indexZip(zipSourceOf(zip), 16 * MAX, 16 * MAX);
    const c = index.get("c.json")!;
    expect((await zipSourceOf(zip).read(c.start, c.start + c.size)).buffer).toBe(zip.buffer);
  });

  it("refuses what parseZip refuses, with the same code", async () => {
    const zip = sample();
    // The second entry's local header starts after the first entry (30 + 13 name bytes + 22 data bytes).
    const second = 30 + "manifest.json".length + 22;
    const cases: [string, Uint8Array, number?, number?][] = [
      ["too small", zip.subarray(0, 21)],
      ["over the archive limit", zip, zip.length - 1],
      ["over the expanded limit", zip, 16 * MAX, 3_000_000],
      ["no entry", new Uint8Array(64)],
      ["truncated header", zip.subarray(0, second + 20)],
      ["truncated data", zip.subarray(0, second + 30 + 13 + 1_000)],
      ["a flag", at(zip, second + 6, (b) => { b[0] = 8; })],
      ["compressed", at(zip, second + 8, (b) => { b[0] = 8; })],
      ["sizes differ", at(zip, second + 18, (b) => { b[0] = b[0]! ^ 1; })],
      ["bad CRC", at(zip, second + 30 + 13 + 100, (b) => { b[0] = b[0]! ^ 1; })],
      ["unsafe path", at(zip, second + 30, (b) => { b.set(new TextEncoder().encode("../")); })],
      ["duplicate name", makeZip([{ name: "a", data: text(10, 3) }, { name: "a", data: text(10, 4) }])],
      ["too many files", makeZip(Array.from({ length: 33 }, (_, i) => ({ name: `f${i}`, data: text(5, i) })))],
    ];
    for (const [label, bytes, maxArchive, maxExpanded] of cases) {
      const expected = viaParse(bytes, maxArchive, maxExpanded);
      expect(expected.startsWith("ERROR"), label).toBe(true);
      expect(await viaIndex(bytes, maxArchive, maxExpanded), label).toBe(expected);
      expect(await viaIndex(new Blob([bytes as BlobPart]), maxArchive, maxExpanded), label).toBe(expected);
    }
    expect(() => zipSourceOf("not a file" as never)).toThrow("ARCHIVE_SIZE_INVALID");
  });
});

describe("stage 5F: gzip without a Blob", () => {
  /** The stage 5E implementation, through a Blob. */
  const throughBlob = async (data: Uint8Array) =>
    new Uint8Array(await new Response(new Blob([new Uint8Array(data)]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());

  it("gives the bytes it gave before, and gunzips them back", async () => {
    for (const size of [0, 1, 65_535, 65_536, 1_000_003, 6_000_000]) {
      const data = text(size, size + 7);
      const zipped = await gzipBytes(data);
      expect(Buffer.from(zipped).equals(Buffer.from(await throughBlob(data))), String(size)).toBe(true);
      expect(Buffer.from(await gunzipBytes(zipped, size)).equals(Buffer.from(data)), String(size)).toBe(true);
      const parts: Uint8Array[] = [];
      for await (const chunk of gunzipStreamChunks(new Blob([zipped as BlobPart]).stream(), size)) parts.push(chunk);
      expect(Buffer.concat(parts).equals(Buffer.from(data)), String(size)).toBe(true);
    }
  });

  it("refuses as before: over the limit, and not gzip", async () => {
    const zipped = await gzipBytes(text(10_000, 9));
    await expect(gunzipBytes(zipped, 9_999)).rejects.toThrow("COMPRESSED_PAYLOAD_TOO_LARGE");
    const consume = async () => { for await (const chunk of gunzipStreamChunks(new Blob([zipped as BlobPart]).stream(), 9_999)) void chunk; };
    await expect(consume()).rejects.toThrow("COMPRESSED_PAYLOAD_TOO_LARGE");
    await expect(gunzipBytes(new Uint8Array([1, 2, 3, 4]), 100)).rejects.toThrow(TypeError);
    await expect(gunzipBytes(zipped.subarray(0, zipped.length - 9), 100_000)).rejects.toThrow(TypeError);
  });
});
