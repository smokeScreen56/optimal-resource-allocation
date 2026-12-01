import { asyncHandler } from '../utils/asyncHandler.js';
import { seedSampleDataset } from '../services/seedService.js';

export const seedDataset = asyncHandler(async (req, res) => {
  const preset = req.body?.preset === 'full' ? 'full' : 'small';
  const result = await seedSampleDataset(preset);
  res.json({ success: true, data: result });
});

