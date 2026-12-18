import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";
const publicURL = process.env.PUBLIC_URL || "/";
const playing = async (v: Locator, start = 0) => {
  await expect
    .poll(() =>
      v.evaluate((n: HTMLVideoElement) =>
        n.error ? n.error.message : n.paused || n.seeking ? -1 : n.currentTime,
      ),
    )
    .toBeGreaterThan(start + 0.06);
  await expect
    .poll(() => v.evaluate((n: HTMLVideoElement) => n.videoWidth))
    .toBeGreaterThanOrEqual(640);
};

for (const width of [1440, 390]) {
  test(
    "one delivery scene, role explanation and matching receipt · " + width,
    async ({ page: p }) => {
      const issues: string[] = [],
        downloads: string[] = [];
      p.on("pageerror", (e) => issues.push(e.message));
      p.on("request", (r) => {
        if (/\.(mp4|webm)$/.test(r.url())) downloads.push(r.url());
      });
      await p.setViewportSize({ width, height: width === 1440 ? 940 : 844 });
      await p.goto(publicURL);
      await expect(p.locator(".environment")).toHaveText("Fiber devnet");
      const text = await p.locator("body").innerText();
      expect(
        text.match(/devnet|simulation|testnet|sample only|no funds move/gi),
      ).toEqual(["devnet"]);
      expect(text).not.toMatch(/watch|demo|film|play video/i);
      await expect(p.locator(".heroWords")).toContainText(
        /grocers and their suppliers/,
      );
      await expect(p.locator(".heroWords p")).toContainText("spending limit");
      await expect(p.locator("#delivery,dialog")).toHaveCount(0);
      const film = p.locator("video");
      await expect(film).toHaveCount(1);
      await playing(film);
      expect(downloads.length).toBeGreaterThan(0);
      expect(
        downloads.every((url) =>
          url.endsWith(width === 1440 ? "/cartons.mp4" : "/cartons-mobile.mp4"),
        ),
      ).toBe(true);
      expect(
        await film.evaluate((v: HTMLVideoElement) => [
          v.muted,
          v.autoplay,
          v.playsInline,
          v.loop,
          v.duration,
        ]),
      ).toEqual([true, true, true, true, 19.6]);
      const cta = p.getByRole("link", { name: "Try a delivery" });
      await expect(cta).toHaveAttribute("href", "/try");
      await p.evaluate(() => document.fonts.ready);
      const before = await cta.boundingBox();
      // Verify actual looping through the end, not just the loop attribute.
      await film.evaluate((v: HTMLVideoElement) => {
        v.currentTime = v.duration - 0.2;
      });
      await expect
        .poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime))
        .toBeLessThan(5);
      await playing(film);
      expect(await cta.boundingBox()).toEqual(before);
      await p.getByRole("button", { name: "Pause delivery story" }).click();
      await expect(film).toHaveJSProperty("paused", true);
      await p.getByRole("button", { name: "Play delivery story" }).click();
      await playing(film);
      if (width === 1440)
        await p.getByRole("link", { name: "How it works" }).click();
      else await p.locator("#story").evaluate((n) => n.scrollIntoView());
      await expect(film).toHaveJSProperty("paused", true);
      await expect(p.locator(".process li h3")).toHaveText([
        /owner/,
        /receiver/,
        /supplier/,
      ]);
      await expect(p.locator(".storyFilm video")).toHaveAccessibleName(
        /supplier receives 20 CKB.*driver takes.*10 CKB/,
      );
      await expect(p.locator(".landing h1")).toContainText(
        "Pay for the other two.",
      );
      await expect(p.locator(".caseReturn")).toContainText(/10\sCKB/);
      await p.evaluate(() => scrollTo(0, 0));
      await playing(film);
      await expect(p.locator(".caseReceipt li")).toHaveText([
        /Tomatoes.*Paid.*10\sCKB/,
        /Cucumbers.*Paid.*10\sCKB/,
        /Peppers.*Returned.*10\sCKB/,
      ]);
      await p.getByText("What if the supplier disagrees?").click();
      await expect(p.locator(".caseQuestion p")).toBeVisible();
      await expect(p.locator(".caseTotal")).toContainText(/20\sCKB/);
      await p.getByRole("link", { name: /View full receipt/ }).click();
      await expect(p.getByText("Two lots paid. One returned.")).toBeVisible();
      await expect(p.locator(".environment")).toHaveCount(0);
      expect(issues).toEqual([]);
    },
  );
}
test("Open app reaches the right service, including old delivery links", async ({
  page: p,
}) => {
  const open = p.getByRole("link", { name: "Open app", exact: true });
  await p.goto("/");
  await expect(open).toHaveAttribute("href", "/app");
  expect(await p.context().cookies()).toHaveLength(0);
  await open.click();
  await expect(p).toHaveURL(/\/try$/);
  await expect(p.getByText("Continue as receiver")).toBeVisible();
  await expect(p.getByLabel("Account")).toHaveCount(0);
  if (process.env.PUBLIC_URL) {
    await p.goto(process.env.PUBLIC_URL);
    await expect(open).toHaveAttribute("href", "/app");
    await open.click();
    await expect(p).toHaveURL(/\/try$/);
    await expect(p.getByText("Continue as receiver")).toBeVisible();
    await expect(p.locator(".environment")).toHaveCount(0);
  }
  await p.goto("/#delivery");
  await expect(p.getByText("Continue as receiver")).toBeVisible();
  await expect(p).toHaveURL(/\/try$/);
});

test("a missed MP4 falls back to WebM", async ({ page: p }) => {
  await p.route("**/film/*.mp4", (r) => r.abort());
  await p.goto(publicURL);
  const film = p.locator("video");
  await playing(film);
  expect(await film.evaluate((v: HTMLVideoElement) => v.currentSrc)).toContain(
    ".webm",
  );
  await expect(p.getByRole("alert")).toHaveCount(0);
});
test("blocked media leaves the photograph, explanation and delivery link usable", async ({
  page: p,
}) => {
  await p.route(/\/film\/.*\.(mp4|webm)$/, (r) => r.abort());
  await p.goto(publicURL);
  const poster = p.locator(".deliveryScene img");
  await expect(poster).toBeVisible();
  await expect
    .poll(() => poster.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect(p.locator(".sceneToggle,video")).toHaveCount(0);
  await expect(p.locator(".process li")).toHaveCount(3);
  await p.getByRole("link", { name: "Try a delivery" }).click();
  await expect(p.getByText("Continue as receiver")).toBeVisible();
  await p.unrouteAll();
  await p.goto(publicURL);
  await playing(p.locator("video"));
});
test("reduced motion loads only the poster until Play", async ({ page: p }) => {
  await p.emulateMedia({ reducedMotion: "reduce" });
  const downloads: string[] = [];
  p.on("request", (r) => {
    if (/\.(mp4|webm)$/.test(r.url())) downloads.push(r.url());
  });
  await p.goto(publicURL);
  const v = p.locator("video");
  await expect(v).toHaveJSProperty("paused", true);
  await expect(v).toHaveJSProperty("autoplay", false);
  expect(downloads).toEqual([]);
  await p.getByRole("button", { name: "Play delivery story" }).click();
  await playing(v);
});
test("manual pause and scene survive phone rotation", async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(publicURL);
  const film = p.locator("video");
  await playing(film);
  await film.evaluate((v: HTMLVideoElement) => {
    v.currentTime = 7.2;
  });
  await playing(film, 7.2);
  await p.getByLabel("Pause delivery story").click();
  await expect(film).toHaveJSProperty("paused", true);
  const at = await film.evaluate((v: HTMLVideoElement) => v.currentTime);
  await p.setViewportSize({ width: 844, height: 390 });
  await expect(film).toHaveJSProperty("videoWidth", 1440);
  await expect(film).toHaveJSProperty("paused", true);
  expect(
    await film.evaluate((v: HTMLVideoElement) => v.currentTime),
  ).toBeCloseTo(at, 1);
  await p.getByLabel("Play delivery story").click();
  await playing(film, at);
  await p.setViewportSize({ width: 390, height: 844 });
  await expect(film).toHaveJSProperty("videoWidth", 960);
  await playing(film, at);
});

test("compact windows show the purpose and the main action together", async ({
  page: p,
}) => {
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto(publicURL);
  const cta = p.getByRole("link", { name: "Try a delivery" });
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [635, 669],
    [760, 740],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => document.fonts.ready);
    await expect(p.locator("video")).toHaveAttribute(
      "poster",
      "/film/cartons-mobile.jpg",
    );
    await expect(cta).toBeInViewport({ ratio: 1 });
    const frame = await p.locator(".storyFilm").boundingBox();
    expect(frame!.width / frame!.height).toBeCloseTo(16 / 9, 1);
    expect(frame!.width).toBeLessThanOrEqual(width);
    await expect(p.locator(".heroWords p")).toBeInViewport({ ratio: 1 });
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      width,
    );
  }
});
