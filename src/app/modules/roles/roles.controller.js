import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import roleService from "./roles.service.js";

export const listRoles = asyncHandler(async (_req, res) => {
  const roles = await roleService.list();
  res.status(200).json(new ApiResponse(200, roles, "Roles fetched successfully"));
});

export const getRoleById = asyncHandler(async (req, res) => {
  const role = await roleService.getById(req.params.id);
  res.status(200).json(new ApiResponse(200, role, "Role fetched successfully"));
});

export const createRole = asyncHandler(async (req, res) => {
  const role = await roleService.create(req.body);
  res.status(201).json(new ApiResponse(201, role, "Role created successfully"));
});

export const updateRolePermissions = asyncHandler(async (req, res) => {
  const role = await roleService.updatePermissions(req.params.id, req.body.permissions);
  res.status(200).json(new ApiResponse(200, role, "Role permissions updated successfully"));
});

export const deleteRole = asyncHandler(async (req, res) => {
  await roleService.delete(req.params.id);
  res.status(200).json(new ApiResponse(200, null, "Role deleted successfully"));
});