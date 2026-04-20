const { validationResult, body, param, query } = require('express-validator');

// Validation result handler
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map(err => ({
      field: err.param,
      message: err.msg,
      value: err.value
    }));
    
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: formattedErrors
    });
  }
  next();
};

// Common validation rules
const commonValidations = {
  // ID validation
  idParam: param('id').isMongoId().withMessage('Invalid ID format'),
  
  // Pagination validation
  pagination: [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
  ],
  
  // Date validation
  date: (field) => body(field).optional().isISO8601().withMessage('Invalid date format'),
  
  // Email validation
  email: body('email').isEmail().withMessage('Please provide a valid email'),
  
  // Phone validation
  phone: body('phone').matches(/^\+?[\d\s-]{10,}$/).withMessage('Please provide a valid phone number'),
  
  // Name validation
  name: body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),
  
  // Password validation
  password: body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  
  // URL validation
  url: body('url').optional().isURL().withMessage('Invalid URL format'),
  
  // Boolean validation
  boolean: (field) => body(field).optional().isBoolean().withMessage('Must be true or false'),
  
  // Enum validation
  enum: (field, values) => body(field).optional().isIn(values).withMessage(`Must be one of: ${values.join(', ')}`)
};

// Patient validations
const patientValidations = {
  create: [
    commonValidations.name,
    commonValidations.email,
    commonValidations.phone,
    body('dateOfBirth').optional().isISO8601().withMessage('Invalid date format'),
    body('bloodGroup').optional().isIn(['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']).withMessage('Invalid blood group'),
    body('gender').optional().isIn(['Male', 'Female', 'Other']).withMessage('Invalid gender'),
    validate
  ],
  
  update: [
    commonValidations.idParam,
    body('status').optional().isIn(['active', 'inactive', 'critical', 'discharged']).withMessage('Invalid status'),
    body('bloodGroup').optional().isIn(['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']).withMessage('Invalid blood group'),
    validate
  ]
};

// Doctor validations
const doctorValidations = {
  create: [
    commonValidations.name,
    commonValidations.email,
    commonValidations.phone,
    body('specialization').notEmpty().withMessage('Specialization is required'),
    body('department').notEmpty().withMessage('Department is required'),
    body('consultationFee').isNumeric().withMessage('Consultation fee must be a number'),
    validate
  ],
  
  update: [
    commonValidations.idParam,
    body('status').optional().isIn(['available', 'busy', 'on-leave', 'off-duty']).withMessage('Invalid status'),
    body('consultationFee').optional().isNumeric().withMessage('Consultation fee must be a number'),
    validate
  ]
};

// Appointment validations
const appointmentValidations = {
  create: [
    body('patient').isMongoId().withMessage('Valid patient ID is required'),
    body('doctor').isMongoId().withMessage('Valid doctor ID is required'),
    body('date').isISO8601().withMessage('Valid date is required'),
    body('time').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9] (AM|PM)$/).withMessage('Invalid time format'),
    body('type').optional().isIn(['regular', 'followup', 'emergency', 'consultation']).withMessage('Invalid appointment type'),
    validate
  ],
  
  reschedule: [
    commonValidations.idParam,
    body('newDate').isISO8601().withMessage('Valid date is required'),
    body('newTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9] (AM|PM)$/).withMessage('Invalid time format'),
    validate
  ]
};

// Billing validations
const billingValidations = {
  invoice: [
    body('patient').isMongoId().withMessage('Valid patient ID is required'),
    body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
    body('items.*.description').notEmpty().withMessage('Item description is required'),
    body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
    body('items.*.unitPrice').isNumeric({ min: 0 }).withMessage('Unit price must be a positive number'),
    body('dueDate').isISO8601().withMessage('Valid due date is required'),
    validate
  ],
  
  payment: [
    body('invoice').isMongoId().withMessage('Valid invoice ID is required'),
    body('amount').isNumeric({ min: 0.01 }).withMessage('Amount must be greater than 0'),
    body('method').isIn(['cash', 'card', 'bank', 'insurance']).withMessage('Invalid payment method'),
    validate
  ]
};

// Medicine validations
const medicineValidations = {
  create: [
    commonValidations.name,
    body('category').isIn(['Pain Relief', 'Antibiotics', 'Cardiovascular', 'Diabetes', 'Supplements', 'Respiratory', 'Dermatology']).withMessage('Invalid category'),
    body('manufacturer').notEmpty().withMessage('Manufacturer is required'),
    body('price').isNumeric({ min: 0 }).withMessage('Price must be a positive number'),
    body('stock').isInt({ min: 0 }).withMessage('Stock must be a non-negative integer'),
    body('expiryDate').isISO8601().withMessage('Valid expiry date is required'),
    validate
  ],
  
  updateStock: [
    commonValidations.idParam,
    body('quantity').isInt().withMessage('Quantity must be an integer'),
    body('reason').notEmpty().withMessage('Reason is required for stock update'),
    validate
  ]
};

// Lab Report validations
const labReportValidations = {
  create: [
    body('patient').isMongoId().withMessage('Valid patient ID is required'),
    body('doctor').isMongoId().withMessage('Valid doctor ID is required'),
    body('testName').notEmpty().withMessage('Test name is required'),
    body('category').isIn(['Hematology', 'Biochemistry', 'Radiology', 'Microbiology', 'Urinalysis', 'Pathology']).withMessage('Invalid category'),
    body('results').notEmpty().withMessage('Results are required'),
    validate
  ],
  
  updateStatus: [
    commonValidations.idParam,
    body('status').isIn(['pending', 'in-progress', 'completed', 'cancelled']).withMessage('Invalid status'),
    validate
  ]
};

// User validations
const userValidations = {
  register: [
    commonValidations.name,
    commonValidations.email,
    commonValidations.phone,
    commonValidations.password,
    body('role').optional().isIn(['admin', 'doctor', 'nurse', 'patient', 'hr', 'reception']).withMessage('Invalid role'),
    validate
  ],
  
  login: [
    commonValidations.email,
    body('password').notEmpty().withMessage('Password is required'),
    validate
  ],
  
  update: [
    commonValidations.idParam,
    commonValidations.name.optional(),
    commonValidations.email.optional(),
    commonValidations.phone.optional(),
    body('role').optional().isIn(['admin', 'doctor', 'nurse', 'patient', 'hr', 'reception']).withMessage('Invalid role'),
    body('isActive').optional().isBoolean().withMessage('isActive must be boolean'),
    validate
  ],
  
  changePassword: [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    commonValidations.password,
    validate
  ],
  
  forgotPassword: [
    commonValidations.email,
    validate
  ],
  
  resetPassword: [
    body('token').notEmpty().withMessage('Reset token is required'),
    commonValidations.password,
    validate
  ]
};

// Bed validations
const bedValidations = {
  assign: [
    body('patientId').isMongoId().withMessage('Valid patient ID is required'),
    body('bedId').isMongoId().withMessage('Valid bed ID is required'),
    body('expectedDischargeDate').optional().isISO8601().withMessage('Invalid date format'),
    validate
  ],
  
  updateStatus: [
    commonValidations.idParam,
    body('status').isIn(['available', 'occupied', 'reserved', 'maintenance']).withMessage('Invalid status'),
    body('maintenanceNotes').optional().isString(),
    validate
  ]
};

// Emergency validations
const emergencyValidations = {
  create: [
    body('patientName').notEmpty().withMessage('Patient name is required'),
    body('emergencyType').notEmpty().withMessage('Emergency type is required'),
    body('priority').isIn(['critical', 'high', 'normal', 'low']).withMessage('Invalid priority'),
    body('symptoms').optional().isString(),
    validate
  ],
  
  updateStatus: [
    commonValidations.idParam,
    body('status').isIn(['waiting', 'in-treatment', 'admitted', 'discharged', 'transferred']).withMessage('Invalid status'),
    validate
  ],
  
  triage: [
    commonValidations.idParam,
    body('triageLevel').isInt({ min: 1, max: 5 }).withMessage('Triage level must be between 1 and 5'),
    body('assignedDoctor').optional().isMongoId().withMessage('Valid doctor ID required'),
    body('vitals').optional().isObject(),
    validate
  ]
};

module.exports = {
  validate,
  commonValidations,
  patientValidations,
  doctorValidations,
  appointmentValidations,
  billingValidations,
  medicineValidations,
  labReportValidations,
  userValidations,
  bedValidations,
  emergencyValidations
};