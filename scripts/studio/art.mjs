// Original DockCount delivery truck, drawn in the projection of the supplied cartons.
import { readFileSync } from "node:fs";
const source = (n) =>
  readFileSync("public/brand/" + n + ".svg", "utf8")
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "");
export const logo = source("dockcount-ink"),
  reverse = source("dockcount-reverse"),
  mark = source("mark"),
  cartons = source("three-lots");
const K = "#102E29",
  D = "#071e19",
  C = "#f8f5da",
  F = "#ebecd3",
  M = "#bdcdb6",
  G = "#729484",
  O = "#ff713d",
  B = "#d85225",
  A = "#ffac73",
  N = "none";
const rep = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
export const group = (transform, body, attrs = "") =>
  '<g transform="' + transform + '" ' + attrs + ">" + body + "</g>";
export const at = (x, y, body, s = 1, a = "") =>
  group("translate(" + x + " " + y + ") scale(" + s + ")", body, a);
const p = (d, fill = K, w = 2, stroke = K, a = "") =>
  '<path d="' +
  d +
  '" fill="' +
  fill +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  w +
  '" ' +
  a +
  "/>";
const r = (x, y, w, h, f, s = 2, rad = 0, stroke = K) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="' +
  f +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  s +
  '" rx="' +
  rad +
  '"/>';
const c = (x, y, r, f = K, s = 0, stroke = K) =>
  '<circle cx="' +
  x +
  '" cy="' +
  y +
  '" r="' +
  r +
  '" fill="' +
  f +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  s +
  '"/>';
const ln = (d, s = 1.5, col = K, attrs = "") => p(d, N, s, col, attrs);
const top = (x, y, z, body) =>
  group(
    "matrix(1 .4 1 -.517 " + (x + y) + " " + (x * 0.4 - y * 0.517 - z) + ")",
    body,
  );
const front = (x, y, z, body) =>
  group(
    "matrix(1 .4 0 1 " + (x + y) + " " + (x * 0.4 - y * 0.517 - z) + ")",
    body,
  );
const side = (x, y, z, body) =>
  group(
    "matrix(1 -.517 0 1 " + (x + y) + " " + (x * 0.4 - y * 0.517 - z) + ")",
    body,
  );
const hatch = "url(#truckHatch)",
  dots = "url(#truckDots)",
  bars = "url(#truckBars)";
export const inks =
  '<defs><pattern id="truckHatch" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M-1 1L1 -1 M0 6L6 0M5 7L7 5" stroke="#102e29" stroke-width=".9" opacity=".68"/></pattern><pattern id="truckDots" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".68" fill="#102e29" opacity=".45"/></pattern><pattern id="truckBars" width="5.5" height="5.5" patternUnits="userSpaceOnUse"><path d="M2 0V5" stroke="#102e29" stroke-width="1.05" opacity=".45"/></pattern></defs>';
function wheel(x, y, spin = 0) {
  const tread = rep(32, (i) =>
    group("rotate(" + i * 11.25 + ")", ln("M0 -51l2 3", 1.35, G)),
  );
  const bolts = rep(6, (i) =>
    group(
      "rotate(" + (60 * i + spin) + ")",
      c(0, -18, 4.2, K) + c(0, -11, 1.8, C),
    ),
  );
  return (
    side(x - 20, y, 54, c(0, 0, 53, D, 3, D) + c(10, 10, 53, D, 3, D)) +
    side(
      x,
      y,
      54,
      c(0, 0, 53, D, 3, D) +
        tread +
        c(0, 0, 43, N, 1, G) +
        c(0, 0, 35, K, 1, G) +
        c(0, 0, 30, C, 2) +
        c(0, 0, 25, G, 2) +
        c(1, 1, 22, M, 1) +
        '<g class="tire">' +
        bolts +
        "</g>" +
        c(0, 0, 10, K, 2) +
        c(0, 0, 6, F, 1.5),
    )
  );
}
export function van(spin = 0) {
  const shadow = top(
    -8,
    -22,
    0,
    r(0, 0, 280, 663, "#071f1b", 0, 10) + r(27, 12, 230, 617, D, 0, 6),
  );
  const rearTyre = wheel(210, 487, spin);
  const frame = side(
    209,
    22,
    95,
    r(0, 0, 581, 38, D, 3) +
      r(154, 15, 202, 37, K, 2) +
      r(179, 6, 112, 59, M, 3, 7) +
      r(179, 6, 112, 59, bars, 0, 7) +
      r(187, 12, 96, 43, G, 2, 5) +
      [196, 262].map((x) => r(x, 7, 9, 55, M, 2, 2)).join("") +
      r(302, 16, 84, 46, K, 2, 3) +
      r(311, 24, 66, 29, hatch, 1, 2) +
      r(141, 6, 11, 73, K, 3) +
      r(517, 9, 9, 72, K, 3) +
      r(542, 8, 41, 25, M, 2) +
      r(554, 12, 25, 15, O, 1),
  );
  const box =
    top(
      -4,
      161,
      335,
      r(0, 0, 222, 437, C, 3) +
        r(0, 0, 222, 437, bars, 0) +
        r(5, 5, 212, 427, N, 1) +
        rep(6, (i) => ln("M5 " + (45 + i * 67) + "h212", 1, G)),
    ) +
    front(
      -4,
      161,
      335,
      r(0, 0, 222, 226, M, 3) +
        r(0, 0, 222, 226, dots, 0) +
        r(0, 0, 222, 12, F, 2) +
        r(10, 11, 202, 204, bars, 1) +
        r(0, 215, 222, 11, G, 2) +
        r(0, 0, 12, 226, C, 2) +
        r(210, 0, 12, 226, C, 2) +
        rep(9, (i) => c(6, i * 26 + 7, 1.5) + c(216, i * 26 + 7, 1.5)),
    ) +
    side(
      218,
      161,
      335,
      r(0, 0, 437, 226, F, 3) +
        r(0, 0, 437, 226, dots, 0) +
        r(0, 0, 437, 11, C, 1.8) +
        r(0, 181, 437, 20, O, 1.8) +
        r(0, 201, 437, 11, K, 0) +
        r(0, 212, 437, 14, M, 2) +
        r(0, 0, 10, 226, M, 1.5) +
        r(426, 0, 11, 226, M, 1.5) +
        rep(20, (i) => c(16 + i * 21, 6, 1.3) + c(16 + i * 21, 219, 1.6)) +
        rep(8, (i) => c(5, 13 + i * 27, 1.5) + c(431, 13 + i * 27, 1.5)) +
        rep(6, (i) => r(22 + i * 72, 204, 34, 5, C, 0)) +
        [15, 210, 396].map((x) => r(x, 16, 20, 8, O, 2, 2)).join("") +
        at(58, 67, logo, 1.43) +
        rep(3, (i) => r(355 + i * 13, 185, 7, 11, K, 0)),
    );
  const grill = front(
    0,
    0,
    164,
    r(0, 0, 214, 111, O, 3, 4) +
      r(0, 5, 214, 99, dots, 0) +
      r(32, 15, 150, 46, D, 2, 5) +
      rep(5, (i) => r(38, 20 + i * 8, 138, 2.2, G, 0, 1)) +
      c(107, 38, 18, K, 1.5, C) +
      at(96, 27, mark.replace(K, C), 0.55) +
      r(8, 71, 198, 25, D, 2, 3) +
      [12, 161]
        .map(
          (x) =>
            r(x, 73, 40, 20, C, 1, 2) +
            r(x + 2, 75, 35, 16, hatch, 0, 2) +
            r(x + 5, 77, 28, 11, "#fffce8", 0, 2),
        )
        .join("") +
      r(58, 75, 98, 14, K, 1) +
      rep(6, (i) => r(64 + 15 * i, 77, 11, 11, D, 1, 1)) +
      r(4, 16, 11, 23, A, 1.5, 3) +
      r(199, 16, 11, 23, A, 1.5, 3),
  );
  const windshield = group(
    "matrix(1 .4 -.345 1.18 29 -263.993)",
    r(0, 0, 214, 85, O, 3, 4) +
      r(7, 6, 200, 69, K, 2, 5) +
      r(12, 10, 190, 58, "#234b42", 1.8, 4) +
      p("M12 63L69 9H94L38 64ZM57 64L113 9H120L65 64Z", "#52796a", 0) +
      p("M122 63L180 9H197L141 63Z", "#345c50", 0) +
      ln("M12 15H202", 6, D) +
      ln("M14 67L199 67", 6, D) +
      ln("M22 67L75 57M35 64L97 51M114 67L163 57M129 63L186 51", 3, D) +
      ln("M35 63L97 50M129 62L186 50", 1, M),
  );
  const roof = top(
    0,
    29,
    249,
    r(0, 0, 214, 122, A, 3, 5) +
      r(4, 3, 206, 116, hatch, 0, 4) +
      r(10, 9, 194, 103, O, 2, 5) +
      rep(5, (i) => r(28 + i * 37, 21, 7, 76, A, 1.6, 3)),
  );
  const sun = front(
    -3,
    24,
    251,
    r(0, 0, 220, 13, O, 2, 3) +
      [10, 48, 104, 160, 198].map((x) => r(x, 3, 11, 6, F, 1, 1)).join(""),
  );
  const door = side(
    214,
    0,
    0,
    p("M0 -164L29 -249H150V-51H139C136 -132 26 -132 24 -51H0Z", O, 3) +
      p("M0 -164L29 -249H150V-51H139C136 -132 26 -132 24 -51H0Z", dots, 0) +
      p(
        "M10 -158L36 -234H118Q124 -234 124 -227V-167Q124 -158 115 -158Z",
        D,
        2,
      ) +
      p("M19 -166L41 -226H113Q117 -226 117 -221V-166Z", "#345d51", 1.5) +
      p(
        "M33 -166L87 -226H103L51 -166ZM61 -166L111 -222V-215L69 -166Z",
        "#799888",
        0,
      ) +
      ln("M49 -229V-162", 5) +
      ln("M5 -149L38 -240H131V-105H124Q83 -145 29 -106H5Z", 1.6) +
      r(97, -147, 23, 7, K, 2, 2) +
      ln("M5 -93V-57H18M140 -233V-77", 2) +
      r(6, -90, 15, 13, F, 2, 2) +
      r(5, -73, 12, 11, A, 2, 1),
  );
  const fender = side(
    221,
    0,
    0,
    p("M18 -47C18 -141 145 -142 145 -47H133C132 -118 31 -118 30 -47Z", K, 3) +
      ln("M20 -54C24 -131 138 -131 142 -54", 3, G),
  );
  const bumper =
    top(-5, -9, 58, r(0, 0, 223, 16, M, 2)) +
    front(
      -5,
      -9,
      58,
      r(0, 0, 223, 25, K, 2, 3) +
        r(2, 2, 219, 8, G, 1, 1) +
        r(77, 3, 69, 19, C, 2, 2) +
        rep(11, (i) => r(84 + i * 5, 7, 2.1, 10, K, 0)),
    ) +
    side(218, -9, 58, r(0, 0, 28, 25, G, 2));
  const mirrors = [-7, 218]
    .map((x) =>
      front(
        x,
        0,
        223,
        ln(x < 0 ? "M9 13L46 13M9 46L32 46" : "M12 13L-2 27M12 49L-2 51", 5) +
          r(0, 6, 17, 44, D, 2, 4) +
          r(2, 10, 7, 33, "#65877a", 0, 2),
      ),
    )
    .join("");
  return at(
    54,
    664,
    shadow +
      side(28, 86, 85, r(0, 0, 432, 58, D, 0)) +
      wheel(27, 81, spin) +
      wheel(27, 487, spin) +
      frame +
      rearTyre +
      box +
      wheel(215, 81, spin) +
      grill +
      windshield +
      door +
      roof +
      sun +
      fender +
      bumper +
      mirrors,
  );
}
export function lanes() {
  return at(
    54,
    664,
    top(
      0,
      0,
      0,
      ln(
        "M-32 -26V607M-41 22V468M258 -156V70M268 -111V74M258 570V815M248 607V799",
        1.6,
        "#618476",
      ) +
        rep(5, (i) => r(235, 595 + i * 43, 9, 24, "#7e9a8a", 0)) +
        rep(4, (i) => r(-56, 112 + i * 115, 6, 46, "#477468", 0)) +
        ln("M285 63H559M285 73H383M552 73H579", 1.8, "#56796e"),
    ),
  );
}
export const cargo = at(608, 467, cartons, 0.665);
export const dock = (dx = 0) =>
  '<g stroke-linecap="round" stroke-linejoin="round">' +
  inks +
  lanes() +
  at(dx, -dx * 0.517, van(-dx)) +
  cargo +
  "</g>";
export const scene = (body, w, h, width = w, bg = "") =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="' +
  width +
  '" height="' +
  Math.round((width * h) / w) +
  '" viewBox="0 0 ' +
  w +
  " " +
  h +
  '">' +
  (bg ? r(0, 0, w, h, bg, 0) : "") +
  body +
  "</svg>";
