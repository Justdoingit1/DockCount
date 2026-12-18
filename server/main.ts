import express from "express";
import type { Request, Response } from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import {
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import sharp from "sharp";
import { openStore, Service, Problem } from "./service.ts";
import { digest, fiber } from "./rail.ts";
import { csv } from "./csv.ts";
import { names, sampleTerms, roles, action } from "../shared/model.ts";
import type { Actor } from "../shared/model.ts";

const mode = process.argv.includes("--public")
  ? "public"
  : process.argv.includes("--demo")
    ? "demo"
    : process.env.MODE || "public";
if (!["public", "demo", "fiber"].includes(mode)) throw Error("Invalid mode");
const port = Number(process.env.PORT || 4317),
  site = new URL(process.env.SITE_URL || "http://127.0.0.1:" + port);
if (
  !["127.0.0.1", "localhost"].includes(site.hostname) &&
  site.protocol !== "https:"
)
  throw Error("Use HTTPS");
const host =
  mode === "public" && site.protocol === "https:" ? "0.0.0.0" : "127.0.0.1";
// Accept either loopback spelling locally, but never mix origins on a write.
const allowedHosts = new Set([site.host]);
if (
  site.protocol === "http:" &&
  ["localhost", "127.0.0.1"].includes(site.hostname)
) {
  for (const name of ["localhost", "127.0.0.1"]) {
    const local = new URL(site);
    local.hostname = name;
    allowedHosts.add(local.host);
  }
}
const dir = resolve(process.env.DATA_DIR || ".data", mode);
mkdirSync(dir, { recursive: true, mode: 0o700 });
const random = () => randomBytes(32).toString("hex");
function privateFile(file: string, initial: () => string) {
  const path = resolve(dir, file);
  if (!existsSync(path))
    writeFileSync(path, initial(), { mode: 0o600, flag: "wx" });
  return readFileSync(path, "utf8");
}
const sample = new Service(
  openStore(resolve(dir, "samples.sqlite")),
  privateFile("sample.key", random),
  { sample: true },
);
const priv =
  mode === "public"
    ? null
    : new Service(
        openStore(resolve(dir, "orders.sqlite")),
        mode === "fiber"
          ? process.env.DATA_KEY!
          : privateFile("demo.key", random),
        mode === "fiber" ? { connected: fiber(process.env) } : {},
      );
const accounts: Record<string, Buffer> = {};
const ids = Object.keys(names).filter(
  (id) => mode !== "fiber" || id !== "north",
);
if (priv) {
  const passwords =
    mode === "fiber"
      ? null
      : JSON.parse(
          privateFile("sign-in.json", () =>
            JSON.stringify(
              Object.fromEntries(ids.map((id) => [id, random().slice(0, 16)])),
              null,
              2,
            ),
          ),
        );
  for (const id of ids) {
    const pw = passwords
      ? passwords[id]
      : process.env["LOGIN_" + id.toUpperCase()];
    if (!pw || pw.length < 14)
      throw Error(
        "Provide unique private LOGIN credentials of at least 14 characters.",
      );
    accounts[id] = scryptSync(pw, "DockCount-" + id, 32);
  }
  if (
    mode === "fiber" &&
    new Set(ids.map((id) => process.env["LOGIN_" + id.toUpperCase()])).size !==
      ids.length
  )
    throw Error("Use different passwords per role");
}
if (process.argv.includes("--seed")) {
  console.log("Account and database initialization complete.");
  process.exit();
}
if (process.argv.includes("--dev")) {
  const { build } = await import("vite");
  await build({ build: { watch: {}, emptyOutDir: false } });
} else if (!existsSync("dist/index.html")) {
  const { build } = await import("vite");
  await build();
}
const app = express();
const started = Date.now();
app.get("/healthz", (_req, res) => res.json({ mode, started }));
app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "img-src": ["'self'", "blob:", "data:"],
        "upgrade-insecure-requests": site.protocol === "https:" ? [] : null,
      },
    },
    strictTransportSecurity: site.protocol === "https:" ? undefined : false,
  }),
);
app.use(
  "/api",
  rateLimit({
    windowMs: 60000,
    limit: 500,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  express.json({ limit: "20kb" }),
);
const owner: Actor = { id: "owner", role: "owner" };
type Context = {
  id: string;
  actor: Actor;
  scope?: string;
  csrf: string;
  s: Service;
};
function token(req: Request, s: Service) {
  const key = "dc" + port + (s.sample ? "s" : "p");
  return digest(
    req.headers.cookie
      ?.split("; ")
      .find((x) => x.startsWith(key + "="))
      ?.split("=")[1] || "",
  );
}
function session(req: Request, s: Service): Context | undefined {
  const id = token(req, s),
    r = s.db
      .prepare("SELECT * FROM sessions WHERE id=? AND expires>?")
      .get(id, Date.now());
  if (r)
    return {
      id,
      s,
      actor: JSON.parse(String(r.actor)),
      csrf: String(r.csrf),
      scope: r.scope ? String(r.scope) : undefined,
    };
}
function issue(res: Response, s: Service, actor: Actor, scope?: string) {
  const key = random(),
    ttl = (s.sample ? 1 : 8) * 3600000,
    csrf = random(),
    id = digest(key);
  s.db
    .prepare("INSERT INTO sessions VALUES(?,?,?,?,?)")
    .run(id, JSON.stringify(actor), scope || null, csrf, Date.now() + ttl);
  res.cookie("dc" + port + (s.sample ? "s" : "p"), key, {
    httpOnly: true,
    sameSite: "strict",
    secure: site.protocol === "https:",
    path: "/api",
    maxAge: ttl,
  });
  return { s, actor, scope, csrf, id };
}
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  if (
    !allowedHosts.has(req.headers.host || "") ||
    (req.method !== "GET" &&
      (req.headers.origin !== site.protocol + "//" + req.headers.host ||
        req.get("X-DockCount") !== "1"))
  )
    throw new Problem("Use the configured site address and refresh.", 403);
  next();
});
app.get("/app", (_req, res) => {
  res.set("Cache-Control", "private, no-store");
  res.redirect(priv ? "/api/open" : "/try");
});
if (priv) {
  // Only /api requests receive the scoped private session cookie.
  app.get("/api/open", (req, res) =>
    res.redirect(session(req, priv) ? "/orders" : "/try"),
  );
} else {
  app.get("/orders", (_req, res) => res.redirect("/try"));
}
app.get("/api/session", (req, res) => {
  let c = session(req, sample);
  // Only a fresh visit to /try can rotate an unused guest window. Keep prior records until normal expiry.
  if (c && req.query.enter === "1" && sample.needsNewWalkthrough(c.scope!))
    c = undefined;
  if (!c) c = issue(res, sample, owner, sample.create(sampleTerms(), owner).id);
  const p = priv && session(req, priv);
  res.json({
    mode,
    sample: {
      csrf: c.csrf,
      order: sample.view(sample.access(c.scope!, owner, c.scope)),
    },
    user: p ? { ...p.actor, csrf: p.csrf } : null,
  });
});
app.post(
  "/api/signin",
  rateLimit({ windowMs: 60000, limit: 18 }),
  (req, res) => {
    if (!priv) throw new Problem("Private sign-in is unavailable here.", 404);
    const { id, password } = z
      .strictObject({ id: z.string().max(30), password: z.string().max(200) })
      .parse(req.body);
    const pw = scryptSync(password, "DockCount-" + id, 32);
    if (!ids.includes(id) || !timingSafeEqual(accounts[id], pw))
      throw new Problem("Check your account name and password.", 401);
    priv.db.prepare("DELETE FROM sessions WHERE id=?").run(token(req, priv));
    issue(res, priv, {
      id,
      role:
        id === "owner"
          ? "owner"
          : ["mia", "sam"].includes(id)
            ? "receiver"
            : "supplier",
    });
    res.json({ ok: true });
  },
);
app.use("/api/:area", (req, res, next) => {
  const s =
    req.params.area === "sample"
      ? sample
      : req.params.area === "private"
        ? priv
        : null;
  if (!s) throw new Problem("Unavailable.", 404);
  const c = session(req, s);
  if (!c) throw new Problem("Your session expired. Refresh to continue.", 401);
  if (req.method !== "GET" && req.get("X-CSRF") !== c.csrf)
    throw new Problem("Session changed. Please refresh.", 403);
  res.locals.c = c;
  next();
});
const ctx = (res: Response) => res.locals.c as Context;
app.post("/api/private/signout", (req, res) => {
  const { s, id } = ctx(res);
  s.db.prepare("DELETE FROM sessions WHERE id=?").run(id);
  res.json({ ok: true });
});
app.post("/api/sample/reset", (req, res) => {
  const { s, scope, id } = ctx(res);
  s.db.prepare("DELETE FROM sessions WHERE id=?").run(id);
  s.db.prepare("DELETE FROM orders WHERE id=?").run(scope!);
  issue(res, s, owner, s.create(sampleTerms(), owner).id);
  res.json({ ok: true });
});
app.get("/api/private/orders", (req, res) => {
  const { s, actor } = ctx(res);
  res.json(s.list(actor));
});
app.post("/api/private/orders", (req, res) => {
  const { s, actor } = ctx(res);
  res.status(201).json(s.create(req.body, actor));
});
app.get("/api/:area/orders/:id", (req, res) => {
  const { s, actor, scope } = ctx(res);
  res.json(s.view(s.access(req.params.id, actor, scope)));
});
app.get("/api/:area/orders/:id/csv", (req, res) => {
  const { s, actor, scope } = ctx(res);
  const o = s.view(s.access(req.params.id, actor, scope));
  res
    .attachment("DockCount-" + o.id.slice(0, 8) + ".csv")
    .type("text/csv")
    .send(csv(o));
});
app.post("/api/:area/orders/:id", async (req, res) => {
  const { s, actor, scope } = ctx(res);
  const { rev, cmd } = z
    .strictObject({ rev: z.int(), cmd: action })
    .parse(req.body);
  const result = await s.act(req.params.id, actor, rev, cmd, scope);
  res.json(result);
  if (cmd.type !== "role") void s.tick(result.id).catch(() => {});
});
app.post(
  "/api/:area/orders/:id/photos/:lot",
  express.raw({
    type: ["image/jpeg", "image/png", "image/webp"],
    limit: "4mb",
  }),
  async (req, res) => {
    const { s, actor, scope } = ctx(res),
      id = req.params.id,
      lot = Number(req.params.lot);
    const verify = () => {
      const o = s.access(id, actor, scope);
      if (
        (s.sample ? o.acting : actor.role) !== "receiver" ||
        !Number.isInteger(lot) ||
        !o.lots[lot] ||
        o.status !== "Ready"
      )
        throw new Problem("Evidence unavailable.", 403);
    };
    verify();
    let data: Buffer;
    try {
      if (!Buffer.isBuffer(req.body)) throw Error();
      const image = sharp(req.body, {
        limitInputPixels: 18000000,
        failOn: "warning",
      });
      const m = await image.metadata();
      if (!["jpeg", "png", "webp"].includes(m.format) || (m.pages || 1) > 1)
        throw Error();
      data = await image
        .rotate()
        .resize(1440, 1440, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 82 })
        .toBuffer();
    } catch {
      throw new Problem(
        "Choose a valid JPEG, PNG or WebP up to 4 MB and 18 megapixels.",
        400,
      );
    }
    verify();
    const key = randomUUID();
    s.transaction(() => {
      s.db
        .prepare("DELETE FROM evidence WHERE order_id=? AND lot=?")
        .run(id, lot);
      s.db
        .prepare("INSERT INTO evidence VALUES(?,?,?,?,?)")
        .run(
          key,
          id,
          lot,
          data,
          Date.now() + (s.sample ? 3600000 : 7 * 86400000),
        );
    });
    res.json({ key });
  },
);
app.get("/api/:area/orders/:id/photo/:photo", (req, res) => {
  const { s, actor, scope } = ctx(res),
    { id, photo } = req.params;
  const o = s.access(id, actor, scope),
    img = s.photo(id, photo);
  const decision = o.lots[Number(img?.lot)]?.choice;
  if (
    !img ||
    !(
      ((s.sample ? o.acting : actor.role) === "receiver" &&
        o.status === "Ready") ||
      (decision?.kind === "flag" && decision.photo === photo)
    )
  )
    throw new Problem("Photo unavailable.", 404);
  res.type("jpeg").send(Buffer.from(img.content as Uint8Array));
});
app.delete("/api/:area/orders/:id/photo/:photo", (req, res) => {
  const { s, actor, scope } = ctx(res),
    { id, photo } = req.params,
    o = s.access(id, actor, scope);
  if ((s.sample ? o.acting : actor.role) !== "receiver" || o.status !== "Ready")
    throw new Problem("Locked.", 403);
  s.db.prepare("DELETE FROM evidence WHERE id=? AND order_id=?").run(photo, id);
  res.json({ ok: true });
});
app.use("/api", (_, res) => {
  res.status(404).json({ error: "Unavailable." });
});
app.use(((e: any, _: Request, res: Response, _next: unknown) => {
  if (e instanceof Problem)
    return res.status(e.status).json({ error: e.message });
  if (e instanceof z.ZodError)
    return res.status(400).json({ error: e.issues[0].message });
  if (e.status === 413)
    return res
      .status(413)
      .json({ error: "File too large. Choose a photo up to 4 MB." });
  res.status(500).json({
    error: "Could not confirm the result. Refresh before trying again.",
  });
}) as express.ErrorRequestHandler);
const index = () =>
  readFileSync("dist/index.html", "utf8").replaceAll("__SITE__", site.origin);
app.get("/index.html", (_, res) => res.type("html").send(index()));
// Standalone screening page. It never creates a guest session or reads private orders.
app.use("/review", express.static("dist/review", { fallthrough: false }));
app.use("/pitch", express.static("dist/pitch", { fallthrough: false }));
app.use(express.static("dist", { index: false }));
app.get("/{*path}", (_, res) => res.type("html").send(index()));
// Express 5 passes bind failures to its listen callback.
app.listen(port, host, (err?: Error) => {
  if (err) throw err;
  console.log("DockCount · " + mode + " · " + site.origin);
});
for (const s of [sample, priv])
  if (s)
    setInterval(
      () => void s.sweep().catch(() => console.error("Worker deferred")),
      1000,
    ).unref();
