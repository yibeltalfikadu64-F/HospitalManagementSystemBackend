const Patient = require('../models/Patient');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Bed = require('../models/Bed');
const { logAudit } = require('../config/logger');

// @desc    Check-in patient
// @route   POST /api/reception/checkin
// @access  Private/Reception
exports.checkInPatient = async (req, res) => {
  try {
    const { patientId, appointmentId, symptoms } = req.body;
    
    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    const appointment = await Appointment.findById(appointmentId);
    if (appointment) {
      appointment.status = 'in-progress';
      await appointment.save();
    }

    logAudit('PATIENT_CHECKIN', req.user.id, { patientId });

    res.json({
      success: true,
      message: 'Patient checked in successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get today's check-ins
// @route   GET /api/reception/checkins
// @access  Private/Reception
exports.getTodayCheckIns = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const appointments = await Appointment.find({
      date: { $gte: today },
      status: { $in: ['scheduled', 'in-progress'] }
    }).populate('patient', 'patientId')
      .populate('doctor', 'name specialization');

    res.json({
      success: true,
      data: { checkIns: appointments }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Register visitor
// @route   POST /api/reception/visitors
// @access  Private/Reception
exports.registerVisitor = async (req, res) => {
  try {
    const visitorData = req.body;
    
    // Create visitor record (simplified - would have its own model)
    logAudit('VISITOR_REGISTERED', req.user.id, visitorData);

    res.status(201).json({
      success: true,
      message: 'Visitor registered successfully',
      data: { visitorId: Date.now() }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get queue status
// @route   GET /api/reception/queue
// @access  Private/Reception
exports.getQueueStatus = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const appointments = await Appointment.find({
      date: { $gte: today },
      status: { $in: ['scheduled', 'confirmed', 'in-progress'] }
    }).populate('patient', 'name')
      .populate('doctor', 'name specialization')
      .sort('time');

    res.json({
      success: true,
      data: { queue: appointments }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get available beds
// @route   GET /api/reception/beds/available
// @access  Private/Reception
exports.getAvailableBeds = async (req, res) => {
  try {
    const beds = await Bed.find({ status: 'available' });

    res.json({
      success: true,
      data: { beds }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};