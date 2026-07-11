import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import { toRequester } from "../../utils/requester.js";
import paymentService from "./payments.service.js";

export const createPayment = asyncHandler(async (req, res) => {
  const payment = await paymentService.create(req.body, toRequester(req.user));
  res.status(201).json(new ApiResponse(201, payment, "Payment processed successfully"));
});

export const listPayments = asyncHandler(async (req, res) => {
  const result = await paymentService.list(req.query, toRequester(req.user));
  res.status(200).json(new ApiResponse(200, result, "Payments fetched successfully"));
});

export const getPaymentById = asyncHandler(async (req, res) => {
  const payment = await paymentService.getById(req.params.id, toRequester(req.user));
  res.status(200).json(new ApiResponse(200, payment, "Payment fetched successfully"));
});

export const refundPayment = asyncHandler(async (req, res) => {
  const payment = await paymentService.refund(req.params.id, req.user.staffId);
  res.status(200).json(new ApiResponse(200, payment, "Payment refunded successfully"));
});