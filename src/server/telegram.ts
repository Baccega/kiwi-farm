import "server-only";
import type Stripe from "stripe";
import { env } from "~/env";

export async function sendOrderNotification(
  session: Stripe.Checkout.Session,
  live: boolean,
) {
  const shipping = session.shipping_details;
  const selectedMunicipality = session.metadata?.delivery_municipality;
  const city = shipping?.address?.city;
  const shippingCost = session.shipping_cost?.amount_total ?? 0;
  const shippingRate = session.shipping_cost?.shipping_rate;
  const total = session.amount_total ?? 0;

  const message = [
    `${live ? "" : "🚧 TEST 🚧 "}${selectedMunicipality ? "HOLD ORDER: verify local delivery address and rate" : "New paid order"}`,
    `Stripe order: ${session.id}`,
    `Total: ${(total / 100).toFixed(2)}€`,
    `Items: ${((total - shippingCost) / 100).toFixed(2)}€`,
    ...(session.line_items?.data.map(
      (item) =>
        `- x${item.quantity} ${item.description} (${(item.amount_total / 100).toFixed(2)}€)`,
    ) ?? []),
    `Shipping: ${typeof shippingRate === "object" ? (shippingRate?.display_name ?? "") : ""} (${(shippingCost / 100).toFixed(2)}€)`,
    ...(selectedMunicipality
      ? [`Selected municipality: ${selectedMunicipality}`]
      : []),
    ...[
      shipping?.name,
      shipping?.address?.line1,
      shipping?.address?.line2,
      [
        shipping?.address?.postal_code,
        city,
        shipping?.address?.state,
        shipping?.address?.country,
      ]
        .filter(Boolean)
        .join(" "),
    ]
      .filter(Boolean)
      .map((part) => `- ${part?.replace(/[\r\n\u2028\u2029]/g, " ")}`),
  ].join("\n");

  const response = await fetch(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHAT_IDS.split(",")[0],
        text: message.slice(0, 4_096),
      }),
      signal: AbortSignal.timeout(8_000),
    },
  );
  const result = (await response.json()) as { ok?: boolean };
  if (!response.ok || result.ok !== true)
    throw new Error("Telegram rejected the notification");
}
