const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const appointmentController = require('../controllers/appointmentController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// Public routes (for checking availability)
router.get('/available-slots', appointmentController.getAvailableSlots);

// All other routes require authentication
router.use(protect);

// Validation rules
const createAppointmentValidation = [
  body('patient').notEmpty().withMessage('Patient ID is required'),
  body('doctor').notEmpty().withMessage('Doctor ID is required'),
  body('date').isISO8601().withMessage('Valid date is required'),
  body('time').notEmpty().withMessage('Time is required'),
  body('type').optional().isIn(['regular', 'followup', 'emergency', 'consultation']).withMessage('Invalid appointment type')
];

const rescheduleValidation = [
  body('newDate').isISO8601().withMessage('Valid date is required'),
  body('newTime').notEmpty().withMessage('Time is required'),
  body('reason').optional().isString()
];

const cancelValidation = [
  body('reason').optional().isString()
];

// Appointment CRUD
router.get('/', appointmentController.getAppointments);
router.get('/statistics', authorize('admin'), appointmentController.getAppointmentStatistics);
router.get('/calendar', appointmentController.getCalendarView);
router.get('/:id', appointmentController.getAppointmentById);
router.post('/', createAppointmentValidation, appointmentController.createAppointment);
router.put('/:id', appointmentController.updateAppointment);
router.delete('/:id', authorize('admin'), appointmentController.deleteAppointment);

// Appointment actions
router.post('/:id/reschedule', rescheduleValidation, appointmentController.rescheduleAppointment);
router.post('/:id/cancel', cancelValidation, appointmentController.cancelAppointment);

// Doctor and patient specific routes
router.get('/doctor/:doctorId', appointmentController.getDoctorAppointments);
router.get('/patient/:patientId', appointmentController.getPatientAppointments);

module.exports = router;