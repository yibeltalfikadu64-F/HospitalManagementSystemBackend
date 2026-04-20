const Medicine = require('../models/Medicine');
const Prescription = require('../models/Prescription');
const { logAudit } = require('../config/logger');

// @desc    Get all medicines
// @route   GET /api/pharmacy/medicines
// @access  Private
exports.getMedicines = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const { category, search, lowStock } = req.query;
    
    let query = {};
    if (category) query.category = category;
    if (search) {
      query.$text = { $search: search };
    }
    if (lowStock === 'true') {
      query.stock = { $lte: '$reorderLevel' };
    }

    const medicines = await Medicine.find(query)
      .skip(skip)
      .limit(limit)
      .sort('-createdAt');

    const total = await Medicine.countDocuments(query);

    res.json({
      success: true,
      data: {
        medicines,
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

// @desc    Get medicine by ID
// @route   GET /api/pharmacy/medicines/:id
// @access  Private
exports.getMedicineById = async (req, res) => {
  try {
    const medicine = await Medicine.findById(req.params.id);

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: 'Medicine not found'
      });
    }

    res.json({
      success: true,
      data: { medicine }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Create medicine
// @route   POST /api/pharmacy/medicines
// @access  Private/Admin/Pharmacist
exports.createMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.create(req.body);

    logAudit('MEDICINE_CREATE', req.user.id, { medicineId: medicine._id });

    res.status(201).json({
      success: true,
      data: { medicine },
      message: 'Medicine added successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Update medicine
// @route   PUT /api/pharmacy/medicines/:id
// @access  Private/Admin/Pharmacist
exports.updateMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: 'Medicine not found'
      });
    }

    logAudit('MEDICINE_UPDATE', req.user.id, { medicineId: medicine._id });

    res.json({
      success: true,
      data: { medicine },
      message: 'Medicine updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Delete medicine
// @route   DELETE /api/pharmacy/medicines/:id
// @access  Private/Admin
exports.deleteMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findByIdAndDelete(req.params.id);

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: 'Medicine not found'
      });
    }

    logAudit('MEDICINE_DELETE', req.user.id, { medicineId: medicine._id });

    res.json({
      success: true,
      message: 'Medicine deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Update stock
// @route   POST /api/pharmacy/medicines/:id/stock
// @access  Private/Pharmacist
exports.updateStock = async (req, res) => {
  try {
    const { quantity, reason } = req.body;
    const medicine = await Medicine.findById(req.params.id);

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: 'Medicine not found'
      });
    }

    medicine.stock += quantity;
    await medicine.save();

    logAudit('STOCK_UPDATE', req.user.id, { 
      medicineId: medicine._id, 
      quantity, 
      reason,
      newStock: medicine.stock 
    });

    res.json({
      success: true,
      data: { stock: medicine.stock },
      message: 'Stock updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get all prescriptions
// @route   GET /api/pharmacy/prescriptions
// @access  Private
exports.getPrescriptions = async (req, res) => {
  try {
    const prescriptions = await Prescription.find()
      .populate('patient', 'name patientId')
      .populate('doctor', 'name')
      .sort('-date');

    res.json({
      success: true,
      data: { prescriptions }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get prescription by ID
// @route   GET /api/pharmacy/prescriptions/:id
// @access  Private
exports.getPrescriptionById = async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id)
      .populate('patient', 'name patientId')
      .populate('doctor', 'name specialization');

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    res.json({
      success: true,
      data: { prescription }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Create prescription
// @route   POST /api/pharmacy/prescriptions
// @access  Private/Doctor
exports.createPrescription = async (req, res) => {
  try {
    const prescription = await Prescription.create(req.body);

    logAudit('PRESCRIPTION_CREATE', req.user.id, { prescriptionId: prescription._id });

    res.status(201).json({
      success: true,
      data: { prescription },
      message: 'Prescription created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get pharmacy statistics
// @route   GET /api/pharmacy/statistics
// @access  Private/Admin
exports.getPharmacyStatistics = async (req, res) => {
  try {
    const totalMedicines = await Medicine.countDocuments();
    const lowStock = await Medicine.countDocuments({ stock: { $lte: '$reorderLevel' } });
    const outOfStock = await Medicine.countDocuments({ stock: 0 });
    
    const totalValue = await Medicine.aggregate([
      { $group: { _id: null, total: { $sum: { $multiply: ['$stock', '$costPrice'] } } } }
    ]);

    res.json({
      success: true,
      data: {
        totalMedicines,
        lowStock,
        outOfStock,
        totalInventoryValue: totalValue[0]?.total || 0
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