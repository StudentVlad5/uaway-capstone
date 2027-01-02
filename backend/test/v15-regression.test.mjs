/* global AbortController, URL */
import vm from "node:vm";
import { stripTypeScriptTypes } from "node:module";
import { readFileSync as read } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
const source = read("../frontend/helper/api/getPublicData.ts", "utf8");
async function capture(browser) {
  let call;
  const client = (base) => ({
    get: async (path, config) => {
      call = { path, base, config };
      return { data: { data: [], pagination: { totalPages: 1 } } };
    },
  });
  const mod = new vm.SourceTextModule(stripTypeScriptTypes(source));
  await mod.link((name) => {
    const keys = [
      "default",
      "ISpecialist",
      "IProduct",
      "IProductsResponse",
      "IActiveEvent",
      "IOrder",
      "ITestimonial",
      "ICategory",
      "ServiceApi",
      "PaginationProps",
    ];
    return new vm.SyntheticModule(keys, function () {
      this.setExport(
        "default",
        client(name === "./axios" ? "http://backend.test:3030/api" : undefined),
      );
    });
  });
  await mod.evaluate();
  const signal = new AbortController().signal;
  await mod.namespace.getPublicActiveEvents({
    page: 1,
    limit: 100,
    filter: "active",
    signal,
  });
  return { ...call, signal, browser };
}
for (const browser of [false, true])
  test(
    browser
      ? "separate frontend and API origins"
      : "server without document origin",
    async () => {
      const { path, base } = await capture(browser);
      const target = base ? base + "/" + path.replace(/^\//, "") : path;
      assert.equal(
        new URL(target, browser ? "http://frontend.test:3000" : undefined).href,
        "http://backend.test:3030/api/public/active-events",
      );
    },
  );
test("abort signal is passed outside query params", async () => {
  const { signal, config } = await capture(true);
  assert.equal(config.signal, signal);
  assert.equal(config.params.signal, undefined);
});
