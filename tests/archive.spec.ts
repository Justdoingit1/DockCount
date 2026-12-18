import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
const folder = process.env.CAPTURES || "test-results/screens";
mkdirSync(folder, { recursive: true });
const base =
  process.env.PUBLIC_URL || process.env.BASE_URL || "http://127.0.0.1:4317";
const receipts = [
  ["DC 241", "20", "10", 2, 1],
  ["DC 242", "28", "0", 3, 0],
  ["DC 243", "15", "8", 2, 1],
  ["DC 244", "26", "0", 2, 0],
  ["DC 245", "0", "22", 0, 2],
] as const;
async function clean(p: Page, home = false) {
  await expect(p.locator(".environment")).toHaveCount(home ? 1 : 0);
  if (home) await expect(p.locator(".environment")).toHaveText("Fiber devnet");
  const text = await p.locator("body").innerText();
  expect(text).not.toMatch(
    /\bsample\b|test CKB|no funds move|testnet|simulation/i,
  );
  expect(text.match(/devnet/gi) ?? []).toHaveLength(home ? 1 : 0);
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
}
test("recorded deliveries, navigation and paired outcomes", async ({
  page: p,
}) => {
  p.on("pageerror", (e) => {
    throw e;
  });
  const requests: string[] = [];
  p.on("request", (r) => {
    if (r.url().includes("/api/private/") || r.method() !== "GET")
      requests.push(r.url());
  });
  await p.goto(base + "/");
  await p.getByText("Open app").waitFor();
  await clean(p, true);
  await p.getByText("View receipts").click();
  await expect(p.locator("a.ledgerRow")).toHaveCount(receipts.length);
  await expect(p.locator(".ledgerTotal")).toContainText("89 CKB");
  await expect(p.locator(".ledgerTotal")).toContainText("40 CKB");
  for (const width of [1440, 1024, 390, 360]) {
    await p.setViewportSize({
      width,
      height: width > 500 ? 960 : width === 390 ? 844 : 800,
    });
    await p.evaluate(() => document.fonts.ready);
    await clean(p);
    await p.screenshot({
      path: folder + "/" + width + "-book.png",
      fullPage: true,
    });
    if (width === 360 || width === 1440) {
      const result = await new AxeBuilder({ page: p as any })
        .withRules(["color-contrast", "link-name", "button-name"])
        .analyze();
      expect(result.violations.map((v) => v.id)).toEqual([]);
    }
    await p.locator("a.ledgerRow").first().click();
    for (const [ref, paid, released, yes, no] of receipts) {
      await expect(p.locator(".sheethead small")).toHaveText(ref);
      await expect(p.getByText(paid + " paid", { exact: true })).toBeVisible();
      await expect(
        p.getByText(released + " released", { exact: true }),
      ).toBeVisible();
      await expect(p.getByText("0 held", { exact: true })).toBeVisible();
      await p.getByText("Payment evidence").click();
      await expect(p.getByText(/Invoice Paid · Payer Success/)).toHaveCount(
        yes,
      );
      await expect(p.getByText(/Invoice Cancelled · Payer Failed/)).toHaveCount(
        no,
      );
      await clean(p);
      const narrowest = await p
        .locator(".row > div")
        .evaluateAll((rows) =>
          Math.min(...rows.map((row) => row.getBoundingClientRect().width)),
        );
      expect(narrowest).toBeGreaterThan(120);
      if (ref === "DC 244") {
        await p.screenshot({
          path: folder + "/" + width + "-recorded.png",
          fullPage: true,
        });
        await p.getByText("Who acted and when").click();
        await expect(p.getByText(/proposed pay/)).toBeVisible();
        const file = p.waitForEvent("download");
        await p.getByText("Download CSV").click();
        const csv = readFileSync(await (await file).path(), "utf8");
        expect(csv).toContain("DC 244");
        expect(csv).toContain("Fiber RPC (Fibd)");
        expect(csv).not.toMatch(/devnet|testnet|simulation/i);
        expect(csv).not.toMatch(/test CKB|private\/orders|[0-9a-f]{64}/);
      }
      if (ref !== "DC 245")
        await p.getByText("Next receipt", { exact: false }).click();
    }
    await p.getByText("All receipts").click();
    await expect(p.locator("a.ledgerRow")).toHaveCount(receipts.length);
  }
  expect(requests).toEqual([]);
});
test("expired delivery recovers and issue notes cannot auto-submit", async ({
  page: p,
}) => {
  await p.goto(base + "/try");
  const btn = (name: string) => p.getByRole("button", { name, exact: true });
  await btn("Continue as receiver").waitFor();
  await p.context().clearCookies();
  await btn("Continue as receiver").click();
  await p.getByText("Open delivery").click();
  await btn("Continue as receiver").click();
  await btn("Confirm arrival & reserve").click();
  await p.getByText("3 holds verified").waitFor();
  await clean(p);
  for (const i of [0, 1, 2]) await btn("Flag issue").nth(i).click();
  await btn("Review all issues").click();
  await btn("Confirm all issues · Pay 0 CKB").click();
  await btn("Continue as supplier").click();
  await p.getByLabel("Response note").first().press("Enter");
  await expect(btn("Agree to return")).toHaveCount(3);
  for (const n of [3, 2, 1]) {
    await expect(btn("Agree to return")).toHaveCount(n);
    await btn("Agree to return").first().click();
  }
  await p.getByText("All 3 lots returned.").waitFor();
  await p.getByText("Who acted and when").click();
  await p.getByText("Payment evidence").click();
  await clean(p);
  await btn("Start over").click();
  await expect(btn("Continue as receiver")).toBeVisible();
});
