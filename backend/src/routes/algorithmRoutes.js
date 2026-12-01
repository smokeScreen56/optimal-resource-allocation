import { Router } from 'express';
import * as algorithmController from '../controllers/algorithmController.js';

const router = Router();

router.post('/kuhn', algorithmController.runKuhn);

export default router;
