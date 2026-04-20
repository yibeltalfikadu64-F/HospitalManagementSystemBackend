const mongoose = require('mongoose');

const emergencySchema = new mongoose.Schema({
  caseId: {
    type: String,
    unique: true
  },
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient'
  },
  patientName: {
    type: String,
    required: true
  },
  patientAge: Number,
  patientGender: String,
  contactNumber: String,
  emergencyType: {
    type: String,
    required: true
  },
  priority: {
    type: String,
    enum: ['critical', 'high', 'normal', 'low'],
    default: 'normal'
  },
  status: {
    type: String,
    enum: ['waiting', 'in-treatment', 'admitted', 'discharged', 'transferred'],
    default: 'waiting'
  },
  arrivalTime: {
    type: Date,
    default: Date.now
  },
  triageLevel: {
    type: Number,
    min: 1,
    max: 5
  },
  symptoms: String,
  initialDiagnosis: String,
  vitals: {
    bloodPressure: String,
    heartRate: Number,
    temperature: Number,
    oxygenSaturation: Number,
    respiratoryRate: Number
  },
  assignedDoctor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor'
  },
  assignedNurse: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Nurse'
  },
  treatmentPlan: String,
  medications: [{
    name: String,
    dosage: String,
    route: String,
    administeredAt: Date
  }],
  procedures: [{
    name: String,
    performedBy: String,
    date: Date,
    notes: String
  }],
  ambulance: {
    ambulanceId: String,
    arrivalTime: Date,
    emtName: String
  },
  referredBy: String,
  referredTo: String,
  updates: [{
    time: Date,
    action: String,
    user: String,
    notes: String
  }],
  dischargeTime: Date,
  dischargeInstructions: String
}, {
  timestamps: true
});

// Generate unique case ID before saving
emergencySchema.pre('save', async function(next) {
  if (!this.caseId) {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const count = await mongoose.model('Emergency').countDocuments();
    this.caseId = `ER${year}${month}${String(count + 1).padStart(4, '0')}`;
  }
  next();
});

module.exports = mongoose.model('Emergency', emergencySchema);