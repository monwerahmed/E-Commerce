import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import deliveryService from "./delivery.service.js";

export const createDelivery = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.create(req.body, req.user.staffId);
  res.status(201).json(new ApiResponse(201, delivery, "Delivery created successfully"));
});

export const listDeliveries = asyncHandler(async (req, res) => {
  const result = await deliveryService.list(req.query);
  res.status(200).json(new ApiResponse(200, result, "Deliveries fetched successfully"));
});

export const getDeliveryById = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.getById(req.params.id);
  res.status(200).json(new ApiResponse(200, delivery, "Delivery fetched successfully"));
});

export const updateDelivery = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.update(req.params.id, req.body, req.user.staffId);
  res.status(200).json(new ApiResponse(200, delivery, "Delivery updated successfully"));
});