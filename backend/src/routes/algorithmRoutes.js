import { Router } from 'express';
import * as algorithmController from '../controllers/algorithmController.js';

const router = Router();

router.post('/kuhn', algorithmController.runKuhn);
router.post('/ford-fulkerson', algorithmController.runFordFulkerson);
router.post('/min-cost-max-flow', algorithmController.runMinCostMaxFlow);

export default router;
