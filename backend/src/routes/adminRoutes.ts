import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  dashboardMetricsHandler,
  analyticsHandler,
  listAdminProductsHandler,
  createAdminProductHandler,
  updateAdminProductHandler,
  deleteAdminProductHandler,
  listAdminCategoriesHandler,
  createAdminCategoryHandler,
  updateAdminCategoryHandler,
  deleteAdminCategoryHandler,
  listAdminOrdersHandler,
  adminUpdateOrderStatusHandler,
  adminUpdateOrderTrackingHandler,
  listAdminPaymentsHandler,
  adminRefundPaymentHandler,
  listAdminWebhooksHandler,
  listAdminCustomersHandler,
  getAdminCustomerDetailHandler,
  updateAdminCustomerStatusHandler,
  listAdminHomepageHandler,
  createAdminHomepageHandler,
  updateAdminHomepageHandler,
  deleteAdminHomepageHandler,
  listAdminLogsHandler,
} from "../controllers/adminController.js";
import { authenticate, authorize } from "../middleware/index.js";

const router = Router();

const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many admin requests. Please slow down." },
});

router.use(authenticate, authorize("ADMIN"), adminLimiter);

// Dashboard & Analytics
router.get("/dashboard", dashboardMetricsHandler);
router.get("/analytics", analyticsHandler);

// Products
router.get("/products", listAdminProductsHandler);
router.post("/products", createAdminProductHandler);
router.patch("/products/:id", updateAdminProductHandler);
router.delete("/products/:id", deleteAdminProductHandler);

// Categories
router.get("/categories", listAdminCategoriesHandler);
router.post("/categories", createAdminCategoryHandler);
router.patch("/categories/:id", updateAdminCategoryHandler);
router.delete("/categories/:id", deleteAdminCategoryHandler);

// Orders
router.get("/orders", listAdminOrdersHandler);
router.patch("/orders/:id/status", adminUpdateOrderStatusHandler);
router.patch("/orders/:id/tracking", adminUpdateOrderTrackingHandler);

// Payments & Webhooks
router.get("/payments", listAdminPaymentsHandler);
router.post("/payments/:paymentId/refund", adminRefundPaymentHandler);
router.get("/webhooks", listAdminWebhooksHandler);

// Customers
router.get("/customers", listAdminCustomersHandler);
router.get("/customers/:id", getAdminCustomerDetailHandler);
router.patch("/customers/:id/status", updateAdminCustomerStatusHandler);

// Homepage Content
router.get("/homepage", listAdminHomepageHandler);
router.post("/homepage", createAdminHomepageHandler);
router.patch("/homepage/:id", updateAdminHomepageHandler);
router.delete("/homepage/:id", deleteAdminHomepageHandler);

// Activity Logs
router.get("/logs", listAdminLogsHandler);

export default router;
