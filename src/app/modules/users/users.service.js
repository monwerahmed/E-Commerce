import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";

const USER_INCLUDE = {
  staff: true,
  customer: true,
  roles: { include: { role: true } },
};

const sanitizeUser = (user) => {
  const { password, roles, ...safeUser } = user;
  return {
    ...safeUser,
    roles: roles?.map((ur) => ({ id: ur.role.id, name: ur.role.name, rank: ur.role.rank })) ?? [],
  };
};

export const listUsers = async ({ page, limit, userType }) => {

  const pageNum = Number(page);
  const limitNum = Number(limit);

  const where = userType ? { userType } : {};
  const skip = (page - 1) * limit;

  const [users, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { createdAt: "desc" },
      include: USER_INCLUDE,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users: users.map(sanitizeUser),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

export const getUserById = async (id) => {
  const user = await prisma.user.findUnique({
    where: { id },
    include: USER_INCLUDE,
  });

  if (!user) throw new ApiError(404, "User not found");
  return sanitizeUser(user);
};

export const updateUser = async (id, data) => {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new ApiError(404, "User not found");

  const updated = await prisma.user.update({ where: { id }, data, include: USER_INCLUDE });
  return sanitizeUser(updated);
};

/**
 * Soft-delete only. A hard delete would cascade through orders, reviews,
 * payments, etc. via the schema's onDelete: Cascade relations — suspending
 * the account preserves that history while blocking login (see
 * auth.service.js login, which rejects non-ACTIVE users).
 */
export const deactivateUser = async (id) => {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new ApiError(404, "User not found");

  const updated = await prisma.user.update({
    where: { id },
    data: { isActive: "SUSPENDED" },
    include: USER_INCLUDE,
  });
  return sanitizeUser(updated);
};