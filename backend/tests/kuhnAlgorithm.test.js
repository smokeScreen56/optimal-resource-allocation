import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { runKuhnAlgorithm } from '../src/algorithms/kuhnAlgorithm.js';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/db.js';
import { Student } from '../src/models/Student.js';
import { Professor } from '../src/models/Professor.js';
import { Allocation } from '../src/models/Allocation.js';

function assertValidOneToOneMatching(result) {
  const seenStudents = new Set();
  const seenProfessors = new Set();

  for (const a of result.assignments) {
    assert.ok(!seenStudents.has(a.studentId), `Student ${a.studentId} assigned twice`);
    assert.ok(!seenProfessors.has(a.professorId), `Professor ${a.professorId} assigned twice`);
    seenStudents.add(a.studentId);
    seenProfessors.add(a.professorId);
  }
  assert.equal(result.totalFlow, result.assignments.length);
  assert.equal(result.allocatedCount + result.unallocatedCount, result.totalStudents);
}

// Brute-force maximum bipartite matching for small graphs (n <= 6)
function bruteForceMaxMatching(students, professors) {
  let best = 0;
  const usedProf = new Set();

  function backtrack(idx, count) {
    if (idx === students.length) {
      if (count > best) best = count;
      return;
    }
    // Option 1: leave student unmatched
    backtrack(idx + 1, count);
    // Option 2: match to an eligible professor
    const prefs = new Set([
      ...(students[idx].preferences || []),
      ...(students[idx].eligibleProfessors || [])
    ]);
    for (const p of professors) {
      if (prefs.has(p.professorId) && !usedProf.has(p.professorId)) {
        usedProf.add(p.professorId);
        backtrack(idx + 1, count + 1);
        usedProf.delete(p.professorId);
      }
    }
  }

  backtrack(0, 0);
  return best;
}

test('Kuhn handles empty inputs cleanly', () => {
  const res = runKuhnAlgorithm([], []);
  assert.equal(res.totalFlow, 0);
  assert.equal(res.allocatedCount, 0);
  assert.equal(res.unallocatedCount, 0);
  assert.deepEqual(res.assignments, []);
});

test('Kuhn handles no possible allocation', () => {
  const profs = [{ professorId: 'P1', name: 'Prof 1', capacity: 2 }];
  const studs = [
    { studentId: 'S1', name: 'Stud 1', eligibleProfessors: [], preferences: [] },
    { studentId: 'S2', name: 'Stud 2', eligibleProfessors: [], preferences: [] }
  ];
  const res = runKuhnAlgorithm(studs, profs);
  assert.equal(res.totalFlow, 0);
  assert.equal(res.unallocatedCount, 2);
  assertValidOneToOneMatching(res);
});

test('Kuhn handles augmenting path reassignment properly', () => {
  const profs = [
    { professorId: 'P1', name: 'Prof 1', capacity: 1 },
    { professorId: 'P2', name: 'Prof 2', capacity: 1 }
  ];
  // S1 prefers P1 first, P2 second; S2 only has P1 -> S1 must be reassigned to P2
  const studs = [
    { studentId: 'S1', name: 'Stud 1', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] },
    { studentId: 'S2', name: 'Stud 2', eligibleProfessors: ['P1'], preferences: ['P1'] }
  ];
  const res = runKuhnAlgorithm(studs, profs);
  assert.equal(res.totalFlow, 2);
  assertValidOneToOneMatching(res);
  const s1Match = res.assignments.find((a) => a.studentId === 'S1');
  const s2Match = res.assignments.find((a) => a.studentId === 'S2');
  assert.equal(s1Match.professorId, 'P2');
  assert.equal(s2Match.professorId, 'P1');
});

test('Kuhn enforces 1-to-1 matching when all students share the same single preference', () => {
  const profs = [{ professorId: 'P1', name: 'Prof 1', capacity: 5 }];
  const studs = [
    { studentId: 'S1', name: 'Stud 1', eligibleProfessors: ['P1'], preferences: ['P1'] },
    { studentId: 'S2', name: 'Stud 2', eligibleProfessors: ['P1'], preferences: ['P1'] },
    { studentId: 'S3', name: 'Stud 3', eligibleProfessors: ['P1'], preferences: ['P1'] }
  ];
  const res = runKuhnAlgorithm(studs, profs);
  assert.equal(res.totalFlow, 1);
  assert.equal(res.unallocatedCount, 2);
  assertValidOneToOneMatching(res);
});

test('Kuhn matches brute-force maximum bipartite matching across varied graphs', () => {
  const profs = [
    { professorId: 'P1', name: 'P1', capacity: 3 },
    { professorId: 'P2', name: 'P2', capacity: 2 },
    { professorId: 'P3', name: 'P3', capacity: 1 },
    { professorId: 'P4', name: 'P4', capacity: 2 }
  ];
  const studs = [
    { studentId: 'S1', name: 'S1', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] },
    { studentId: 'S2', name: 'S2', eligibleProfessors: ['P1'], preferences: ['P1'] },
    { studentId: 'S3', name: 'S3', eligibleProfessors: ['P2', 'P3'], preferences: ['P2', 'P3'] },
    { studentId: 'S4', name: 'S4', eligibleProfessors: ['P3', 'P4'], preferences: ['P3', 'P4'] },
    { studentId: 'S5', name: 'S5', eligibleProfessors: ['P1', 'P4'], preferences: ['P1', 'P4'] }
  ];

  const expectedMax = bruteForceMaxMatching(studs, profs);
  const res = runKuhnAlgorithm(studs, profs);
  assert.equal(res.totalFlow, expectedMax);
  assertValidOneToOneMatching(res);
  assert.ok(res.steps.length === 5);
});

test('POST /api/algorithms/kuhn executes and saves matching in MongoDB', async () => {
  await connectDatabase('mongodb://127.0.0.1:27017/optimal_resource_allocation_test');
  await Promise.all([Student.deleteMany({}), Professor.deleteMany({}), Allocation.deleteMany({})]);

  await Professor.insertMany([
    { professorId: 'P1', name: 'Dr. 1', capacity: 2, department: 'CS' },
    { professorId: 'P2', name: 'Dr. 2', capacity: 2, department: 'AI' }
  ]);
  await Student.insertMany([
    { studentId: 'S1', name: 'Alice', eligibleProfessors: ['P1', 'P2'], preferences: ['P1', 'P2'] },
    { studentId: 'S2', name: 'Bob', eligibleProfessors: ['P1'], preferences: ['P1'] }
  ]);

  const app = createApp();
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/algorithms/kuhn`, { method: 'POST' });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.success, true);
    assert.equal(body.data.algorithm, 'kuhn');
    assert.equal(body.data.totalFlow, 2);
    assert.equal(body.data.assignments.length, 2);
  } finally {
    await Promise.all([Student.deleteMany({}), Professor.deleteMany({}), Allocation.deleteMany({})]);
    await mongoose.disconnect();
    await new Promise((resolve) => server.close(resolve));
  }
});

