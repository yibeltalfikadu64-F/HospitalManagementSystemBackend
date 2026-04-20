const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const Patient = require('../models/Patient');
const { logAudit } = require('../config/logger');

// @desc    Get all invoices
// @route   GET /api/billing/invoices
// @access  Private
exports.getInvoices = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const { status, patientId, startDate, endDate } = req.query;
    
    let query = {};
    if (status) query.status = status;
    if (patientId) query.patient = patientId;
    if (startDate || endDate) {
      query.issueDate = {};
      if (startDate) query.issueDate.$gte = new Date(startDate);
      if (endDate) query.issueDate.$lte = new Date(endDate);
    }

    const invoices = await Invoice.find(query)
      .populate('patient', 'name patientId')
      .skip(skip)
      .limit(limit)
      .sort('-issueDate');

    const total = await Invoice.countDocuments(query);

    res.json({
      success: true,
      data: {
        invoices,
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

// @desc    Get invoice by ID
// @route   GET /api/billing/invoices/:id
// @access  Private
exports.getInvoiceById = async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id)
      .populate('patient', 'name patientId email phone');

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }

    res.json({
      success: true,
      data: { invoice }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Create invoice
// @route   POST /api/billing/invoices
// @access  Private/Admin/Reception
exports.createInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.create(req.body);

    logAudit('INVOICE_CREATE', req.user.id, { invoiceId: invoice._id });

    res.status(201).json({
      success: true,
      data: { invoice },
      message: 'Invoice created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Update invoice
// @route   PUT /api/billing/invoices/:id
// @access  Private/Admin/Reception
exports.updateInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }

    logAudit('INVOICE_UPDATE', req.user.id, { invoiceId: invoice._id });

    res.json({
      success: true,
      data: { invoice },
      message: 'Invoice updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Delete invoice
// @route   DELETE /api/billing/invoices/:id
// @access  Private/Admin
exports.deleteInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findByIdAndDelete(req.params.id);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }

    logAudit('INVOICE_DELETE', req.user.id, { invoiceId: invoice._id });

    res.json({
      success: true,
      message: 'Invoice deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get all payments
// @route   GET /api/billing/payments
// @access  Private
exports.getPayments = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const { status, method, startDate, endDate } = req.query;
    
    let query = {};
    if (status) query.status = status;
    if (method) query.method = method;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const payments = await Payment.find(query)
      .populate('patient', 'name patientId')
      .populate('invoice', 'invoiceNumber')
      .skip(skip)
      .limit(limit)
      .sort('-createdAt');

    const total = await Payment.countDocuments(query);

    res.json({
      success: true,
      data: {
        payments,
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

// @desc    Create payment
// @route   POST /api/billing/payments
// @access  Private/Reception
exports.createPayment = async (req, res) => {
  try {
    const payment = await Payment.create(req.body);
    
    // Update invoice paid amount
    const invoice = await Invoice.findById(payment.invoice);
    if (invoice) {
      invoice.paid += payment.amount;
      invoice.due = invoice.total - invoice.paid;
      if (invoice.due === 0) invoice.status = 'paid';
      await invoice.save();
    }

    logAudit('PAYMENT_CREATE', req.user.id, { paymentId: payment._id });

    res.status(201).json({
      success: true,
      data: { payment },
      message: 'Payment processed successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Process refund
// @route   POST /api/billing/payments/:id/refund
// @access  Private/Admin
exports.refundPayment = async (req, res) => {
  try {
    const { reason } = req.body;
    const payment = await Payment.findById(req.params.id);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    payment.status = 'refunded';
    payment.refundDetails = {
      amount: payment.amount,
      reason,
      date: new Date(),
      processedBy: req.user.id
    };
    await payment.save();

    // Update invoice
    const invoice = await Invoice.findById(payment.invoice);
    if (invoice) {
      invoice.paid -= payment.amount;
      invoice.due = invoice.total - invoice.paid;
      invoice.status = 'pending';
      await invoice.save();
    }

    logAudit('PAYMENT_REFUND', req.user.id, { paymentId: payment._id, reason });

    res.json({
      success: true,
      message: 'Payment refunded successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get patient invoices
// @route   GET /api/billing/patient/:patientId/invoices
// @access  Private
exports.getPatientInvoices = async (req, res) => {
  try {
    const invoices = await Invoice.find({ patient: req.params.patientId })
      .sort('-issueDate');

    res.json({
      success: true,
      data: { invoices }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// @desc    Get billing statistics
// @route   GET /api/billing/statistics
// @access  Private/Admin
exports.getBillingStatistics = async (req, res) => {
  try {
    const totalRevenue = await Payment.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    const pendingInvoices = await Invoice.countDocuments({ status: 'pending' });
    const paidInvoices = await Invoice.countDocuments({ status: 'paid' });
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayRevenue = await Payment.aggregate([
      { 
        $match: { 
          status: 'completed',
          createdAt: { $gte: today }
        } 
      },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    res.json({
      success: true,
      data: {
        totalRevenue: totalRevenue[0]?.total || 0,
        pendingInvoices,
        paidInvoices,
        todayRevenue: todayRevenue[0]?.total || 0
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