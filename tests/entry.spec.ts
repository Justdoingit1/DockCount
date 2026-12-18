import { expect, test } from "@playwright/test";

const publicURL = process.env.PUBLIC_URL;
test("guest links open a delivery with or without a trailing slash", async ({
  page,
}) => {
  test.skip(!publicURL, "Set PUBLIC_URL to the guest service");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (request) => {
    if (/\/api\/(private|signin)/.test(request.url()))
      errors.push(request.url());
  });
  for (const [width, paths] of [
    [1440, ["/app", "/try/", "/orders"]],
    [390, ["/app/", "/try/?from=github", "/orders/"]],
  ] as const) {
    await page.setViewportSize({ width, height: width > 500 ? 940 : 844 });
    for (const path of paths) {
      const response = await page.goto(publicURL + path);
      expect(response?.ok(), path).toBe(true);
      await expect(
        page.getByRole("button", { name: "Continue as receiver" }),
      ).toBeVisible();
      await expect(page.locator("body")).not.toContainText(
        /private access|sign in/i,
      );
      await expect(page.locator("input[type=password]")).toHaveCount(0);
    }
  }
  expect(errors).toEqual([]);
});

test("receipts open without a guest session or a working order API", async ({
  page,
  baseURL,
}) => {
  const calls: string[] = [];
  await page.route("**/api/**", (route) => {
    calls.push(route.request().url());
    return route.abort();
  });
  await page.goto((publicURL || baseURL) + "/receipts/");
  await expect(page.locator(".ledgerRow[href]")).toHaveCount(5);
  await page.goto((publicURL || baseURL) + "/receipts/DC-241/");
  await expect(page.getByText("Two lots paid. One returned.")).toBeVisible();
  expect(calls).toEqual([]);
});

test("a failed delivery load offers a working guest retry", async ({
  page,
  baseURL,
}) => {
  await page.route("**/api/session?*", (route) => route.abort(), { times: 1 });
  await page.goto((publicURL || baseURL) + "/try/");
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(
    page.getByRole("button", { name: "Continue as receiver" }),
  ).toBeVisible();
});

test("loopback aliases accept same-origin actions and reject cross-origin writes", async ({
  request,
}) => {
  test.skip(
    !publicURL?.startsWith("http://127.0.0.1:"),
    "Local guest server only",
  );
  const local = publicURL!.replace("127.0.0.1", "localhost");
  const res = await request.get(local + "/api/session?enter=1");
  expect(res.ok()).toBe(true);
  const s = await res.json();
  expect(s.mode).toBe("public");
  const act = (origin: string) =>
    request.post(local + "/api/sample/orders/" + s.sample.order.id, {
      headers: { Origin: origin, "X-DockCount": "1", "X-CSRF": s.sample.csrf },
      data: {
        rev: s.sample.order.rev,
        cmd: { type: "role", role: "receiver" },
      },
    });
  expect((await act(publicURL!)).status()).toBe(403);
  expect((await act(local)).status()).toBe(200);
});
