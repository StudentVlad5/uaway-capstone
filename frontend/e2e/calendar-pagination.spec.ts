import { test, expect } from "@playwright/test";

const TARGET_DATE = "2027-02-15";

function buildEvent(index: number, date: string) {
  return {
    _id: `ev-${index}`,
    date,
    time: "18:00",
    startsAtUtc: `${date}T17:00:00.000Z`,
    timezone: "Europe/Amsterdam",
    price: 15,
    seats: 5,
    parentEvent: {
      _id: `p-${index}`,
      title: {
        uk: `Fixture event #${index}`,
        en: `Fixture event #${index}`,
      },
      description: {
        uk: `РћРїРёСЃ РїРѕРґС–С— #${index}`,
        en: `Description #${index}`,
      },
      images: [],
    },
  };
}

test("Loads events beyond the first page when switching months", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2027-01-10T12:00:00Z"));

  const requestedPages: number[] = [];

  await page.route("**/api/public/active-events*", async (route) => {
    const url = new URL(route.request().url());
    const pageNum = Number(url.searchParams.get("page") || "1");
    const limit = Number(url.searchParams.get("limit") || "100");
    const from = url.searchParams.get("from") || "";
    const to = url.searchParams.get("to") || "";

    const includesTarget = Boolean(
      from && to && from <= TARGET_DATE && TARGET_DATE <= to,
    );

    if (!includesTarget) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [],
          pagination: { total: 0, page: 1, limit, totalPages: 1 },
        }),
      });
      return;
    }

    requestedPages.push(pageNum);

    if (pageNum === 1) {
      const data = Array.from({ length: 100 }, (_, i) =>
        buildEvent(i + 1, "2027-02-10"),
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data,
          pagination: { total: 250, page: 1, limit, totalPages: 3 },
        }),
      });
      return;
    }

    if (pageNum === 2) {
      const data = Array.from({ length: 100 }, (_, i) =>
        buildEvent(i + 101, "2027-02-12"),
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data,
          pagination: { total: 250, page: 2, limit, totalPages: 3 },
        }),
      });
      return;
    }

    const data = Array.from({ length: 50 }, (_, i) =>
      buildEvent(i + 201, TARGET_DATE),
    );
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data,
        pagination: { total: 250, page: 3, limit, totalPages: 3 },
      }),
    });
  });

  await page.goto("/events");
  await page.getByRole("button", { name: "Next Month" }).click();
  await page.getByRole("button", { name: "15", exact: true }).click();

  await expect(page.getByText("Fixture event #250")).toBeVisible();
  expect(requestedPages).toEqual([1, 2, 3]);
});
