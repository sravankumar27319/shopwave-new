import "dotenv/config";
import prisma, { Prisma } from "../config/prisma.js";
import {
  isCloudinaryConfigured,
  getOptimizedImageUrl,
} from "../config/cloudinary.js";
import { uploadRemoteUrlToCloudinary } from "../services/imageService.js";

const CATEGORIES = [
  { name: "Women", slug: "women", description: "Elegantly tailored styles for women" },
  { name: "Men", slug: "men", description: "Modern essentials for men" },
  { name: "Kids", slug: "kids", description: "Playful, durable clothing for kids" },
  { name: "Accessories", slug: "accessories", description: "Bags, jewelry, and complementary accents" },
  { name: "Footwear", slug: "footwear", description: "Premium shoes and sneakers" },
];

const CATALOG_TEMPLATES = [
  { name: "Cashmere Crewneck Sweater", categorySlug: "women", price: 4899, originalPrice: 6999, badge: "Bestseller", sizes: ["XS", "S", "M", "L"], colors: ["#e5e0d8", "#1f2937", "#7c2d12"], img: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=700&q=80" },
  { name: "Pleated Satin Midi Skirt", categorySlug: "women", price: 2999, originalPrice: 4199, badge: "New", sizes: ["XS", "S", "M", "L"], colors: ["#d6d3d1", "#1e293b", "#9f1239"], img: "https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=700&q=80" },
  { name: "Tailored Wool Trench Coat", categorySlug: "women", price: 7499, originalPrice: 9999, badge: "Bestseller", sizes: ["S", "M", "L", "XL"], colors: ["#a88b6d", "#18181b"], img: "https://images.unsplash.com/photo-1539533018447-63fcce2678e3?w=700&q=80" },
  { name: "Ribbed Knit Cardigan", categorySlug: "women", price: 2499, originalPrice: 3499, badge: null, sizes: ["XS", "S", "M", "L"], colors: ["#f5f5f4", "#475569", "#b45309"], img: "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=700&q=80" },
  { name: "Merino Wool Polo Shirt", categorySlug: "men", price: 2799, originalPrice: 3799, badge: "New", sizes: ["S", "M", "L", "XL"], colors: ["#1e293b", "#f5f5f4", "#3f6212"], img: "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=700&q=80" },
  { name: "Selvedge Denim Jacket", categorySlug: "men", price: 4599, originalPrice: 6200, badge: "Hot", sizes: ["S", "M", "L", "XL", "XXL"], colors: ["#1e3a8a", "#18181b"], img: "https://images.unsplash.com/photo-1576871337622-98d48d1cf531?w=700&q=80" },
  { name: "Linen Camp Collar Shirt", categorySlug: "men", price: 2199, originalPrice: 2999, badge: null, sizes: ["S", "M", "L", "XL"], colors: ["#f5f5f4", "#d4c5a9", "#0f766e"], img: "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=700&q=80" },
  { name: "Quilted Field Overshirt", categorySlug: "men", price: 3899, originalPrice: 5199, badge: "Bestseller", sizes: ["M", "L", "XL"], colors: ["#365314", "#1c1917", "#78350f"], img: "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=700&q=80" },
  { name: "Organic Cotton Kids Hoodie", categorySlug: "kids", price: 1499, originalPrice: 1999, badge: "New", sizes: ["2Y", "4Y", "6Y", "8Y", "10Y"], colors: ["#fca5a5", "#93c5fd", "#fde047"], img: "https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=700&q=80" },
  { name: "Kids Striped Knit Pullover", categorySlug: "kids", price: 1399, originalPrice: 1899, badge: null, sizes: ["2Y", "4Y", "6Y", "8Y"], colors: ["#1e3a8a", "#f5f5f4"], img: "https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?w=700&q=80" },
  { name: "Kids Twill Cargo Joggers", categorySlug: "kids", price: 1199, originalPrice: 1699, badge: "Bestseller", sizes: ["2Y", "4Y", "6Y", "8Y", "10Y"], colors: ["#4d7c0f", "#78716c"], img: "https://images.unsplash.com/photo-1503944583220-79d8926ad5e2?w=700&q=80" },
  { name: "Kids Puffer Vest", categorySlug: "kids", price: 1799, originalPrice: 2499, badge: "Hot", sizes: ["4Y", "6Y", "8Y", "10Y"], colors: ["#dc2626", "#1d4ed8", "#18181b"], img: "https://images.unsplash.com/photo-1519457431-44ccd64a579b?w=700&q=80" },
  { name: "Structured Leather Tote Bag", categorySlug: "accessories", price: 4299, originalPrice: 5800, badge: "Bestseller", sizes: ["One Size"], colors: ["#78350f", "#1c1917"], img: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=700&q=80" },
  { name: "Acetate Polarized Sunglasses", categorySlug: "accessories", price: 1999, originalPrice: 2799, badge: "New", sizes: ["One Size"], colors: ["#1c1917", "#92400e"], img: "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=700&q=80" },
  { name: "Brushed Wool Fringe Scarf", categorySlug: "accessories", price: 1499, originalPrice: 2199, badge: null, sizes: ["One Size"], colors: ["#d6d3d1", "#991b1b", "#1e293b"], img: "https://images.unsplash.com/photo-1520903920243-00d872a2d1c9?w=700&q=80" },
  { name: "Minimalist Leather Belt", categorySlug: "accessories", price: 1299, originalPrice: 1799, badge: null, sizes: ["S", "M", "L"], colors: ["#1c1917", "#78350f"], img: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=700&q=80" },
  { name: "Suede Chelsea Boots", categorySlug: "footwear", price: 5999, originalPrice: 7999, badge: "Bestseller", sizes: ["UK 7", "UK 8", "UK 9", "UK 10"], colors: ["#78350f", "#1c1917"], img: "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?w=700&q=80" },
  { name: "Court Leather Sneakers", categorySlug: "footwear", price: 4199, originalPrice: 5499, badge: "Hot", sizes: ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10"], colors: ["#f5f5f4", "#18181b"], img: "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=700&q=80" },
  { name: "Penny Loafer – Espresso", categorySlug: "footwear", price: 4799, originalPrice: 6499, badge: "New", sizes: ["UK 7", "UK 8", "UK 9", "UK 10"], colors: ["#451a03", "#1c1917"], img: "https://images.unsplash.com/photo-1614252369475-531eba835eb1?w=700&q=80" },
  { name: "Canvas High-Top Trainers", categorySlug: "footwear", price: 2999, originalPrice: 3999, badge: null, sizes: ["UK 6", "UK 7", "UK 8", "UK 9"], colors: ["#18181b", "#f5f5f4", "#991b1b"], img: "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=700&q=80" },
];

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function seedToTarget(targetTotal = 30) {
  const categoryMap = new Map<string, string>();
  for (const cat of CATEGORIES) {
    const upserted = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, description: cat.description },
      create: cat,
    });
    categoryMap.set(cat.slug, upserted.id);
  }

  const existingCount = await prisma.product.count();
  console.log(`Existing products in DB: ${existingCount}`);

  if (existingCount >= targetTotal) {
    console.log(`Already have ${existingCount} products (>= ${targetTotal}). No new products needed.`);
    return;
  }

  const cloudinaryReady = isCloudinaryConfigured();
  if (!cloudinaryReady) {
    console.warn(
      "Cloudinary is NOT fully configured (missing CLOUDINARY_CLOUD_NAME). Products will be seeded with source URLs; run migrateImagesToCloudinary.ts after setting CLOUDINARY_CLOUD_NAME."
    );
  }

  let createdCount = 0;
  let templateIdx = 0;
  let round = 1;

  while (existingCount + createdCount < targetTotal) {
    const tpl = CATALOG_TEMPLATES[templateIdx % CATALOG_TEMPLATES.length];
    if (!tpl) continue;
    templateIdx++;
    if (templateIdx % CATALOG_TEMPLATES.length === 0) round++;

    const suffix = round > 1 ? ` Edition ${round}` : "";
    const name = `${tpl.name}${suffix}`;
    const baseSlug = slugify(name);
    const exists = await prisma.product.findUnique({ where: { slug: baseSlug } });
    const slug = exists ? `${baseSlug}-${randomInt(100, 999)}` : baseSlug;
    const sku = `SKU-RND-${String(existingCount + createdCount + 1).padStart(3, "0")}-${randomInt(10, 99)}`;
    const categoryId = categoryMap.get(tpl.categorySlug)!;
    const stock = randomInt(15, 85);
    const rating = Number((4.1 + Math.random() * 0.8).toFixed(1));
    const reviewCount = randomInt(24, 340);

    const product = await prisma.product.create({
      data: {
        categoryId,
        name,
        slug,
        description: `${name} crafted for everyday comfort, durability, and timeless style.`,
        price: new Prisma.Decimal(tpl.price),
        originalPrice: new Prisma.Decimal(tpl.originalPrice),
        rating: new Prisma.Decimal(rating),
        reviewCount,
        badge: tpl.badge,
        colors: tpl.colors,
        sizes: tpl.sizes,
        features: ["Premium fabric", "Tailored fit", "Easy care", "Quality stitched"],
        stock,
        sku,
        isActive: true,
        inventory: {
          create: {
            sku,
            totalStock: stock,
            reservedStock: 0,
            soldStock: randomInt(0, 25),
            lowStockThreshold: 5,
          },
        },
      },
    });

    let finalUrl = tpl.img;
    let publicId: string | null = null;

    if (cloudinaryReady) {
      try {
        const uploaded = await uploadRemoteUrlToCloudinary(
          tpl.img,
          `shopwave/products/${product.id}`
        );
        publicId = uploaded.public_id;
        finalUrl = getOptimizedImageUrl(uploaded.public_id);
      } catch (err: any) {
        console.warn(`Cloudinary upload skipped for ${product.id}: ${err?.message || err}`);
      }
    }

    await prisma.productImage.create({
      data: {
        productId: product.id,
        imageUrl: finalUrl,
        publicId,
        sortOrder: 0,
        isPrimary: true,
      },
    });

    createdCount++;
    console.log(`[${existingCount + createdCount}/${targetTotal}] Created "${product.name}" (stock=${stock}, cloudinary=${Boolean(publicId)})`);
  }

  console.log(`Done! Added ${createdCount} products. Total products in DB: ${existingCount + createdCount}.`);
}

seedToTarget(30)
  .catch((err) => {
    console.error("Seed 30 products failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
