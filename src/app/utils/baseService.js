import ApiError from "./ApiError.js";

/**
 * Shared CRUD base class.
 *
 * Why a class here and not everywhere: auth/users are simple enough that
 * plain functions were the right call — there was nothing to share
 * between them. Staff, Product, and Category all repeat the exact same
 * shape (find one or 404, find many + count for pagination, create,
 * update, and a soft-delete-by-flag), so this is a genuine case where
 * inheritance removes real duplication rather than adding ceremony for
 * its own sake.
 *
 * Each concrete service (StaffService, ProductService, CategoryService)
 * extends this and adds only its own domain logic (hierarchy checks,
 * DFS tree building, slug generation, etc.) on top.
 *
 * `model` is a Prisma delegate (e.g. `prisma.product`), injected by the
 * subclass constructor — this is what makes the base class swappable/
 * testable: a unit test can pass a fake delegate instead of a live one.
 */
export class BaseService {
  constructor(model, notFoundMessage = "Resource not found") {
    this.model = model;
    this.notFoundMessage = notFoundMessage;
  }

  async findById(id, options = {}) {
    const record = await this.model.findUnique({ where: { id }, ...options });
    if (!record) throw new ApiError(404, this.notFoundMessage);
    return record;
  }

  async findFirst(where, options = {}) {
    return this.model.findFirst({ where, ...options });
  }

  async findMany({ where = {}, page = 1, limit = 20, orderBy = { createdAt: "desc" }, include } = {}) {
    const skip = (page - 1) * limit;

    // Run the page fetch and the count concurrently rather than one
    // after another — same total DB work, roughly half the wall-clock
    // latency for every paginated list endpoint.
    const [records, total] = await Promise.all([
      this.model.findMany({ where, skip, take: limit, orderBy, include }),
      this.model.count({ where }),
    ]);

    return {
      records,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async create(data, options = {}) {
    return this.model.create({ data, ...options });
  }

  async update(id, data, options = {}) {
    await this.findById(id); // 404s before hitting the DB with a doomed update
    return this.model.update({ where: { id }, data, ...options });
  }

  /** Hard delete — use sparingly; most resources here soft-delete instead. */
  async delete(id) {
    await this.findById(id);
    return this.model.delete({ where: { id } });
  }
}