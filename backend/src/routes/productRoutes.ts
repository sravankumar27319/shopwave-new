import { Router } from "express";
import {
  listProducts,
  getProduct,
  createProductHandler,
} from "../controllers/productController.js";
import { listProductReviews, createProductReview } from "../controllers/reviewController.js";
import {
  getProductGalleryHandler,
  uploadSingleProductImageHandler,
  uploadMultipleProductImagesHandler,
  setPrimaryImageHandler,
  replaceProductImageHandler,
  deleteProductImageHandler,
  reorderProductImagesHandler,
} from "../controllers/imageController.js";
import { authenticate, authorize } from "../middleware/index.js";
import { uploadSingleImage, uploadMultipleImages } from "../middleware/upload.js";

const router = Router();

router.get("/", listProducts);
router.post("/", authenticate, authorize("ADMIN"), createProductHandler);

// Product image gallery routes
router.get("/:id/images", getProductGalleryHandler);
router.post(
  "/:id/images",
  authenticate,
  authorize("ADMIN"),
  uploadSingleImage,
  uploadSingleProductImageHandler
);
router.post(
  "/:id/images/batch",
  authenticate,
  authorize("ADMIN"),
  uploadMultipleImages,
  uploadMultipleProductImagesHandler
);
router.patch(
  "/:id/images/reorder",
  authenticate,
  authorize("ADMIN"),
  reorderProductImagesHandler
);
router.patch(
  "/:id/images/:imageId/primary",
  authenticate,
  authorize("ADMIN"),
  setPrimaryImageHandler
);
router.put(
  "/:id/images/:imageId",
  authenticate,
  authorize("ADMIN"),
  uploadSingleImage,
  replaceProductImageHandler
);
router.delete(
  "/:id/images/:imageId",
  authenticate,
  authorize("ADMIN"),
  deleteProductImageHandler
);

router.get("/:id/reviews", listProductReviews);
router.post("/:id/reviews", authenticate, createProductReview);
router.get("/:id", getProduct);

export default router;
