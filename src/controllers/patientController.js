const Patient = require('../models/Patient');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Prescription = require('../models/Prescription');
const Invoice = require('../models/Invoice');
const LabReport = require('../models/LabReport');
const { logAudit, logInfo } = require('../config/logger');

// @desc    Get all patients
// @route   GET /api/patients
// @access  Private
exports.getPatients = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const { status, search, doctorId } = req.query;
    
    let query = {};
    if (status) query.status = status;
    if (doctorId) query.primaryPhysician = doctorId;
    
    if (search) {
      const users = await User.find({
        name: { $regex: search, $options: 'i' }
      }).select('_id');
      query.user = { $in: users.map(u => u._id) };
    }

    const patients = await Patient.find(query)
      .populate('user', 'name email phone')
      .populate('primaryPhysician', 'name specialization')
      .skip(skip)
      .limit(limit)
      .sort('-createdAt');

    const total = await Patient.countDocuments(query);

    res.json({
      success: true,
      data: {
        patients,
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

// @desc    Get patient by ID
// @route   GET /api/patients/:id
// @access  Private
exports.getPatientById = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id)
      .populate('user', 'name email phone address dateOfBirth gender')
      .populate('primaryPhysician', 'name specialization');

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    res.json({
      success: true,
      data: { patient }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Create patient
// @route   POST /api/patients
// @access  Private/Admin/Reception
exports.createPatient = async (req, res) => {
  try {
    const { userData, patientData } = req.body;
    
    // Create user
    const user = await User.create({
      ...userData,
      role: 'patient'
    });

    // Create patient profile
    const patient = await Patient.create({
      user: user._id,
      ...patientData
    });

    logAudit('PATIENT_CREATE', req.user.id, { patientId: patient._id });
    logInfo(`New patient created: ${user.name}`);

    res.status(201).json({
      success: true,
      data: { patient, user },
      message: 'Patient created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Update patient
// @route   PUT /api/patients/:id
// @access  Private
exports.updatePatient = async (req, res) => {
  try {
    const patient = await Patient.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    logAudit('PATIENT_UPDATE', req.user.id, { patientId: patient._id });

    res.json({
      success: true,
      data: { patient },
      message: 'Patient updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Delete patient
// @route   DELETE /api/patients/:id
// @access  Private/Admin
exports.deletePatient = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    // Delete associated user
    await User.findByIdAndDelete(patient.user);
    await patient.deleteOne();

    logAudit('PATIENT_DELETE', req.user.id, { patientId: patient._id });

    res.json({
      success: true,
      message: 'Patient deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get patient history
// @route   GET /api/patients/:id/history
// @access  Private
exports.getPatientHistory = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    const appointments = await Appointment.find({ patient: patient._id })
      .populate('doctor', 'name specialization');
    
    const prescriptions = await Prescription.find({ patient: patient._id })
      .populate('doctor', 'name');
    
    const labReports = await LabReport.find({ patient: patient._id })
      .populate('doctor', 'name');
    
    const invoices = await Invoice.find({ patient: patient._id });

    res.json({
      success: true,
      data: {
        medicalHistory: patient.medicalHistory,
        surgicalHistory: patient.surgicalHistory,
        appointments,
        prescriptions,
        labReports,
        invoices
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

// @desc    Add medical record
// @route   POST /api/patients/:id/medical-records
// @access  Private/Doctor
exports.addMedicalRecord = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id);
    
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    patient.medicalHistory.push(req.body);
    await patient.save();

    logAudit('MEDICAL_RECORD_ADD', req.user.id, { patientId: patient._id });

    res.json({
      success: true,
      data: { medicalHistory: patient.medicalHistory },
      message: 'Medical record added successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Search patients
// @route   GET /api/patients/search
// @access  Private
exports.searchPatients = async (req, res) => {
  try {
    const { q } = req.query;
    
    const users = await User.find({
      name: { $regex: q, $options: 'i' },
      role: 'patient'
    }).select('_id');

    const patients = await Patient.find({
      user: { $in: users.map(u => u._id) }
    }).populate('user', 'name email phone');

    res.json({
      success: true,
      data: { patients }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get patient statistics
// @route   GET /api/patients/statistics
// @access  Private/Admin
exports.getPatientStatistics = async (req, res) => {
  try {
    const totalPatients = await Patient.countDocuments();
    const activePatients = await Patient.countDocuments({ status: 'active' });
    const criticalPatients = await Patient.countDocuments({ status: 'critical' });
    
    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const newThisMonth = await Patient.countDocuments({
      createdAt: { $gte: startOfMonth }
    });

    res.json({
      success: true,
      data: {
        totalPatients,
        activePatients,
        criticalPatients,
        newThisMonth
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