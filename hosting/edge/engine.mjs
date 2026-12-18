import {cpSync,readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
export function prepareEngine(src) {
  for(const file of ["shared/model.ts","server/csv.ts","hosting/edge/guest.ts","hosting/edge/http.ts"]) cpSync(file,join(src,file));
// Compile the same decisions and hold processing as the Node service, without
// bundling the private store, credentials, RPC client or any node dependency.
const raw = readFileSync("server/service.ts","utf8").replaceAll("\r\n","\n");
function part(start,end) {
  const a=raw.indexOf(start), b=raw.indexOf(end,a+start.length);
  if (a<0||b<0) throw Error("Missing service boundary "+start);
  return raw.slice(a,b);
}
const engine = [
  'import {amount,names,pad,action,sum} from "../shared/model.ts";',
  'class InvalidTerms extends Error {}',
  part("export class Problem","type Job ="),
  'export const margin = 7000;',
  'export class Core {',
  part("  access(id:", "  view(o:"),
  part("  async act(", "  photo(id:"),
  part("  usable(l:", "  busy = false;"), '}'
].join("\n");
writeFileSync(join(src,"server/core.ts"), engine);
}
