import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Check, X, ArrowUp, ArrowDown } from 'lucide-react';
import { professorApi, studentApi, extractErrorMessage } from '../api/client.js';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../components/StateFeedback.jsx';

const INITIAL_FORM = {
  studentId: '',
  name: '',
  eligibleProfessors: [],
  preferences: []
};

export function StudentsPage({ refreshKey }) {
  const [students, setStudents] = useState([]);
  const [professors, setProfessors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [studentList, profList] = await Promise.all([studentApi.list(), professorApi.list()]);
      setStudents(studentList);
      setProfessors(profList);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch students'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [refreshKey]);

  function toggleEligibleProfessor(professorId) {
    const exists = form.eligibleProfessors.includes(professorId);
    if (exists) {
      setForm({
        ...form,
        eligibleProfessors: form.eligibleProfessors.filter((id) => id !== professorId),
        preferences: form.preferences.filter((id) => id !== professorId)
      });
    } else {
      setForm({
        ...form,
        eligibleProfessors: [...form.eligibleProfessors, professorId],
        preferences: [...form.preferences, professorId]
      });
    }
  }

  function movePreference(index, direction) {
    const next = [...form.preferences];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setForm({ ...form, preferences: next });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        studentId: form.studentId.trim(),
        name: form.name.trim(),
        eligibleProfessors: form.eligibleProfessors,
        preferences: form.preferences
      };
      if (editingId) {
        await studentApi.update(editingId, payload);
      } else {
        await studentApi.create(payload);
      }
      setForm(INITIAL_FORM);
      setEditingId(null);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save student'));
    } finally {
      setSaving(false);
    }
  }

  function startEdit(student) {
    setEditingId(student.studentId);
    setForm({
      studentId: student.studentId,
      name: student.name,
      eligibleProfessors: student.eligibleProfessors || [],
      preferences: student.preferences || []
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(INITIAL_FORM);
  }

  async function handleDelete(studentId) {
    setError('');
    try {
      await studentApi.remove(studentId);
      if (editingId === studentId) cancelEdit();
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete student'));
    }
  }

  const profMap = new Map(professors.map((p) => [p.professorId, p]));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Student Management</h2>
        <p className="text-sm text-slate-500 mt-1">
          Register students, assign eligible professors, and set ranked preference orders.
        </p>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Student ID</label>
            <input
              type="text"
              required
              placeholder="e.g. S001"
              value={form.studentId}
              onChange={(e) => setForm({ ...form, studentId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Student Name</label>
            <input
              type="text"
              required
              placeholder="Aditya Sen"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Eligible Professors (click to toggle)
            </label>
            {professors.length === 0 ? (
              <p className="text-xs text-slate-500">Add professors first to configure eligibility.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {professors.map((prof) => {
                  const selected = form.eligibleProfessors.includes(prof.professorId);
                  return (
                    <button
                      key={prof.professorId}
                      type="button"
                      onClick={() => toggleEligibleProfessor(prof.professorId)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {prof.professorId} — {prof.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Preference Ranking (1st choice = Cost 0)
            </label>
            {form.preferences.length === 0 ? (
              <p className="text-xs text-slate-500">Select eligible professors to rank preferences.</p>
            ) : (
              <div className="space-y-1.5">
                {form.preferences.map((pid, idx) => (
                  <div
                    key={pid}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                  >
                    <span>
                      <span className="font-mono font-semibold text-indigo-700">#{idx + 1}</span>{' '}
                      <span className="font-medium text-slate-800">
                        {pid} ({profMap.get(pid)?.name || pid})
                      </span>{' '}
                      <span className="text-slate-400">· Cost {idx}</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePreference(idx, -1)}
                        className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === form.preferences.length - 1}
                        onClick={() => movePreference(idx, 1)}
                        className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {editingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {editingId ? 'Update Student' : 'Add Student'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <LoadingSpinner label="Loading students..." />
      ) : students.length === 0 ? (
        <EmptyState
          title="No students registered yet"
          description="Create students above or load a sample dataset from the sidebar."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Student ID</th>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Eligible Professors</th>
                  <th className="px-6 py-3">Ranked Preferences</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((student) => (
                  <tr key={student._id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-mono font-semibold text-indigo-700">
                      {student.studentId}
                    </td>
                    <td className="px-6 py-3.5 font-medium text-slate-900">{student.name}</td>
                    <td className="px-6 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {(student.eligibleProfessors || []).map((pid) => (
                          <span
                            key={pid}
                            className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700"
                          >
                            {pid}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {(student.preferences || []).map((pid, idx) => (
                          <span
                            key={pid}
                            className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs text-indigo-700"
                          >
                            {idx + 1}. {pid}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => startEdit(student)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(student.studentId)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

