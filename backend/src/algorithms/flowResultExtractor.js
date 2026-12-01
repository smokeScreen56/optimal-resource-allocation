/**
 * Shared result extraction and residual snapshot helpers for flow-based algorithms
 * (Ford-Fulkerson and Min-Cost Max-Flow).
 */

export function snapshotResidualState(network) {
  const forwardFlows = {};
  const residualCaps = {};
  const activeMatchingEdges = [];
  const activeReverseEdges = [];

  for (let u = 0; u < network.totalVertices; u++) {
    for (const edge of network.adj[u]) {
      if (!edge.isReverse) {
        forwardFlows[edge.id] = edge.flow;
        residualCaps[edge.id] = edge.cap;
        if (edge.flow > 0) {
          activeMatchingEdges.push(edge.id);
        }
      } else if (edge.cap > 0) {
        residualCaps[edge.id] = edge.cap;
        activeReverseEdges.push({
          id: edge.id,
          source: network.nodeMeta[edge.from].id,
          target: network.nodeMeta[edge.to].id,
          residualCap: edge.cap,
          cost: edge.cost
        });
      }
    }
  }

  return {
    forwardFlows,
    residualCaps,
    activeMatchingEdges,
    activeReverseEdges
  };
}

export function buildResidualGraphPayload(network) {
  const edges = [];
  for (let u = 0; u < network.totalVertices; u++) {
    for (const edge of network.adj[u]) {
      edges.push({
        id: edge.id,
        source: network.nodeMeta[edge.from].id,
        target: network.nodeMeta[edge.to].id,
        originalCapacity: edge.originalCap,
        residualCapacity: edge.cap,
        flow: edge.flow,
        cost: edge.cost,
        isReverse: edge.isReverse,
        edgeType: edge.edgeType
      });
    }
  }
  return {
    nodes: network.visualGraph.nodes,
    edges
  };
}

export function extractFlowAllocations(network, students, professors) {
  const profMap = new Map(professors.map((p) => [p.professorId, p]));
  const profAssignedMap = new Map(professors.map((p) => [p.professorId, []]));

  const assignments = [];
  const unallocatedStudents = [];
  let totalCost = 0;

  for (let i = 0; i < students.length; i++) {
    const stud = students[i];
    const studentNodeIdx = 1 + i;

    const assignedEdge = network.adj[studentNodeIdx].find(
      (edge) => !edge.isReverse && edge.edgeType === 'student-professor' && edge.flow > 0
    );

    if (assignedEdge) {
      const prof = profMap.get(assignedEdge.professorId);
      const edgeCost = assignedEdge.cost ?? 0;
      totalCost += edgeCost;

      assignments.push({
        studentId: stud.studentId,
        studentName: stud.name,
        professorId: assignedEdge.professorId,
        professorName: prof?.name || assignedEdge.professorId,
        preferenceRank: assignedEdge.preferenceRank ?? null,
        cost: edgeCost
      });
      profAssignedMap.get(assignedEdge.professorId).push(stud.studentId);
    } else {
      const hasAnyProfEdge = network.adj[studentNodeIdx].some(
        (edge) => !edge.isReverse && edge.edgeType === 'student-professor'
      );
      unallocatedStudents.push({
        studentId: stud.studentId,
        studentName: stud.name,
        reason: hasAnyProfEdge
          ? 'Eligible professors reached full capacity'
          : 'No eligible or preferred professors configured'
      });
    }
  }

  const professorSummary = professors.map((p) => {
    const assigned = profAssignedMap.get(p.professorId) || [];
    return {
      professorId: p.professorId,
      professorName: p.name,
      department: p.department || '',
      capacity: p.capacity,
      allocatedCount: assigned.length,
      remainingCapacity: Math.max(0, p.capacity - assigned.length),
      assignedStudents: assigned
    };
  });

  return {
    assignments,
    unallocatedStudents,
    professorSummary,
    totalCost
  };
}

