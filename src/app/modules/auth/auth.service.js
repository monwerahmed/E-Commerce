import bcrypt from "bcryptjs";
import prisma from "../../config/database.js";
import ApiError from "../../utils/ApiError.js";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../utils/jwt.js";
import { generateSecureToken } from "../../utils/token.js";
import { sendEmail } from "../../utils/email.js";

const SALT_ROUNDS = 10;
const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1h
const APP_BASE_URL = process.env.APP_BASE_URL || "http://localhost:3030";

// Every User query in this file includes roles so buildTokenPayload
// always has fresh role/rank data to embed in the JWT.
const USER_INCLUDE = {
  staff: true,
  customer: true,
  roles: { include: { role: true } },
};

const sanitizeUser = (user) => {
  const { password, roles, tokenVersion, emailVerificationToken, passwordResetToken, ...safeUser } = user;
  return {
    ...safeUser,
    roles: roles?.map((ur) => ({ id: ur.role.id, name: ur.role.name, rank: ur.role.rank })) ?? [],
  };
};

/**
 * JWT payload carries an array of roles (a user can hold more than one),
 * each with id/name/rank — rbac.middleware.js merges permissions across
 * all of them and uses `rank` for hierarchy checks.
 */
const buildTokenPayload = (user) => {
  const roles = user.roles.map((ur) => ({ id: ur.role.id, name: ur.role.name, rank: ur.role.rank }));

  if (user.staff) {
    return { sub: user.id, email: user.email, userType: "STAFF", staffId: user.staff.id, roles };
  }

  return { sub: user.id, email: user.email, userType: "CUSTOMER", customerId: user.customer?.id, roles };
};

/**
 * The refresh token embeds `tokenVersion` at issue time. `refreshAccessToken`
 * below compares it against the user's CURRENT tokenVersion — bumping that
 * column (on logout or password change) instantly invalidates every
 * refresh token issued before the bump, with no token blacklist table
 * needed. This is "logout everywhere," not per-device logout — there's no
 * per-session record, so a single bump revokes all of a user's sessions
 * at once. Acceptable for this app's scope; per-device revocation would
 * need a separate sessions table.
 */
const issueTokens = (user, payload) => ({
  accessToken: signAccessToken(payload),
  refreshToken: signRefreshToken({ sub: payload.sub, tokenVersion: user.tokenVersion }),
});

/**
 * Public self-registration — always creates a CUSTOMER account, links it
 * to the seeded CUSTOMER role via UserRole, and fires off a (mocked)
 * verification email. Tokens are issued immediately regardless of
 * verification status — email verification is a trust signal tracked on
 * the account, not a login gate, so it doesn't disrupt the "register and
 * you're in" flow already documented for this API.
 */
export const registerCustomer = async ({ email, password, firstName, lastName, phone }) => {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ApiError(409, "An account with this email already exists");
  }

  const customerRole = await prisma.role.findUnique({ where: { name: "CUSTOMER" } });
  if (!customerRole) {
    throw new ApiError(500, "CUSTOMER role is not configured. Run the database seed first.");
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const verificationToken = generateSecureToken();

  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        phone,
        userType: "CUSTOMER",
        emailVerificationToken: verificationToken,
        emailVerificationExpiry: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
      },
    });

    await tx.customer.create({ data: { userId: createdUser.id } });
    await tx.userRole.create({ data: { userId: createdUser.id, roleId: customerRole.id } });

    return tx.user.findUnique({ where: { id: createdUser.id }, include: USER_INCLUDE });
  });

  await sendEmail({
    to: user.email,
    subject: "Verify your email",
    body: `Welcome, ${user.firstName}! Verify your email: ${APP_BASE_URL}/api/v1/auth/verify-email?token=${verificationToken}`,
  });

  const tokens = issueTokens(user, buildTokenPayload(user));
  return { user: sanitizeUser(user), ...tokens };
};

/** Shared login for both customers and staff. */
export const loginUser = async ({ email, password }) => {
  const user = await prisma.user.findUnique({ where: { email }, include: USER_INCLUDE });

  if (!user) throw new ApiError(401, "Invalid email or password");
  if (user.isActive !== "ACTIVE") throw new ApiError(403, "This account is not active. Contact support for assistance.");

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) throw new ApiError(401, "Invalid email or password");

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  const tokens = issueTokens(user, buildTokenPayload(user));
  return { user: sanitizeUser(user), ...tokens };
};
// export const loginUser = async ({ email, password }) => {
//   const user = await prisma.user.findUnique({ where: { email }, include: USER_INCLUDE });

//   if (!user) throw new ApiError(401, "Invalid email or password");
//   if (user.isActive !== "ACTIVE") throw new ApiError(403, "This account is not active. Contact support for assistance.");

//   const isPasswordValid = await bcrypt.compare(password, user.password);
//   if (!isPasswordValid) throw new ApiError(401, "Invalid email or password");

//   // OPTIMIZATION: Combine lastLoginAt and tokenVersion increment into ONE database call
//   const updatedUser = await prisma.user.update({ 
//     where: { id: user.id }, 
//     data: { 
//       lastLoginAt: new Date(),
//       tokenVersion: { increment: 1 } // Atomically increments version by 1
//     },
//     include: USER_INCLUDE // Re-include your fields so buildTokenPayload has everything it needs
//   });

//   // CRITICAL: Pass 'updatedUser' (which holds the NEW tokenVersion) into your token payload generator
//   const tokens = issueTokens(updatedUser, buildTokenPayload(updatedUser));
//   return { user: sanitizeUser(updatedUser), ...tokens };
// };

/**
 * Exchanges a valid, non-revoked refresh token for a fresh access token.
 * Re-reads roles from the DB (not from the token) so a role change is
 * reflected immediately, and checks tokenVersion so a logged-out/
 * password-changed session can't refresh its way back in.
 */
export const refreshAccessToken = async (refreshToken) => {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new ApiError(401, "Invalid or expired refresh token");
  }

  const user = await prisma.user.findUnique({ where: { id: decoded.sub }, include: USER_INCLUDE });
  if (!user) throw new ApiError(401, "User no longer exists");
  if (user.isActive !== "ACTIVE") throw new ApiError(403, "This account is not active");

  if (decoded.tokenVersion !== user.tokenVersion) {
    throw new ApiError(401, "This session has been revoked. Please log in again.");
  }

  const accessToken = signAccessToken(buildTokenPayload(user));
  return { accessToken };
};

/** "Logout everywhere" — see the tokenVersion comment on issueTokens above. */
export const logout = async (userId) => {
  await prisma.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } });
};

export const getCurrentUser = async (userId) => {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: USER_INCLUDE });
  if (!user) throw new ApiError(404, "User not found");
  return sanitizeUser(user);
};

export const verifyEmail = async (token) => {
  const user = await prisma.user.findUnique({ where: { emailVerificationToken: token } });

  if (!user || !user.emailVerificationExpiry || user.emailVerificationExpiry < new Date()) {
    throw new ApiError(400, "Invalid or expired verification token");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, emailVerificationToken: null, emailVerificationExpiry: null },
  });
};

export const resendVerification = async (userId) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new ApiError(404, "User not found");
  if (user.emailVerified) throw new ApiError(400, "Email is already verified");

  const verificationToken = generateSecureToken();
  await prisma.user.update({
    where: { id: userId },
    data: {
      emailVerificationToken: verificationToken,
      emailVerificationExpiry: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
    },
  });

  await sendEmail({
    to: user.email,
    subject: "Verify your email",
    body: `Verify your email: ${APP_BASE_URL}/api/v1/auth/verify-email?token=${verificationToken}`,
  });
};

/**
 * Always responds the same way whether or not the email exists (the
 * controller returns a generic "if an account exists, an email was
 * sent" message either way) — this prevents using the endpoint to
 * enumerate registered email addresses.
 */
export const forgotPassword = async (email) => {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return; // deliberately silent — see doc comment above

  const resetToken = generateSecureToken();
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordResetToken: resetToken,
      passwordResetExpiry: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    },
  });

  await sendEmail({
    to: user.email,
    subject: "Reset your password",
    body: `Reset your password: ${APP_BASE_URL}/api/v1/auth/reset-password?token=${resetToken} (expires in 1 hour)`,
  });
};

/**
 * Bumps tokenVersion on top of changing the password — a password reset
 * should invalidate every existing session, not just the one that
 * requested the reset (e.g. if the account was compromised, an attacker's
 * still-valid refresh token shouldn't survive the legitimate owner
 * resetting their password).
 */
export const resetPassword = async (token, newPassword) => {
  const user = await prisma.user.findUnique({ where: { passwordResetToken: token } });

  if (!user || !user.passwordResetExpiry || user.passwordResetExpiry < new Date()) {
    throw new ApiError(400, "Invalid or expired reset token");
  }

  const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: hashedPassword,
      passwordResetToken: null,
      passwordResetExpiry: null,
      tokenVersion: { increment: 1 },
    },
  });
};