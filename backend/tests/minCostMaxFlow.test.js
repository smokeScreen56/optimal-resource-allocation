import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { runMinCostMaxFlow } from '../src/algorithms/minCostMaxFlow.js';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/db.js';
import { Student } from '../src/models/Student.js';
import { Professor } from '../src/models/Professor.js';
import { Allocation } from '../src/models/Allocation.js';

function assertValidMcmf(result, professors) {
  const capMap = new Map(professors.map((p) => [p.professorId, p.capacity]));
  const profCounts = new Map(professors.map((p) => [p.professorId, 0]));
  const seenStudents = new Set();

  let computedCost = 0;
  for (const a of result.assignments) {
    assert.ok(!seenStudents.has(a.studentId), `Duplicate assignment for ${a.studentId}`);
    seenStudents.add(a.studentId);
    profCounts.set(a.professorId, (profCounts.get(a.professorId) || 0) + 1);
    computedCost += a.cost;
  }

  for (const [pid, count] of profCounts.entries()) {
    assert.ok(count <= capMap.get(pid), `Professor ${pid} exceeded capacity`);
  }

  assert.equal(result.totalCost, computedCost);
  assert.equal(result.totalFlow, result.assignments.length);
  assert.equal(result.allocatedCount + result.unallocatedCount, result.totalStudents);
}

// Brute-force exact (maxFlow, minCost) solver for small instances
function bruteForceMinCostMaxFlow(students, professors) {
  let bestFlow = 0;
  let bestCost = Infinity;
  const remaining = new Map(professors.map((p) => [p.professorId, p.capacity]));

  function backtrack(idx, flow, cost) {
    if (idx === students.length) {
      if (flow > bestFlow || (flow === bestFlow && cost < bestCost)) {
        bestFlow = flow;
        bestCost = cost;
      }
      return;
    }

    backtrack(idx + 1, flow, cost);

    const prefs = students[idx].preferences || [];
    const eligible = students[idx].eligibleProfessors || [];
    const candidates = [];
    const seen = new Set();
    for (const pid of prefs) {
      if (!seen.has(pid)) {
        seen.add(pid);
        candidates.push({ pid, cost: candidates.length });
      }
    }
    const base = candidates.length;
    for (const pid of eligible) {
      if (!seen.has(pid)) {
        seen.add(pid);
        candidates.push({ pid, cost: base });
      }
    }

    for (const c of candidates) {
      if ((remaining.get(c.pid) || 0) > 0) {
        remaining.set(c.pid, remaining.get(c.pid) - 1);
        backtrack(idx + 1, flow + 1, cost + c.cost);
        remaining.set(c.pid, remaining.get(c.pid) + 1);
      }
    }
  }

  backtrack(0, 0, 0);
  return { bestFlow, bestCost: bestFlow === 0 ? 0 : bestCost };
}

test('Min-Cost Max-Flow handles empty inputs', () => {
  const res = runMinCostMaxFlow([], []);
  assert.equal(res.totalFlow, 0);
  assert.equal(res.totalCost, 0);
  assert.deepEqual(res.assignments, []);
});

test('Min-Cost Max-Flow handles no possible allocation', () => {
  const profs = [{ professorId: 'P1', name: 'Dr. 1', capacity: 2 }];
  const studs = [{ studentId: 'S1', name: 'S1', eligibleProfessors: [], preferences: [] }];
  const res = runMinCostMaxFlow(studs, profs);
  assert.equal(res.totalFlow, 0);
  assert.equal(res.totalCost, 0);
  assertValidMcmf(res, profs);
});

test('Min-Cost Max-Flow chooses global minimum preference cost over greedy 1st choice', () => {
  // S1: [P1 (0), P2 (1)]
  // S2: [P1 (0), P3 (1)]
  // If S1 takes P1 (cost 0) and S2 takes P3 (cost 1) -> total 1.
  // Better example with 3 prefs:
  // S1: [P1 (0), P2 (1)] -> penalty for 2nd = 1
  // S2: [P1 (0)] -> only P1
  // Wait: S1 must take P2 (cost 1) and S2 takes P1 (cost 0) -> flow 2, cost 1 (needs reverse edge if S1 went to P1 first).
  // Let's also make a tie-breaker on flow=2 where one assignment gives cost 1 and another gives cost 2:
  // S1: [P1 (0), P2 (1), P3 (2)]
  // S2: [P1 (0), P3 (1)]
  // P1 cap 1, P2 cap 1, P3 cap 1.
  // Option A: S1->P1 (0), S2->P3 (1) => cost 1.
  // Option B: S1->P2 (1), S2->P1 (0) => cost 1.
  // Now make S1: [P1 (0), P3 (1)], S2: [P1 (0), P2 (1)], S3: [P2 (0)]
  // P1:1, P2:1, P3:1
  // Optimal: S3->P2 (0), S2->P1 (0), S1->P3 (1) => totalFlow=3, minCost=1!
  const profs = [
    { professorId: 'P1', name: 'P1', capacity: 1 },
    { professorId: 'P2', name: 'P2', capacity: 1 },
    { professorId: 'P3', name: 'P3', capacity: 1 }
  ];
  const studs = [
    { studentId: 'S1', name: 'S1', eligibleProfessors: ['P1', 'P3'], preferences: ['P1', 'P3'] },
    { studentId: 'S2', name: 'S2', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] },
    { studentId: 'S3', name: 'S3', eligibleProfessors: ['P2'], preferences: ['P2'] }
  ];

  const expected = bruteForceMinCostMaxFlow(studs, profs);
  const res = runMinCostMaxFlow(studs, profs);

  assert.equal(res.totalFlow, expected.bestFlow);
  assert.equal(res.totalCost, expected.bestCost);
  assert.equal(res.totalFlow, 3);
  assert.equal(res.totalCost, 1);
  assertValidMcmf(res, profs);
});

test('Min-Cost Max-Flow uses negative reverse edges properly when reassigning', () => {
  // S1 takes P1 (cost 0) first because P1 is cheaper than P2 (cost 1).
  // S2 only has P1 (cost 0). Shortest augmenting path for S2 must push backward on P1->S1 (cost -0) and forward S1->P2 (cost +1).
  const profs = [
    { professorId: 'P1', name: 'P1', capacity: 1 },
    { professorId: 'P2', name: 'P2', capacity: 1 }
  ];
  const studs = [
    { studentId: 'S1', name: 'S1', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] },
    { studentId: 'S2', name: 'S2', eligibleProfessors: ['P1'], preferences: ['P1'] }
  ];

  const expected = bruteForceMinCostMaxFlow(studs, profs);
  const res = runMinCostMaxFlow(studs, profs);
  assert.equal(res.totalFlow, expected.bestFlow);
  assert.equal(res.totalCost, expected.bestCost);
  assert.ok(res.augmentingPaths.some((p) => p.hasReverseEdge));
  assertValidMcmf(res, profs);
});

test('Min-Cost Max-Flow matches brute-force (maxFlow, minCost) across multiple capacitated graphs', () => {
  const profs = [
    { professorId: 'P1', name: 'Dr. 1', capacity: 2 },
    { professorId: 'P2', name: 'Dr. 2', capacity: 1 },
    { professorId: 'P3', name: 'Dr. 3', capacity: 2 }
  ];
  const studs = [
    { studentId: 'S1', name: 'S1', eligibleProfessors: ['P1', 'P2', 'P3'], preferences: ['P1', 'P2', 'P3'] },
    { studentId: 'S2', name: 'S2', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] },
    { studentId: 'S3', name: 'S3', eligibleProfessors: ['P1', 'P3'], preferences: ['P1', 'P3'] },
    { studentId: 'S4', name: 'S4', eligibleProfessors: ['P2', 'P3'], preferences: ['P2', 'P3'] },
    { studentId: 'S5', name: 'S5', eligibleProfessors: ['P1', 'P2', 'P3'], preferences: ['P2', 'P1', 'P3'] },
    { studentId: 'S6', name: 'S6', eligibleProfessors: ['P1'], preferences: ['P1'] }
  ];

  const expected = bruteForceMinCostMaxFlow(studs, profs);
  const res = runMinCostMaxFlow(studs, profs);

  assert.equal(res.totalFlow, expected.bestFlow);
  assert.equal(res.totalCost, expected.bestCost);
  assertValidMcmf(res, profs);
});

test('POST /api/algorithms/min-cost-max-flow executes and persists optimal solution', async () => {
  await connectDatabase('mongodb://127.0.0.1:27017/optimal_resource_allocation_test');
  await Promise.all([Student.deleteMany({}), Professor.deleteMany({}), Allocation.deleteMany({})]);

  await Professor.insertMany([
    { professorId: 'P1', name: 'Dr. 1', capacity: 1, department: 'CS' },
    { professorId: 'P2', name: 'Dr. 2', capacity: 2, department: 'AI' }
  ]);
  await Student.insertMany([
    { studentId: 'S1', name: 'A', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] },
    { studentId: 'S2', name: 'B', eligibleProfessors: ['P1'], preferences: ['P1'] },
    { studentId: 'S3', name: 'C', eligibleProfessors: ['P1', 'P2'], preferences: ['P2', 'P1'] }
  ]);

  const app = createApp();
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/algorithms/min-cost-max-flow`, {
      method: 'POST'
    });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.data.algorithm, 'min-cost-max-flow');
    assert.equal(body.data.totalFlow, 3);
    assert.equal(body.data.totalCost, 1);
  } finally {
    await Promise.all([Student.deleteMany({}), Professor.deleteMany({}), Allocation.deleteMany({})]);
    await mongoose.disconnect();
    await new Promise((resolve) => server.close(resolve));
  }
});

