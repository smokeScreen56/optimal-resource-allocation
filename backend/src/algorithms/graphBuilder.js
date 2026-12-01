/**
 * Graph Construction & Validation Module
 *
 * Separates graph modeling (Bipartite Graph & Flow Network with Residual Edges)
 * from algorithm execution so Kuhn's, Ford-Fulkerson, and Min-Cost Max-Flow
 * consume well-defined, validated data structures.
 */

export function resolveStudentProfessorPreferences(student, validProfessorIdsSet) {
  const ordered = [];
  const seen = new Set();

  const prefs = Array.isArray(student.preferences) ? student.preferences : [];
  const eligible = Array.isArray(student.eligibleProfessors) ? student.eligibleProfessors : [];

  for (const pid of prefs) {
    if (validProfessorIdsSet.has(pid) && !seen.has(pid)) {
      seen.add(pid);
      ordered.push({
        professorId: pid,
        preferenceRank: ordered.length + 1,
        cost: ordered.length
      });
    }
  }

  const basePenalty = ordered.length;
  for (const pid of eligible) {
    if (validProfessorIdsSet.has(pid) && !seen.has(pid)) {
      seen.add(pid);
      ordered.push({
        professorId: pid,
        preferenceRank: null,
        cost: basePenalty
      });
    }
  }

  return ordered;
}

export function validateDatasetStructure(students = [], professors = []) {
  const errors = [];
  if (!Array.isArray(students)) errors.push('Students must be an array');
  if (!Array.isArray(professors)) errors.push('Professors must be an array');
  if (errors.length > 0) return { valid: false, errors };

  const profIds = new Set();
  for (const prof of professors) {
    if (!prof.professorId) {
      errors.push('Every professor must have a professorId');
      continue;
    }
    if (profIds.has(prof.professorId)) {
      errors.push(`Duplicate professorId detected: ${prof.professorId}`);
    }
    profIds.add(prof.professorId);

    if (!Number.isInteger(prof.capacity) || prof.capacity < 1) {
      errors.push(`Professor ${prof.professorId} must have an integer capacity >= 1`);
    }
  }

  const studentIds = new Set();
  for (const stud of students) {
    if (!stud.studentId) {
      errors.push('Every student must have a studentId');
      continue;
    }
    if (studentIds.has(stud.studentId)) {
      errors.push(`Duplicate studentId detected: ${stud.studentId}`);
    }
    studentIds.add(stud.studentId);

    const eligible = Array.isArray(stud.eligibleProfessors) ? stud.eligibleProfessors : [];
    const prefs = Array.isArray(stud.preferences) ? stud.preferences : [];

    if (new Set(eligible).size !== eligible.length) {
      errors.push(`Student ${stud.studentId} has duplicate eligibleProfessors`);
    }
    if (new Set(prefs).size !== prefs.length) {
      errors.push(`Student ${stud.studentId} has duplicate preferences`);
    }

    for (const pid of [...eligible, ...prefs]) {
      if (!profIds.has(pid)) {
        errors.push(`Student ${stud.studentId} references unknown professor ${pid}`);
      }
    }

    if (eligible.length > 0) {
      const eligibleSet = new Set(eligible);
      for (const pid of prefs) {
        if (!eligibleSet.has(pid)) {
          errors.push(`Student ${stud.studentId} has preference ${pid} not in eligibleProfessors`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Builds a Bipartite Graph G = (U, V, E) for Kuhn's Maximum Bipartite Matching.
 * Note: Kuhn's solves the 1-to-1 matching variant where each professor vertex
 * accepts at most 1 student.
 */
export function buildBipartiteGraph(students = [], professors = []) {
  const validation = validateDatasetStructure(students, professors);
  if (!validation.valid) {
    throw new Error(`Invalid graph input: ${validation.errors.join('; ')}`);
  }

  const studentList = students.map((s, idx) => ({
    index: idx,
    studentId: s.studentId,
    name: s.name,
    eligibleProfessors: s.eligibleProfessors || [],
    preferences: s.preferences || []
  }));

  const professorList = professors.map((p, idx) => ({
    index: idx,
    professorId: p.professorId,
    name: p.name,
    department: p.department || '',
    capacity: p.capacity
  }));

  const profIndexMap = new Map(professorList.map((p) => [p.professorId, p.index]));
  const profIdSet = new Set(professorList.map((p) => p.professorId));

  const adj = Array.from({ length: studentList.length }, () => []);
  const edges = [];

  for (let u = 0; u < studentList.length; u++) {
    const resolved = resolveStudentProfessorPreferences(studentList[u], profIdSet);
    for (const item of resolved) {
      const v = profIndexMap.get(item.professorId);
      adj[u].push({
        professorIndex: v,
        professorId: item.professorId,
        preferenceRank: item.preferenceRank,
        cost: item.cost
      });
      edges.push({
        id: `e-${studentList[u].studentId}-${item.professorId}`,
        source: `student:${studentList[u].studentId}`,
        target: `professor:${item.professorId}`,
        studentIndex: u,
        professorIndex: v,
        studentId: studentList[u].studentId,
        professorId: item.professorId,
        capacity: 1,
        preferenceRank: item.preferenceRank,
        cost: item.cost,
        edgeType: 'student-professor'
      });
    }
  }

  const visualNodes = [
    ...studentList.map((s, idx) => ({
      id: `student:${s.studentId}`,
      type: 'student',
      label: `${s.studentId}\n${s.name}`,
      studentId: s.studentId,
      name: s.name,
      layer: 1,
      order: idx
    })),
    ...professorList.map((p, idx) => ({
      id: `professor:${p.professorId}`,
      type: 'professor',
      label: `${p.professorId}\n${p.name} (1-to-1)`,
      professorId: p.professorId,
      name: p.name,
      capacity: 1,
      actualCapacity: p.capacity,
      layer: 2,
      order: idx
    }))
  ];

  return {
    type: 'bipartite',
    students: studentList,
    professors: professorList,
    adj,
    edges,
    visualGraph: {
      nodes: visualNodes,
      edges
    }
  };
}

/**
 * Builds a Directed Flow Network G = (V, E) with Source S and Sink T,
 * including paired reverse residual edges.
 */
export function buildFlowNetwork(students = [], professors = [], options = {}) {
  const { includeCosts = false } = options;
  const validation = validateDatasetStructure(students, professors);
  if (!validation.valid) {
    throw new Error(`Invalid flow network input: ${validation.errors.join('; ')}`);
  }

  const n = students.length;
  const m = professors.length;
  const sourceIndex = 0;
  const sinkIndex = n + m + 1;
  const totalVertices = n + m + 2;

  const adj = Array.from({ length: totalVertices }, () => []);
  const nodeMeta = new Array(totalVertices);
  const visualNodes = [];
  const visualEdges = [];

  nodeMeta[sourceIndex] = { index: sourceIndex, id: 'SOURCE', type: 'source', label: 'Source (S)' };
  visualNodes.push({
    id: 'SOURCE',
    type: 'source',
    label: 'Source (S)',
    layer: 0,
    order: 0
  });

  const profIndexMap = new Map();
  const profIdSet = new Set();

  for (let i = 0; i < n; i++) {
    const s = students[i];
    const nodeIdx = 1 + i;
    const nodeId = `student:${s.studentId}`;
    nodeMeta[nodeIdx] = {
      index: nodeIdx,
      id: nodeId,
      type: 'student',
      studentId: s.studentId,
      name: s.name,
      label: `${s.studentId} (${s.name})`
    };
    visualNodes.push({
      id: nodeId,
      type: 'student',
      label: `${s.studentId}\n${s.name}`,
      studentId: s.studentId,
      name: s.name,
      layer: 1,
      order: i
    });
  }

  for (let j = 0; j < m; j++) {
    const p = professors[j];
    const nodeIdx = 1 + n + j;
    const nodeId = `professor:${p.professorId}`;
    profIndexMap.set(p.professorId, nodeIdx);
    profIdSet.add(p.professorId);

    nodeMeta[nodeIdx] = {
      index: nodeIdx,
      id: nodeId,
      type: 'professor',
      professorId: p.professorId,
      name: p.name,
      department: p.department || '',
      capacity: p.capacity,
      label: `${p.professorId} (${p.name})`
    };
    visualNodes.push({
      id: nodeId,
      type: 'professor',
      label: `${p.professorId}\n${p.name} (Cap: ${p.capacity})`,
      professorId: p.professorId,
      name: p.name,
      capacity: p.capacity,
      layer: 2,
      order: j
    });
  }

  nodeMeta[sinkIndex] = { index: sinkIndex, id: 'SINK', type: 'sink', label: 'Sink (T)' };
  visualNodes.push({
    id: 'SINK',
    type: 'sink',
    label: 'Sink (T)',
    layer: 3,
    order: 0
  });

  function addDirectedEdge(u, v, capacity, cost, edgeType, extra = {}) {
    const edgeId = extra.id || `e-${nodeMeta[u].id}-${nodeMeta[v].id}`;
    const fwdIdx = adj[u].length;
    const revIdx = adj[v].length;

    const fwdEdge = {
      id: edgeId,
      from: u,
      to: v,
      rev: revIdx,
      cap: capacity,
      originalCap: capacity,
      flow: 0,
      cost,
      isReverse: false,
      edgeType,
      ...extra
    };

    const revEdge = {
      id: `${edgeId}-rev`,
      from: v,
      to: u,
      rev: fwdIdx,
      cap: 0,
      originalCap: 0,
      flow: 0,
      cost: -cost,
      isReverse: true,
      edgeType: `${edgeType}-residual`,
      ...extra
    };

    adj[u].push(fwdEdge);
    adj[v].push(revEdge);

    visualEdges.push({
      id: edgeId,
      source: nodeMeta[u].id,
      target: nodeMeta[v].id,
      fromIndex: u,
      toIndex: v,
      capacity,
      cost,
      edgeType,
      preferenceRank: extra.preferenceRank ?? null
    });

    return fwdEdge;
  }

  // 1. Source -> Student edges (capacity 1, cost 0)
  for (let i = 0; i < n; i++) {
    const u = sourceIndex;
    const v = 1 + i;
    addDirectedEdge(u, v, 1, 0, 'source-student', {
      id: `e-SOURCE-${students[i].studentId}`,
      studentId: students[i].studentId
    });
  }

  // 2. Student -> Eligible Professor edges (capacity 1, preference cost)
  for (let i = 0; i < n; i++) {
    const student = students[i];
    const u = 1 + i;
    const resolved = resolveStudentProfessorPreferences(student, profIdSet);
    for (const item of resolved) {
      const v = profIndexMap.get(item.professorId);
      const edgeCost = includeCosts ? item.cost : 0;
      addDirectedEdge(u, v, 1, edgeCost, 'student-professor', {
        id: `e-${student.studentId}-${item.professorId}`,
        studentId: student.studentId,
        professorId: item.professorId,
        preferenceRank: item.preferenceRank
      });
    }
  }

  // 3. Professor -> Sink edges (capacity = professor.capacity, cost 0)
  for (let j = 0; j < m; j++) {
    const prof = professors[j];
    const u = 1 + n + j;
    const v = sinkIndex;
    addDirectedEdge(u, v, prof.capacity, 0, 'professor-sink', {
      id: `e-${prof.professorId}-SINK`,
      professorId: prof.professorId
    });
  }

  return {
    type: includeCosts ? 'min-cost-flow-network' : 'flow-network',
    sourceIndex,
    sinkIndex,
    totalVertices,
    studentCount: n,
    professorCount: m,
    students: students.map((s, idx) => ({ ...s, nodeIndex: 1 + idx })),
    professors: professors.map((p, idx) => ({ ...p, nodeIndex: 1 + n + idx })),
    nodeMeta,
    adj,
    visualGraph: {
      nodes: visualNodes,
      edges: visualEdges
    }
  };
}

