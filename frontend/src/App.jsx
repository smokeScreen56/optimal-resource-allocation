import { useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AllocationProvider } from './context/AllocationContext.jsx';
import { Layout } from './components/Layout.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { StudentsPage } from './pages/StudentsPage.jsx';
import { ProfessorsPage } from './pages/ProfessorsPage.jsx';
import { PreferencesPage } from './pages/PreferencesPage.jsx';
import { AllocationEnginePage } from './pages/AllocationEnginePage.jsx';
import { GraphVisualizationPage } from './pages/GraphVisualizationPage.jsx';

function UpcomingModule({ title, phase }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
        {phase}
      </span>
      <h2 className="mt-3 text-xl font-bold text-slate-900">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">
        This module is scheduled next in our phase roadmap.
      </p>
    </div>
  );
}

export default function App() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <AllocationProvider>
      <Routes>
        <Route element={<Layout onDatasetSeeded={() => setRefreshKey((k) => k + 1)} />}>
          <Route path="/" element={<DashboardPage refreshKey={refreshKey} />} />
          <Route path="/students" element={<StudentsPage refreshKey={refreshKey} />} />
          <Route path="/professors" element={<ProfessorsPage refreshKey={refreshKey} />} />
          <Route path="/preferences" element={<PreferencesPage refreshKey={refreshKey} />} />
          <Route path="/engine" element={<AllocationEnginePage refreshKey={refreshKey} />} />
          <Route path="/graph" element={<GraphVisualizationPage refreshKey={refreshKey} />} />
          <Route
            path="/analytics"
            element={<UpcomingModule title="Results & Performance Analysis" phase="Phase 9" />}
          />
        </Route>
      </Routes>
    </AllocationProvider>
  );
}
