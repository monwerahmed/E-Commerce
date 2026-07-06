import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import * as usersService from "./users.service.js";

export const listUsers = asyncHandler(async (req, res) => {
  const result = await usersService.listUsers(req.query);
  res.status(200).json(new ApiResponse(200, result, "Users fetched successfully"));
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await usersService.getUserById(req.params.id);
  res.status(200).json(new ApiResponse(200, user, "User fetched successfully"));
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await usersService.updateUser(req.params.id, req.body);
  res.status(200).json(new ApiResponse(200, user, "User updated successfully"));
});

export const deactivateUser = asyncHandler(async (req, res) => {
  const user = await usersService.deactivateUser(req.params.id);
  res.status(200).json(new ApiResponse(200, user, "User deactivated successfully"));
});