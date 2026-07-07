import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { BaseService } from "../../utils/BaseService.js";
import { createTTLCache } from "../../utils/cache.js";
import { generateUniqueSlug } from "../../utils/slugify.js";
import categoryService from "../categories/categories.service.js";

const PRODUCT_CACHE_TTL_MS = Number(process.env.PRODUCT_CACHE_TTL_MS) || 30_000; // 30s
const productCache = createTTLCache("PRODUCT", PRODUCT_CACHE_TTL_MS);

const PRODUCT_INCLUDE = {
  category: true,
  variants: { where: { isActive: true } },
};

/**
 * Deliberately does NOT cache list/search results — with categoryId,
 * search, price range, featured flag, and pagination all combinable, the
 * key space is effectively unbounded and a cache here would mostly miss
 * while still costing memory. Caching is applied only where it actually
 * pays off: single product reads (getById/getBySlug), which are the
 * highest-frequency, lowest-cardinality queries (product detail pages),
 * and the category tree/descendant lookups in categories.service.js.
 */
class ProductService extends BaseService {
  constructor() {
    super(prisma.product, "Product not found");
  }

  async getById(id) {
    const cached = productCache.get(id);
    if (cached) return cached;

    const product = await prisma.product.findUnique({ where: { id }, include: PRODUCT_INCLUDE });
    if (!product) throw new ApiError(404, "Product not found");

    productCache.set(id, product);
    return product;
  }

  async getBySlug(slug) {
    const cached = productCache.get(`slug:${slug}`);
    if (cached) return cached;

    const product = await prisma.product.findUnique({ where: { slug }, include: PRODUCT_INCLUDE });
    if (!product) throw new ApiError(404, "Product not found");

    productCache.set(`slug:${slug}`, product);
    return product;
  }

  async list({ page, limit, categoryId, includeSubcategories, search, isFeatured, minPrice, maxPrice }) {
    const where = { isActive: true };

    if (categoryId) {
      // Uses the DFS-computed descendant list from categories.service.js —
      // filtering by a parent category (e.g. "Electronics") automatically
      // includes products in every nested subcategory.
      where.categoryId = includeSubcategories
        ? { in: await categoryService.getCategoryAndDescendantIds(categoryId) }
        : categoryId;
    }

    if (typeof isFeatured === "boolean") where.isFeatured = isFeatured;

    if (search) {
      where.name = { contains: search, mode: "insensitive" };
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.variants = {
        some: {
          price: {
            ...(minPrice !== undefined ? { gte: minPrice } : {}),
            ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
          },
        },
      };
    }

    const { records, pagination } = await this.findMany({
      where,
      page,
      limit,
      include: PRODUCT_INCLUDE,
    });

    return { products: records, pagination };
  }

  async create({ name, slug, description, categoryId, images, isFeatured, variants }, createdBy) {
    if (categoryId) await categoryService.findById(categoryId); // 404s if category doesn't exist

    const skus = variants.map((v) => v.sku);
    if (new Set(skus).size !== skus.length) {
      throw new ApiError(400, "Duplicate SKUs within the same product are not allowed");
    }

   
    const existingSkus = await prisma.productVariant.findMany({
      where: { sku: { in: skus } },
      select: { sku: true },
    });
    if (existingSkus.length > 0) {
      throw new ApiError(409, `SKU(s) already in use: ${existingSkus.map((v) => v.sku).join(", ")}`);
    }

    const finalSlug =
      slug ??
      (await generateUniqueSlug(name, async (candidate) => {
        const existing = await prisma.product.findUnique({ where: { slug: candidate } });
        return !!existing;
      }));

      try{
    const product = await prisma.product.create({
      data: {
        name,
        slug: finalSlug,
        description,
        categoryId,
        images: images ?? [],
        isFeatured: !!isFeatured,
        createdBy,
        variants: {
          create: variants.map((v) => ({ ...v, createdBy })),
        },
      },
      include: PRODUCT_INCLUDE,
    });
    return product;
  }catch(error){
     console.log(error);

    throw error;
  }

    //return product;
  }

  async update(id, data, updatedBy) {
    await this.findById(id); // 404s before touching category/cache

    if (data.categoryId) await categoryService.findById(data.categoryId);

    const updated = await prisma.product.update({
      where: { id },
      data: { ...data, updatedBy },
      include: PRODUCT_INCLUDE,
    });

    productCache.invalidate(id);
    productCache.invalidate(`slug:${updated.slug}`);
    return updated;
  }

  /** Soft delete: OrderItem/CartItem/Review reference this product, so it's deactivated, never hard-deleted. */
  async deactivate(id, updatedBy) {
    const product = await this.findById(id);

    const updated = await prisma.product.update({
      where: { id },
      data: { isActive: false, updatedBy },
    });

    productCache.invalidate(id);
    productCache.invalidate(`slug:${product.slug}`);
    return updated;
  }

  // ---- Variant management ----

  async addVariant(productId, variantData, createdBy) {
    const product = await this.findById(productId);

    //console.log(variantData.sku);

    const existing = await prisma.productVariant.findUnique({ where: { sku: variantData.sku } });

   // console.log(existing);

    if (existing) throw new ApiError(409, `SKU "${variantData.sku}" is already in use`);

    const variant = await prisma.productVariant.create({
      data: { ...variantData, productId, createdBy },
    });

    productCache.invalidate(productId);
    productCache.invalidate(`slug:${product.slug}`);
    return variant;
  }

  async updateVariant(productId, variantId, data, updatedBy) {
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!variant || variant.productId !== productId) {
      throw new ApiError(404, "Variant not found on this product");
    }

    const updated = await prisma.productVariant.update({
      where: { id: variantId },
      data: { ...data, updatedBy },
    });

    productCache.invalidate(productId);
    return updated;
  }

  /** Soft delete: OrderItem references variants with no cascade, so past orders stay intact. */
  async deactivateVariant(productId, variantId, updatedBy) {
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!variant || variant.productId !== productId) {
      throw new ApiError(404, "Variant not found on this product");
    }

    const updated = await prisma.productVariant.update({
      where: { id: variantId },
      data: { isActive: false, updatedBy },
    });

    productCache.invalidate(productId);
    return updated;
  }
}

export default new ProductService();