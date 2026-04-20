const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  genericName: String,
  category: {
    type: String,
    enum: ['Pain Relief', 'Antibiotics', 'Cardiovascular', 'Diabetes', 'Supplements', 'Respiratory', 'Dermatology'],
    required: true
  },
  manufacturer: {
    type: String,
    required: true
  },
  batchNumber: String,
  expiryDate: {
    type: Date,
    required: true
  },
  stock: {
    type: Number,
    required: true,
    min: 0
  },
  reorderLevel: {
    type: Number,
    default: 50
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  costPrice: {
    type: Number,
    required: true
  },
  prescriptionRequired: {
    type: Boolean,
    default: true
  },
  dosage: String,
  sideEffects: String,
  contraindications: String,
  storageInstructions: String,
  location: {
    rack: String,
    shelf: String,
    bin: String
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'discontinued'],
    default: 'active'
  },
  supplier: {
    name: String,
    contact: String,
    email: String
  }
}, {
  timestamps: true
});

// Index for search
medicineSchema.index({ name: 'text', genericName: 'text', manufacturer: 'text' });

module.exports = mongoose.model('Medicine', medicineSchema);