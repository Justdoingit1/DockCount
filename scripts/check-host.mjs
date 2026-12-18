// Read-only verification of a public origin. No account, upload or order is created.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const origin = new URL(process.argv[2] || "http://127.0.0.1:4319");
assert(
  !origin.username &&
    !origin.password &&
    !origin.search &&
    !origin.hash &&
    origin.pathname === "/",
  "Use the bare site origin.",
);
assert(
  origin.protocol === "https:" ||
    (origin.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(origin.hostname)),
  "Use HTTPS for remote sites.",
);
const get = async (path, status = 200, headers = {}) => {
  const response = await fetch(new URL(path, origin), {
    headers,
    redirect: "manual",
    signal: AbortSignal.timeout(25000),
  });
  assert.equal(
    response.status,
    status,
    path + " returned HTTP " + response.status + " instead of " + status,
  );
  // Cloudflare sets its own bot-management cookie even on static assets.
  // Fail on every application cookie and avoid printing any secret values.
  const cookies = response.headers.getSetCookie().map((c) => c.split("=")[0]);
  assert.deepEqual(
    cookies.filter(
      (name) =>
        !(origin.hostname.endsWith(".chatgpt.site") && name === "__cf_bm"),
    ),
    [],
    "Unexpected session on " + path,
  );
  console.log(response.status, path);
  return response;
};
const digest = (data) => createHash("sha256").update(data).digest("hex");
assert.equal(
  (await (await get("/healthz")).json()).mode,
  "public",
  "Wrong service. Only share the public sample.",
);
// The CDN adds a per-request identifier in a trailing inline script. Keep
// comparing the complete app shell, including every script requested by it.
function shell(html) {
  if (!origin.hostname.endsWith(".chatgpt.site")) return html;
  return html.replace(
    /<script>[^<]*window\.__CF\$cv\$params=[^<]*\/cdn-cgi\/challenge-platform\/[^<]*<\/script>(?=<\/body>)/,
    "",
  );
}
const html = shell(await (await get("/")).text());
assert(html.includes('property="og:url" content="' + origin.origin + "/"));
for (const path of ["/try", "/try/", "/receipts", "/receipts/DC-241"])
  assert.equal(
    digest(shell(await (await get(path)).text())),
    digest(html),
    path,
  );
for (const path of html.match(/\/assets\/[\w.-]+\.(?:css|js)/g) || []) {
  const res = await get(path);
  assert.match(res.headers.get("content-type"), /css|javascript/);
  await res.arrayBuffer();
}
for (const path of ["/app", "/app/", "/orders", "/orders/"])
  assert.equal((await get(path, 302)).headers.get("location"), "/try");
assert.deepEqual(
  (await get("/api/private/orders", 404)).headers
    .get("cache-control")
    ?.split(",")
    .map((value) => value.trim())
    .sort(),
  ["no-store", "private"],
);
const guide = await (await get("/review/")).text();
assert(
  guide.includes("dockcount.mp4") &&
    guide.includes("dc247.json") &&
    guide.includes("simulates payments"),
);
for (const path of [
  "dc247.json",
  "chapters.vtt",
  "cover.jpg",
  "review.js",
  "review.css",
]) {
  const data = await (await get("/review/" + path)).arrayBuffer();
  assert.equal(
    digest(new Uint8Array(data)),
    digest(readFileSync(new URL("../public/review/" + path, import.meta.url))),
    path + " does not match the release.",
  );
}
const pitch = await (await get("/pitch/")).text();
assert(pitch.includes("dockcount-pitch.mp4") && pitch.includes("captions.vtt"));
for (const file of [
  "captions.vtt",
  "cover.jpg",
  "player.js",
  "pitch.css",
  "dockcount-pitch.mp4",
]) {
  const bytes = await (await get("/pitch/" + file)).arrayBuffer();
  assert.equal(
    digest(new Uint8Array(bytes)),
    digest(readFileSync(new URL("../public/pitch/" + file, import.meta.url))),
  );
}
for (const path of [
  "/pitch/dockcount-pitch.mp4",
  "/review/dockcount.mp4",
  "/review/stream.mp4",
  "/film/cartons.mp4",
  "/film/cartons-mobile.mp4",
]) {
  const res = await get(path, 206, { Range: "bytes=0-1023" });
  assert.match(res.headers.get("content-type"), /video\/mp4/);
  const bytes = Buffer.from(await res.arrayBuffer());
  assert.equal(bytes.length, 1024);
  assert.equal(bytes.subarray(4, 8).toString(), "ftyp");
  assert.equal(
    res.headers.get("content-range"),
    "bytes 0-1023/" +
      readFileSync(new URL("../public" + path, import.meta.url)).length,
  );
}
for (const file of ["dockcount.mp4", "stream.mp4"]) {
  const movie = new Uint8Array(
    await (await get("/review/" + file)).arrayBuffer(),
  );
  const sha = digest(movie);
  assert.equal(
    sha,
    digest(readFileSync(new URL("../public/review/" + file, import.meta.url))),
  );
  console.log(file, sha);
}
console.log(
  "Public links, content and byte ranges verified. No write requests were made.",
);
for (const path of [
  "/",
  "/try",
  "/pitch/",
  "/pitch/dockcount-pitch.mp4",
  "/review/",
  "/review/dockcount.mp4",
  "/review/dc247.json",
  "/receipts",
])
  console.log(new URL(path, origin).href);
