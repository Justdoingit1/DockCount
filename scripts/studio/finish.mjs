// Two camera gates, one score. The wide and phone files carry no burnt-in copy.
import { Resvg } from "@resvg/resvg-js";
import { fonts } from "./film.mjs";
import { writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const folder = process.env.STUDIO_OUT || "../../work/studio",
  path = "public/film/";
const captions = [
  "The shop orders three cartons at 10 CKB each.",
  "On arrival, the shop sets aside 10 CKB per carton.",
  "Mia finds bruised peppers in a crushed carton.",
  "She accepts two. The driver takes the peppers back.",
  "20 CKB paid to the supplier. 10 CKB released to the shop.",
];
for (const [i, str] of captions.entries()) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="680">
 <defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#041811" stop-opacity="0"/><stop offset=".69" stop-color="#031712" stop-opacity=".79"/><stop offset="1" stop-color="#031712" stop-opacity=".96"/></linearGradient></defs>
 <rect width="3840" height="680" fill="url(#fade)"/>
 <text x="1920" y="503" font-family="DM Sans" font-size="115" letter-spacing="-3.5" fill="#fff9e9" text-anchor="middle">${str}</text>
 </svg>`;
  writeFileSync(
    folder + "/line" + i + ".png",
    new Resvg(svg, { font: fonts }).render().asPng(),
  );
}
const run = (...args) => {
  const r = spawnSync(
    process.env.FFMPEG || "ffmpeg",
    ["-hide_banner", "-loglevel", "error", "-y", "-threads", "3", ...args],
    { stdio: "inherit", windowsHide: true },
  );
  if (r.status !== 0) throw Error("Film encoding stopped at " + args.at(-1));
  console.log(args.at(-1), new Date().toISOString());
};
const raw = folder + "/market-3840.mp4",
  wide = folder + "/market-2560.mp4",
  score = folder + "/score.wav";
const mp4 = (name, crf = 17) => [
  "-c:v",
  "libx264",
  "-threads",
  "4",
  "-preset",
  "veryfast",
  "-crf",
  String(crf),
  "-pix_fmt",
  "yuv420p",
  "-g",
  "90",
  "-keyint_min",
  "90",
  "-sc_threshold",
  "0",
  "-movflags",
  "+faststart",
  "-c:a",
  "aac",
  "-b:a",
  "192k",
  "-t",
  "18",
  path + name + ".mp4",
];
const make = (name, file, width, q = 17) =>
  run(
    "-i",
    file,
    "-i",
    score,
    "-vf",
    "scale=" + width + ":-2:flags=lanczos",
    ...mp4(name, q),
  );
if (!process.argv.includes("--web-only")) {
  run(
    "-i",
    raw,
    "-framerate",
    "5/18",
    "-start_number",
    "0",
    "-i",
    folder + "/line%d.png",
    "-i",
    score,
    "-filter_complex",
    "[0:v][1:v]overlay=0:H-h:eof_action=repeat[v]",
    "-map",
    "[v]",
    "-map",
    "2:a",
    ...mp4("delivery-4k", 16),
  );
  run(
    "-i",
    path + "delivery-4k.mp4",
    "-vf",
    "scale=1920:-2:flags=lanczos",
    ...mp4("delivery-hd", 17),
  );
}
if (!process.argv.includes("--master-only")) {
  make("inline-640", raw, 640);
  make("inline-1280", raw, 1280);
  make("orchard", wide, 1920);
  make("orchard-xl", wide, 2560);
  for (const [name, file, width] of [
    ["poster", raw, 1280],
    ["wide", wide, 1920],
  ])
    run(
      "-i",
      file,
      "-frames:v",
      "1",
      "-q:v",
      "2",
      "-vf",
      "scale=" + width + ":-2:flags=lanczos",
      "-threads",
      "1",
      path + name + ".jpg",
    );
  for (let i = 0; i < 5; i++)
    run(
      "-ss",
      String([1.17, 6.1, 9.12, 12.73, 17.6][i]),
      "-i",
      raw,
      "-vf",
      "scale=512:-2:flags=lanczos",
      "-frames:v",
      "1",
      "-q:v",
      "2",
      "-threads",
      "1",
      path + "chapter-" + i + ".jpg",
    );
  for (const [name, file, width] of [
    ["delivery", path + "delivery-hd.mp4", 1600],
    ["orchard", wide, 1536],
    ["market", raw, 1152],
  ]) {
    run(
      "-i",
      file,
      "-i",
      score,
      "-map",
      "0:v",
      "-map",
      "1:a",
      "-vf",
      "scale=" + width + ":-2",
      "-c:v",
      "libvpx-vp9",
      "-crf",
      "24",
      "-b:v",
      "0",
      "-row-mt",
      "1",
      "-threads",
      "4",
      "-deadline",
      "realtime",
      "-cpu-used",
      "5",
      "-g",
      "90",
      "-c:a",
      "libopus",
      "-t",
      "18",
      path + name + ".webm",
    );
  }
}
