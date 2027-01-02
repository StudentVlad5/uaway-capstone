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
    const failedResponses: string[] = [];
    page.on("response", (res) => {
      if (res.url().includes("/api/") && res.status() >= 500) {
        failedResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto("/events", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/(uk\/)?events/);
    await expect(page.locator("body")).toBeVisible();

    expect(failedResponses).toEqual([]);
  });
});