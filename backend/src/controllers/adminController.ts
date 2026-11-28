import type { Request, Response, NextFunction } from "express";
import type { AuthRequest } from "../middleware/index.js";
import {
  getAdminDashboardMetrics,
  getAdminAnalytics,
  getAdminProducts,
  updateAdminProduct,
  deleteAdminProduct,
  getAdminCategories,
  createAdminCategory,
  updateAdminCategory,
  deleteAdminCategory,
  getAdminOrders,
  adminChangeOrderStatus,
  adminUpdateOrderTracking,
  getAdminPayments,
  adminRefundPayment,
  getAdminWebhookEvents,
  getAdminCustomers,
  getAdminCustomerDetail,
  updateCustomerAccountStatus,
  getPublicHomepageSections,
  getAdminHomepageSections,
  createHomepageSection,
  updateHomepageSection,
  deleteHomepageSection,
} from "../services/adminService.js";
import { getAdminActivityLogs } from "../services/adminActivityService.js";
import {
  adminProductsQuerySchema,
  adminUpdateProductSchema,
  adminCategorySchema,
  adminOrdersQuerySchema,
  adminOrderTrackingSchema,
  adminPaymentsQuerySchema,
  adminCustomersQuerySchema,
  adminCustomerStatusSchema,
  adminHomepageSectionSchema,
  adminAnalyticsQuerySchema,
  adminLogsQuerySchema,
} from "../validators/adminValidator.js";
import { updateOrderStatusSchema, refundPaymentSchema } from "../validators/paymentValidator.js";
import { createProductSchema } from "../validators/productValidator.js";
import { createProduct } from "../services/productService.js";
import { logAdminAction } from "../services/adminActivityService.js";

export async function dashboardMetricsHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await getAdminDashboardMetrics();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function analyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { range } = adminAnalyticsQuerySchema.parse(req.query);
    const data = await getAdminAnalytics(range);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listAdminProductsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = adminProductsQuerySchema.parse(req.query);
    const data = await getAdminProducts(query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createAdminProductHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminId = (req as unknown as AuthRequest).user.id;
    const validated = createProductSchema.parse(req.body);
    const product = await createProduct(validated);
    await logAdminAction({
      adminId,
      action: "PRODUCT_CREATED",
      entityType: "PRODUCT",
      entityId: product.id,
      afterValue: { name: product.name, sku: product.sku, price: product.price },
    });
    res.status(201).json({ success: true, message: "Product created", data: product });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminProductHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminId = (req as unknown as AuthRequest).user.id;
    const id = (req.params["id"] as string) || "";
    const validated = adminUpdateProductSchema.parse(req.body);
    const product = await updateAdminProduct(id, validated, adminId);
    res.status(200).json({ success: true, message: "Product updated", data: product });
  } catch (err) {
    next(err);
  }
}

export async function deleteAdminProductHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminId = (req as unknown as AuthRequest).user.id;
    const id = (req.params["id"] as string) || "";
    await deleteAdminProduct(id, adminId);
    res.status(200).json({ success: true, message: "Product deleted" });
  } catch (err) {
    next(err);
  }
}

export async function listAdminCategoriesHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await getAdminCategories();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createAdminCategoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminId = (req as unknown as AuthRequest).user.id;
    const validated = adminCategorySchema.parse(req.body);
    const data = await createAdminCategory(validated, adminId);
    res.status(201).json({ success: true, message: "Category created", data });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminCategoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminId = (req as unknown as AuthRequest).user.id;
    const id = (req.params["id"] as string) || "";
    const validated = adminCategorySchema.parse(req.body);
    const data = await updateAdminCategory(id, validated, adminId);
    res.status(200).json({ success: true, message: "Category updated", data });
  } catch (err) {
    next(err);
  }
}

export async function deleteAdminCategoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminId = (req as unknown as AuthRequest).user.id;
    const id = (req.params["id"] as string) || "";
    await deleteAdminCategory(id, adminId);
    res.status(200).json({ success: true, message: "Category deleted" });
  } catch (err) {
    next(err);
  }
}

export async function listAdminOrdersHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = adminOrdersQuerySchema.parse(req.query);
    const data = await getAdminOrders(query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function adminUpdateOrderStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminId = (req as unknown as AuthRequest).user.id;
    const id = (req.params["id"] as string) || "";
    const { status } = updateOrderStatusSchema.parse(req.body);
    const note = typeof req.body?.note === "string" ? req.body.note : undefined;
    const data = await adminChangeOrderStatus(id, status, adminId, note);
    res.status(200).json({ success: true, message: `Order updated to ${status}`, data });
  } catch (err) {
    next(err);
  }
}

export async function adminUpdateOrderTrackingHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminId = (req as unknown as AuthRequest).user.id;
    const id = (req.params["id"] as string) || "";
    const validated = adminOrderTrackingSchema.parse(req.body);
    const data = await adminUpdateOrderTracking(id, validated, adminId);
    res.status(200).json({ success: true, message: "Tracking updated", data });
  } catch (err) {
    next(err);
  }
}

export async function listAdminPaymentsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = adminPaymentsQuerySchema.parse(req.query);
    const data = await getAdminPayments(query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function adminRefundPaymentHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminId = (req as unknown as AuthRequest).user.id;
    const paymentId = (req.params["paymentId"] as string) || "";
    const { reason } = refundPaymentSchema.parse(req.body || {});
    const data = await adminRefundPayment(paymentId, reason, adminId);
    res.status(200).json({ success: true, message: "Refund processed", data });
  } catch (err) {
    next(err);
  }
}

export async function listAdminWebhooksHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await getAdminWebhookEvents();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listAdminCustomersHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = adminCustomersQuerySchema.parse(req.query);
    const data = await getAdminCustomers(query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getAdminCustomerDetailHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = (req.params["id"] as string) || "";
    const data = await getAdminCustomerDetail(id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminCustomerStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminId = (req as unknown as AuthRequest).user.id;
    const id = (req.params["id"] as string) || "";
    const validated = adminCustomerStatusSchema.parse(req.body);
    const data = await updateCustomerAccountStatus(id, validated, adminId);
    res.status(200).json({
      success: true,
      message: validated.isSuspended ? "Customer suspended" : "Customer reactivated",
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function getPublicHomepageHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await getPublicHomepageSections();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listAdminHomepageHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await getAdminHomepageSections();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createAdminHomepageHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminId = (req as unknown as AuthRequest).user.id;
    const validated = adminHomepageSectionSchema.parse(req.body);
    const data = await createHomepageSection(validated, adminId);
    res.status(201).json({ success: true, message: "Homepage section created", data });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminHomepageHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminId = (req as unknown as AuthRequest).user.id;
    const id = (req.params["id"] as string) || "";
    const validated = adminHomepageSectionSchema.parse(req.body);
    const data = await updateHomepageSection(id, validated, adminId);
    res.status(200).json({ success: true, message: "Homepage section updated", data });
  } catch (err) {
    next(err);
  }
}

export async function deleteAdminHomepageHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminId = (req as unknown as AuthRequest).user.id;
    const id = (req.params["id"] as string) || "";
    await deleteHomepageSection(id, adminId);
    res.status(200).json({ success: true, message: "Homepage section deleted" });
  } catch (err) {
    next(err);
  }
}

export async function listAdminLogsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = adminLogsQuerySchema.parse(req.query);
    const data = await getAdminActivityLogs(query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
