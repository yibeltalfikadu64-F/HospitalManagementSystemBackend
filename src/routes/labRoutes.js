const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const labController = require('../controllers/labController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// All routes require authentication
router.use(protect);

// Validation rules
const createReportValidation = [
  body('patient').notEmpty().withMessage('Patient ID is required'),
  body('doctor').notEmpty().withMessage('Doctor ID is required'),
  body('testName').notEmpty().withMessage('Test name is required'),
  body('category').isIn(['Hematology', 'Biochemistry', 'Radiology', 'Microbiology', 'Urinalysis', 'Pathology']).withMessage('Invalid category'),
  body('results').notEmpty().withMessage('Results are required')
];

const updateStatusValidation = [
  body('status').isIn(['pending', 'in-progress', 'completed', 'cancelled']).withMessage('Invalid status')
];

// Report routes
router.get('/reports', labController.getLabReports);
router.get('/reports/:id', labController.getLabReportById);
router.post('/reports', authorize('admin', 'doctor', 'lab-technician'), createReportValidation, labController.createLabReport);
router.put('/reports/:id', authorize('admin', 'lab-technician'), labController.updateLabReport);
router.delete('/reports/:id', authorize('admin'), labController.deleteLabReport);
router.patch('/reports/:id/status', authorize('lab-technician'), updateStatusValidation, labController.updateReportStatus);

// Patient specific routes
router.get('/patient/:patientId/reports', labController.getPatientLabReports);

// Statistics
router.get('/statistics', authorize('admin'), labController.getLabStatistics);

module.exports = router;