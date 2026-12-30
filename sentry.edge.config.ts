// This file configures the initialization of Sentry for edge features (middleware, edge routes, and so on).
// The config you add here will be used whenever one of the edge features is loaded.
// Note that this config is unrelated to the Vercel Edge Runtime and is also required when running locally.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://7a17aa423061bc4fd67096ed1c64de3f@o4507244273205248.ingest.de.sentry.io/4507244279496784",

  beforeSend(event) {
    if (event.request?.url?.includes("/checkout") || event.request?.url?.includes("/api/stripe/webhook")) {
      return null;
    }
    delete event.request;
    delete event.breadcrumbs;
    return event;
  },
});
