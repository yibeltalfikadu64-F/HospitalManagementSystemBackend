const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const hrController = require('../controllers/hrController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// All routes require authentication and admin/HR role
router.use(protect);
router.use(authorize('admin', 'hr'));

// Validation rules
const createStaffValidation = [
  body('userData.name').notEmpty().withMessage('Staff name is required'),
  body('userData.email').isEmail().withMessage('Valid email is required'),
  body('userData.phone').notEmpty().withMessage('Phone number is required'),
  body('staffData.position').notEmpty().withMessage('Position is required'),
  body('staffData.department').notEmpty().withMessage('Department is required'),
  body('staffData.salary').isNumeric().withMessage('Salary must be a number')
];

const leaveApprovalValidation = [
  body('comments').optional().isString()
];

// Staff management
router.get('/staff', hrController.getStaff);
router.get('/staff/:id', hrController.getStaffById);
router.post('/staff', createStaffValidation, hrController.createStaff);
router.put('/staff/:id', hrController.updateStaff);
router.delete('/staff/:id', hrController.deleteStaff);

// Attendance management
router.post('/attendance/mark', hrController.markAttendance);
router.get('/attendance', hrController.getAttendance);

// Leave management
router.get('/leaves', hrController.getLeaveRequests);
router.post('/leaves', hrController.createLeaveRequest);
router.post('/leaves/:id/approve', leaveApprovalValidation, hrController.approveLeave);
router.post('/leaves/:id/reject', hrController.rejectLeave);

// Payroll management
router.get('/payroll', hrController.getPayroll);
router.post('/payroll/process', hrController.processPayroll);

// Statistics
router.get('/statistics', hrController.getHRStatistics);

module.exports = router;