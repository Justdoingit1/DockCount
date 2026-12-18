import { getDatabase } from "@netlify/database";
import { handle } from "../../server.mjs";
import { visits } from "../../postgres.mjs";
export const config = { path: ["/api/*", "/healthz", "/app", "/orders"] };
export default async function guest(request) {
  const url = new URL(request.url);
  if (url.pathname === "/healthz") return Response.json({mode:"public"});
  if (/^\/(app|orders)\/?$/.test(url.pathname))
    return new Response(null,{status:302,headers:{Location:"/try","Cache-Control":"no-store"}});
  if (url.pathname === "/api/session" || url.pathname.startsWith("/api/sample/")) {
    const {sql}=getDatabase();
    return handle(request,visits(sql));
  }
  return Response.json({error:"Unavailable."},{status:404,headers:{"Cache-Control":"private, no-store"}});
}
