import { asyncHandler } from '../utils/asyncHandler.js';
import * as allocationService from '../services/allocationService.js';

export const runKuhn = asyncHandler(async (_req, res) => {
  const result = await allocationService.executeAlgorithmAndSave('kuhn');
  res.status(201).json({ success: true, data: result });
});

export const runFordFulkerson = asyncHandler(async (_req, res) => {
  const result = await allocationService.executeAlgorithmAndSave('ford-fulkerson');
  res.status(201).json({ success: true, data: result });
});

export const runMinCostMaxFlow = asyncHandler(async (_req, res) => {
  const result = await allocationService.executeAlgorithmAndSave('min-cost-max-flow');
  res.status(201).json({ success: true, data: result });
});
