const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const userController = require('../controllers/userController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// All routes require authentication and admin role
router.use(protect);
router.use(authorize('admin'));

// Validation rules
const updateUserValidation = [
  body('name').optional().notEmpty().withMessage('Name cannot be empty'),
  body('email').optional().isEmail().withMessage('Please provide a valid email'),
  body('role').optional().isIn(['admin', 'doctor', 'nurse', 'patient', 'hr', 'reception']).withMessage('Invalid role')
];

// User management routes
router.get('/', userController.getUsers);
router.get('/statistics', userController.getUserStatistics);
router.get('/:id', userController.getUserById);
router.put('/:id', updateUserValidation, userController.updateUser);
router.delete('/:id', userController.deleteUser);

module.exports = router;