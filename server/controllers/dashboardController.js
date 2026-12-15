const asyncHandler = require('express-async-handler');
const Appointment = require('../models/Appointment');
const Invoice = require('../models/Invoice');
const { getClinicDay } = require('../utils/appointmentSchedule');
const { getChartDays, upcomingFilter, attentionFilter, outstandingInvoiceFilter } = require('../utils/dashboard');
const { canPayDp } = require('../utils/deposit');

const getCharts = async (days, today) => {
  const [result] = await Appointment.aggregate([
    {
      $match: {
        appointmentDate: { $gte: new Date(days[0]), $lte: today.end },
        status: { $in: [...Appointment.BOOKING_STATUSES, 'completed'] },
      },
    },
    {
      $facet: {
        daily: [
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$appointmentDate' } },
              scheduled: { $sum: 1 },
              completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
            },
          },
        ],
        topServices: [
          { $group: { _id: '$serviceId', count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $limit: 5 },
          { $lookup: { from: 'services', localField: '_id', foreignField: '_id', as: 'service' } },
          {
            $project: {
              _id: 0,
              serviceId: '$_id',
              title: { $ifNull: [{ $first: '$service.title' }, 'Layanan dihapus'] },
              count: 1,
            },
          },
        ],
      },
    },
  ]);
  const counts = new Map(result.daily.map((row) => [row._id, row]));
  const trend = days.map((date) => ({
    date,
    scheduled: counts.get(date)?.scheduled ?? 0,
    completed: counts.get(date)?.completed ?? 0,
  }));
  return { trend, topServices: result.topServices };
};

const adminDashboard = asyncHandler(async (req, res) => {
  const today = getClinicDay();
  const { period = '7d' } = req.query;
  const days = getChartDays(period, today);
  const countAttention = async (type) => Appointment.countDocuments(await attentionFilter(type, today));
  const [pending, leaveConflicts, outstandingInvoices, charts] = await Promise.all([
    countAttention('pending'),
    countAttention('leave'),
    Invoice.countDocuments(outstandingInvoiceFilter()),
    getCharts(days, today),
  ]);
  res.json({
    success: true,
    data: {
      today: today.key,
      period,
      startDate: days[0],
      endDate: today.key,
      actions: { pending, leaveConflicts, outstandingInvoices },
      ...charts,
    },
  });
});

const getVisits = async (filter, forPatient = false) => {
  // Old bookings may have a non-midnight timestamp. Only appointmentTime
  // represents the local visit time; sort by the stored calendar day first.
  const person = forPatient ? 'dentistId' : 'patientId';
  const visits = await Appointment.aggregate([
    { $match: filter },
    {
      $project: {
        appointmentDate: { $dateTrunc: { date: '$appointmentDate', unit: 'day' } },
        appointmentTime: 1,
        status: 1,
        serviceId: 1,
        [person]: 1,
        ...(forPatient && { 'downPayment.status': 1, 'downPayment.amount': 1 }),
      },
    },
    { $sort: { appointmentDate: 1, appointmentTime: 1, _id: 1 } },
    ...(forPatient ? [{ $limit: 5 }] : []),
  ]);
  return Appointment.populate(visits, [
    { path: person, select: 'name avatar', options: { lean: true } },
    { path: 'serviceId', select: forPatient ? 'title duration priceRange' : 'title duration', options: { lean: true } },
  ]);
};

const patientDashboard = asyncHandler(async (req, res) => {
  const today = getClinicDay();
  const patientId = req.user._id;
  const filter = { patientId, ...upcomingFilter(today) };
  const [totalCount, upcomingCount, completedCount, visits] = await Promise.all([
    Appointment.countDocuments({ patientId }),
    Appointment.countDocuments(filter),
    Appointment.countDocuments({ patientId, status: 'completed' }),
    getVisits(filter, true),
  ]);
  const upcoming = visits.map((visit) => ({ ...visit, canPayDp: canPayDp(visit) }));
  res.json({
    success: true,
    data: {
      today: today.key,
      totalCount,
      upcomingCount,
      completedCount,
      nextVisit: upcoming[0] ?? null,
      upcoming,
    },
  });
});

const dentistDashboard = asyncHandler(async (req, res) => {
  const today = getClinicDay();
  const dentistId = req.user._id;
  const [upcomingCount, completedCount, appointments] = await Promise.all([
    Appointment.countDocuments({ dentistId, ...upcomingFilter(today) }),
    Appointment.countDocuments({ dentistId, status: 'completed' }),
    getVisits({ dentistId, appointmentDate: { $gte: today.start, $lte: today.end } }),
  ]);
  res.json({
    success: true,
    data: { today: today.key, upcomingCount, completedCount, appointments },
  });
});

module.exports = { adminDashboard, patientDashboard, dentistDashboard };
