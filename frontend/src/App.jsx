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
import { AnalyticsPage } from './pages/AnalyticsPage.jsx';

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
          <Route path="/analytics" element={<AnalyticsPage refreshKey={refreshKey} />} />
        </Route>
      </Routes>
    </AllocationProvider>
  );
}
