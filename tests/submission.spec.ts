import { test, expect } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";

const root =
  process.env.PUBLIC_URL || process.env.BASE_URL || "http://127.0.0.1:4317";
const captures = process.env.CAPTURES || "test-results/screens";
mkdirSync(captures, { recursive: true });
test("review links serve the DC 247 evidence, video ranges and chapters without an account", async ({
  page,
  request,
}) => {
  const guide = root + "/review/";
  const json = await request.get(guide + "dc247.json");
  expect(json.ok()).toBe(true);
  expect(await json.json()).toEqual(
    JSON.parse(readFileSync("docs/evidence/recording-247.json", "utf8")),
  );
  const part = await request.get(guide + "dockcount.mp4", {
    headers: { Range: "bytes=0-1023" },
  });
  expect(part.status()).toBe(206);
  expect(part.headers()["content-type"]).toContain("video/mp4");
  expect((await part.body()).subarray(4, 8).toString()).toEqual("ftyp");
  const vtt = await request.get(guide + "chapters.vtt");
  expect(await vtt.text()).toContain("HTTP 409");
  if (process.env.PUBLIC_URL) {
    expect((await (await request.get(root + "/healthz")).json()).mode).toBe(
      "public",
    );
    expect((await request.get(root + "/api/private/orders")).status()).toBe(
      404,
    );
  }
  let calls = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/")) calls++;
  });
  await page.goto(root + "/review");
  await expect(page).toHaveURL(guide);
  await expect(page.locator("h1")).toContainText("Two payments");
  await page.evaluate(() => document.fonts.ready);
  await page.locator("video").evaluate(async (v: HTMLVideoElement) => {
    if (v.readyState < 2)
      await new Promise<void>((resolve, reject) => {
        v.addEventListener("loadeddata", () => resolve(), { once: true });
        v.addEventListener("error", () => reject(new Error(v.error?.message)), {
          once: true,
        });
      });
  });
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: width > 500 ? 910 : 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(1);
    expect(
      await page.evaluate(() => {
        const chapters = document
          .querySelector(".cue")!
          .getBoundingClientRect();
        const next = document.querySelector(".pair")!.getBoundingClientRect();
        return next.top - chapters.bottom;
      }),
    ).toBeGreaterThanOrEqual(12);
    await page.screenshot({
      path: captures + "/" + width + "-guide.png",
      fullPage: true,
    });
  }
  expect(calls).toBe(0);
  const cookies = await page.context().cookies();
  const siteHost = new URL(root).hostname.endsWith(".chatgpt.site");
  // Sites and Cloudflare can assign infrastructure cookies even on a
  // static page. No DockCount session or API call is allowed on /review/.
  expect(cookies.filter(c => !(
    siteHost && c.secure && (
      (c.name === "__cf_bm" && c.domain === ".chatgpt.site") ||
      (c.name === "__Host-appgarden-visitor" && c.domain === new URL(root).hostname)
    )
  )).map(c => c.name)).toEqual([]);
  await page.getByText("Read the walkthrough").click();
  await expect(page.locator("details")).toContainText("HTTP 409");
  await page.getByRole("button", { name: /Check both nodes/ }).click();
  const video = page.locator("video");
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.duration))
    .toBeCloseTo(83, 1);
  await expect
    .poll(() =>
      video.evaluate((v: HTMLVideoElement) => (v.paused ? 0 : v.currentTime)),
    )
    .toBeGreaterThan(68.05);
  await page.getByRole("button", { name: /Supplier checks/ }).click();
  await expect
    .poll(() =>
      video.evaluate(
        (v: HTMLVideoElement) =>
          !v.seeking && !v.paused && v.currentTime > 19 && v.currentTime < 25,
      ),
    )
    .toBe(true);
  await page.getByRole("link", { name: /Try a delivery/ }).click();
  await expect(
    page.getByRole("button", { name: "Continue as receiver" }),
  ).toBeVisible();
});
test("public walkthrough reaches the split receipt, resets and pays all three independently", async ({
  page,
}) => {
  await page.goto(root + "/try");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  for (const count of [2, 3]) {
    await button("Continue as receiver").click();
    await button("Confirm arrival & reserve").click();
    await expect(page.getByText("3 holds verified")).toBeVisible();
    for (let i = 0; i < count; i++) await button("Accept").nth(i).click();
    if (count === 2) await button("Flag issue").nth(2).click();
    await button("Review " + count + " accepted lots").click();
    await button("Pay Orchard Supply " + count + "0 CKB").click();
    if (count === 2) {
      await expect(page.getByText("20 paid", { exact: true })).toBeVisible();
      await button("Continue as supplier").click();
      await button("Agree to return").click();
      await expect(
        page.getByText("Two lots paid. One returned."),
      ).toBeVisible();
      await page.reload();
      await expect(
        page.getByText("10 released", { exact: true }),
      ).toBeVisible();
      await button("Start over").click();
    } else {
      await expect(page.getByText("All 3 lots paid.")).toBeVisible();
    }
  }
});
