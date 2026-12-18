// Run from PowerShell or a terminal. The optional workspace argument points to a private lab.
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
process.chdir(dirname(fileURLToPath(import.meta.url)));
const [mode = "public", workspace] = process.argv.slice(2);
if (!["demo", "fiber", "public", "nodes"].includes(mode))
  throw Error("Choose demo, public, nodes or fiber.");
const lab = resolve(workspace || ".devnet");
process.env.DOCK_LAB = lab;
if (mode === "nodes") {
  const deps = resolve(lab, "pylibs");
  if (existsSync(deps)) process.env.PYTHONPATH = deps;
  const result = spawnSync(
    process.env.PYTHON || "python",
    ["-u", "scripts/devnet.py"],
    { stdio: "inherit", windowsHide: true },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} else {
  if (!existsSync("node_modules/express/package.json"))
    throw Error("Run npm ci first.");
  if (!existsSync("dist/index.html")) throw Error("Run npm run build first.");
  if (mode === "fiber") {
    process.loadEnvFile(resolve(lab, "access.env"));
    process.loadEnvFile(resolve(lab, "fiber.env"));
  }
  process.env.MODE = mode;
  process.env.PORT =
    process.env.DOCK_PORT ||
    String({ demo: 4317, fiber: 4318, public: 4319 }[mode]);
  process.env.DATA_DIR = workspace ? resolve(lab, "data") : ".data";
  process.env.SITE_URL = "http://127.0.0.1:" + process.env.PORT;
  await import("./server/main.ts");
}
