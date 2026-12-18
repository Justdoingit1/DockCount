import {prepareEngine} from "./engine.mjs";
// Usage from the app root after vite build: node hosting/edge/build.mjs <staging-directory> <https-origin>
import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { join, resolve } from "node:path";
const site = resolve(process.argv[2]);
const origin = new URL(process.argv[3]).origin;
const out = join(site, "dist");
const src = join(site, "source");
const html = p => readFileSync("dist/" + p, "utf8").replaceAll("__SITE__",origin);
mkdirSync(src, { recursive: true });
cpSync("dist",join(out,"client"),{recursive:true,filter:p=>!p.endsWith("index.html")&&!p.endsWith(".map")&&!/[\\/]film[\\/](inspection|lanes|poster|run|walkthrough|wide)\./.test(p)});
mkdirSync(join(out,"client/media"), {recursive:true});
for (const filename of ["review/dockcount.mp4","review/stream.mp4","film/cartons.mp4","film/cartons-mobile.mp4"]) {
  renameSync(join(out,"client",filename),join(out,"client/media",filename.split("/")[1]));
}
prepareEngine(src);
cpSync("hosting/edge/worker.ts",join(src,"hosting/edge/worker.ts"));
writeFileSync(join(src,"hosting/edge/pages.ts"),"export const home="+JSON.stringify(html("index.html"))+",review="+JSON.stringify(html("review/index.html"))+";\n");
await build({
  entryPoints:[join(src,"hosting/edge/worker.ts")],outfile:join(out,"server/index.js"),
  format:"esm", platform:"browser",target:"es2022",minify:true,bundle:true,
  nodePaths:[resolve("node_modules")],legalComments:"none", logLevel:"info"
});
writeFileSync(join(site,"package.json"),JSON.stringify({name:"dockcount-guest",private:true,type:"module"},null,2)+"\n");
const manifestPath=join(site,".openai/hosting.json");
const config=JSON.parse(readFileSync(manifestPath,"utf8"));
writeFileSync(manifestPath,JSON.stringify({...config,d1:"DB",r2:null},null,2)+"\n");
