import { useEffect, useState } from 'react';
import { ArrowUp, ArrowDown, Save, Plus, Trash2 } from 'lucide-react';
import { preferenceApi, professorApi, extractErrorMessage } from '../api/client.js';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../components/StateFeedback.jsx';

export function PreferencesPage({ refreshKey }) {
  const [rows, setRows] = useState([]);
  const [professors, setProfessors] = useState([]);
  const [selectedAdd, setSelectedAdd] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [prefRows, profList] = await Promise.all([preferenceApi.list(), professorApi.list()]);
      setRows(prefRows);
      setProfessors(profList);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load preferences'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [refreshKey]);

  function updateRowLocal(studentId, updater) {
    setRows((prev) => prev.map((row) => (row.studentId === studentId ? updater(row) : row)));
  }

  function movePreference(studentId, index, delta) {
    updateRowLocal(studentId, (row) => {
      const next = [...row.preferences];
      const target = index + delta;
      if (target < 0 || target >= next.length) return row;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...row, preferences: next };
    });
  }

  function removePreference(studentId, profId) {
    updateRowLocal(studentId, (row) => ({
      ...row,
      preferences: row.preferences.filter((id) => id !== profId)
    }));
  }

  function addPreference(studentId) {
    const profId = selectedAdd[studentId];
    if (!profId) return;

    const targetRow = rows.find((r) => r.studentId === studentId);
    if (!targetRow) return;

    if (targetRow.preferences.includes(profId)) {
      setError(`Duplicate preference "${profId}" is not allowed for ${studentId}.`);
      return;
    }

    updateRowLocal(studentId, (row) => ({
      ...row,
      eligibleProfessors: row.eligibleProfessors.includes(profId)
        ? row.eligibleProfessors
        : [...row.eligibleProfessors, profId],
      preferences: [...row.preferences, profId]
    }));

    setSelectedAdd((prev) => ({ ...prev, [studentId]: '' }));
    setError('');
  }

  async function saveRow(row) {
    setSavingId(row.studentId);
    setError('');
    setNotice('');
    try {
      await preferenceApi.update(row.studentId, {
        eligibleProfessors: row.eligibleProfessors,
        preferences: row.preferences
      });
      setNotice(`Saved preference ranking for ${row.studentId} (${row.name}).`);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save preferences'));
    } finally {
      setSavingId('');
    }
  }

  const profMap = new Map(professors.map((p) => [p.professorId, p]));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Preference Management</h2>
        <p className="text-sm text-slate-500 mt-1">
          Manage ordered professor rankings per student. Duplicate and invalid professor selections are blocked.
        </p>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading student preferences..." />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No students available"
          description="Add students first or load a sample dataset from the sidebar."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rows.map((row) => {
            const availableToAdd = professors.filter((p) => !row.preferences.includes(p.professorId));
            return (
              <div
                key={row.studentId}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <span className="font-mono text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                        {row.studentId}
                      </span>
                      <h3 className="text-base font-semibold text-slate-900 mt-1">{row.name}</h3>
                    </div>
                    <button
                      type="button"
                      disabled={savingId === row.studentId}
                      onClick={() => saveRow(row)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingId === row.studentId ? 'Saving...' : 'Save'}
                    </button>
                  </div>

                  <div className="mt-3 space-y-2">
                    {row.preferences.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No preferences ranked yet.</p>
                    ) : (
                      row.preferences.map((pid, idx) => (
                        <div
                          key={pid}
                          className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-mono font-semibold text-indigo-700">#{idx + 1}</span>{' '}
                            <span className="font-medium text-slate-900">
                              {pid} — {profMap.get(pid)?.name || 'Unknown'}
                            </span>{' '}
                            <span className="text-slate-400">(Cost: {idx})</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => movePreference(row.studentId, idx, -1)}
                              className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === row.preferences.length - 1}
                              onClick={() => movePreference(row.studentId, idx, 1)}
                              className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removePreference(row.studentId, pid)}
                              className="p-1 rounded text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <select
                    value={selectedAdd[row.studentId] || ''}
                    onChange={(e) =>
                      setSelectedAdd((prev) => ({ ...prev, [row.studentId]: e.target.value }))
                    }
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">Select professor to add...</option>
                    {availableToAdd.map((prof) => (
                      <option key={prof.professorId} value={prof.professorId}>
                        {prof.professorId} — {prof.name} (Cap: {prof.capacity})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedAdd[row.studentId]}
                    onClick={() => addPreference(row.studentId)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

