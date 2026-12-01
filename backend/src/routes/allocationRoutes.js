import { Router } from 'express';
import * as allocationController from '../controllers/allocationController.js';

const router = Router();

router.get('/allocations', allocationController.getAllocations);
router.get('/allocations/:id', allocationController.getAllocationById);
router.get('/analytics', allocationController.getAnalytics);

export default router;

