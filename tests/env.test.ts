import assert from "node:assert/strict";
import { it } from "node:test";
import { env } from "../src/lib/env";

function modeWith(vars: Record<string, string>) {
  for (const key of ["NODE_ENV", "PAYMENT_MODE", "ALLOW_MOCK_PAYMENTS", "STRIPE_SECRET_KEY"]) delete process.env[key];
  Object.assign(process.env, vars);
  return env.paymentMode;
}

it("never enables mock payments in production by accident", () => {
  const production = { NODE_ENV: "production" };
  const allowed = { ...production, PAYMENT_MODE: "mock", ALLOW_MOCK_PAYMENTS: "true" };
  assert.equal(modeWith(production), "disabled");
  assert.equal(modeWith({ ...production, PAYMENT_MODE: "mock" }), "disabled");
  assert.equal(modeWith({ ...production, ALLOW_MOCK_PAYMENTS: "true" }), "disabled");
  assert.equal(modeWith({ ...allowed, STRIPE_SECRET_KEY: "placeholder" }), "disabled");
  assert.equal(modeWith(allowed), "mock");
  assert.equal(modeWith({ ...production, PAYMENT_MODE: "stripe" }), "stripe");
});

it("defaults to mock in development, but not on a typo", () => {
  assert.equal(modeWith({}), "mock");
  assert.equal(modeWith({ PAYMENT_MODE: "Stripe" }), "disabled");
});
