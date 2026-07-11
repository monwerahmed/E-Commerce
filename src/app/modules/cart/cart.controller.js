import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import cartService from "./cart.service.js";

export const getCart = asyncHandler(async (req, res) => {
  const cart = await cartService.getCart(req.user.customerId);
  res.status(200).json(new ApiResponse(200, cart, "Cart fetched successfully"));
});

export const addItem = asyncHandler(async (req, res) => {
  const cart = await cartService.addItem(req.user.customerId, req.body);
  res.status(201).json(new ApiResponse(201, cart, "Item added to cart"));
});

export const updateItem = asyncHandler(async (req, res) => {
  const cart = await cartService.updateItemQuantity(req.user.customerId, req.params.itemId, req.body.quantity);
  res.status(200).json(new ApiResponse(200, cart, "Cart item updated"));
});

export const removeItem = asyncHandler(async (req, res) => {
  const cart = await cartService.removeItem(req.user.customerId, req.params.itemId);
  res.status(200).json(new ApiResponse(200, cart, "Item removed from cart"));
});

export const clearCart = asyncHandler(async (req, res) => {
  const cart = await cartService.clearCart(req.user.customerId);
  res.status(200).json(new ApiResponse(200, cart, "Cart cleared"));
});

export const checkout = asyncHandler(async (req, res) => {
  const order = await cartService.checkout(req.user.customerId, req.body);
  res.status(201).json(new ApiResponse(201, order, "Order placed successfully"));
});