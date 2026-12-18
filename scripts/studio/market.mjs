// Market illustrations share the original carton inks and hatching.
import { writeFileSync, mkdirSync } from "node:fs";
import { scene, group, at, cartons, logo } from "./art.mjs";
const ink = "#122f26",
  red = "#f36b42",
  B = "#c94927",
  deep = "#286046",
  mint = "#b4cd7f",
  yellow = "#ffb34c",
  cream = "#fff7da";
const shape = (d, fill = "none", w = 2, col = ink) =>
  '<path d="' +
  d +
  '" stroke="' +
  col +
  '" stroke-width="' +
  w +
  '" fill="' +
  fill +
  '"/>';
const line = (d, c = ink, w = 1.5) => shape(d, "none", w, c);
const oval = (x, y, w, h, c, s = 0) =>
  '<ellipse cx="' +
  x +
  '" cy="' +
  y +
  '" rx="' +
  w +
  '" ry="' +
  h +
  '" fill="' +
  c +
  '" stroke="' +
  ink +
  '" stroke-width="' +
  s +
  '"/>';
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const texture =
  '<defs><pattern id="shade" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M-1 1L1 -1M0 4L4 0M3 5L5 3" stroke="#172e26" stroke-width=".85" opacity=".65"/></pattern></defs>';
const shade = (d) => shape(d, "url(#shade)", 0);
const tomato =
  shape(
    "M51 27C69 12 90 30 90 52C93 77 69 92 48 91C27 92 6 77 8 53C7 30 29 15 51 27Z",
    red,
    2.8,
  ) +
  shape("M12 66Q45 94 75 59Q84 47 84 34Q99 65 75 81Q40 105 12 66", B, 0) +
  shade("M20 77Q82 91 84 32Q100 75 61 88Q40 95 20 77") +
  line("M25 78C18 71 14 46 30 37M68 32C87 43 78 71 64 82", ink, 1.1) +
  line("M27 57Q28 45 38 42", cream, 4) +
  oval(28, 66, 2, 2.5, cream) +
  shape(
    "M43 26Q36 14 22 14Q30 22 36 26L23 32L43 31L39 44L51 33Q60 35 67 42L60 30L78 29Q71 23 58 23Q63 18 72 12Q60 12 52 19Q51 12 58 6L50 4Q44 11 47 23Z",
    "#669555",
    2.2,
  ) +
  line("M34 28L48 27L58 24", mint, 2);
const cuke = group(
  "rotate(37 50 50)",
  shape(
    "M33 19Q35 6 49 7Q67 7 67 24L62 78Q61 93 46 93Q32 91 32 78Q37 45 33 19Z",
    "#639650",
    2.6,
  ) +
    shape(
      "M53 9Q60 20 55 48L49 81Q46 89 40 90Q60 98 62 76L67 24Q66 12 53 9Z",
      deep,
      0,
    ) +
    shade("M55 10Q67 21 60 63Q58 86 44 92Q62 95 64 69L67 24Q65 13 55 10Z") +
    line("M43 16Q49 23 41 75", mint, 4) +
    line("M51 11Q56 30 46 82", ink, 1.2) +
    line("M49 8L51 2", ink, 3) +
    rep(9, (i) => oval(39 + (i % 3) * 7, 23 + i * 7, 1.45, 1.6, ink)) +
    rep(6, (i) => oval(58 - i, 29 + i * 8, 1, 1.7, mint)),
);
const pepper =
  shape(
    "M45 24Q26 13 16 31C4 50 25 81 31 89Q41 96 49 88Q62 99 69 84Q81 78 88 51Q97 31 75 24Q65 16 53 25Z",
    yellow,
    2.7,
  ) +
  shape(
    "M20 38Q14 71 34 84L29 69Q23 46 33 30L40 30Q35 40 39 64Q43 83 55 89L48 89Q40 95 31 89Q13 68 13 42ZM55 85Q70 54 63 30Q93 21 87 54Q83 72 67 87Q60 97 55 85",
    red,
    0,
  ) +
  shade(
    "M33 34Q28 54 36 85L24 73L21 43ZM73 32Q88 38 63 86Q75 81 86 55Q94 28 73 32",
  ) +
  line("M65 34Q74 51 62 85M36 33Q22 55 47 88", ink, 1.4) +
  line("M44 42L45 63M21 40L20 47", cream, 4) +
  shape(
    "M44 25Q44 17 35 7L43 5Q56 14 54 23L64 21L57 28L62 35L49 31L35 35L40 29L31 24Z",
    "#679454",
    2.4,
  );
const carton =
  shape("M8 27L48 7L93 25V72L53 94L8 75Z", cream, 2.6) +
  shape("M53 46L92 26V72L53 93Z", "#abc4a7") +
  shade("M54 47L90 29V71L54 91Z") +
  line("M8 27L53 46V93M30 17L74 35V48", ink, 2.4) +
  line("M30 17L74 35V48", "#ce9c60", 6) +
  line("M15 49L44 62M15 56L32 64M65 62L81 53", ink, 3);
const leaf =
  shape("M48 27 Q51 4 78 7 Q72 25 48 27", "#78a453", 2.4) +
  line("M49 26L69 12");
const stone = (skin, blush) =>
  shape("M49 29C92 6 111 75 52 94C-6 82 1 6 49 29Z", skin, 2.8) +
  shape("M51 92Q57 82 60 70Q69 34 51 29Q85 13 87 53Q86 80 51 92Z", blush, 0) +
  shade("M17 67Q53 97 84 41Q92 73 52 93Q24 84 17 67Z") +
  line("M49 29Q73 37 54 84", ink, 2) +
  line("M36 37Q25 42 26 54", cream, 4) +
  line("M49 29L42 10", ink, 4) +
  leaf;
const apples =
  shape(
    "M50 29 C87 9 102 46 78 81 Q70 97 49 88 Q28 100 17 72 C0 37 20 12 50 29Z",
    "#ef5f45",
    2.8,
  ) +
  shade("M15 66Q69 84 85 37Q97 58 75 85Q68 97 49 87Q28 100 15 66Z") +
  line("M26 49Q27 38 36 37", cream, 4) +
  line("M39 32Q48 37 61 31M50 34L43 9", ink, 3) +
  leaf;
const pears =
  shape(
    "M51 23C31 20 41 41 23 54C4 74 23 93 49 93C74 97 97 72 73 51C62 44 68 25 51 23Z",
    "#d4c954",
    2.8,
  ) +
  shade("M31 89Q70 82 61 34C67 48 88 57 81 73Q71 102 31 89Z") +
  line("M50 25Q46 16 53 5", ink, 4) +
  group("translate(88 -3) scale(-.8 .9)", leaf) +
  line("M30 72Q27 66 37 58", cream, 4);
const plums =
  oval(48, 57, 34, 37, "#8c6683", 2.7) +
  shade("M23 81Q70 76 71 30Q88 46 78 74Q53 109 23 81Z") +
  line("M46 21Q80 42 47 92M48 23L41 9", ink, 2.5) +
  leaf +
  line("M28 49Q28 40 39 35", cream, 4);
const frond = (angle, color) =>
  group(
    "rotate(" + angle + " 50 87)",
    shape(
      "M50 86Q26 74 31 59Q17 43 32 33C24 12 55 6 58 23Q75 23 66 48Q76 64 50 86Z",
      color,
      2.6,
    ) + line("M50 87L48 30M49 58L38 46M50 69L62 48", ink, 2),
  );
const lettuce =
  frond(-30, deep) +
  frond(27, "#89b95b") +
  frond(4, mint) +
  frond(-45, "#7ca566") +
  frond(46, "#a9c965") +
  line("M44 87H58", ink, 5);
const radishes =
  at(11, -6, frond(-25, deep) + frond(0, "#639650") + frond(34, mint), 0.76) +
  shape(
    "M47 45Q82 42 77 66Q76 82 55 84L45 95L45 85C12 80 11 47 47 45",
    cream,
    2.5,
  ) +
  shape("M23 66Q20 45 48 46Q76 44 76 62Q50 78 23 66", "#df5060", 0) +
  line("M33 58L39 54", cream, 3);
const dill =
  rep(5, (i) =>
    group(
      "rotate(" + (i - 2) * 19 + " 51 86)",
      line("M51 89L49 8", i % 2 ? deep : "#89a842", 3) +
        rep(5, (j) =>
          at(
            49,
            18 + j * 10,
            line("M-9 -11L0 2L10 -12", i % 2 ? "#608036" : deep, 2.7),
          ),
        ),
    ),
  ) + line("M44 78L58 79", red, 6);
const raspberries =
  at(0, -4, leaf) +
  [3, 4, 3, 2]
    .map((num, r) =>
      rep(num, (i) =>
        at(
          50 + (i - (num - 1) / 2) * 19,
          36 + r * 15,
          oval(0, 0, 11, 12, r > 1 ? "#c53351" : "#ee5d67", 2) +
            oval(-3, -4, 2, 2, cream),
        ),
      ),
    )
    .join("");
const blueberries =
  at(-15, -8, leaf, 1.25) +
  [
    [66, 45],
    [31, 47],
    [51, 71],
  ]
    .map(([x, y]) =>
      at(
        x,
        y,
        oval(0, 0, 23, 23, "#7284ba", 2.6) +
          shade("M-20 11Q12 18 20 -10Q28 8 14 18Q-9 31 -20 11") +
          shape(
            "M-8 -10L-3 -9L1 -16L3 -9L12 -10L6 -3L8 3L0 0L-6 4L-5 -4Z",
            ink,
          ) +
          oval(-14, -5, 2.5, 4, cream),
      ),
    )
    .join("");
export const market = {
  apples,
  pears,
  plums,
  lettuce,
  radishes,
  dill,
  peaches: stone(yellow, red),
  nectarines: stone("#ffdf91", "#f45e38"),
  raspberries,
  blueberries,
  tomatoes: tomato,
  cucumbers: cuke,
  peppers: pepper,
  carton,
};
export const produce = (k) =>
  '<g stroke-linejoin="round" stroke-linecap="round">' +
  texture +
  market[k] +
  "</g>";
if (process.argv.includes("--export")) {
  mkdirSync("public/market", { recursive: true });
  const orangeBox =
    cartons.slice(0, cartons.indexOf("</defs>") + 7) +
    cartons.slice(cartons.indexOf('<g transform="translate(313 253)">'));
  writeFileSync(
    "public/market/return.svg",
    scene(at(-273, -173, orangeBox), 486, 370),
  );
  const tick = rep(3, (i) =>
    at(
      36,
      91 + i * 42,
      shape("M0 0H210", ink, 1.7) +
        line("M0 18H" + [92, 124, 99][i] + "M162 18H210", ink, 5),
    ),
  );
  const slip =
    shape("M0 0H278V256" + rep(14, (i) => "l-10 -10 -10 10") + "Z", cream, 3) +
    at(28, 28, logo, 0.94) +
    tick +
    at(
      36,
      216,
      rep(44, (i) => line("M" + i * 4.7 + " 0V16", ink, [2, 3, 1, 1][i % 4])),
    );
  const art =
    at(105, 14, group("rotate(8 140 140)", at(8, 9, slip) + slip)) +
    at(44, 53, group("rotate(-8 140 140)", slip)) +
    at(
      325,
      206,
      oval(0, 0, 55, 55, "#ff804a", 3) +
        oval(0, 0, 44, 44, "none", 2) +
        line("M-26 -3L-4 17L27 -19", ink, 8),
    );
  writeFileSync("public/market/receipt.svg", scene(at(0, 20, art), 448, 360));
  for (const k in market)
    writeFileSync("public/market/" + k + ".svg", scene(produce(k), 100, 100));
}
