import { asyncHandler } from '../utils/asyncHandler.js';
import * as studentService from '../services/studentService.js';

export const getStudents = asyncHandler(async (_req, res) => {
  const students = await studentService.listStudents();
  res.json({ success: true, data: students });
});

export const createStudent = asyncHandler(async (req, res) => {
  const student = await studentService.createStudent(req.body);
  res.status(201).json({ success: true, data: student });
});

export const updateStudent = asyncHandler(async (req, res) => {
  const student = await studentService.updateStudent(req.params.id, req.body);
  res.json({ success: true, data: student });
});

export const deleteStudent = asyncHandler(async (req, res) => {
  const result = await studentService.deleteStudent(req.params.id);
  res.json({ success: true, data: result });
});

