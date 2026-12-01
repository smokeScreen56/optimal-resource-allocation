/**
 * Ford-Fulkerson Algorithm for Maximum Flow-based Resource Allocation
 *
 * Network Construction:
 *   - Source -> Students: capacity 1
 *   - Students -> Eligible Professors: capacity 1
 *   - Professors -> Sink: capacity equal to professor.capacity (integer)
 *
 * Approach:
 *   Maintains a residual graph with forward and reverse residual edges.
 *   Repeatedly executes DFS from Source to Sink to find an augmenting path
 *   with positive residual capacity, computes the bottleneck capacity, and
 *   updates forward/reverse residual capacities until no augmenting path exists.
 *
 * Time Complexity:  O(E * F*), where F* <= |Students| is the max flow (so O(E * |S|)).
 * Space Complexity: O(V + E) for residual adjacency lists and DFS recursion stack.
 */

import { buildFlowNetwork } from './graphBuilder.js';
import {
  buildResidualGraphPayload,
  extractFlowAllocations,
  snapshotResidualState
} from './flowResultExtractor.js';

export function runFordFulkerson(students = [], professors = []) {
  const startNs = process.hrtime.bigint();
  const network = buildFlowNetwork(students, professors, { includeCosts: false });
  const { sourceIndex, sinkIndex, totalVertices, adj, nodeMeta, visualGraph } = network;

  let maxFlow = 0;
  const steps = [];
  const augmentingPaths = [];
  let iteration = 0;

  while (true) {
    const visited = new Array(totalVertices).fill(false);
    const dfsTraversal = [];
    const pathEdges = [];

    function dfs(u, currentBottleneck) {
      visited[u] = true;
      dfsTraversal.push(nodeMeta[u].id);

      if (u === sinkIndex) {
        return currentBottleneck;
      }

      for (const edge of adj[u]) {
        if (!visited[edge.to] && edge.cap > 0) {
          const nextBottleneck = Math.min(currentBottleneck, edge.cap);
          const pushed = dfs(edge.to, nextBottleneck);
          if (pushed > 0) {
            pathEdges.push(edge);
            return pushed;
          }
        }
      }
      return 0;
    }

    const bottleneck = dfs(sourceIndex, Infinity);
    if (bottleneck === 0 || !Number.isFinite(bottleneck)) {
      const finalSnapshot = snapshotResidualState(network);
      steps.push({
        stepNumber: iteration + 1,
        type: 'terminated',
        augmented: false,
        dfsTraversal,
        augmentingPathEdges: [],
        pathNodes: [],
        bottleneckCapacity: 0,
        totalFlowSoFar: maxFlow,
        matchedEdgeIds: finalSnapshot.activeMatchingEdges,
        residualState: finalSnapshot,
        description: `No further S -> T augmenting path exists in residual graph. Maximum flow converged at ${maxFlow}.`
      });
      break;
    }

    // pathEdges was pushed during unwind, reverse to get Source -> Sink order
    pathEdges.reverse();

    for (const edge of pathEdges) {
      edge.cap -= bottleneck;
      edge.flow += bottleneck;
      const revEdge = adj[edge.to][edge.rev];
      revEdge.cap += bottleneck;
      revEdge.flow -= bottleneck;
    }

    maxFlow += bottleneck;
    iteration += 1;

    const pathNodes = [nodeMeta[sourceIndex].id, ...pathEdges.map((e) => nodeMeta[e.to].id)];
    const augmentingPathEdgeIds = pathEdges.map((e) => e.id);
    const snapshot = snapshotResidualState(network);

    const pathRecord = {
      iteration,
      pathNodes,
      edges: augmentingPathEdgeIds,
      hasReverseEdge: pathEdges.some((e) => e.isReverse),
      bottleneck,
      totalFlow: maxFlow
    };
    augmentingPaths.push(pathRecord);

    steps.push({
      stepNumber: iteration,
      type: 'augmenting-path-found',
      augmented: true,
      dfsTraversal,
      pathNodes,
      augmentingPathEdges: augmentingPathEdgeIds,
      bottleneckCapacity: bottleneck,
      totalFlowSoFar: maxFlow,
      matchedEdgeIds: snapshot.activeMatchingEdges,
      residualState: snapshot,
      description: `DFS found augmenting path ${pathNodes.join(' -> ')} (bottleneck = ${bottleneck}, flow = ${maxFlow})`
    });
  }

  const { assignments, unallocatedStudents, professorSummary } = extractFlowAllocations(
    network,
    students,
    professors
  );

  // Compute preference-based cost for informational reporting even in unweighted Ford-Fulkerson
  const studentPrefMap = new Map(students.map((s) => [s.studentId, s.preferences || []]));
  let informationalCost = 0;
  for (const a of assignments) {
    const prefs = studentPrefMap.get(a.studentId) || [];
    const idx = prefs.indexOf(a.professorId);
    const cost = idx >= 0 ? idx : prefs.length;
    a.cost = cost;
    informationalCost += cost;
  }

  const endNs = process.hrtime.bigint();
  const executionTime = Number((Number(endNs - startNs) / 1e6).toFixed(4));
  const totalStudents = students.length;
  const allocatedCount = assignments.length;
  const allocationPercentage =
    totalStudents > 0 ? Number(((allocatedCount / totalStudents) * 100).toFixed(2)) : 0;

  return {
    algorithm: 'ford-fulkerson',
    algorithmLabel: 'Ford-Fulkerson Algorithm (Max Flow)',
    totalStudents,
    totalProfessors: professors.length,
    totalCapacity: professors.reduce((sum, p) => sum + p.capacity, 0),
    allocatedCount,
    unallocatedCount: unallocatedStudents.length,
    allocationPercentage,
    totalFlow: maxFlow,
    totalCost: informationalCost,
    executionTime,
    assignments,
    unallocatedStudents,
    professorSummary,
    augmentingPaths,
    steps,
    graph: visualGraph,
    residualGraph: buildResidualGraphPayload(network)
  };
}

