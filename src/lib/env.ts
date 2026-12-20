/** Read at call time so that a changed .env only needs a restart, not a rebuild. */
export const env = {
  get appUrl() {
    return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  },
  get paymentMode(): "mock" | "stripe" {
    return process.env.PAYMENT_MODE === "stripe" ? "stripe" : "mock";
  },
  get currency() {
    return (process.env.CURRENCY || "inr").toLowerCase();
  },
  get vendorAutoApprove() {
    return process.env.VENDOR_AUTO_APPROVE === "true";
  },
};
