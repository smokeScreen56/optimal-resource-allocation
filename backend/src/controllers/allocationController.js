import { asyncHandler } from '../utils/asyncHandler.js';
import * as allocationService from '../services/allocationService.js';

export const getAllocations = asyncHandler(async (_req, res) => {
  const data = await allocationService.listAllocations();
  res.json({ success: true, data });
});

export const getAllocationById = asyncHandler(async (req, res) => {
  const data = await allocationService.getAllocationById(req.params.id);
  res.json({ success: true, data });
});

export const getAnalytics = asyncHandler(async (_req, res) => {
  const data = await allocationService.getAnalyticsSummary();
  res.json({ success: true, data });
});

