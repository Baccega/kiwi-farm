import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://7a17aa423061bc4fd67096ed1c64de3f@o4507244273205248.ingest.de.sentry.io/4507244279496784",
  beforeSend(event) {
    if (window.location.pathname.includes("/checkout")) return null;
    if (event.request) delete event.request.url;
    delete event.breadcrumbs;
    return event;
  },
});
