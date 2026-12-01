/**
 * Min-Cost Max-Flow Algorithm (Successive Shortest Augmenting Path via Bellman-Ford)
 *
 * Network Construction:
 *   - Source -> Students: Capacity 1, Cost 0
 *   - Students -> Eligible Professors: Capacity 1, Preference Cost (1st = 0, 2nd = 1, ...)
 *   - Professors -> Sink: Capacity = professor.capacity, Cost 0
 *   - Reverse residual edges: initial capacity 0, Cost = -(forward cost)
 *
 * Approach:
 *   Repeatedly runs Bellman-Ford on the residual graph (edges with cap > 0) to
 *   find the minimum-cost augmenting path from Source to Sink, safely handling
 *   negative-cost reverse edges. Augments flow by the bottleneck capacity and
 *   updates residual capacities and total preference cost until Sink is unreachable.
 *
 * Time Complexity:  O(F* * V * E) where F* <= |Students| is the maximum flow.
 * Space Complexity: O(V + E) for residual graph, distance, and parent arrays.
 */

import { buildFlowNetwork } from './graphBuilder.js';
import {
  buildResidualGraphPayload,
  extractFlowAllocations,
  snapshotResidualState
} from './flowResultExtractor.js';

export function runMinCostMaxFlow(students = [], professors = []) {
  const startNs = process.hrtime.bigint();
  const network = buildFlowNetwork(students, professors, { includeCosts: true });
  const { sourceIndex, sinkIndex, totalVertices, adj, nodeMeta, visualGraph } = network;

  let maxFlow = 0;
  let totalCost = 0;
  let iteration = 0;
  const steps = [];
  const augmentingPaths = [];

  while (true) {
    const dist = new Array(totalVertices).fill(Infinity);
    const parentNode = new Array(totalVertices).fill(-1);
    const parentEdge = new Array(totalVertices).fill(null);

    dist[sourceIndex] = 0;

    // Bellman-Ford: |V| - 1 relaxations with early exit
    for (let pass = 0; pass < totalVertices - 1; pass++) {
      let relaxed = false;
      for (let u = 0; u < totalVertices; u++) {
        if (dist[u] === Infinity) continue;
        for (const edge of adj[u]) {
          if (edge.cap > 0 && dist[u] + edge.cost < dist[edge.to]) {
            dist[edge.to] = dist[u] + edge.cost;
            parentNode[edge.to] = u;
            parentEdge[edge.to] = edge;
            relaxed = true;
          }
        }
      }
      if (!relaxed) break;
    }

    if (dist[sinkIndex] === Infinity) {
      const finalSnapshot = snapshotResidualState(network);
      steps.push({
        stepNumber: iteration + 1,
        type: 'terminated',
        augmented: false,
        pathNodes: [],
        augmentingPathEdges: [],
        bottleneckCapacity: 0,
        pathCost: 0,
        totalFlowSoFar: maxFlow,
        totalCostSoFar: totalCost,
        matchedEdgeIds: finalSnapshot.activeMatchingEdges,
        residualState: finalSnapshot,
        description: `Bellman-Ford found no feasible S -> T path. Optimal flow = ${maxFlow}, minimum cost = ${totalCost}.`
      });
      break;
    }

    // Reconstruct shortest augmenting path from Sink -> Source
    const pathEdges = [];
    let curr = sinkIndex;
    let bottleneck = Infinity;
    while (curr !== sourceIndex) {
      const edge = parentEdge[curr];
      pathEdges.push(edge);
      if (edge.cap < bottleneck) {
        bottleneck = edge.cap;
      }
      curr = parentNode[curr];
    }
    pathEdges.reverse();

    // Update forward & reverse residual capacities
    for (const edge of pathEdges) {
      edge.cap -= bottleneck;
      edge.flow += bottleneck;
      const revEdge = adj[edge.to][edge.rev];
      revEdge.cap += bottleneck;
      revEdge.flow -= bottleneck;
    }

    const pathCost = dist[sinkIndex];
    maxFlow += bottleneck;
    totalCost += bottleneck * pathCost;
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
      pathCost,
      totalFlow: maxFlow,
      totalCost
    };
    augmentingPaths.push(pathRecord);

    steps.push({
      stepNumber: iteration,
      type: 'shortest-augmenting-path',
      augmented: true,
      pathNodes,
      augmentingPathEdges: augmentingPathEdgeIds,
      bottleneckCapacity: bottleneck,
      pathCost,
      totalFlowSoFar: maxFlow,
      totalCostSoFar: totalCost,
      matchedEdgeIds: snapshot.activeMatchingEdges,
      residualState: snapshot,
      description: `Bellman-Ford shortest path ${pathNodes.join(' -> ')} (path cost = ${pathCost}, bottleneck = ${bottleneck}, flow = ${maxFlow}, total cost = ${totalCost})`
    });
  }

  const {
    assignments,
    unallocatedStudents,
    professorSummary,
    totalCost: extractedCost
  } = extractFlowAllocations(network, students, professors);

  const endNs = process.hrtime.bigint();
  const executionTime = Number((Number(endNs - startNs) / 1e6).toFixed(4));
  const totalStudents = students.length;
  const allocatedCount = assignments.length;
  const allocationPercentage =
    totalStudents > 0 ? Number(((allocatedCount / totalStudents) * 100).toFixed(2)) : 0;

  const firstChoiceCount = assignments.filter((a) => a.preferenceRank === 1).length;
  const averagePreferenceRank =
    allocatedCount > 0
      ? Number(
          (
            assignments.reduce((sum, a) => sum + (a.preferenceRank ?? 1), 0) / allocatedCount
          ).toFixed(2)
        )
      : 0;

  return {
    algorithm: 'min-cost-max-flow',
    algorithmLabel: 'Min-Cost Max-Flow (Bellman-Ford)',
    totalStudents,
    totalProfessors: professors.length,
    totalCapacity: professors.reduce((sum, p) => sum + p.capacity, 0),
    allocatedCount,
    unallocatedCount: unallocatedStudents.length,
    allocationPercentage,
    totalFlow: maxFlow,
    totalCost: extractedCost,
    firstChoiceCount,
    averagePreferenceRank,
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

