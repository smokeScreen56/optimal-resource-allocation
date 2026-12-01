import { Student } from '../models/Student.js';
import { Professor } from '../models/Professor.js';
import { AppError } from '../utils/AppError.js';
import {
  buildBipartiteGraph,
  buildFlowNetwork,
  validateDatasetStructure
} from '../algorithms/graphBuilder.js';

export async function loadValidatedDataset() {
  const [students, professors] = await Promise.all([
    Student.find().sort({ studentId: 1 }).lean(),
    Professor.find().sort({ professorId: 1 }).lean()
  ]);

  if (students.length === 0) {
    throw new AppError('At least one student is required before running allocation', 400);
  }
  if (professors.length === 0) {
    throw new AppError('At least one professor is required before running allocation', 400);
  }

  const validation = validateDatasetStructure(students, professors);
  if (!validation.valid) {
    throw new AppError('Input data validation failed', 400, validation.errors);
  }

  const hasAnyPreference = students.some(
    (s) => (s.preferences?.length || 0) > 0 || (s.eligibleProfessors?.length || 0) > 0
  );
  if (!hasAnyPreference) {
    throw new AppError(
      'No student has any eligible or preferred professors configured',
      400
    );
  }

  return { students, professors };
}

export async function prepareGraphForAlgorithm(algorithm) {
  const { students, professors } = await loadValidatedDataset();

  if (algorithm === 'kuhn') {
    return {
      students,
      professors,
      graphData: buildBipartiteGraph(students, professors)
    };
  }

  return {
    students,
    professors,
    graphData: buildFlowNetwork(students, professors, {
      includeCosts: algorithm === 'min-cost-max-flow'
    })
  };
}

