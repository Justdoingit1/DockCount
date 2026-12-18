import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, readFileSync } from "node:fs";
const folder = process.env.CAPTURES || "test-results/screens";
mkdirSync(folder, { recursive: true });
export async function snap(p: Page, n: string) {
  await p.evaluate(() => document.fonts.ready);
  const text = await p.locator("body").innerText();
  expect(
    text.match(
      /simulation|testnet|devnet|test CKB|no funds move|\bsample\b/gi,
    ) ?? [],
    n,
  ).toHaveLength(n === "home" ? 1 : 0);
  await expect(p.locator("#delivery .environment")).toHaveCount(0);
  const overflow = await p.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  await p.screenshot({
    path: folder + "/" + p.viewportSize()!.width + "-" + n + ".png",
    fullPage: !["receiver", "review", "issue"].includes(n),
    animations: "disabled",
  });
  expect(overflow, n).toBeLessThanOrEqual(1);
}
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function audit(p: Page) {
  const r = await new AxeBuilder({ page: p as any })
    .withRules([
      "color-contrast",
      "button-name",
      "label",
      "image-alt",
      "link-name",
      "duplicate-id-aria",
    ])
    .analyze();
  expect(r.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual(
    [],
  );
}
for (const width of [1440, 1024, 390, 360])
  test("sample " + width, async ({ page: p }) => {
    p.on("pageerror", (e) => {
      throw e;
    });
    await p.setViewportSize({
      width,
      height: width === 360 ? 800 : width === 390 ? 844 : 960,
    });
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.goto("/");
    await p.getByText("Open app").waitFor();
    await expect(p.locator(".environment")).toHaveText("Fiber devnet");
    await snap(p, "home");
    if (width === 1440) await audit(p);
    await p.keyboard.press("Tab");
    await expect(p.locator("nav .logo")).toBeFocused();
    await p.getByText("Try a delivery").first().click();
    await expect(p.locator(".environment")).toBeHidden();
    await btn(p, "Continue as receiver").click();
    await btn(p, "Confirm arrival & reserve").waitFor();
    await snap(p, "arrival");
    await btn(p, "Confirm arrival & reserve").click();
    await expect(p.getByText("3 holds verified")).toBeVisible();
    await p.locator("#check").evaluate((e) => e.scrollIntoView());
    await snap(p, "receiver");
    await btn(p, "Accept").nth(0).click();
    await btn(p, "Accept").nth(1).click();
    await btn(p, "Flag issue").nth(2).click();
    await p.getByLabel("Note (optional)").scrollIntoViewIfNeeded();
    await snap(p, "issue");
    if (width === 390) {
      await audit(p);
      await p.locator("input[capture]").dispatchEvent("cancel");
      await expect(p.getByText(/No photo added/)).toBeVisible();
      await p.locator("input[capture]").setInputFiles("public/icon-192.png");
      await expect(p.getByAltText("Attached evidence")).toBeVisible();
      await btn(p, "Remove").click();
      await p.context().setOffline(true);
      await expect(p.getByText(/Offline/)).toBeVisible();
      await p.context().setOffline(false);
      await expect(btn(p, "Review 2 accepted lots")).toBeEnabled();
    }
    await btn(p, "Review 2 accepted lots").click();
    await snap(p, "review");
    await btn(p, "Edit selections").click();
    await btn(p, "Review 2 accepted lots").click();
    await btn(p, "Pay Orchard Supply 20 CKB").click();
    await expect(p.getByText("20 paid", { exact: true })).toBeVisible();
    await btn(p, "Continue as supplier").click();
    await btn(p, "Agree to return").waitFor();
    await snap(p, "supplier");
    await btn(p, "Agree to return").click();
    await expect(p.getByText("Two lots paid. One returned.")).toBeVisible();
    await p.evaluate(() => scrollTo(0, 0));
    await snap(p, "receipt");
    await p.getByText("Payment evidence", { exact: false }).first().click();
    await expect(p.getByText(/Invoice Cancelled · Payer Failed/)).toBeVisible();
    const file = p.waitForEvent("download");
    await p.getByText("Download CSV").click();
    const downloaded = await file;
    expect(downloaded.suggestedFilename()).toContain(".csv");
    const csv = readFileSync(await downloaded.path(), "utf8");
    expect(csv).toContain("Walkthrough");
    expect(csv).not.toMatch(
      /simulation|testnet|devnet|test CKB|no funds move|\bsample\b/i,
    );
    await p.emulateMedia({ media: "print" });
    await expect(p.locator(".print")).toBeVisible();
    if (width === 1440) await snap(p, "print");
    await p.emulateMedia({ media: "screen" });
    await p.reload();
    await expect(p.getByText("Two lots paid. One returned.")).toBeVisible();
    await btn(p, "Start over").click();
    await expect(btn(p, "Continue as receiver")).toBeVisible();
  });
test("direct entry and recorded receipt", async ({ page: p }) => {
  await p.goto("/example");
  await expect(p.getByText("Two lots paid. One returned.")).toBeVisible();
  await p.getByText("Try a delivery").last().click();
  await btn(p, "Continue as receiver").click();
  await btn(p, "Confirm arrival & reserve").click();
  for (const i of [0, 1, 2]) await btn(p, "Accept").nth(i).click();
  await btn(p, "Review 3 accepted lots").click();
  await btn(p, "Pay Orchard Supply 30 CKB").click();
  await expect(p.getByText("All 3 lots paid.")).toBeVisible();
});
