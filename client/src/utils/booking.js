import { formatDate, getClinicDateKey } from './format.js';

export function initialBooking(params, saved, today = getClinicDateKey()) {
  const dentistId = params.get('dentist') || saved?.dentistId || '';
  const serviceId = params.get('service') || saved?.serviceId || '';
  const keepDate = saved?.appointmentDate >= today && saved.dentistId === dentistId && saved.serviceId === serviceId;
  return {
    dentistId,
    serviceId,
    appointmentDate: keepDate ? saved.appointmentDate : '',
    appointmentTime: keepDate ? saved.appointmentTime || '' : '',
    complaint: '',
  };
}

// Never carry medical notes through login or registration in browser history.
export function bookingReturnState({ dentistId, serviceId, appointmentDate }, validTime) {
  return {
    from: '/appointment',
    booking: { dentistId, serviceId, appointmentDate, appointmentTime: validTime },
  };
}

export function updateBooking(form, name, value) {
  const resetTime = ['dentistId', 'serviceId', 'appointmentDate'].includes(name);
  return { ...form, [name]: value, ...(resetTime ? { appointmentTime: '' } : {}) };
}

export function reconcileTime(form, slots) {
  return form.appointmentTime && !slots.includes(form.appointmentTime)
    ? { ...form, appointmentTime: '' }
    : form;
}

export const formatVisitDate = (date) =>
  formatDate(date, { dateStyle: 'long', timeZone: 'Asia/Jakarta' });
