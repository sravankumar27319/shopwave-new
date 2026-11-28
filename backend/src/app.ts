import express from "express";
import cors from "cors";
import helmet from "helmet";
import config from "./config/index.js";
import prisma from "./config/prisma.js";
import routes from "./routes/index.js";
import {
  requestContextMiddleware,
  notFoundHandler,
  errorHandler,
} from "./middleware/index.js";

const app = express();

const allowedOrigins = String(config.corsOrigin || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    credentials: true,
  })
);
app.use(
  express.json({
    limit: "1mb",
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(requestContextMiddleware);

// Mount routes
app.use("/api", routes);

// Root info route
app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    service: "ShopWave API",
    health: "/api/health",
    timestamp: new Date().toISOString(),
  });
});

// Direct readiness check
app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: "ok",
      database: "connected",
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      status: "degraded",
      database: "disconnected",
      timestamp: new Date().toISOString(),
    });
  }
});

// 404 & error handlers
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
