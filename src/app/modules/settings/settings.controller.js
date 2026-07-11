import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/ApiResponse.js";
import settingsService from "./settings.service.js";

export const listSettings = asyncHandler(async (_req, res) => {
  const settings = await settingsService.list();
  res.status(200).json(new ApiResponse(200, settings, "Settings fetched successfully"));
});

export const getSettingByKey = asyncHandler(async (req, res) => {
  const setting = await settingsService.getByKey(req.params.key);
  res.status(200).json(new ApiResponse(200, setting, "Setting fetched successfully"));
});

export const upsertSetting = asyncHandler(async (req, res) => {
  const setting = await settingsService.upsert(req.params.key, req.body, req.user.staffId);
  res.status(200).json(new ApiResponse(200, setting, "Setting saved successfully"));
});

export const deleteSetting = asyncHandler(async (req, res) => {
  await settingsService.delete(req.params.key);
  res.status(200).json(new ApiResponse(200, null, "Setting deleted successfully"));
});