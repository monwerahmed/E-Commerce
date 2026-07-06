import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import staffService from "./staff.service.js";

export const listStaff = asyncHandler(async (req, res) => {
  const result = await staffService.list(req.query);
  res.status(200).json(new ApiResponse(200, result, "Staff fetched successfully"));
});

export const getStaffById = asyncHandler(async (req, res) => {
  const staff = await staffService.getById(req.params.id);
  res.status(200).json(new ApiResponse(200, staff, "Staff fetched successfully"));
});

export const createStaff = asyncHandler(async (req, res) => {
  const staff = await staffService.create(req.body, req.user.roles, req.user.staffId);
  res.status(201).json(new ApiResponse(201, staff, "Staff created successfully"));
});

export const updateStaff = asyncHandler(async (req, res) => {
  const staff = await staffService.update(req.params.id, req.body, req.user.roles, req.user.staffId);
  res.status(200).json(new ApiResponse(200, staff, "Staff updated successfully"));
});

export const deactivateStaff = asyncHandler(async (req, res) => {
  const staff = await staffService.deactivate(req.params.id, req.user.roles);
  res.status(200).json(new ApiResponse(200, staff, "Staff deactivated successfully"));
});