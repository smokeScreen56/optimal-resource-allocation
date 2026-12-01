import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { runFordFulkerson } from '../src/algorithms/fordFulkerson.js';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/db.js';
import { Student } from '../src/models/Student.js';
import { Professor } from '../src/models/Professor.js';
import { Allocation } from '../src/models/Allocation.js';

function assertValidFlowAllocation(result, professors) {
  const capMap = new Map(professors.map((p) => [p.professorId, p.capacity]));
  const profCounts = new Map(professors.map((p) => [p.professorId, 0]));
  const seenStudents = new Set();

  for (const a of result.assignments) {
    assert.ok(!seenStudents.has(a.studentId), `Student ${a.studentId} allocated more than once`);
    seenStudents.add(a.studentId);
    profCounts.set(a.professorId, (profCounts.get(a.professorId) || 0) + 1);
  }

  for (const [pid, count] of profCounts.entries()) {
    assert.ok(count <= capMap.get(pid), `Professor ${pid} exceeded capacity ${capMap.get(pid)}`);
  }

  assert.equal(result.totalFlow, result.assignments.length);
  assert.equal(result.allocatedCount, result.assignments.length);
  assert.equal(result.allocatedCount + result.unallocatedCount, result.totalStudents);
}

function bruteForceMaxCapacitatedFlow(students, professors) {
  let best = 0;
  const remaining = new Map(professors.map((p) => [p.professorId, p.capacity]));

  function backtrack(idx, allocated) {
    if (idx === students.length) {
      if (allocated > best) best = allocated;
      return;
    }
    backtrack(idx + 1, allocated);
    const eligible = new Set([
      ...(students[idx].preferences || []),
      ...(students[idx].eligibleProfessors || [])
    ]);
    for (const p of professors) {
      if (eligible.has(p.professorId) && remaining.get(p.professorId) > 0) {
        remaining.set(p.professorId, remaining.get(p.professorId) - 1);
        backtrack(idx + 1, allocated + 1);
        remaining.set(p.professorId, remaining.get(p.professorId) + 1);
      }
    }
  }

  backtrack(0, 0);
  return best;
}

test('Ford-Fulkerson handles empty inputs', () => {
  const res = runFordFulkerson([], []);
  assert.equal(res.totalFlow, 0);
  assert.equal(res.allocatedCount, 0);
  assert.deepEqual(res.assignments, []);
});

test('Ford-Fulkerson handles no possible allocation', () => {
  const profs = [{ professorId: 'P1', name: 'P1', capacity: 3 }];
  const studs = [{ studentId: 'S1', name: 'S1', eligibleProfessors: [], preferences: [] }];
  const res = runFordFulkerson(studs, profs);
  assert.equal(res.totalFlow, 0);
  assert.equal(res.unallocatedCount, 1);
  assertValidFlowAllocation(res, profs);
});

test('Ford-Fulkerson respects professor capacities > 1 and insufficient total capacity', () => {
  const profs = [
    { professorId: 'P1', name: 'Dr. A', capacity: 2 },
    { professorId: 'P2', name: 'Dr. B', capacity: 1 }
  ];
  const studs = [
    { studentId: 'S1', name: 'S1', eligibleProfessors: ['P1'], preferences: ['P1'] },
    { studentId: 'S2', name: 'S2', eligibleProfessors: ['P1'], preferences: ['P1'] },
    { studentId: 'S3', name: 'S3', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] },
    { studentId: 'S4', name: 'S4', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] }
  ];

  const res = runFordFulkerson(studs, profs);
  assert.equal(res.totalFlow, 3);
  assert.equal(res.unallocatedCount, 1);
  assertValidFlowAllocation(res, profs);
});

test('Ford-Fulkerson augments via reverse residual edges when reassignment is required', () => {
  const profs = [
    { professorId: 'P1', name: 'Dr. A', capacity: 1 },
    { professorId: 'P2', name: 'Dr. B', capacity: 1 }
  ];
  // S1 visits P1 first, saturating P1; S2 only connects to P1 and pushes flow back along P1->S1 reverse edge to S1->P2
  const studs = [
    { studentId: 'S1', name: 'S1', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] },
    { studentId: 'S2', name: 'S2', eligibleProfessors: ['P1'], preferences: ['P1'] }
  ];

  const res = runFordFulkerson(studs, profs);
  assert.equal(res.totalFlow, 2);
  assert.ok(res.augmentingPaths.some((p) => p.hasReverseEdge));
  assertValidFlowAllocation(res, profs);
});

test('Ford-Fulkerson matches brute-force max flow across complex capacitated network', () => {
  const profs = [
    { professorId: 'P1', name: 'Dr. 1', capacity: 2 },
    { professorId: 'P2', name: 'Dr. 2', capacity: 2 },
    { professorId: 'P3', name: 'Dr. 3', capacity: 1 }
  ];
  const studs = [
    { studentId: 'S1', name: 'S1', eligibleProfessors: ['P1'], preferences: ['P1'] },
    { studentId: 'S2', name: 'S2', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] },
    { studentId: 'S3', name: 'S3', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] },
    { studentId: 'S4', name: 'S4', eligibleProfessors: ['P2', 'P3'], preferences: ['P2', 'P3'] },
    { studentId: 'S5', name: 'S5', eligibleProfessors: ['P1', 'P3'], preferences: ['P1', 'P3'] },
    { studentId: 'S6', name: 'S6', eligibleProfessors: ['P3'], preferences: ['P3'] }
  ];

  const expectedMax = bruteForceMaxCapacitatedFlow(studs, profs);
  const res = runFordFulkerson(studs, profs);
  assert.equal(res.totalFlow, expectedMax);
  assertValidFlowAllocation(res, profs);
  assert.ok(res.residualGraph && Array.isArray(res.residualGraph.edges));
});

test('POST /api/algorithms/ford-fulkerson executes and persists residual & flow results', async () => {
  await connectDatabase('mongodb://127.0.0.1:27017/optimal_resource_allocation_test');
  await Promise.all([Student.deleteMany({}), Professor.deleteMany({}), Allocation.deleteMany({})]);

  await Professor.insertMany([
    { professorId: 'P1', name: 'Dr. 1', capacity: 2, department: 'CS' },
    { professorId: 'P2', name: 'Dr. 2', capacity: 1, department: 'AI' }
  ]);
  await Student.insertMany([
    { studentId: 'S1', name: 'A', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] },
    { studentId: 'S2', name: 'B', eligibleProfessors: ['P1'], preferences: ['P1'] },
    { studentId: 'S3', name: 'C', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] }
  ]);

  const app = createApp();
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/algorithms/ford-fulkerson`, {
      method: 'POST'
    });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.data.algorithm, 'ford-fulkerson');
    assert.equal(body.data.totalFlow, 3);
    assert.equal(body.data.assignments.length, 3);
  } finally {
    await Promise.all([Student.deleteMany({}), Professor.deleteMany({}), Allocation.deleteMany({})]);
    await mongoose.disconnect();
    await new Promise((resolve) => server.close(resolve));
  }
});

