const express = require('express');
const {
  listPublicTestimonials,
  listAdminTestimonials,
  listMyTestimonials,
  listEligibleAppointments,
  createTestimonial,
  approveTestimonial,
  deleteTestimonial,
} = require('../controllers/testimonialController');
const { protect, authorize } = require('../middleware/auth');
const { validateTestimonial } = require('../validators');

const router = express.Router();

router.get('/', listPublicTestimonials);
router.get('/admin', protect, authorize('admin'), listAdminTestimonials);
router.get('/my-testimonials', protect, authorize('patient'), listMyTestimonials);
router.get('/eligible-appointments', protect, authorize('patient'), listEligibleAppointments);
router.post('/', protect, authorize('patient'), validateTestimonial, createTestimonial);
router.put('/:id/approve', protect, authorize('admin'), approveTestimonial);
router.delete('/:id', protect, deleteTestimonial);

module.exports = router;
