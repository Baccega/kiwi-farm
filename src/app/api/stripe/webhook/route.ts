import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { env } from "~/env";
import { readRequestBody } from "~/server/requestBody";
import { stripe } from "~/server/stripeQueries";
import { sendOrderNotification } from "~/server/telegram";

const pendingNotifications = new Map<string, Promise<void>>();

async function notifyPaidOrder(id: string) {
  const session = await stripe.checkout.sessions.retrieve(id, {
    expand: ["line_items", "shipping_cost.shipping_rate", "payment_intent"],
  });
  if (
    session.metadata?.store !== "kiwi-farm" ||
    session.mode !== "payment" ||
    session.status !== "complete" ||
    session.payment_status !== "paid"
  ) {
    return;
  }

  const payment = session.payment_intent;
  if (!payment || typeof payment === "string") {
    throw new Error("Missing expanded PaymentIntent for paid checkout");
  }
  if (payment.metadata.kiwi_farm_telegram_sent === "true") return;

  await sendOrderNotification(session, session.livemode);
  await stripe.paymentIntents.update(payment.id, {
    metadata: { kiwi_farm_telegram_sent: "true" },
  });
}

async function notifyOnce(id: string) {
  const pending = pendingNotifications.get(id);
  if (pending) return pending;

  const notification = notifyPaidOrder(id);
  pendingNotifications.set(id, notification);
  try {
    await notification;
  } finally {
    pendingNotifications.delete(id);
  }
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response(null, { status: 400 });
  if (!env.STRIPE_WEBHOOK_SECRET) return new Response(null, { status: 503 });

  let event: Stripe.Event;
  try {
    const body = await readRequestBody(request, 262_144);
    if (body === null) return new Response(null, { status: 413 });
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return new Response(null, { status: 400 });
  }

  if (
    event.type !== "checkout.session.completed" &&
    event.type !== "checkout.session.async_payment_succeeded"
  ) {
    return new Response(null, { status: 204 });
  }

  const { id } = event.data.object;
  try {
    await notifyOnce(id);
    return new Response(null, { status: 204 });
  } catch {
    console.error("Could not process Stripe order notification", event.id);
    return NextResponse.json(
      { error: "Could not process event" },
      { status: 503 },
    );
  }
}
