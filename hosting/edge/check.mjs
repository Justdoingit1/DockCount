import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
const root=resolve(process.argv[2]);
const worker=(await import(pathToFileURL(root+"/dist/server/index.js"))).default;
const db=new DatabaseSync(":memory:");
db.exec(readFileSync(root+"/drizzle/0000_visits.sql","utf8"));
const DB={
 prepare(sql){const stmt=db.prepare(sql);return {bind(...args){
    const a=args.map(x=>x instanceof ArrayBuffer?new Uint8Array(x):x);
    return {first(k){const r=stmt.get(...a);return k?r?.[k]:r},
    run(){return {meta:stmt.run(...a)}}}
 }}},
 batch(arr){db.exec("BEGIN");try{const results=arr.map(s=>s.run());db.exec("COMMIT");return results}catch(e){db.exec("ROLLBACK");throw e}}
};
const origin=process.argv[3]||"https://guest.example";
async function visitor() {
 const call=async(path,method="GET",body,expect=200,headers={})=>{
    const r=await worker.fetch(new Request(origin+path,{method,headers:{Origin:origin,"X-DockCount":"1","content-type":"application/json",...h,...headers},body:body instanceof Uint8Array?body:JSON.stringify(body)}),{DB});
    if(r.status!==expect)throw Error(path+" "+r.status+" "+await r.text());
    return r;
 };
 const h={};
 const r=await call("/api/session");
 h.cookie=r.headers.get("set-cookie").split(";")[0];
 const {sample}=await r.json();
 h["X-CSRF"]=sample.csrf;
 return {call,order:sample.order,path:"/api/sample/orders/"+sample.order.id};
}
const a=await visitor(),b=await visitor(),p=a.path;
assert.notEqual(p,b.path);
await b.call(p,"GET",undefined,404);
await a.call("/api/private/orders","GET",undefined,404);
let rev=1;
async function send(cmd) {
 const r=await (await a.call(p,"POST",{rev,cmd})).json();
 rev=r.rev;return r;
}
await send({type:"role",role:"receiver"});
assert.equal((await send({type:"arrive"})).status,"Ready");
const bytes=readFileSync("public/review/cover.jpg");
const {key}=await (await a.call(p+"/photos/2","POST",bytes,200,{"content-type":"image/jpeg"})).json();
const img=p+"/photo/"+key;
assert.deepEqual(Buffer.from(await (await a.call(img)).arrayBuffer()),bytes);
await b.call(img,"GET",undefined,404);
const cmd={type:"confirm",choices:[{kind:"accept"},{kind:"accept"},{kind:"flag",reason:"Damaged",note:"Crushed corner",photo:key}]};
const stale=rev;
assert.deepEqual((await send(cmd)).lots.map(l=>l.state),["Paid","Paid","Held"]);
await a.call(p,"POST",{rev:stale,cmd},409);
await send({type:"role",role:"supplier"});
const r=await send({type:"respond",index:2,answer:"return",reason:"Return with driver"});
assert.deepEqual(r.lots.map(l=>l.state),["Paid","Paid","Released"]);
assert.match(await (await a.call(p+"/csv")).text(),/Crushed corner/);
await a.call("/api/sample/reset","POST",{});
assert.equal(db.prepare("SELECT count(*) AS n FROM photos").get().n,0);
console.log("Worker and migration passed guest isolation, evidence retrieval, split receipt, stale request, CSV and reset checks.");
