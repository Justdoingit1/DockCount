import {Guest, owner, token} from "./guest.ts";
import {Problem} from "../../server/core.ts";
import {csv} from "../../server/csv.ts";
const json=(body,status=200,headers={})=>Response.json(body,{status,headers});
const notFound=()=>{throw new Problem("Unavailable.",404)};
const changed=()=>{throw new Problem("This order changed. Refresh and check the latest status.",409)};
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),n=>n.toString(16).padStart(2,"0")).join("");
async function read(request,max) {
  if (Number(request.headers.get("content-length"))>max) throw new Problem("File too large.",413);
  const stream=request.body?.getReader();
  if (!stream) throw new Problem("Empty request.",400);
  const parts=[];
  let size=0;
  for(;;) {
    const {done,value}=await stream.read();
    if(done) break;
    if((size+=value.length)>max){await stream.cancel();throw new Problem("File too large.",413)}
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
async function api(req,url,store) {
  const path=url.pathname;
  const get=req.method==="GET", post=req.method==="POST";
  if (path!=="/api/session"&&!path.startsWith("/api/sample/")) return notFound();
  if (!get&&(req.headers.get("origin")!==url.origin||req.headers.get("X-DockCount")!=="1"))
    throw new Problem("Invalid request origin.",403);
  const raw=req.headers.get("cookie")?.match(/(?:^|;\s*)__Host-guest=([0-9a-f]{64})(?:;|$)/)?.[1];
  const key=raw && await digest(raw);
  const row=key?await store.read(key):null;
  const guest=row?new Guest(JSON.parse(row.data)):null;
  const session=(g,headers={})=>json({mode:"public",user:null,sample:{csrf:g.data.csrf,order:g.view(g.data.order)}},200,headers);
  async function issue(reset) {
    const g=new Guest(), secret=token(), now=Date.now();
    await store.issue(row ? key : null,await digest(secret),now+3600000,JSON.stringify(g.data));
    const headers={"Set-Cookie":"__Host-guest="+secret+"; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=3600"};
    return reset?json({ok:true},200,headers):session(g,headers);
  }
  if(!guest){
    if(get&&path==="/api/session") return issue(false);
    throw new Problem("Your session expired. Refresh to continue.",401);
  }
  if(!get && req.headers.get("X-CSRF")!==guest.data.csrf) throw new Problem("Session changed. Please refresh.",403);
  const o=guest.data.order;
  // Commit an action and its attachment changes only at the revision read.
  async function persist(image,old) {
    if(!await store.persist(key,row.revision,JSON.stringify(guest.data),image,old)) changed();
  }
  if(post && path==="/api/sample/reset") return issue(true);
  const before=o.rev;
  if(get&&path==="/api/session"){
    if(url.searchParams.get("enter")==="1"&&!o.began&&o.end<=Date.now()&&["Approved","Expired"].includes(o.status)) return issue(false);
    await guest.tick(o.id);
    if(o.rev!==before) await persist();
    return session(guest);
  }
  const match=path.match(/^\/api\/sample\/orders\/([0-9a-f-]+)(?:\/(csv|photos\/[0-9]+|photo\/[a-f0-9-]+))?$/);
  if(!match||match[1]!==o.id) return notFound();
  const suffix=match[2]||"";
  if (!suffix && post) {
    if(!req.headers.get("content-type")?.startsWith("application/json")) throw new Problem("JSON required.",400);
    const payload=JSON.parse(new TextDecoder().decode(await read(req,16000)));
    if(!Number.isInteger(payload?.rev)||!payload?.cmd) throw new Problem("Check the delivery details.",400);
    await guest.act(o.id,owner,payload.rev,payload.cmd,o.id);
    const result=await guest.tick(o.id);
    await persist();
    return json(result);
  }
  if(get&&(!suffix||suffix==="csv")){
    const result=await guest.tick(o.id);
    if(o.rev!==before) await persist();
    return !suffix?json(result):new Response(csv(result),{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=DockCount-"+o.id.slice(0,8)+".csv"}});
  }
  const canEdit=o.acting==="receiver" && o.status==="Ready" && o.lots.every(l=>guest.usable(l));
  const photos=guest.data.photos;
  if(post&&suffix.startsWith("photos/")){
    const index=Number(suffix.slice(7));
    if(!canEdit||!o.lots[index]) throw new Problem("Evidence unavailable.",403);
    const bytes=await read(req,450000);
    if(req.headers.get("content-type")!=="image/jpeg"||bytes.length<64||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)
      throw new Problem("Choose a valid photo.",400);
    const old=photos[index],id=crypto.randomUUID();
    photos[index]=id;
    await persist({id,bytes},old);
    return json({key:id});
  }
  if(suffix.startsWith("photo/")){
    const id=suffix.slice(6), i=Object.keys(photos).find(i=>photos[i]===id);
    if(i===undefined) return notFound();
    if(req.method==="DELETE"&&canEdit){
      delete photos[i];
      await persist(null,id);
      return json({ok:true});
    }
    if(get&&(canEdit||o.lots[i].choice?.photo===id)) {
      const img=await store.photo(id,key);
      if(img) return new Response(new Uint8Array(img),{headers:{"Content-Type":"image/jpeg","Content-Security-Policy":"default-src 'none'; sandbox"}});
    }
  }
  return notFound();
}
export async function handle(req,store){
  const url=new URL(req.url);
      let res;
      try {res=await api(req,url,store)}
      catch(e){
        res=e instanceof Problem?json({error:e.message},e.status):
          e?.name==="ZodError"||e instanceof SyntaxError?json({error:"Check the delivery details."},400):
          json({error:"We couldn’t load the delivery. Please refresh."},503);
      }
      res.headers.set("Cache-Control","private, no-store");
      res.headers.set("X-Content-Type-Options","nosniff");
      return res;
}
