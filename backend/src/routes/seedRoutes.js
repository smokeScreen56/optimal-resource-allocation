import { Router } from 'express';
import { seedDataset } from '../controllers/seedController.js';

const router = Router();
router.post('/', seedDataset);

export default router;

