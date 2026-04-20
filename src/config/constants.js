module.exports = {
  // User Roles
  USER_ROLES: {
    ADMIN: 'admin',
    DOCTOR: 'doctor',
    NURSE: 'nurse',
    PATIENT: 'patient',
    HR: 'hr',
    RECEPTION: 'reception',
    PHARMACIST: 'pharmacist',
    LAB_TECHNICIAN: 'lab-technician'
  },

  // Patient Status
  PATIENT_STATUS: {
    ACTIVE: 'active',
    INACTIVE: 'inactive',
    CRITICAL: 'critical',
    DISCHARGED: 'discharged'
  },

  // Appointment Status
  APPOINTMENT_STATUS: {
    SCHEDULED: 'scheduled',
    CONFIRMED: 'confirmed',
    IN_PROGRESS: 'in-progress',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled',
    NO_SHOW: 'no-show'
  },

  // Appointment Types
  APPOINTMENT_TYPES: {
    REGULAR: 'regular',
    FOLLOWUP: 'followup',
    EMERGENCY: 'emergency',
    CONSULTATION: 'consultation'
  },

  // Bed Status
  BED_STATUS: {
    AVAILABLE: 'available',
    OCCUPIED: 'occupied',
    RESERVED: 'reserved',
    MAINTENANCE: 'maintenance'
  },

  // Bed Types
  BED_TYPES: {
    GENERAL_WARD: 'General Ward',
    ICU: 'ICU',
    PRIVATE_ROOM: 'Private Room',
    EMERGENCY: 'Emergency'
  },

  // Payment Status
  PAYMENT_STATUS: {
    PENDING: 'pending',
    COMPLETED: 'completed',
    FAILED: 'failed',
    REFUNDED: 'refunded'
  },

  // Payment Methods
  PAYMENT_METHODS: {
    CASH: 'cash',
    CARD: 'card',
    BANK_TRANSFER: 'bank',
    INSURANCE: 'insurance'
  },

  // Invoice Status
  INVOICE_STATUS: {
    DRAFT: 'draft',
    PENDING: 'pending',
    PAID: 'paid',
    OVERDUE: 'overdue',
    CANCELLED: 'cancelled'
  },

  // Medicine Categories
  MEDICINE_CATEGORIES: {
    PAIN_RELIEF: 'Pain Relief',
    ANTIBIOTICS: 'Antibiotics',
    CARDIOVASCULAR: 'Cardiovascular',
    DIABETES: 'Diabetes',
    SUPPLEMENTS: 'Supplements',
    RESPIRATORY: 'Respiratory',
    DERMATOLOGY: 'Dermatology'
  },

  // Order Status
  ORDER_STATUS: {
    PENDING: 'pending',
    PREPARING: 'preparing',
    READY: 'ready',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled'
  },

  // Test Categories
  TEST_CATEGORIES: {
    HEMATOLOGY: 'Hematology',
    BIOCHEMISTRY: 'Biochemistry',
    RADIOLOGY: 'Radiology',
    MICROBIOLOGY: 'Microbiology',
    URINALYSIS: 'Urinalysis',
    PATHOLOGY: 'Pathology'
  },

  // Test Status
  TEST_STATUS: {
    PENDING: 'pending',
    SCHEDULED: 'scheduled',
    IN_PROGRESS: 'in-progress',
    COMPLETED: 'completed'
  },

  // Emergency Priority
  EMERGENCY_PRIORITY: {
    CRITICAL: 'critical',
    HIGH: 'high',
    NORMAL: 'normal',
    LOW: 'low'
  },

  // Emergency Status
  EMERGENCY_STATUS: {
    WAITING: 'waiting',
    IN_TREATMENT: 'in-treatment',
    ADMITTED: 'admitted',
    DISCHARGED: 'discharged'
  },

  // Ambulance Status
  AMBULANCE_STATUS: {
    AVAILABLE: 'available',
    ENROUTE: 'enroute',
    ON_SCENE: 'on-scene',
    RETURNING: 'returning',
    MAINTENANCE: 'maintenance'
  },

  // Staff Status
  STAFF_STATUS: {
    ACTIVE: 'active',
    INACTIVE: 'inactive',
    ON_LEAVE: 'on-leave'
  },

  // Attendance Status
  ATTENDANCE_STATUS: {
    PRESENT: 'present',
    ABSENT: 'absent',
    LATE: 'late',
    ON_LEAVE: 'on-leave'
  },

  // Shift Types
  SHIFT_TYPES: {
    MORNING: 'Morning',
    EVENING: 'Evening',
    NIGHT: 'Night',
    ROTATING: 'Rotating'
  },

  // HTTP Status Codes
  HTTP_STATUS: {
    OK: 200,
    CREATED: 201,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    INTERNAL_SERVER_ERROR: 500
  },

  // Pagination Defaults
  PAGINATION: {
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 10,
    MAX_LIMIT: 100
  },

  // Token Expiry (in seconds)
  TOKEN_EXPIRY: {
    ACCESS: 86400, // 24 hours
    REFRESH: 604800, // 7 days
    RESET_PASSWORD: 3600 // 1 hour
  },

  // File Upload Limits
  FILE_UPLOAD: {
    MAX_SIZE: 5 * 1024 * 1024, // 5MB
    ALLOWED_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'application/pdf']
  },

  // Date Formats
  DATE_FORMATS: {
    DEFAULT: 'YYYY-MM-DD',
    DISPLAY: 'MMM DD, YYYY',
    DATETIME: 'YYYY-MM-DD HH:mm:ss',
    TIME: 'HH:mm:ss'
  },

  // Cache Durations (in seconds)
  CACHE_DURATIONS: {
    SHORT: 60, // 1 minute
    MEDIUM: 300, // 5 minutes
    LONG: 3600, // 1 hour
    VERY_LONG: 86400 // 24 hours
  },

  // Rate Limits (requests per window)
  RATE_LIMITS: {
    STRICT: { windowMs: 60 * 1000, max: 10 }, // 10 requests per minute
    NORMAL: { windowMs: 15 * 60 * 1000, max: 100 }, // 100 requests per 15 minutes
    RELAXED: { windowMs: 60 * 60 * 1000, max: 500 } // 500 requests per hour
  },

  // Appointment Time Slots (in minutes)
  TIME_SLOTS: {
    DURATION: 30,
    START_HOUR: 9,
    END_HOUR: 17,
    BREAK_START: '12:00',
    BREAK_END: '13:00'
  },

  // Blood Groups
  BLOOD_GROUPS: ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'],

  // Genders
  GENDERS: ['Male', 'Female', 'Other'],

  // Marital Status
  MARITAL_STATUS: ['Single', 'Married', 'Divorced', 'Widowed'],

  // Department List
  DEPARTMENTS: [
    'Cardiology',
    'Neurology',
    'Pediatrics',
    'Orthopedics',
    'Emergency',
    'Dermatology',
    'Ophthalmology',
    'Psychiatry',
    'Radiology',
    'Pathology',
    'General Medicine',
    'ICU',
    'Pharmacy',
    'Laboratory'
  ]
};