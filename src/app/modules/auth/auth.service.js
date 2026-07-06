import bcrypt from "bcryptjs";
import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../utils/jwt.js";

const SALT_ROUNDS = 10;

// Every User query in this file includes roles so buildTokenPayload
// always has fresh role/rank data to embed in the JWT.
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

/**
 * JWT payload now carries an array of roles (a user can hold more than
 * one), each with id/name/rank — rbac.middleware.js merges permissions
 * across all of them and uses `rank` for hierarchy checks.
 */
const buildTokenPayload = (user) => {
  const roles = user.roles.map((ur) => ({ id: ur.role.id, name: ur.role.name, rank: ur.role.rank }));

  if (user.staff) {
    return {
      sub: user.id,
      email: user.email,
      userType: "STAFF",
      staffId: user.staff.id,
      roles,
    };
  }

  return {
    sub: user.id,
    email: user.email,
    userType: "CUSTOMER",
    roles,
  };
};

const issueTokens = (payload) => ({
  accessToken: signAccessToken(payload),
  refreshToken: signRefreshToken({ sub: payload.sub }),
});

/**
 * Public self-registration — always creates a CUSTOMER account and links
 * it to the seeded CUSTOMER role via UserRole. No permission rows are
 * written here anymore: the CUSTOMER role's RolePermission grants
 * (seeded once in prisma/seed.js) apply automatically to every customer.
 */
export const registerCustomer = async ({ email, password, firstName, lastName, phone }) => {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ApiError(409, "An account with this email already exists");
  }

  const customerRole = await prisma.role.findUnique({ where: { name: "CUSTOMER" } });
  if (!customerRole) {
    // Indicates prisma/seed.js hasn't been run — fail loudly rather than
    // creating a customer with zero permissions.
    throw new ApiError(500, "CUSTOMER role is not configured. Run the database seed first.");
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        phone,
        userType: "CUSTOMER",
      },
    });

    await tx.customer.create({ data: { userId: createdUser.id } });

    await tx.userRole.create({
      data: { userId: createdUser.id, roleId: customerRole.id },
    });

    return tx.user.findUnique({ where: { id: createdUser.id }, include: USER_INCLUDE });
  });

  const tokens = issueTokens(buildTokenPayload(user));
  return { user: sanitizeUser(user), ...tokens };
};

/**
 * Shared login for both customers and staff — the resulting token
 * payload differs based on whether the `staff` relation is present, but
 * the roles array is built from UserRole either way.
 */
export const loginUser = async ({ email, password }) => {
  const user = await prisma.user.findUnique({
    where: { email },
    include: USER_INCLUDE,
  });

  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  if (user.isActive !== "ACTIVE") {
    throw new ApiError(403, "This account is not active. Contact support for assistance.");
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid email or password");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const tokens = issueTokens(buildTokenPayload(user));
  return { user: sanitizeUser(user), ...tokens };
};

/**
 * Exchanges a valid refresh token for a fresh access token. Re-reads the
 * user's current roles from the DB rather than trusting anything from the
 * refresh token itself, so a role change or deactivation is reflected
 * immediately on the next refresh instead of waiting out the old access
 * token's TTL.
 */
export const refreshAccessToken = async (refreshToken) => {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new ApiError(401, "Invalid or expired refresh token");
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    include: USER_INCLUDE,
  });

  if (!user) {
    throw new ApiError(401, "User no longer exists");
  }
  if (user.isActive !== "ACTIVE") {
    throw new ApiError(403, "This account is not active");
  }

  const accessToken = signAccessToken(buildTokenPayload(user));
  return { accessToken };
};

export const getCurrentUser = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: USER_INCLUDE,
  });

  if (!user) throw new ApiError(404, "User not found");
  return sanitizeUser(user);
};