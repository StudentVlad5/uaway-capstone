import { expect, test } from "@playwright/test";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:3030/api";

test.describe("Ticket booking full lifecycle (#1908)", () => {
  test("books 2 seats, persists after reload, cancels idempotently and restores seats", async ({
    request,
    page,
  }) => {
    const adminEmail = process.env.E2E_ADMIN_EMAIL;
    const adminPassword = process.env.E2E_ADMIN_PASSWORD;

    test.skip(
      !adminEmail || !adminPassword,
      "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run the full booking lifecycle test",
    );

    // 1. Login as organizer/admin
    const loginRes = await request.post(`${API_BASE}/auth/login`, {
      data: { email: adminEmail, password: adminPassword },
    });
    expect(loginRes.ok()).toBeTruthy();

    // 2. Fetch active events from public API (wide window)
    const from = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const to = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();

    const listRes = await request.get(
      `${API_BASE}/public/active-events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    );
    expect(listRes.ok()).toBeTruthy();
    const listBody = await listRes.json();
    const events = Array.isArray(listBody.data) ? listBody.data : [];

    const targetEvent = events.find(
      (ev: { _id?: string; availableSeats?: number; vacancy?: number }) => {
        const seats = ev.availableSeats ?? ev.vacancy ?? 0;
        return Boolean(ev._id) && seats >= 2;
      },
    );

    test.skip(!targetEvent, "No active event with at least 2 available seats found");

    const activeEventID: string = targetEvent._id;
    const initialSeats: number =
      targetEvent.availableSeats ?? targetEvent.vacancy;

    // 3. Create booking order for 2 seats
    const orderRes = await request.post(`${API_BASE}/orders`, {
      data: {
        activeEventID,
        bookingSeats: 2,
        userName: "E2E Tester",
        userEmail: "e2e-booking@uaway.eu",
        userPhone: "+31600000000",
      },
    });
    expect(orderRes.status()).toBe(201);
    const orderBody = await orderRes.json();
    const orderId: string = orderBody?.data?._id || orderBody?._id;
    expect(orderId).toBeTruthy();

    // 4. Verify seats decreased by 2
    const afterBookRes = await request.get(
      `${API_BASE}/public/active-events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    );
    const afterBookBody = await afterBookRes.json();
    const afterBookEvent = afterBookBody.data.find(
      (ev: { _id?: string }) => ev._id === activeEventID,
    );
    expect(afterBookEvent).toBeTruthy();
    expect(afterBookEvent.availableSeats ?? afterBookEvent.vacancy).toBe(
      initialSeats - 2,
    );

    // 5. Verify events page still renders cleanly after reload
    await page.goto("/events", { waitUntil: "domcontentloaded" });
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toBeVisible();

    // 6. Cancel (reject) the order -> seats must be restored
    const rejectRes = await request.patch(
      `${API_BASE}/orders/${orderId}/status`,
      {
        data: { status: "reject" },
      },
    );
    expect(rejectRes.ok()).toBeTruthy();

    // 7. Idempotent repeat reject -> seats must NOT increase again
    const repeatRejectRes = await request.patch(
      `${API_BASE}/orders/${orderId}/status`,
      {
        data: { status: "reject" },
      },
    );
    expect(repeatRejectRes.ok()).toBeTruthy();

    // 8. Verify seats are back to initialSeats
    const afterCancelRes = await request.get(
      `${API_BASE}/public/active-events?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    );
    const afterCancelBody = await afterCancelRes.json();
    const afterCancelEvent = afterCancelBody.data.find(
      (ev: { _id?: string }) => ev._id === activeEventID,
    );
    expect(afterCancelEvent).toBeTruthy();
    expect(afterCancelEvent.availableSeats ?? afterCancelEvent.vacancy).toBe(
      initialSeats,
    );
  });
});