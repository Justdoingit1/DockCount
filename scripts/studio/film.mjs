import { produce } from "./market.mjs";
import {
  at,
  group,
  logo,
  reverse,
  dock,
  mark,
  cartons,
  scene,
  inks,
  van,
  lanes,
} from "./art.mjs";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import assert from "node:assert/strict";
const verified = JSON.parse(
  readFileSync("docs/evidence/recording.json", "utf8"),
);
assert.equal(verified.order, "DC 241");
assert.equal(verified.approved, "3000000000");
assert.deepEqual(
  verified.lots.map((l) => [l.invoice, l.payment, l.amount]),
  [
    ["Paid", "Success", "1000000000"],
    ["Paid", "Success", "1000000000"],
    ["Cancelled", "Failed", "1000000000"],
  ],
);
const K = "#102e29",
  D = "#071f1a",
  F = "#f7f5eb",
  C = "#fffef9",
  A = "#ff713d",
  M = "#b6ccbf",
  H = "#46625a",
  R = "#c9d2c5",
  B = "#f8dcc6";
export const fonts = {
  loadSystemFonts: false,
  fontFiles: [
    "public/fonts/DMSans_400Regular.ttf",
    "public/fonts/DMSans_700Bold.ttf",
    "public/fonts/DMMono_400Regular.ttf",
  ],
};
const text = (
  x,
  y,
  s,
  t,
  col = K,
  f = "DM Sans",
  spacing = -0.045,
  w = 400,
  anchor = "start",
) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-family="' +
  f +
  '" font-size="' +
  s +
  '" letter-spacing="' +
  s * spacing +
  '" font-weight="' +
  w +
  '" fill="' +
  col +
  '" text-anchor="' +
  anchor +
  '">' +
  t +
  "</text>";
const mono = (x, y, s, t, col = K, a) =>
  text(x, y, s, t, col, "DM Mono", 0.016, 400, a);
const rect = (x, y, w, h, col) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="' +
  col +
  '"/>';
const path = (d, col, w, fill = "none", attr = "") =>
  '<path d="' +
  d +
  '" fill="' +
  fill +
  '" stroke="' +
  col +
  '" stroke-width="' +
  w +
  '" ' +
  attr +
  "/>";
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const bar = (n = 64, col = K) =>
  rep(n, (i) =>
    rect(
      i * 6,
      0,
      [1.5, 3, 2, 1, 4, 5, 2, 2, 4, 3, 5, 1, 2, 3, 2][i % 15],
      56,
      col,
    ),
  );
const plate = (a, b, dx, w, col = K) =>
  path("M" + a + " " + b + "h" + dx, col, w);
const lim = (n) => Math.max(0, Math.min(1, n));
const ease = (n) => 1 - Math.pow(1 - lim(n), 4);
const smooth = (n) => {
  let x = lim(n);
  return x * x * (3 - 2 * x);
};
const ramp = (t, delay, d = 0.7) => ease((t - delay) / d);
const unfold = (t, delay, d = 0.7) => smooth((t - delay) / d);
export const blocks = new Map();
export const length = 18,
  fps = 25;
const period = length / 5;
const mid = (x, y, size, words, color = F, bold = false) =>
  text(x, y, size, words, color, "DM Sans", -0.043, bold ? 700 : 400, "middle");
const circle = (x, y, r, fill) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>';
const check = path(
  "M0 15L13 28L40 0",
  F,
  8,
  "none",
  'stroke-linecap="round" stroke-linejoin="round"',
);
const lock =
  path("M7 22V13A13 13 0 0 1 33 13V22", K, 6) +
  rect(0, 17, 40, 30, K) +
  circle(20, 30, 5, F);
const tear = (n) =>
  rep(n, (i) => path("M" + i * 24 + " 0l12 10 12 -10Z", K, 1, K));
const items = ["tomatoes", "cucumbers", "peppers"];
function tag(i, phase) {
  const hold = phase === 1,
    flag = i === 2 && phase >= 2,
    returned = phase === 3;
  const shade = hold
    ? "#d6dfd0"
    : flag
      ? returned
        ? "#ffb184"
        : "#ffddbf"
      : "#badeab";
  const icon = hold
    ? at(56, 456, lock, 1.18)
    : flag
      ? returned
        ? at(
            32,
            468,
            path("M6 10H36A15 15 0 0 1 36 40H16M18 -3L4 10L18 23", K, 7),
          )
        : at(
            70,
            488,
            circle(0, 0, 28, "#a53d17") + mid(0, 16, 46, "!", F, true),
          )
      : circle(73, 486, 29, "#266340") + at(56, 475, check, 0.83);
  const title = hold
    ? "Held"
    : flag
      ? returned
        ? "Released"
        : "Held"
      : "Paid";
  return (
    rect(0, 0, 480, 560, F) +
    tear(20) +
    at(24, 30, mark, 1.2) +
    at(284, 32, bar(28), 0.92) +
    at(123, 96, produce(items[i]), 2.28) +
    mid(240, 382, 66, verified.lots[i].name, K, true) +
    rect(0, 415, 480, 145, shade) +
    icon +
    mid(
      278,
      506,
      flag && returned ? 44 : 53,
      "10 CKB " + title.toLowerCase(),
      K,
      true,
    ) +
    at(0, 560, '<g transform="scale(1 -1)">' + tear(20) + "</g>")
  );
}
export function stage(number, t) {
  const layers = [],
    bg = K;
  function draw(id, x, y, w, h, art, dy = 0, dx = 0, reveal = h) {
    if (!blocks.has(id)) blocks.set(id, { id, w, h, art, fill: bg });
    if (reveal > 0)
      layers.push({
        id,
        x: x + dx,
        y: y + dy,
        top: 0,
        bottom: Math.min(h, reveal),
      });
  }
  function label(name, x, y, w, h, art, d = 0, dur = 0.48) {
    const amount = ramp(t, d, dur);
    draw(number + name, x, y, w, h, art, (1 - amount) * h, 0, amount * h);
  }
  if (number === 0) {
    draw("brand", 78, 110, 640, 92, at(4, 0, reverse, 1.83));
    const arrival = 1 - unfold(t, 0, 2.35);
    draw(
      "dock",
      793,
      164,
      1023,
      794,
      at(0, 0, dock(), 0.925),
      -48 * arrival,
      95 * arrival,
    );
    label(
      "one",
      66,
      272,
      715,
      157,
      text(0, 122, 132, "Three boxes.", F, "DM Sans", -0.065),
      -0.23,
    );
    label(
      "two",
      66,
      435,
      715,
      157,
      text(0, 117, 126, "One arrives", F, "DM Sans", -0.064),
      0.06,
    );
    label(
      "three",
      66,
      598,
      715,
      157,
      text(0, 117, 126, "crushed.", A, "DM Sans", -0.064),
      0.26,
    );
    label(
      "cap",
      78,
      805,
      704,
      118,
      rect(0, 6, 8, 76, A) + text(33, 68, 66, "30 CKB approved", F),
      0.62,
    );
  }
  if (number >= 1 && number <= 3) {
    label(
      "top",
      20,
      53,
      1880,
      156,
      mid(
        940,
        113,
        114,
        [
          "",
          "On arrival, hold 10 CKB per box.",
          "Accept two. Flag the peppers.",
          "The supplier accepts the return.",
        ][number],
      ),
      0.02,
      0.45,
    );
    for (let i = 0; i < 3; i++) {
      const delay = 0.18 + i * 0.21;
      const rise = number === 1 ? 1 - ramp(t, delay, 0.52) : 0;
      const marking = number === 2 || (number === 3 && i === 2);
      const since = t - (number === 3 ? 0.6 : delay + 0.15);
      const pulse =
        marking && since > 0 ? Math.sin(Math.PI * lim(since / 0.36)) : 0;
      const phase =
        number === 1
          ? 1
          : number === 2
            ? since < 0
              ? 1
              : 2
            : i === 2 && since >= 0
              ? 3
              : 2;
      draw(
        "tag" + i + "_" + phase,
        154 + i * 565,
        252,
        480,
        561,
        tag(i, phase),
        -24 * pulse + 54 * rise,
        0,
        561 * (1 - rise),
      );
    }
    const bottom = [
      "",
      "Nothing paid yet.",
      "20 CKB paid.    10 CKB held.",
      "10 CKB released to the buyer.",
    ][number];
    label(
      "caption",
      24,
      889,
      1872,
      151,
      mid(936, 95, 88, bottom, number === 3 ? "#ffad81" : "#cae8ba", true),
      1.07,
    );
  }
  if (number === 4) {
    draw("endbrand", 116, 90, 740, 108, at(2, 4, reverse, 1.96));
    label(
      "one",
      100,
      255,
      777,
      168,
      text(0, 132, 144, "One receipt.", F, "DM Sans", -0.067),
    );
    label(
      "two",
      100,
      431,
      777,
      165,
      text(0, 125, 140, "Both sides.", A, "DM Sans", -0.064),
      0.19,
    );
    label(
      "total",
      110,
      691,
      750,
      244,
      text(0, 79, 78, "Pay only for what", F) +
        text(0, 174, 78, "you accept.", F),
      0.57,
    );
    const slip =
      rect(0, 0, 888, 905, F) +
      tear(37) +
      at(0, 905, '<g transform="scale(1 -1)">' + tear(37) + "</g>") +
      at(64, 67, logo, 1.58) +
      mono(822, 116, 47, "DC 241", K, "end") +
      plate(63, 167, 758, 4) +
      rep(
        3,
        (i) =>
          at(65, 190 + i * 99, produce(items[i]), 0.82) +
          text(175, 250 + i * 99, 56, verified.lots[i].name) +
          text(
            823,
            249 + i * 99,
            51,
            i === 2 ? "Returned" : "Kept",
            i === 2 ? "#9f411b" : "#356046",
            "DM Sans",
            -0.04,
            400,
            "end",
          ),
      ) +
      path("M63 509H821", H, 3, "none", 'stroke-dasharray="6 9"') +
      rep(
        3,
        (i) =>
          text(
            65,
            603 + i * 98,
            68,
            ["Paid", "Released", "Held"][i],
            K,
            "DM Sans",
            -0.05,
            700,
          ) + mono(819, 604 + i * 98, 62, [20, 10, 0][i] + " CKB", K, "end"),
      ) +
      at(68, 839, bar(124), 1).replaceAll('height="56"', 'height="28"');
    draw("slip", 936, 78, 890, 907, slip, 0, 0, 907 * unfold(t, 0.01, 1.28));
  }
  return { bg, layers };
}
export function visible(ts) {
  const k = Math.min(4, Math.floor((ts + 0.00001) / period)),
    t = ts - k * period;
  // Keep the three labels in place while the corresponding holds change.
  if (k === 1 || k === 2 || k === 4 || t < period - 0.32)
    return [{ ...stage(k, t), from: 0, to: 1080 }];
  const edge = 1080 * unfold(t, period - 0.32, 0.32);
  return [
    { ...stage(k, t), from: 0, to: 1080 - edge },
    { ...stage(k + 1, 0), from: 1080 - edge, to: 1080 },
  ];
}
export function poster(t, width = 1920) {
  let s = "";
  for (const { bg, layers } of visible(t)) {
    s += rect(0, 0, 1920, 1080, bg);
    for (const { id, x, y, top, bottom } of layers) {
      let { w, h, art } = blocks.get(id);
      s +=
        '<svg x="' +
        x +
        '" y="' +
        (y + top) +
        '" width="' +
        w +
        '" height="' +
        (bottom - top) +
        '" viewBox="0 ' +
        top +
        " " +
        w +
        " " +
        (bottom - top) +
        '">' +
        art +
        "</svg>";
    }
  }
  return new Resvg(scene(s, 1920, 1080, width), { font: fonts })
    .render()
    .asPng();
}
if (process.argv.includes("--proof")) {
  mkdirSync("../../work/studio", { recursive: true });
  for (let i = 0; i < 5; i++)
    writeFileSync(
      "../../work/studio/scene-" + i + ".png",
      poster(i * period + 2.7, 864),
    );
}
