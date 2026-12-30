"use client";

import { Suspense, useEffect } from "react";
import { redirect, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useStripeSession } from "./_hooks/useStripeSession";
import { useBasketStore } from "~/app/[locale]/providers";
import { checkoutSessionIdSchema } from "~/types/Api";

function CheckoutSuccess() {
  const t = useTranslations("Checkout");
  const locale = useLocale();
  const sessionId = useSearchParams().get("session_id");
  const { data: session, error } = useStripeSession(sessionId, locale);
  const emptyBasket = useBasketStore((state) => state.emptyBasket);
  const paid = session?.paid === true;

  useEffect(() => {
    if (paid) emptyBasket();
  }, [emptyBasket, paid]);

  if (
    !checkoutSessionIdSchema.safeParse(sessionId).success ||
    error ||
    (session && session.status !== "complete")
  ) {
    redirect(`/${locale}`);
  }

  return (
    <main className="pt-header text-primary-80">
      <section
        id="checkout-success"
        className="container relative flex min-h-section flex-col gap-2 pt-header md:px-16"
      >
        {paid ? (
          <>
            <h1 className="text-center text-3xl font-bold">{t("title")}</h1>
            {session.customer_email && (
              <p className="text-center text-xl font-bold">
                {t("description", { customerEmail: session.customer_email })}
              </p>
            )}
          </>
        ) : (
          <p>{t(session ? "paymentPending" : "loading")}</p>
        )}
      </section>
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense>
      <CheckoutSuccess />
    </Suspense>
  );
}
