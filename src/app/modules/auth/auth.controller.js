import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import * as authService from "./auth.service.js";

export const register = asyncHandler(async (req, res) => {
  const result = await authService.registerCustomer(req.body);
  res.status(201).json(new ApiResponse(201, result, "Account created successfully"));
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);
  res.status(200).json(new ApiResponse(200, result, "Logged in successfully"));
});

export const refresh = asyncHandler(async (req, res) => {
  const result = await authService.refreshAccessToken(req.headers.authorization);
  res.status(200).json(new ApiResponse(200, result, "Access token refreshed"));
});

export const me = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user.sub);
  res.status(200).json(new ApiResponse(200, user, "Current user fetched"));
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.user.sub);
  res.status(200).json(new ApiResponse(200, null, "Logged out from all devices"));
});

export const verifyEmail = asyncHandler(async (req, res) => {
  await authService.verifyEmail(req.query.token);
  res.status(200).json(new ApiResponse(200, null, "Email verified successfully"));
});

export const resendVerification = asyncHandler(async (req, res) => {
  await authService.resendVerification(req.user.sub);
  res.status(200).json(new ApiResponse(200, null, "Verification email sent"));
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await authService.forgotPassword(req.body.email);
  // Same response whether or not the email exists — see auth.service.js forgotPassword().
  res
    .status(200)
    .json(new ApiResponse(200, null, "If an account with that email exists, a reset link has been sent"));
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.query.token, req.body.newPassword);
  res.status(200).json(new ApiResponse(200, null, "Password reset successfully. Please log in again."));
});