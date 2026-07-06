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
  const token = req.headers.authorization;
 // console.log(token);
  const result = await authService.refreshAccessToken(token);
  res.status(200).json(new ApiResponse(200, result, "Access token refreshed"));
});

export const me = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user.sub);
  res.status(200).json(new ApiResponse(200, user, "Current user fetched"));
});