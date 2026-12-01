import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

export function extractErrorMessage(err, fallback = 'Request failed') {
  return err?.response?.data?.message || err?.message || fallback;
}

export const professorApi = {
  list: () => api.get('/professors').then((r) => r.data.data),
  create: (payload) => api.post('/professors', payload).then((r) => r.data.data),
  update: (id, payload) => api.put(`/professors/${encodeURIComponent(id)}`, payload).then((r) => r.data.data),
  remove: (id) => api.delete(`/professors/${encodeURIComponent(id)}`).then((r) => r.data.data)
};

export const studentApi = {
  list: () => api.get('/students').then((r) => r.data.data),
  create: (payload) => api.post('/students', payload).then((r) => r.data.data),
  update: (id, payload) => api.put(`/students/${encodeURIComponent(id)}`, payload).then((r) => r.data.data),
  remove: (id) => api.delete(`/students/${encodeURIComponent(id)}`).then((r) => r.data.data)
};

export const preferenceApi = {
  list: () => api.get('/preferences').then((r) => r.data.data),
  update: (studentId, payload) =>
    api.put(`/preferences/${encodeURIComponent(studentId)}`, payload).then((r) => r.data.data)
};

export const allocationApi = {
  list: () => api.get('/allocations').then((r) => r.data.data),
  getById: (id) => api.get(`/allocations/${encodeURIComponent(id)}`).then((r) => r.data.data),
  analytics: () => api.get('/analytics').then((r) => r.data.data)
};

export const algorithmApi = {
  runKuhn: () => api.post('/algorithms/kuhn').then((r) => r.data.data),
  runFordFulkerson: () => api.post('/algorithms/ford-fulkerson').then((r) => r.data.data),
  runMinCostMaxFlow: () => api.post('/algorithms/min-cost-max-flow').then((r) => r.data.data)
};

export const seedApi = {
  seed: (preset = 'small') => api.post('/seed', { preset }).then((r) => r.data.data)
};

