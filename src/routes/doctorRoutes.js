const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const doctorController = require('../controllers/doctorController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// Public routes (some are public for patients to view doctors)
router.get('/', doctorController.getDoctors);
router.get('/statistics', doctorController.getDoctorStatistics);
router.get('/:id', doctorController.getDoctorById);
router.get('/:id/schedule', doctorController.getDoctorSchedule);
router.get('/:id/available-slots', doctorController.getAvailableSlots);

// Protected routes
router.use(protect);

// Patient routes (for patients to see their doctor's info)
router.get('/:id/patients', authorize('admin', 'doctor'), doctorController.getDoctorPatients);

// Admin only routes
router.use(authorize('admin'));

const createDoctorValidation = [
  body('userData.name').notEmpty().withMessage('Doctor name is required'),
  body('userData.email').isEmail().withMessage('Valid email is required'),
  body('userData.phone').notEmpty().withMessage('Phone number is required'),
  body('doctorData.specialization').notEmpty().withMessage('Specialization is required'),
  body('doctorData.department').notEmpty().withMessage('Department is required'),
  body('doctorData.consultationFee').isNumeric().withMessage('Consultation fee must be a number')
];

router.post('/', createDoctorValidation, doctorController.createDoctor);
router.put('/:id', doctorController.updateDoctor);
router.delete('/:id', doctorController.deleteDoctor);
router.put('/:id/schedule', doctorController.updateDoctorSchedule);

module.exports = router;