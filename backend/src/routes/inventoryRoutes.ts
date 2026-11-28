import { Router } from "express";
import {
  getProductAvailabilityHandler,
  getBatchAvailabilityHandler,
  listAdminInventoryHandler,
  adjustAdminInventoryHandler,
  getInventoryMovementsHandler,
  exportInventoryCsvHandler,
} from "../controllers/inventoryController.js";
import { authenticate, authorize } from "../middleware/index.js";

const router = Router();

// Public availability endpoints
router.get("/availability/:productId", getProductAvailabilityHandler);
router.post("/availability/batch", getBatchAvailabilityHandler);

// Admin inventory management endpoints
router.get("/admin", authenticate, authorize("ADMIN"), listAdminInventoryHandler);
router.get("/admin/export", authenticate, authorize("ADMIN"), exportInventoryCsvHandler);
router.get(
  "/admin/:productId/movements",
  authenticate,
  authorize("ADMIN"),
  getInventoryMovementsHandler
);
router.patch(
  "/admin/:productId",
  authenticate,
  authorize("ADMIN"),
  adjustAdminInventoryHandler
);

export default router;
