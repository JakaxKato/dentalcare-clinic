const asyncHandler = require('express-async-handler');
const { isObjectIdOrHexString } = require('mongoose');
const Invoice = require('../models/Invoice');
const Appointment = require('../models/Appointment');
const Service = require('../models/Service');
const ApiError = require('../utils/ApiError');
const { renderInvoicePdf } = require('../utils/invoicePdf');
const {
  computeAppliedDp,
  matchInvoicePayment,
  refreshInvoicePaymentStatus,
  syncDownPaymentToInvoice,
} = require('../utils/invoicePayment');
const { deriveInvoicePaymentStatus } = require('../utils/payment');
const { outstandingInvoiceFilter } = require('../utils/dashboard');

const recalc = (items, discount = 0, taxRate = 0) => {
  const subtotal = items.reduce((s, it) => s + (Number(it.amount) || 0), 0);
  const afterDiscount = Math.max(0, subtotal - (Number(discount) || 0));
  const tax = Math.round(afterDiscount * (Number(taxRate) || 0) / 100);
  const total = afterDiscount + tax;
  return { subtotal, tax, total };
};

const sanitizeItems = (items = []) =>
  items.map((it) => {
    const quantity = Number(it.quantity) || 1;
    const unitPrice = Number(it.unitPrice) || 0;
    return {
      description: String(it.description || '').trim(),
      quantity,
      unitPrice,
      amount: quantity * unitPrice,
    };
  });

const idOf = (value) => (value?._id || value)?.toString();
const canManageInvoice = (req, inv) =>
  req.user.role === 'admin' ||
  (req.user.role === 'dentist' && idOf(inv.dentistId) === req.user._id.toString());
const canEditInvoicePricing = (req) => req.user.role === 'admin';
const canViewInvoice = (req, inv) =>
  canManageInvoice(req, inv) || idOf(inv.patientId) === req.user._id.toString();
const existingInvoice = () => new ApiError(409, 'Invoice already exists for this appointment');

const saveInvoice = async (invoice) => {
  try {
    await invoice.save();
  } catch (err) {
    if (['DocumentNotFoundError', 'VersionError'].includes(err.name)) {
      throw new ApiError(409, 'Data tagihan telah berubah. Muat ulang dan coba lagi.');
    }
    throw err;
  }
};

// @desc    Create invoice (auto-generate from appointment if items omitted)
// @route   POST /api/invoices
const createInvoice = asyncHandler(async (req, res) => {
  const { appointmentId, items, discount = 0, taxRate = 0, notes = '' } = req.body;
  if (!appointmentId) throw new ApiError(400, 'appointmentId is required');

  const appt = await Appointment.findById(appointmentId).populate('serviceId');
  if (!appt) throw new ApiError(404, 'Appointment not found');
  if (
    req.user.role === 'dentist' &&
    appt.dentistId.toString() !== req.user._id.toString()
  ) {
    throw new ApiError(403, 'Only the assigned dentist can create this invoice');
  }
  if (await Invoice.exists({ appointmentId })) throw existingInvoice();

  let lineItems = sanitizeItems(items);
  if (lineItems.length === 0) {
    const service = appt.serviceId || (await Service.findById(appt.serviceId));
    const fallbackPrice = service?.priceRange?.min || 0;
    lineItems = [
      {
        description: service?.title || 'Treatment',
        quantity: 1,
        unitPrice: fallbackPrice,
        amount: fallbackPrice,
      },
    ];
  }

  const { subtotal, tax, total } = recalc(lineItems, discount, taxRate);
  const invoiceNumber = await Invoice.generateInvoiceNumber();
  const downPaymentApplied = computeAppliedDp(appt);
  const paymentStatus = deriveInvoicePaymentStatus(downPaymentApplied, total);

  let inv;
  try {
    inv = await Invoice.create({
      invoiceNumber,
      appointmentId,
      uniqueForAppointment: true,
      patientId: appt.patientId,
      dentistId: appt.dentistId,
      items: lineItems,
      subtotal,
      discount,
      taxRate,
      tax,
      total,
      amountPaid: downPaymentApplied,
      downPaymentApplied,
      downPaymentRevision: appt.downPayment?.revision ?? 0,
      paymentStatus,
      paymentMethod: downPaymentApplied > 0 ? 'Midtrans DP' : '',
      paidAt: paymentStatus === 'paid' ? new Date() : undefined,
      notes,
    });
  } catch (err) {
    if (err.code === 11000 && err.keyPattern?.appointmentId) throw existingInvoice();
    throw err;
  }

  // If a notification arrived before the invoice was stored, apply its latest snapshot.
  const latest = await Appointment.findById(appointmentId).select('downPayment');
  const synced = latest && await syncDownPaymentToInvoice(latest);
  res.status(201).json({ success: true, data: synced || inv });
});

// @desc    List invoices (with pagination)
// @route   GET /api/invoices
const listInvoices = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === 'patient') filter.patientId = req.user._id;
  else if (req.user.role === 'dentist') filter.dentistId = req.user._id;

  if (req.query.status) filter.paymentStatus = req.query.status;
  if (req.query.patientId && req.user.role === 'admin') filter.patientId = req.query.patientId;
  if (req.query.appointmentId !== undefined) {
    if (!isObjectIdOrHexString(req.query.appointmentId)) throw new ApiError(400, 'ID janji temu tidak valid');
    filter.appointmentId = req.query.appointmentId;
  }
  if (req.query.attention !== undefined) {
    if (req.user.role !== 'admin') throw new ApiError(403, 'Admin only');
    if (req.query.attention !== 'outstanding') throw new ApiError(400, 'Filter tagihan tidak valid');
    filter.$and = [outstandingInvoiceFilter()];
  }

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;
  const total = await Invoice.countDocuments(filter);

  const list = await Invoice.find(filter)
    .populate('patientId', 'name email phone')
    .populate('dentistId', 'name')
    .populate({ path: 'appointmentId', select: 'appointmentDate appointmentTime serviceId', populate: { path: 'serviceId', select: 'title' } })
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit);
  res.json({ success: true, count: total, page, totalPages: Math.ceil(total / limit), data: list });
});

const findInvoiceForView = async (id) =>
  Invoice.findById(id)
    .populate('patientId', 'name email phone address')
    .populate('dentistId', 'name email')
    .populate({ path: 'appointmentId', select: 'appointmentDate appointmentTime serviceId diagnosis', populate: { path: 'serviceId', select: 'title' } });

// @desc    Get invoice
// @route   GET /api/invoices/:id
const getInvoice = asyncHandler(async (req, res) => {
  const inv = await findInvoiceForView(req.params.id);
  if (!inv) throw new ApiError(404, 'Invoice not found');
  if (!canViewInvoice(req, inv)) throw new ApiError(403, 'Not authorized');
  res.json({ success: true, data: inv });
});

// @desc    Update invoice (admin or assigned dentist)
// @route   PUT /api/invoices/:id
const updateInvoice = asyncHandler(async (req, res) => {
  const inv = await Invoice.findById(req.params.id);
  if (!inv) throw new ApiError(404, 'Invoice not found');
  if (!canManageInvoice(req, inv)) throw new ApiError(403, 'Not authorized');
  if (!canEditInvoicePricing(req) &&
      (req.body.items !== undefined || req.body.discount !== undefined || req.body.taxRate !== undefined)) {
    throw new ApiError(403, 'Only admin can update invoice pricing');
  }

  matchInvoicePayment(inv);
  if (req.user.role === 'admin') {
    if (Array.isArray(req.body.items)) inv.items = sanitizeItems(req.body.items);
    if (req.body.discount !== undefined) inv.discount = req.body.discount;
    if (req.body.taxRate !== undefined) inv.taxRate = req.body.taxRate;
  }
  if (req.body.notes !== undefined) inv.notes = req.body.notes;

  const t = recalc(inv.items, inv.discount, inv.taxRate);
  inv.subtotal = t.subtotal;
  inv.tax = t.tax;
  inv.total = t.total;
  refreshInvoicePaymentStatus(inv);

  await saveInvoice(inv);
  res.json({ success: true, data: inv });
});

// @desc    Mark invoice payment (admin)
// @route   PUT /api/invoices/:id/payment
const updatePayment = asyncHandler(async (req, res) => {
  const inv = await Invoice.findById(req.params.id);
  if (!inv) throw new ApiError(404, 'Invoice not found');

  matchInvoicePayment(inv);
  const { amountPaid, paymentMethod, expectedDownPaymentRevision } = req.body;
  if (expectedDownPaymentRevision !== undefined && expectedDownPaymentRevision !== (inv.downPaymentRevision ?? null)) {
    throw new ApiError(409, 'DP tagihan telah berubah. Buka ulang pembayaran.');
  }
  if (amountPaid !== undefined) {
    const nextAmount = Number(amountPaid);
    if (!Number.isFinite(nextAmount) || nextAmount < 0) {
      throw new ApiError(400, 'amountPaid must be a non-negative number');
    }
    if (nextAmount < (Number(inv.downPaymentApplied) || 0)) {
      throw new ApiError(400, 'amountPaid cannot be lower than the applied DP');
    }
    inv.amountPaid = nextAmount;
  }
  if (paymentMethod !== undefined) inv.paymentMethod = paymentMethod;
  refreshInvoicePaymentStatus(inv);

  await saveInvoice(inv);
  res.json({ success: true, data: inv });
});

// @desc    Delete invoice (admin)
// @route   DELETE /api/invoices/:id
const deleteInvoice = asyncHandler(async (req, res) => {
  const inv = await Invoice.findById(req.params.id);
  if (!inv) throw new ApiError(404, 'Invoice not found');
  await inv.deleteOne();
  res.json({ success: true, message: 'Invoice deleted' });
});

// @desc    Download invoice PDF
// @route   GET /api/invoices/:id/pdf
const downloadPdf = asyncHandler(async (req, res) => {
  const inv = await findInvoiceForView(req.params.id);
  if (!inv) throw new ApiError(404, 'Invoice not found');
  if (!canViewInvoice(req, inv)) throw new ApiError(403, 'Not authorized');

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${inv.invoiceNumber}.pdf"`);

  const pdf = renderInvoicePdf(inv, {
    clinicName: process.env.CLINIC_NAME || 'DentalCare Clinic',
    clinicAddress: process.env.CLINIC_ADDRESS || '',
  });
  pdf.pipe(res);
});

module.exports = {
  createInvoice,
  listInvoices,
  getInvoice,
  updateInvoice,
  updatePayment,
  deleteInvoice,
  downloadPdf,
};
