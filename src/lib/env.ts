/** Read at call time so that a changed .env only needs a restart, not a rebuild. */
export const env = {
  get appUrl() {
    const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    return (process.env.APP_URL || (vercel ? `https://${vercel}` : "http://localhost:3000")).replace(/\/$/, "");
  },
  /**
   * Mock payments hand out goods for free, so in production they need a second, explicit
   * switch and are refused as soon as any Stripe key is present. Anything unclear is "disabled".
   */
  get paymentMode(): "mock" | "stripe" | "disabled" {
    const mode = process.env.PAYMENT_MODE;
    if (mode === "stripe") return "stripe";
    if (process.env.NODE_ENV !== "production") return !mode || mode === "mock" ? "mock" : "disabled";
    const allowed = process.env.ALLOW_MOCK_PAYMENTS === "true" && !process.env.STRIPE_SECRET_KEY;
    return mode === "mock" && allowed ? "mock" : "disabled";
  },
  get currency() {
    return (process.env.CURRENCY || "inr").toLowerCase();
  },
  /** Off unless explicitly enabled: new shops wait for an admin. */
  get vendorAutoApprove() {
    return process.env.VENDOR_AUTO_APPROVE === "true";
  },
};
