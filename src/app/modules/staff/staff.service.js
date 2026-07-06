import bcrypt from "bcryptjs";
import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { BaseService } from "../../utils/BaseService.js";
import { hasHigherRank, getHighestRank, hasRole } from "../../utils/roleHierarchy.js";

const SALT_ROUNDS = 10;

const STAFF_INCLUDE = {
  user: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      isActive: true,
      lastLoginAt: true,
      roles: { include: { role: true } },
    },
  },
};

const sanitizeStaff = (staff) => ({
  ...staff,
  user: staff.user && {
    ...staff.user,
    roles: staff.user.roles?.map((ur) => ({ id: ur.role.id, name: ur.role.name, rank: ur.role.rank })) ?? [],
  },
});

/**
 * Every mutating method here takes `requesterRoles` (the caller's
 * `req.user.roles`) and enforces rank hierarchy IN THE SERVICE, not just
 * the route middleware — so "can an ADMIN create/edit a MANAGER but not
 * another ADMIN" can't be bypassed by calling this logic from a different
 * route later. OWNER bypasses every hierarchy check here, matching its
 * MANAGE-everything permission grant.
 */
class StaffService extends BaseService {
  constructor() {
    super(prisma.staff, "Staff not found");
  }

  async _getRoleOrThrow(roleName) {
    const role = await prisma.role.findUnique({ where: { name: roleName } });
    if (!role) throw new ApiError(400, `Role "${roleName}" does not exist`);
    return role;
  }

  /** Generates a human-readable staff code, e.g. "MANAGER-K3F9Q1", retrying on the rare collision. */
  async _generateStaffId(roleName) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const suffix = Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase();
      const candidate = `${roleName}-${suffix}`;
      const existing = await prisma.staff.findUnique({ where: { staffId: candidate } });
      if (!existing) return candidate;
    }
    throw new ApiError(500, "Failed to generate a unique staff id, please retry");
  }

  async getById(id) {
    const staff = await prisma.staff.findUnique({ where: { id }, include: STAFF_INCLUDE });
    if (!staff) throw new ApiError(404, "Staff not found");
    return sanitizeStaff(staff);
  }

  async list({ page, limit, department, roleName }) {
    const where = {
      ...(department ? { department } : {}),
      ...(roleName ? { user: { roles: { some: { role: { name: roleName } } } } } : {}),
    };

    const { records, pagination } = await this.findMany({
      where,
      page,
      limit,
      include: STAFF_INCLUDE,
    });

    return { staff: records.map(sanitizeStaff), pagination };
  }

  async create(
    { email, password, firstName, lastName, phone, designation, department, roleName },
    requesterRoles,
    createdByStaffId
  ) {
    const targetRole = await this._getRoleOrThrow(roleName);

    if (!hasRole(requesterRoles, "OWNER") && !hasHigherRank(requesterRoles, targetRole.rank)) {
      throw new ApiError(
        403,
        `Your role cannot create a staff member with role "${roleName}" (rank ${targetRole.rank}), since it is not strictly lower than your own`
      );
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) throw new ApiError(409, "An account with this email already exists");

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const staffId = await this._generateStaffId(roleName);

    const staff = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          password: hashedPassword,
          firstName,
          lastName,
          phone,
          userType: "STAFF",
          emailVerified: true,
          createdBy: createdByStaffId,
        },
      });

      const createdStaff = await tx.staff.create({
        data: {
          userId: user.id,
          staffId,
          designation,
          department,
          createdBy: createdByStaffId,
        },
      });

      await tx.userRole.create({
        data: { userId: user.id, roleId: targetRole.id, assignedBy: createdByStaffId },
      });

      return tx.staff.findUnique({ where: { id: createdStaff.id }, include: STAFF_INCLUDE });
    });

    return sanitizeStaff(staff);
  }

  async update(id, { roleName, ...profileFields }, requesterRoles, updatedByStaffId) {
    const staff = await prisma.staff.findUnique({ where: { id }, include: STAFF_INCLUDE });
    if (!staff) throw new ApiError(404, "Staff not found");

    const currentRoles = staff.user.roles.map((ur) => ({ id: ur.role.id, name: ur.role.name, rank: ur.role.rank }));
    const requesterIsOwner = hasRole(requesterRoles, "OWNER");

    if (!requesterIsOwner && !hasHigherRank(requesterRoles, getHighestRank(currentRoles))) {
      throw new ApiError(403, "You cannot modify a staff member whose role ranks at or above your own");
    }

    let newRole;
    if (roleName) {
      newRole = await this._getRoleOrThrow(roleName);
      if (!requesterIsOwner && !hasHigherRank(requesterRoles, newRole.rank)) {
        throw new ApiError(403, `You cannot assign the role "${roleName}", since it does not rank strictly below your own`);
      }
    }

    const { firstName, lastName, phone, designation, department } = profileFields;

    await prisma.$transaction(async (tx) => {
      if (firstName || lastName || phone) {
        await tx.user.update({
          where: { id: staff.userId },
          data: { firstName, lastName, phone },
        });
      }

      if (designation !== undefined || department !== undefined) {
        await tx.staff.update({ where: { id }, data: { designation, department } });
      }

      if (newRole) {
        // Single primary role model: replace existing assignment(s) with the new one.
        await tx.userRole.deleteMany({ where: { userId: staff.userId } });
        await tx.userRole.create({
          data: { userId: staff.userId, roleId: newRole.id, assignedBy: updatedByStaffId },
        });
      }
    });

    return this.getById(id);
  }

  /** Soft delete: suspends the linked User account (same pattern as users.service.js), preserving order/audit history. */
  async deactivate(id, requesterRoles) {
    const staff = await prisma.staff.findUnique({ where: { id }, include: STAFF_INCLUDE });
    if (!staff) throw new ApiError(404, "Staff not found");

    const currentRoles = staff.user.roles.map((ur) => ({ id: ur.role.id, name: ur.role.name, rank: ur.role.rank }));

    if (!hasRole(requesterRoles, "OWNER") && !hasHigherRank(requesterRoles, getHighestRank(currentRoles))) {
      throw new ApiError(403, "You cannot deactivate a staff member whose role ranks at or above your own");
    }

    await prisma.user.update({ where: { id: staff.userId }, data: { isActive: "SUSPENDED" } });
    return this.getById(id);
  }
}

export default new StaffService();