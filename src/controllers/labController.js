const LabReport = require('../models/LabReport');
const Patient = require('../models/Patient');
const { logAudit } = require('../config/logger');

// @desc    Get all lab reports
// @route   GET /api/laboratory/reports
// @access  Private
exports.getLabReports = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const { category, status, patientId, startDate, endDate } = req.query;
    
    let query = {};
    if (category) query.category = category;
    if (status) query.status = status;
    if (patientId) query.patient = patientId;
    if (startDate || endDate) {
      query.testDate = {};
      if (startDate) query.testDate.$gte = new Date(startDate);
      if (endDate) query.testDate.$lte = new Date(endDate);
    }

    const reports = await LabReport.find(query)
      .populate('patient', 'name patientId')
      .populate('doctor', 'name')
      .skip(skip)
      .limit(limit)
      .sort('-testDate');

    const total = await LabReport.countDocuments(query);

    res.json({
      success: true,
      data: {
        reports,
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

// @desc    Get lab report by ID
// @route   GET /api/laboratory/reports/:id
// @access  Private
exports.getLabReportById = async (req, res) => {
  try {
    const report = await LabReport.findById(req.params.id)
      .populate('patient', 'name patientId')
      .populate('doctor', 'name');

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Lab report not found'
      });
    }

    res.json({
      success: true,
      data: { report }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Create lab report
// @route   POST /api/laboratory/reports
// @access  Private/Doctor/LabTechnician
exports.createLabReport = async (req, res) => {
  try {
    const report = await LabReport.create(req.body);

    logAudit('LAB_REPORT_CREATE', req.user.id, { reportId: report._id });

    res.status(201).json({
      success: true,
      data: { report },
      message: 'Lab report created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Update lab report
// @route   PUT /api/laboratory/reports/:id
// @access  Private/LabTechnician
exports.updateLabReport = async (req, res) => {
  try {
    const report = await LabReport.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Lab report not found'
      });
    }

    logAudit('LAB_REPORT_UPDATE', req.user.id, { reportId: report._id });

    res.json({
      success: true,
      data: { report },
      message: 'Lab report updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Delete lab report
// @route   DELETE /api/laboratory/reports/:id
// @access  Private/Admin
exports.deleteLabReport = async (req, res) => {
  try {
    const report = await LabReport.findByIdAndDelete(req.params.id);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Lab report not found'
      });
    }

    logAudit('LAB_REPORT_DELETE', req.user.id, { reportId: report._id });

    res.json({
      success: true,
      message: 'Lab report deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Update report status
// @route   PATCH /api/laboratory/reports/:id/status
// @access  Private/LabTechnician
exports.updateReportStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const report = await LabReport.findById(req.params.id);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Lab report not found'
      });
    }

    report.status = status;
    if (status === 'completed') {
      report.reportDate = new Date();
    }
    await report.save();

    logAudit('LAB_REPORT_STATUS_UPDATE', req.user.id, { 
      reportId: report._id, 
      status 
    });

    res.json({
      success: true,
      message: 'Report status updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get patient lab reports
// @route   GET /api/laboratory/patient/:patientId/reports
// @access  Private
exports.getPatientLabReports = async (req, res) => {
  try {
    const reports = await LabReport.find({ patient: req.params.patientId })
      .populate('doctor', 'name')
      .sort('-testDate');

    res.json({
      success: true,
      data: { reports }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get lab statistics
// @route   GET /api/laboratory/statistics
// @access  Private/Admin
exports.getLabStatistics = async (req, res) => {
  try {
    const totalTests = await LabReport.countDocuments();
    const pendingTests = await LabReport.countDocuments({ status: 'pending' });
    const completedToday = await LabReport.countDocuments({
      status: 'completed',
      reportDate: { $gte: new Date().setHours(0, 0, 0, 0) }
    });

    const testsByCategory = await LabReport.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } }
    ]);

    res.json({
      success: true,
      data: {
        totalTests,
        pendingTests,
        completedToday,
        testsByCategory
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