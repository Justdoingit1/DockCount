// Lossless, native-resolution scanline compositor. The same composition drives
// the 16K preservation master and the smaller video encodes. No frame upscaling.
import { deflateRawSync, constants, crc32, inflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { once } from "node:events";
import { Resvg } from "@resvg/resvg-js";
import { blocks, visible, fonts, fps, length } from "./film.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const scale = Number(process.argv[2] || 2),
  proof = process.argv.includes("--proof");
const base = process.env.STUDIO_OUT || "../../work/studio",
  ff = process.env.FFMPEG || "ffmpeg";
const W = 1920 * scale,
  H = 1080 * scale,
  mod = 65521;
const round = (n) => Math.round(n * scale);
mkdirSync(base, { recursive: true });
const int = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
};
const chunk = (tag, data) => {
  const body = Buffer.concat([Buffer.from(tag), data]);
  return Buffer.concat([int(data.length), body, int(crc32(body))]);
};
const head = Buffer.concat([
  Buffer.from("89504e470d0a1a0a", "hex"),
  chunk("IHDR", Buffer.concat([int(W), int(H), Buffer.from([8, 2, 0, 0, 0])])),
]);
const end = chunk("IEND", Buffer.alloc(0));
function pack(raw) {
  let a = 0,
    b = 0;
  for (let i = 0; i < raw.length; i++) {
    a += raw[i];
    b += a;
  }
  return {
    buf: deflateRawSync(raw, { level: 5, finishFlush: constants.Z_SYNC_FLUSH }),
    a: a % mod,
    b: b % mod,
    size: raw.length,
  };
}
const backCache = new Map(),
  cache = new Map();
const pad = (c, n) => {
  if (n === 0) return null;
  const k = c + n;
  if (!backCache.has(k))
    backCache.set(k, pack(Buffer.alloc(3 * n, Buffer.from(c.slice(1), "hex"))));
  return backCache.get(k);
};
function sprite(id) {
  const { w, h, art, fill } = blocks.get(id);
  const rows = [],
    width = round(w),
    height = round(h);
  const rgb = Buffer.alloc(width * 3);
  const blank = pad(fill, width);
  const ref = Buffer.alloc(width * 3, Buffer.from(fill.slice(1), "hex"));
  const hashes = new Map();
  for (let y = 0; y < height; y += 1024) {
    const band = Math.min(1024, height - y);
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      width +
      '" height="' +
      band +
      '" viewBox="0 ' +
      y / scale +
      " " +
      w +
      " " +
      band / scale +
      '"><rect width="' +
      w +
      '" height="' +
      h +
      '" fill="' +
      fill +
      '"/>' +
      art +
      "</svg>";
    const raw = new Resvg(svg, { font: fonts }).render().pixels;
    for (let j = 0; j < band; j++) {
      for (let x = 0, a = j * width * 4; x < rgb.length; a += 4) {
        rgb[x++] = raw[a];
        rgb[x++] = raw[a + 1];
        rgb[x++] = raw[a + 2];
      }
      if (rgb.equals(ref)) {
        rows.push(blank);
        continue;
      }
      const key = crc32(rgb) + ":" + crc32(rgb.subarray(0, width));
      if (!hashes.has(key)) hashes.set(key, pack(rgb));
      rows.push(hashes.get(key));
    }
  }
  return { width, rows };
}
const filter = pack(Buffer.from([0]));
const defHeader = Buffer.from([0x78, 0x9c]);
const defEnd = Buffer.from([3, 0]);
function frame(stages) {
  const parts = [defHeader];
  let a = 1,
    b = 0,
    size = 0;
  function push(z) {
    if (z) {
      parts.push(z.buf);
      b = (b + z.b + z.size * a) % mod;
      a = (a + z.a) % mod;
      size += z.size;
    }
  }
  for (const { bg, layers, from, to } of stages) {
    const spans = layers
      .map(({ id, x, y, top, bottom }) => {
        if (!cache.has(id)) cache.set(id, sprite(id));
        return {
          ...cache.get(id),
          x: round(x),
          y: round(y),
          min: round(y + top),
          max: round(y + bottom),
          id,
        };
      })
      .sort((l, r) => l.x - r.x);
    for (let i = round(from); i < round(to); i++) {
      push(filter);
      let cursor = 0;
      for (const s of spans) {
        if (i < s.min || i >= s.max || !s.rows[i - s.y]) continue;
        if (s.x < cursor || s.x + s.width > W)
          throw Error(
            "overlap " +
              s.id +
              " at y=" +
              i +
              " x=" +
              s.x +
              " cursor=" +
              cursor,
          );
        push(pad(bg, s.x - cursor));
        push(s.rows[i - s.y]);
        cursor = s.x + s.width;
      }
      push(pad(bg, W - cursor));
    }
  }
  assert.equal(size, (3 * W + 1) * H);
  parts.push(defEnd, int(b * 65536 + a));
  const data = Buffer.concat(parts);
  if (proof && scale <= 2) assert.equal(inflateSync(data).length, size);
  return Buffer.concat([head, chunk("IDAT", data), end]);
}
const args = [
  "-hide_banner",
  "-loglevel",
  "error",
  "-y",
  "-threads",
  "2",
  "-framerate",
  String(fps),
  "-f",
  "image2pipe",
  "-vcodec",
  "png",
  "-i",
  "pipe:0",
  "-i",
  base + "/score.wav",
  "-map",
  "0:v:0",
  "-map",
  "1:a:0",
];
if (scale === 8)
  args.push(
    "-c:v",
    "copy",
    "-c:a",
    "pcm_s16le",
    "-f",
    "mov",
    base + "/DockCount-16K.mov",
  );
else
  args.push(
    "-vf",
    "scale=out_color_matrix=bt709",
    "-pix_fmt",
    "yuv420p",
    "-colorspace",
    "bt709",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709",
    "-c:v",
    "libx264",
    "-threads",
    "4",
    "-preset",
    "veryfast",
    "-tune",
    "animation",
    "-crf",
    "14",
    "-c:a",
    "aac",
    "-b:a",
    "256k",
    "-movflags",
    "+faststart",
    base + "/DockCount-" + W + ".mp4",
  );
const enc = proof
  ? null
  : spawn(ff, args, {
      stdio: ["pipe", "inherit", "inherit"],
      windowsHide: true,
    });
let completed;
if (enc) {
  completed = once(enc, "close");
  enc.stdin.on("error", (e) => {
    console.error(e);
    process.exit(1);
  });
}
let total = 0,
  prev = "",
  bytes,
  begin = Date.now();
for (let i = 0; i < length * fps; i++) {
  const ts = i / fps;
  const view = visible(ts),
    signature = JSON.stringify(view);
  if (proof && ![0, 12, 68, 123, 201, 250, 319, 419].includes(i)) continue;
  if (i % 90 === 0) {
    cache.clear();
    backCache.clear();
  }
  if (signature !== prev) {
    bytes = frame(view);
    prev = signature;
  }
  if (proof) writeFileSync(base + "/proof-" + W + "-" + i + ".png", bytes);
  else if (!enc.stdin.write(bytes)) await once(enc.stdin, "drain");
  total += bytes.length;
  if (i % 60 === 0 || proof || i === length * fps - 1)
    console.log(
      W,
      i,
      "frames",
      Math.round(total / 1024 ** 2) + " MiB",
      Math.round((Date.now() - begin) / 1000) + " s",
      Math.round(process.memoryUsage().rss / 1024 ** 2) + " MiB RAM",
    );
}
if (enc) {
  enc.stdin.end();
  const [status] = await completed;
  if (status !== 0) throw Error("Encoder exit " + status);
}
