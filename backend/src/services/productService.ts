import prisma, { Prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";
import { getOptimizedImageUrl } from "../config/cloudinary.js";
import { formatProductImage } from "./imageService.js";

export type ProductSortOption =
  | "newest"
  | "price_asc"
  | "price_desc"
  | "rating"
  | "popularity";

export interface ProductFilters {
  page?: number | undefined;
  limit?: number | undefined;
  category?: string | undefined;
  search?: string | undefined;
  minPrice?: number | undefined;
  maxPrice?: number | undefined;
  minRating?: number | undefined;
  inStock?: string | boolean | undefined;
  sortBy?: ProductSortOption | undefined;
  sort?: ProductSortOption | undefined;
}

function computeDiscount(price: number, originalPrice: number): number {
  if (originalPrice > price && originalPrice > 0) {
    return Math.round(((originalPrice - price) / originalPrice) * 100);
  }
  return 0;
}

function getStockStatus(stock: number): "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" {
  if (stock <= 0) return "OUT_OF_STOCK";
  if (stock <= 5) return "LOW_STOCK";
  return "IN_STOCK";
}

export function formatProductListItem(p: {
  id: string;
  name: string;
  slug: string;
  price: Prisma.Decimal | number;
  originalPrice: Prisma.Decimal | number;
  rating: Prisma.Decimal | number;
  reviewCount: number;
  badge: string | null;
  colors: string[];
  sizes: string[];
  stock: number;
  isActive: boolean;
  category: { id: string; name: string; slug: string } | null;
  images: { imageUrl: string; publicId: string | null }[];
}) {
  const price = Number(p.price);
  const originalPrice = Number(p.originalPrice);
  const primaryImg = p.images[0];
  const thumbnailUrl = primaryImg?.publicId
    ? getOptimizedImageUrl(primaryImg.publicId, { width: 500, crop: "limit" })
    : primaryImg?.imageUrl ?? null;

  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    price,
    originalPrice,
    discount: computeDiscount(price, originalPrice),
    rating: Number(p.rating),
    reviewCount: p.reviewCount,
    badge: p.badge,
    colors: p.colors || [],
    sizes: p.sizes || [],
    stock: p.stock,
    inStock: p.stock > 0,
    stockStatus: getStockStatus(p.stock),
    isActive: p.isActive,
    image: thumbnailUrl,
    category: p.category
      ? {
          id: p.category.id,
          name: p.category.name,
          slug: p.category.slug,
        }
      : null,
  };
}


export function formatProduct(p: any) {
  const sortedImages = [...(p.images || [])].sort((a: any, b: any) => {
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
    if ((a.sortOrder ?? 0) !== (b.sortOrder ?? 0)) {
      return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    }
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
  const imageDetails = sortedImages.map(formatProductImage);
  const primaryImg = imageDetails.find((img) => img.isPrimary) || imageDetails[0];
  const allImageUrls = imageDetails.map((img) => img.optimizedUrl || img.imageUrl);

  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    price: Number(p.price),
    originalPrice: Number(p.originalPrice),
    rating: Number(p.rating),
    reviewCount: p.reviewCount,
    badge: p.badge,
    colors: p.colors || [],
    sizes: p.sizes || [],
    features: p.features || [],
    stock: p.stock,
    inStock: p.stock > 0,
    sku: p.sku,
    isActive: p.isActive,
    image: primaryImg?.optimizedUrl || primaryImg?.imageUrl || null,
    images: allImageUrls,
    imageDetails,
    category: p.category
      ? {
          id: p.category.id,
          name: p.category.name,
          slug: p.category.slug,
        }
      : null,
    reviews: p.reviews?.map((r: any) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      user: r.user ? { id: r.user.id, name: r.user.name } : null,
    })),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export async function getProducts(filters: ProductFilters) {
  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(48, Math.max(1, Number(filters.limit) || 12));
  const skip = (page - 1) * limit;

  const andConditions: Prisma.ProductWhereInput[] = [{ isActive: true }];

  // Category filter (by ID or slug)
  if (filters.category && filters.category !== "all") {
    andConditions.push({
      OR: [
        { categoryId: filters.category },
        { category: { slug: filters.category.toLowerCase() } },
      ],
    });
  }

  // Search filter (name, description, or category name)
  if (filters.search && filters.search.trim()) {
    const searchTerm = filters.search.trim();
    andConditions.push({
      OR: [
        { name: { contains: searchTerm, mode: "insensitive" } },
        { description: { contains: searchTerm, mode: "insensitive" } },
        { category: { name: { contains: searchTerm, mode: "insensitive" } } },
      ],
    });
  }

  // Price range filters
  if (filters.minPrice !== undefined && !Number.isNaN(Number(filters.minPrice))) {
    andConditions.push({ price: { gte: Number(filters.minPrice) } });
  }
  if (filters.maxPrice !== undefined && !Number.isNaN(Number(filters.maxPrice))) {
    andConditions.push({ price: { lte: Number(filters.maxPrice) } });
  }

  // Rating filter
  if (filters.minRating !== undefined && Number(filters.minRating) > 0) {
    andConditions.push({ rating: { gte: Number(filters.minRating) } });
  }

  // Availability filter
  if (filters.inStock === true || filters.inStock === "true" || filters.inStock === "1") {
    andConditions.push({ stock: { gt: 0 } });
  } else if (filters.inStock === false || filters.inStock === "false" || filters.inStock === "0") {
    andConditions.push({ stock: { lte: 0 } });
  }

  const where: Prisma.ProductWhereInput =
    andConditions.length === 1 ? andConditions[0]! : { AND: andConditions };

  // Sorting (supports both `sort` and `sortBy`)
  const sortKey = filters.sort ?? filters.sortBy ?? "newest";
  let orderBy: Prisma.ProductOrderByWithRelationInput[] = [{ createdAt: "desc" }];
  switch (sortKey) {
    case "price_asc":
      orderBy = [{ price: "asc" }, { createdAt: "desc" }];
      break;
    case "price_desc":
      orderBy = [{ price: "desc" }, { createdAt: "desc" }];
      break;
    case "rating":
      orderBy = [{ rating: "desc" }, { reviewCount: "desc" }];
      break;
    case "popularity":
      orderBy = [{ reviewCount: "desc" }, { rating: "desc" }];
      break;
    case "newest":
    default:
      orderBy = [{ createdAt: "desc" }];
      break;
  }

  const [total, rawProducts] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        originalPrice: true,
        rating: true,
        reviewCount: true,
        badge: true,
        colors: true,
        sizes: true,
        stock: true,
        isActive: true,
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        images: {
          take: 1,
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
          select: {
            imageUrl: true,
            publicId: true,
          },
        },
      },
      orderBy,
      skip,
      take: limit,
    }),
  ]);

  const products = rawProducts.map(formatProductListItem);
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    products,
    pagination: {
      total,
      page,
      limit,
      pageSize: limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

export async function getProductById(idOrSlug: string) {
  const product = await prisma.product.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
    },
    include: {
      category: true,
      images: {
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
      },
      reviews: {
        include: {
          user: {
            select: { id: true, name: true },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!product || !product.isActive) {
    throw new AppError("Product not found", 404);
  }

  return formatProduct(product);
}

function slugifyProductName(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function createProduct(input: {
  name: string;
  categoryId: string;
  description?: string | undefined;
  price: number;
  originalPrice?: number | undefined;
  badge?: string | null | undefined;
  colors?: string[];
  sizes?: string[];
  features?: string[];
  stock?: number;
  sku: string;
}) {
  const category = await prisma.category.findUnique({
    where: { id: input.categoryId },
  });
  if (!category) {
    throw new AppError("Category not found", 404);
  }

  const baseSlug = slugifyProductName(input.name) || `product-${Date.now()}`;
  const existingSlug = await prisma.product.findUnique({ where: { slug: baseSlug } });
  const slug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  try {
    const created = await prisma.product.create({
      data: {
        name: input.name.trim(),
        slug,
        categoryId: input.categoryId,
        description: input.description?.trim() ?? null,
        price: new Prisma.Decimal(input.price),
        originalPrice: new Prisma.Decimal(input.originalPrice ?? input.price),
        rating: new Prisma.Decimal(5.0),
        reviewCount: 0,
        badge: input.badge ?? null,
        colors: input.colors ?? [],
        sizes: input.sizes ?? [],
        features: input.features ?? [],
        stock: input.stock ?? 0,
        sku: input.sku.trim(),
        isActive: true,
        inventory: {
          create: {
            sku: input.sku.trim(),
            totalStock: input.stock ?? 0,
            reservedStock: 0,
            soldStock: 0,
          },
        },
      },
      include: {
        category: true,
        images: true,
      },
    });
    return formatProduct(created);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError("A product with this SKU or slug already exists", 409);
    }
    throw err;
  }
}
