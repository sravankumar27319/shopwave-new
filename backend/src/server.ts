import app from "./app.js";
import config from "./config/index.js";
import { disconnectDatabase } from "./config/prisma.js";
import { releaseExpiredReservations } from "./services/inventoryService.js";
import { logger } from "./utils/logger.js";

// Periodically release expired stock reservations (every 60s)
const reservationSweeper = setInterval(() => {
  releaseExpiredReservations().catch((err) => {
    logger.error("Reservation sweeper error", { error: err?.message || String(err) });
  });
}, 60 * 1000);
reservationSweeper.unref();

const server = app.listen(config.port, () => {
  logger.info("ShopWave server started", {
    port: config.port,
    nodeEnv: config.nodeEnv,
  });
});

let isShuttingDown = false;

async function gracefulShutdown(signal: string) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info("Graceful shutdown initiated", { signal });
  clearInterval(reservationSweeper);

  const forceExitTimer = setTimeout(() => {
    logger.error("Forced shutdown after timeout");
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  server.close(async () => {
    try {
      await disconnectDatabase();
      logger.info("Database connections closed cleanly");
      process.exit(0);
    } catch (err: any) {
      logger.error("Error disconnecting database", { error: err?.message || String(err) });
      process.exit(1);
    }
  });
}

process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => void gracefulShutdown("SIGINT"));

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled promise rejection", {
    reason: reason instanceof Error ? reason.message : String(reason),
  });
});

process.on("uncaughtException", (err) => {
  logger.error("Uncaught exception", { message: err.message });
  void gracefulShutdown("uncaughtException");
});
