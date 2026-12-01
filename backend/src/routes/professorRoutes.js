import { Router } from 'express';
import * as professorController from '../controllers/professorController.js';

const router = Router();

router.get('/', professorController.getProfessors);
router.post('/', professorController.createProfessor);
router.put('/:id', professorController.updateProfessor);
router.delete('/:id', professorController.deleteProfessor);

export default router;

