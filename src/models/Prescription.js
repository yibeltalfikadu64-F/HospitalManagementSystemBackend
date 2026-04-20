const mongoose = require('mongoose');

const prescriptionSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: true
  },
  doctor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    required: true
  },
  appointment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment'
  },
  prescriptionId: {
    type: String,
    unique: true
  },
  date: {
    type: Date,
    default: Date.now
  },
  medicines: [{
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine'
    },
    name: String,
    dosage: String,
    frequency: String,
    duration: String,
    quantity: Number,
    instructions: String
  }],
  tests: [{
    testName: String,
    instructions: String,
    isCompleted: {
      type: Boolean,
      default: false
    }
  }],
  diagnosis: String,
  notes: String,
  followUpDate: Date,
  status: {
    type: String,
    enum: ['active', 'completed', 'expired'],
    default: 'active'
  },
  refillCount: {
    type: Number,
    default: 0
  },
  maxRefills: {
    type: Number,
    default: 2
  }
}, {
  timestamps: true
});

// Generate unique prescription ID before saving
prescriptionSchema.pre('save', async function(next) {
  if (!this.prescriptionId) {
    const count = await mongoose.model('Prescription').countDocuments();
    this.prescriptionId = `RX${String(count + 1).padStart(6, '0')}`;
  }
  next();
});

module.exports = mongoose.model('Prescription', prescriptionSchema);