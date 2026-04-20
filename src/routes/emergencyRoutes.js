const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middlewares/authMiddleware');
const Emergency = require('../models/Emergency');

// Get all emergency cases
router.get('/', protect, async (req, res) => {
  try {
    const cases = await Emergency.find()
      .populate('patient', 'name patientId')
      .populate('assignedDoctor', 'name')
      .populate('assignedNurse', 'name')
      .sort('-arrivalTime');
    res.json({ success: true, data: cases });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get emergency case by ID
router.get('/:id', protect, async (req, res) => {
  try {
    const emergencyCase = await Emergency.findById(req.params.id)
      .populate('patient', 'name patientId')
      .populate('assignedDoctor', 'name specialization')
      .populate('assignedNurse', 'name');
    if (!emergencyCase) {
      return res.status(404).json({ success: false, message: 'Emergency case not found' });
    }
    res.json({ success: true, data: emergencyCase });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create emergency case
router.post('/', protect, authorize('admin', 'reception'), async (req, res) => {
  try {
    const emergencyCase = await Emergency.create(req.body);
    res.status(201).json({ success: true, data: emergencyCase });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update emergency case
router.put('/:id', protect, authorize('admin', 'doctor'), async (req, res) => {
  try {
    const emergencyCase = await Emergency.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!emergencyCase) {
      return res.status(404).json({ success: false, message: 'Emergency case not found' });
    }
    res.json({ success: true, data: emergencyCase });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete emergency case (admin only)
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const emergencyCase = await Emergency.findByIdAndDelete(req.params.id);
    if (!emergencyCase) {
      return res.status(404).json({ success: false, message: 'Emergency case not found' });
    }
    res.json({ success: true, message: 'Emergency case deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;