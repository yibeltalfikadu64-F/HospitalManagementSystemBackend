const { logAudit } = require('../config/logger');

// Role-based access control middleware
class RoleMiddleware {
  // Check if user has specific role
  static hasRole(role) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }
      
      if (req.user.role !== role && req.user.role !== 'admin') {
        logAudit('ROLE_ACCESS_DENIED', req.user._id, {
          requiredRole: role,
          userRole: req.user.role,
          url: req.url
        });
        
        return res.status(403).json({
          success: false,
          message: `Access denied. ${role} role required.`
        });
      }
      
      next();
    };
  }
  
  // Check if user has any of the allowed roles
  static hasAnyRole(roles) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }
      
      if (!roles.includes(req.user.role) && req.user.role !== 'admin') {
        logAudit('ROLE_ACCESS_DENIED', req.user._id, {
          requiredRoles: roles,
          userRole: req.user.role,
          url: req.url
        });
        
        return res.status(403).json({
          success: false,
          message: `Access denied. Required roles: ${roles.join(', ')}`
        });
      }
      
      next();
    };
  }
  
  // Admin only middleware
  static isAdmin(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    if (req.user.role !== 'admin') {
      logAudit('ADMIN_ACCESS_DENIED', req.user._id, {
        userRole: req.user.role,
        url: req.url
      });
      
      return res.status(403).json({
        success: false,
        message: 'Admin access required'
      });
    }
    
    next();
  }
  
  // Doctor only middleware
  static isDoctor(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    if (req.user.role !== 'doctor' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Doctor access required'
      });
    }
    
    next();
  }
  
  // Nurse only middleware
  static isNurse(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    if (req.user.role !== 'nurse' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Nurse access required'
      });
    }
    
    next();
  }
  
  // Patient only middleware
  static isPatient(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    if (req.user.role !== 'patient' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Patient access required'
      });
    }
    
    next();
  }
  
  // HR only middleware
  static isHR(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    if (req.user.role !== 'hr' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'HR access required'
      });
    }
    
    next();
  }
  
  // Reception only middleware
  static isReception(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    if (req.user.role !== 'reception' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Reception access required'
      });
    }
    
    next();
  }
  
  // Pharmacist only middleware
  static isPharmacist(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    if (req.user.role !== 'pharmacist' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Pharmacist access required'
      });
    }
    
    next();
  }
  
  // Lab Technician only middleware
  static isLabTechnician(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    if (req.user.role !== 'lab-technician' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Lab technician access required'
      });
    }
    
    next();
  }
  
  // Check if user is accessing their own resource
  static isSelf(paramName = 'id') {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }
      
      const resourceId = req.params[paramName];
      
      if (req.user.role === 'admin' || req.user._id.toString() === resourceId) {
        return next();
      }
      
      return res.status(403).json({
        success: false,
        message: 'You can only access your own resources'
      });
    };
  }
  
  // Check department access (for department-specific resources)
  static hasDepartmentAccess(getUserDepartment, getResourceDepartment) {
    return async (req, res, next) => {
      try {
        if (req.user.role === 'admin') {
          return next();
        }
        
        const userDepartment = await getUserDepartment(req.user);
        const resourceDepartment = await getResourceDepartment(req);
        
        if (userDepartment === resourceDepartment) {
          return next();
        }
        
        return res.status(403).json({
          success: false,
          message: 'You can only access resources from your department'
        });
      } catch (error) {
        logError(`Department access error: ${error.message}`);
        res.status(500).json({
          success: false,
          message: 'Server error during department access check'
        });
      }
    };
  }
}

module.exports = RoleMiddleware;