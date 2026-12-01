import { asyncHandler } from '../utils/asyncHandler.js';
import * as professorService from '../services/professorService.js';

export const getProfessors = asyncHandler(async (_req, res) => {
  const professors = await professorService.listProfessors();
  res.json({ success: true, data: professors });
});

export const createProfessor = asyncHandler(async (req, res) => {
  const professor = await professorService.createProfessor(req.body);
  res.status(201).json({ success: true, data: professor });
});

export const updateProfessor = asyncHandler(async (req, res) => {
  const professor = await professorService.updateProfessor(req.params.id, req.body);
  res.json({ success: true, data: professor });
});

export const deleteProfessor = asyncHandler(async (req, res) => {
  const result = await professorService.deleteProfessor(req.params.id);
  res.json({ success: true, data: result });
});

