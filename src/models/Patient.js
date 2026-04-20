const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  patientId: {
    type: String,
    unique: true,
    required: true
  },
  bloodGroup: {
    type: String,
    enum: ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']
  },
  allergies: [{
    type: String
  }],
  chronicConditions: [{
    condition: String,
    diagnosedDate: Date,
    status: String
  }],
  emergencyContact: {
    name: String,
    relationship: String,
    phone: String,
    email: String
  },
  maritalStatus: {
    type: String,
    enum: ['Single', 'Married', 'Divorced', 'Widowed']
  },
  occupation: String,
  insuranceProvider: String,
  insuranceNumber: String,
  primaryPhysician: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor'
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'critical', 'discharged'],
    default: 'active'
  },
  admissionDate: Date,
  dischargeDate: Date,
  medicalHistory: [{
    condition: String,
    diagnosedDate: Date,
    treatedDate: Date,
    doctor: String,
    notes: String,
    documents: [String]
  }],
  surgicalHistory: [{
    procedure: String,
    date: Date,
    hospital: String,
    surgeon: String,
    notes: String
  }],
  vaccinationHistory: [{
    vaccine: String,
    date: Date,
    administeredBy: String,
    nextDueDate: Date
  }]
}, {
  timestamps: true
});

// Generate unique patient ID before saving
patientSchema.pre('save', async function(next) {
  if (!this.patientId) {
    const count = await mongoose.model('Patient').countDocuments();
    this.patientId = `P${String(count + 1).padStart(5, '0')}`;
  }
  next();
});

module.exports = mongoose.model('Patient', patientSchema);