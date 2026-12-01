import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/db.js';
import { Student } from '../src/models/Student.js';
import { Professor } from '../src/models/Professor.js';
import { Allocation } from '../src/models/Allocation.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/optimal_resource_allocation_test';

test('End-to-end 50-student / 10-professor scale test across all three algorithms and analytics', async () => {
  await connectDatabase(TEST_DB_URI);
  await Promise.all([Student.deleteMany({}), Professor.deleteMany({}), Allocation.deleteMany({})]);

  const app = createApp();
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // 1. Seed 50 students & 10 professors
    const seedRes = await fetch(`${baseUrl}/seed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preset: 'full' })
    });
    assert.equal(seedRes.status, 200);
    const seedData = (await seedRes.json()).data;
    assert.equal(seedData.studentsCreated, 50);
    assert.equal(seedData.professorsCreated, 10);

    // 2. Run Kuhn's Algorithm (1-to-1)
    const kuhnRes = await fetch(`${baseUrl}/algorithms/kuhn`, { method: 'POST' });
    assert.equal(kuhnRes.status, 201);
    const kuhn = (await kuhnRes.json()).data;
    assert.ok(kuhn.totalFlow <= 10);
    assert.equal(kuhn.allocatedCount + kuhn.unallocatedCount, 50);

    // 3. Run Ford-Fulkerson
    const ffRes = await fetch(`${baseUrl}/algorithms/ford-fulkerson`, { method: 'POST' });
    assert.equal(ffRes.status, 201);
    const ff = (await ffRes.json()).data;
    assert.equal(ff.totalFlow, 50);
    assert.equal(ff.allocatedCount, 50);

    // 4. Run Min-Cost Max-Flow
    const mcmfRes = await fetch(`${baseUrl}/algorithms/min-cost-max-flow`, { method: 'POST' });
    assert.equal(mcmfRes.status, 201);
    const mcmf = (await mcmfRes.json()).data;
    assert.equal(mcmf.totalFlow, ff.totalFlow);
    assert.ok(mcmf.totalCost <= ff.totalCost);

    // Verify no professor exceeded capacity and no student was allocated twice
    const seenStudents = new Set();
    for (const a of mcmf.assignments) {
      assert.ok(!seenStudents.has(a.studentId));
      seenStudents.add(a.studentId);
    }
    for (const p of mcmf.professorSummary) {
      assert.ok(p.allocatedCount <= p.capacity);
    }

    // 5. Verify analytics endpoint & single allocation lookup
    const analyticsRes = await fetch(`${baseUrl}/analytics`);
    assert.equal(analyticsRes.status, 200);
    const analytics = (await analyticsRes.json()).data;
    assert.equal(analytics.overview.totalStudents, 50);
    assert.equal(analytics.overview.totalProfessors, 10);
    assert.equal(analytics.comparison.length, 3);

    const detailRes = await fetch(`${baseUrl}/allocations/${mcmf._id}`);
    assert.equal(detailRes.status, 200);
    const detail = (await detailRes.json()).data;
    assert.ok(Array.isArray(detail.steps) && detail.steps.length > 0);
    assert.ok(detail.graph && Array.isArray(detail.graph.nodes));
  } finally {
    await Promise.all([Student.deleteMany({}), Professor.deleteMany({}), Allocation.deleteMany({})]);
    await mongoose.disconnect();
    await new Promise((resolve) => server.close(resolve));
  }
});

