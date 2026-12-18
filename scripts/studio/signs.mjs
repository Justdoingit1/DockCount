import { readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { fonts } from "./film.mjs";
const ink = "#103f35",
  orange = "#fd5c23",
  cream = "#fff5da",
  out = process.env.STUDIO_OUT || "../../work/studio";
const logo = readFileSync("public/brand/dockcount-ink.svg", "utf8")
  .replace(/^<svg[^>]*>/, "")
  .replace("</svg>", "");
const sign = (title, size, color = ink) =>
  '<text x="512" y="' +
  (128 + size * 0.34) +
  '" fill="' +
  color +
  '" font-family="DM Sans" font-size="' +
  size +
  '" font-weight="700" text-anchor="middle">' +
  title +
  "</text>";
const panels = [
  '<g transform="translate(58 48) scale(4)">' + logo + "</g>",
  sign("Market Lane", 149, cream),
  ...["TOMATOES", "CUCUMBERS", "PEPPERS"].map((s, i) =>
    sign(s, [160, 132, 174][i], ["#b63923", ink, "#ba5016"][i]),
  ),
  sign("OPEN", 200, cream),
  sign("ORCHARD SUPPLY", 100, ink),
  sign("FRESH  •  LOCAL", 90, cream),
  sign("10 CKB", 195),
  sign("RETURN", 176, cream),
  sign("COFFEE", 180, cream),
  sign("MARKET", 174, cream),
];
const svg = (w, h, body) =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="' +
  w +
  '" height="' +
  h +
  '">' +
  body +
  "</svg>";
const atlas = svg(
  2048,
  2048,
  panels
    .map(
      (p, i) =>
        '<g transform="translate(' +
        (i % 2) * 1024 +
        " " +
        256 * Math.floor(i / 2) +
        ')">' +
        p +
        "</g>",
    )
    .join(""),
);
writeFileSync(
  out + "/signs.rgba",
  new Resvg(atlas, { font: fonts }).render().pixels,
);
