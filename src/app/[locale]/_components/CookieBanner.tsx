"use client";
import {
  ConsentDialog,
  ConsentBanner,
  useConsent,
  useExplicitChoice,
} from "@c15t/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import posthog from "posthog-js";
import { useEffect } from "react";
import { buttonVariants } from "~/components/ui/button";

export default function CookiesBanner({ locale }: { locale: string }) {
  const t = useTranslations("Cookies");
  const measurementAllowed = useConsent("measurement");
  const hasChoice = useExplicitChoice() !== null;

  useEffect(() => {
    if (!measurementAllowed || !hasChoice) {
      if (posthog.__loaded) posthog.opt_out_capturing();
      return;
    }
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if (!key) return;
    if (!posthog.__loaded) {
      posthog.init(key, {
        api_host: "/ingest",
        ui_host: "https://eu.i.posthog.com",
        disable_session_recording: true,
        before_send: (event) => {
          if (window.location.pathname.includes("/checkout")) return null;
          if (JSON.stringify(event?.properties).includes("session_id=")) return null;
          return event;
        },
      });
    } else if (posthog.has_opted_out_capturing()) {
      posthog.opt_in_capturing();
    }
  }, [measurementAllowed, hasChoice]);

  return (
    <>
      <ConsentBanner
        title={t("bannerTitle")}
        description={
          <>
            {t.rich("bannerDescription", {
              posthog: (chunks) => (
                <Link
                  className={buttonVariants({
                    variant: "link",
                    size: "inline-link",
                  })}
                  href={"https://posthog.com/"}
                >
                  {chunks}
                </Link>
              ),
              sentry: (chunks) => (
                <Link
                  className={buttonVariants({
                    variant: "link",
                    size: "inline-link",
                  })}
                  href={"https://sentry.io/welcome/"}
                >
                  {chunks}
                </Link>
              ),
              privacyPolicy: (chunks) => (
                <Link
                  className={buttonVariants({
                    variant: "link",
                    size: "inline-link",
                  })}
                  href={`/${locale}/privacy`}
                >
                  {chunks}
                </Link>
              ),
              termsAndConditions: (chunks) => (
                <Link
                  className={buttonVariants({
                    variant: "link",
                    size: "inline-link",
                  })}
                  href={`/${locale}/terms-and-conditions`}
                >
                  {chunks}
                </Link>
              ),
            })}
          </>
        }
      />
      <ConsentDialog />
    </>
  );
}
