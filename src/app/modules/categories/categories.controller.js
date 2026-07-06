import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import categoryService from "./categories.service.js";

export const getTree = asyncHandler(async (_req, res) => {
  const tree = await categoryService.getTree();
  res.status(200).json(new ApiResponse(200, tree, "Category tree fetched successfully"));
});

export const getCategoryById = asyncHandler(async (req, res) => {
  const category = await categoryService.findById(req.params.id);
  res.status(200).json(new ApiResponse(200, category, "Category fetched successfully"));
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.create(req.body, req.user.staffId);
  res.status(201).json(new ApiResponse(201, category, "Category created successfully"));
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.update(req.params.id, req.body, req.user.staffId);
  res.status(200).json(new ApiResponse(200, category, "Category updated successfully"));
});

export const deactivateCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.deactivate(req.params.id, req.user.staffId);
  res.status(200).json(new ApiResponse(200, category, "Category deactivated successfully"));
});