const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const patientController = require('../controllers/patientController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// All routes require authentication
router.use(protect);

// Validation rules
const createPatientValidation = [
  body('userData.name').notEmpty().withMessage('Patient name is required'),
  body('userData.email').isEmail().withMessage('Valid email is required'),
  body('userData.phone').notEmpty().withMessage('Phone number is required'),
  body('patientData.bloodGroup').optional().isIn(['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']).withMessage('Invalid blood group')
];

const updatePatientValidation = [
  body('status').optional().isIn(['active', 'inactive', 'critical', 'discharged']).withMessage('Invalid status'),
  body('bloodGroup').optional().isIn(['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']).withMessage('Invalid blood group')
];

// Patient routes
router.get('/', patientController.getPatients);
router.get('/search', patientController.searchPatients);
router.get('/statistics', authorize('admin'), patientController.getPatientStatistics);
router.get('/:id', patientController.getPatientById);
router.get('/:id/history', patientController.getPatientHistory);

// Protected routes (Admin/Reception only for write operations)
router.post('/', authorize('admin', 'reception'), createPatientValidation, patientController.createPatient);
router.put('/:id', authorize('admin', 'doctor'), updatePatientValidation, patientController.updatePatient);
router.delete('/:id', authorize('admin'), patientController.deletePatient);
router.post('/:id/medical-records', authorize('admin', 'doctor'), patientController.addMedicalRecord);

module.exports = router;