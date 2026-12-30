// This file configures the initialization of Sentry on the server.
// The config you add here will be used whenever the server handles a request.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://7a17aa423061bc4fd67096ed1c64de3f@o4507244273205248.ingest.de.sentry.io/4507244279496784",

  // Adjust this value in production, or use tracesSampler for greater control
  tracesSampleRate: 1,

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,

  // Next.js 14.2.x crashes internally on null promise rejections before reporting
  // the real error. Filter the noise until the framework patch is deployed.
  ignoreErrors: ["Cannot read properties of null (reading 'digest')"],

  // uncomment the line below to enable Spotlight (https://spotlightjs.com)
  // spotlight: process.env.NODE_ENV === 'development',
});
