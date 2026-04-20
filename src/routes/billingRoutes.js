const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const billingController = require('../controllers/billingController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// All routes require authentication
router.use(protect);

// Validation rules
const createInvoiceValidation = [
  body('patient').notEmpty().withMessage('Patient ID is required'),
  body('items').isArray().withMessage('Items must be an array'),
  body('dueDate').isISO8601().withMessage('Valid due date is required')
];

const createPaymentValidation = [
  body('invoice').notEmpty().withMessage('Invoice ID is required'),
  body('amount').isNumeric().withMessage('Amount must be a number'),
  body('method').isIn(['cash', 'card', 'bank', 'insurance']).withMessage('Invalid payment method')
];

const refundValidation = [
  body('reason').optional().isString()
];

// Invoice routes
router.get('/invoices', billingController.getInvoices);
router.get('/invoices/:id', billingController.getInvoiceById);
router.post('/invoices', authorize('admin', 'reception'), createInvoiceValidation, billingController.createInvoice);
router.put('/invoices/:id', authorize('admin', 'reception'), billingController.updateInvoice);
router.delete('/invoices/:id', authorize('admin'), billingController.deleteInvoice);

// Payment routes
router.get('/payments', billingController.getPayments);
router.post('/payments', authorize('admin', 'reception'), createPaymentValidation, billingController.createPayment);
router.post('/payments/:id/refund', authorize('admin'), refundValidation, billingController.refundPayment);

// Patient specific routes
router.get('/patient/:patientId/invoices', billingController.getPatientInvoices);

// Statistics
router.get('/statistics', authorize('admin'), billingController.getBillingStatistics);

module.exports = router;