const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const nurseController = require('../controllers/nurseController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// All routes require authentication and admin role for write operations
router.use(protect);

// Read routes (accessible by authenticated users)
router.get('/', authorize('admin', 'hr'), nurseController.getNurses);
router.get('/statistics', authorize('admin', 'hr'), nurseController.getNurseStatistics);
router.get('/:id', authorize('admin', 'hr'), nurseController.getNurseById);
router.get('/:id/schedule', authorize('admin', 'hr', 'nurse'), nurseController.getNurseSchedule);
router.get('/:id/tasks', authorize('admin', 'hr', 'nurse'), nurseController.getNurseTasks);
router.get('/:id/patients', authorize('admin', 'hr', 'nurse'), nurseController.getAssignedPatients);

// Write routes (admin only)
router.use(authorize('admin'));

const createNurseValidation = [
  body('userData.name').notEmpty().withMessage('Nurse name is required'),
  body('userData.email').isEmail().withMessage('Valid email is required'),
  body('userData.phone').notEmpty().withMessage('Phone number is required'),
  body('nurseData.designation').notEmpty().withMessage('Designation is required'),
  body('nurseData.department').notEmpty().withMessage('Department is required'),
  body('nurseData.shift').isIn(['Morning', 'Evening', 'Night', 'Rotating']).withMessage('Invalid shift')
];

router.post('/', createNurseValidation, nurseController.createNurse);
router.put('/:id', nurseController.updateNurse);
router.delete('/:id', nurseController.deleteNurse);
router.put('/:id/schedule', nurseController.updateNurseSchedule);
router.patch('/:id/tasks/:taskId', nurseController.updateTaskStatus);
router.post('/:id/vitals', nurseController.recordVitals);

module.exports = router;