import { Student } from '../models/Student.js';
import { Professor } from '../models/Professor.js';
import { findStudentByParam, validateProfessorLists } from './studentService.js';

export async function listPreferences() {
  const [students, professors] = await Promise.all([
    Student.find().sort({ studentId: 1 }).lean(),
    Professor.find().sort({ professorId: 1 }).lean()
  ]);

  const profMap = new Map(professors.map((p) => [p.professorId, p]));

  return students.map((student) => ({
    _id: student._id,
    studentId: student.studentId,
    name: student.name,
    eligibleProfessors: student.eligibleProfessors,
    preferences: student.preferences,
    rankedPreferences: student.preferences.map((pid, idx) => ({
      rank: idx + 1,
      cost: idx,
      professorId: pid,
      professorName: profMap.get(pid)?.name || pid,
      department: profMap.get(pid)?.department || ''
    }))
  }));
}

export async function updateStudentPreferences(studentIdParam, payload) {
  const student = await findStudentByParam(studentIdParam);

  const nextEligible =
    payload.eligibleProfessors !== undefined
      ? payload.eligibleProfessors
      : student.eligibleProfessors;

  const nextPreferences =
    payload.preferences !== undefined ? payload.preferences : student.preferences;

  const validated = await validateProfessorLists(nextEligible, nextPreferences);

  student.eligibleProfessors = validated.eligibleProfessors;
  student.preferences = validated.preferences;
  await student.save();

  return student.toObject();
}

