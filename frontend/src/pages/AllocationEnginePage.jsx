import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Play,
  GitCompare,
  Network,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  ArrowRight
} from 'lucide-react';
import {
  algorithmApi,
  allocationApi,
  professorApi,
  studentApi,
  extractErrorMessage
} from '../api/client.js';
import { useAllocation } from '../context/AllocationContext.jsx';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../components/StateFeedback.jsx';

const ALGORITHMS = [
  {
    id: 'kuhn',
    name: "Kuhn's Algorithm",
    badge: '1-to-1 Matching',
    complexity: 'Time: O(V · E) | Space: O(V + E)',
    description:
      'DFS-based augmenting path search on a bipartite graph (Students ↔ Professors). Solves the 1-to-1 matching variant where each professor takes at most 1 student.',
    runFn: () => algorithmApi.runKuhn()
  },
  {
    id: 'ford-fulkerson',
    name: 'Ford-Fulkerson Algorithm',
    badge: 'Max Flow (DFS)',
    complexity: 'Time: O(E · F*) | Space: O(V + E)',
    description:
      'Constructs a capacitated S → Students → Professors → T flow network with residual edges and finds augmenting paths via DFS until no S → T path exists.',
    runFn: () => algorithmApi.runFordFulkerson()
  },
  {
    id: 'min-cost-max-flow',
    name: 'Min-Cost Max-Flow',
    badge: 'Optimal Cost + Flow',
    complexity: 'Time: O(F* · V · E) | Space: O(V + E)',
    description:
      'Uses Bellman-Ford shortest augmenting paths on a costed residual graph (including negative-cost reverse edges) to maximize allocations while minimizing preference cost.',
    runFn: () => algorithmApi.runMinCostMaxFlow()
  }
];

export function AllocationEnginePage({ refreshKey }) {
  const navigate = useNavigate();
  const { activeAllocation, comparisonRuns, recordRun } = useAllocation();

  const [selectedAlgo, setSelectedAlgo] = useState('min-cost-max-flow');
  const [datasetInfo, setDatasetInfo] = useState({ students: [], professors: [] });
  const [loadingData, setLoadingData] = useState(true);
  const [running, setRunning] = useState(false);
  const [runningAll, setRunningAll] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    let active = true;
    setLoadingData(true);
    Promise.all([studentApi.list(), professorApi.list(), allocationApi.list()])
      .then(([students, professors, allocs]) => {
        if (!active) return;
        setDatasetInfo({ students, professors });
        if (!activeAllocation && allocs.length > 0) {
          allocationApi.getById(allocs[0]._id).then((full) => {
            if (active) recordRun(full);
          });
        }
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load input dataset'));
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const studentsWithPrefs = datasetInfo.students.filter(
    (s) => (s.preferences?.length || 0) > 0 || (s.eligibleProfessors?.length || 0) > 0
  );
  const totalCapacity = datasetInfo.professors.reduce((sum, p) => sum + p.capacity, 0);

  const validationIssues = [];
  if (datasetInfo.students.length === 0) validationIssues.push('Add at least one student.');
  if (datasetInfo.professors.length === 0) validationIssues.push('Add at least one professor.');
  if (datasetInfo.students.length > 0 && studentsWithPrefs.length === 0) {
    validationIssues.push('Configure at least one student preference or eligible professor.');
  }
  const canExecute = validationIssues.length === 0;

  async function handleRunSelected() {
    if (!canExecute) {
      setError(validationIssues.join(' '));
      return;
    }
    const algo = ALGORITHMS.find((a) => a.id === selectedAlgo);
    if (!algo) return;

    setRunning(true);
    setError('');
    setStatusMessage(`Running ${algo.name}...`);
    try {
      const result = await algo.runFn();
      recordRun(result);
      setStatusMessage(
        `${algo.name} finished in ${result.executionTime} ms — Allocated ${result.allocatedCount}/${result.totalStudents} students (Total Cost: ${result.totalCost}).`
      );
    } catch (err) {
      setError(extractErrorMessage(err, `Failed to execute ${algo.name}`));
      setStatusMessage('');
    } finally {
      setRunning(false);
    }
  }

  async function handleRunAllComparison() {
    if (!canExecute) {
      setError(validationIssues.join(' '));
      return;
    }
    setRunningAll(true);
    setError('');
    setStatusMessage('Executing all three algorithms for comparison...');
    try {
      for (const algo of ALGORITHMS) {
        const res = await algo.runFn();
        recordRun(res);
      }
      setStatusMessage('Completed Kuhn, Ford-Fulkerson, and Min-Cost Max-Flow comparison runs.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Comparison run failed'));
      setStatusMessage('');
    } finally {
      setRunningAll(false);
    }
  }

  const comparedList = ALGORITHMS.map((a) => comparisonRuns[a.id]).filter(Boolean);

  if (loadingData) return <LoadingSpinner label="Validating dataset..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Allocation Engine</h2>
          <p className="text-sm text-slate-500 mt-1">
            Select a graph algorithm, validate constraints, execute allocations, and compare outputs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={running || runningAll || !canExecute}
            onClick={handleRunAllComparison}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <GitCompare className="h-4 w-4 text-indigo-600" />
            {runningAll ? 'Running All...' : 'Run & Compare All 3'}
          </button>
          <button
            type="button"
            disabled={running || runningAll || !canExecute}
            onClick={handleRunSelected}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {running ? 'Executing...' : 'Run Selected Algorithm'}
          </button>
        </div>
      </div>

      {/* Input Validation Banner */}
      <div
        className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
          canExecute
            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        }`}
      >
        <div className="flex items-start gap-2.5 text-sm">
          {canExecute ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-semibold">
              {canExecute ? 'Input Dataset Validated' : 'Input Validation Required'}
            </p>
            <p className="text-xs opacity-90 mt-0.5">
              {canExecute
                ? `${datasetInfo.students.length} students (${studentsWithPrefs.length} with preferences) · ${datasetInfo.professors.length} professors · Combined capacity: ${totalCapacity} slots`
                : validationIssues.join(' ')}
            </p>
          </div>
        </div>
        {activeAllocation && (
          <button
            type="button"
            onClick={() => navigate('/graph')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 border border-indigo-200 hover:bg-indigo-50 shrink-0"
          >
            <Network className="h-4 w-4" />
            Visualize Execution Graph
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />
      {statusMessage && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800 flex items-center gap-2">
          <Cpu className="h-4 w-4 text-indigo-600 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Algorithm Selector Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {ALGORITHMS.map((algo) => {
          const isSelected = selectedAlgo === algo.id;
          return (
            <button
              key={algo.id}
              type="button"
              onClick={() => setSelectedAlgo(algo.id)}
              className={`text-left rounded-2xl border p-5 transition-all ${
                isSelected
                  ? 'border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-600/20 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  {algo.badge}
                </span>
                {isSelected && (
                  <span className="text-xs font-semibold text-indigo-600">Selected</span>
                )}
              </div>
              <h3 className="mt-3 text-base font-bold text-slate-900">{algo.name}</h3>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{algo.description}</p>
              <p className="mt-3 font-mono text-[11px] text-indigo-700 bg-indigo-50/80 rounded-lg px-2.5 py-1 inline-block">
                {algo.complexity}
              </p>
            </button>
          );
        })}
      </div>

      {/* Side-by-Side Comparison Matrix */}
      {comparedList.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900">Algorithm Output Comparison</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Note: Kuhn&apos;s Algorithm solves the 1-to-1 matching variant (max 1 student per professor), while Ford-Fulkerson and Min-Cost Max-Flow enforce full professor capacities.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Algorithm</th>
                  <th className="px-6 py-3">Allocated</th>
                  <th className="px-6 py-3">Unallocated</th>
                  <th className="px-6 py-3">Total Flow</th>
                  <th className="px-6 py-3">Total Pref. Cost</th>
                  <th className="px-6 py-3">Exec Time (ms)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparedList.map((run) => (
                  <tr
                    key={run._id || run.algorithm}
                    onClick={() => recordRun(run)}
                    className="cursor-pointer hover:bg-indigo-50/40"
                  >
                    <td className="px-6 py-3.5 font-medium text-slate-900">{run.algorithmLabel}</td>
                    <td className="px-6 py-3.5 font-semibold text-emerald-700 tabular-nums">
                      {run.allocatedCount}/{run.totalStudents} ({run.allocationPercentage}%)
                    </td>
                    <td className="px-6 py-3.5 text-rose-600 tabular-nums">{run.unallocatedCount}</td>
                    <td className="px-6 py-3.5 font-mono tabular-nums">{run.totalFlow}</td>
                    <td className="px-6 py-3.5 font-mono tabular-nums">{run.totalCost}</td>
                    <td className="px-6 py-3.5 font-mono tabular-nums">{run.executionTime}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detailed Results of Active Run */}
      {!activeAllocation ? (
        <EmptyState
          title="No allocation output yet"
          description="Select an algorithm above and click Run Selected Algorithm to compute assignments."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Algorithm</p>
              <p className="text-sm font-bold text-slate-900 mt-1 truncate">
                {activeAllocation.algorithmLabel}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Max Flow / Allocated</p>
              <p className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">
                {activeAllocation.allocatedCount} / {activeAllocation.totalStudents}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Allocation Rate</p>
              <p className="text-xl font-bold text-indigo-700 mt-1 tabular-nums">
                {activeAllocation.allocationPercentage}%
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total Preference Cost</p>
              <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums font-mono">
                {activeAllocation.totalCost}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Execution Time</p>
              <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums font-mono">
                {activeAllocation.executionTime} ms
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Student Assignments Table */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">
                  Student Assignments ({activeAllocation.assignments.length})
                </h3>
              </div>
              <div className="overflow-x-auto max-h-96">
                <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500 sticky top-0">
                    <tr>
                      <th className="px-4 py-2.5">Student</th>
                      <th className="px-4 py-2.5">Assigned Professor</th>
                      <th className="px-4 py-2.5">Pref Rank</th>
                      <th className="px-4 py-2.5">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeAllocation.assignments.map((a) => (
                      <tr key={a.studentId}>
                        <td className="px-4 py-2.5">
                          <span className="font-mono font-semibold text-indigo-700">{a.studentId}</span>{' '}
                          <span className="text-slate-700">{a.studentName}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="font-mono font-semibold text-emerald-700">{a.professorId}</span>{' '}
                          <span className="text-slate-700">{a.professorName}</span>
                        </td>
                        <td className="px-4 py-2.5 font-mono">
                          {a.preferenceRank ? `#${a.preferenceRank}` : 'Eligible'}
                        </td>
                        <td className="px-4 py-2.5 font-mono">{a.cost}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Professor Utilization + Unallocated Students */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200">
                  <h3 className="text-sm font-semibold text-slate-900">Professor-wise Allocation</h3>
                </div>
                <div className="overflow-x-auto max-h-64">
                  <table className="min-w-full divide-y divide-slate-200 text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500 sticky top-0">
                      <tr>
                        <th className="px-4 py-2.5">Professor</th>
                        <th className="px-4 py-2.5">Used / Cap</th>
                        <th className="px-4 py-2.5">Assigned Students</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeAllocation.professorSummary.map((p) => (
                        <tr key={p.professorId}>
                          <td className="px-4 py-2.5">
                            <span className="font-mono font-semibold text-slate-900">
                              {p.professorId}
                            </span>{' '}
                            <span className="text-slate-600">{p.professorName}</span>
                          </td>
                          <td className="px-4 py-2.5 font-mono">
                            {p.allocatedCount} /{' '}
                            {activeAllocation.algorithm === 'kuhn' ? `1 (DB: ${p.capacity})` : p.capacity}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              {p.assignedStudents.length === 0 ? (
                                <span className="text-slate-400">None</span>
                              ) : (
                                p.assignedStudents.map((sid) => (
                                  <span
                                    key={sid}
                                    className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] text-emerald-700"
                                  >
                                    {sid}
                                  </span>
                                ))
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-slate-900">
                  Unallocated Students ({activeAllocation.unallocatedStudents.length})
                </h3>
                {activeAllocation.unallocatedStudents.length === 0 ? (
                  <p className="mt-2 text-xs text-emerald-700">
                    All students were successfully allocated!
                  </p>
                ) : (
                  <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto">
                    {activeAllocation.unallocatedStudents.map((u) => (
                      <div
                        key={u.studentId}
                        className="flex items-center justify-between rounded-lg bg-rose-50 px-3 py-1.5 text-xs text-rose-800"
                      >
                        <span className="font-medium">
                          <span className="font-mono font-semibold">{u.studentId}</span> — {u.studentName}
                        </span>
                        <span className="text-rose-600">{u.reason}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

