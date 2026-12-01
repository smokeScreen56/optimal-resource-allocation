import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  ListOrdered,
  Cpu,
  Network,
  BarChart3,
  Menu,
  X,
  Database
} from 'lucide-react';
import { seedApi, extractErrorMessage } from '../api/client.js';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/students', label: 'Students', icon: Users },
  { to: '/professors', label: 'Professors', icon: GraduationCap },
  { to: '/preferences', label: 'Preferences', icon: ListOrdered },
  { to: '/engine', label: 'Allocation Engine', icon: Cpu },
  { to: '/graph', label: 'Graph Visualization', icon: Network },
  { to: '/analytics', label: 'Results & Analytics', icon: BarChart3 }
];

export function Layout({ onDatasetSeeded }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedNote, setSeedNote] = useState('');

  async function handleSeed(preset) {
    setSeeding(true);
    setSeedNote('');
    try {
      const res = await seedApi.seed(preset);
      setSeedNote(`Loaded ${res.studentsCreated} students & ${res.professorsCreated} professors`);
      if (onDatasetSeeded) onDatasetSeeded();
    } catch (err) {
      setSeedNote(extractErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
              AF
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 leading-tight">AllocFlow</p>
              <p className="text-[11px] text-slate-500">Network Flow &amp; Matching</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2 bg-slate-50/60">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Database className="h-3.5 w-3.5 text-indigo-600" />
            <span>Quick Sample Data</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={seeding}
              onClick={() => handleSeed('small')}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              6 / 3 Demo
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={() => handleSeed('full')}
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
            >
              50 / 10 Full
            </button>
          </div>
          {seedNote && <p className="text-[11px] text-slate-600 leading-snug">{seedNote}</p>}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-semibold text-slate-900">
                Optimal Resource Allocation System
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block">
                Kuhn&apos;s Matching, Ford-Fulkerson Max-Flow &amp; Min-Cost Max-Flow
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            DAA Engine Ready
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

