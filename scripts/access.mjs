import { randomBytes } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
const path = resolve(process.env.DOCK_LAB || ".devnet");
mkdirSync(path, { recursive: true, mode: 0o700 });
writeFileSync(
  resolve(path, "access.env"),
  ["OWNER", "MIA", "SAM", "ORCHARD"]
    .map((r) => "LOGIN_" + r + "=" + randomBytes(16).toString("hex"))
    .join("\n") + "\n",
  { flag: "wx", mode: 0o600 },
);
console.log(
  "Private login credentials generated in the lab directory. Keep access.env private.",
);
