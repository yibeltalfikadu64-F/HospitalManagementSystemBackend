const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const receptionController = require('../controllers/receptionController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// All routes require authentication and reception/admin role
router.use(protect);
router.use(authorize('admin', 'reception'));

// Validation rules
const checkInValidation = [
  body('patientId').notEmpty().withMessage('Patient ID is required'),
  body('appointmentId').optional().isMongoId().withMessage('Invalid appointment ID')
];

const visitorValidation = [
  body('name').notEmpty().withMessage('Visitor name is required'),
  body('purpose').notEmpty().withMessage('Purpose of visit is required'),
  body('visitTo').notEmpty().withMessage('Visit to is required')
];

// Check-in routes
router.post('/checkin', checkInValidation, receptionController.checkInPatient);
router.get('/checkins', receptionController.getTodayCheckIns);

// Queue management
router.get('/queue', receptionController.getQueueStatus);

// Visitor management
router.post('/visitors', visitorValidation, receptionController.registerVisitor);

// Bed availability
router.get('/beds/available', receptionController.getAvailableBeds);

module.exports = router;