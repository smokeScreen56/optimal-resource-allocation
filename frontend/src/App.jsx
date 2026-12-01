import { useEffect, useState } from 'react';
import axios from 'axios';

export default function App() {
  const [health, setHealth] = useState({ status: 'checking', database: 'unknown' });

  useEffect(() => {
    axios
      .get('/api/health')
      .then((res) => setHealth(res.data))
      .catch(() => setHealth({ status: 'offline', database: 'disconnected' }));
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-4">
          Phase 1 Foundation
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Optimal Resource Allocation</h1>
        <p className="text-sm text-slate-600 mt-2">
          Network Flow &amp; Maximum Matching System for Student-Professor Allocation.
        </p>
        <div className="mt-6 rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-500">Backend API</span>
            <span className="font-mono font-medium text-slate-900">{health.status}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">MongoDB</span>
            <span className="font-mono font-medium text-slate-900">{health.database}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

