import "server-only";
import Stripe from "stripe";
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  timeout: 10_000,
  maxNetworkRetries: 1,
});

export async function getStripeProducts() {
  try {
    const data = (await stripe.products.list({ expand: ["data.default_price"] }))
      .data;
    const products = JSON.parse(JSON.stringify(data)) as Stripe.Product[];
    return products.sort((a, b) => {
      const enabledA = a.metadata?.enabled === "true" ? 1 : 0;
      const enabledB = b.metadata?.enabled === "true" ? 1 : 0;
      return enabledB - enabledA;
    });
  } catch (error) {
    throw toError(error, "Failed to fetch Stripe products");
  }
}

export async function getStripeProduct(id: string) {
  try {
    const data = await stripe.products.retrieve(id, {
      expand: ["default_price"],
    });

    return JSON.parse(JSON.stringify(data)) as Stripe.Product;
  } catch (error) {
    throw toError(error, `Failed to fetch Stripe product ${id}`);
  }
}

function toError(error: unknown, message: string): Error {
  if (error instanceof Error) return error;
  return new Error(message, { cause: error });
}
