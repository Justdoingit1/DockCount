// Run from the application root after vite build. The upload directory
// contains only the static public build, guest handler, and schema.
import {build} from "esbuild";
import {prepareEngine} from "../edge/engine.mjs";
import {cpSync, mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {join, resolve} from "node:path";
const site=resolve(process.argv[2]);
const origin=new URL(process.argv[3]).origin;
const src=resolve(site,"../compiled-guest");
mkdirSync(src,{recursive:true});
prepareEngine(src);
cpSync("dist",join(site,"public"),{recursive:true,filter:p=>!p.endsWith(".map")&&!/[\\/]film[\\/](inspection|lanes|poster|run|walkthrough|wide)\./.test(p)});
const page=join(site,"public/index.html");
writeFileSync(page,readFileSync(page,"utf8").replaceAll("__SITE__",origin));
const migration="20261217214200_guest_visits.sql";
for (const [from,to] of [["netlify.toml","netlify.toml"],["guest.mjs","netlify/functions/guest.mjs"],["postgres.mjs","postgres.mjs"],[migration,"netlify/database/migrations/"+migration]]) {
  cpSync("hosting/netlify/"+from,join(site,to));
}
writeFileSync(join(site,"package.json"),JSON.stringify({
  name:"dockcount",private:true,type:"module",dependencies:{"@netlify/database":"2.0.4"}
},null,2)+"\n");
await build({
  entryPoints:[join(src,"hosting/edge/http.ts")],outfile:join(site,"server.mjs"),
  format:"esm", platform:"node",target:"node22",minify:true,bundle:true,
  nodePaths:[resolve("node_modules")],legalComments:"none", logLevel:"info"
});
