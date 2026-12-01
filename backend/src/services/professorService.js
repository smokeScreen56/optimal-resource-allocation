import { Professor } from '../models/Professor.js';
import { Student } from '../models/Student.js';
import { Allocation } from '../models/Allocation.js';
import { AppError } from '../utils/AppError.js';

export async function listProfessors() {
  const professors = await Professor.find().sort({ createdAt: 1, professorId: 1 }).lean();
  const latestAllocation = await Allocation.findOne().sort({ createdAt: -1 }).lean();

  const summaryMap = new Map();
  if (latestAllocation?.professorSummary) {
    for (const item of latestAllocation.professorSummary) {
      summaryMap.set(item.professorId, item);
    }
  }

  return professors.map((prof) => {
    const summary = summaryMap.get(prof.professorId);
    const currentAllocatedCount = summary ? summary.allocatedCount : 0;
    const remainingCapacity = Math.max(0, prof.capacity - currentAllocatedCount);
    return {
      ...prof,
      currentAllocatedCount,
      remainingCapacity
    };
  });
}

export async function createProfessor(payload) {
  const { professorId, name, capacity, department } = payload;
  if (!professorId || !String(professorId).trim()) {
    throw new AppError('Professor ID is required', 400);
  }
  if (!name || !String(name).trim()) {
    throw new AppError('Professor name is required', 400);
  }
  if (!department || !String(department).trim()) {
    throw new AppError('Department is required', 400);
  }
  const parsedCapacity = Number(capacity);
  if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1) {
    throw new AppError('Capacity must be an integer greater than or equal to 1', 400);
  }

  const normalizedId = String(professorId).trim();
  const existing = await Professor.findOne({ professorId: normalizedId });
  if (existing) {
    throw new AppError(`Professor with ID "${normalizedId}" already exists`, 409);
  }

  const professor = await Professor.create({
    professorId: normalizedId,
    name: String(name).trim(),
    capacity: parsedCapacity,
    department: String(department).trim()
  });

  return {
    ...professor.toObject(),
    currentAllocatedCount: 0,
    remainingCapacity: professor.capacity
  };
}

export async function updateProfessor(id, payload) {
  const professor = await findProfessorByParam(id);
  const oldProfessorId = professor.professorId;

  const updates = {};
  if (payload.professorId !== undefined) {
    const nextId = String(payload.professorId).trim();
    if (!nextId) {
      throw new AppError('Professor ID cannot be empty', 400);
    }
    if (nextId !== oldProfessorId) {
      const duplicate = await Professor.findOne({ professorId: nextId });
      if (duplicate) {
        throw new AppError(`Professor with ID "${nextId}" already exists`, 409);
      }
      updates.professorId = nextId;
    }
  }
  if (payload.name !== undefined) {
    const nextName = String(payload.name).trim();
    if (!nextName) {
      throw new AppError('Professor name cannot be empty', 400);
    }
    updates.name = nextName;
  }
  if (payload.department !== undefined) {
    const nextDept = String(payload.department).trim();
    if (!nextDept) {
      throw new AppError('Department cannot be empty', 400);
    }
    updates.department = nextDept;
  }
  if (payload.capacity !== undefined) {
    const parsedCapacity = Number(payload.capacity);
    if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1) {
      throw new AppError('Capacity must be an integer greater than or equal to 1', 400);
    }
    updates.capacity = parsedCapacity;
  }

  const updated = await Professor.findByIdAndUpdate(professor._id, updates, {
    new: true,
    runValidators: true
  }).lean();

  if (updates.professorId && updates.professorId !== oldProfessorId) {
    await cascadeProfessorIdRename(oldProfessorId, updates.professorId, updated.name);
  } else if (updates.name || updates.department || updates.capacity) {
    await syncProfessorDetailsInAllocations(updated);
  }

  return updated;
}

export async function deleteProfessor(id) {
  const professor = await findProfessorByParam(id);
  const targetProfId = professor.professorId;

  await Professor.deleteOne({ _id: professor._id });

  await Student.updateMany(
    {
      $or: [{ eligibleProfessors: targetProfId }, { preferences: targetProfId }]
    },
    {
      $pull: {
        eligibleProfessors: targetProfId,
        preferences: targetProfId
      }
    }
  );

  await cleanupProfessorFromAllocations(targetProfId);
  return { deletedProfessorId: targetProfId };
}

async function findProfessorByParam(id) {
  const byProfId = await Professor.findOne({ professorId: id });
  if (byProfId) return byProfId;
  if (id.match(/^[0-9a-fA-F]{24}$/)) {
    const byMongoId = await Professor.findById(id);
    if (byMongoId) return byMongoId;
  }
  throw new AppError(`Professor "${id}" not found`, 404);
}

async function cascadeProfessorIdRename(oldId, newId, newName) {
  const students = await Student.find({
    $or: [{ eligibleProfessors: oldId }, { preferences: oldId }]
  });

  for (const student of students) {
    student.eligibleProfessors = student.eligibleProfessors.map((pid) => (pid === oldId ? newId : pid));
    student.preferences = student.preferences.map((pid) => (pid === oldId ? newId : pid));
    await student.save();
  }

  const allocations = await Allocation.find({
    $or: [{ 'assignments.professorId': oldId }, { 'professorSummary.professorId': oldId }]
  });

  for (const alloc of allocations) {
    alloc.assignments = alloc.assignments.map((a) =>
      a.professorId === oldId ? { ...a.toObject(), professorId: newId, professorName: newName } : a
    );
    alloc.professorSummary = alloc.professorSummary.map((p) =>
      p.professorId === oldId ? { ...p.toObject(), professorId: newId, professorName: newName } : p
    );
    await alloc.save();
  }
}

async function syncProfessorDetailsInAllocations(prof) {
  const allocations = await Allocation.find({
    $or: [
      { 'assignments.professorId': prof.professorId },
      { 'professorSummary.professorId': prof.professorId }
    ]
  });

  for (const alloc of allocations) {
    for (const a of alloc.assignments) {
      if (a.professorId === prof.professorId) {
        a.professorName = prof.name;
      }
    }
    for (const p of alloc.professorSummary) {
      if (p.professorId === prof.professorId) {
        p.professorName = prof.name;
        p.department = prof.department;
      }
    }
    await alloc.save();
  }
}

async function cleanupProfessorFromAllocations(professorId) {
  const allocations = await Allocation.find({
    $or: [
      { 'assignments.professorId': professorId },
      { 'professorSummary.professorId': professorId }
    ]
  });

  for (const alloc of allocations) {
    const removedAssignments = alloc.assignments.filter((a) => a.professorId === professorId);
    alloc.assignments = alloc.assignments.filter((a) => a.professorId !== professorId);

    const existingUnallocatedIds = new Set(alloc.unallocatedStudents.map((u) => u.studentId));
    for (const removed of removedAssignments) {
      if (!existingUnallocatedIds.has(removed.studentId)) {
        alloc.unallocatedStudents.push({
          studentId: removed.studentId,
          studentName: removed.studentName,
          reason: `Assigned professor ${professorId} was deleted`
        });
      }
    }

    const removedSummary = alloc.professorSummary.find((p) => p.professorId === professorId);
    alloc.professorSummary = alloc.professorSummary.filter((p) => p.professorId !== professorId);
    if (removedSummary) {
      alloc.totalProfessors = Math.max(0, alloc.professorSummary.length);
      alloc.totalCapacity = alloc.professorSummary.reduce((sum, p) => sum + p.capacity, 0);
    }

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

