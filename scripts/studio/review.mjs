// Render from the original connected recording. No credentials or RPC access.
import { Resvg } from "@resvg/resvg-js";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { score } from "./review-score.mjs";
const target = resolve("public/review"),
  dir = process.env.STUDIO_OUT || join(tmpdir(), "dockcount-review");
mkdirSync(target, { recursive: true });
mkdirSync(dir, { recursive: true });
const work = (n) => join(dir, n);
const input = "public/film/walkthrough.mp4";
assert.equal(
  createHash("sha256").update(readFileSync(input)).digest("hex"),
  "f932549ea59184e8e2b33d7b3c1d132039161f86a33bb907b96bd3087ee7f63e",
);
const evidence = JSON.parse(readFileSync("docs/evidence/recording-247.json"));
assert.equal(evidence.order, "DC 247");
assert.equal(evidence.retry, 409);
assert.deepEqual(
  evidence.lots.map((v) => [v.name, v.amount, v.invoice, v.payment, v.fee]),
  [
    ["Tomatoes", "1000000000", "Paid", "Success", "0"],
    ["Cucumbers", "1000000000", "Paid", "Success", "0"],
    ["Peppers", "1000000000", "Cancelled", "Failed", "0"],
  ],
);
assert.equal(
  evidence.events.filter((e) => e.message.includes("Received/Inflight")).length,
  3,
);
const fonts = {
  loadSystemFonts: false,
  fontFiles: ["DMSans_400Regular", "DMSans_700Bold", "DMMono_400Regular"].map(
    (n) => "public/fonts/" + n + ".ttf",
  ),
};
const body = (n) =>
  readFileSync("public/brand/" + n + ".svg", "utf8")
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "");
const mark = body("dockcount-reverse");
const view = readFileSync("public/brand/three-lots.svg", "utf8").match(
  /viewBox="([^"]+)"/,
)[1];
const art = (x, y, w, h) =>
  '<svg x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" viewBox="' +
  view +
  '">' +
  // Change only the carton reference's final outlined digit in this DC 247 title.
  body("three-lots").replaceAll(
    'translate(111.00 97) scale(0.01 -0.01)" d="M70 0V76H251V601L80 568V632L279 700H335V76H526V0Z',
    'translate(111.00 97) scale(0.01 -0.01)" d="M60 700H548V625L245 0H144L454 619H60Z',
  ) +
  "</svg>";
const ink = "#102e29",
  paper = "#f7f5eb",
  orange = "#ff824e",
  pale = "#c4d9cb";
function line(x, y, s, t, color = paper, mono = false, bold = false) {
  return (
    '<text x="' +
    x +
    '" y="' +
    y +
    '" fill="' +
    color +
    '" font-family="' +
    (mono ? "DM Mono" : "DM Sans") +
    '" font-size="' +
    s +
    '" font-weight="' +
    (bold ? 700 : 400) +
    '" letter-spacing="' +
    (mono ? 0 : s > 40 ? -s * 0.047 : -0.55) +
    '">' +
    t +
    "</text>"
  );
}
const lines = (x, y, s, text, step, color = paper) =>
  text
    .split("|")
    .map((v, i) => line(x, y + i * step, s, v, color))
    .join("");
const logo = (x, y, s) =>
  '<g transform="translate(' +
  x +
  " " +
  y +
  ") scale(" +
  s +
  ')">' +
  mark +
  "</g>";
const rule = (x, y, w, h = 2, c = "#3c5b50") =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="' +
  c +
  '"/>';
const intro =
  logo(96, 84, 1.54) +
  line(99, 314, 31, "GROCERY RECEIVING   /   DC 247", pale, true) +
  lines(94, 458, 112, "One crushed|carton.", 111) +
  line(94, 706, 93, "Who gets paid?", orange) +
  lines(
    99,
    866,
    42,
    "The owner is away. The supplier needs|payment for the two good cartons.",
    56,
  ) +
  art(922, 157, 948, 760);
const end =
  logo(96, 84, 1.5) +
  line(98, 313, 30, "DC 247    /    FINAL RECEIPT", pale, true) +
  lines(91, 463, 103, "Two lots paid.|One returned.", 109) +
  line(97, 696, 48, "Nothing left on hold.", orange) +
  rule(98, 780, 1724) +
  lines(
    98,
    876,
    39,
    "This recording used two local Fiber nodes and development balances.|The public walkthrough simulates payments. The five saved receipts are separate runs.",
    55,
  ) +
  [
    ["Supplier paid", "20 CKB"],
    ["Released to shop", "10 CKB"],
    ["Still held", "0 CKB"],
    ["Routing fees", "0 CKB"],
  ]
    .map(
      ([k, v], i) =>
        rule(1004, 298 + i * 100, 812) +
        line(1008, 365 + i * 100, 38, k) +
        line(1600, 365 + i * 100, 42, v, paper, true),
    )
    .join("");
const cards = [
  [0, "", intro],
  [
    4,
    "SHOP OWNER",
    "Set a limit|of 30 CKB.",
    "Only Mia can receive|this order. The owner|sets the supplier, prices|and delivery window.",
    "Approval sends nothing.",
  ],
  [
    11,
    "RECEIVER",
    "The truck|arrives.",
    "Mia confirms arrival.|DockCount requests|a separate Fiber hold|for each carton.",
    "3 cartons at 10 CKB",
  ],
  [
    19,
    "SUPPLIER",
    "Can we|unload?",
    "Orchard Supply can|see all three holds.|Each invoice is received|and payment is in flight.",
    "30 CKB reserved",
  ],
  [
    24,
    "RECEIVER",
    "Keep the|good ones.",
    "Mia checks the tomatoes|and cucumbers. She can|accept either carton at|the agreed price.",
    "No wallet key needed.",
  ],
  [
    31,
    "RECEIVER",
    "A corner|is crushed.",
    "Mia flags the peppers|and records the damage.|Only this carton needs|a supplier decision.",
    "10 CKB in question",
  ],
  [
    36,
    "RECEIVER",
    "Confirm|20 CKB.",
    "Mia reviews the exact|amount and payee.|DockCount settles only|the two accepted lots.",
    "2 independent invoices",
  ],
  [
    43,
    "SUPPLIER",
    "Payment|comes first.",
    "Both accepted lots have|settled. The supplier can|review the damaged carton|with 20 CKB already paid.",
    "10 CKB still held",
  ],
  [
    50,
    "SUPPLIER",
    "Take the|carton back.",
    "The supplier agrees to|the return. DockCount|cancels the original hold|and checks both nodes.",
    "No refund transfer",
  ],
  [
    57,
    "SHOP OWNER",
    "One shared|receipt.",
    "Orchard Supply keeps|20 CKB. The remaining|10 CKB is available to|the shop again.",
    "0 CKB still held",
  ],
  [
    63,
    "AUDIT HISTORY",
    "What if Mia|taps twice?",
    "We sent the original|confirmation again.|DockCount rejected it|with HTTP 409.",
    "No second payment",
  ],
  [
    68,
    "NODE RECORDS",
    "Check both|sides.",
    "Two invoices show Paid|and both payments show|Success. The cancelled|one shows Failed on|the buyer’s node.",
    "3 distinct references",
  ],
  [75, "", end],
];
const length = 83;
const render = (i, svg) => {
  const img = new Resvg(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">' +
      rule(0, 0, 1920, 1080, ink) +
      svg +
      "</svg>",
    { font: fonts },
  ).render();
  writeFileSync(work(i + ".png"), img.asPng());
};
const transcript = [];
for (const [i, [start, label, title, copy, footer]] of cards.entries()) {
  const time = (t) =>
    String(Math.floor(t / 60)).padStart(2, "0") +
    ":" +
    String(t % 60).padStart(2, "0") +
    ".000";
  const cap =
    i === 0
      ? "The shop owner is away. One carton arrives crushed. Who gets paid?"
      : start === 75
        ? "DC 247 used two local Fiber nodes. The public walkthrough simulates payments."
        : label + " · " + title + " " + copy + " " + footer;
  transcript.push(
    time(start) +
      " --> " +
      time(cards[i + 1]?.[0] ?? length) +
      "\n" +
      cap.replaceAll("|", " "),
  );
  if (!label) {
    render(i, title);
    continue;
  }
  render(
    i,
    logo(54, 72, 1.1) +
      rule(56, 171, 404) +
      line(56, 253, 25, label, orange, true) +
      lines(52, 375, 69, title, 74) +
      lines(55, 550, 31, copy, 43) +
      rule(56, 832, 404) +
      line(56, 890, 26, footer, orange, true) +
      line(56, 994, 21, "DC 247 / LOCAL FIBER RUN", pale, true),
  );
}
writeFileSync(
  join(target, "chapters.vtt"),
  "WEBVTT\n\n" + transcript.join("\n\n") + "\n",
);
if (process.argv.includes("--proof")) process.exit();
score(work("bed.pcm"), length);
const run = (args) =>
  execFileSync(
    process.env.FFMPEG || "ffmpeg",
    ["-hide_banner", "-loglevel", "error", "-y", ...args],
    { stdio: "inherit", windowsHide: true },
  );
const list = cards
  .map(
    ([start], i) =>
      "file '" +
      i +
      ".png'\nduration " +
      ((cards[i + 1]?.[0] ?? length) - start),
  )
  .join("\n");
writeFileSync(
  work("shots.txt"),
  list + "\nfile '" + (cards.length - 1) + ".png'\n",
);
run([
  "-f",
  "concat",
  "-safe",
  "0",
  "-i",
  work("shots.txt"),
  "-i",
  input,
  "-f",
  "s16le",
  "-ar",
  "48000",
  "-ac",
  "2",
  "-i",
  work("bed.pcm"),
  "-filter_complex_threads",
  "2",
  "-filter_complex",
  "[0:v]fps=25,format=yuv420p[bg];[bg][1:v]overlay=x=510:y=80:enable='between(t,4,74.98)':eof_action=pass[v]",
  "-map",
  "[v]",
  "-map",
  "2:a",
  "-t",
  String(length),
  "-c:v",
  "libx264",
  "-threads",
  "3",
  "-preset",
  "superfast",
  "-crf",
  "15",
  "-pix_fmt",
  "yuv420p",
  "-c:a",
  "aac",
  "-b:a",
  "160k",
  "-movflags",
  "+faststart",
  work("dockcount.mp4"),
]);
run([
  "-i",
  work("0.png"),
  "-frames:v",
  "1",
  "-q:v",
  "2",
  join(target, "cover.jpg"),
]);
writeFileSync(
  join(target, "dockcount.mp4"),
  readFileSync(work("dockcount.mp4")),
);
// Put a keyframe at each chapter for fast seeks, even with software decoding.
run([
  "-threads",
  "3",
  "-i",
  work("dockcount.mp4"),
  "-vf",
  "scale=1280:720:flags=lanczos",
  "-filter_threads",
  "2",
  "-c:v",
  "libx264",
  "-preset",
  "ultrafast",
  "-tune",
  "stillimage",
  "-threads",
  "3",
  "-crf",
  "18",
  "-force_key_frames",
  cards.map((c) => c[0]).join(","),
  "-g",
  "75",
  "-pix_fmt",
  "yuv420p",
  "-an",
  "-movflags",
  "+faststart",
  join(target, "stream.mp4"),
]);
