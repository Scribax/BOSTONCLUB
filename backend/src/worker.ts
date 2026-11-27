import * as Sentry from "@sentry/node";
import { nodeProfilingIntegration } from "@sentry/profiling-node";
import "dotenv/config";

const sentryDsn = process.env.SENTRY_DSN;
if (sentryDsn && sentryDsn !== "placeholder_value") {
  Sentry.init({
    dsn: sentryDsn,
    integrations: [
      nodeProfilingIntegration(),
    ],
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
    profilesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  });
}

import { logger } from "./utils/logger";
import "./workers/push.worker";
// Import other workers here as they are added

logger.info("Worker process started successfully.");
