import { expect, test } from "@playwright/test";

test.describe("Events real API smoke", () => {
  test("backend health endpoint reports mongo and redis up", async ({ request }) => {
    const apiBase =
      process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:3030/api";
    const healthUrl = apiBase.replace(/\/api\/?$/, "") + "/health";

    const response = await request.get(healthUrl);
    expect(response.ok()).toBeTruthy();

    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.mongo).toBe("up");
    expect(body.redis).toBe("up");
  });

  test("events page loads from real backend without server errors", async ({ page }) => {
    const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:3030/api";
    const endpoint = apiBase.replace(/\/$/, "") + "/public/active-events";
    const [response, navigation] = await Promise.all([
      page.waitForResponse((res) => {
        const url = new URL(res.url());
        return res.request().method() === "GET" &&
          url.origin + url.pathname === endpoint &&
          url.searchParams.has("from") && url.searchParams.has("to");
      }),
      page.goto("/events", { waitUntil: "domcontentloaded" }),
    ]);
    expect(navigation?.ok()).toBe(true);
    expect(response.status()).toBe(200);
    if (new URL(endpoint).origin !== new URL(page.url()).origin) {
      expect(response.headers()["access-control-allow-origin"]).toBe(new URL(page.url()).origin);
    }
    expect(Array.isArray((await response.json()).data)).toBe(true);
    await expect(page.getByTestId("calendar-next-month")).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });
});
