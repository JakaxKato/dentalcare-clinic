const Appointment = require('../models/Appointment');
const DentistLeave = require('../models/DentistLeave');
const ApiError = require('./ApiError');
const { dateRangeUtc, getClinicDay, toDateKey } = require('./appointmentSchedule');

const getChartDays = (period, today) => {
  if (!['7d', '30d', 'month'].includes(period)) {
    throw new ApiError(400, 'Periode dashboard tidak valid');
  }
  const days = period === 'month' ? today.start.getUTCDate() : parseInt(period, 10);
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(today.start);
    date.setUTCDate(date.getUTCDate() - days + 1 + i);
    return toDateKey(date);
  });
};

const upcomingFilter = (today) => ({
  status: { $in: Appointment.BOOKING_STATUSES },
  $or: [
    { appointmentDate: { $gt: today.end } },
    {
      appointmentDate: { $gte: today.start, $lte: today.end },
      appointmentTime: { $gte: today.time },
    },
  ],
});

// Reuse these exact predicates for the dashboard counts and their paginated lists.
const attentionFilter = async (attention, today = getClinicDay()) => {
  if (attention === 'pending') {
    return { status: 'pending', appointmentDate: { $gte: today.start } };
  }
  if (attention !== 'leave') throw new ApiError(400, 'Filter janji temu tidak valid');

  const leaves = await DentistLeave.find({ endDate: { $gte: today.start } })
    .select('dentistId startDate endDate').lean();
  if (!leaves.length) return { _id: { $in: [] } };
  return {
    status: { $in: Appointment.BOOKING_STATUSES },
    $or: leaves.map(({ dentistId, startDate, endDate }) => ({
      dentistId,
      appointmentDate: {
        $gte: startDate < today.start ? today.start : startDate,
        $lte: dateRangeUtc(endDate).end,
      },
    })),
  };
};

const outstandingInvoiceFilter = () => ({
  paymentStatus: { $in: ['unpaid', 'partial'] },
  $expr: { $gt: ['$total', { $ifNull: ['$amountPaid', 0] }] },
});

module.exports = { getChartDays, upcomingFilter, attentionFilter, outstandingInvoiceFilter };
