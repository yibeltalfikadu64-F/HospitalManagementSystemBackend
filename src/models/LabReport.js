const mongoose = require('mongoose');

const labReportSchema = new mongoose.Schema({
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
  reportId: {
    type: String,
    unique: true
  },
  testName: {
    type: String,
    required: true
  },
  category: {
    type: String,
    enum: ['Hematology', 'Biochemistry', 'Radiology', 'Microbiology', 'Urinalysis', 'Pathology'],
    required: true
  },
  sampleType: String,
  collectionDate: Date,
  testDate: Date,
  reportDate: Date,
  results: {
    type: String,
    required: true
  },
  normalRange: String,
  abnormalFlags: [String],
  remarks: String,
  status: {
    type: String,
    enum: ['pending', 'in-progress', 'completed', 'cancelled'],
    default: 'pending'
  },
  attachments: [{
    name: String,
    url: String,
    type: String
  }],
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: Date
}, {
  timestamps: true
});

// Generate unique report ID before saving
labReportSchema.pre('save', async function(next) {
  if (!this.reportId) {
    const count = await mongoose.model('LabReport').countDocuments();
    this.reportId = `LAB${String(count + 1).padStart(6, '0')}`;
  }
  next();
});

module.exports = mongoose.model('LabReport', labReportSchema);