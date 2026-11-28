import prisma from "../config/prisma.js";
import { publicCache } from "../utils/cache.js";

const CATEGORIES_CACHE_KEY = "categories:all";
const CATEGORIES_TTL_MS = 5 * 60 * 1000;

export async function getAllCategories() {
  const cached = publicCache.get<any[]>(CATEGORIES_CACHE_KEY);
  if (cached) return cached;

  const categories = await prisma.category.findMany({
    where: { isActive: true },
    include: {
      _count: {
        select: {
          products: {
            where: { isActive: true },
          },
        },
      },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  const result = categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description,
    imageUrl: cat.imageUrl,
    productCount: cat._count.products,
    createdAt: cat.createdAt,
    updatedAt: cat.updatedAt,
  }));

  publicCache.set(CATEGORIES_CACHE_KEY, result, CATEGORIES_TTL_MS);
  return result;
}
