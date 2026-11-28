const mongoose = require('mongoose');

const testimonialSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
    generalFeedback: { type: Boolean },
    patientName: { type: String, required: true, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    isApproved: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

testimonialSchema.index(
  { appointmentId: 1 },
  { unique: true, partialFilterExpression: { appointmentId: { $type: 'objectId' } } }
);
testimonialSchema.index(
  { patientId: 1 },
  {
    name: 'unique_general_testimonial_per_patient',
    unique: true,
    partialFilterExpression: { generalFeedback: true },
  }
);

module.exports = mongoose.model('Testimonial', testimonialSchema);
