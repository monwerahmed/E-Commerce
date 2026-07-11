import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import { toRequester } from "../../utils/requester.js";
import orderService from "./orders.service.js";

export const createOrder = asyncHandler(async (req, res) => {
  const order = await orderService.createOrder(req.user.sub, req.body);
  res.status(201).json(new ApiResponse(201, order, "Order placed successfully"));
});

export const listOrders = asyncHandler(async (req, res) => {
  const result = await orderService.list(req.query, toRequester(req.user));
  res.status(200).json(new ApiResponse(200, result, "Orders fetched successfully"));
});

export const getOrderById = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderById(req.params.id, toRequester(req.user));
  res.status(200).json(new ApiResponse(200, order, "Order fetched successfully"));
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await orderService.updateStatusAsStaff(req.params.id, req.body, req.user.staffId);
  res.status(200).json(new ApiResponse(200, order, "Order status updated successfully"));
});

export const cancelOwnOrder = asyncHandler(async (req, res) => {
  const order = await orderService.cancelAsCustomer(req.params.id, toRequester(req.user), req.body);
  res.status(200).json(new ApiResponse(200, order, "Order cancelled successfully"));
});