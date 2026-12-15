const Appointment = require('../models/Appointment');
const { hasMidtrans } = require('./midtrans');
const { computeDp } = require('./payment');

const getDpAmount = (priceRange) =>
  computeDp(priceRange, Number(process.env.DP_PERCENT || 30), Number(process.env.DP_MIN_AMOUNT || 25000));

// Use the same availability rules for a patient's dashboard and visit history.
const canPayDp = (visit) => Boolean(
  Appointment.BOOKING_STATUSES.includes(visit.status) &&
  visit.serviceId &&
  getDpAmount(visit.serviceId.priceRange) > 0 &&
  !['paid', 'partially_refunded'].includes(visit.downPayment?.status) &&
  (process.env.NODE_ENV !== 'production' || hasMidtrans())
);

module.exports = { getDpAmount, canPayDp };
