const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const pharmacyController = require('../controllers/pharmacyController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// All routes require authentication
router.use(protect);

// Validation rules
const createMedicineValidation = [
  body('name').notEmpty().withMessage('Medicine name is required'),
  body('category').notEmpty().withMessage('Category is required'),
  body('manufacturer').notEmpty().withMessage('Manufacturer is required'),
  body('price').isNumeric().withMessage('Price must be a number'),
  body('stock').isInt({ min: 0 }).withMessage('Stock must be a positive number'),
  body('expiryDate').isISO8601().withMessage('Valid expiry date is required')
];

const updateStockValidation = [
  body('quantity').isInt().withMessage('Quantity must be an integer'),
  body('reason').notEmpty().withMessage('Reason is required')
];

const createPrescriptionValidation = [
  body('patient').notEmpty().withMessage('Patient ID is required'),
  body('doctor').notEmpty().withMessage('Doctor ID is required'),
  body('medicines').isArray().withMessage('Medicines must be an array')
];

// Medicine routes
router.get('/medicines', pharmacyController.getMedicines);
router.get('/medicines/:id', pharmacyController.getMedicineById);
router.post('/medicines', authorize('admin', 'pharmacist'), createMedicineValidation, pharmacyController.createMedicine);
router.put('/medicines/:id', authorize('admin', 'pharmacist'), pharmacyController.updateMedicine);
router.delete('/medicines/:id', authorize('admin'), pharmacyController.deleteMedicine);
router.post('/medicines/:id/stock', authorize('pharmacist'), updateStockValidation, pharmacyController.updateStock);

// Prescription routes
router.get('/prescriptions', authorize('admin', 'doctor', 'pharmacist'), pharmacyController.getPrescriptions);
router.get('/prescriptions/:id', authorize('admin', 'doctor', 'pharmacist'), pharmacyController.getPrescriptionById);
router.post('/prescriptions', authorize('doctor'), createPrescriptionValidation, pharmacyController.createPrescription);

// Statistics
router.get('/statistics', authorize('admin'), pharmacyController.getPharmacyStatistics);

module.exports = router;