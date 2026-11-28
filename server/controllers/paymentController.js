const asyncHandler = require('express-async-handler');
const { randomBytes } = require('node:crypto');
const Appointment = require('../models/Appointment');
const ApiError = require('../utils/ApiError');
const { hasMidtrans, getSnap, getTransactionStatus } = require('../utils/midtrans');
const {
  computeDp,
  hasValidSignature,
  mapMidtransStatus,
} = require('../utils/payment');
const { syncDownPaymentToInvoice } = require('../utils/invoicePayment');

const DEFAULT_DP_PERCENT = Number(process.env.DP_PERCENT || 30);
const MIN_DP_AMOUNT = Number(process.env.DP_MIN_AMOUNT || 25000);
const getDpAmount = (priceRange) =>
  computeDp(priceRange, DEFAULT_DP_PERCENT, MIN_DP_AMOUNT);
const isProductionRuntime = () => process.env.NODE_ENV === 'production';

const updateDeposit = (appt, changes, bookingFilter = {}) => Appointment.findOneAndUpdate(
  {
    _id: appt._id,
    'downPayment.orderId': appt.downPayment.orderId || { $in: ['', null] },
    'downPayment.revision': appt.downPayment.revision ?? null,
    ...bookingFilter,
  },
  {
    $set: {
      ...Object.fromEntries(Object.entries(changes).map(([key, value]) => [`downPayment.${key}`, value])),
      'downPayment.revision': (appt.downPayment.revision ?? 0) + 1,
    },
  },
  { new: true, runValidators: true }
);

// @desc    Create DP Snap token for an appointment (patient)
// @route   POST /api/payments/appointment/:id/dp
const createDpTransaction = asyncHandler(async (req, res) => {
  const appt = await Appointment.findById(req.params.id)
    .populate('serviceId', 'title priceRange')
    .populate('patientId', 'name email phone');
  if (!appt) throw new ApiError(404, 'Appointment not found');

  const isOwner = appt.patientId._id.toString() === req.user._id.toString();
  if (!isOwner) throw new ApiError(403, 'Not authorized for this appointment');
  if (['paid', 'partially_refunded'].includes(appt.downPayment.status)) {
    throw new ApiError(400, 'DP for this appointment has already been applied');
  }
  if (!Appointment.BOOKING_STATUSES.includes(appt.status)) {
    throw new ApiError(400, 'DP only allowed for pending/confirmed appointments');
  }

  const isProduction = process.env.MIDTRANS_IS_PRODUCTION === 'true';
  if (appt.downPayment.status === 'pending' && appt.downPayment.snapToken) {
    return res.json({
      success: true,
      data: {
        snapToken: appt.downPayment.snapToken,
        orderId: appt.downPayment.orderId,
        amount: appt.downPayment.amount,
        clientKey: process.env.MIDTRANS_CLIENT_KEY || null,
        isProduction,
      },
    });
  }

  const amount = getDpAmount(appt.serviceId?.priceRange);
  const orderId = `DP-${appt._id}-${Date.now()}-${randomBytes(4).toString('hex')}`;
  const clientOrigin = process.env.CLIENT_URL?.split(',')[0]?.trim();
  const params = {
    transaction_details: { order_id: orderId, gross_amount: amount },
    item_details: [
      {
        id: appt.serviceId._id.toString(),
        price: amount,
        quantity: 1,
        name: `DP - ${appt.serviceId.title}`.slice(0, 50),
      },
    ],
    customer_details: {
      first_name: appt.patientId.name,
      email: appt.patientId.email,
      phone: appt.patientId.phone || '',
    },
  };
  if (clientOrigin) {
    params.callbacks = { finish: `${clientOrigin}/patient/appointments` };
  }

  let snapToken = '';
  let redirectUrl = '';
  if (hasMidtrans()) {
    const tx = await getSnap().createTransaction(params);
    snapToken = tx.token;
    redirectUrl = tx.redirect_url;
  } else {
    if (isProductionRuntime()) {
      throw new ApiError(503, 'Midtrans is not configured');
    }
    console.log('[midtrans] keys not set - returning a development transaction token.');
    snapToken = `DEV-${orderId}`;
  }

  const pending = await updateDeposit(appt, {
    amount,
    status: 'pending',
    orderId,
    snapToken,
    provider: 'midtrans',
    transactionId: '',
    refundedAmount: 0,
    paidAt: null,
  }, { status: { $in: Appointment.BOOKING_STATUSES } });
  if (!pending) throw new ApiError(409, 'Status appointment atau pembayaran telah berubah. Coba lagi.');

  res.json({
    success: true,
    data: {
      snapToken,
      redirectUrl,
      orderId,
      amount,
      clientKey: process.env.MIDTRANS_CLIENT_KEY || null,
      isProduction,
    },
  });
});

// @desc    DEV-only manual confirm
// @route   POST /api/payments/appointment/:id/dp/confirm
const confirmDpDev = asyncHandler(async (req, res) => {
  if (isProductionRuntime()) {
    throw new ApiError(403, 'Development payment confirmation is disabled in production');
  }
  if (hasMidtrans()) throw new ApiError(400, 'Use Midtrans notification webhook');

  const appt = await Appointment.findById(req.params.id);
  if (!appt) throw new ApiError(404, 'Appointment not found');

  const isOwnerOrAdmin =
    req.user.role === 'admin' || appt.patientId.toString() === req.user._id.toString();
  if (!isOwnerOrAdmin) throw new ApiError(403, 'Not authorized');
  if (!appt.downPayment.amount || appt.downPayment.status !== 'pending') {
    throw new ApiError(400, 'Create a DP transaction before confirming it');
  }

  const paid = await updateDeposit(appt, {
    status: 'paid',
    paidAt: new Date(),
    refundedAmount: 0,
    transactionId: `DEV-TX-${Date.now()}`,
  });
  if (!paid) throw new ApiError(409, 'Status pembayaran telah berubah. Coba lagi.');
  await syncDownPaymentToInvoice(paid);

  res.json({ success: true, data: paid.downPayment });
});

const canApplyProviderStatus = (current, next, providerStatus) => {
  if (current === 'refunded') return next === 'refunded';
  if (current === 'partially_refunded') return ['partially_refunded', 'refunded'].includes(next);
  if (current === 'paid' && ['pending', 'failed', 'expired'].includes(next)) {
    // A capture may be cancelled by the provider before it settles.
    return providerStatus === 'cancel';
  }
  return true;
};

const getVerifiedStatus = async (orderId, amount) => {
  let status;
  try {
    status = await getTransactionStatus(orderId);
  } catch {
    throw new ApiError(503, 'Unable to verify payment with Midtrans');
  }
  if (status?.order_id !== orderId || Number(status.gross_amount) !== amount ||
      (status.currency && status.currency !== 'IDR') ||
      typeof status.transaction_status !== 'string') {
    throw new ApiError(503, 'Unable to verify payment details with Midtrans');
  }
  return status;
};

const changesFromProvider = (current, provider) => {
  const status = mapMidtransStatus(provider);
  if (!status || !canApplyProviderStatus(current.status, status, provider.transaction_status)) {
    return null;
  }

  let refundedAmount = 0;
  if (status === 'refunded') refundedAmount = current.amount;
  if (status === 'partially_refunded') {
    const refund = Number(provider.refund_amount);
    if (!Number.isSafeInteger(refund) || refund <= 0 || refund > current.amount) {
      throw new ApiError(503, 'Unable to verify refund amount with Midtrans');
    }
    refundedAmount = Math.max(current.refundedAmount, refund);
  }
  const receivedPayment = ['paid', 'partially_refunded', 'refunded'].includes(status);
  const paidAt = current.paidAt || (receivedPayment ? new Date() : null);
  const transactionId = provider.transaction_id || current.transactionId;
  if (status === current.status && refundedAmount === current.refundedAmount &&
      paidAt === current.paidAt && transactionId === current.transactionId) return null;
  return { status, refundedAmount, paidAt, transactionId };
};

// @desc    Midtrans webhook notification
// @route   POST /api/payments/notification
const handleNotification = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const { order_id, status_code, gross_amount, signature_key } = body;
  const serverKey = process.env.MIDTRANS_SERVER_KEY || '';

  if (!serverKey) {
    return res.status(503).json({ success: false, message: 'Midtrans is not configured' });
  }
  if (![order_id, status_code, gross_amount, signature_key].every((value) => typeof value === 'string' && value)) {
    return res.status(400).json({ success: false, message: 'Incomplete notification payload' });
  }
  if (!hasValidSignature(body, serverKey)) {
    return res.status(401).json({ success: false, message: 'Invalid signature' });
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const appt = await Appointment.findOne({ 'downPayment.orderId': order_id });
    if (!appt) throw new ApiError(404, 'Appointment not found');
    if (Number(gross_amount) !== appt.downPayment.amount) {
      throw new ApiError(400, 'Payment amount mismatch');
    }

    const provider = await getVerifiedStatus(order_id, appt.downPayment.amount);
    const changes = changesFromProvider(appt.downPayment, provider);
    const updated = changes ? await updateDeposit(appt, changes) : appt;
    if (!updated) continue;
    // Even a duplicate can finish synchronization after a previous failure.
    await syncDownPaymentToInvoice(updated);
    return res.json({ success: true });
  }
  throw new ApiError(503, 'Payment is being updated. Retry the notification.');
});

// @desc    Get DP status for an appointment
// @route   GET /api/payments/appointment/:id/dp
const getDpStatus = asyncHandler(async (req, res) => {
  const appt = await Appointment.findById(req.params.id).populate(
    'serviceId',
    'priceRange title'
  );
  if (!appt) throw new ApiError(404, 'Appointment not found');

  const isAllowed =
    req.user.role === 'admin' ||
    appt.patientId.toString() === req.user._id.toString() ||
    appt.dentistId.toString() === req.user._id.toString();
  if (!isAllowed) throw new ApiError(403, 'Not authorized');

  res.json({
    success: true,
    data: {
      downPayment: appt.downPayment,
      suggestedAmount: getDpAmount(appt.serviceId?.priceRange),
      clientKey: process.env.MIDTRANS_CLIENT_KEY || null,
      midtransEnabled: hasMidtrans(),
      isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
    },
  });
});

module.exports = {
  createDpTransaction,
  confirmDpDev,
  handleNotification,
  getDpStatus,
};
