// Run on the public judge service only. Uses two disposable sessions and the
// public cover picture. No private orders or Fiber RPC calls.
import {chromium,request} from "playwright";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const baseURL=new URL(process.argv[2]).origin;
const a=await request.newContext({baseURL}), b=await request.newContext({baseURL});
assert.equal((await (await a.get("/healthz")).json()).mode,"public");
const {sample}=await (await a.get("/api/session")).json();
await b.get("/api/session");
const p="/api/sample/orders/"+sample.order.id;
const headers={"X-CSRF":sample.csrf, "X-DockCount":"1",Origin:baseURL};
let rev=sample.order.rev;
async function send(cmd){
  const r=await a.post(p,{headers,data:{cmd,rev}});
  assert.equal(r.status(),200,cmd.type+" returned "+r.status());
  const next=await r.json();
  rev=next.rev;
  return next;
}
await send({type:"role",role:"receiver"});
assert.equal((await send({type:"arrive"})).status,"Ready");
const bytes=readFileSync("public/review/cover.jpg");
const response=await a.post(p+"/photos/2",{data:bytes,headers:{...headers,"Content-Type":"image/jpeg"}});
assert.equal(response.status(),200,"Photo upload "+response.status());
const photo=(await response.json()).key;
const image=p+"/photo/"+photo;
const res=await a.get(image);
assert.equal(res.status(),200,"Photo read "+res.status());
assert.equal((await res.body()).equals(bytes),true);
assert.equal((await b.get(image)).status(),404);
const cmd={type:"confirm",choices:[{kind:"accept"},{kind:"accept"},{kind:"flag",reason:"Damaged",note:"Crushed corner",photo}]};
const stale=rev;
assert.deepEqual((await send(cmd)).lots.map(l=>l.state),["Paid","Paid","Held"]);
assert.equal((await a.post(p,{headers,data:{cmd,rev:stale}})).status(),409);
await send({type:"role",role:"supplier"});
assert.equal((await a.get(image)).status(),200);
assert.deepEqual((await send({type:"respond",index:2,answer:"return",reason:"Back on truck"})).lots.map(l=>l.state),["Paid","Paid","Released"]);
assert.match(await (await a.get(p+"/csv")).text(),/Crushed corner/);
assert.equal((await a.post("/api/sample/reset",{headers,data:{}})).status(),200);
assert.equal((await a.get(image)).status(),404);
console.log("Guest photo, isolation, replay (409), return, export and reset passed.");
await a.dispose();await b.dispose();
const browser=await chromium.launch({channel:process.env.CHANNEL||"chrome",headless:true});
try{
  const page=await browser.newPage({baseURL});
  for (const url of ["/review/dockcount.mp4","/review/stream.mp4"]) {
    const result=await page.goto(url,{waitUntil:"domcontentloaded"});
    assert.ok([200,206].includes(result.status()));
    const film=page.locator("video");
    await film.evaluate(v=>{v.muted=true;v.play().catch(()=>{})});
    await page.waitForFunction(()=>document.querySelector("video")?.currentTime>0.15);
    const facts=await film.evaluate(v=>[v.videoWidth,v.videoHeight,v.duration]);
    assert.equal(Math.round(facts[2]),83);
    if(url.endsWith("dockcount.mp4"))assert.deepEqual(facts.slice(0,2),[1920,1080]);
    await film.evaluate(v=>{v.currentTime=68;v.play().catch(()=>{})});
    await page.waitForFunction(()=>{const v=document.querySelector("video");return v&&!v.paused&&!v.seeking&&v.currentTime>68.12});
    console.log(url,facts.join(" / "),"played and sought to 68s");
  }
  await page.goto("/receipts");
  await page.locator("a.ledgerRow").first().waitFor({state:"visible"});
  const links=await page.locator("a.ledgerRow").evaluateAll(nodes=>nodes.map(a=>a.getAttribute("href")));
  assert.deepEqual(links,[241,242,243,244,245].map(n=>"/receipts/DC-"+n));
  for (const url of links) {
    const response=await page.goto(url);
    assert.equal(response.status(),200);
    const heading=await page.locator("main.archive h2").first().innerText();
    assert.ok((await page.locator("main.archive").innerText()).includes(url.split("/").pop().replace("-"," ")));
    console.log(url,heading);
  }
}finally{await browser.close()}
