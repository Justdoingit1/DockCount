// Rebuild the silent DC 241 film from the included storyboard and recorded receipt.
// Run from DockCount/ with Node, the locked packages and FFmpeg installed.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";

const src = "scripts/studio/story";
const temp = process.env.STUDIO_OUT || join(tmpdir(), "dockcount-carton-edit");
const target = process.env.FILM_DIR || "public/film";
mkdirSync(target, { recursive: true });
mkdirSync(temp, { recursive: true });
const file = (n) => join(temp, n);
const receipt = JSON.parse(readFileSync("client/receipts.json")).find(
  (r) => r.order.id === "DC-241",
).order;
const proof = JSON.parse(readFileSync("docs/evidence/recording.json"));
const facts = (x) =>
  x.lots.map(({ name, amount, invoice, payment, reference }) => [
    name,
    amount,
    invoice,
    payment,
    reference,
  ]);
assert.deepEqual(facts(receipt), facts(proof));
assert.deepEqual(
  receipt.lots.map((l) => [l.name, l.state, l.invoice, l.payment]),
  [
    ["Tomatoes", "Paid", "Paid", "Success"],
    ["Cucumbers", "Paid", "Paid", "Success"],
    ["Peppers", "Released", "Cancelled", "Failed"],
  ],
);
const unit = (n) => Number(BigInt(n) / 100000000n);
const [a, b, c] = receipt.lots.map((l) => unit(l.amount));
const paid = a + b;
assert.equal(a + b + c, unit(proof.approved));
assert.equal(a, b);
assert.equal(b, c);
const font = {
  loadSystemFonts: false,
  fontFiles: [
    "public/fonts/DMSans_400Regular.ttf",
    "public/fonts/DMSans_700Bold.ttf",
    "public/fonts/DMMono_400Regular.ttf",
  ],
};
const logo = readFileSync("public/brand/dockcount-reverse.svg", "utf8")
  .replace(/<svg[^>]*>/, "")
  .replace("</svg>", "");
const paper = "#fffdf4",
  ink = "#0a2923";
const img = (name, body, w = 1920, h = 1080) => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '" viewBox="0 0 ' +
    w +
    " " +
    h +
    '">' +
    body +
    "</svg>";
  assert.ok(body && body.includes("<"), "Empty graphic " + name);
  const f = file(name + ".png");
  writeFileSync(f, new Resvg(svg, { font }).render().asPng());
  return f;
};
const txt = (x, y, sz, str, color = paper, weight = 700, anchor = "middle") =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-family="DM Sans" font-weight="' +
  weight +
  '" fill="' +
  color +
  '" font-size="' +
  sz +
  '" text-anchor="' +
  anchor +
  '" letter-spacing="' +
  -sz * 0.033 +
  '">' +
  str +
  "</text>";
const tag = (x, y, t, kind) => {
  const wide = t.length > 6;
  const width = wide ? 386 : kind ? 310 : 296;
  const glyph =
    kind === "paid"
      ? '<path d="M-117 -1l14 14 27-31" stroke="#bcefc8" fill="none" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>'
      : kind === "flag"
        ? '<path d="M-77 15V1Q-77-12-91-12H-119M-103-28L-120-12-103 5" stroke="#ffc5ac" stroke-linecap="round" stroke-linejoin="round" stroke-width="8" fill="none"/>'
        : "";
  return (
    '<g transform="translate(' +
    x +
    " " +
    y +
    ')"><rect x="' +
    -width / 2 +
    '" y="-49" width="' +
    width +
    '" height="98" rx="16" fill="' +
    (kind === "flag" ? "#873419" : kind === "paid" ? "#115837" : ink) +
    '" fill-opacity=".96" stroke="#ffffff55" stroke-width="2"/>' +
    (wide ? '<g transform="translate(-38 0)">' + glyph + "</g>" : glyph) +
    txt(kind ? 28 : 0, 20, 57, t) +
    "</g>"
  );
};
const banner = (s, size = 69) =>
  '<defs><linearGradient id="f" x2="0" y2="1"><stop stop-color="#051913" stop-opacity="0"/><stop offset=".67" stop-color="#041712" stop-opacity=".86"/><stop offset="1" stop-color="#03130f" stop-opacity=".97"/></linearGradient></defs><rect y="710" width="1920" height="370" fill="url(#f)"/>' +
  txt(960, 1005, size, s);
const focus =
  '<g transform="translate(930 714)" stroke="#ff8758" stroke-linecap="round" fill="none" stroke-width="11"><path d="M-157-56v-58h58M-157 56v58h58M157-56v-58H99M157 56v58H99"/></g>';
const phoneScreen = (frame) => {
  const reveal = Math.min(1, frame / 10),
    amount = Math.min(1, Math.max(0, (frame - 5) / 9));
  return (
    '<rect x="609" y="41" width="443" height="916" rx="55" fill="' +
    ink +
    '"/><g transform="translate(711 109) scale(1.05)">' +
    logo +
    "</g>" +
    txt(830, 235, 37, "Orchard Supply", "#d7e3d8", 400) +
    '<circle cx="830" cy="337" r="' +
    (50 + 9 * reveal) +
    '" opacity="' +
    reveal +
    '" fill="#9ce4b0"/><path stroke-dasharray="88" stroke-dashoffset="' +
    88 * (1 - reveal) +
    '" d="M801 336l20 19 36-41" stroke="' +
    ink +
    '" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<g opacity="' +
    amount +
    '" transform="translate(0 ' +
    27 * (1 - amount) +
    ')">' +
    txt(830, 503, 94, paid + " CKB") +
    txt(830, 567, 45, "Received", "#b4ecc1") +
    "</g>" +
    '<path d="M658 620H1000" stroke="#476b5e" stroke-width="2"/>' +
    txt(830, 696, 40, "From Market Lane", paper, 400) +
    txt(830, 762, 34, receipt.ref, "#c1dbcb", 400)
  );
};
for (let i = 0; i <= 14; i++)
  img("phone" + String(i).padStart(2, "0"), phoneScreen(i), 1672, 941);
for (const [name, left, top] of [
  ["order", 2, 2],
  ["handoff", 838, 2],
  ["truck", 2, 472],
  ["kept", 838, 472],
]) {
  await sharp(join(src, "return-story.png"))
    .extract({ left, top, width: 830, height: 466 })
    .png()
    .toFile(file(name + ".png"));
}
await sharp("public/film/inspection.png")
  .extract({ left: 0, top: 134, width: 1536, height: 864 })
  .png()
  .toFile(file("damage.png"));
// All shot lengths are specified in frames, at 25fps. The visual payment
// precedes the return, just as it did in the signed-in workflow.
const cuts = [
  [
    "order",
    68,
    unit(proof.approved) + " CKB reserved on arrival.",
    1,
    1.038,
    0.5,
    0.52,
    [
      [0.15, tag(364, 667, a + " CKB")],
      [0.33, tag(947, 667, b + " CKB")],
      [0.51, tag(1550, 667, c + " CKB")],
    ],
  ],
  [
    "damage",
    62,
    "The pepper carton is crushed.",
    1.02,
    1.245,
    0.47,
    0.72,
    [[0.3, focus]],
  ],
  [
    "kept",
    65,
    "Only the peppers stay on hold.",
    1.06,
    1,
    0.5,
    0.55,
    [
      [0.25, tag(535, 660, "Accepted", "paid")],
      [0.47, tag(1390, 660, "Accepted", "paid")],
    ],
  ],
  [
    "phone-shot",
    80,
    "The supplier receives " + paid + " CKB.",
    1.17,
    1.29,
    0.5,
    0.39,
    [],
  ],
  ["handoff", 62, "The supplier agrees to a return.", 1.085, 1, 0.5, 0.6, []],
  [
    "truck",
    63,
    "The driver takes the peppers back.",
    1.02,
    1.105,
    0.42,
    0.52,
    [],
  ],
  [
    "order",
    90,
    "The shop keeps the final " + c + " CKB.",
    1.02,
    1,
    0.5,
    0.54,
    [
      [0, tag(362, 604, "Paid", "paid")],
      [0, tag(948, 604, "Paid", "paid")],
      [0.15, tag(1554, 604, "Returned", "flag")],
    ],
  ],
];
assert.equal(
  cuts.reduce((a, c) => a + c[1], 0),
  490,
);
const run = (args) =>
  execFileSync(
    process.env.FFMPEG || "ffmpeg",
    ["-hide_banner", "-loglevel", "error", "-y", ...args],
    { windowsHide: true, stdio: "inherit" },
  );
const encode = [
  "-an",
  "-c:v",
  "libx264",
  "-pix_fmt",
  "yuv420p",
  "-threads",
  "4",
  "-preset",
  "veryfast",
  "-movflags",
  "+faststart",
];
for (const [
  i,
  [name, count, copy, start, end, x, y, badges],
] of cuts.entries()) {
  const clip = file("dc241-" + i + ".mp4");
  if (
    process.argv.includes("--reuse") &&
    !process.argv.includes("--shot=" + i) &&
    existsSync(clip)
  )
    continue;
  const layers = [[0, banner(copy, copy.length > 34 ? 68 : 75)], ...badges];
  const inputs = layers.flatMap(([, body], j) => [
    "-threads",
    "1",
    "-i",
    img("title-" + i + "-" + j, body),
  ]);
  const phone = name === "phone-shot";
  const camera =
    "scale=4800:2700:flags=lanczos,zoompan=z='" +
    start +
    "+(" +
    end +
    "-" +
    start +
    ")*on/" +
    (count - 1) +
    "':x='(iw-iw/zoom)*" +
    x +
    "':y='(ih-ih/zoom)*" +
    y +
    "':d=" +
    (phone ? 1 : count) +
    ":s=1920x1080:fps=25,setsar=1";
  const effects = layers.map(
    ([at], j) =>
      "[" +
      j +
      ":x][" +
      (j + (phone ? 2 : 1)) +
      ":v]overlay=x=0:y=" +
      (j ? "'max(0,1-(t-" + at + ")/0.18)*17'" : "0") +
      ":enable='gte(t," +
      at +
      ")'[" +
      (j + 1) +
      ":x]",
  );
  const graph =
    (phone ? "[0:v][1:v]overlay=0:0," : "[0:v]") +
    camera +
    "[0:x];" +
    effects.join(";");
  console.log("Shot", i + 1, copy);
  run([
    ...(phone
      ? [
          "-loop",
          "1",
          "-framerate",
          "25",
          "-i",
          join(src, "phone.png"),
          "-framerate",
          "25",
          "-i",
          file("phone%02d.png"),
        ]
      : ["-i", file(name + ".png")]),
    ...inputs,
    "-filter_complex_threads",
    "2",
    "-filter_complex",
    graph,
    "-map",
    "[" + layers.length + ":x]",
    "-frames:v",
    String(count),
    ...encode,
    "-crf",
    "15",
    clip,
  ]);
}
writeFileSync(
  file("cuts.txt"),
  cuts.map((_, i) => "file 'dc241-" + i + ".mp4'").join("\n"),
);
const master = resolve(process.argv[2] || "DockCount-DC241.mp4");
run([
  "-f",
  "concat",
  "-safe",
  "0",
  "-i",
  file("cuts.txt"),
  "-c",
  "copy",
  "-movflags",
  "+faststart",
  master,
]);
const input = ["-threads", "3", "-i", master];
for (const [name, w, q] of [
  ["cartons", 1440, 20],
  ["cartons-mobile", 960, 21],
]) {
  const base = join(target, name);
  run([
    ...input,
    "-vf",
    "scale=" + w + ":-2:flags=lanczos",
    ...encode,
    "-crf",
    String(q),
    base + ".mp4",
  ]);
  run([
    "-ss",
    "0.96",
    "-i",
    base + ".mp4",
    "-frames:v",
    "1",
    "-q:v",
    "2",
    base + ".jpg",
  ]);
}
run([
  ...input,
  "-vf",
  "scale=1024:576",
  "-an",
  "-c:v",
  "libvpx-vp9",
  "-threads",
  "4",
  "-row-mt",
  "1",
  "-cpu-used",
  "6",
  "-crf",
  "29",
  "-b:v",
  "0",
  join(target, "cartons.webm"),
]);
