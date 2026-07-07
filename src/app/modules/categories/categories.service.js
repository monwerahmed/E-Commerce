import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { BaseService } from "../../utils/BaseService.js";
import { createTTLCache } from "../../utils/cache.js";
import { generateUniqueSlug } from "../../utils/slugify.js";

const CATEGORY_TREE_TTL_MS = Number(process.env.CATEGORY_CACHE_TTL_MS) || 5 * 60_000; // 5 min
const treeCache = createTTLCache("CATEGORY_TREE", CATEGORY_TREE_TTL_MS);
const TREE_CACHE_KEY = "all"; // single global tree, hence one key

/**
 * Category is the one genuinely tree-shaped resource in this schema
 * (self-referential via parentId), so it's the natural home for DFS:
 *  - building a nested tree from the flat table for the storefront nav
 *  - collecting every descendant id under a category, so "show me
 *    products in Electronics" also picks up "Electronics > Phones >
 *    Accessories" without the caller needing to know the depth.
 *
 * Why cached: categories change rarely (a handful of writes a day at
 * most) but the tree/descendant lookups are read on nearly every product
 * list request. Recomputing a DFS over the whole table on every product
 * page view is wasted work for data that's almost always unchanged since
 * the last read — so the flat list + adjacency map + computed tree are
 * cached together and invalidated on any category write.
 */
class CategoryService extends BaseService {
  constructor() {
    super(prisma.category, "Category not found");
  }

  /**
   * Fetches every category once and builds an adjacency map
   * (parentId -> children[]) in O(n). Everything else in this file reads
   * from this map instead of re-querying per level — the classic
   * DFS-over-a-graph approach instead of N+1 recursive DB calls.
   */
  async _buildAdjacencyMap() {
    const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });

    console.log(categories);

    const childrenByParentId = new Map();
    const byId = new Map();

    for (const category of categories) {
      byId.set(category.id, category);
      const key = category.parentId ?? "ROOT";
      if (!childrenByParentId.has(key)) childrenByParentId.set(key, []);
      childrenByParentId.get(key).push(category);
    }

    return { childrenByParentId, byId };
  }

  /** DFS: flat categories + adjacency map -> nested tree, root-first. */
  _buildTreeFromMap(childrenByParentId, parentKey = "ROOT") {
    const children = childrenByParentId.get(parentKey) ?? [];
    return children.map((category) => ({
      ...category,
      children: this._buildTreeFromMap(childrenByParentId, category.id), // recurse into this node's children
    }));
  }

  /** DFS: walks down from `rootId` collecting every descendant id (not including root itself). */
  _collectDescendantIds(childrenByParentId, rootId, acc = []) {
    const children = childrenByParentId.get(rootId) ?? [];
    for (const child of children) {
      acc.push(child.id);
      this._collectDescendantIds(childrenByParentId, child.id, acc); // recurse — this is the DFS step
    }
    return acc;
  }

  /** DFS upward: is `candidateAncestorId` actually an ancestor of `categoryId`? Used to block cyclic parentId assignments. */
  _isDescendantOf(byId, categoryId, candidateAncestorId) {
    let current = byId.get(categoryId);
    while (current?.parentId) {
      if (current.parentId === candidateAncestorId) return true;
      current = byId.get(current.parentId);
    }
    return false;
  }

  /** Public: full nested category tree, cached. */
  async getTree() {
    const cached = treeCache.get(TREE_CACHE_KEY);
    if (cached) return cached;

    const { childrenByParentId } = await this._buildAdjacencyMap();
    const tree = this._buildTreeFromMap(childrenByParentId);
    treeCache.set(TREE_CACHE_KEY, tree);
    return tree;
  }

  /** Public: [categoryId, ...every descendant id]. Used by products.service.js for "include subcategories" filtering. */
  async getCategoryAndDescendantIds(categoryId) {
    await this.findById(categoryId); // 404s if it doesn't exist

    const { childrenByParentId } = await this._buildAdjacencyMap();
    const descendantIds = this._collectDescendantIds(childrenByParentId, categoryId);
    return [categoryId, ...descendantIds];
  }

  async create({ name, slug, description, parentId }, createdBy) {
    if (parentId) await this.findById(parentId); // 404s if parent doesn't exist

    const finalSlug =
      slug ??
      (await generateUniqueSlug(name, async (candidate) => {
        const existing = await prisma.category.findUnique({ where: { slug: candidate } });
        return !!existing;
      }));

    const category = await prisma.category.create({
      data: { name, slug: finalSlug, description, parentId, createdBy },
    });
    treeCache.invalidate(); // structure changed — stale tree/descendant lookups must be recomputed
    return category;
  }

  async update(id, data, updatedBy) {
    const category = await this.findById(id);

    if (data.parentId !== undefined && data.parentId !== null) {
      if (data.parentId === id) {
        throw new ApiError(400, "A category cannot be its own parent");
      }
      await this.findById(data.parentId); // 404s if new parent doesn't exist

      const { byId } = await this._buildAdjacencyMap();
      if (this._isDescendantOf(byId, data.parentId, id)) {
        // Reparenting under your own descendant would create a cycle
        throw new ApiError(400, "Cannot move a category under its own descendant");
      }
    }

    const updated = await prisma.category.update({
      where: { id },
      data: { ...data, updatedBy },
    });

    treeCache.invalidate();
    return updated;
  }

  /** Soft delete: deactivates instead of removing, since Products FK-reference categories. */
  async deactivate(id, updatedBy) {
    await this.findById(id);
    const updated = await prisma.category.update({
      where: { id },
      data: { isActive: false, updatedBy },
    });
    treeCache.invalidate();
    return updated;
  }
}

export default new CategoryService();