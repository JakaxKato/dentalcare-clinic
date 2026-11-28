const toCalendarTime = (date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');

export const getAppointmentCalendarLink = (appointment, now = new Date()) => {
  if (appointment?.status !== 'confirmed' || !/^[a-f0-9]{24}$/i.test(appointment._id)) return null;

  const dateKey = appointment.appointmentDate?.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(appointment.appointmentTime)) return null;

  // The API stores a calendar date and a separate local time in Jakarta (UTC+07).
  const start = new Date(`${dateKey}T${appointment.appointmentTime}:00+07:00`);
  if (!Number.isFinite(start.getTime()) || start <= now) return null;

  const duration = Number(appointment.durationMinutes ?? appointment.serviceId?.duration);
  const end = new Date(start.getTime() + (Number.isFinite(duration) && duration > 0 ? duration : 30) * 60_000);
  const calendar = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DentalCare//Appointments//ID',
    'BEGIN:VEVENT',
    `UID:${appointment._id}@smiledental.my.id`,
    `DTSTAMP:${toCalendarTime(now)}`,
    `DTSTART:${toCalendarTime(start)}`,
    `DTEND:${toCalendarTime(end)}`,
    'SUMMARY:Janji temu DentalCare',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');

  return `data:text/calendar;charset=utf-8,${encodeURIComponent(calendar)}`;
};
