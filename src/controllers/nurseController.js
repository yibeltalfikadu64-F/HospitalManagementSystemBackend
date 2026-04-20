const Nurse = require('../models/Nurse');
const User = require('../models/User');
const Patient = require('../models/Patient');
const { logAudit } = require('../config/logger');

// @desc    Get all nurses
// @route   GET /api/nurses
// @access  Private/Admin
exports.getNurses = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const { department, shift, status, search } = req.query;
    
    let query = {};
    if (department) query.department = department;
    if (shift) query.shift = shift;
    if (status) query.status = status;
    
    if (search) {
      const users = await User.find({
        name: { $regex: search, $options: 'i' }
      }).select('_id');
      query.user = { $in: users.map(u => u._id) };
    }

    const nurses = await Nurse.find(query)
      .populate('user', 'name email phone')
      .populate('assignedPatients', 'name patientId')
      .skip(skip)
      .limit(limit)
      .sort('-createdAt');

    const total = await Nurse.countDocuments(query);

    res.json({
      success: true,
      data: {
        nurses,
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

// @desc    Get nurse by ID
// @route   GET /api/nurses/:id
// @access  Private/Admin
exports.getNurseById = async (req, res) => {
  try {
    const nurse = await Nurse.findById(req.params.id)
      .populate('user', 'name email phone address')
      .populate('assignedPatients', 'name patientId status');

    if (!nurse) {
      return res.status(404).json({
        success: false,
        message: 'Nurse not found'
      });
    }

    res.json({
      success: true,
      data: { nurse }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Create nurse
// @route   POST /api/nurses
// @access  Private/Admin
exports.createNurse = async (req, res) => {
  try {
    const { userData, nurseData } = req.body;
    
    const user = await User.create({
      ...userData,
      role: 'nurse'
    });

    const nurse = await Nurse.create({
      user: user._id,
      ...nurseData
    });

    logAudit('NURSE_CREATE', req.user.id, { nurseId: nurse._id });

    res.status(201).json({
      success: true,
      data: { nurse, user },
      message: 'Nurse created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Update nurse
// @route   PUT /api/nurses/:id
// @access  Private/Admin
exports.updateNurse = async (req, res) => {
  try {
    const nurse = await Nurse.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!nurse) {
      return res.status(404).json({
        success: false,
        message: 'Nurse not found'
      });
    }

    logAudit('NURSE_UPDATE', req.user.id, { nurseId: nurse._id });

    res.json({
      success: true,
      data: { nurse },
      message: 'Nurse updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Delete nurse
// @route   DELETE /api/nurses/:id
// @access  Private/Admin
exports.deleteNurse = async (req, res) => {
  try {
    const nurse = await Nurse.findById(req.params.id);
    
    if (!nurse) {
      return res.status(404).json({
        success: false,
        message: 'Nurse not found'
      });
    }

    await User.findByIdAndDelete(nurse.user);
    await nurse.deleteOne();

    logAudit('NURSE_DELETE', req.user.id, { nurseId: nurse._id });

    res.json({
      success: true,
      message: 'Nurse deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get nurse schedule
// @route   GET /api/nurses/:id/schedule
// @access  Private
exports.getNurseSchedule = async (req, res) => {
  try {
    const nurse = await Nurse.findById(req.params.id).select('shift assignedWards');
    
    if (!nurse) {
      return res.status(404).json({
        success: false,
        message: 'Nurse not found'
      });
    }

    res.json({
      success: true,
      data: {
        shift: nurse.shift,
        assignedWards: nurse.assignedWards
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

// @desc    Update nurse schedule
// @route   PUT /api/nurses/:id/schedule
// @access  Private/Admin
exports.updateNurseSchedule = async (req, res) => {
  try {
    const nurse = await Nurse.findById(req.params.id);
    
    if (!nurse) {
      return res.status(404).json({
        success: false,
        message: 'Nurse not found'
      });
    }

    if (req.body.shift) nurse.shift = req.body.shift;
    if (req.body.assignedWards) nurse.assignedWards = req.body.assignedWards;
    await nurse.save();

    logAudit('NURSE_SCHEDULE_UPDATE', req.user.id, { nurseId: nurse._id });

    res.json({
      success: true,
      data: { nurse },
      message: 'Schedule updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get nurse tasks
// @route   GET /api/nurses/:id/tasks
// @access  Private
exports.getNurseTasks = async (req, res) => {
  try {
    const nurse = await Nurse.findById(req.params.id)
      .populate('assignedPatients', 'name patientId status');

    if (!nurse) {
      return res.status(404).json({
        success: false,
        message: 'Nurse not found'
      });
    }

    // Get pending tasks from assigned patients
    const tasks = [];
    for (const patient of nurse.assignedPatients) {
      // Add vitals recording task
      tasks.push({
        id: `${patient._id}_vitals`,
        patient: patient.name,
        patientId: patient.patientId,
        task: 'Record vital signs',
        priority: 'high',
        status: 'pending'
      });
      
      // Add medication task
      tasks.push({
        id: `${patient._id}_medication`,
        patient: patient.name,
        patientId: patient.patientId,
        task: 'Administer medication',
        priority: 'medium',
        status: 'pending'
      });
    }

    res.json({
      success: true,
      data: { tasks }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Update task status
// @route   PATCH /api/nurses/:id/tasks/:taskId
// @access  Private
exports.updateTaskStatus = async (req, res) => {
  try {
    const { status } = req.body;
    
    // Logic to update task status
    // This would typically update a task in a separate collection

    logAudit('TASK_UPDATE', req.user.id, { taskId: req.params.taskId, status });

    res.json({
      success: true,
      message: 'Task updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get assigned patients
// @route   GET /api/nurses/:id/patients
// @access  Private
exports.getAssignedPatients = async (req, res) => {
  try {
    const nurse = await Nurse.findById(req.params.id)
      .populate('assignedPatients', 'name patientId status medicalHistory');

    if (!nurse) {
      return res.status(404).json({
        success: false,
        message: 'Nurse not found'
      });
    }

    res.json({
      success: true,
      data: { patients: nurse.assignedPatients }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Record patient vitals
// @route   POST /api/nurses/:id/vitals
// @access  Private
exports.recordVitals = async (req, res) => {
  try {
    const { patientId, vitals } = req.body;
    
    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    // Add vitals to patient's medical history
    patient.medicalHistory.push({
      condition: 'Vitals Check',
      diagnosedDate: new Date(),
      notes: JSON.stringify(vitals),
      doctor: req.user.id
    });
    await patient.save();

    logAudit('VITALS_RECORDED', req.user.id, { patientId });

    res.json({
      success: true,
      message: 'Vitals recorded successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get nurse statistics
// @route   GET /api/nurses/statistics
// @access  Private/Admin
exports.getNurseStatistics = async (req, res) => {
  try {
    const totalNurses = await Nurse.countDocuments();
    const onDuty = await Nurse.countDocuments({ status: 'on-duty' });
    const offDuty = await Nurse.countDocuments({ status: 'off-duty' });
    const onBreak = await Nurse.countDocuments({ status: 'on-break' });

    res.json({
      success: true,
      data: {
        totalNurses,
        onDuty,
        offDuty,
        onBreak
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