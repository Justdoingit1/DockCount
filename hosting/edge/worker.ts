import {handle} from "./http.ts";
import {home,review} from "./pages.ts";
const json=body=>Response.json(body);
function visits(db){
  const sql=(s,...args)=>db.prepare(s).bind(...args);
  return {
    read(key){return sql("SELECT data,revision FROM visits WHERE key=? AND expires>?",key,Date.now()).first()},
    async issue(old,key,expires,data){
      const batch=[sql("DELETE FROM visits WHERE key IN (SELECT key FROM visits WHERE expires<=? LIMIT 20)",Date.now())];
      if(old) batch.push(sql("DELETE FROM visits WHERE key=?",old));
      batch.push(sql("INSERT INTO visits(key,expires,revision,data) VALUES (?,?,1,?)",key,expires,data));
      await db.batch(batch);
    },
    async persist(key,revision,state,image,old){
    const update=sql("UPDATE visits SET data=?, revision=revision+1 WHERE key=? AND revision=? AND expires>?",state,key,revision,Date.now());
    const ops=[update];
    if(image) ops.push(sql("INSERT INTO photos(id,owner,content) SELECT ?,?,? WHERE changes()=1",image.id,key,image.bytes.buffer));
    if(old) ops.push(sql("DELETE FROM photos WHERE owner=? AND id=? AND changes()=1",key,old));
    const [result]=await db.batch(ops);
      return result.meta.changes===1;
    },
    photo(id,key){return sql("SELECT content FROM photos WHERE id=? AND owner=?",id,key).first("content")}
  }
}
// Static asset delivery on this host ignores Range. Use stable film URLs and
// return the exact requested bytes so Safari and the chapter buttons can seek.
async function movie(req,env,path) {
  const source=new URL("/media/"+path.split("/")[2],req.url);
  const range=req.headers.get("Range");
  try {
    const sourceRequest=new Request(source);
    const response=env.ASSETS?await env.ASSETS.fetch(sourceRequest):await fetch(sourceRequest);
    if(!response.ok || !response.headers.get("content-type")?.startsWith("video/mp4")) throw Error();
    const headers={"Content-Type":"video/mp4","Accept-Ranges":"bytes","Cache-Control":"private, max-age=3600","X-Content-Type-Options":"nosniff"};
    const size=Number(response.headers.get("content-length"));
    if(!range || req.method==="HEAD") {
      if(size) headers["Content-Length"]=String(size);
      return new Response(req.method==="HEAD"?null:response.body,{headers});
    }
    const data=await response.arrayBuffer(),length=data.byteLength;
    const match=range.match(/^bytes=(\d*)-(\d*)$/);
    if(!match||!(match[1]||match[2])) return new Response(data,{headers});
    const start=match[1]?Number(match[1]):Math.max(0,length-Number(match[2]));
    const end=match[1]&&match[2]?Math.min(Number(match[2]),length-1):length-1;
    if(start>=length||start>end) return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+length}});
    headers["Content-Range"]="bytes "+start+"-"+end+"/"+length;
    headers["Content-Length"]=String(end-start+1);
    return new Response(new Uint8Array(data,start,end-start+1),{status:206,headers});
  } catch {
    return Response.redirect(source.href,302);
  }
}
export default {
  async fetch(req,env){
    const url=new URL(req.url), path=url.pathname;
    if(["/review/dockcount.mp4","/review/stream.mp4","/film/cartons.mp4","/film/cartons-mobile.mp4"].includes(path))
      return movie(req,env,path);
    if(path.startsWith("/api/")){
      return handle(req,visits(env.DB));
    }
    if(path==="/healthz")return json({mode:"public"});
    if(/^\/(app|orders)\/?$/.test(path))return new Response(null,{status:302,headers:{Location:"/try"}});
    if(/^\/(try|example|receipts(?:\/DC-\d+)?)\/$/.test(path))
      return new Response(null,{status:302,headers:{Location:path.slice(0,-1)+url.search}});
    if(path==="/review")return new Response(null,{status:302,headers:{Location:"/review/"}});
    const guide=path==="/review/"||path==="/review/index.html";
    if(guide || ["/","/index.html","/try","/receipts","/example"].includes(path)||/^\/receipts\/DC-\d+$/.test(path)){
      return new Response(req.method==="HEAD"?null:guide?review:home,{headers:{"Content-Type":"text/html; charset=utf-8","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Cache-Control":"no-cache","Content-Security-Policy":"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"}});
    }
    if(env.ASSETS) return env.ASSETS.fetch(req);
    return new Response("Not found",{status:404});
  }
};
