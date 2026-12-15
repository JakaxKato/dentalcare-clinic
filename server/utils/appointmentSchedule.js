const DAY_CODES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DEFAULT_WORKING_HOURS = { start: '09:00', end: '17:00' };
const DEFAULT_AVAILABLE_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const CLINIC_TIME_ZONE = 'Asia/Jakarta';
const clinicClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: CLINIC_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const toMinutes = (time) => {
  if (typeof time !== 'string' || !/^\d{2}:\d{2}$/.test(time)) return NaN;
  const [hours, minutes] = time.split(':').map(Number);
  if (hours > 23 || minutes > 59) return NaN;
  return hours * 60 + minutes;
};

const toTime = (minutes) => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
};

const toDateKey = (input) => {
  if (typeof input === 'string') {
    const match = input.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

const dateRangeUtc = (input) => {
  const key = toDateKey(input);
  if (!key) return null;
  const start = new Date(`${key}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime()) || start.toISOString().slice(0, 10) !== key) return null;
  return {
    key,
    start,
    end: new Date(`${key}T23:59:59.999Z`),
  };
};

const getDateKeyInTimeZone = (date = new Date(), timeZone = CLINIC_TIME_ZONE) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
};

// Visits store a calendar day at UTC midnight and a separate HH:mm in WIB.
// Only timestamps (such as User.createdAt) need the actual midnight instant.
const getClinicDay = (now = new Date()) => ({
  ...dateRangeUtc(getDateKeyInTimeZone(now)),
  time: clinicClock.format(now),
});

const getClinicMonthStart = (dayKey) =>
  new Date(`${dayKey.slice(0, 7)}-01T00:00:00+07:00`);

const getFirstBookableMinute = (dateKey, now = new Date()) =>
  dateKey === getDateKeyInTimeZone(now) ? toMinutes(clinicClock.format(now)) + 1 : 0;

const getDayCode = (input) => {
  const key = toDateKey(input);
  if (!key) return '';
  return DAY_CODES[new Date(`${key}T00:00:00.000Z`).getUTCDay()];
};

const getSchedule = (profile) => ({
  availableDays:
    Array.isArray(profile?.availableDays) && profile.availableDays.length
      ? profile.availableDays
      : DEFAULT_AVAILABLE_DAYS,
  workingHours: {
    start: profile?.workingHours?.start || DEFAULT_WORKING_HOURS.start,
    end: profile?.workingHours?.end || DEFAULT_WORKING_HOURS.end,
  },
});

const isWorkingDay = (profile, date) => {
  const schedule = getSchedule(profile);
  return schedule.availableDays.includes(getDayCode(date));
};

const isWithinWorkingHours = (profile, time, duration = 30) => {
  const schedule = getSchedule(profile);
  const start = toMinutes(schedule.workingHours.start);
  const end = toMinutes(schedule.workingHours.end);
  const appointmentStart = toMinutes(time);
  return (
    Number.isFinite(start) &&
    Number.isFinite(end) &&
    Number.isFinite(appointmentStart) &&
    appointmentStart >= start &&
    appointmentStart + Number(duration || 30) <= end
  );
};

const intervalsOverlap = (startA, durationA, startB, durationB) => {
  const a = toMinutes(startA);
  const b = toMinutes(startB);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return a < b + Number(durationB || 30) && b < a + Number(durationA || 30);
};

const getAppointmentDuration = ({ durationMinutes, serviceId, duration }) => {
  const value = Number(durationMinutes ?? serviceId?.duration ?? duration);
  return Number.isFinite(value) && value > 0 ? Math.min(1440, Math.ceil(value)) : 30;
};

const buildAvailableSlots = ({
  profile,
  date,
  duration = 30,
  appointments = [],
  step = 30,
  earliestMinute = 0,
}) => {
  if (!isWorkingDay(profile, date)) return [];
  const { workingHours } = getSchedule(profile);
  const start = toMinutes(workingHours.start);
  const end = toMinutes(workingHours.end);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return [];

  const slots = [];
  for (let cursor = start; cursor + duration <= end; cursor += step) {
    if (cursor < earliestMinute) continue;
    const time = toTime(cursor);
    const occupied = appointments.some((appt) =>
      intervalsOverlap(
        time,
        duration,
        appt.appointmentTime,
        getAppointmentDuration(appt)
      )
    );
    if (!occupied) slots.push(time);
  }
  return slots;
};

module.exports = {
  DAY_CODES,
  toMinutes,
  toTime,
  toDateKey,
  dateRangeUtc,
  getDateKeyInTimeZone,
  getClinicDay,
  getClinicMonthStart,
  getFirstBookableMinute,
  getDayCode,
  getSchedule,
  isWorkingDay,
  isWithinWorkingHours,
  intervalsOverlap,
  getAppointmentDuration,
  buildAvailableSlots,
};
