import type { Request, Response, NextFunction } from "express";
import { getProducts, getProductById, createProduct } from "../services/productService.js";
import { getProductsQuerySchema, createProductSchema } from "../validators/productValidator.js";

export async function listProducts(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = getProductsQuerySchema.parse(req.query);
    const result = await getProducts({
      page: query.page,
      limit: query.limit,
      category: query.category,
      search: query.search,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      minRating: query.minRating,
      inStock: query.inStock,
      sortBy: query.sortBy,
      sort: query.sort,
    });
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const idOrSlug = (req.params["id"] as string) || "";
    const product = await getProductById(idOrSlug);
    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (err) {
    next(err);
  }
}

export async function createProductHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedData = createProductSchema.parse(req.body);
    const product = await createProduct(validatedData);
    res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: product,
    });
  } catch (err) {
    next(err);
  }
}
