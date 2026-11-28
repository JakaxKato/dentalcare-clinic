const Appointment = require('../models/Appointment');
const { dateRangeUtc, getAppointmentDuration, getDateKeyInTimeZone, toMinutes } = require('./appointmentSchedule');

const bookingReservation = (dateKey, time, duration) => {
  const start = toMinutes(time);
  // Historical rows may extend beyond clinic hours. Keep the reservation within its stored day.
  const length = Math.min(duration, 1440 - start);
  return {
    durationMinutes: duration,
    reservationDay: dateKey,
    reservedMinutes: Array.from({ length }, (_, offset) => start + offset),
  };
};

const isReservationConflict = (err) => err.code === 11000 && Boolean(err.keyPattern?.reservedMinutes);

const migrateLegacyBookings = async () => {
  const { start } = dateRangeUtc(getDateKeyInTimeZone());
  const active = { $in: Appointment.BOOKING_STATUSES };
  const missingDuration = { $exists: false };
  const legacy = Appointment.find({
    appointmentDate: { $gte: start },
    status: active,
    durationMinutes: missingDuration,
  })
    .select('appointmentDate appointmentTime serviceId')
    .sort({ appointmentDate: 1, appointmentTime: 1, _id: 1 })
    .populate('serviceId', 'duration')
    .lean()
    .cursor();

  const result = { migrated: 0, conflicts: 0, invalidTimes: 0 };
  for await (const visit of legacy) {
    const filter = {
      _id: visit._id,
      status: active,
      appointmentDate: visit.appointmentDate,
      appointmentTime: visit.appointmentTime,
      durationMinutes: missingDuration,
    };
    const durationMinutes = getAppointmentDuration(visit);
    if (!Number.isFinite(toMinutes(visit.appointmentTime))) {
      const update = await Appointment.updateOne(filter, { $set: { durationMinutes } });
      result.invalidTimes += update.modifiedCount;
      continue;
    }

    const reservation = bookingReservation(dateRangeUtc(visit.appointmentDate).key, visit.appointmentTime, durationMinutes);
    try {
      const update = await Appointment.updateOne(filter, { $set: reservation });
      result.migrated += update.modifiedCount;
    } catch (err) {
      if (!isReservationConflict(err)) throw err;
      // Preserve a preexisting overlap and keep it in the availability query.
      const update = await Appointment.updateOne(filter, { $set: { durationMinutes } });
      result.conflicts += update.modifiedCount;
    }
  }
  return result;
};

module.exports = { bookingReservation, isReservationConflict, migrateLegacyBookings };
