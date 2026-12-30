import { randomUUID } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { env } from "~/env";
import { host } from "~/config";
import {
  AVAILABLE_COUNTRIES,
  AVAILABLE_COUNTRIES_ZONES,
  getDHLShippingPrice,
  WEIGHT_LIMIT,
} from "~/lib/dhl";
import {
  AVAILABLE_HOME_DELIVERIES,
  getHomeDeliveryShippingPrice,
} from "~/lib/homeDelivery";
import { getPickupShippingOption } from "~/lib/pickup";
import { getAllProductsSlugs, getStripeIdFromSlug } from "~/lib/products";
import { readRequestBody } from "~/server/requestBody";
import { stripe } from "~/server/stripeQueries";
import {
  checkoutSessionIdSchema,
  createCheckoutSessionRequestSchema,
} from "~/types/Api";

const catalog = new Set<string>(getAllProductsSlugs().map(getStripeIdFromSlug));
const noStore = { "Cache-Control": "private, no-store" };

function trustedOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (
    origin === host ||
    (host === "https://legiumelle.com" &&
      origin === "https://www.legiumelle.com")
  ) {
    return origin;
  }
  if (
    process.env.NODE_ENV !== "production" &&
    origin === request.nextUrl.origin &&
    ["localhost", "127.0.0.1", "[::1]"].includes(request.nextUrl.hostname)
  ) {
    return origin;
  }
  return null;
}

function checkoutError(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: noStore });
}

export async function GET(request: NextRequest) {
  const sessionId = checkoutSessionIdSchema.safeParse(
    request.nextUrl.searchParams.get("session_id"),
  );
  if (!sessionId.success) return checkoutError("Invalid checkout session", 400);

  const proof = request.cookies.get(sessionId.data)?.value;
  if (!proof) return checkoutError("Checkout session not found", 404);

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId.data);
    if (
      session.metadata?.store !== "kiwi-farm" ||
      session.client_reference_id !== proof
    ) {
      return checkoutError("Checkout session not found", 404);
    }
    const paid =
      session.status === "complete" && session.payment_status === "paid";
    return NextResponse.json(
      {
        status: session.status,
        paid,
        customer_email: paid ? (session.customer_details?.email ?? null) : null,
      },
      { headers: noStore },
    );
  } catch {
    console.error("Could not retrieve checkout session");
    return checkoutError("Could not retrieve checkout session", 502);
  }
}

export async function POST(request: NextRequest) {
  const origin = trustedOrigin(request);
  if (!origin) return checkoutError("Invalid origin", 403);
  if (process.env.NODE_ENV === "production" && !env.STRIPE_WEBHOOK_SECRET) {
    return checkoutError("Checkout is unavailable", 503);
  }
  if (
    request.headers.get("content-type")?.split(";")[0] !== "application/json"
  ) {
    return checkoutError("Expected JSON", 415);
  }

  let payload: unknown;
  try {
    const body = await readRequestBody(request, 8_192);
    if (body === null) return checkoutError("Request is too large", 413);
    payload = JSON.parse(body);
  } catch {
    return checkoutError("Invalid JSON", 400);
  }

  const result = createCheckoutSessionRequestSchema.safeParse(payload);
  if (!result.success) return checkoutError("Invalid checkout details", 400);
  const { locale, items, shippingLocation } = result.data;
  if (request.nextUrl.pathname !== `/${locale}/checkout/api`) {
    return checkoutError("Invalid checkout locale", 400);
  }

  const isPickup = shippingLocation === "pickup";
  const homeDelivery = Object.hasOwn(
    AVAILABLE_HOME_DELIVERIES,
    shippingLocation,
  )
    ? AVAILABLE_HOME_DELIVERIES[shippingLocation]
    : undefined;
  const country = AVAILABLE_COUNTRIES.find(
    (country) => country === shippingLocation,
  );
  if (!isPickup && !homeDelivery && !country) {
    return checkoutError("Invalid shipping destination", 400);
  }

  try {
    const prices = await Promise.all(
      items.map(async (item) => {
        try {
          return await stripe.prices.retrieve(item.price, {
            expand: ["product"],
          });
        } catch (error) {
          if (
            error instanceof Error &&
            "code" in error &&
            error.code === "resource_missing"
          ) {
            return null;
          }
          throw error;
        }
      }),
    );

    let totalCents = 0;
    let totalWeight = 0;
    for (const [index, item] of items.entries()) {
      const price = prices[index];
      const product = price?.product;
      if (
        !price?.active ||
        price.type !== "one_time" ||
        price.currency !== "eur" ||
        price.unit_amount === null ||
        price.unit_amount <= 0 ||
        !product ||
        typeof product === "string" ||
        product.deleted ||
        !product.active ||
        !catalog.has(product.id) ||
        product.default_price !== price.id ||
        product.metadata.enabled === "false" ||
        product.metadata.reservation_only === "true"
      ) {
        return checkoutError("A product is unavailable for checkout", 400);
      }
      totalCents += price.unit_amount * item.quantity;
      if (country) {
        const weight = Number(product.metadata.weight);
        if (!Number.isFinite(weight) || weight <= 0) {
          return checkoutError("A product is unavailable for shipping", 400);
        }
        totalWeight += weight * item.quantity;
      }
    }

    let shippingRate = getPickupShippingOption().shipping_id;
    let shippingAddress:
      Stripe.Checkout.SessionCreateParams.ShippingAddressCollection | undefined;
    if (homeDelivery) {
      shippingRate = getHomeDeliveryShippingPrice(
        totalCents / 100,
        homeDelivery.zone,
      ).shipping_id;
      shippingAddress = { allowed_countries: ["IT"] };
    } else if (country) {
      if (totalWeight > WEIGHT_LIMIT)
        return checkoutError("Shipping weight limit exceeded", 400);
      shippingRate = getDHLShippingPrice(
        totalWeight,
        AVAILABLE_COUNTRIES_ZONES[country]?.zone,
      ).shipping_id;
      shippingAddress = { allowed_countries: [country] };
    }
    if (shippingRate === "NO_SHIPPING_ID")
      return checkoutError("Shipping is unavailable", 400);

    const proof = randomUUID();
    const session = await stripe.checkout.sessions.create({
      locale,
      ui_mode: "embedded",
      line_items: items,
      mode: "payment",
      shipping_address_collection: shippingAddress,
      shipping_options: [{ shipping_rate: shippingRate }],
      client_reference_id: proof,
      metadata: {
        store: "kiwi-farm",
        ...(homeDelivery ? { delivery_municipality: shippingLocation } : {}),
      },
      return_url: `${origin}/${locale}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    });
    if (!session.client_secret)
      return checkoutError("Could not start checkout", 502);

    const response = NextResponse.json(
      { clientSecret: session.client_secret },
      { headers: noStore },
    );
    response.cookies.set(session.id, proof, {
      httpOnly: true,
      secure: origin.startsWith("https:"),
      sameSite: "lax",
      path: `/${locale}/checkout/api`,
      maxAge: 172_800,
    });
    return response;
  } catch {
    console.error("Could not create checkout session");
    return checkoutError("Could not start checkout", 502);
  }
}
