import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBipartiteGraph,
  buildFlowNetwork,
  validateDatasetStructure
} from '../src/algorithms/graphBuilder.js';

const sampleProfs = [
  { professorId: 'P01', name: 'Dr. A', capacity: 2, department: 'CS' },
  { professorId: 'P02', name: 'Dr. B', capacity: 3, department: 'AI' }
];

const sampleStudents = [
  {
    studentId: 'S01',
    name: 'Alice',
    eligibleProfessors: ['P01', 'P02'],
    preferences: ['P02', 'P01']
  },
  {
    studentId: 'S02',
    name: 'Bob',
    eligibleProfessors: ['P01'],
    preferences: ['P01']
  }
];

test('validateDatasetStructure catches duplicate IDs, bad capacities, and invalid refs', () => {
  assert.equal(validateDatasetStructure([], []).valid, true);

  const badCap = validateDatasetStructure(sampleStudents, [
    { professorId: 'P01', name: 'Dr. A', capacity: 0 }
  ]);
  assert.equal(badCap.valid, false);

  const dupStud = validateDatasetStructure(
    [sampleStudents[0], sampleStudents[0]],
    sampleProfs
  );
  assert.equal(dupStud.valid, false);

  const unknownProf = validateDatasetStructure(
    [{ studentId: 'S01', name: 'A', eligibleProfessors: ['P99'], preferences: ['P99'] }],
    sampleProfs
  );
  assert.equal(unknownProf.valid, false);
});

test('buildBipartiteGraph constructs adjacency lists and visual edges properly', () => {
  const graph = buildBipartiteGraph(sampleStudents, sampleProfs);
  assert.equal(graph.students.length, 2);
  assert.equal(graph.professors.length, 2);
  assert.equal(graph.edges.length, 3);
  // S01 prefers P02 first (rank 1, cost 0), then P01 (rank 2, cost 1)
  assert.equal(graph.adj[0][0].professorId, 'P02');
  assert.equal(graph.adj[0][0].preferenceRank, 1);
  assert.equal(graph.adj[0][0].cost, 0);
  assert.equal(graph.adj[0][1].professorId, 'P01');
  assert.equal(graph.adj[0][1].cost, 1);
});

test('buildFlowNetwork constructs S -> Students -> Professors -> T with reverse residual edges', () => {
  const net = buildFlowNetwork(sampleStudents, sampleProfs, { includeCosts: true });
  assert.equal(net.sourceIndex, 0);
  assert.equal(net.sinkIndex, 5);
  assert.equal(net.totalVertices, 6);

  // Source has 2 forward edges to S01 and S02
  const sourceEdges = net.adj[net.sourceIndex].filter((e) => !e.isReverse);
  assert.equal(sourceEdges.length, 2);
  assert.ok(sourceEdges.every((e) => e.cap === 1 && e.cost === 0));

  // Student S01 has edge to P02 with cost 0 and reverse edge back with cap 0, cost 0
  // and edge to P01 with cost 1 and reverse edge back with cap 0, cost -1
  const s01ProfEdges = net.adj[1].filter((e) => !e.isReverse);
  assert.equal(s01ProfEdges.length, 2);
  assert.equal(s01ProfEdges[0].professorId, 'P02');
  assert.equal(s01ProfEdges[0].cost, 0);
  assert.equal(s01ProfEdges[1].professorId, 'P01');
  assert.equal(s01ProfEdges[1].cost, 1);

  const revEdgeToS01 = net.adj[s01ProfEdges[1].to][s01ProfEdges[1].rev];
  assert.equal(revEdgeToS01.isReverse, true);
  assert.equal(revEdgeToS01.cap, 0);
  assert.equal(revEdgeToS01.cost, -1);

  // Professor -> Sink edges match professor capacities
  const p01ToSink = net.adj[3].find((e) => !e.isReverse && e.to === net.sinkIndex);
  const p02ToSink = net.adj[4].find((e) => !e.isReverse && e.to === net.sinkIndex);
  assert.equal(p01ToSink.cap, 2);
  assert.equal(p02ToSink.cap, 3);
});

