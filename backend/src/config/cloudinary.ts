import { v2 as cloudinary } from "cloudinary";
import config from "./index.js";
import { AppError } from "../utils/AppError.js";

if (config.cloudinaryCloudName && config.cloudinaryApiKey && config.cloudinaryApiSecret) {
  cloudinary.config({
    cloud_name: config.cloudinaryCloudName,
    api_key: config.cloudinaryApiKey,
    api_secret: config.cloudinaryApiSecret,
    secure: true,
  });
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    config.cloudinaryCloudName &&
      config.cloudinaryApiKey &&
      config.cloudinaryApiSecret
  );
}

export function assertCloudinaryConfigured(): void {
  if (!isCloudinaryConfigured()) {
    throw new AppError(
      "Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.",
      500
    );
  }
}

export interface OptimizedImageOptions {
  width?: number;
  height?: number;
  crop?: string;
}

/**
 * Generates an optimized HTTPS Cloudinary delivery URL with automatic format and quality.
 */
export function getOptimizedImageUrl(
  publicId: string,
  options: OptimizedImageOptions = {}
): string {
  const transformation: Record<string, unknown>[] = [
    {
      fetch_format: "auto",
      quality: "auto",
      ...(options.width ? { width: options.width } : {}),
      ...(options.height ? { height: options.height } : {}),
      ...(options.crop ? { crop: options.crop } : {}),
    },
  ];

  return cloudinary.url(publicId, {
    secure: true,
    transformation,
  });
}

export { cloudinary };
