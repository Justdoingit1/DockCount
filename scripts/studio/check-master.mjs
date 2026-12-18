// Verify every compressed frame without decoding a quarter terabyte into RAM.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { crc32 } from "node:zlib";
const file =
  process.argv[2] ||
  (process.env.STUDIO_OUT || "../../work/studio") + "/DockCount-16K.mov";
const child = spawn(
  process.env.FFMPEG || "ffmpeg",
  [
    "-hide_banner",
    "-loglevel",
    "error",
    "-threads",
    "1",
    "-i",
    file,
    "-map",
    "0:v:0",
    "-c:v",
    "copy",
    "-f",
    "image2pipe",
    "pipe:1",
  ],
  { windowsHide: true, stdio: ["ignore", "pipe", "inherit"] },
);
const close = once(child, "close");
let count = 0,
  left = 0,
  phase = 0,
  got = 0,
  expected = 0;
const scratch = Buffer.alloc(12);
let have = 0;
for await (const bytes of child.stdout) {
  let i = 0;
  while (i < bytes.length) {
    if (left) {
      const end = Math.min(i + left, bytes.length);
      got = crc32(bytes.subarray(i, end), got);
      left -= end - i;
      i = end;
      continue;
    }
    const need = [8, 8, 8, 5, 4, 8, 4, 8, 4][phase];
    const read = Math.min(bytes.length - i, need - have);
    bytes.copy(scratch, have, i, i + read);
    i += read;
    have += read;
    if (have !== need) continue;
    have = 0;
    const data = scratch.subarray(0, need);
    if (phase === 0) assert.equal(data.toString("hex"), "89504e470d0a1a0a");
    if (phase === 1 || phase === 5 || phase === 7) {
      const type = data.toString("ascii", 4);
      assert.equal(type, phase === 1 ? "IHDR" : phase === 5 ? "IDAT" : "IEND");
      got = crc32(data.subarray(4));
      const len = data.readUInt32BE();
      if (phase === 5) {
        assert.ok(len > 0);
        left = len;
      } else assert.equal(len, phase === 1 ? 13 : 0);
    }
    if (phase === 2) {
      assert.equal(data.readUInt32BE(), 15360);
      assert.equal(data.readUInt32BE(4), 8640);
      got = crc32(data, got);
    }
    if (phase === 3) {
      assert.equal(data.toString("hex"), "0802000000");
      got = crc32(data, got);
    }
    if ([4, 6, 8].includes(phase)) {
      expected = data.readUInt32BE();
      assert.equal(got, expected, "CRC mismatch on frame " + count);
    }
    phase = (phase + 1) % 9;
    if (phase === 0) count++;
  }
}
assert.equal((await close)[0], 0);
assert.equal(count, 450);
assert.equal(phase + have + left, 0);
console.log(
  count +
    " frames at 15360 × 8640. All PNG signatures, headers and chunk CRCs matched.",
);
