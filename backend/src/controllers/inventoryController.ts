import type { Request, Response, NextFunction } from "express";
import type { AuthRequest } from "../middleware/index.js";
import {
  getProductAvailability,
  getBatchAvailability,
  getAdminInventoryList,
  adjustAdminInventory,
  getInventoryMovements,
  exportInventoryCsv,
} from "../services/inventoryService.js";
import {
  batchAvailabilitySchema,
  adminInventoryQuerySchema,
  adjustInventorySchema,
} from "../validators/inventoryValidator.js";
import { AppError } from "../utils/AppError.js";

export async function getProductAvailabilityHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const productId = (req.params["productId"] as string) || "";
    const availability = await getProductAvailability(productId);
    res.status(200).json({ success: true, data: availability });
  } catch (err) {
    next(err);
  }
}

export async function getBatchAvailabilityHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { productIds } = batchAvailabilitySchema.parse(req.body);
    const availability = await getBatchAvailability(productIds);
    res.status(200).json({ success: true, data: availability });
  } catch (err) {
    next(err);
  }
}

export async function listAdminInventoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = adminInventoryQuerySchema.parse(req.query);
    const result = await getAdminInventoryList(query);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function adjustAdminInventoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authUser = (req as unknown as AuthRequest).user;
    const productId = (req.params["productId"] as string) || "";
    if (!productId) {
      throw new AppError("Product ID is required", 400);
    }
    const input = adjustInventorySchema.parse(req.body);
    const updated = await adjustAdminInventory(productId, input, authUser.id);
    res.status(200).json({
      success: true,
      message: "Inventory updated successfully",
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

export async function getInventoryMovementsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const productId = (req.params["productId"] as string) || "";
    if (!productId) {
      throw new AppError("Product ID is required", 400);
    }
    const movements = await getInventoryMovements(productId);
    res.status(200).json({ success: true, data: movements });
  } catch (err) {
    next(err);
  }
}

export async function exportInventoryCsvHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const csv = await exportInventoryCsv();
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="shopwave-inventory.csv"'
    );
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
}
