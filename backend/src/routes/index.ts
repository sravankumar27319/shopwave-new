import { Router } from "express";
import rateLimit from "express-rate-limit";
import prisma from "../config/prisma.js";
import authRoutes from "./authRoutes.js";
import productRoutes from "./productRoutes.js";
import categoryRoutes from "./categoryRoutes.js";
import cartRoutes from "./cartRoutes.js";
import wishlistRoutes from "./wishlistRoutes.js";
import addressRoutes from "./addressRoutes.js";
import orderRoutes from "./orderRoutes.js";
import paymentRoutes from "./paymentRoutes.js";
import reviewRoutes from "./reviewRoutes.js";
import inventoryRoutes from "./inventoryRoutes.js";
import adminRoutes from "./adminRoutes.js";
import { getPublicHomepageHandler } from "../controllers/adminController.js";
import { checkout } from "../controllers/orderController.js";
import { authenticate } from "../middleware/index.js";


const router = Router();

// NOTE: In-memory rateLimit is per-process. If horizontally scaling across multiple
// Node instances, configure a shared store (e.g., PostgreSQL or Redis) on these limiters.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many authentication attempts. Please try again later." },
});

const checkoutPaymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === "/webhook",
  message: { success: false, message: "Too many checkout or payment requests. Please wait a moment." },
});

const catalogSearchLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many catalog requests. Please slow down." },
});

router.get("/health", async (_req, res) => {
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
      status: "error",
      database: "disconnected",
      timestamp: new Date().toISOString(),
    });
  }
});

router.use("/auth", authLimiter, authRoutes);
router.use("/products", catalogSearchLimiter, productRoutes);
router.use("/categories", categoryRoutes);
router.use("/cart", cartRoutes);
router.use("/wishlist", wishlistRoutes);
router.use("/addresses", addressRoutes);
router.post("/checkout", checkoutPaymentLimiter, authenticate, checkout);
router.use("/orders", orderRoutes);
router.use("/payments", checkoutPaymentLimiter, paymentRoutes);
router.use("/reviews", reviewRoutes);
router.use("/inventory", inventoryRoutes);
router.use("/admin", adminRoutes);
router.get("/homepage", getPublicHomepageHandler);


export default router;
