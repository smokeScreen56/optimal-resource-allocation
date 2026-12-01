import { useEffect, useState } from 'react';
import { Users, GraduationCap, Layers, UserCheck, UserX, Percent, Clock } from 'lucide-react';
import { allocationApi, extractErrorMessage } from '../api/client.js';
import { StatCard } from '../components/StatCard.jsx';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../components/StateFeedback.jsx';

export function DashboardPage({ refreshKey }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    allocationApi
      .analytics()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Failed to load dashboard overview'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  if (loading) return <LoadingSpinner label="Loading dashboard metrics..." />;
  if (error) return <ErrorAlert message={error} />;

  const overview = data?.overview || {
    totalStudents: 0,
    totalProfessors: 0,
    totalCapacity: 0,
    allocatedStudents: 0,
    unallocatedStudents: 0,
    allocationPercentage: 0,
    latestAlgorithm: null
  };
  const recent = data?.recentAllocations || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Dashboard Overview</h2>
        <p className="text-sm text-slate-500 mt-1">
          Live summary of students, faculty capacity, and recent allocation runs.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="Total Students"
          value={overview.totalStudents}
          subtitle="Registered in pool"
          icon={Users}
          accent="indigo"
        />
        <StatCard
          title="Total Professors"
          value={overview.totalProfessors}
          subtitle="Active faculty supervisors"
          icon={GraduationCap}
          accent="slate"
        />
        <StatCard
          title="Total Available Capacity"
          value={overview.totalCapacity}
          subtitle="Combined professor slots"
          icon={Layers}
          accent="amber"
        />
        <StatCard
          title="Allocated Students"
          value={overview.allocatedStudents}
          subtitle={overview.latestAlgorithm ? `Latest: ${overview.latestAlgorithm}` : 'No run executed yet'}
          icon={UserCheck}
          accent="emerald"
        />
        <StatCard
          title="Unallocated Students"
          value={overview.unallocatedStudents}
          subtitle="Awaiting placement"
          icon={UserX}
          accent="rose"
        />
        <StatCard
          title="Allocation Percentage"
          value={`${overview.allocationPercentage}%`}
          subtitle="Matched share of students"
          icon={Percent}
          accent="indigo"
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Recent Allocation History</h3>
            <p className="text-xs text-slate-500">Latest algorithm executions stored in MongoDB</p>
          </div>
          <Clock className="h-4 w-4 text-slate-400" />
        </div>

        {recent.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No allocation runs recorded yet"
              description="Add students and professors (or load a sample dataset from the sidebar), then run an algorithm in the Allocation Engine."
            />
          </div>
        ) : (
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
                  <th className="px-6 py-3">Executed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {recent.map((run) => (
                  <tr key={run._id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-medium text-slate-900">{run.algorithmLabel}</td>
                    <td className="px-6 py-3.5 tabular-nums text-emerald-700 font-medium">
                      {run.allocatedCount} ({run.allocationPercentage}%)
                    </td>
                    <td className="px-6 py-3.5 tabular-nums text-rose-600">{run.unallocatedCount}</td>
                    <td className="px-6 py-3.5 tabular-nums font-mono">{run.totalFlow}</td>
                    <td className="px-6 py-3.5 tabular-nums font-mono">{run.totalCost}</td>
                    <td className="px-6 py-3.5 tabular-nums font-mono">{run.executionTime}</td>
                    <td className="px-6 py-3.5 text-slate-500">
                      {new Date(run.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

