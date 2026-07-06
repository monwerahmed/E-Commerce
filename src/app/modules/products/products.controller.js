import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import productService from "./products.service.js";

export const listProducts = asyncHandler(async (req, res) => {
  console.log(req.query);
  const result = await productService.list(req.query);
  res.status(200).json(new ApiResponse(200, result, "Products fetched successfully"));
});

export const getProductById = asyncHandler(async (req, res) => {
  const product = await productService.getById(req.params.id);
  res.status(200).json(new ApiResponse(200, product, "Product fetched successfully"));
});

export const getProductBySlug = asyncHandler(async (req, res) => {
  const product = await productService.getBySlug(req.params.slug);
  res.status(200).json(new ApiResponse(200, product, "Product fetched successfully"));
});

export const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.create(req.body, req.user.staffId);
  res.status(201).json(new ApiResponse(201, product, "Product created successfully"));
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.update(req.params.id, req.body, req.user.staffId);
  res.status(200).json(new ApiResponse(200, product, "Product updated successfully"));
});

export const deactivateProduct = asyncHandler(async (req, res) => {
  const product = await productService.deactivate(req.params.id, req.user.staffId);
  res.status(200).json(new ApiResponse(200, product, "Product deactivated successfully"));
});

export const addVariant = asyncHandler(async (req, res) => {
  const variant = await productService.addVariant(req.params.id, req.body, req.user.staffId);
  res.status(201).json(new ApiResponse(201, variant, "Variant added successfully"));
});

export const updateVariant = asyncHandler(async (req, res) => {
  const variant = await productService.updateVariant(
    req.params.id,
    req.params.variantId,
    req.body,
    req.user.staffId
  );
  res.status(200).json(new ApiResponse(200, variant, "Variant updated successfully"));
});

export const deactivateVariant = asyncHandler(async (req, res) => {
  const variant = await productService.deactivateVariant(
    req.params.id,
    req.params.variantId,
    req.user.staffId
  );
  res.status(200).json(new ApiResponse(200, variant, "Variant deactivated successfully"));
});