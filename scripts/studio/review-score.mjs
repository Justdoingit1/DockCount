// Original instrumental bed for the submission. No sampled audio.
import { writeFileSync } from "node:fs";
export function score(path, seconds) {
  const hz = 48000,
    frames = hz * seconds;
  const samples = new Float32Array(frames * 2);
  const beat = 0.625;
  const chords = [
    [38, 53, 57, 60, 64],
    [34, 53, 57, 60, 62],
    [41, 53, 57, 60, 67],
    [36, 52, 55, 62, 64],
    [43, 55, 58, 62, 65],
    [38, 53, 57, 60, 64],
    [34, 53, 57, 62, 65],
    [36, 55, 60, 62, 64],
  ];
  function tone(t, key, vol, life, pan = 0, bass = false) {
    const k = Math.round(t * hz);
    const w = 2 * Math.PI * 440 * 2 ** ((key - 69) / 12);
    const l = Math.sqrt((1 - pan) / 2),
      r = Math.sqrt((1 + pan) / 2);
    for (let j = 0; j < life * hz && k + j < frames; j++) {
      const s = j / hz,
        a = w * s;
      const env =
        (1 - Math.exp(-(bass ? 28 : 108) * s)) *
        Math.exp((-5.7 * s) / life) *
        Math.min(1, (life - s) * 10);
      const v =
        vol *
        env *
        (Math.sin(a) +
          0.24 * Math.sin(2.002 * a) +
          0.14 * Math.cos(3.01 * a) * Math.exp(-5 * s));
      samples[2 * (k + j)] += v * l;
      samples[2 * (k + j) + 1] += v * r;
    }
  }
  for (let bar = 0; bar < 32; bar++) {
    const t = bar * 4 * beat,
      chord = bar >= 30 ? [41, 53, 57, 60, 67] : chords[bar % 8];
    if (bar === 31) break;
    tone(t, chord[0], 0.28, 3.65, 0, true);
    chord
      .slice(1)
      .forEach((key, i) =>
        tone(t + 0.022 * i, key, 0.119, 3.2, (i - 1.5) * 0.31),
      );
    if (bar === 30) {
      tone(t + 0.25, 77, 0.14, 4.1);
      continue;
    }
    if (bar % 4 !== 3) {
      const a = chord[bar % 2 ? 2 : 4] + 12;
      tone(t + beat * 1.5, a, 0.12, 1.6, -0.24);
      tone(t + beat * 2.25, a, 0.032, 1.6, 0.32);
    }
    if (bar >= 4 && bar < 28 && bar % 4 !== 2) {
      tone(t + 2 * beat, chord[0] + 12, 0.12, 1.3, 0, true);
      tone(t + beat * 3, chord[3] + 12, 0.075, 1.3, 0.3);
    }
  }
  const buf = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) =>
    buf.writeInt16LE(Math.round(14500 * Math.tanh(v)), i * 2),
  );
  writeFileSync(path, buf);
}
