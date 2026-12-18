import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
const captures = process.env.CAPTURES || "test-results/screens";
test("Pitch plays without an account, reaches the business model and links to the original demo", async ({
  page,
  baseURL,
}) => {
  mkdirSync(captures, { recursive: true });
  const root = process.env.PUBLIC_URL || baseURL;
  const calls: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.startsWith("/api/")) calls.push(r.url());
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(root + "/pitch/");
  const film = page.locator("video");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "One goes back.",
  );
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: width > 500 ? 930 : 844 });
    const dx = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(dx).toBeLessThanOrEqual(1);
    expect(
      await page.evaluate(
        () =>
          document.querySelector(".pair")!.getBoundingClientRect().top -
          document.querySelector(".cue")!.getBoundingClientRect().bottom,
      ),
    ).toBeGreaterThan(10);
    await page.screenshot({
      path: captures + "/pitch-" + width + ".png",
      fullPage: true,
    });
  }
  await film.evaluate((v: HTMLVideoElement) => {
    v.textTracks[0].mode = "hidden";
  });
  await expect
    .poll(() =>
      film.evaluate((v: HTMLVideoElement) => v.textTracks[0]?.cues?.length),
    )
    .toBe(50);
  await page.getByRole("button", { name: /Pricing and revenue/ }).click();
  await expect
    .poll(() =>
      film.evaluate(
        (v: HTMLVideoElement) =>
          v.currentTime > 106.9 &&
          v.currentTime < 115 &&
          !v.paused &&
          !v.seeking,
      ),
    )
    .toBe(true);
  await expect
    .poll(() =>
      film.evaluate((v: HTMLVideoElement) => [
        Math.round(v.duration * 10),
        v.videoWidth,
        v.videoHeight,
      ]),
    )
    .toEqual([1556, 1920, 1080]);
  await page.getByRole("button", { name: /A delivery on Fiber/ }).click();
  await expect
    .poll(() =>
      film.evaluate(
        (v: HTMLVideoElement) =>
          v.currentTime > 30.02 &&
          v.currentTime < 36 &&
          !v.paused &&
          !v.seeking,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: /The first Toronto pilot/ }).click();
  await expect
    .poll(() =>
      film.evaluate(
        (v: HTMLVideoElement) =>
          v.currentTime > 125.2 &&
          v.currentTime < 132 &&
          !v.paused &&
          !v.seeking,
      ),
    )
    .toBe(true);
  await film.evaluate((v: HTMLVideoElement) => {
    v.pause();
  });
  await page.getByText("Read the transcript").click();
  await expect(page.locator("details")).toContainText("completed delivery");
  await expect(
    page.getByRole("link", { name: /Download MP4/ }),
  ).toHaveAttribute("href", "dockcount-pitch.mp4");
  await page.getByRole("link", { name: "Full delivery demo" }).click();
  await expect(page).toHaveURL(root + "/review/");
  await page.getByRole("link", { name: "Watch the product pitch" }).click();
  await expect(page).toHaveURL(root + "/pitch/");
  expect(calls).toEqual([]);
  expect(errors).toEqual([]);
});
