import type { UploadApiResponse } from "cloudinary";
import prisma from "../config/prisma.js";
import {
  cloudinary,
  assertCloudinaryConfigured,
  getOptimizedImageUrl,
} from "../config/cloudinary.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../utils/logger.js";

function getProductFolder(productId: string): string {
  return `shopwave/products/${productId}`;
}

export function formatProductImage(img: {
  id: string;
  productId: string;
  imageUrl: string;
  publicId: string | null;
  sortOrder: number;
  isPrimary: boolean;
  createdAt: Date;
}) {
  return {
    id: img.id,
    productId: img.productId,
    imageUrl: img.imageUrl,
    optimizedUrl: img.publicId
      ? getOptimizedImageUrl(img.publicId, { width: 1000, crop: "limit" })
      : img.imageUrl,
    thumbnailUrl: img.publicId
      ? getOptimizedImageUrl(img.publicId, { width: 400, crop: "limit" })
      : img.imageUrl,
    publicId: img.publicId,
    sortOrder: img.sortOrder,
    isPrimary: img.isPrimary,
    createdAt: img.createdAt,
  };
}

export async function uploadBufferToCloudinary(
  buffer: Buffer,
  folder: string
): Promise<UploadApiResponse> {
  assertCloudinaryConfigured();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        transformation: [{ quality: "auto", fetch_format: "auto" }],
      },
      (error, result) => {
        if (error || !result) {
          reject(
            new AppError(
              error?.message || "Failed to upload image to Cloudinary",
              502
            )
          );
          return;
        }
        resolve(result);
      }
    );

    stream.end(buffer);
  });
}

export async function uploadRemoteUrlToCloudinary(
  remoteUrl: string,
  folder: string
): Promise<UploadApiResponse> {
  assertCloudinaryConfigured();
  const result = await cloudinary.uploader.upload(remoteUrl, {
    folder,
    resource_type: "image",
    transformation: [{ quality: "auto", fetch_format: "auto" }],
  });
  return result;
}

export async function deleteFromCloudinary(publicId: string): Promise<void> {
  assertCloudinaryConfigured();
  try {
    const res = await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
    });
    if (res.result !== "ok" && res.result !== "not found") {
      logger.warn("Unexpected Cloudinary destroy result", {
        publicId,
        result: res.result,
      });
    }
  } catch (err: any) {
    logger.error("Failed to delete image from Cloudinary", {
      publicId,
      error: err?.message || String(err),
    });
  }
}

async function cleanupUploadedAssets(publicIds: string[]): Promise<void> {
  if (publicIds.length === 0) return;
  await Promise.allSettled(
    publicIds.map((publicId) => deleteFromCloudinary(publicId))
  );
}

async function resolveProduct(idOrSlug: string) {
  const product = await prisma.product.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
  });
  if (!product) {
    throw new AppError("Product not found", 404);
  }
  return product;
}

export async function getProductGallery(productIdOrSlug: string) {
  const product = await resolveProduct(productIdOrSlug);
  const images = await prisma.productImage.findMany({
    where: { productId: product.id },
    orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return images.map(formatProductImage);
}

export async function uploadProductImages(
  productIdOrSlug: string,
  files: Express.Multer.File[],
  options: { makeFirstPrimary?: boolean } = {}
) {
  if (!files || files.length === 0) {
    throw new AppError("At least one image file is required", 400);
  }

  const product = await resolveProduct(productIdOrSlug);
  const folder = getProductFolder(product.id);

  const uploadedAssets: UploadApiResponse[] = [];
  const uploadedPublicIds: string[] = [];

  try {
    // Upload sequentially or in bounded parallel; clean up all if any fails
    for (const file of files) {
      const result = await uploadBufferToCloudinary(file.buffer, folder);
      uploadedAssets.push(result);
      uploadedPublicIds.push(result.public_id);
    }

    await prisma.$transaction(
      async (tx) => {
        const existingImages = await tx.productImage.findMany({
          where: { productId: product.id },
          orderBy: { sortOrder: "desc" },
        });

        const hasPrimary = existingImages.some((img) => img.isPrimary);
        const shouldMakeFirstPrimary =
          Boolean(options.makeFirstPrimary) || !hasPrimary;

        if (options.makeFirstPrimary && hasPrimary) {
          await tx.productImage.updateMany({
            where: { productId: product.id },
            data: { isPrimary: false },
          });
        }

        const startOrder =
          existingImages.length > 0 ? existingImages[0]!.sortOrder + 1 : 0;

        await tx.productImage.createMany({
          data: uploadedAssets.map((asset, index) => ({
            productId: product.id,
            imageUrl: getOptimizedImageUrl(asset.public_id),
            publicId: asset.public_id,
            sortOrder: startOrder + index,
            isPrimary: shouldMakeFirstPrimary && index === 0,
          })),
        });
      },
      { maxWait: 15000, timeout: 30000 }
    );
  } catch (err) {
    // Prevent orphaned Cloudinary images if upload batch or DB transaction fails
    await cleanupUploadedAssets(uploadedPublicIds);
    throw err;
  }

  return getProductGallery(product.id);
}

export async function setPrimaryProductImage(
  productIdOrSlug: string,
  imageId: string
) {
  const product = await resolveProduct(productIdOrSlug);

  const target = await prisma.productImage.findUnique({
    where: { id: imageId },
  });
  if (!target || target.productId !== product.id) {
    throw new AppError("Product image not found", 404);
  }

  await prisma.$transaction(
    async (tx) => {
      await tx.productImage.updateMany({
        where: { productId: product.id },
        data: { isPrimary: false },
      });

      await tx.productImage.update({
        where: { id: imageId },
        data: { isPrimary: true },
      });
    },
    { maxWait: 15000, timeout: 30000 }
  );

  return getProductGallery(product.id);
}

export async function replaceProductImage(
  productIdOrSlug: string,
  imageId: string,
  file: Express.Multer.File
) {
  if (!file) {
    throw new AppError("Replacement image file is required", 400);
  }

  const product = await resolveProduct(productIdOrSlug);

  const existing = await prisma.productImage.findUnique({
    where: { id: imageId },
  });
  if (!existing || existing.productId !== product.id) {
    throw new AppError("Product image not found", 404);
  }

  const folder = getProductFolder(product.id);
  const uploaded = await uploadBufferToCloudinary(file.buffer, folder);

  try {
    await prisma.productImage.update({
      where: { id: existing.id },
      data: {
        imageUrl: getOptimizedImageUrl(uploaded.public_id),
        publicId: uploaded.public_id,
      },
    });
  } catch (err) {
    // Clean up newly uploaded Cloudinary asset if DB update fails
    await deleteFromCloudinary(uploaded.public_id);
    throw err;
  }

  // Delete previous Cloudinary asset only after DB commit succeeds
  if (existing.publicId) {
    await deleteFromCloudinary(existing.publicId);
  }

  return getProductGallery(product.id);
}

export async function deleteProductImage(
  productIdOrSlug: string,
  imageId: string
) {
  const product = await resolveProduct(productIdOrSlug);

  const existing = await prisma.productImage.findUnique({
    where: { id: imageId },
  });
  if (!existing || existing.productId !== product.id) {
    throw new AppError("Product image not found", 404);
  }

  await prisma.$transaction(
    async (tx) => {
      await tx.productImage.delete({
        where: { id: existing.id },
      });

      if (existing.isPrimary) {
        const nextImage = await tx.productImage.findFirst({
          where: { productId: product.id },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        });
        if (nextImage) {
          await tx.productImage.update({
            where: { id: nextImage.id },
            data: { isPrimary: true },
          });
        }
      }
    },
    { maxWait: 15000, timeout: 30000 }
  );

  // Delete from Cloudinary after DB commit succeeds
  if (existing.publicId) {
    await deleteFromCloudinary(existing.publicId);
  }

  return getProductGallery(product.id);
}

export async function reorderProductImages(
  productIdOrSlug: string,
  imageIds: string[]
) {
  const product = await resolveProduct(productIdOrSlug);

  const existingImages = await prisma.productImage.findMany({
    where: { productId: product.id },
  });
  const existingSet = new Set(existingImages.map((img) => img.id));

  for (const id of imageIds) {
    if (!existingSet.has(id)) {
      throw new AppError(`Image ${id} does not belong to this product`, 400);
    }
  }

  await prisma.$transaction(
    imageIds.map((id, index) =>
      prisma.productImage.update({
        where: { id },
        data: { sortOrder: index },
      })
    )
  );

  return getProductGallery(product.id);
}
