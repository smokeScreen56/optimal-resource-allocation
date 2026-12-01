import { Student } from '../models/Student.js';
import { Professor } from '../models/Professor.js';
import { Allocation } from '../models/Allocation.js';
import { AppError } from '../utils/AppError.js';

export async function validateProfessorLists(eligibleProfessors, preferences) {
  const cleanEligible = Array.isArray(eligibleProfessors)
    ? eligibleProfessors.map((id) => String(id).trim()).filter(Boolean)
    : [];
  const cleanPrefs = Array.isArray(preferences)
    ? preferences.map((id) => String(id).trim()).filter(Boolean)
    : [];

  if (new Set(cleanEligible).size !== cleanEligible.length) {
    throw new AppError('Duplicate entries found in eligibleProfessors', 400);
  }
  if (new Set(cleanPrefs).size !== cleanPrefs.length) {
    throw new AppError('Duplicate entries found in preferences', 400);
  }

  const finalEligible =
    eligibleProfessors === undefined && cleanPrefs.length > 0 ? [...cleanPrefs] : cleanEligible;

  const allReferencedIds = [...new Set([...finalEligible, ...cleanPrefs])];
  if (allReferencedIds.length > 0) {
    const existingProfs = await Professor.find({ professorId: { $in: allReferencedIds } })
      .select('professorId')
      .lean();
    const existingSet = new Set(existingProfs.map((p) => p.professorId));
    const missing = allReferencedIds.filter((id) => !existingSet.has(id));
    if (missing.length > 0) {
      throw new AppError(`Invalid professor ID(s): ${missing.join(', ')}`, 400);
    }
  }

  const eligibleSet = new Set(finalEligible);
  const ineligiblePrefs = cleanPrefs.filter((id) => !eligibleSet.has(id));
  if (ineligiblePrefs.length > 0) {
    throw new AppError(
      `Preferences must belong to eligible professors. Ineligible: ${ineligiblePrefs.join(', ')}`,
      400
    );
  }

  return {
    eligibleProfessors: finalEligible,
    preferences: cleanPrefs
  };
}

export async function listStudents() {
  return Student.find().sort({ createdAt: 1, studentId: 1 }).lean();
}

export async function createStudent(payload) {
  const { studentId, name, eligibleProfessors, preferences } = payload;

  if (!studentId || !String(studentId).trim()) {
    throw new AppError('Student ID is required', 400);
  }
  if (!name || !String(name).trim()) {
    throw new AppError('Student name is required', 400);
  }

  const normalizedId = String(studentId).trim();
  const existing = await Student.findOne({ studentId: normalizedId });
  if (existing) {
    throw new AppError(`Student with ID "${normalizedId}" already exists`, 409);
  }

  const validatedLists = await validateProfessorLists(eligibleProfessors, preferences);

  const student = await Student.create({
    studentId: normalizedId,
    name: String(name).trim(),
    eligibleProfessors: validatedLists.eligibleProfessors,
    preferences: validatedLists.preferences
  });

  return student.toObject();
}

export async function updateStudent(id, payload) {
  const student = await findStudentByParam(id);
  const oldStudentId = student.studentId;
  const updates = {};

  if (payload.studentId !== undefined) {
    const nextId = String(payload.studentId).trim();
    if (!nextId) {
      throw new AppError('Student ID cannot be empty', 400);
    }
    if (nextId !== oldStudentId) {
      const duplicate = await Student.findOne({ studentId: nextId });
      if (duplicate) {
        throw new AppError(`Student with ID "${nextId}" already exists`, 409);
      }
      updates.studentId = nextId;
    }
  }

  if (payload.name !== undefined) {
    const nextName = String(payload.name).trim();
    if (!nextName) {
      throw new AppError('Student name cannot be empty', 400);
    }
    updates.name = nextName;
  }

  if (payload.eligibleProfessors !== undefined || payload.preferences !== undefined) {
    const nextEligible =
      payload.eligibleProfessors !== undefined
        ? payload.eligibleProfessors
        : student.eligibleProfessors;
    const nextPrefs =
      payload.preferences !== undefined
        ? payload.preferences
        : student.preferences.filter((pid) =>
            (Array.isArray(nextEligible) ? nextEligible : []).includes(pid)
          );

    const validatedLists = await validateProfessorLists(nextEligible, nextPrefs);
    updates.eligibleProfessors = validatedLists.eligibleProfessors;
    updates.preferences = validatedLists.preferences;
  }

  const updated = await Student.findByIdAndUpdate(student._id, updates, {
    new: true,
    runValidators: true
  }).lean();

  if (updates.studentId && updates.studentId !== oldStudentId) {
    await cascadeStudentRename(oldStudentId, updates.studentId, updated.name);
  }

  return updated;
}

export async function deleteStudent(id) {
  const student = await findStudentByParam(id);
  const targetStudentId = student.studentId;

  await Student.deleteOne({ _id: student._id });
  await cleanupStudentFromAllocations(targetStudentId);

  return { deletedStudentId: targetStudentId };
}

export async function findStudentByParam(id) {
  const byStudentId = await Student.findOne({ studentId: id });
  if (byStudentId) return byStudentId;
  if (id.match(/^[0-9a-fA-F]{24}$/)) {
    const byMongoId = await Student.findById(id);
    if (byMongoId) return byMongoId;
  }
  throw new AppError(`Student "${id}" not found`, 404);
}

async function cascadeStudentRename(oldId, newId, newName) {
  const allocations = await Allocation.find({
    $or: [
      { 'assignments.studentId': oldId },
      { 'unallocatedStudents.studentId': oldId },
      { 'professorSummary.assignedStudents': oldId }
    ]
  });

  for (const alloc of allocations) {
    for (const a of alloc.assignments) {
      if (a.studentId === oldId) {
        a.studentId = newId;
        a.studentName = newName;
      }
    }
    for (const u of alloc.unallocatedStudents) {
      if (u.studentId === oldId) {
        u.studentId = newId;
        u.studentName = newName;
      }
    }
    for (const p of alloc.professorSummary) {
      p.assignedStudents = p.assignedStudents.map((sid) => (sid === oldId ? newId : sid));
    }
    await alloc.save();
  }
}

async function cleanupStudentFromAllocations(studentId) {
  const allocations = await Allocation.find({
    $or: [
      { 'assignments.studentId': studentId },
      { 'unallocatedStudents.studentId': studentId },
      { 'professorSummary.assignedStudents': studentId }
    ]
  });

  for (const alloc of allocations) {
    alloc.assignments = alloc.assignments.filter((a) => a.studentId !== studentId);
    alloc.unallocatedStudents = alloc.unallocatedStudents.filter((u) => u.studentId !== studentId);
    for (const p of alloc.professorSummary) {
      p.assignedStudents = p.assignedStudents.filter((sid) => sid !== studentId);
      p.allocatedCount = p.assignedStudents.length;
      p.remainingCapacity = Math.max(0, p.capacity - p.allocatedCount);
    }

    alloc.totalStudents = alloc.assignments.length + alloc.unallocatedStudents.length;
    alloc.allocatedCount = alloc.assignments.length;
    alloc.unallocatedCount = alloc.unallocatedStudents.length;
    alloc.totalFlow = alloc.assignments.length;
    alloc.totalCost = alloc.assignments.reduce((sum, a) => sum + (a.cost || 0), 0);
    alloc.allocationPercentage =
      alloc.totalStudents > 0
        ? Number(((alloc.allocatedCount / alloc.totalStudents) * 100).toFixed(2))
        : 0;

    await alloc.save();
  }
}

