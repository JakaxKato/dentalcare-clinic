const asyncHandler = require("express-async-handler");
const Appointment = require("../models/Appointment");
const User = require("../models/User");
const Service = require("../models/Service");
const DentistProfile = require("../models/DentistProfile");
const ApiError = require("../utils/ApiError");
const DentistLeave = require("../models/DentistLeave");
const { runReminderJob } = require("../utils/reminderJob");
const { dentistHasPatientRelation } = require("../utils/accessPolicy");
const { attentionFilter } = require("../utils/dashboard");
const { canTransition, getTransitionPermissions } = require("../utils/appointmentStatus");
const { bookingReservation, isReservationConflict } = require("../utils/bookingReservations");
const {
  toMinutes,
  dateRangeUtc,
  getDateKeyInTimeZone,
  getClinicDay,
  getClinicMonthStart,
  getFirstBookableMinute,
  getSchedule,
  isWorkingDay,
  isWithinWorkingHours,
  intervalsOverlap,
  getAppointmentDuration,
  buildAvailableSlots,
} = require("../utils/appointmentSchedule");

const slotConflict = () => new ApiError(409, "Selected time slot is not available for this dentist");

const writeBooking = async (write) => {
  try {
    return await write();
  } catch (err) {
    if (isReservationConflict(err)) throw slotConflict();
    throw err;
  }
};

const getBookableRange = (date, now) => {
  const range = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && dateRangeUtc(date);
  if (!range) throw new ApiError(400, "Tanggal appointment tidak valid");
  if (range.key < getDateKeyInTimeZone(now)) {
    throw new ApiError(400, "Tanggal appointment sudah lewat");
  }
  return range;
};

const loadScheduleContext = async ({
  dentistId,
  serviceId,
  appointmentDate,
  excludeAppointmentId,
  durationMinutes,
}) => {
  const now = new Date();
  const range = getBookableRange(appointmentDate, now);

  const [dentist, profile, service, leaveBlock] = await Promise.all([
    User.findOne({ _id: dentistId, role: "dentist", isActive: true }),
    DentistProfile.findOne({ userId: dentistId }),
    Service.findOne({ _id: serviceId, isActive: true }),
    DentistLeave.exists({
      dentistId,
      startDate: { $lte: range.end },
      endDate: { $gte: range.start },
    }),
  ]);
  if (!dentist) throw new ApiError(404, "Dentist not found or inactive");
  if (!service) throw new ApiError(404, "Service not found or inactive");

  const filter = {
    dentistId,
    appointmentDate: { $gte: range.start, $lte: range.end },
    status: { $in: Appointment.BOOKING_STATUSES },
  };
  if (excludeAppointmentId) filter._id = { $ne: excludeAppointmentId };

  const appointments = leaveBlock
    ? []
    : await Appointment.find(filter)
        .select("appointmentTime durationMinutes serviceId")
        .populate("serviceId", "duration");

  return {
    profile,
    duration: getAppointmentDuration({ durationMinutes, serviceId: service }),
    appointments,
    range,
    leaveBlock,
    earliestMinute: getFirstBookableMinute(range.key, now),
  };
};

const assertSlotAvailable = (context, time) => {
  const { profile, duration, appointments, range, leaveBlock, earliestMinute } = context;
  if (leaveBlock) {
    throw new ApiError(409, "Dokter sedang tidak praktik pada tanggal tersebut");
  }
  if (!isWorkingDay(profile, range.key)) {
    throw new ApiError(400, "Dentist is not available on the selected day");
  }
  if (toMinutes(time) < earliestMinute) {
    throw new ApiError(400, "Jam appointment sudah lewat");
  }
  if (!isWithinWorkingHours(profile, time, duration)) {
    throw new ApiError(
      400,
      "Selected time is outside the dentist working hours",
    );
  }
  const conflict = appointments.some((appt) =>
    intervalsOverlap(
      time,
      duration,
      appt.appointmentTime,
      getAppointmentDuration(appt),
    ),
  );
  if (conflict) throw slotConflict();
};

const availabilityResponse = (context) => {
  const { leaveBlock, profile, duration, appointments, earliestMinute } = context;
  const date = context.range.key;
  return {
    date,
    slots: leaveBlock ? [] : buildAvailableSlots({ profile, date, duration, appointments, earliestMinute }),
    duration,
    schedule: getSchedule(profile),
    leaveBlock: Boolean(leaveBlock),
  };
};

// @desc    Public available slots for a dentist, date, and service
// @route   GET /api/appointments/availability
const getAvailability = asyncHandler(async (req, res) => {
  const { dentistId, serviceId, date } = req.query;
  if (!dentistId || !serviceId || !date) {
    throw new ApiError(400, "dentistId, serviceId, and date are required");
  }
  const context = await loadScheduleContext({ dentistId, serviceId, appointmentDate: date });
  res.json({ success: true, data: availabilityResponse(context) });
});

// @desc    Create appointment (patient)
// @route   POST /api/appointments
const createAppointment = asyncHandler(async (req, res) => {
  const {
    dentistId,
    serviceId,
    appointmentDate,
    appointmentTime,
    complaint,
    patientId: requestedPatientId,
  } = req.body;
  const patientId =
    req.user.role === "admin" ? requestedPatientId : req.user._id;
  if (!patientId)
    throw new ApiError(
      400,
      "patientId is required when admin creates an appointment",
    );
  if (req.user.role === "admin") {
    const patient = await User.findOne({
      _id: patientId,
      role: "patient",
      isActive: true,
    });
    if (!patient) throw new ApiError(404, "Patient not found or inactive");
  }

  const context = await loadScheduleContext({
    dentistId,
    serviceId,
    appointmentDate,
  });
  assertSlotAvailable(context, appointmentTime);

  const appt = await writeBooking(() => Appointment.create({
    patientId,
    dentistId,
    serviceId,
    appointmentDate: context.range.start,
    appointmentTime,
    ...bookingReservation(context.range.key, appointmentTime, context.duration),
    complaint,
    status: "pending",
  }));

  res.status(201).json({ success: true, data: appt });
});

// @desc    List appointments (admin: all; dentist: assigned only)
// @route   GET /api/appointments
const listAppointments = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === "dentist") filter.dentistId = req.user._id;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.date) {
    const range = dateRangeUtc(req.query.date);
    if (!range) throw new ApiError(400, "Invalid date filter");
    filter.appointmentDate = { $gte: range.start, $lte: range.end };
  }
  if (req.query.dentistId && req.user.role === "admin")
    filter.dentistId = req.query.dentistId;
  if (req.query.attention !== undefined) {
    if (req.user.role !== "admin") throw new ApiError(403, "Admin only");
    filter.$and = [await attentionFilter(req.query.attention)];
  }

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;
  const total = await Appointment.countDocuments(filter);

  const appts = await Appointment.find(filter)
    .populate("patientId", "name email phone avatar")
    .populate("dentistId", "name email avatar")
    .populate("serviceId", "title slug duration priceRange")
    .sort({ appointmentDate: 1, appointmentTime: 1, _id: 1 })
    .skip(skip)
    .limit(limit);

  res.json({
    success: true,
    count: total,
    page,
    totalPages: Math.ceil(total / limit),
    data: appts,
  });
});

// @desc    Patient's own appointments
// @route   GET /api/appointments/my-appointments
const myAppointments = asyncHandler(async (req, res) => {
  const filter = { patientId: req.user._id };
  if (req.query.status !== undefined) {
    if (!Appointment.APPOINTMENT_STATUSES.includes(req.query.status)) {
      throw new ApiError(400, "Status appointment tidak valid");
    }
    filter.status = req.query.status;
  }
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;
  const total = await Appointment.countDocuments(filter);

  const appts = await Appointment.find(filter)
    .populate("dentistId", "name email avatar")
    .populate("serviceId", "title slug duration priceRange")
    .sort({ appointmentDate: -1, appointmentTime: -1, _id: -1 })
    .skip(skip)
    .limit(limit);
  res.json({
    success: true,
    count: total,
    page,
    totalPages: Math.ceil(total / limit),
    data: appts,
  });
});

// @desc    Get single appointment
// @route   GET /api/appointments/:id
const getAppointment = asyncHandler(async (req, res) => {
  const appt = await Appointment.findById(req.params.id)
    .populate("patientId", "name email phone avatar")
    .populate("dentistId", "name email avatar")
    .populate("serviceId", "title slug duration priceRange");
  if (!appt) throw new ApiError(404, "Appointment not found");

  const isOwner =
    req.user.role === "admin" ||
    (req.user.role === "patient" && appt.patientId?._id.equals(req.user._id)) ||
    (req.user.role === "dentist" && appt.dentistId?._id.equals(req.user._id));
  if (!isOwner)
    throw new ApiError(403, "Not authorized to view this appointment");

  res.json({ success: true, data: appt });
});

// @desc    Update appointment status
// @route   PUT /api/appointments/:id/status
const updateStatus = asyncHandler(async (req, res) => {
  const { status, diagnosis, treatmentNotes, recommendation } = req.body;
  if (!status) throw new ApiError(400, "status is required");

  const appt = await Appointment.findById(req.params.id);
  if (!appt) throw new ApiError(404, "Appointment not found");

  const perms = getTransitionPermissions({
    role: req.user.role,
    appt,
    currentUserId: req.user._id,
  });
  if (!perms.isAdmin && !perms.isAssignedDentist && !perms.isOwningPatient) {
    throw new ApiError(403, "Not authorized to update this appointment");
  }
  if (!canTransition(appt.status, status)) {
    throw new ApiError(
      400,
      `Cannot transition from ${appt.status} to ${status}`,
    );
  }

  if (status === "confirmed" && !perms.canConfirm) {
    throw new ApiError(403, "Only admin or assigned dentist can confirm appointments");
  }
  if (status === "completed" && !perms.canComplete) {
    throw new ApiError(403, "Only admin or assigned dentist can complete appointments");
  }
  if (status === "cancelled") {
    if (!perms.canCancel) throw new ApiError(403, "Not authorized to cancel this appointment");
    if (perms.isOwningPatient && appt.status !== "pending") {
      throw new ApiError(400, "Patients can only cancel pending appointments");
    }
  }

  const hasClinicalUpdates =
    diagnosis !== undefined ||
    treatmentNotes !== undefined ||
    recommendation !== undefined;
  if (hasClinicalUpdates && !perms.canEditClinicalNotes) {
    throw new ApiError(403, "Only admin or assigned dentist can update clinical notes");
  }

  const updates = { status };
  if (perms.isAdmin || perms.isAssignedDentist) {
    if (diagnosis !== undefined) updates.diagnosis = diagnosis;
    if (treatmentNotes !== undefined) updates.treatmentNotes = treatmentNotes;
    if (recommendation !== undefined) updates.recommendation = recommendation;
  }

  const updated = await Appointment.findOneAndUpdate(
    { _id: appt._id, status: appt.status },
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!updated) throw new ApiError(409, "Status appointment telah berubah. Muat ulang dan coba lagi.");
  res.json({ success: true, data: updated });
});

const findReschedulableAppointment = async (id, user) => {
  const appt = await Appointment.findById(id);
  if (!appt) throw new ApiError(404, "Appointment not found");

  const isAdmin = user.role === "admin";
  const isDentist =
    user.role === "dentist" &&
    appt.dentistId.toString() === user._id.toString();
  if (!isAdmin && !isDentist) {
    throw new ApiError(
      403,
      "Only admin or the assigned dentist can reschedule",
    );
  }
  if (!Appointment.BOOKING_STATUSES.includes(appt.status)) {
    throw new ApiError(
      400,
      "Only pending or confirmed appointments can be rescheduled",
    );
  }
  return appt;
};

const loadRescheduleContext = (appt, appointmentDate) =>
  loadScheduleContext({
    dentistId: appt.dentistId,
    serviceId: appt.serviceId,
    appointmentDate,
    excludeAppointmentId: appt._id,
    durationMinutes: appt.durationMinutes,
  });

const getRescheduleAvailability = asyncHandler(async (req, res) => {
  const appt = await findReschedulableAppointment(req.params.id, req.user);
  const context = await loadRescheduleContext(appt, req.query.date);
  res.json({ success: true, data: availabilityResponse(context) });
});

// @desc    Reschedule appointment (admin or assigned dentist)
// @route   PUT /api/appointments/:id/reschedule
const rescheduleAppointment = asyncHandler(async (req, res) => {
  const { appointmentDate, appointmentTime } = req.body;
  if (!appointmentDate || !appointmentTime) {
    throw new ApiError(400, "appointmentDate and appointmentTime are required");
  }

  const appt = await findReschedulableAppointment(req.params.id, req.user);
  const context = await loadRescheduleContext(appt, appointmentDate);
  assertSlotAvailable(context, appointmentTime);

  const updated = await writeBooking(() => Appointment.findOneAndUpdate(
    {
      _id: appt._id,
      status: appt.status,
      appointmentDate: appt.appointmentDate,
      appointmentTime: appt.appointmentTime,
    },
    {
      $set: {
        appointmentDate: context.range.start,
        appointmentTime,
        ...bookingReservation(context.range.key, appointmentTime, context.duration),
        reminderSentAt: null,
        reminderLastAttemptAt: null,
        reminderError: "",
      },
    },
    { new: true, runValidators: true },
  ));
  if (!updated) throw new ApiError(409, "Jadwal appointment telah berubah. Muat ulang dan coba lagi.");
  res.json({ success: true, data: updated });
});

// @desc    Delete appointment (admin)
// @route   DELETE /api/appointments/:id
const deleteAppointment = asyncHandler(async (req, res) => {
  const appt = await Appointment.findById(req.params.id);
  if (!appt) throw new ApiError(404, "Appointment not found");
  await appt.deleteOne();
  res.json({ success: true, message: "Appointment deleted" });
});

// @desc    Stats for admin dashboard
// @route   GET /api/appointments/stats
const stats = asyncHandler(async (_req, res) => {
  const now = new Date();
  const todayRange = getClinicDay(now);
  const [
    totalAppointments,
    pending,
    confirmed,
    completed,
    cancelled,
    todayCount,
    newPatientsThisMonth,
    topServices,
    topDentists,
  ] = await Promise.all([
    Appointment.countDocuments(),
    Appointment.countDocuments({ status: "pending" }),
    Appointment.countDocuments({ status: "confirmed" }),
    Appointment.countDocuments({ status: "completed" }),
    Appointment.countDocuments({ status: "cancelled" }),
    Appointment.countDocuments({
      appointmentDate: { $gte: todayRange.start, $lte: todayRange.end },
    }),
    User.countDocuments({
      role: "patient",
      createdAt: {
        $gte: getClinicMonthStart(todayRange.key),
        $lte: now,
      },
    }),
    Appointment.aggregate([
      { $group: { _id: "$serviceId", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "services",
          localField: "_id",
          foreignField: "_id",
          as: "service",
        },
      },
      { $unwind: "$service" },
      {
        $project: {
          _id: 0,
          serviceId: "$_id",
          title: "$service.title",
          count: 1,
        },
      },
    ]),
    Appointment.aggregate([
      { $group: { _id: "$dentistId", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "dentist",
        },
      },
      { $unwind: "$dentist" },
      {
        $project: {
          _id: 0,
          dentistId: "$_id",
          name: "$dentist.name",
          count: 1,
        },
      },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      totalAppointments,
      byStatus: { pending, confirmed, completed, cancelled },
      todayCount,
      newPatientsThisMonth,
      topServices,
      topDentists,
    },
  });
});

// @desc    Update odontogram for an appointment (admin or assigned dentist)
// @route   PUT /api/appointments/:id/odontogram
const updateOdontogram = asyncHandler(async (req, res) => {
  const { odontogram } = req.body;
  if (!Array.isArray(odontogram)) {
    throw new ApiError(400, "odontogram must be an array");
  }

  const appt = await Appointment.findById(req.params.id);
  if (!appt) throw new ApiError(404, "Appointment not found");

  const isAdmin = req.user.role === "admin";
  const isDentist =
    req.user.role === "dentist" &&
    appt.dentistId.toString() === req.user._id.toString();
  if (!isAdmin && !isDentist) {
    throw new ApiError(
      403,
      "Only admin or assigned dentist can update odontogram",
    );
  }

  appt.odontogram = odontogram;
  await appt.save();
  res.json({ success: true, data: appt.odontogram });
});

// @desc    Manually trigger the H-1 WhatsApp reminder job (admin)
// @route   POST /api/appointments/trigger-reminders
const triggerReminderJob = asyncHandler(async (_req, res) => {
  const results = await runReminderJob();
  res.json({ success: true, data: results });
});

// @desc    Get patient's latest odontogram (from most recent completed appointment)
// @route   GET /api/appointments/patient/:patientId/odontogram
const getPatientOdontogram = asyncHandler(async (req, res) => {
  const isSelf = req.user._id.toString() === req.params.patientId;
  const isAdmin = req.user.role === "admin";
  const hasRelation =
    req.user.role === "dentist" &&
    (await dentistHasPatientRelation(req.user._id, req.params.patientId));
  if (!isSelf && !isAdmin && !hasRelation) {
    throw new ApiError(403, "Not authorized");
  }

  const latest = await Appointment.findOne({
    patientId: req.params.patientId,
    ...(hasRelation && { dentistId: req.user._id }),
    odontogram: { $exists: true, $ne: [] },
  })
    .sort({ appointmentDate: -1, appointmentTime: -1 })
    .select("odontogram appointmentDate dentistId")
    .populate("dentistId", "name");

  res.json({
    success: true,
    data: latest
      ? {
          odontogram: latest.odontogram,
          takenAt: latest.appointmentDate,
          dentist: latest.dentistId,
        }
      : { odontogram: [], takenAt: null, dentist: null },
  });
});

module.exports = {
  createAppointment,
  listAppointments,
  myAppointments,
  getAppointment,
  updateStatus,
  rescheduleAppointment,
  deleteAppointment,
  stats,
  updateOdontogram,
  getPatientOdontogram,
  triggerReminderJob,
  getAvailability,
  getRescheduleAvailability,
};
