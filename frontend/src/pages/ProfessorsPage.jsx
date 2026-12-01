import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Check, X } from 'lucide-react';
import { professorApi, extractErrorMessage } from '../api/client.js';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../components/StateFeedback.jsx';

const INITIAL_FORM = {
  professorId: '',
  name: '',
  department: '',
  capacity: 2
};

export function ProfessorsPage({ refreshKey }) {
  const [professors, setProfessors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  async function loadProfessors() {
    setLoading(true);
    setError('');
    try {
      const list = await professorApi.list();
      setProfessors(list);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch professors'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProfessors();
  }, [refreshKey]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        professorId: form.professorId.trim(),
        name: form.name.trim(),
        department: form.department.trim(),
        capacity: Number(form.capacity)
      };

      if (editingId) {
        await professorApi.update(editingId, payload);
      } else {
        await professorApi.create(payload);
      }
      setForm(INITIAL_FORM);
      setEditingId(null);
      await loadProfessors();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save professor'));
    } finally {
      setSaving(false);
    }
  }

  function startEdit(prof) {
    setEditingId(prof.professorId);
    setForm({
      professorId: prof.professorId,
      name: prof.name,
      department: prof.department,
      capacity: prof.capacity
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(INITIAL_FORM);
  }

  async function handleDelete(professorId) {
    setError('');
    try {
      await professorApi.remove(professorId);
      if (editingId === professorId) cancelEdit();
      await loadProfessors();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete professor'));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Professor Management</h2>
        <p className="text-sm text-slate-500 mt-1">
          Configure faculty supervisors, department metadata, and maximum allocation capacities.
        </p>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Professor ID</label>
          <input
            type="text"
            required
            placeholder="e.g. P01"
            value={form.professorId}
            onChange={(e) => setForm({ ...form, professorId: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
          <input
            type="text"
            required
            placeholder="Dr. Aarav Sharma"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
          <input
            type="text"
            required
            placeholder="Computer Science"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Capacity</label>
          <input
            type="number"
            min={1}
            step={1}
            required
            value={form.capacity}
            onChange={(e) => setForm({ ...form, capacity: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {editingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {editingId ? 'Update' : 'Add Professor'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <LoadingSpinner label="Loading professors..." />
      ) : professors.length === 0 ? (
        <EmptyState
          title="No professors added yet"
          description="Add professors above or load a sample dataset from the sidebar."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">ID</th>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-6 py-3">Department</th>
                  <th className="px-6 py-3">Capacity</th>
                  <th className="px-6 py-3">Allocated</th>
                  <th className="px-6 py-3">Remaining</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {professors.map((prof) => (
                  <tr key={prof._id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-mono font-semibold text-indigo-700">
                      {prof.professorId}
                    </td>
                    <td className="px-6 py-3.5 font-medium text-slate-900">{prof.name}</td>
                    <td className="px-6 py-3.5 text-slate-600">{prof.department}</td>
                    <td className="px-6 py-3.5 tabular-nums font-medium">{prof.capacity}</td>
                    <td className="px-6 py-3.5 tabular-nums text-emerald-700">
                      {prof.currentAllocatedCount ?? 0}
                    </td>
                    <td className="px-6 py-3.5 tabular-nums text-slate-700">
                      {prof.remainingCapacity ?? prof.capacity}
                    </td>
                    <td className="px-6 py-3.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => startEdit(prof)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(prof.professorId)}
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

