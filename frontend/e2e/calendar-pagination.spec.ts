import { test, expect } from "@playwright/test";

test("Loads events beyond the first page when switching months", async ({
  page,
}) => {
  await page.route("**/api/public/active-events*", async (route) => {
    const url = new URL(route.request().url());
    const pageNum = Number(url.searchParams.get("page") || "1");
    const limit = Number(url.searchParams.get("limit") || "100");
    const from = "2027-02-15";

    // Build mock response for next-month multi-page calendar load
    if (pageNum === 1) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [
            {
              _id: "ev-1",
              date: from || "2027-02-15",
              time: "18:00",
              startsAtUtc: `${from || "2027-02-15"}T17:00:00.000Z`,
              timezone: "Europe/Amsterdam",
              price: 10,
              seats: 10,
              parentEvent: {
                _id: "p-1",
                title: { uk: "Подія сторінка 1", en: "Event page 1" },
                description: { uk: "Опис 1", en: "Desc 1" },
                images: [],
              },
            },
          ],
          pagination: { total: 250, page: 1, limit, totalPages: 3 },
        }),
      });
      return;
    }

    if (pageNum === 2) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [],
          pagination: { total: 250, page: 2, limit, totalPages: 3 },
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            _id: "ev-250",
            date: from || "2027-02-15",
            time: "19:00",
            startsAtUtc: `${from || "2027-02-15"}T18:00:00.000Z`,
            timezone: "Europe/Amsterdam",
            price: 15,
            seats: 5,
            parentEvent: {
              _id: "p-250",
              title: { uk: "Fixture event #250", en: "Fixture event #250" },
              description: { uk: "Опис 250", en: "Desc 250" },
              images: [],
            },
          },
        ],
        pagination: { total: 250, page: 3, limit, totalPages: 3 },
      }),
    });
  });

  await page.goto("/uk/events");
  await page.getByRole("button", { name: "Next Month" }).click();
  await page.getByRole("button", { name: "15", exact: true }).click();

  await expect(page.getByText("Fixture event #250")).toBeVisible();
});
