import { test } from "node:test";
import assert from "node:assert/strict";
import { handle, settings, parseOrder } from "../app/api/checkout/stripe.ts";
const origin = "http://localhost:3103";
const order = {
  id: crypto.randomUUID(),
  items: { "airpods-max": 2 },
  pickup: "San Isidro",
};
const session = "cs_test_123";
test("No live keys or arbitrary HTTP return URLs", () => {
  process.env.VOLTA_URL = origin;
  process.env.STRIPE_SECRET_KEY = "sk_live_invalid";
  assert.equal(settings(), null);
  process.env.STRIPE_SECRET_KEY = "sk_test_fake";
  assert.equal(settings().origin, origin);
  process.env.VOLTA_URL = "http://example.com";
  assert.equal(settings(), null);
});
test("Validates quantities, pickup and product ids", () => {
  for (const items of [
    {},
    { fake: 1 },
    [],
    { "airpods-max": -1 },
    { "airpods-max": 11 },
    { "airpods-max": 1.5 },
    { "airpods-max": "1" },
  ])
    assert.equal(parseOrder({ ...order, items }), null);
  assert.equal(parseOrder({ ...order, pickup: "unknown" }), null);
});
test("Creates test checkout in PEN at catalog price and uses idempotency", async () => {
  const response = await handle({ ...order, amount: 1, locale: "en" }, origin, {
    create: async (params, options) => {
      assert.equal(params.line_items[0].price_data.unit_amount, 219900);
      assert.equal(params.line_items[0].price_data.currency, "pen");
      assert.equal(params.line_items[0].quantity, 2);
      assert.equal(params.locale, "en");
      assert.deepEqual(params.allowed_payment_method_types, ["card"]);
      assert.equal(options.idempotencyKey, "volta-" + order.id);
      assert.equal(
        params.success_url,
        origin + "/?volta=ok&session={CHECKOUT_SESSION_ID}",
      );
      return {
        id: session,
        livemode: false,
        url: "https://checkout.stripe.com/test",
      };
    },
  });
  assert.equal(response.status, 200);
});
test("Only a matching, complete, paid test session succeeds", async () => {
  const good = {
    id: session,
    livemode: false,
    mode: "payment",
    payment_status: "paid",
    status: "complete",
    currency: "pen",
    amount_total: 439800,
    metadata: parseOrder(order).metadata,
    client_reference_id: order.id,
  };
  const verify = async (overrides) =>
    (
      await handle({ ...order, session }, origin, {
        retrieve: async () => ({ ...good, ...overrides }),
      })
    ).json();
  assert.equal((await verify({})).paid, true);
  for (const overrides of [
    { payment_status: "unpaid" },
    { status: "open" },
    { livemode: true },
    { amount_total: 1 },
    { currency: "usd" },
    { metadata: {} },
    { client_reference_id: "wrong" },
  ])
    assert.equal((await verify(overrides)).paid, false);
});
