import api from './api';

export async function getVisitDashboard(role, signal) {
  const { data } = await api.get(`/dashboard/${role}`, { signal });
  const summary = data?.data;
  const visits = role === 'patient' ? summary?.upcoming : summary?.appointments;
  if (!summary?.today || !Array.isArray(visits)) {
    throw new Error('Respons jadwal tidak valid.');
  }
  return summary;
}
