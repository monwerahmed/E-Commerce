import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { BaseService } from "../../utils/BaseService.js";
import { invalidatePermissionCache } from "../../utils/permissionCache.js";

const ROLE_INCLUDE = { permissions: true };

/**
 * This is what closes the gap flagged (and left open) in the previous
 * pass: permission grants could only ever be changed by editing
 * constants/rolePermissions.js and re-running prisma/seed.js. Every
 * mutation here calls `invalidatePermissionCache(roleId)` afterward — the
 * exact hook that existed in permissionCache.js from the start but had no
 * caller until now.
 */
class RoleService extends BaseService {
  constructor() {
    super(prisma.role, "Role not found");
  }

  async list() {
    return prisma.role.findMany({ include: ROLE_INCLUDE, orderBy: { rank: "desc" } });
  }

  async getById(id) {
    const role = await prisma.role.findUnique({ where: { id }, include: ROLE_INCLUDE });
    if (!role) throw new ApiError(404, "Role not found");
    return role;
  }

  async create({ name, rank, description }) {
    const existingName = await prisma.role.findUnique({ where: { name } });
    if (existingName) throw new ApiError(409, `A role named "${name}" already exists`);

    const existingRank = await prisma.role.findUnique({ where: { rank } });
    if (existingRank) throw new ApiError(409, `Rank ${rank} is already used by role "${existingRank.name}"`);

    return prisma.role.create({ data: { name, rank, description }, include: ROLE_INCLUDE });
  }

  /**
   * Full-replace: deletes every existing RolePermission row for this role
   * and recreates from the submitted list, inside one transaction. Full
   * replace (rather than a merge/patch) was chosen deliberately — a
   * partial-update semantics for a security-sensitive permission set
   * invites ambiguity ("does omitting a resource remove it, or leave it
   * unchanged?"). The response always shows exactly what's granted, with
   * nothing left to infer.
   */
  async updatePermissions(id, permissions) {
    const role = await this.findById(id);

    if (role.name === "OWNER") {
      throw new ApiError(403, "OWNER's permissions cannot be modified via the API — it must always retain full access");
    }

    await prisma.$transaction([
      prisma.rolePermission.deleteMany({ where: { roleId: id } }),
      prisma.rolePermission.createMany({
        data: permissions.map((p) => ({ roleId: id, resource: p.resource, actions: p.actions })),
      }),
    ]);

    invalidatePermissionCache(id); // without this, the change wouldn't apply for up to PERMISSION_CACHE_TTL_MS

    return this.getById(id);
  }

  /** Custom (non-system) roles only, and only if no one currently holds them. */
  async delete(id) {
    const role = await this.findById(id);

    if (role.isSystem) {
      throw new ApiError(403, `"${role.name}" is a system role and cannot be deleted`);
    }

    const assignedCount = await prisma.userRole.count({ where: { roleId: id } });
    if (assignedCount > 0) {
      throw new ApiError(409, `Cannot delete role "${role.name}" — ${assignedCount} user(s) still hold it. Reassign them first.`);
    }

    await prisma.role.delete({ where: { id } });
    invalidatePermissionCache(id);
  }
}

export default new RoleService();