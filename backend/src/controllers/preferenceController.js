import { asyncHandler } from '../utils/asyncHandler.js';
import * as preferenceService from '../services/preferenceService.js';

export const getPreferences = asyncHandler(async (_req, res) => {
  const preferences = await preferenceService.listPreferences();
  res.json({ success: true, data: preferences });
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const updated = await preferenceService.updateStudentPreferences(req.params.studentId, req.body);
  res.json({ success: true, data: updated });
});

