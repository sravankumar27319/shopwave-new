import multer from "multer";
import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError.js";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_IMAGE_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGE_FILES_PER_REQUEST = 10;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_FILE_SIZE_BYTES,
    files: MAX_IMAGE_FILES_PER_REQUEST,
  },
  fileFilter: (_req, file, cb) => {
    if (
      ALLOWED_IMAGE_MIME_TYPES.includes(
        file.mimetype as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
      )
    ) {
      cb(null, true);
    } else {
      cb(
        new AppError(
          `Unsupported image format "${file.mimetype}". Only JPEG, PNG, and WebP images are allowed.`,
          400
        )
      );
    }
  },
});

function wrapMulterMiddleware(
  middleware: (req: Request, res: Response, cb: (err?: unknown) => void) => void
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    middleware(req, res, (err?: unknown) => {
      if (!err) {
        next();
        return;
      }

      if (err instanceof AppError) {
        next(err);
        return;
      }

      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          next(new AppError("Image file size must not exceed 5 MB", 400));
          return;
        }
        if (err.code === "LIMIT_FILE_COUNT") {
          next(
            new AppError(
              `Cannot upload more than ${MAX_IMAGE_FILES_PER_REQUEST} images at once`,
              400
            )
          );
          return;
        }
        next(new AppError(`Upload error: ${err.message}`, 400));
        return;
      }

      next(err);
    });
  };
}

export const uploadSingleImage = wrapMulterMiddleware(upload.single("image"));
export const uploadMultipleImages = wrapMulterMiddleware(
  upload.array("images", MAX_IMAGE_FILES_PER_REQUEST)
);
