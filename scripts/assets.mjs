import { Resvg } from "@resvg/resvg-js";
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
const svg = (n) => readFileSync("public/brand/" + n + ".svg", "utf8");
for (const size of [16, 32, 48, 180, 192, 512]) {
  const art = new Resvg(svg("favicon"), {
    fitTo: { mode: "width", value: size },
  }).render();
  writeFileSync("public/icon-" + size + ".png", art.asPng());
}
const place = (n, x, y, w, h) =>
  svg(n).replace(/<svg[^>]+>/, (s) =>
    s
      .replace(/width="[^"]+"|height="[^"]+"/g, "")
      .replace(
        "<svg",
        '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"',
      ),
  );
const scene =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#102e29"/>' +
  place("dockcount-reverse", 60, 56, 200, 36) +
  place("three-lots", 546, 112, 630, 447) +
  '<text x="52" y="297" fill="#f7f5eb" font-family="DM Sans" font-size="68" letter-spacing="-4">Pay only for<tspan x="52" dy="74">what you </tspan><tspan fill="#ff713d">accept.</tspan></text></svg>';
writeFileSync(
  "public/social.png",
  new Resvg(scene, {
    font: {
      loadSystemFonts: false,
      fontFiles: [
        "public/fonts/DMSans_400Regular.ttf",
        "public/fonts/DMMono_400Regular.ttf",
      ],
    },
  })
    .render()
    .asPng(),
);
