import { Allocation } from '../models/Allocation.js';
import { Student } from '../models/Student.js';
import { Professor } from '../models/Professor.js';
import { AppError } from '../utils/AppError.js';
import { loadValidatedDataset } from './graphService.js';
import { runKuhnAlgorithm } from '../algorithms/kuhnAlgorithm.js';
import { runFordFulkerson } from '../algorithms/fordFulkerson.js';
import { runMinCostMaxFlow } from '../algorithms/minCostMaxFlow.js';

export async function executeAlgorithmAndSave(algorithm) {
  const { students, professors } = await loadValidatedDataset();

  let result;
  if (algorithm === 'kuhn') {
    result = runKuhnAlgorithm(students, professors);
  } else if (algorithm === 'ford-fulkerson') {
    result = runFordFulkerson(students, professors);
  } else if (algorithm === 'min-cost-max-flow') {
    result = runMinCostMaxFlow(students, professors);
  } else {
    throw new AppError(`Unsupported or unimplemented algorithm: ${algorithm}`, 400);
  }

  const saved = await Allocation.create(result);
  return saved.toObject();
}

export async function listAllocations() {
  return Allocation.find()
    .select('-steps -graph -residualGraph')
    .sort({ createdAt: -1 })
    .lean();
}

export async function getAllocationById(id) {
  if (!id.match(/^[0-9a-fA-F]{24}$/)) {
    throw new AppError('Invalid allocation ID format', 400);
  }
  const allocation = await Allocation.findById(id).lean();
  if (!allocation) {
    throw new AppError(`Allocation "${id}" not found`, 404);
  }
  return allocation;
}

export async function getAnalyticsSummary() {
  const [students, professors, allocations] = await Promise.all([
    Student.find().lean(),
    Professor.find().lean(),
    Allocation.find().select('-steps -graph -residualGraph').sort({ createdAt: -1 }).lean()
  ]);

  const totalStudents = students.length;
  const totalProfessors = professors.length;
  const totalCapacity = professors.reduce((sum, p) => sum + p.capacity, 0);

  const latestRun = allocations[0] || null;
  const latestByAlgorithm = {};
  for (const alloc of allocations) {
    if (!latestByAlgorithm[alloc.algorithm]) {
      latestByAlgorithm[alloc.algorithm] = alloc;
    }
  }

  return {
    overview: {
      totalStudents,
      totalProfessors,
      totalCapacity,
      allocatedStudents: latestRun ? latestRun.allocatedCount : 0,
      unallocatedStudents: latestRun ? latestRun.unallocatedCount : totalStudents,
      allocationPercentage: latestRun ? latestRun.allocationPercentage : 0,
      latestAlgorithm: latestRun ? latestRun.algorithmLabel : null
    },
    recentAllocations: allocations.slice(0, 10),
    comparison: ['kuhn', 'ford-fulkerson', 'min-cost-max-flow']
      .map((key) => {
        const run = latestByAlgorithm[key];
        return run
          ? {
              algorithm: run.algorithm,
              algorithmLabel: run.algorithmLabel,
              allocatedCount: run.allocatedCount,
              unallocatedCount: run.unallocatedCount,
              totalFlow: run.totalFlow,
              totalCost: run.totalCost,
              executionTime: run.executionTime,
              allocationPercentage: run.allocationPercentage,
              createdAt: run.createdAt
            }
          : null;
      })
      .filter(Boolean)
  };
}
