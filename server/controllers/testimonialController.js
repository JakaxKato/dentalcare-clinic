const asyncHandler = require('express-async-handler');
const { isObjectIdOrHexString } = require('mongoose');
const Appointment = require('../models/Appointment');
const Testimonial = require('../models/Testimonial');
const ApiError = require('../utils/ApiError');

const listTestimonials = (publicOnly) => asyncHandler(async (req, res) => {
  const filter = publicOnly ? { isApproved: true } : {};
  if (!publicOnly && req.query.status !== undefined) {
    if (!['pending', 'approved'].includes(req.query.status)) {
      throw new ApiError(400, 'Status testimoni tidak valid');
    }
    filter.isApproved = req.query.status === 'approved';
  }
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;
  const total = await Testimonial.countDocuments(filter);
  const query = Testimonial.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit);
  if (publicOnly) query.select('patientName rating message appointmentId createdAt');
  const items = await query.lean();
  const data = publicOnly
    ? items.map(({ appointmentId, ...item }) => ({ ...item, verifiedVisit: Boolean(appointmentId) }))
    : items;
  res.json({ success: true, count: total, page, totalPages: Math.ceil(total / limit), limit, data });
});

const listPublicTestimonials = listTestimonials(true);
const listAdminTestimonials = listTestimonials(false);

// @desc    List testimonials owned by the logged-in user
// @route   GET /api/testimonials/my-testimonials
const listMyTestimonials = asyncHandler(async (req, res) => {
  const items = await Testimonial.find({ patientId: req.user._id })
    .sort({ createdAt: -1 });
  // Check links before population so a deleted visit does not count as a general review.
  const canSubmitGeneral = !items.some((item) => !item.appointmentId);
  await Testimonial.populate(items, { path: 'appointmentId', select: 'appointmentDate appointmentTime' });
  res.json({ success: true, count: items.length, canSubmitGeneral, data: items });
});

// @desc    Completed visits owned by this patient that have no testimonial yet
// @route   GET /api/testimonials/eligible-appointments
const listEligibleAppointments = asyncHandler(async (req, res) => {
  const patientId = req.user._id;
  const { appointmentId } = req.query;
  if (appointmentId !== undefined && !isObjectIdOrHexString(appointmentId)) {
    throw new ApiError(400, 'ID kunjungan tidak valid');
  }
  const reviewedIds = await Testimonial.distinct('appointmentId', { patientId });
  const visits = await Appointment.find({
    patientId,
    status: 'completed',
    _id: appointmentId ? { $eq: appointmentId, $nin: reviewedIds } : { $nin: reviewedIds },
  })
    .select('appointmentDate appointmentTime serviceId dentistId')
    .sort({ appointmentDate: -1, appointmentTime: -1, _id: -1 })
    .limit(50)
    .populate('serviceId', 'title')
    .populate('dentistId', 'name');
  res.json({ success: true, data: visits });
});

const duplicateGeneralReview = () => new ApiError(409, 'Anda sudah mengirim testimoni umum.');

// @desc    Submit a general or completed-visit testimonial for moderation
// @route   POST /api/testimonials
const createTestimonial = asyncHandler(async (req, res) => {
  const { appointmentId, rating, message } = req.body;
  const patientId = req.user._id;
  const generalFeedback = appointmentId === undefined;
  if (generalFeedback) {
    // Unlinked testimonials from before this feature also count toward the limit.
    if (await Testimonial.exists({ patientId, appointmentId: null })) throw duplicateGeneralReview();
  } else if (!await Appointment.exists({ _id: appointmentId, patientId, status: 'completed' })) {
    throw new ApiError(404, 'Kunjungan selesai tidak ditemukan');
  }

  let item;
  try {
    item = await Testimonial.create({
      appointmentId,
      generalFeedback,
      patientId,
      patientName: req.user.name,
      rating,
      message,
      isApproved: false,
    });
  } catch (err) {
    if (err.code === 11000 && err.keyPattern?.appointmentId) {
      throw new ApiError(409, 'Kunjungan ini sudah memiliki testimoni');
    }
    if (err.code === 11000 && err.keyPattern?.patientId) throw duplicateGeneralReview();
    throw err;
  }
  res.status(201).json({
    success: true,
    message: 'Terima kasih! Testimoni Anda menunggu persetujuan admin.',
    data: item,
  });
});

// @desc    Approve / unapprove testimonial (admin)
// @route   PUT /api/testimonials/:id/approve
const approveTestimonial = asyncHandler(async (req, res) => {
  const item = await Testimonial.findById(req.params.id);
  if (!item) throw new ApiError(404, 'Testimonial not found');
  item.isApproved = req.body.isApproved !== undefined ? !!req.body.isApproved : true;
  await item.save();
  res.json({ success: true, data: item });
});

// @desc    Delete testimonial (admin or owner if still pending)
// @route   DELETE /api/testimonials/:id
const deleteTestimonial = asyncHandler(async (req, res) => {
  const item = await Testimonial.findById(req.params.id);
  if (!item) throw new ApiError(404, 'Testimonial not found');
  const isAdmin = req.user.role === 'admin';
  const isOwner = item.patientId && String(item.patientId) === String(req.user._id);
  if (!isAdmin && !(isOwner && !item.isApproved)) {
    throw new ApiError(403, 'Not allowed to delete this testimonial');
  }
  const filter = isAdmin ? { _id: item._id } : { _id: item._id, patientId: req.user._id, isApproved: false };
  const { deletedCount } = await Testimonial.deleteOne(filter);
  if (!deletedCount) throw new ApiError(409, 'Status testimoni sudah berubah. Muat ulang halaman.');
  res.json({ success: true, message: 'Testimonial deleted' });
});

module.exports = {
  listPublicTestimonials,
  listAdminTestimonials,
  listMyTestimonials,
  listEligibleAppointments,
  createTestimonial,
  approveTestimonial,
  deleteTestimonial,
};
