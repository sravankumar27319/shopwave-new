import type { Request, Response, NextFunction } from "express";
import {
  getProductGallery,
  uploadProductImages,
  setPrimaryProductImage,
  replaceProductImage,
  deleteProductImage,
  reorderProductImages,
} from "../services/imageService.js";
import { reorderImagesSchema } from "../validators/productValidator.js";
import { AppError } from "../utils/AppError.js";

export async function getProductGalleryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const productId = (req.params["id"] as string) || "";
    const images = await getProductGallery(productId);
    res.status(200).json({
      success: true,
      data: images,
    });
  } catch (err) {
    next(err);
  }
}

export async function uploadSingleProductImageHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const productId = (req.params["id"] as string) || "";
    const file = req.file;
    if (!file) {
      throw new AppError("Image file is required (field name: 'image')", 400);
    }

    const makeFirstPrimary =
      req.body?.["isPrimary"] === "true" || req.body?.["isPrimary"] === true;

    const images = await uploadProductImages(productId, [file], {
      makeFirstPrimary,
    });

    res.status(201).json({
      success: true,
      message: "Product image uploaded successfully",
      data: images,
    });
  } catch (err) {
    next(err);
  }
}

export async function uploadMultipleProductImagesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const productId = (req.params["id"] as string) || "";
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (files.length === 0) {
      throw new AppError(
        "At least one image file is required (field name: 'images')",
        400
      );
    }

    const makeFirstPrimary =
      req.body?.["isPrimary"] === "true" || req.body?.["isPrimary"] === true;

    const images = await uploadProductImages(productId, files, {
      makeFirstPrimary,
    });

    res.status(201).json({
      success: true,
      message: `${files.length} product image(s) uploaded successfully`,
      data: images,
    });
  } catch (err) {
    next(err);
  }
}

export async function setPrimaryImageHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const productId = (req.params["id"] as string) || "";
    const imageId = (req.params["imageId"] as string) || "";
    const images = await setPrimaryProductImage(productId, imageId);

    res.status(200).json({
      success: true,
      message: "Primary product image updated",
      data: images,
    });
  } catch (err) {
    next(err);
  }
}

export async function replaceProductImageHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const productId = (req.params["id"] as string) || "";
    const imageId = (req.params["imageId"] as string) || "";
    const file = req.file;
    if (!file) {
      throw new AppError(
        "Replacement image file is required (field name: 'image')",
        400
      );
    }

    const images = await replaceProductImage(productId, imageId, file);

    res.status(200).json({
      success: true,
      message: "Product image replaced successfully",
      data: images,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteProductImageHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const productId = (req.params["id"] as string) || "";
    const imageId = (req.params["imageId"] as string) || "";
    const images = await deleteProductImage(productId, imageId);

    res.status(200).json({
      success: true,
      message: "Product image deleted successfully",
      data: images,
    });
  } catch (err) {
    next(err);
  }
}

export async function reorderProductImagesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const productId = (req.params["id"] as string) || "";
    const { imageIds } = reorderImagesSchema.parse(req.body);
    const images = await reorderProductImages(productId, imageIds);

    res.status(200).json({
      success: true,
      message: "Product gallery order updated",
      data: images,
    });
  } catch (err) {
    next(err);
  }
}
