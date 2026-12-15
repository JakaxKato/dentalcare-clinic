const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const { adminDashboard, patientDashboard, dentistDashboard } = require('../controllers/dashboardController');

const router = express.Router();
router.use(protect);
router.get('/admin', authorize('admin'), adminDashboard);
router.get('/patient', authorize('patient'), patientDashboard);
router.get('/dentist', authorize('dentist'), dentistDashboard);

module.exports = router;
