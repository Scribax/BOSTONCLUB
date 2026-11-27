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

import express from "express";
import path from "path";
import cors from "cors";
import authRoutes from "./routes/auth.routes";
import apiRoutes from "./routes/api.routes";
import paymentRoutes from "./routes/payments.routes";
import { loggerMiddleware, logger } from "./utils/logger";

const DEFAULT_ALLOWED_ORIGINS = [
  "https://mybostonclub.com",
  "http://localhost:3000",
  "http://localhost:8081",
];

const EXTRA_ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const ALLOWED_ORIGINS = Array.from(
  new Set([...DEFAULT_ALLOWED_ORIGINS, ...EXTRA_ALLOWED_ORIGINS])
);

const app = express();
app.set("trust proxy", 1);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || ALLOWED_ORIGINS.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS bloqueado: ${origin}`));
    }
  },
  credentials: true,
}));

app.use(loggerMiddleware);

app.use(express.json({ limit: '5mb' })); // allow base64 image uploads

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Boston Club API is running" });
});



app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api", apiRoutes);

if (sentryDsn && sentryDsn !== "placeholder_value") {
  Sentry.setupExpressErrorHandler(app);
}

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err?.code === "LIMIT_FILE_SIZE") {
    res.status(413).json({ message: "El archivo excede el tamaño máximo permitido." });
    return;
  }
  if (err?.message?.includes("File type not supported") || err?.message?.includes("Only video files")) {
    res.status(400).json({ message: err.message });
    return;
  }
  if (err?.message?.startsWith("CORS bloqueado")) {
    res.status(403).json({ message: err.message });
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ message: "JSON inválido en el cuerpo de la petición." });
    return;
  }
  logger.error({ err }, "Unhandled Express error");
  res.status(500).json({ message: "Server Error" });
});

const PORT = process.env.PORT || 8080;
app.listen(Number(PORT), "0.0.0.0", () => {
  logger.info(`Server is running on port ${PORT} (Network Accessible)`);
  console.log(`Server is running on port ${PORT} (Network Accessible)`);
});
