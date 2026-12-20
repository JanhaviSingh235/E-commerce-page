import Stripe from "stripe";
import { AppError } from "./errors";

let client: Stripe | undefined;

export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new AppError("Stripe is not configured: set STRIPE_SECRET_KEY or use PAYMENT_MODE=mock", 503);
  return (client ??= new Stripe(key));
}
