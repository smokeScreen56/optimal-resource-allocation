import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/db.js';
import { Student } from '../src/models/Student.js';
import { Professor } from '../src/models/Professor.js';
import { Allocation } from '../src/models/Allocation.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/optimal_resource_allocation_test';

let server;
let baseUrl;

test.before(async () => {
  await connectDatabase(TEST_DB_URI);
  await Promise.all([Student.deleteMany({}), Professor.deleteMany({}), Allocation.deleteMany({})]);

  const app = createApp();
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api`;
});

test.after(async () => {
  await Promise.all([Student.deleteMany({}), Professor.deleteMany({}), Allocation.deleteMany({})]);
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

async function request(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const body = await res.json();
  return { status: res.status, body };
}

test('Professor and Student CRUD + validation + cascade cleanup', async () => {
  // 1. Create professors
  const p1 = await request('/professors', {
    method: 'POST',
    body: JSON.stringify({ professorId: 'P01', name: 'Dr. Alice', capacity: 2, department: 'CS' })
  });
  assert.equal(p1.status, 201);
  assert.equal(p1.body.data.professorId, 'P01');

  const p2 = await request('/professors', {
    method: 'POST',
    body: JSON.stringify({ professorId: 'P02', name: 'Dr. Bob', capacity: 3, department: 'AI' })
  });
  assert.equal(p2.status, 201);

  // Duplicate professor ID rejected
  const dupProf = await request('/professors', {
    method: 'POST',
    body: JSON.stringify({ professorId: 'P01', name: 'Dup', capacity: 1, department: 'CS' })
  });
  assert.equal(dupProf.status, 409);

  // Invalid capacity rejected
  const badCap = await request('/professors', {
    method: 'POST',
    body: JSON.stringify({ professorId: 'P03', name: 'Zero', capacity: 0, department: 'CS' })
  });
  assert.equal(badCap.status, 400);

  // 2. Create student
  const s1 = await request('/students', {
    method: 'POST',
    body: JSON.stringify({
      studentId: 'S001',
      name: 'Student One',
      eligibleProfessors: ['P01', 'P02'],
      preferences: ['P01', 'P02']
    })
  });
  assert.equal(s1.status, 201);

  // Duplicate student ID rejected
  const dupStud = await request('/students', {
    method: 'POST',
    body: JSON.stringify({ studentId: 'S001', name: 'Dup Student' })
  });
  assert.equal(dupStud.status, 409);

  // Invalid preference rejected
  const badPref = await request('/preferences/S001', {
    method: 'PUT',
    body: JSON.stringify({
      eligibleProfessors: ['P01'],
      preferences: ['P01', 'P99']
    })
  });
  assert.equal(badPref.status, 400);

  // Duplicate preference rejected
  const dupPref = await request('/preferences/S001', {
    method: 'PUT',
    body: JSON.stringify({
      eligibleProfessors: ['P01', 'P02'],
      preferences: ['P01', 'P01']
    })
  });
  assert.equal(dupPref.status, 400);

  // Valid preference reorder
  const reordered = await request('/preferences/S001', {
    method: 'PUT',
    body: JSON.stringify({
      eligibleProfessors: ['P01', 'P02'],
      preferences: ['P02', 'P01']
    })
  });
  assert.equal(reordered.status, 200);
  assert.deepEqual(reordered.body.data.preferences, ['P02', 'P01']);

  // Create dummy allocation referencing P02 to test cascade cleanup
  await Allocation.create({
    algorithm: 'ford-fulkerson',
    algorithmLabel: 'Ford-Fulkerson',
    totalStudents: 1,
    totalProfessors: 2,
    totalCapacity: 5,
    allocatedCount: 1,
    unallocatedCount: 0,
    allocationPercentage: 100,
    totalFlow: 1,
    totalCost: 0,
    executionTime: 0.5,
    assignments: [
      {
        studentId: 'S001',
        studentName: 'Student One',
        professorId: 'P02',
        professorName: 'Dr. Bob',
        preferenceRank: 1,
        cost: 0
      }
    ],
    unallocatedStudents: [],
    professorSummary: [
      {
        professorId: 'P02',
        professorName: 'Dr. Bob',
        department: 'AI',
        capacity: 3,
        allocatedCount: 1,
        remainingCapacity: 2,
        assignedStudents: ['S001']
      }
    ]
  });

  // 3. Delete professor P02 -> cascades to student preferences & allocations
  const delP2 = await request('/professors/P02', { method: 'DELETE' });
  assert.equal(delP2.status, 200);

  const studentsAfter = await request('/students');
  assert.deepEqual(studentsAfter.body.data[0].eligibleProfessors, ['P01']);
  assert.deepEqual(studentsAfter.body.data[0].preferences, ['P01']);

  const allocsAfter = await request('/allocations');
  assert.equal(allocsAfter.body.data[0].assignments.length, 0);
  assert.equal(allocsAfter.body.data[0].unallocatedStudents.length, 1);
  assert.equal(allocsAfter.body.data[0].totalFlow, 0);

  // 4. Delete student S001
  const delS1 = await request('/students/S001', { method: 'DELETE' });
  assert.equal(delS1.status, 200);

  // 5. Seed endpoint works for full 50/10 preset
  const seeded = await request('/seed', {
    method: 'POST',
    body: JSON.stringify({ preset: 'full' })
  });
  assert.equal(seeded.status, 200);
  assert.equal(seeded.body.data.studentsCreated, 50);
  assert.equal(seeded.body.data.professorsCreated, 10);
});

