import { test, expect } from "@playwright/test";
import { sampleTerms } from "../shared/model";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
test("public samples are scoped, cannot call private routes, and resist stale writes", async ({
  browser,
  baseURL,
}) => {
  const site = process.env.PUBLIC_URL;
  test.skip(!site, "Set PUBLIC_URL to the sample-only server");
  const a = await browser.newContext({ baseURL: site }),
    b = await browser.newContext({ baseURL: site });
  const session = async (c: typeof a) =>
    (await c.request.get("/api/session")).json();
  const x = await session(a),
    y = await session(b);
  expect(x.mode).toBe("public");
  expect(x.sample.order.id).not.toBe(y.sample.order.id);
  const path = "/api/sample/orders/" + x.sample.order.id;
  const headers = {
    "X-DockCount": "1",
    Origin: site!,
    "X-CSRF": x.sample.csrf,
  };
  const cmd = { type: "role", role: "receiver" };
  for (const p of [
    path,
    path + "/csv",
    path + "/photo/random",
    "/api/private/orders",
  ])
    expect((await b.request.get(p)).status()).toBe(404);
  expect(
    (await a.request.post("/api/signin", { headers, data: {} })).status(),
  ).toBe(404);
  expect(
    (
      await a.request.post(path, {
        headers: { ...headers, "X-CSRF": "" },
        data: { rev: 1, cmd },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await a.request.post(path, {
        headers: { ...headers, Origin: "https://invalid.example" },
        data: { rev: 1, cmd },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await a.request.post(path, {
        headers,
        data: { rev: 1, cmd: { type: "arrive" } },
      })
    ).status(),
  ).toBe(403);
  expect(
    (await a.request.post(path, { headers, data: { rev: 1, cmd } })).status(),
  ).toBe(200);
  expect(
    (await a.request.post(path, { headers, data: { rev: 1, cmd } })).status(),
  ).toBe(409);
  expect(
    (await a.request.post("/api/sample/reset", { headers, data: {} })).ok(),
  ).toBe(true);
  expect((await a.request.get(path)).status()).toBe(404);
  await a.close();
  await b.close();
});
test("authorization on every order, evidence, CSV and change", async ({
  browser,
  baseURL,
}) => {
  const pw = JSON.parse(
    readFileSync(
      resolve(process.env.DATA_DIR || ".data", "demo/sign-in.json"),
      "utf8",
    ),
  );
  async function login(id: string) {
    const c = await browser.newContext({ baseURL });
    const headers = { "X-DockCount": "1", Origin: baseURL! };
    const r = await c.request.post("/api/signin", {
      headers,
      data: { id, password: pw[id] },
    });
    expect(r.status()).toBe(200);
    const user = (await (await c.request.get("/api/session")).json()).user;
    return { c, headers: { ...headers, "X-CSRF": user.csrf } };
  }
  const a = await login("owner"),
    b = await login("sam"),
    m = await login("mia");
  const t = sampleTerms();
  t.ref = "Auth " + Date.now();
  const root = "/api/private/orders";
  const o = await (
    await a.c.request.post(root, { headers: a.headers, data: t })
  ).json();
  const path = root + "/" + o.id;
  for (const p of [path, path + "/csv", path + "/photo/abc"])
    expect((await b.c.request.get(p)).status()).toBe(404);
  const post = (u: typeof a, cmd: object) =>
    u.c.request.post(path, { headers: u.headers, data: { rev: 1, cmd } });
  expect((await post(b, { type: "arrive" })).status()).toBe(404);
  expect((await post(m, { type: "void" })).status()).toBe(403);
  expect((await post(m, { type: "arrive", amount: 0 })).status()).toBe(400);
  expect((await post(m, { type: "arrive", supplier: "north" })).status()).toBe(
    400,
  );
  expect((await post(m, { type: "role", role: "owner" })).status()).toBe(403);
  expect(
    (await m.c.request.post(root, { headers: m.headers, data: t })).status(),
  ).toBe(403);
  expect((await post(a, { type: "void" })).status()).toBe(200);
  await Promise.all([a.c.close(), b.c.close(), m.c.close()]);
});
test("mobile safe area, slow confirmation, dispute and mutual release", async ({
  browser,
  baseURL,
}) => {
  const c = await browser.newContext({
    baseURL,
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const p = await c.newPage();
  await p.goto("/try");
  const button = (name: string) => p.getByRole("button", { name, exact: true });
  await button("Continue as receiver").tap();
  await button("Confirm arrival & reserve").tap();
  await p.getByText("3 holds verified").waitFor();
  const cd = await c.newCDPSession(p);
  await cd.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { bottom: 34 },
  });
  await expect
    .poll(() =>
      p
        .locator(".dock")
        .evaluate((el) => parseInt(getComputedStyle(el).paddingBottom)),
    )
    .toBe(46);
  for (const i of [0, 1]) await button("Accept").nth(i).tap();
  await button("Flag issue").nth(2).tap();
  await button("Review 2 accepted lots").tap();
  const action = button("Pay Orchard Supply 20 CKB");
  await p.route("**/api/sample/orders/*", async (r) => {
    if (r.request().method() === "POST")
      await new Promise((ok) => setTimeout(ok, 1200));
    await r.continue();
  });
  await action.tap();
  await expect(button("Checking holds…")).toBeDisabled();
  await p.unrouteAll({ behavior: "wait" });
  await button("Continue as supplier").tap();
  await button("Dispute").tap();
  await button("Continue as owner").tap();
  await button("Propose release").tap();
  await button("Continue as supplier").tap();
  await button("Confirm release").tap();
  await expect(p.getByText("Two lots paid. One returned.")).toBeVisible();
  await c.close();
});
