import { Router } from 'express';
import * as preferenceController from '../controllers/preferenceController.js';

const router = Router();

router.get('/', preferenceController.getPreferences);
router.put('/:studentId', preferenceController.updatePreferences);

export default router;

