const { logAudit } = require('../config/logger');

// Audit middleware for tracking user actions
const auditMiddleware = (action, options = {}) => {
  return (req, res, next) => {
    const startTime = Date.now();
    const originalJson = res.json;
    const originalSend = res.send;
    
    // Track request details
    const requestDetails = {
      action,
      method: req.method,
      url: req.url,
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.get('user-agent'),
      userId: req.user?._id || 'anonymous',
      userRole: req.user?.role || 'anonymous',
      timestamp: new Date().toISOString(),
      requestBody: sanitizeBody(req.body),
      queryParams: req.query,
      routeParams: req.params
    };
    
    // Override json method
    res.json = function(data) {
      const responseTime = Date.now() - startTime;
      
      // Log audit after successful response
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const auditData = {
          ...requestDetails,
          responseStatus: res.statusCode,
          responseTime: `${responseTime}ms`,
          responseData: options.logResponseData ? sanitizeBody(data) : undefined
        };
        
        logAudit(action, req.user?._id, auditData);
      }
      
      return originalJson.apply(this, arguments);
    };
    
    // Override send method for non-JSON responses
    res.send = function(data) {
      const responseTime = Date.now() - startTime;
      
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const auditData = {
          ...requestDetails,
          responseStatus: res.statusCode,
          responseTime: `${responseTime}ms`,
          responseType: typeof data
        };
        
        logAudit(action, req.user?._id, auditData);
      }
      
      return originalSend.apply(this, arguments);
    };
    
    next();
  };
};

// Helper function to sanitize sensitive data from logs
const sanitizeBody = (body) => {
  if (!body) return body;
  
  const sanitized = { ...body };
  const sensitiveFields = [
    'password', 'currentPassword', 'newPassword', 'confirmPassword',
    'token', 'refreshToken', 'apiKey', 'secret', 'creditCard',
    'cvv', 'cardNumber', 'ssn', 'credit_card', 'cvv2'
  ];
  
  sensitiveFields.forEach(field => {
    if (sanitized[field]) {
      sanitized[field] = '***REDACTED***';
    }
  });
  
  return sanitized;
};

// Specific audit actions enum
const AuditActions = {
  // Authentication
  LOGIN: 'USER_LOGIN',
  LOGOUT: 'USER_LOGOUT',
  REGISTER: 'USER_REGISTER',
  PASSWORD_CHANGE: 'PASSWORD_CHANGE',
  PASSWORD_RESET: 'PASSWORD_RESET',
  
  // User Management
  USER_CREATE: 'USER_CREATE',
  USER_UPDATE: 'USER_UPDATE',
  USER_DELETE: 'USER_DELETE',
  USER_VIEW: 'USER_VIEW',
  
  // Patient Management
  PATIENT_CREATE: 'PATIENT_CREATE',
  PATIENT_UPDATE: 'PATIENT_UPDATE',
  PATIENT_DELETE: 'PATIENT_DELETE',
  PATIENT_VIEW: 'PATIENT_VIEW',
  PATIENT_HISTORY_VIEW: 'PATIENT_HISTORY_VIEW',
  PATIENT_CHECKIN: 'PATIENT_CHECKIN',
  
  // Doctor Management
  DOCTOR_CREATE: 'DOCTOR_CREATE',
  DOCTOR_UPDATE: 'DOCTOR_UPDATE',
  DOCTOR_DELETE: 'DOCTOR_DELETE',
  DOCTOR_SCHEDULE_UPDATE: 'DOCTOR_SCHEDULE_UPDATE',
  
  // Nurse Management
  NURSE_CREATE: 'NURSE_CREATE',
  NURSE_UPDATE: 'NURSE_UPDATE',
  NURSE_DELETE: 'NURSE_DELETE',
  TASK_UPDATE: 'TASK_UPDATE',
  VITALS_RECORDED: 'VITALS_RECORDED',
  
  // Appointment
  APPOINTMENT_CREATE: 'APPOINTMENT_CREATE',
  APPOINTMENT_UPDATE: 'APPOINTMENT_UPDATE',
  APPOINTMENT_CANCEL: 'APPOINTMENT_CANCEL',
  APPOINTMENT_RESCHEDULE: 'APPOINTMENT_RESCHEDULE',
  
  // Billing
  INVOICE_CREATE: 'INVOICE_CREATE',
  INVOICE_UPDATE: 'INVOICE_UPDATE',
  INVOICE_DELETE: 'INVOICE_DELETE',
  PAYMENT_CREATE: 'PAYMENT_CREATE',
  PAYMENT_REFUND: 'PAYMENT_REFUND',
  
  // Pharmacy
  MEDICINE_CREATE: 'MEDICINE_CREATE',
  MEDICINE_UPDATE: 'MEDICINE_UPDATE',
  MEDICINE_DELETE: 'MEDICINE_DELETE',
  MEDICINE_STOCK_ADJUST: 'MEDICINE_STOCK_ADJUST',
  PRESCRIPTION_CREATE: 'PRESCRIPTION_CREATE',
  
  // Laboratory
  LAB_REPORT_CREATE: 'LAB_REPORT_CREATE',
  LAB_REPORT_UPDATE: 'LAB_REPORT_UPDATE',
  LAB_REPORT_DELETE: 'LAB_REPORT_DELETE',
  LAB_REPORT_STATUS_UPDATE: 'LAB_REPORT_STATUS_UPDATE',
  
  // HR
  STAFF_CREATE: 'STAFF_CREATE',
  STAFF_UPDATE: 'STAFF_UPDATE',
  STAFF_DELETE: 'STAFF_DELETE',
  ATTENDANCE_MARKED: 'ATTENDANCE_MARKED',
  LEAVE_REQUEST_CREATED: 'LEAVE_REQUEST_CREATED',
  LEAVE_APPROVED: 'LEAVE_APPROVED',
  LEAVE_REJECTED: 'LEAVE_REJECTED',
  PAYROLL_PROCESSED: 'PAYROLL_PROCESSED',
  
  // Emergency
  EMERGENCY_CASE_CREATE: 'EMERGENCY_CASE_CREATE',
  EMERGENCY_CASE_UPDATE: 'EMERGENCY_CASE_UPDATE',
  AMBULANCE_DISPATCH: 'AMBULANCE_DISPATCH',
  
  // Admin
  SYSTEM_SETTINGS: 'SYSTEM_SETTINGS',
  BACKUP_CREATED: 'BACKUP_CREATED',
  DATA_EXPORT: 'DATA_EXPORT',
  
  // Security
  UNAUTHORIZED_ACCESS: 'UNAUTHORIZED_ACCESS',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  SUSPICIOUS_ACTIVITY: 'SUSPICIOUS_ACTIVITY'
};

// Pre-configured audit middlewares for common actions
const auditMiddlewares = {
  // User actions
  userLogin: auditMiddleware(AuditActions.LOGIN),
  userLogout: auditMiddleware(AuditActions.LOGOUT),
  userRegister: auditMiddleware(AuditActions.REGISTER),
  
  // Patient actions
  patientCreate: auditMiddleware(AuditActions.PATIENT_CREATE, { logResponseData: true }),
  patientUpdate: auditMiddleware(AuditActions.PATIENT_UPDATE),
  patientDelete: auditMiddleware(AuditActions.PATIENT_DELETE),
  
  // Appointment actions
  appointmentCreate: auditMiddleware(AuditActions.APPOINTMENT_CREATE),
  appointmentCancel: auditMiddleware(AuditActions.APPOINTMENT_CANCEL),
  appointmentReschedule: auditMiddleware(AuditActions.APPOINTMENT_RESCHEDULE),
  
  // Billing actions
  paymentCreate: auditMiddleware(AuditActions.PAYMENT_CREATE, { logResponseData: true }),
  paymentRefund: auditMiddleware(AuditActions.PAYMENT_REFUND),
  
  // Pharmacy actions
  stockAdjust: auditMiddleware(AuditActions.MEDICINE_STOCK_ADJUST, { logResponseData: true }),
  
  // Security sensitive actions
  securitySensitive: auditMiddleware(null, { logResponseData: true })
};

module.exports = {
  auditMiddleware,
  AuditActions,
  auditMiddlewares,
  sanitizeBody
};