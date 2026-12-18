import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { sampleTerms } from "../shared/model";
const live = !!process.env.LIVE_BROWSER;
const folder = process.env.CAPTURES || "test-results/screens";
mkdirSync(folder, { recursive: true });
const root = process.env.DATA_DIR || ".data";
const readPasswords = () =>
  live
    ? parseEnv(
        readFileSync(
          resolve(process.env.DOCK_LAB || ".devnet", "access.env"),
          "utf8",
        ),
      )
    : JSON.parse(readFileSync(resolve(root, "demo/sign-in.json"), "utf8"));
async function snap(p: Page, n: string) {
  await p.evaluate(() => document.fonts.ready);
  await expect(p.locator(".environment")).toHaveCount(0);
  expect(await p.locator("body").innerText(), n).not.toMatch(
    /simulation|testnet|devnet|test CKB|no funds move|\bsample\b/i,
  );
  await p.screenshot({
    path:
      folder +
      "/" +
      (live ? "live-" : "") +
      p.viewportSize()!.width +
      "-" +
      n +
      ".png",
    fullPage: true,
    animations: "disabled",
  });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    n,
  ).toBeLessThanOrEqual(1);
}
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function sign(p: Page, id: string) {
  const passwords = readPasswords();
  await p.goto("/orders");
  await p.getByLabel("Account").fill(id);
  await p
    .getByLabel("Password")
    .fill(live ? passwords["LOGIN_" + id.toUpperCase()] : passwords[id]);
  await btn(p, "Sign in").click();
  await expect(
    p.getByRole("heading", { name: "Deliveries", exact: true }),
  ).toBeVisible();
}
async function screens(p: Page, n: string) {
  for (const width of [1440, 1024, 390, 360]) {
    await p.setViewportSize({
      width,
      height: width > 500 ? 960 : width === 390 ? 844 : 800,
    });
    await snap(p, n);
  }
}
test(
  "three sessions · " + (live ? "Fiber devnet" : "local simulation"),
  async ({ browser, baseURL }) => {
    const [a, b, c] = await Promise.all(
      [1, 2, 3].map(() => browser.newContext({ baseURL })),
    );
    const [owner, receiver, supplier] = await Promise.all([
      a.newPage(),
      b.newPage(),
      c.newPage(),
    ]);
    await owner.goto("/orders");
    await owner.getByLabel("Account").waitFor();
    if (!live) await screens(owner, "signin");
    await Promise.all([
      sign(owner, "owner"),
      sign(receiver, "mia"),
      sign(supplier, "orchard"),
    ]);
    await owner.goto("/");
    await owner.getByRole("link", { name: "Open app", exact: true }).click();
    await expect(owner).toHaveURL(/\/orders$/);
    await owner.getByText("New order").click();
    const ref = "DC " + String(Date.now()).slice(-7);
    await owner.getByLabel("Order reference").fill(ref);
    for (const [i, name] of ["Tomatoes", "Cucumbers", "Peppers"].entries()) {
      if (i) await btn(owner, "Add lot").click();
      await owner.getByLabel("Goods", { exact: true }).nth(i).fill(name);
      await owner.getByLabel("Unit price").nth(i).fill("10");
    }
    await screens(owner, "new");
    await btn(owner, "Review order").click();
    await btn(owner, "Approve 30 CKB").waitFor();
    await screens(owner, "approval");
    await btn(owner, "Approve 30 CKB").click();
    await owner.waitForURL(/orders\/[0-9a-f-]{36}$/);
    const id = owner.url().split("/").pop()!;
    await expect(btn(owner, "Void order")).toBeVisible();
    await screens(owner, "approved");
    await receiver.goto("/receive/" + id);
    await supplier.goto("/supplier/" + id);
    await btn(receiver, "Confirm arrival & reserve").click();
    await expect(receiver.getByText("3 holds verified")).toBeVisible({
      timeout: 32000,
    });
    await expect(supplier.getByText("Ready to unload.")).toBeVisible();
    await screens(supplier, "unload");
    await receiver.setViewportSize({ width: 390, height: 844 });
    await btn(receiver, "Accept").nth(0).click();
    await btn(receiver, "Accept").nth(1).click();
    await btn(receiver, "Flag issue").nth(2).click();
    await receiver.getByLabel("Note (optional)").fill("Crushed corner.");
    await receiver
      .locator("input[capture]")
      .setInputFiles("public/icon-192.png");
    await expect(receiver.getByAltText("Attached evidence")).toBeVisible();
    await btn(receiver, "Review 2 accepted lots").click();
    const payload = receiver.waitForRequest(
      (r) => r.method() === "POST" && r.url().endsWith("/" + id),
    );
    await btn(receiver, "Pay Orchard Supply 20 CKB").click();
    const confirm = await payload;
    await expect(receiver.getByText("20 paid", { exact: true })).toBeVisible({
      timeout: 30000,
    });
    const retry = await b.request.post("/api/private/orders/" + id, {
      headers: {
        Origin: baseURL!,
        "X-DockCount": "1",
        "X-CSRF": confirm.headers()["x-csrf"],
      },
      data: confirm.postDataJSON(),
    });
    expect(retry.status()).toBe(409);
    await btn(supplier, "Agree to return").waitFor();
    await supplier.getByText("View private photo").click();
    await expect(supplier.getByAltText("Private evidence")).toBeVisible();
    await supplier.getByText("View private photo").click();
    await screens(supplier, "exception");
    await btn(supplier, "Agree to return").click();
    await expect(
      supplier.getByText("10 released", { exact: true }),
    ).toBeVisible({ timeout: 30000 });
    for (const p of [supplier, owner, receiver]) {
      await p.goto("/orders/" + id + "/receipt");
      await expect(p.getByText("Two lots paid. One returned.")).toBeVisible();
      await p.getByText("Payment evidence", { exact: false }).first().click();
      await expect(p.getByText(/Invoice Paid · Payer Success/)).toHaveCount(2);
      await expect(
        p.getByText(/Invoice Cancelled · Payer Failed/),
      ).toBeVisible();
    }
    await screens(owner, "shared-receipt");
    await owner.goto("/orders");
    await owner.getByText(ref, { exact: true }).waitFor();
    await screens(owner, "orders");
    const search = owner.getByLabel("Search deliveries");
    await search.fill(ref.toLowerCase());
    const group = owner.getByRole("group", { name: "Delivery status" });
    await group.getByText("Open", { exact: true }).click();
    await expect(owner.getByText("No matching deliveries")).toBeVisible();
    await group.getByText("Complete", { exact: true }).click();
    await expect(owner.getByText(ref, { exact: true })).toBeVisible();
    await owner.getByRole("button", { name: "Clear search" }).click();
    await expect(search).toHaveValue("");
    await Promise.all([a.close(), b.close(), c.close()]);
  },
);
test("large order, long supplier and failure feedback", async ({
  page: p,
  baseURL,
}) => {
  test.skip(live);
  await sign(p, "owner");
  const csrf = (await (await p.request.get("/api/session")).json()).user.csrf;
  const t = sampleTerms();
  t.ref = "QA " + Date.now();
  t.supplier = "north";
  t.lots[0] = {
    name: "Tomatoes packed in extra large cartons",
    qty: 1,
    unit: "carton",
    price: "90000000.12345678",
  };
  const headers = { Origin: baseURL!, "X-CSRF": csrf, "X-DockCount": "1" };
  const create = await p.request.post("/api/private/orders", {
    headers,
    data: t,
  });
  expect(create.status()).toBe(201);
  const o = await create.json();
  await p.goto("/orders/" + o.id);
  await btn(p, "Void order").waitFor();
  await screens(p, "large");
  await p.request.post("/api/private/orders/" + o.id, {
    headers,
    data: { rev: o.rev, cmd: { type: "void" } },
  });
  await btn(p, "Void order").click();
  await expect(p.getByRole("alert")).toBeVisible();
  await screens(p, "error");
});
