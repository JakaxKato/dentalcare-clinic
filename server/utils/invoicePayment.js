const Invoice = require('../models/Invoice');
const ApiError = require('./ApiError');
const { deriveInvoicePaymentStatus } = require('./payment');

// Pure: what DP amount should be applied to the invoice given the appointment's
// downPayment state. Refunds reduce the applied DP; `paid` applies the full
// amount; everything else contributes 0.
const computeAppliedDp = (appointment) => {
  const dpAmount = Math.max(0, Number(appointment.downPayment?.amount) || 0);
  const refundedAmount = Math.max(
    0,
    Number(appointment.downPayment?.refundedAmount) || 0
  );
  if (appointment.downPayment?.status === 'paid') return dpAmount;
  if (appointment.downPayment?.status === 'partially_refunded') {
    return Math.max(0, dpAmount - refundedAmount);
  }
  return 0;
};

const refreshInvoicePaymentStatus = (invoice) => {
  invoice.paymentStatus = deriveInvoicePaymentStatus(invoice.amountPaid, invoice.total);
  if (invoice.paymentStatus === 'paid') {
    invoice.paidAt = invoice.paidAt || new Date();
  } else {
    invoice.paidAt = undefined;
  }
};

// Save only if payment inputs still match the snapshot used to calculate totals.
const matchInvoicePayment = (invoice) => {
  invoice.$where = {
    downPaymentRevision: invoice.downPaymentRevision ?? null,
    amountPaid: invoice.amountPaid || { $in: [0, null] },
    paymentMethod: invoice.paymentMethod || { $in: ['', null] },
    total: invoice.total || { $in: [0, null] },
  };
};

const syncDownPaymentToInvoice = async (appointment) => {
  const target = computeAppliedDp(appointment);
  const revision = appointment.downPayment?.revision ?? 0;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const [invoice, duplicate] = await Invoice.find({ appointmentId: appointment._id }).limit(2);
    if (duplicate) throw new ApiError(503, 'Resolve duplicate invoices before syncing the deposit.');
    if (!invoice || (invoice.downPaymentRevision ?? -1) >= revision) return invoice;
    matchInvoicePayment(invoice);
    const applied = Math.max(0, Number(invoice.downPaymentApplied) || 0);
    invoice.amountPaid = Math.max(0, (Number(invoice.amountPaid) || 0) + target - applied);
    invoice.downPaymentApplied = target;
    invoice.downPaymentRevision = revision;
    if (target > 0 && !invoice.paymentMethod) invoice.paymentMethod = 'Midtrans DP';
    refreshInvoicePaymentStatus(invoice);
    try {
      await invoice.save();
      return invoice;
    } catch (err) {
      if (err.name !== 'DocumentNotFoundError') throw err;
    }
  }
  throw new ApiError(503, 'Invoice is being updated. Retry the notification.');
};

module.exports = { refreshInvoicePaymentStatus, matchInvoicePayment, syncDownPaymentToInvoice, computeAppliedDp };
