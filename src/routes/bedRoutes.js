const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { protect, authorize } = require('../middlewares/authMiddleware');
const Bed = require('../models/Bed');

// Get all beds
router.get('/', protect, async (req, res) => {
  try {
    const beds = await Bed.find().populate('currentPatient', 'name patientId');
    res.json({ success: true, data: beds });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get bed by ID
router.get('/:id', protect, async (req, res) => {
  try {
    const bed = await Bed.findById(req.params.id).populate('currentPatient', 'name patientId');
    if (!bed) {
      return res.status(404).json({ success: false, message: 'Bed not found' });
    }
    res.json({ success: true, data: bed });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Create bed (admin only)
router.post('/', protect, authorize('admin'), async (req, res) => {
  try {
    const bed = await Bed.create(req.body);
    res.status(201).json({ success: true, data: bed });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update bed
router.put('/:id', protect, authorize('admin', 'reception'), async (req, res) => {
  try {
    const bed = await Bed.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!bed) {
      return res.status(404).json({ success: false, message: 'Bed not found' });
    }
    res.json({ success: true, data: bed });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete bed (admin only)
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const bed = await Bed.findByIdAndDelete(req.params.id);
    if (!bed) {
      return res.status(404).json({ success: false, message: 'Bed not found' });
    }
    res.json({ success: true, message: 'Bed deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;