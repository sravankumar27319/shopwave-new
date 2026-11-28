import "dotenv/config";
import prisma from "../config/prisma.js";
import { assertCloudinaryConfigured, getOptimizedImageUrl } from "../config/cloudinary.js";
import { uploadRemoteUrlToCloudinary } from "../services/imageService.js";

/**
 * Safely migrates existing external ProductImage URLs (where publicId is null)
 * to Cloudinary under `shopwave/products/{productId}`.
 * Existing URLs are preserved untouched if an upload fails.
 */
async function migrateImages() {
  assertCloudinaryConfigured();

  const legacyImages = await prisma.productImage.findMany({
    where: { publicId: null },
    orderBy: [{ productId: "asc" }, { isPrimary: "desc" }, { createdAt: "asc" }],
  });

  if (legacyImages.length === 0) {
    console.log("All product images are already migrated to Cloudinary.");
    return;
  }

  console.log(`Found ${legacyImages.length} legacy product image(s) to migrate...`);

  let migratedCount = 0;
  let failedCount = 0;

  for (const img of legacyImages) {
    try {
      const folder = `shopwave/products/${img.productId}`;
      const result = await uploadRemoteUrlToCloudinary(img.imageUrl, folder);
      const optimizedUrl = getOptimizedImageUrl(result.public_id);

      await prisma.productImage.update({
        where: { id: img.id },
        data: {
          imageUrl: optimizedUrl,
          publicId: result.public_id,
        },
      });

      migratedCount++;
      console.log(`Migrated image ${img.id} -> ${result.public_id}`);
    } catch (err: any) {
      failedCount++;
      console.error(
        `Skipped image ${img.id} (${img.imageUrl}): ${err?.message || err}`
      );
    }
  }

  console.log(
    `Migration complete. Migrated: ${migratedCount}, Failed/Skipped: ${failedCount}`
  );
}

migrateImages()
  .catch((err) => {
    console.error("Image migration failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
