/**
 * Kuhn's Algorithm for Maximum Bipartite Matching (One-to-One Variant)
 *
 * Approach:
 *   Models students (U) and professors (V) as a bipartite graph G = (U, V, E).
 *   For each unmatched student u in U, performs a DFS-based search for an
 *   augmenting path to an unmatched professor v in V (or reassigns existing
 *   matches along an alternating path).
 *
 * Time Complexity:  O(V * E), where V = |U| + |V| and E = total eligibility edges.
 * Space Complexity: O(V + E) for adjacency lists, matching arrays, and recursion stack.
 */

import { buildBipartiteGraph } from './graphBuilder.js';

function snapshotMatching(matchProf, students, professors, adj) {
  const matchedEdgeIds = [];
  const pairs = [];
  for (let v = 0; v < professors.length; v++) {
    const u = matchProf[v];
    if (u !== -1) {
      const stud = students[u];
      const prof = professors[v];
      matchedEdgeIds.push(`e-${stud.studentId}-${prof.professorId}`);
      const edgeInfo = adj[u].find((e) => e.professorIndex === v);
      pairs.push({
        studentId: stud.studentId,
        professorId: prof.professorId,
        preferenceRank: edgeInfo?.preferenceRank ?? null,
        cost: edgeInfo?.cost ?? 0
      });
    }
  }
  return { matchedEdgeIds, pairs };
}

export function runKuhnAlgorithm(students = [], professors = []) {
  const startNs = process.hrtime.bigint();
  const bipartite = buildBipartiteGraph(students, professors);
  const { students: studNodes, professors: profNodes, adj, visualGraph } = bipartite;

  const n = studNodes.length;
  const m = profNodes.length;

  const matchProf = new Array(m).fill(-1);
  const matchStudent = new Array(n).fill(-1);
  const steps = [];
  const augmentingPaths = [];

  for (let u = 0; u < n; u++) {
    const visitedProf = new Array(m).fill(false);
    const dfsTraversal = [];
    const pathEdges = [];

    function dfs(studentIdx) {
      const studId = studNodes[studentIdx].studentId;
      dfsTraversal.push(`student:${studId}`);

      for (const edge of adj[studentIdx]) {
        const v = edge.professorIndex;
        if (visitedProf[v]) continue;
        visitedProf[v] = true;

        const profId = profNodes[v].professorId;
        dfsTraversal.push(`professor:${profId}`);
        const edgeId = `e-${studId}-${profId}`;

        const prevStudentIdx = matchProf[v];
        if (prevStudentIdx === -1) {
          matchProf[v] = studentIdx;
          matchStudent[studentIdx] = v;
          pathEdges.push(edgeId);
          return true;
        }

        // Attempt reassignment along alternating path
        pathEdges.push(edgeId);
        if (dfs(prevStudentIdx)) {
          matchProf[v] = studentIdx;
          matchStudent[studentIdx] = v;
          return true;
        }
        pathEdges.pop();
      }
      return false;
    }

    const augmented = dfs(u);
    const snapshot = snapshotMatching(matchProf, studNodes, profNodes, adj);

    const stepRecord = {
      stepNumber: u + 1,
      type: augmented ? 'augmenting-path-found' : 'no-augmenting-path',
      studentId: studNodes[u].studentId,
      augmented,
      dfsTraversal,
      augmentingPathEdges: augmented ? [...pathEdges] : [],
      bottleneckCapacity: augmented ? 1 : 0,
      matchedEdgeIds: snapshot.matchedEdgeIds,
      matchedCount: snapshot.matchedEdgeIds.length,
      description: augmented
        ? `DFS from ${studNodes[u].studentId} found an augmenting path (${pathEdges.length} edge${pathEdges.length === 1 ? '' : 's'}) — total matching: ${snapshot.matchedEdgeIds.length}`
        : `DFS from ${studNodes[u].studentId} found no augmenting path — student remains unallocated`
    };

    steps.push(stepRecord);
    if (augmented) {
      augmentingPaths.push({
        studentId: studNodes[u].studentId,
        edges: [...pathEdges],
        traversal: dfsTraversal
      });
    }
  }

  const assignments = [];
  const unallocatedStudents = [];
  const profAssignedMap = new Map(profNodes.map((p) => [p.professorId, []]));

  for (let u = 0; u < n; u++) {
    const stud = studNodes[u];
    const v = matchStudent[u];
    if (v !== -1) {
      const prof = profNodes[v];
      const edgeInfo = adj[u].find((e) => e.professorIndex === v);
      const cost = edgeInfo?.cost ?? 0;
      const preferenceRank = edgeInfo?.preferenceRank ?? null;

      assignments.push({
        studentId: stud.studentId,
        studentName: stud.name,
        professorId: prof.professorId,
        professorName: prof.name,
        preferenceRank,
        cost
      });
      profAssignedMap.get(prof.professorId).push(stud.studentId);
    } else {
      unallocatedStudents.push({
        studentId: stud.studentId,
        studentName: stud.name,
        reason:
          adj[u].length === 0
            ? 'No eligible or preferred professors configured'
            : 'All reachable professors matched in 1-to-1 matching'
      });
    }
  }

  // Note: Kuhn's models 1-to-1 matching (effective capacity 1 per professor)
  const professorSummary = profNodes.map((p) => {
    const assigned = profAssignedMap.get(p.professorId) || [];
    return {
      professorId: p.professorId,
      professorName: p.name,
      department: p.department,
      capacity: p.capacity,
      effectiveCapacity: 1,
      allocatedCount: assigned.length,
      remainingCapacity: Math.max(0, 1 - assigned.length),
      assignedStudents: assigned
    };
  });

  const endNs = process.hrtime.bigint();
  const executionTime = Number((Number(endNs - startNs) / 1e6).toFixed(4));
  const totalFlow = assignments.length;
  const totalCost = assignments.reduce((sum, a) => sum + a.cost, 0);
  const allocationPercentage = n > 0 ? Number(((totalFlow / n) * 100).toFixed(2)) : 0;

  return {
    algorithm: 'kuhn',
    algorithmLabel: "Kuhn's Algorithm (Max Bipartite Matching)",
    totalStudents: n,
    totalProfessors: m,
    totalCapacity: profNodes.reduce((sum, p) => sum + p.capacity, 0),
    effectiveMatchingCapacity: m,
    allocatedCount: totalFlow,
    unallocatedCount: unallocatedStudents.length,
    allocationPercentage,
    totalFlow,
    totalCost,
    executionTime,
    assignments,
    unallocatedStudents,
    professorSummary,
    augmentingPaths,
    steps,
    graph: visualGraph,
    residualGraph: null
  };
}

