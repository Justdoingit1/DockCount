// Original 100 bpm cue. Stereo, 48 kHz, uncompressed master.
import { writeFileSync, mkdirSync } from "node:fs";
const dir = process.env.STUDIO_OUT || "../../work/studio";
mkdirSync(dir, { recursive: true });
const hz = 48000,
  n = 18 * hz,
  mix = new Float64Array(2 * n),
  tau = Math.PI * 2;
let state = 12427;
function noise() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 2147483648 - 1;
}
function add(at, len, amp, pan, synth) {
  const start = Math.round(at * hz),
    end = Math.min(Math.round(len * hz), n - start),
    l = amp * Math.sqrt(0.5 - pan * 0.5),
    r = amp * Math.sqrt(0.5 + pan * 0.5);
  for (let i = 0; i < end; i++) {
    const v = synth(i / hz) * Math.min(1, i / 60, (end - i) / 360);
    mix[2 * (i + start)] += v * l;
    mix[2 * (i + start) + 1] += v * r;
  }
}
const freq = (key) => 440 * 2 ** ((key - 69) / 12);
const { sin, exp } = Math;
function key(t, k, a, p, len = 1.25) {
  const w = tau * freq(k);
  const mallet = (s) =>
    (1 - exp(-630 * s)) *
    exp((-4.7 * s) / len) *
    (sin(w * s + 0.3 * exp(-19 * s) * sin(2 * w * s)) +
      0.34 * exp(-10 * s) * sin(2.005 * w * s) +
      0.13 * exp(-19 * s) * sin(3.96 * w * s));
  add(t, len, a, p, mallet);
  add(t + 0.3, len, a * 0.12, -p, mallet);
  add(t + 0.45, len, a * 0.085, p, mallet);
}
function tap(t, a, p = 0) {
  let prev = 0;
  add(t, 0.13, a, p, (s) => {
    const q = noise(),
      v = q - prev;
    prev = q;
    return 0.75 * sin(12400 * s) * exp(-85 * s) + v * exp(-64 * s) * 0.25;
  });
}
function thud(t, a) {
  add(
    t,
    0.46,
    a,
    0,
    (s) => Math.sin(307 * s + 8 * (1 - exp(-42 * s))) * exp(-12 * s),
  );
}
const chords = [
  [38, 53, 57, 60, 64],
  [34, 53, 57, 60, 62],
  [41, 52, 55, 57, 60],
  [36, 52, 55, 60, 62],
  [38, 53, 57, 60, 64],
  [34, 50, 53, 57, 60],
  [31, 50, 53, 57, 58],
  [36, 52, 55, 58, 62],
  [34, 53, 57, 60, 62],
  [41, 53, 57, 60, 67],
];
const phrases = [
  [72, 76, 77],
  [74, 72, 69],
  [67, 69, 72],
  [76, 74, 67],
  [69, 72, 76],
  [74, 72, 65],
  [70, 69, 65],
  [67, 72, 76],
  [77, 74, 72],
  [69, 72, 77],
];
for (const [i, [bass, ...chord]] of chords.entries()) {
  const base = i * 1.8;
  chord.forEach((note, id) =>
    add(base + 0.01 * id, 2.72, 0.073, (id - 1.5) * 0.32, (t) => {
      const w = tau * freq(note) * t;
      return (
        (sin(w) + sin(w * 1.003) * 0.46 + 0.14 * sin(w * 2)) *
        (1 - exp(-11 * t)) *
        exp(-0.9 * t) *
        Math.min(1, (2.72 - t) * 3)
      );
    }),
  );
  for (const d of i === 9 ? [0] : [0, 1.2]) {
    const w = tau * freq(bass + (d && i % 2 ? 7 : 0));
    add(
      base + d,
      1.36,
      0.27,
      0,
      (t) =>
        (sin(w * t) + 0.19 * sin(2 * w * t)) * exp(-3 * t) * (1 - exp(-95 * t)),
    );
    thud(base + d, 0.16);
  }
  const rhythm = i % 2 ? [0.3, 0.92, 1.36] : [0, 0.9, 1.21];
  phrases[i].forEach((k, j) =>
    key(
      base + rhythm[j],
      k,
      [0.17, 0.133, 0.14][j],
      j * 0.35 - 0.35,
      i === 9 ? 2.2 : 1.3,
    ),
  );
  if (i < 9) {
    for (const b of [0.3, 0.91, 1.22, 1.52])
      tap(base + b, 0.042, (b - 0.9) * 0.5);
    for (const b of [0.61, 1.51])
      add(
        base + b,
        0.22,
        0.062,
        -0.1,
        (t) => (sin(1238 * t) + noise() * 0.65) * exp(-28 * t),
      );
  }
}
for (const time of [3.45, 7.2, 10.8, 14.25]) {
  let lp = 0;
  add(time - 0.34, 0.62, 0.18, 0.14, (t) => {
    lp = 0.83 * lp + 0.17 * noise();
    return lp * exp(-65 * (t - 0.34) ** 2);
  });
}
[3.85, 4.06, 4.27, 7.53, 7.74].forEach((t, i) => {
  tap(t, 0.145);
  key(t, 81 + i * 2, 0.095, 0.27, 0.46);
});
tap(7.95, 0.2);
thud(11.4, 0.36);
tap(11.4, 0.41);
tap(11.48, 0.15);
key(15.4, 84, 0.1, -0.4, 1.6);
key(15.59, 89, 0.085, 0.4, 1.5);
// Orchard ambience, rolling tyres, steps, a crate landing and the departing van.
for (const at of [0, 14.4]) {
  let hiss = 0;
  add(at, 3.58, 0.082, at ? 0.3 : -0.24, (t) => {
    hiss = 0.91 * hiss + 0.09 * noise();
    const hz = at ? 51 : 39;
    return (
      (0.4 * sin(tau * (hz * t + 2 * t * t)) +
        0.28 * sin(tau * (2 * hz * t + 4 * t * t)) +
        1.71 * hiss) *
      sin((Math.PI * t) / 3.58)
    );
  });
}
for (const at of [0.25, 0.56, 1.8, 16.12, 16.31, 16.6]) {
  add(
    at,
    0.14,
    0.031,
    at > 5 ? -0.43 : 0.66,
    (t) =>
      sin(tau * (2400 * t + 1450 * t * t + 0.9 * sin(66 * t))) *
      sin((Math.PI * t) / 0.14),
  );
}
for (const at of [3.81, 4.29, 4.82, 5.25, 12.43, 12.95, 13.43, 13.94])
  thud(at, 0.111);
thud(6.19, 0.34);
tap(6.215, 0.153);
for (const at of [7.92, 9.98, 11.73]) {
  let last = 0;
  add(at, 0.47, 0.14, 0.155, (t) => {
    last = 0.73 * last + 0.27 * noise();
    return last * (0.76 + 0.24 * sin(213 * t)) * sin((Math.PI * t) / 0.47);
  });
}
let peak = 0;
for (const v of mix) peak = Math.max(peak, Math.abs(v));
const buf = Buffer.alloc(44 + n * 4);
buf.write("RIFF");
buf.writeUInt32LE(buf.length - 8, 4);
buf.write("WAVEfmt ", 8);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(hz, 24);
buf.writeUInt32LE(4 * hz, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write("data", 36);
buf.writeUInt32LE(4 * n, 40);
mix.forEach((v, i) =>
  buf.writeInt16LE(
    Math.round(
      ((28300 * v) / peak) * Math.min(1, (mix.length - i) / (hz * 1.4)),
    ),
    44 + 2 * i,
  ),
);
writeFileSync(dir + "/score.wav", buf);
