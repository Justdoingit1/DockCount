// Real interaction capture. Only connects to the local devnet application.
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import assert from "node:assert/strict";
const lab = resolve(process.env.DOCK_LAB || ".devnet");
const url = process.env.BASE_URL || "http://127.0.0.1:4318";
assert(/^http:\/\/127.0.0.1:\d+$/.test(url));
const env = parseEnv(readFileSync(resolve(lab, "access.env"), "utf8"));
const browser = await chromium.launch();
const sessions = {};
const out = resolve(process.env.RECORD_DIR || "test-results");
mkdirSync(out, { recursive: true });
try {
  for (const id of ["owner", "mia", "orchard"]) {
    const c = await browser.newContext({ baseURL: url });
    const result = await c.request.post("/api/signin", {
      headers: { "X-DockCount": "1", Origin: url },
      data: { id, password: env["LOGIN_" + id.toUpperCase()] },
    });
    assert.equal(result.status(), 200);
    const session = await (await c.request.get("/api/session")).json();
    assert.equal(session.mode, "fiber");
    sessions[id] = { cookies: await c.cookies(), csrf: session.user.csrf };
    await c.close();
  }
  const size = { width: 1360, height: 920 };
  const c = await browser.newContext({
    baseURL: url,
    viewport: size,
    recordVideo: { dir: out, size },
  });
  async function as(id) {
    await c.clearCookies();
    await c.addCookies(sessions[id].cookies);
  }
  await as("owner");
  const p = await c.newPage();
  const start = Date.now();
  async function at(seconds) {
    await p.waitForTimeout(Math.max(400, start + 1000 * seconds - Date.now()));
  }
  const button = (name) => p.getByRole("button", { name, exact: true });
  const see = async (q) => {
    await q.waitFor();
    await q.evaluate((e) =>
      e.scrollIntoView({ block: "center", behavior: "smooth" }),
    );
    await p.waitForTimeout(650);
  };
  await p.goto("/orders/new");
  await p.getByLabel("Order reference").fill(process.env.DEMO_REF || "DC 241");
  for (const [i, name] of ["Tomatoes", "Cucumbers", "Peppers"].entries()) {
    if (i) await button("Add lot").click();
    await p.getByLabel("Goods", { exact: true }).nth(i).fill(name);
    await p.getByLabel("Unit price").nth(i).fill("10");
  }
  await button("Review order").click();
  await at(7);
  await button("Approve 30 CKB").click();
  await p.waitForURL(/orders\/[a-f0-9-]{36}$/);
  const id = p.url().split("/").pop();
  await button("Void order").waitFor();
  await at(11);
  await as("mia");
  await p.goto("/receive/" + id);
  await at(15);
  await button("Confirm arrival & reserve").click();
  await p.getByText("3 holds verified").waitFor();
  await at(19);
  await as("orchard");
  await p.goto("/supplier/" + id);
  await p.getByText("Ready to unload.").waitFor();
  await at(24);
  await as("mia");
  await p.goto("/receive/" + id);
  await see(p.locator("#check"));
  await at(27);
  await button("Accept").nth(0).click();
  await at(29);
  await button("Accept").nth(1).click();
  await at(31);
  await button("Flag issue").nth(2).click();
  await see(p.getByLabel("Note (optional)"));
  await p
    .getByLabel("Note (optional)")
    .pressSequentially("Crushed corner.", { delay: 80 });
  await at(36);
  await button("Review 2 accepted lots").click();
  await at(41);
  const capture = p.waitForRequest(
    (r) => r.url().endsWith("/" + id) && r.method() === "POST",
  );
  await button("Pay Orchard Supply 20 CKB").click();
  const original = await capture;
  await p.getByText("20 paid", { exact: true }).waitFor();
  const retry = await c.request.post("/api/private/orders/" + id, {
    data: original.postDataJSON(),
    headers: { Origin: url, "X-DockCount": "1", "X-CSRF": sessions.mia.csrf },
  });
  assert.equal(retry.status(), 409);
  await at(46);
  await as("orchard");
  await p.goto("/supplier/" + id);
  await see(button("Agree to return"));
  await p.getByLabel("Response note").fill("Driver taking carton back.");
  await at(53);
  await button("Agree to return").click();
  await p.getByText("10 released", { exact: true }).waitFor();
  await at(57);
  await as("owner");
  await p.goto("/orders/" + id + "/receipt");
  await p.getByText("Two lots paid. One returned.").waitFor();
  await at(63);
  await p.getByText("Who acted and when").click();
  await see(p.getByText(/Repeated confirmation blocked/));
  await at(68);
  await p.getByText("Who acted and when").click();
  await p.getByText("Payment evidence", { exact: false }).first().click();
  await see(p.getByText(/Invoice Cancelled · Payer Failed/));
  const order = await (await c.request.get("/api/private/orders/" + id)).json();
  assert.deepEqual(
    order.lots.map((l) => [l.invoice, l.payment]),
    [
      ["Paid", "Success"],
      ["Paid", "Success"],
      ["Cancelled", "Failed"],
    ],
  );
  writeFileSync(
    resolve(out, "evidence.json"),
    JSON.stringify(
      {
        network: order.network,
        order: order.ref,
        approved: order.total,
        retry: retry.status(),
        lots: order.lots.map(
          ({ name, amount, invoice, payment, fee, reference, checked }) => ({
            name,
            amount,
            invoice,
            payment,
            fee,
            reference,
            checked,
          }),
        ),
        events: order.history,
      },
      null,
      2,
    ),
  );
  await at(75);
  await c.close();
  await p.video().saveAs(resolve(out, "delivery.webm"));
  console.log(
    "Recorded local Fiber delivery. Replay HTTP",
    retry.status(),
    order.lots.map((l) => l.invoice + "/" + l.payment),
  );
} finally {
  await browser.close();
}
