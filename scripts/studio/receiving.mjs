// Render local, licensed originals. See docs/Film.md for the source links.
import { mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const raw = resolve(process.argv[2] || "originals");
const master = resolve(process.argv[3] || "DockCount-Receiving-4K.mp4");
const dir = join(root, "public", "film");
mkdirSync(dir, { recursive: true });
function run(...args) {
  console.log(args.at(-1));
  execFileSync(
    process.env.FFMPEG || "ffmpeg",
    ["-hide_banner", "-loglevel", "error", "-y", ...args],
    { stdio: "inherit" },
  );
}

const h264 = (crf) => [
  "-an",
  "-c:v",
  "libx264",
  "-pix_fmt",
  "yuv420p",
  "-threads",
  "4",
  "-preset",
  "veryfast",
  "-crf",
  String(crf),
  "-movflags",
  "+faststart",
];
const shots = [
  [6994797, 0, 4.56, "eq=contrast=1.025:saturation=0.94:brightness=0.014"],
  [8428493, 9.0, 5.28, "eq=contrast=1.02:saturation=0.95"],
  [8428493, 17.04, 5.76, "eq=contrast=1.02:saturation=0.95"],
];
const clips = shots.flatMap(([id, s, d]) => [
  "-threads",
  "3",
  "-ss",
  String(s),
  "-t",
  String(d),
  "-i",
  join(raw, id + ".mp4"),
]);
const cuts = shots.map(
  ([, , , grade], i) =>
    "[" +
    i +
    ":v]fps=25,crop=3840:2160,setsar=1,setpts=PTS-STARTPTS," +
    grade +
    "[v" +
    i +
    "]",
);
if (!process.argv.includes("--web-only"))
  run(
    ...clips,
    "-filter_complex_threads",
    "2",
    "-filter_complex",
    cuts.join(";") + ";[v0][v1][v2]concat=n=3:v=1:a=0[out]",
    "-map",
    "[out]",
    ...h264(16),
    master,
  );
// On wide screens keep the action clear of the type at the left.
// Extend the out-of-focus left edge under the gradient on the two closeups.
const formats = [
  [
    "receiving",
    [
      "crop=3840:1920:0:0,scale=1920:960",
      "crop=3564:2160:0:0,scale=1584:960,pad=1920:960:336:0,fillborders=left=336:mode=reflect",
      "crop=3330:2160:0:0,scale=1480:960,pad=1920:960:440:0,fillborders=left=440:mode=reflect",
    ],
    22,
  ],
  [
    "receiving-portrait",
    [1460, 1020, 780].map(
      (left) => "crop=2160:2160:" + left + ":0,scale=864:864",
    ),
    21,
  ],
];
const webShots = shots.flatMap(([, , length], i) => [
  "-threads",
  "2",
  "-ss",
  String(shots.slice(0, i).reduce((t, shot) => t + shot[2], 0)),
  "-t",
  String(length),
  "-i",
  master,
]);
for (const [name, filters, quality] of formats) {
  const stem = join(dir, name);
  const framing = filters
    .map(
      (f, i) =>
        "[" + i + ":v]" + f + ",setsar=1,setpts=PTS-STARTPTS[v" + i + "]",
    )
    .join(";");
  run(
    ...webShots,
    "-filter_complex_threads",
    "3",
    "-filter_complex",
    framing + ";[v0][v1][v2]concat=n=3:v=1:a=0[out]",
    "-map",
    "[out]",
    ...h264(quality),
    stem + ".mp4",
  );
  run(
    "-ss",
    "0.96",
    "-threads",
    "2",
    "-i",
    stem + ".mp4",
    "-frames:v",
    "1",
    "-q:v",
    "3",
    stem + ".jpg",
  );
}
for (const [name] of formats) {
  const stem = join(dir, name);
  run(
    "-threads",
    "2",
    "-i",
    stem + ".mp4",
    "-vf",
    name === "receiving" ? "scale=1440:720" : "scale=720:720",
    "-an",
    "-c:v",
    "libvpx-vp9",
    "-threads",
    "4",
    "-row-mt",
    "1",
    "-tile-columns",
    "2",
    "-cpu-used",
    "5",
    "-crf",
    "31",
    "-b:v",
    "0",
    stem + ".webm",
  );
}

// Short tablet windows place the words below the frame. Preserve the
// entire 16:9 frame here, including the left side of the crate.
const compact = join(dir, "receiving-compact");
run(
  "-threads",
  "3",
  "-i",
  master,
  "-vf",
  "scale=1280:720:flags=lanczos",
  ...h264(21),
  compact + ".mp4",
);
run(
  "-ss",
  "0.96",
  "-threads",
  "2",
  "-i",
  compact + ".mp4",
  "-frames:v",
  "1",
  "-q:v",
  "3",
  compact + ".jpg",
);
run(
  "-threads",
  "2",
  "-i",
  compact + ".mp4",
  "-vf",
  "scale=960:540",
  "-an",
  "-c:v",
  "libvpx-vp9",
  "-threads",
  "4",
  "-row-mt",
  "1",
  "-tile-columns",
  "1",
  "-cpu-used",
  "6",
  "-crf",
  "31",
  "-b:v",
  "0",
  compact + ".webm",
);
