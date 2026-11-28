import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import config from "../config/index.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../utils/logger.js";

// ------------------------------------------------------------------
// Request ID, structured observability & timeout middleware
// ------------------------------------------------------------------
export function requestContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const incomingId = req.headers["x-request-id"];
  const requestId =
    typeof incomingId === "string" && incomingId.trim()
      ? incomingId.trim().slice(0, 64)
      : crypto.randomUUID();

  (req as any).requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  const start = process.hrtime.bigint();

  res.setTimeout(30_000, () => {
    if (!res.headersSent) {
      logger.warn("Request timeout exceeded", {
        requestId,
        method: req.method,
        path: req.path,
      });
      res.status(504).json({
        success: false,
        message: "Request timed out. Please try again.",
        requestId,
      });
    }
  });

  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    const meta = {
      requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
    };
    if (res.statusCode >= 500) {
      logger.error("HTTP request error", meta);
    } else if (durationMs >= 1000) {
      logger.warn("Slow HTTP request", meta);
    } else if (config.nodeEnv !== "test") {
      logger.info("HTTP request", meta);
    }
  });

  next();
}

// Extend Express Request to carry authenticated user info
export interface AuthUser {
  id: string;
  email: string;
  role: string;
}

export interface AuthRequest extends Request {
  user: AuthUser;
}

// ------------------------------------------------------------------
// Authentication middleware – verifies JWT access token from header
// ------------------------------------------------------------------
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError("Authentication required", 401);
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    throw new AppError("Authentication required", 401);
  }

  try {
    const payload = jwt.verify(token, config.jwtAccessSecret) as jwt.JwtPayload;
    (req as any).user = {
      id: payload["sub"] as string,
      email: payload["email"] as string,
      role: payload["role"] as string,
    };
    next();
  } catch {
    throw new AppError("Invalid or expired access token", 401);
  }
}

// ------------------------------------------------------------------
// Role-based authorization middleware
// ------------------------------------------------------------------
export function authorize(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = (req as any).user as AuthUser | undefined;
    if (!user) {
      throw new AppError("Authentication required", 401);
    }
    if (!roles.includes(user.role)) {
      throw new AppError("Insufficient permissions", 403);
    }
    next();
  };
}

// ------------------------------------------------------------------
// 404 handler
// ------------------------------------------------------------------
export function notFoundHandler(req: Request, _res: Response): void {
  throw new AppError(`Not Found - ${req.originalUrl}`, 404);
}

// ------------------------------------------------------------------
// Central error handler
// ------------------------------------------------------------------
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = (req as any).requestId as string | undefined;

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(requestId ? { requestId } : {}),
    });
    return;
  }

  // Zod validation errors
  if (err.name === "ZodError") {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: (err as any).issues?.map((i: any) => i.message) ?? [],
      ...(requestId ? { requestId } : {}),
    });
    return;
  }

  // Prisma known request / connection errors
  const prismaCode = (err as any).code as string | undefined;
  if (prismaCode === "P2002") {
    res.status(409).json({
      success: false,
      message: "A record with this unique value already exists",
      ...(requestId ? { requestId } : {}),
    });
    return;
  }
  if (prismaCode === "P2025") {
    res.status(404).json({
      success: false,
      message: "Requested resource was not found",
      ...(requestId ? { requestId } : {}),
    });
    return;
  }
  if (prismaCode === "P1001" || prismaCode === "P1008") {
    logger.error("Database connectivity error", { requestId, code: prismaCode });
    res.status(503).json({
      success: false,
      message: "Service temporarily unavailable",
      ...(requestId ? { requestId } : {}),
    });
    return;
  }

  // Log unexpected errors without leaking sensitive details
  logger.error("Unhandled server error", {
    requestId,
    name: err.name,
    message: err.message,
  });
  res.status(500).json({
    success: false,
    message: config.nodeEnv === "production"
      ? "An internal server error occurred"
      : err.message,
    ...(requestId ? { requestId } : {}),
  });
}
