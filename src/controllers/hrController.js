const Staff = require('../models/Staff');
const User = require('../models/User');
const { logAudit } = require('../config/logger');

// @desc    Get all staff
// @route   GET /api/hr/staff
// @access  Private/Admin/HR
exports.getStaff = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const { department, position, status, search } = req.query;
    
    let query = {};
    if (department) query.department = department;
    if (position) query.position = position;
    
    if (search) {
      const users = await User.find({
        name: { $regex: search, $options: 'i' }
      }).select('_id');
      query.user = { $in: users.map(u => u._id) };
    }

    const staff = await Staff.find(query)
      .populate('user', 'name email phone')
      .skip(skip)
      .limit(limit)
      .sort('-createdAt');

    const total = await Staff.countDocuments(query);

    res.json({
      success: true,
      data: {
        staff,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get staff by ID
// @route   GET /api/hr/staff/:id
// @access  Private/Admin/HR
exports.getStaffById = async (req, res) => {
  try {
    const staff = await Staff.findById(req.params.id)
      .populate('user', 'name email phone address');

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found'
      });
    }

    res.json({
      success: true,
      data: { staff }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Create staff
// @route   POST /api/hr/staff
// @access  Private/Admin/HR
exports.createStaff = async (req, res) => {
  try {
    const { userData, staffData } = req.body;
    
    const user = await User.create({
      ...userData,
      role: staffData.position === 'HR Manager' ? 'hr' : 'staff'
    });

    const staff = await Staff.create({
      user: user._id,
      ...staffData
    });

    logAudit('STAFF_CREATE', req.user.id, { staffId: staff._id });

    res.status(201).json({
      success: true,
      data: { staff, user },
      message: 'Staff member created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Update staff
// @route   PUT /api/hr/staff/:id
// @access  Private/Admin/HR
exports.updateStaff = async (req, res) => {
  try {
    const staff = await Staff.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found'
      });
    }

    logAudit('STAFF_UPDATE', req.user.id, { staffId: staff._id });

    res.json({
      success: true,
      data: { staff },
      message: 'Staff member updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Delete staff
// @route   DELETE /api/hr/staff/:id
// @access  Private/Admin/HR
exports.deleteStaff = async (req, res) => {
  try {
    const staff = await Staff.findById(req.params.id);
    
    if (!staff) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found'
      });
    }

    await User.findByIdAndDelete(staff.user);
    await staff.deleteOne();

    logAudit('STAFF_DELETE', req.user.id, { staffId: staff._id });

    res.json({
      success: true,
      message: 'Staff member deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Mark attendance
// @route   POST /api/hr/attendance/mark
// @access  Private/Admin/HR
exports.markAttendance = async (req, res) => {
  try {
    const { employeeId, status, checkIn, checkOut } = req.body;
    
    const staff = await Staff.findOne({ employeeId });
    if (!staff) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found'
      });
    }

    staff.attendance.push({
      date: new Date(),
      status,
      checkIn,
      checkOut
    });
    await staff.save();

    logAudit('ATTENDANCE_MARKED', req.user.id, { employeeId });

    res.json({
      success: true,
      message: 'Attendance marked successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get attendance
// @route   GET /api/hr/attendance
// @access  Private/Admin/HR
exports.getAttendance = async (req, res) => {
  try {
    const { startDate, endDate, department } = req.query;
    
    let query = {};
    if (department) query.department = department;
    
    const staff = await Staff.find(query).populate('user', 'name');
    
    const attendance = [];
    for (const member of staff) {
      const memberAttendance = member.attendance.filter(record => {
        if (startDate && new Date(record.date) < new Date(startDate)) return false;
        if (endDate && new Date(record.date) > new Date(endDate)) return false;
        return true;
      });
      
      attendance.push({
        employeeId: member.employeeId,
        name: member.user.name,
        position: member.position,
        records: memberAttendance
      });
    }

    res.json({
      success: true,
      data: { attendance }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Create leave request
// @route   POST /api/hr/leaves
// @access  Private
exports.createLeaveRequest = async (req, res) => {
  try {
    const staff = await Staff.findOne({ user: req.user.id });
    
    if (!staff) {
      return res.status(404).json({
        success: false,
        message: 'Staff record not found'
      });
    }

    staff.leaves.push({
      ...req.body,
      status: 'pending'
    });
    await staff.save();

    logAudit('LEAVE_REQUEST_CREATED', req.user.id);

    res.json({
      success: true,
      message: 'Leave request submitted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Approve leave
// @route   POST /api/hr/leaves/:id/approve
// @access  Private/Admin/HR
exports.approveLeave = async (req, res) => {
  try {
    const { id } = req.params;
    const { comments } = req.body;
    
    const staff = await Staff.findOne({ 'leaves._id': id });
    if (!staff) {
      return res.status(404).json({
        success: false,
        message: 'Leave request not found'
      });
    }

    const leave = staff.leaves.id(id);
    leave.status = 'approved';
    leave.approvedBy = req.user.id;
    await staff.save();

    logAudit('LEAVE_APPROVED', req.user.id, { leaveId: id });

    res.json({
      success: true,
      message: 'Leave request approved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Reject leave
// @route   POST /api/hr/leaves/:id/reject
// @access  Private/Admin/HR
exports.rejectLeave = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    
    const staff = await Staff.findOne({ 'leaves._id': id });
    if (!staff) {
      return res.status(404).json({
        success: false,
        message: 'Leave request not found'
      });
    }

    const leave = staff.leaves.id(id);
    leave.status = 'rejected';
    await staff.save();

    logAudit('LEAVE_REJECTED', req.user.id, { leaveId: id, reason });

    res.json({
      success: true,
      message: 'Leave request rejected successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get leave requests
// @route   GET /api/hr/leaves
// @access  Private/Admin/HR
exports.getLeaveRequests = async (req, res) => {
  try {
    const { status } = req.query;
    
    const staff = await Staff.find().populate('user', 'name');
    const leaves = [];
    
    for (const member of staff) {
      const memberLeaves = member.leaves.filter(leave => {
        if (status && leave.status !== status) return false;
        return true;
      });
      
      leaves.push({
        employeeId: member.employeeId,
        name: member.user.name,
        leaves: memberLeaves
      });
    }

    res.json({
      success: true,
      data: { leaves }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get payroll
// @route   GET /api/hr/payroll
// @access  Private/Admin/HR
exports.getPayroll = async (req, res) => {
  try {
    const { month, year } = req.query;
    
    const staff = await Staff.find().populate('user', 'name');
    const payroll = staff.map(member => ({
      employeeId: member.employeeId,
      name: member.user.name,
      position: member.position,
      salary: member.salary,
      bankAccount: member.bankAccount
    }));

    res.json({
      success: true,
      data: { payroll }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Process payroll
// @route   POST /api/hr/payroll/process
// @access  Private/Admin/HR
exports.processPayroll = async (req, res) => {
  try {
    const { month, year } = req.body;
    
    // Process payroll logic here
    logAudit('PAYROLL_PROCESSED', req.user.id, { month, year });

    res.json({
      success: true,
      message: 'Payroll processed successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get HR statistics
// @route   GET /api/hr/statistics
// @access  Private/Admin/HR
exports.getHRStatistics = async (req, res) => {
  try {
    const totalStaff = await Staff.countDocuments();
    const departments = await Staff.distinct('department');
    
    const totalPayroll = await Staff.aggregate([
      { $group: { _id: null, total: { $sum: '$salary' } } }
    ]);

    res.json({
      success: true,
      data: {
        totalStaff,
        totalDepartments: departments.length,
        totalMonthlyPayroll: totalPayroll[0]?.total || 0
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};