const mongoose = require('mongoose');

const bedSchema = new mongoose.Schema({
  bedNumber: {
    type: String,
    required: true,
    unique: true
  },
  wing: {
    type: String,
    required: true
  },
  floor: {
    type: Number,
    required: true
  },
  roomNumber: String,
  type: {
    type: String,
    enum: ['General Ward', 'ICU', 'Private Room', 'Emergency'],
    required: true
  },
  status: {
    type: String,
    enum: ['available', 'occupied', 'reserved', 'maintenance'],
    default: 'available'
  },
  currentPatient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient'
  },
  assignedDoctor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor'
  },
  assignedNurse: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Nurse'
  },
  admissionDate: Date,
  expectedDischargeDate: Date,
  equipment: [String],
  features: [String],
  lastCleaned: Date,
  maintenanceRequired: {
    type: Boolean,
    default: false
  },
  maintenanceNotes: String,
  dailyRate: {
    type: Number,
    required: true
  },
  history: [{
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient'
    },
    admissionDate: Date,
    dischargeDate: Date,
    duration: Number
  }]
}, {
  timestamps: true
});

module.exports = mongoose.model('Bed', bedSchema);