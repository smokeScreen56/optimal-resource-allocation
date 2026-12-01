import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { Info, Network, CheckCircle2, Clock, Coins, Users } from 'lucide-react';
import { allocationApi, extractErrorMessage } from '../api/client.js';
import { useAllocation } from '../context/AllocationContext.jsx';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../components/StateFeedback.jsx';
import { StatCard } from '../components/StatCard.jsx';

export function AnalyticsPage({ refreshKey }) {
  const navigate = useNavigate();
  const { selectAllocationById } = useAllocation();
  const [analytics, setAnalytics] = useState(null);
  const [selectedRun, setSelectedRun] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    allocationApi
      .analytics()
      .then(async (res) => {
        if (!active) return;
        setAnalytics(res);
        if (res.recentAllocations?.length > 0) {
          const full = await allocationApi.getById(res.recentAllocations[0]._id);
          if (active) setSelectedRun(full);
        } else {
          setSelectedRun(null);
        }
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load analytics'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  async function handleSelectHistoryRun(id) {
    setError('');
    try {
      const full = await selectAllocationById(id);
      setSelectedRun(full);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load run details'));
    }
  }

  if (loading) return <LoadingSpinner label="Loading analytics and performance charts..." />;
  if (error) return <ErrorAlert message={error} />;

  const comparison = analytics?.comparison || [];
  const history = analytics?.recentAllocations || [];

  if (history.length === 0) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Results &amp; Performance Analysis</h2>
          <p className="text-sm text-slate-500 mt-1">
            Compare algorithm allocations, preference costs, capacity utilization, and execution times.
          </p>
        </div>
        <EmptyState
          title="No allocation runs available for analysis"
          description="Run Kuhn's, Ford-Fulkerson, and Min-Cost Max-Flow in the Allocation Engine to generate analytics and comparison charts."
        />
      </div>
    );
  }

  const comparisonChartData = comparison.map((c) => ({
    name:
      c.algorithm === 'kuhn'
        ? "Kuhn's (1-to-1)"
        : c.algorithm === 'ford-fulkerson'
          ? 'Ford-Fulkerson'
          : 'Min-Cost Max-Flow',
    Allocated: c.allocatedCount,
    Unallocated: c.unallocatedCount,
    TotalCost: c.totalCost,
    ExecutionTimeMs: c.executionTime,
    AllocationPct: c.allocationPercentage
  }));

  const professorChartData = (selectedRun?.professorSummary || []).map((p) => ({
    professorId: p.professorId,
    Allocated: p.allocatedCount,
    Remaining:
      selectedRun.algorithm === 'kuhn'
        ? Math.max(0, 1 - p.allocatedCount)
        : p.remainingCapacity,
    DBCapacity: p.capacity
  }));

  const rankCounts = new Map();
  for (const a of selectedRun?.assignments || []) {
    const label = a.preferenceRank ? `Choice #${a.preferenceRank}` : 'Eligible Only';
    rankCounts.set(label, (rankCounts.get(label) || 0) + 1);
  }
  const preferenceRankData = [...rankCounts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([rank, count]) => ({ rank, count }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Results &amp; Performance Analysis</h2>
          <p className="text-sm text-slate-500 mt-1">
            Algorithm comparison charts, professor capacity utilization, preference efficiency, and run history.
          </p>
        </div>
        {selectedRun && (
          <button
            type="button"
            onClick={async () => {
              await selectAllocationById(selectedRun._id);
              navigate('/graph');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Network className="h-4 w-4" />
            Open Selected Run in Graph View
          </button>
        )}
      </div>

      {/* Methodological Comparison Note */}
      <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-4 text-sm text-sky-950 flex items-start gap-3">
        <Info className="h-5 w-5 text-sky-600 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs leading-relaxed">
          <p className="font-semibold text-sm">Comparing One-to-One Matching vs. Capacitated Flow</p>
          <p>
            <strong>Kuhn&apos;s Algorithm</strong> solves the <strong>one-to-one bipartite matching</strong> variant (each professor accepts at most 1 student).{' '}
            <strong>Ford-Fulkerson</strong> and <strong>Min-Cost Max-Flow</strong> enforce full professor capacities and therefore share identical flow constraints — compare Ford-Fulkerson vs. Min-Cost Max-Flow directly to observe how Min-Cost Max-Flow achieves the same maximum allocation count while minimizing total preference cost.
          </p>
        </div>
      </div>

      {/* Selected Run Metrics */}
      {selectedRun && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Allocations"
            value={`${selectedRun.allocatedCount} / ${selectedRun.totalStudents}`}
            subtitle={`${selectedRun.allocationPercentage}% allocated (${selectedRun.unallocatedCount} unallocated)`}
            icon={CheckCircle2}
            accent="emerald"
          />
          <StatCard
            title="Total Network Flow"
            value={selectedRun.totalFlow}
            subtitle={selectedRun.algorithmLabel}
            icon={Users}
            accent="indigo"
          />
          <StatCard
            title="Total Preference Cost"
            value={selectedRun.totalCost}
            subtitle="Lower cost = higher student satisfaction"
            icon={Coins}
            accent="amber"
          />
          <StatCard
            title="Execution Time"
            value={`${selectedRun.executionTime} ms`}
            subtitle="Measured server-side via hrtime"
            icon={Clock}
            accent="slate"
          />
        </div>
      )}

      {/* Algorithm Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900">
            Allocated vs. Unallocated Students by Algorithm
          </h3>
          <p className="text-xs text-slate-500 mb-4">Latest run per algorithm</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Allocated" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Unallocated" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900">
            Total Preference Cost &amp; Execution Time (ms)
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Min-Cost Max-Flow minimizes preference penalty cost for the maximum flow
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="TotalCost" name="Preference Cost" fill="#6366f1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="ExecutionTimeMs" name="Exec Time (ms)" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Professor Utilization & Preference Rank Breakdown for Selected Run */}
      {selectedRun && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">
              Professor Capacity Utilization ({selectedRun.algorithmLabel})
            </h3>
            <p className="text-xs text-slate-500 mb-4">Allocated slots vs remaining available slots</p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={professorChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="professorId" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Allocated" stackId="a" fill="#4f46e5" />
                  <Bar dataKey="Remaining" stackId="a" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">
              Preference Rank Distribution ({selectedRun.algorithmLabel})
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              How many students received their 1st, 2nd, 3rd+ choice
            </p>
            {preferenceRankData.length === 0 ? (
              <p className="text-xs text-slate-400 py-12 text-center">No assignments in this run.</p>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={preferenceRankData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="rank" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Students" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full Allocation Run History */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">Allocation Run History</h3>
          <p className="text-xs text-slate-500">Click any historical run to inspect its detailed breakdowns</p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3">Algorithm</th>
                <th className="px-6 py-3">Allocated</th>
                <th className="px-6 py-3">Unallocated</th>
                <th className="px-6 py-3">Total Flow</th>
                <th className="px-6 py-3">Total Cost</th>
                <th className="px-6 py-3">Time (ms)</th>
                <th className="px-6 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((run) => {
                const isSelected = selectedRun?._id === run._id;
                return (
                  <tr
                    key={run._id}
                    onClick={() => handleSelectHistoryRun(run._id)}
                    className={`cursor-pointer ${
                      isSelected ? 'bg-indigo-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-6 py-3 font-medium text-slate-900">{run.algorithmLabel}</td>
                    <td className="px-6 py-3 font-semibold text-emerald-700 tabular-nums">
                      {run.allocatedCount} ({run.allocationPercentage}%)
                    </td>
                    <td className="px-6 py-3 text-rose-600 tabular-nums">{run.unallocatedCount}</td>
                    <td className="px-6 py-3 font-mono tabular-nums">{run.totalFlow}</td>
                    <td className="px-6 py-3 font-mono tabular-nums">{run.totalCost}</td>
                    <td className="px-6 py-3 font-mono tabular-nums">{run.executionTime}</td>
                    <td className="px-6 py-3 text-slate-500">
                      {new Date(run.createdAt).toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

