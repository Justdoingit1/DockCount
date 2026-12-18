import { scene, van, cargo, lanes, inks } from "./art.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
const dest = "public/film";
mkdirSync(dest, { recursive: true });
for (const [name, art] of Object.entries({
  lanes: lanes(),
  truck: inks + van(),
  cartons: cargo,
})) {
  const wheelMotion =
    "<style>@media (prefers-reduced-motion:no-preference){.tire{animation:roll 1.65s cubic-bezier(.19,.66,.21,1) both}@keyframes roll{from{transform:rotate(147deg)}to{transform:rotate(0deg)}}}</style>";
  writeFileSync(
    dest + "/" + name + ".svg",
    scene(
      (name === "truck" ? wheelMotion : "") +
        '<g stroke-linecap="round" stroke-linejoin="round">' +
        art +
        "</g>",
      1100,
      842,
    ),
  );
}
